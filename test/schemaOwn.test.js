"use strict";
// With DB_SCHEMA the tables of the service are there, and the accounts are
// read through the view that the admin publishes.
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");

process.env.DB_SCHEMA = "variamos_languages";
const { capture, sequelize, tablesOf } = require("./databaseQueries");

describe("with DB_SCHEMA", () => {
  it("every query follows it, and accounts come from the published view", async () => {
    const sql = await capture();
    assert.deepEqual(tablesOf(sql), [
      "variamos.pub_user",
      "variamos_languages.external_function",
      "variamos_languages.language",
      "variamos_languages.user_language",
    ]);
    // A column that the view does not have.
    assert.ok(!sql.some((text) => /"user"\."user"|"userLanguages->user"\."user"/.test(text)));
  });

  it("no model is left on the shared tables", () => {
    for (const model of Object.values(sequelize.models)) {
      const { schema, tableName } = model.getTableName();
      assert.equal(schema, tableName === "pub_user" ? "variamos" : "variamos_languages", `${model.name}: ${schema}.${tableName}`);
    }
  });

  it("refuses a schema that is not a plain identifier", () => {
    const tables = path.join(__dirname, "../dist/DataProviders/dataBase/tables");
    const run = spawnSync(process.execPath, ["-e", `require(${JSON.stringify(tables)})`], {
      env: { ...process.env, DB_SCHEMA: "variamos; DROP" },
      encoding: "utf8",
    });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /DB_SCHEMA must be a plain lowercase identifier/);
  });
});
