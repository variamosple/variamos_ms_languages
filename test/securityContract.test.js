"use strict";
// Contract of @variamosple/variamos-security 0.4.0 in variamos_ms_languages:
// error shapes (401/403), cookie-then-Bearer fallback, two-key RS256 rotation
// via VARIAMOS_PREVIOUS_PUBLIC_KEY_PATH, and fail-fast key loading.
const { after, afterEach, before, describe, it, mock } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { call, cleanUp, sessionFor, start } = require("./helpers");
const security = require("@variamosple/variamos-security");
const sequelize = require("../dist/DataProviders/dataBase/VariamosORM").default;

const b64url = (value) =>
  Buffer.from(typeof value === "string" ? value : JSON.stringify(value))
    .toString("base64url");

const signRs256 = (payload, privateKeyPem) => {
  const header = b64url({ alg: "RS256", typ: "JWT" });
  const body = b64url(payload);
  const signature = crypto
    .sign("RSA-SHA256", Buffer.from(`${header}.${body}`), privateKeyPem)
    .toString("base64url");
  return `${header}.${body}.${signature}`;
};

const newRsaPair = () =>
  crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

let app;
let extraDir;

before(async () => {
  app = await start();
  extraDir = fs.mkdtempSync(path.join(os.tmpdir(), "ms-languages-rot-"));
});

after(async () => {
  await app.close();
  fs.rmSync(extraDir, { recursive: true, force: true });
  cleanUp();
});

afterEach(() => mock.restoreAll());

describe("variamos-security 0.4.0 guards contract", () => {
  it("returns { errorCode: 401, message } when unauthenticated", async () => {
    const res = await call(app.base, "GET", "/v1/admin/languages");
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.errorCode, 401);
    assert.equal(typeof body.message, "string");
  });

  it("returns { errorCode: 403, message } when lacking permission", async () => {
    const token = await sessionFor("reader-account", ["languages::query"]);
    const res = await call(app.base, "GET", "/v1/admin/languages", { token });
    assert.equal(res.status, 403);
    const body = await res.json();
    assert.equal(body.errorCode, 403);
    assert.equal(typeof body.message, "string");
  });

  it("falls back to Authorization Bearer when the authToken cookie is invalid", async () => {
    mock.method(sequelize, "query", async () => []);
    const valid = await sessionFor("valid-account", ["languages::query"]);
    const res = await call(app.base, "GET", "/languages", {
      token: "stale.invalid.cookie",
      bearer: valid,
    });
    assert.equal(res.status, 200);
  });

  it("rejects an Authorization header without the Bearer scheme", async () => {
    const valid = await sessionFor("valid-account", ["languages::query"]);
    const res = await fetch(`${app.base}/languages`, {
      headers: { authorization: valid },
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(res.status, 401);
  });

  it("accepts a token signed with the previous RSA key during rotation", async () => {
    mock.method(sequelize, "query", async () => []);
    const previous = newRsaPair();
    const unknown = newRsaPair();
    const prevPath = path.join(extraDir, "previous-public.pem");
    fs.writeFileSync(prevPath, previous.publicKey);

    const now = Math.floor(Date.now() / 1000);
    const payload = {
      sub: "rot-user",
      name: "Rotation User",
      userName: "rot-user",
      email: "rot@test",
      roles: ["Language developer"],
      permissions: ["languages::query"],
      iss: "variamos_ms_admin",
      aud: ["variamos-platform", "localhost"],
      iat: now,
      exp: now + 300,
    };

    process.env.VARIAMOS_PREVIOUS_PUBLIC_KEY_PATH = prevPath;
    try {
      await security.initKeyStore();

      const fromPrevious = signRs256(payload, previous.privateKey);
      const ok = await call(app.base, "GET", "/languages", { bearer: fromPrevious });
      assert.equal(ok.status, 200);

      const fromUnknown = signRs256(payload, unknown.privateKey);
      const denied = await call(app.base, "GET", "/languages", { bearer: fromUnknown });
      assert.equal(denied.status, 401);
    } finally {
      delete process.env.VARIAMOS_PREVIOUS_PUBLIC_KEY_PATH;
      await security.initKeyStore();
    }
  });
});
