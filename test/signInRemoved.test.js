"use strict";
// Sessions come from the admin service only. This service has no sign-in of
// its own: it opens no session and creates no account.
const { after, before, describe, it, mock } = require("node:test");
const assert = require("node:assert/strict");
const { call, cleanUp, start } = require("./helpers");
const sequelize = require("../dist/DataProviders/dataBase/VariamosORM").default;

let app;

before(async () => {
  app = await start();
});

after(async () => {
  await app.close();
  cleanUp();
});

describe("POST /signin", () => {
  it("is not a route of this service: 404, and no query", async () => {
    const query = mock.method(sequelize, "query", async () => [[], {}]);
    const res = await call(app.base, "POST", "/signin", {
      body: { email: "someone@test", name: "Someone" },
    });
    assert.equal(res.status, 404);
    assert.equal(query.mock.callCount(), 0);
  });
});
