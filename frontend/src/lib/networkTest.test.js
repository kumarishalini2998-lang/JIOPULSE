import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { measureDownload, measureUpload, measureLatency, runNetworkTest } from "./networkTest.js";

const originalFetch = globalThis.fetch;
const originalPerformance = globalThis.performance;
let tick = 0;
const clock = () => { tick = 0; globalThis.performance = { now: () => (tick += 150) }; };
afterEach(() => {
  globalThis.fetch = originalFetch;
  globalThis.performance = originalPerformance;
});

test("download counts only bytes received and rejects a short response", async () => {
  clock();
  let calls = 0;
  globalThis.fetch = async () => {
    if (++calls > 1) return { ok: false, status: 503 };
    return { ok: true, body: new ReadableStream({ start(controller) {
      controller.enqueue(new Uint8Array(100_000));
      controller.close();
    } }) };
  };
  const result = await measureDownload();
  assert.equal(result.bytes, 100_000);
  assert.equal(result.download, null); // interrupted transfer is not a valid completed measurement
  assert.match(result.error, /truncated/);
});

test("upload never substitutes requested bytes for an invalid acknowledgement", async () => {
  clock();
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ received: 2 }) });
  const result = await measureUpload();
  assert.equal(result.upload, null);
  assert.equal(result.bytes, 0);
  assert.match(result.error, /unexpected byte count/);
});

test("latency excludes the first successful warmup after a failed request", async () => {
  clock();
  let calls = 0;
  globalThis.fetch = async () => {
    if (++calls === 1) throw new Error("offline");
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(4) };
  };
  const result = await measureLatency();
  assert.equal(result.samples, 8);
  assert.equal(result.requestFailurePct, 10);
});

test("partial run retains measured metrics and phase errors", async () => {
  clock();
  globalThis.fetch = async (url) => {
    if (url.includes("/ping")) return { ok: true, arrayBuffer: async () => new ArrayBuffer(4) };
    return { ok: false, status: 502 };
  };
  const result = await runNetworkTest();
  assert.ok(result.ping !== null);
  assert.equal(result.download, null);
  assert.deepEqual(result.failedPhases, ["download", "upload"]);
  assert.match(result.phaseErrors.download, /502/);
});


test("download rejects a truncated stream that ends without completion", async () => {
  clock();
  const signal = new AbortController();
  let reads = 0;
  globalThis.fetch = async () => ({ ok: true, body: { getReader: () => ({
    read: async () => {
      if (++reads === 1) return { done: false, value: new Uint8Array(100_000) };
      throw new Error("connection lost");
    },
    cancel: async () => {}, releaseLock: () => {},
  }) } });
  const result = await measureDownload({ signal: signal.signal });
  assert.equal(result.download, null);
  assert.match(result.error, /connection lost/);
});

test("cancelled upload never reports completed throughput", async () => {
  clock();
  const controller = new AbortController();
  globalThis.fetch = async () => {
    controller.abort();
    return { ok: true, json: async () => ({ received: 2_000_000, status: "ok" }) };
  };
  const result = await measureUpload({ signal: controller.signal });
  assert.equal(result.upload, null);
});


test("download reports HTTP failures without throughput", async () => {
  clock();
  globalThis.fetch = async () => ({ ok: false, status: 503 });
  const result = await measureDownload();
  assert.equal(result.download, null);
  assert.match(result.error, /503/);
});

test("download rejects compressed responses even if status succeeds", async () => {
  clock();
  globalThis.fetch = async () => ({ ok: true, headers: { get: () => "gzip" } });
  const result = await measureDownload();
  assert.equal(result.download, null);
  assert.match(result.error, /compressed/);
});

test("latency timeout reports failure rather than hanging", async () => {
  clock();
  globalThis.fetch = (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
  const controller = new AbortController();
  setTimeout(() => controller.abort(), 1);
  const result = await measureLatency({ signal: controller.signal });
  assert.equal(result.ping, null);
});

// Keep these probes deterministic: performance.now advances only when explicitly sampled.
test("cancel before starting leaves every phase unmeasured and makes no request", async () => {
  clock();
  const controller = new AbortController();
  controller.abort();
  const phases = [];
  globalThis.fetch = () => { throw new Error("cancelled run must not fetch"); };
  const result = await runNetworkTest({ signal: controller.signal, onPhase: (phase) => phases.push(phase) });
  assert.deepEqual(phases, []);
  assert.deepEqual(result.failedPhases, []);
  assert.deepEqual(result.phaseErrors, {});
  for (const key of ["ping", "jitter", "download", "upload", "requestFailurePct", "packetLoss"]) {
    assert.equal(result[key], null, key);
  }
});

test("cancellation during latency stops subsequent phases and suppresses partial metrics", async () => {
  clock();
  const controller = new AbortController();
  const phases = [];
  let calls = 0;
  globalThis.fetch = async (_url, { signal }) => {
    assert.equal(signal.aborted, false);
    calls += 1;
    if (calls === 3) controller.abort();
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) };
  };
  const result = await runNetworkTest({ signal: controller.signal, onPhase: (phase) => phases.push(phase) });
  assert.deepEqual(phases, ["latency"]);
  assert.equal(calls, 3);
  assert.equal(result.ping, null);
  assert.equal(result.download, null);
  assert.equal(result.requestFailurePct, null);
  assert.deepEqual(result.failedPhases, []);
});

test("all unsuccessful probes report missing latency without fabricated jitter", async () => {
  clock();
  globalThis.fetch = async () => ({ ok: false, status: 503 });
  const result = await measureLatency();
  assert.equal(result.ping, null);
  assert.equal(result.jitter, null);
  assert.equal(result.samples, 0);
  assert.equal(result.requestFailurePct, 100);
  assert.match(result.error, /Latency endpoint returned HTTP 503/);
});

test("one successful latency probe is not mistaken for a measured sample", async () => {
  clock();
  let calls = 0;
  globalThis.fetch = async () => ++calls === 1
    ? { ok: true, arrayBuffer: async () => new ArrayBuffer(1) }
    : { ok: false, status: 503 };
  const result = await measureLatency();
  assert.equal(result.ping, null);
  assert.equal(result.jitter, null);
  assert.equal(result.samples, 0);
  assert.equal(result.requestFailurePct, 90);
  assert.match(result.error, /503/);
});

test("download rejects opaque, missing-stream, oversized and empty server responses", async (t) => {
  for (const [name, response, expected, bytes] of [
    ["opaque", { ok: true, type: "opaque" }, /opaque/, 0],
    ["missing stream", { ok: true }, /stream/, 0],
    ["oversized", { ok: true, body: new ReadableStream({ start(c) { c.enqueue(new Uint8Array(4_000_001)); c.close(); } }) }, /too many bytes/, 0],
    ["empty", { ok: true, body: new ReadableStream({ start(c) { c.close(); } }) }, /truncated/, 0],
  ]) {
    await t.test(name, async () => {
      clock();
      globalThis.fetch = async () => response;
      const result = await measureDownload();
      assert.equal(result.download, null);
      assert.equal(result.bytes, bytes);
      assert.match(result.error, expected);
    });
  }
});

test("download cancels a live reader on abort and never reports throughput", async () => {
  clock();
  const controller = new AbortController();
  let cancelled = 0;
  let released = 0;
  globalThis.fetch = async () => ({ ok: true, body: { getReader: () => ({
    read: async () => { controller.abort(); return { done: false, value: new Uint8Array(512) }; },
    cancel: async () => { cancelled += 1; }, releaseLock: () => { released += 1; },
  }) } });
  const result = await measureDownload({ signal: controller.signal });
  assert.equal(result.download, null);
  assert.equal(result.bytes, 0);
  assert.equal(cancelled, 1);
  assert.equal(released, 1);
});

test("upload sends binary chunks and counts only a full server acknowledgement", async () => {
  clock();
  let calls = 0;
  const progress = [];
  globalThis.fetch = async (url, options) => {
    assert.match(url, /^\/api\/net\/upload\?t=/);
    assert.equal(options.method, "POST");
    assert.equal(options.cache, "no-store");
    assert.equal(options.headers["content-type"], "application/octet-stream");
    assert.equal(options.body.byteLength, 2_000_000);
    assert.equal(options.signal.aborted, false);
    calls += 1;
    return { ok: true, json: async () => ({ received: 2_000_000, status: "ok" }) };
  };
  const result = await measureUpload({ onProgress: (p) => progress.push(p) });
  assert.ok(calls > 0);
  assert.equal(result.bytes, calls * 2_000_000);
  assert.ok(result.upload > 0);
  assert.equal(result.error, null);
  assert.equal(progress.length, calls);
  assert.ok(progress.every((p) => p.phase === "upload" && p.pct <= 100));
});

test("one fast run stays within the server's shared 32 MB transfer budget", async () => {
  clock();
  let downloaded = 0;
  let uploaded = 0;
  globalThis.fetch = async (url) => {
    if (url.includes("/download")) {
      downloaded += 4_000_000;
      return { ok: true, body: new ReadableStream({ start(controller) {
        controller.enqueue(new Uint8Array(4_000_000)); controller.close();
      } }) };
    }
    if (url.includes("/upload")) {
      uploaded += 2_000_000;
      return { ok: true, json: async () => ({ received: 2_000_000, status: "ok" }) };
    }
    throw new Error("unexpected request");
  };
  const download = await measureDownload();
  const upload = await measureUpload();
  assert.ok(download.download !== null);
  assert.ok(upload.upload !== null);
  assert.ok(downloaded <= 12_000_000);
  assert.ok(uploaded <= 8_000_000);
  assert.ok(downloaded + uploaded <= 20_000_000);
});

test("a 429 stops later phases and explains the shared-IP cooldown", async () => {
  clock();
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(url);
    return { ok: false, status: 429 };
  };
  const result = await runNetworkTest();
  assert.equal(urls.length, 1);
  assert.deepEqual(result.failedPhases, ["latency"]);
  assert.match(result.phaseErrors.latency, /Wait about 60 seconds/);
});

test("upload does not count HTTP failures or absent acknowledgements", async (t) => {
  for (const [name, response, expected] of [
    ["HTTP 413", { ok: false, status: 413 }, /413/],
    ["missing acknowledgement", { ok: true, json: async () => ({}) }, /unexpected byte count/],
  ]) {
    await t.test(name, async () => {
      clock();
      globalThis.fetch = async () => response;
      const result = await measureUpload();
      assert.equal(result.upload, null);
      assert.equal(result.bytes, 0);
      assert.match(result.error, expected);
    });
  }
});

test("complete run produces real metrics and progress without claiming packet loss", async () => {
  clock();
  const phases = [];
  const progress = [];
  globalThis.fetch = async (url) => {
    if (url.startsWith("/api/net/ping")) return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) };
    if (url.startsWith("/api/net/download")) return { ok: true, body: new ReadableStream({ start(c) {
      c.enqueue(new Uint8Array(4_000_000)); c.close();
    } }) };
    if (url.startsWith("/api/net/upload")) return { ok: true, json: async () => ({ received: 2_000_000, status: "ok" }) };
    throw new Error(`unexpected endpoint ${url}`);
  };
  const result = await runNetworkTest({ onPhase: (p) => phases.push(p), onProgress: (p) => progress.push(p) });
  assert.deepEqual(phases, ["latency", "download", "upload"]);
  assert.deepEqual(result.failedPhases, []);
  assert.deepEqual(result.phaseErrors, {});
  assert.equal(result.latencySamples, 9);
  assert.equal(result.requestFailurePct, 0);
  assert.equal(result.packetLoss, null);
  for (const key of ["ping", "jitter", "download", "upload"]) assert.equal(typeof result[key], "number", key);
  assert.ok(progress.some((p) => p.phase === "download"));
  assert.ok(progress.some((p) => p.phase === "upload"));
});

test("jitter skips failed probe gaps and needs an adjacent measured pair", async () => {
  clock();
  let call = 0;
  globalThis.fetch = async () => {
    call += 1;
    if (call === 3 || call >= 5) throw new Error("probe failed");
    // Deliberately unequal request durations to expose false jitter across gap.
    if (call === 4) globalThis.performance.now();
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) };
  };
  const result = await measureLatency();
  assert.equal(result.samples, 2);
  assert.equal(result.jitter, null);
  assert.ok(result.ping !== null);
});

test("download measures elapsed wall time including gaps between complete transfers", async () => {
  let now = 0;
  globalThis.performance = { now: () => now };
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls > 1) now += 3000; // idle gap between streams
    return { ok: true, headers: { get: (key) => key === "content-length" ? "4000000" : null },
      body: new ReadableStream({ pull(c) { now += 300; c.enqueue(new Uint8Array(4_000_000)); c.close(); } }) };
  };
  const result = await measureDownload();
  assert.equal(result.bytes, 12_000_000);
  assert.equal(result.download, 19.4); // 12 MB over 4.95s, including inter-transfer gaps
  assert.equal(calls, 3);
});

test("upload includes inter-request gaps and refuses non-ok acknowledgement", async () => {
  let now = 0;
  globalThis.performance = { now: () => now };
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    now += calls === 1 ? 300 : 700;
    return { ok: true, json: async () => ({ status: "ok", received: 2_000_000 }) };
  };
  const result = await measureUpload();
  assert.equal(result.upload, 26.7); // 8 MB in 2.4 seconds, including inter-request delays
  assert.equal(calls, 4);
  clock();
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ status: "rejected", received: 2_000_000 }) });
  assert.equal((await measureUpload()).upload, null);
});

test("download rejects a dishonest content length without claiming speed", async () => {
  clock();
  globalThis.fetch = async () => ({ ok: true, headers: { get: (key) => key === "content-length" ? "12" : null } });
  const result = await measureDownload();
  assert.equal(result.download, null);
  assert.match(result.error, /content length/);
});

test("aborted transfer after an acknowledgement cannot count upload bytes", async () => {
  clock();
  const controller = new AbortController();
  globalThis.fetch = async () => ({ ok: true, json: async () => {
    controller.abort();
    return { status: "ok", received: 2_000_000 };
  } });
  const result = await measureUpload({ signal: controller.signal });
  assert.equal(result.upload, null);
  assert.equal(result.bytes, 0);
});
