/** Real browser-to-server transfer measurement; results are not ISP line rate. */
const PING_URL = "/api/net/ping";
const DOWNLOAD_URL = "/api/net/download";
const UPLOAD_URL = "/api/net/upload";
const PING_SAMPLES = 10;
const DOWNLOAD_CHUNK = 4_000_000;
// One run must stay below the server's 32 MB/minute shared download+upload
// backstop, even on a very fast local link. Never silently retry a 429.
const MAX_DOWNLOAD_BYTES = 12_000_000;
const DOWNLOAD_WINDOW_MS = 6000;
const PROBE_TIMEOUT_MS = 5000;
const TRANSFER_TIMEOUT_MS = 12000;
const UPLOAD_CHUNK = 2_000_000;
const MAX_UPLOAD_BYTES = 8_000_000;
const UPLOAD_WINDOW_MS = 4000;
const ROUND = (value) => Math.round(value * 10) / 10;
const mbps = (bytes, ms) => ROUND((bytes * 8) / 1000 / ms);
const MIN_SAMPLE_MS = 120;
const isLimit = (error) => error?.status === 429;
const limitMessage = "Probe traffic limit reached for this connection. Wait about 60 seconds, then retry; other users sharing your IP may also use this budget.";
const bust = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function timedSignal(signal, timeoutMs) {
  const controller = new AbortController();
  const onAbort = () => controller.abort(signal.reason);
  if (signal?.aborted) onAbort();
  else signal?.addEventListener("abort", onAbort, { once: true });
  const timeout = setTimeout(() => controller.abort(new Error("Request timed out")), timeoutMs);
  return {
    signal: controller.signal,
    dispose: () => { clearTimeout(timeout); signal?.removeEventListener("abort", onAbort); },
  };
}

function message(error, requestSignal) {
  return requestSignal.aborted ? "Request timed out or was interrupted" : error?.message || "Network request failed";
}

function checkResponse(res, phase) {
  if (!res.ok) {
    const error = new Error(res.status === 429 ? limitMessage : `${phase} endpoint returned HTTP ${res.status}`);
    error.status = res.status;
    throw error;
  }
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

export async function measureLatency({ signal, onProgress } = {}) {
  const samples = [];
  let failures = 0;
  let attempts = 0;
  let warmedUp = false;
  let lastError = null;
  for (let i = 0; i < PING_SAMPLES; i += 1) {
    if (signal?.aborted) break;
    attempts += 1;
    const start = performance.now();
    const request = timedSignal(signal, PROBE_TIMEOUT_MS);
    try {
      const res = await fetch(`${PING_URL}?t=${bust()}`, { cache: "no-store", signal: request.signal });
      checkResponse(res, "Latency");
      await res.arrayBuffer();
      // First successful probe warms up the connection; it is not a measurement.
      if (warmedUp) samples.push({ ms: performance.now() - start, attempt: i });
      warmedUp = true;
    } catch (error) {
      if (signal?.aborted) break;
      failures += 1;
      lastError = message(error, request.signal);
      if (isLimit(error)) break;
    } finally { request.dispose(); }
    onProgress?.({ phase: "latency", pct: ((i + 1) / PING_SAMPLES) * 100 });
  }
  // Jitter needs two successful, consecutive measured probes; a failed
  // request between them must not be treated as a normal adjacent interval.
  const diffs = samples.slice(1).flatMap((sample, index) =>
    sample.attempt === samples[index].attempt + 1 ? [Math.abs(sample.ms - samples[index].ms)] : []);
  return {
    ping: samples.length ? ROUND(median(samples.map((sample) => sample.ms))) : null,
    jitter: diffs.length ? ROUND(diffs.reduce((a, b) => a + b, 0) / diffs.length) : null,
    requestFailurePct: signal?.aborted ? null : ROUND(failures / attempts * 100),
    samples: samples.length,
    error: lastError === limitMessage ? lastError : samples.length ? null : lastError || "No latency probes succeeded",
  };
}

/** Stream multiple transfers until the time window ends; never count unread bytes. */
export async function measureDownload({ signal, onProgress } = {}) {
  let bytes = 0;
  let started = null;
  let windowStart = null;
  let windowBytes = 0;
  let lastError = null;
  let transferBytes = 0;
  let transferStart = null;
  let completeTransfers = 0;
  let completedBytes = 0;
  let completedElapsed = 0;
  let measuredStart = null;
  let measuredEnd = null;
  const series = [];
  while (!signal?.aborted && bytes < MAX_DOWNLOAD_BYTES &&
    (started === null || performance.now() - started < DOWNLOAD_WINDOW_MS)) {
    let reader;
    const request = timedSignal(signal, TRANSFER_TIMEOUT_MS);
    let completed = false;
    const expectedBytes = Math.min(DOWNLOAD_CHUNK, MAX_DOWNLOAD_BYTES - bytes);
    try {
      const res = await fetch(`${DOWNLOAD_URL}?bytes=${expectedBytes}&t=${bust()}`, { cache: "no-store", signal: request.signal });
      checkResponse(res, "Download");
      if (res.type === "opaque") throw new Error("Download response is opaque");
      if (res.headers?.get("content-encoding") && res.headers.get("content-encoding").toLowerCase() !== "identity") throw new Error("Download response was compressed");
      const contentLength = res.headers?.get("content-length");
      if (contentLength != null && contentLength !== String(expectedBytes)) throw new Error("Download content length was unexpected");
      if (request.signal.aborted) throw new Error("Download request timed out or was interrupted");
      if (!res.body) throw new Error("Download endpoint did not provide a stream");
      reader = res.body.getReader();
      transferBytes = 0;
      transferStart = null;
      for (;;) {
        if (signal?.aborted) break;
        const { done, value } = await reader.read();
        if (signal?.aborted) break;
        if (done) {
          if (request.signal.aborted) throw new Error("Download request timed out or was interrupted");
          const transferEnd = performance.now();
          if (transferBytes !== expectedBytes) throw new Error("Download response was truncated");
          completed = true;
          completeTransfers += 1;
          completedBytes += transferBytes;
          measuredStart ??= transferStart;
          measuredEnd = transferEnd;
          completedElapsed = measuredEnd - measuredStart;
          break;
        }
        const now = performance.now();
        if (request.signal.aborted) throw new Error("Download request timed out or was interrupted");
        if (!value?.byteLength) continue;
        if (transferStart === null) transferStart = now;
        if (started === null) started = now; // exclude connection setup and first-byte latency
        if (windowStart === null) windowStart = now;
        if (transferBytes + value.byteLength > expectedBytes) throw new Error("Download endpoint returned too many bytes");
        bytes += value.byteLength;
        transferBytes += value.byteLength;
        windowBytes += value.byteLength;
        if (now - windowStart >= 250) {
          const instant = mbps(windowBytes, now - windowStart);
          series.push({ t: ROUND(now - started), mbps: instant });
          onProgress?.({ phase: "download", pct: Math.min(100, (now - started) / DOWNLOAD_WINDOW_MS * 100), instant });
          windowStart = now;
          windowBytes = 0;
        }
        if (now - started >= DOWNLOAD_WINDOW_MS) {
          break;
        }
      }
    } catch (error) {
      if (!signal?.aborted) lastError = message(error, request.signal);
      break;
    } finally {
      request.dispose();
      if (reader) {
        try { await reader.cancel(); } catch { /* reader already closed */ }
        reader.releaseLock();
      }
    }
    // A zero-byte stream cannot produce a useful sample. Avoid an endless retry.
    if (transferBytes === 0) { lastError = "Download endpoint returned no data"; break; }
    if (!completed && started !== null && performance.now() - started < DOWNLOAD_WINDOW_MS && !signal?.aborted) {
      lastError = "Download transfer ended before completion"; break;
    }
  }
  // Only fully received transfers contribute to final throughput. Partial bytes
  // can still be reported diagnostically, but never as a complete measurement.
  const error = lastError || (!completeTransfers ? "No complete download transfer" : completedElapsed < MIN_SAMPLE_MS ? "Download sample was too short" : null);
  return { download: !signal?.aborted && !error ? mbps(completedBytes, completedElapsed) : null, bytes, series, error };
}

function buildUploadPayload(size) {
  const buf = new Uint8Array(size);
  for (let o = 0; o < size; o += 65536) {
    crypto.getRandomValues(buf.subarray(o, Math.min(size, o + 65536)));
  }
  return buf;
}

export async function measureUpload({ signal, onProgress } = {}) {
  const payload = buildUploadPayload(UPLOAD_CHUNK);
  let bytes = 0;
  let elapsed = 0;
  let lastError = null;
  let firstTransferStart = null;
  const started = performance.now();
  while (!signal?.aborted && bytes < MAX_UPLOAD_BYTES &&
    (bytes === 0 || performance.now() - started < UPLOAD_WINDOW_MS)) {
    const requestStart = performance.now();
    const request = timedSignal(signal, TRANSFER_TIMEOUT_MS);
    try {
      const res = await fetch(`${UPLOAD_URL}?t=${bust()}`, {
        method: "POST", body: payload, headers: { "content-type": "application/octet-stream" }, cache: "no-store", signal: request.signal,
      });
      checkResponse(res, "Upload");
      if (request.signal.aborted) throw new Error("Upload request timed out or was interrupted");
      const json = await res.json();
      if (request.signal.aborted) throw new Error("Upload request timed out or was interrupted");
      if (json?.status !== "ok" || json?.received !== payload.byteLength) throw new Error("Upload endpoint acknowledged an unexpected byte count");
      bytes += json.received; // only count bytes the server confirmed receiving
      firstTransferStart ??= requestStart;
      // Include inter-request gaps, not just the active request intervals.
      elapsed = performance.now() - firstTransferStart;
      onProgress?.({ phase: "upload", pct: Math.min(100, (performance.now() - started) / UPLOAD_WINDOW_MS * 100),
        instant: mbps(bytes, elapsed) });
    } catch (error) {
      if (!signal?.aborted) lastError = message(error, request.signal);
      break;
    } finally { request.dispose(); }
  }
  const error = lastError || (!bytes ? "No upload transfer completed" : elapsed < MIN_SAMPLE_MS ? "Upload sample was too short" : null);
  return { upload: !signal?.aborted && !error && bytes && elapsed >= MIN_SAMPLE_MS ? mbps(bytes, elapsed) : null, bytes, error };
}

/** Return partial results with explicit phase errors; never substitute missing metrics. */
export async function runNetworkTest({ signal, onPhase, onProgress } = {}) {
  const started = performance.now();
  const result = { download: null, upload: null, ping: null, jitter: null,
    requestFailurePct: null, latencySamples: 0, packetLoss: null, series: [], failedPhases: [], phaseErrors: {} };
  for (const [phase, measure] of [["latency", measureLatency], ["download", measureDownload], ["upload", measureUpload]]) {
    if (signal?.aborted) break;
    onPhase?.(phase);
    try {
      const data = await measure({ signal, onProgress });
      if (signal?.aborted) break;
      if (phase === "latency") {
        result.ping = data.ping; result.jitter = data.jitter;
        result.requestFailurePct = data.requestFailurePct; result.latencySamples = data.samples;
      } else if (phase === "download") {
        result.download = data.download; result.series = data.series;
      } else result.upload = data.upload;
      if (data.error || (phase === "latency" ? data.ping == null : data[phase] == null)) {
        result.phaseErrors[phase] = data.error || `${phase} measurement unavailable`;
        result.failedPhases.push(phase);
        if (data.error === limitMessage) break;
      }
    } catch (error) {
      if (!signal?.aborted) {
        result.phaseErrors[phase] = error.message || `${phase} measurement failed`;
        result.failedPhases.push(phase);
      }
    }
  }
  result.durationMs = Math.round(performance.now() - started);
  return result;
}
