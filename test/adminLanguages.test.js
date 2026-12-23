"use strict";
// LGB-26: a 400 of the administration routes ends the request. Without the
// return, the route went on, answered twice and the error stopped the
// process.
const { after, afterEach, before, describe, it, mock } = require("node:test");
const assert = require("node:assert/strict");
const { call, cleanUp, sessionFor, start } = require("./helpers");
const sequelize = require("../dist/DataProviders/dataBase/VariamosORM").default;

let app;
let token;

before(async () => {
  app = await start();
  token = await sessionFor("session-account", [
    "admin::languages::delete",
    "admin::languages::update",
  ]);
});

after(async () => {
  await app.close();
  cleanUp();
});

afterEach(() => mock.restoreAll());

const REFUSED = [
  ["DELETE", "/v1/admin/languages/abc", undefined, "languageId is required."],
  ["PUT", "/v1/admin/languages/abc", { name: "n", stateAccept: "ACTIVE" }],
  ["PUT", "/v1/admin/languages/7", { name: "", stateAccept: "ACTIVE" }],
  ["PUT", "/v1/admin/languages/7", { name: "n" }],
];

describe("an invalid administration request", () => {
  for (const [method, url, body, message = "languageId, name, and stateAccept are required."] of REFUSED) {
    it(`${method} ${url} ${JSON.stringify(body) ?? ""} answers one 400 and sends no query`, async () => {
      const queries = [];
      mock.method(sequelize, "query", async (sql) => queries.push(sql));
      const res = await call(app.base, method, url, { token, body });
      assert.equal(res.status, 400);
      assert.equal((await res.json()).message, message);
      // The rest of the route, if it ran, would run after the answer.
      await new Promise((resolve) => setTimeout(resolve, 20));
      assert.deepEqual(queries, []);
    });
  }
});
