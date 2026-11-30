import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import test from "node:test";

// Node does not implement import.meta.env; substitute the Vite build-time env
// when loading the client without adding test-only branches to production code.
const base = readFileSync(new URL("./apiBase.js", import.meta.url), "utf8");
const client = readFileSync(new URL("./restClient.js", import.meta.url), "utf8");
async function loadClient(configured) {
  const baseModule = await import(`data:text/javascript,${encodeURIComponent(base.replace('import.meta.env.VITE_API_URL', configured === undefined ? "undefined" : JSON.stringify(configured)))}`);
  const source = client.replace('import { API_BASE } from "./apiBase";', `const API_BASE = ${JSON.stringify(baseModule.API_BASE)};`);
  return import(`data:text/javascript,${encodeURIComponent(source)}`);
}

function storage() {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
}

test("same-origin API and optional override", async () => {
  assert.equal((await import(`data:text/javascript,${encodeURIComponent(base.replace('import.meta.env.VITE_API_URL', 'undefined'))}`)).API_BASE, "/api/v1");
  assert.equal((await import(`data:text/javascript,${encodeURIComponent(base.replace('import.meta.env.VITE_API_URL', '"https://api.example.test/api/v1/"'))}`)).API_BASE, "https://api.example.test/api/v1");
});

test("login sends credentials to same origin without an old bearer token", async () => {
  globalThis.localStorage = storage();
  localStorage.setItem("jiopulse_token", "old");
  let captured;
  globalThis.fetch = async (url, options) => {
    captured = { url, options };
    return { ok: true, json: async () => ({ access_token: "new" }) };
  };
  const { authAPI } = await loadClient(undefined);
  await authAPI.login("a@example.test", "password");
  assert.equal(captured.url, "/api/v1/auth/login");
  assert.equal(captured.options.headers.Authorization, undefined);
  assert.equal(captured.options.body.get("username"), "a@example.test");
  assert.equal(authAPI.getToken(), "new");
  authAPI.setToken(null);
  assert.equal(authAPI.getToken(), null);
});

test("registration shows readable FastAPI validation errors and does not save a token", async () => {
  globalThis.localStorage = storage();
  const { authAPI } = await loadClient(undefined);
  globalThis.fetch = async () => ({
    status: 422,
    ok: false,
    json: async () => ({ detail: [{ loc: ["body", "password"], msg: "String should have at least 8 characters", type: "string_too_short" }] }),
  });
  await assert.rejects(authAPI.register("a@example.test", "short", "A"), {
    message: "password: String should have at least 8 characters",
    status: 422,
  });
  assert.equal(authAPI.getToken(), null);
});

test("login handles structured validation errors without object object", async () => {
  globalThis.localStorage = storage();
  const { authAPI } = await loadClient(undefined);
  globalThis.fetch = async () => ({
    status: 422,
    ok: false,
    json: async () => ({ detail: [{ loc: ["body", "username"], msg: "Field required" }] }),
  });
  await assert.rejects(authAPI.login("", "password"), { message: "username: Field required", status: 422 });
});

test("authenticated requests clear rejected tokens, not newer sessions", async () => {
  globalThis.localStorage = storage();
  const { authAPI } = await loadClient(undefined);
  authAPI.setToken("old");
  globalThis.fetch = async (_url, options) => {
    assert.equal(options.headers.Authorization, "Bearer old");
    authAPI.setToken("new");
    return { status: 401, ok: false };
  };
  await assert.rejects(authAPI.me(), { status: 401 });
  assert.equal(authAPI.getToken(), "new");
  globalThis.fetch = async () => ({ status: 403, ok: false });
  await assert.rejects(authAPI.me(), { status: 403 });
  assert.equal(authAPI.getToken(), null);
});

test("account security requests use bearer auth and explicit payloads", async () => {
  globalThis.localStorage = storage();
  const { authAPI } = await loadClient(undefined);
  authAPI.setToken("session");
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, status: 200, json: async () => ({ message: "ok" }) };
  };
  await authAPI.changePassword("before", "after-password");
  await authAPI.revokeSessions();
  assert.equal(calls[0].url, "/api/v1/auth/change-password");
  assert.deepEqual(JSON.parse(calls[0].options.body), { current_password: "before", new_password: "after-password" });
  assert.equal(calls[1].url, "/api/v1/auth/revoke-sessions");
  assert.equal(calls[1].options.headers.Authorization, "Bearer session");
});

test("network test save posts exact measured fields and bearer auth, then reads saved record", async () => {
  globalThis.localStorage = storage();
  const { authAPI, networkTestsAPI } = await loadClient(undefined);
  authAPI.setToken("session");
  const payload = {
    download_mbps: 123.4, upload_mbps: 42.1, ping_ms: 18.5, jitter_ms: 2.3,
    packet_loss_pct: null, isp_name: "Example ISP", connection_type: "fiber_broadband",
  };
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, status: 201, json: async () => ({ id: 17, ...JSON.parse(options.body) }) };
  };
  const saved = await networkTestsAPI.create(payload);
  assert.equal(saved.id, 17);
  assert.deepEqual(calls, [{
    url: "/api/v1/network-tests",
    options: { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer session" }, body: JSON.stringify(payload) },
  }]);
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "/api/v1/network-tests/17");
    assert.equal(options.headers.Authorization, "Bearer session");
    return { ok: true, status: 200, json: async () => saved };
  };
  assert.deepEqual(await networkTestsAPI.get(saved.id), saved);
});

test("network test create preserves absent optional ISP rather than inventing one", async () => {
  globalThis.localStorage = storage();
  const { networkTestsAPI } = await loadClient(undefined);
  const payload = { download_mbps: 0, upload_mbps: 0, ping_ms: 0, jitter_ms: 0,
    packet_loss_pct: null, isp_name: undefined, connection_type: "mobile_5g" };
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "/api/v1/network-tests");
    assert.equal(options.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(options.body), {
      download_mbps: 0, upload_mbps: 0, ping_ms: 0, jitter_ms: 0,
      packet_loss_pct: null, connection_type: "mobile_5g",
    });
    return { ok: true, status: 201, json: async () => ({ id: 1 }) };
  };
  assert.deepEqual(await networkTestsAPI.create(payload), { id: 1 });
});

test("network test save surfaces server validation and leaves the session intact", async () => {
  globalThis.localStorage = storage();
  const { authAPI, networkTestsAPI } = await loadClient(undefined);
  authAPI.setToken("valid-session");
  globalThis.fetch = async () => ({
    ok: false, status: 422,
    json: async () => ({ detail: [
      { loc: ["body", "download_mbps"], msg: "Input should be greater than or equal to 0" },
      { loc: ["body", "connection_type"], msg: "Field required" },
    ] }),
  });
  await assert.rejects(networkTestsAPI.create({ download_mbps: -1 }), {
    status: 422,
    message: "download_mbps: Input should be greater than or equal to 0; connection_type: Field required",
  });
  assert.equal(authAPI.getToken(), "valid-session");
});

test("network test save propagates transport failure without retrying or mutating auth", async () => {
  globalThis.localStorage = storage();
  const { authAPI, networkTestsAPI } = await loadClient(undefined);
  authAPI.setToken("valid-session");
  let requests = 0;
  globalThis.fetch = async () => { requests += 1; throw new TypeError("connection lost"); };
  await assert.rejects(networkTestsAPI.create({ ping_ms: 25 }), /connection lost/);
  assert.equal(requests, 1);
  assert.equal(authAPI.getToken(), "valid-session");
});

test("phase 2 endpoints send requested limits, diagnosis ID and moderation status", async () => {
  globalThis.localStorage = storage();
  localStorage.setItem("jiopulse_token", "session");
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, status: 200, json: async () => ([]) };
  };
  const { analyticsAPI, diagnosisAPI, adminAPI, reportsAPI, supportAPI, networkTestsAPI } = await loadClient(undefined);
  await networkTestsAPI.list(500);
  await analyticsAPI.trends(7);
  await diagnosisAPI.create("test-123");
  await adminAPI.reports("pending");
  await adminAPI.moderateReport("report-123", "approved");
  await reportsAPI.generate("test-123", "Example");
  await supportAPI.createComplaint("Connectivity problem");
  assert.deepEqual(calls.map((c) => c.url), [
    "/api/v1/network-tests?limit=500", "/api/v1/analytics/trends?days=7", "/api/v1/diagnosis",
    "/api/v1/admin/reports?status_filter=pending", "/api/v1/admin/reports/report-123",
    "/api/v1/reports/generate", "/api/v1/support/complaint",
  ]);
  assert.deepEqual(JSON.parse(calls[2].options.body), { network_test_id: "test-123" });
  assert.deepEqual(JSON.parse(calls[4].options.body), { status: "approved" });
  assert.deepEqual(JSON.parse(calls[5].options.body), { network_test_id: "test-123", title: "Example" });
  assert.deepEqual(JSON.parse(calls[6].options.body), { issue_description: "Connectivity problem" });
  assert.ok(calls.every((c) => c.options.headers.Authorization === "Bearer session"));
});

test("admin case queue filters and saves notes with bearer auth", async () => {
  globalThis.localStorage = storage();
  const { authAPI, adminAPI } = await loadClient(undefined);
  authAPI.setToken("admin-session");
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => [] };
  };
  await adminAPI.cases("in_progress");
  await adminAPI.updateCase("case-id", "resolved", "Private note");
  assert.equal(calls[0].url, "/api/v1/admin/cases?status_filter=in_progress");
  assert.equal(calls[1].url, "/api/v1/admin/cases/case-id");
  assert.equal(calls[1].options.headers.Authorization, "Bearer admin-session");
  assert.equal(calls[1].options.method, "PUT");
  assert.deepEqual(JSON.parse(calls[1].options.body), { status: "resolved", internal_notes: "Private note" });
});


test("account privacy requests use the signed-in account and explicit deletion confirmation", async () => {
  globalThis.localStorage = storage();
  const { authAPI, accountAPI } = await loadClient(undefined);
  authAPI.setToken("owner");
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, status: options.method === "DELETE" ? 204 : 200,
      json: async () => ({ data_retention_days: 30 }) };
  };
  assert.equal((await accountAPI.privacy()).data_retention_days, 30);
  assert.equal((await accountAPI.updatePreferences({ data_retention_days: 30 })).data_retention_days, 30);
  assert.equal(await accountAPI.deleteAccount(), null);
  assert.deepEqual(calls.map(({ url }) => url), [
    "/api/v1/users/me/privacy", "/api/v1/users/me/preferences", "/api/v1/users/me",
  ]);
  assert.equal(calls[1].options.headers.Authorization, "Bearer owner");
  assert.deepEqual(JSON.parse(calls[1].options.body), { data_retention_days: 30 });
  assert.deepEqual(JSON.parse(calls[2].options.body), { confirmation: "DELETE" });
});
