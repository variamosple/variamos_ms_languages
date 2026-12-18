"use strict";
// CORS: the origin is reflected with credentials only when it is listed.
const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { call, cleanUp, start } = require("./helpers");
const {
  DEFAULT_ALLOWED_ORIGINS,
  allowedOrigins,
  localDevAllowed,
} = require("../dist/Domain/Init/allowedOrigins");

describe("allowedOrigins", () => {
  const before2027 = new Date("2027-01-31T23:00:00Z");
  const after2027 = new Date("2027-02-01T00:00:00Z");

  it("is app.variamos.com by default, local fronts until 2027-01-31", () => {
    const origins = allowedOrigins({}, before2027);
    assert.deepEqual(DEFAULT_ALLOWED_ORIGINS, ["https://app.variamos.com"]);
    assert.ok(origins.includes("https://app.variamos.com"));
    assert.ok(origins.includes("http://localhost:3000"));
    assert.ok(origins.includes("http://127.0.0.1:3010"));
    assert.ok(!origins.includes("http://localhost:3011"));
  });

  it("drops the local fronts after 2027-01-31", () => {
    assert.equal(localDevAllowed(after2027), false);
    assert.deepEqual(allowedOrigins({}, after2027), ["https://app.variamos.com"]);
  });

  it("reads CORS_ALLOWED_ORIGINS, exact origins without trailing slash", () => {
    const origins = allowedOrigins(
      { CORS_ALLOWED_ORIGINS: " http://localhost:8090/ , https://a.test " },
      after2027,
    );
    assert.deepEqual(origins, ["http://localhost:8090", "https://a.test"]);
  });
});

describe("CORS headers", () => {
  let app;
  before(async () => {
    app = await start(["https://app.variamos.com"]);
  });
  after(async () => {
    await app.close();
    cleanUp();
  });

  it("reflects a listed origin with credentials", async () => {
    const res = await call(app.base, "GET", "/version", { origin: "https://app.variamos.com" });
    assert.equal(res.headers.get("access-control-allow-origin"), "https://app.variamos.com");
    assert.equal(res.headers.get("access-control-allow-credentials"), "true");
  });

  it("sends no allow-origin header to another origin", async () => {
    const res = await call(app.base, "GET", "/version", { origin: "https://evil.test" });
    assert.equal(res.headers.get("access-control-allow-origin"), null);
  });

  it("answers a preflight from another origin without allowing it", async () => {
    const res = await fetch(app.base + "/externalfunctions/1", {
      method: "OPTIONS",
      headers: { origin: "https://evil.test", "access-control-request-method": "DELETE" },
    });
    assert.equal(res.headers.get("access-control-allow-origin"), null);
  });
});
