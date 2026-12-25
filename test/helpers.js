"use strict";
// Shared set-up of the route tests: a key pair made for the run, sessions
// signed with it, and the application on a free port. Nothing reaches a
// database: the tests replace the lookups they need.
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ms-languages-test-"));
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
fs.writeFileSync(path.join(dir, "public.pem"), publicKey);
fs.writeFileSync(path.join(dir, "private.pem"), privateKey);
process.env.VARIAMOS_PUBLIC_KEY_PATH = path.join(dir, "public.pem");
process.env.VARIAMOS_PRIVATE_KEY_PATH = path.join(dir, "private.pem");

const security = require("@variamosple/variamos-security");
const { createApp } = require("../dist/app");

let ready;
const keys = () => (ready ??= security.initKeyStore());

/** A session cookie value for an account id, with its permissions. */
const sessionFor = async (id, permissions = []) => {
  await keys();
  return security.createJwt(
    { id, name: `Account ${id}`, user: id, email: `${id}@test`, roles: [], permissions },
    "variamos",
  );
};

/** Starts the application; returns its base URL and a close function. */
const start = async (origins) => {
  await keys();
  const server = createApp(origins).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  return {
    base: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
};

/**
 * A request with an optional session (cookie authToken or Bearer). It fails
 * after 5 s: a route that never answers is a failure, not a wait.
 */
const call = (base, method, url, { token, bearer, body, origin } = {}) => {
  const headers = { "content-type": "application/json" };
  if (token) headers.cookie = `authToken=${token}`;
  if (bearer) headers.authorization = `Bearer ${bearer}`;
  if (origin) headers.origin = origin;
  return fetch(base + url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
};

const cleanUp = () => fs.rmSync(dir, { recursive: true, force: true });

module.exports = { call, cleanUp, sessionFor, start };
