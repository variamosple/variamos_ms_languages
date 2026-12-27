"use strict";
// Without DB_SCHEMA the service uses the schema it shares with the admin.
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

delete process.env.DB_SCHEMA;
const { capture, tablesOf } = require("./databaseQueries");

describe("without DB_SCHEMA", () => {
  it("every query reads and writes the tables of variamos", async () => {
    assert.deepEqual(tablesOf(await capture()), [
      "variamos.external_function",
      "variamos.language",
      "variamos.user",
      "variamos.user_language",
    ]);
  });
});
