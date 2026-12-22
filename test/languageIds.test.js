"use strict";
// language.id and user_language.language_id are text columns: a language id
// must reach PostgreSQL as text ("text = integer" is an error there). These
// tests read the SQL that Sequelize sends; nothing reaches a database.
const { after, afterEach, before, describe, it, mock } = require("node:test");
const assert = require("node:assert/strict");
const { call, cleanUp, sessionFor, start } = require("./helpers");
const sequelize = require("../dist/DataProviders/dataBase/VariamosORM").default;

const ACCOUNT = "session-account";
const OTHER = "other-account";
const LANGUAGE = 7;

let app;
let token;

before(async () => {
  app = await start();
  token = await sessionFor(ACCOUNT, ["languages::query", "admin::languages::delete"]);
});

after(async () => {
  await app.close();
  cleanUp();
});

afterEach(() => mock.restoreAll());

/** Records the queries; answers each with the result that `answer` gives. */
const recordQueries = (answer) => {
  const queries = [];
  mock.method(sequelize, "query", async (sql, options) => {
    const text = typeof sql === "string" ? sql : sql.query;
    queries.push({ text, bind: options?.bind });
    return answer(text);
  });
  return queries;
};

describe("DELETE /v1/admin/languages/:languageId", () => {
  it("compares the id as text in both tables", async () => {
    const queries = recordQueries(() => 1);
    const res = await call(app.base, "DELETE", `/v1/admin/languages/${LANGUAGE}`, { token });
    assert.equal(res.status, 200);
    assert.deepEqual(
      queries.map((q) => q.text),
      [
        `DELETE FROM "variamos"."user_language" WHERE "language_id" = '${LANGUAGE}'`,
        `DELETE FROM "variamos"."language" WHERE "id" = '${LANGUAGE}'`,
      ],
    );
  });

  it("refuses a session that can only read the administration list", async () => {
    const queries = recordQueries(() => 1);
    const reader = await sessionFor(OTHER, ["admin::languages::query"]);
    const res = await call(app.base, "DELETE", `/v1/admin/languages/${LANGUAGE}`, { token: reader });
    assert.equal(res.status, 403);
    assert.deepEqual(queries, []);
  });
});

describe("GET /languages/byId/:id", () => {
  it("shows a pending language to its owner: the access level is read by a text id", async () => {
    const queries = recordQueries((sql) =>
      sql.includes('"user_language"')
        ? { access_level: "OWNER" }
        : { id: String(LANGUAGE), stateAccept: "PENDING" },
    );
    const res = await call(app.base, "GET", `/languages/byId/${LANGUAGE}`, { token });
    assert.equal(res.status, 200);
    const access = queries.find((q) => q.text.includes('"user_language"'));
    assert.match(access.text, new RegExp(`"language_id" = '${LANGUAGE}'`));
  });
});

describe("GET /languagesbytypeanduser/:type/:userId", () => {
  const ROWS = [{ id: "7", name: "Seven", type: "DOMAIN" }];

  it("answers the rows, with the drafts of the session account", async () => {
    const queries = recordQueries(() => [ROWS, {}]);
    const res = await call(app.base, "GET", `/languagesbytypeanduser/domain/${OTHER}`, { token });
    assert.equal(res.status, 200);
    assert.deepEqual((await res.json()).data, ROWS);
    assert.deepEqual(queries[0].bind, ["DOMAIN", ACCOUNT]);
  });

  it("never writes a path parameter into the query", async () => {
    const queries = recordQueries(() => [[], {}]);
    const type = "X') v UNION SELECT 1 --";
    await call(app.base, "GET", `/languagesbytypeanduser/${encodeURIComponent(type)}/${OTHER}`, { token });
    assert.doesNotMatch(queries[0].text, /UNION/);
    assert.equal(queries[0].bind[0], type.toUpperCase());
  });
});
