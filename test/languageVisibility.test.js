"use strict";
// Who sees a language: active for all, deleted for nobody, any other state
// for the owner, the collaborators and the language director. The decision
// is tested alone, then on each route. Nothing reaches a database.
const { after, afterEach, before, describe, it, mock } = require("node:test");
const assert = require("node:assert/strict");
const { call, cleanUp, sessionFor, start } = require("./helpers");
const sequelize = require("../dist/DataProviders/dataBase/VariamosORM").default;
const { OrmLanguage } = require("../dist/Domain/Language/Entities/Language");
const { LanguageUseCase } = require("../dist/Domain/Language/LanguageUseCase");
const { canViewLanguage, VIEW_ALL_PERMISSION } = require("../dist/Domain/Language/LanguageVisibility");

const STATES = ["ACTIVE", "PENDING", "DRAFT", "DISABLED", null, "DELETED"];
const HIDDEN = [true, false, false, false, false, false];
const ALL_BUT_DELETED = [true, true, true, true, true, false];

// A reviewer has no link to the language yet: read as any other account.
const ACTORS = [
  ["guest", ["languages::query"], null, HIDDEN],
  ["language developer, not linked", ["languages::query", "languages::create"], null, HIDDEN],
  ["reviewer, not linked", ["languages::query"], null, HIDDEN],
  ["owner", ["languages::query"], "OWNER", ALL_BUT_DELETED],
  ["collaborator, padded level", ["languages::query"], "SHARED    ", ALL_BUT_DELETED],
  ["unknown level", ["languages::query"], "OTHER", HIDDEN],
  ["language director", ["languages::query", VIEW_ALL_PERMISSION], null, ALL_BUT_DELETED],
];

describe("canViewLanguage", () => {
  for (const [who, permissions, accessLevel, expected] of ACTORS) {
    STATES.forEach((stateAccept, i) =>
      it(`${who}, ${stateAccept}: ${expected[i]}`, () =>
        assert.equal(canViewLanguage({ permissions }, { stateAccept, accessLevel }), expected[i])),
    );
  }

  it("without a session: active only", () => {
    assert.equal(canViewLanguage(undefined, { stateAccept: "ACTIVE" }), true);
    assert.equal(canViewLanguage(undefined, { stateAccept: "PENDING" }), false);
  });
});

let app;
let member;
let director;

before(async () => {
  app = await start();
  member = await sessionFor("member", ["languages::query"]);
  director = await sessionFor("director", ["languages::query", VIEW_ALL_PERMISSION]);
});

after(async () => {
  await app.close();
  cleanUp();
});

afterEach(() => mock.restoreAll());

// 1 active, 2 pending of someone else, 3 pending of the member, 4 deleted.
const rows = (level) => [
  { id: "1", stateAccept: "ACTIVE", accessLevel: null },
  { id: "2", stateAccept: "PENDING", accessLevel: null },
  { id: "3", stateAccept: "PENDING", accessLevel: level },
  { id: "4", stateAccept: "DELETED", accessLevel: level },
];

const fakeDatabase = (access = rows("OWNER")) => {
  const queries = [];
  mock.method(sequelize, "query", async (sql, options) => {
    const text = typeof sql === "string" ? sql : sql.query;
    if (text.includes('AS "accessLevel"')) return access;
    queries.push({ text, replacements: options?.replacements });
    return [];
  });
  return queries;
};

/** The ids a query is limited to. */
const idsOf = ({ text, replacements }) =>
  replacements?.visibleIds ??
  text.match(/"id" IN \(([^)]*)\)/)?.[1].split(", ").map((id) => id.replaceAll("'", ""));

describe("the lists hold only the languages the session sees", () => {
  for (const url of [
    "/languages",
    "/languages/detail",
    "/languages/DOMAIN",
    "/languages/DOMAIN/detail",
    "/v2/languages?pageNumber=1&pageSize=5",
    "/v2/languages/pending?pageNumber=1&pageSize=5",
  ]) {
    for (const [who, expected] of [["member", ["1", "3"]], ["director", ["1", "2", "3"]]]) {
      it(`${url} for a ${who}`, async () => {
        const queries = fakeDatabase();
        const res = await call(app.base, "GET", url, { token: who === "member" ? member : director });
        assert.equal(res.status, 200);
        assert.ok(queries.length > 0);
        for (const query of queries) {
          assert.deepEqual(idsOf(query), expected);
          // The column is text: an unquoted id is an error in PostgreSQL.
          assert.doesNotMatch(query.text, /"id" IN \(\d/);
        }
      });
    }

    it(`${url} when nothing is visible`, async () => {
      fakeDatabase([]);
      const res = await call(app.base, "GET", url, { token: member });
      assert.equal(res.status, 200);
      assert.deepEqual((await res.json()).data, []);
    });
  }

  it("an error of the lookup shows nothing", async () => {
    mock.method(sequelize, "query", async () => {
      throw new Error("no database");
    });
    for (const url of ["/languages/detail", "/v2/languages", "/v2/languages/pending"]) {
      const res = await call(app.base, "GET", url, { token: member });
      assert.ok(res.status >= 400);
    }
  });
});

describe("GET /v2/languages/deleted", () => {
  it("is empty, without a query, for a member", async () => {
    const queries = fakeDatabase();
    const res = await call(app.base, "GET", "/v2/languages/deleted", { token: member });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual([body.data, body.totalCount], [[], 0]);
    assert.deepEqual(queries, []);
  });

  it("is read for the language director", async () => {
    const queries = fakeDatabase();
    const res = await call(app.base, "GET", "/v2/languages/deleted", { token: director });
    assert.equal(res.status, 200);
    assert.ok(queries.length > 0);
  });
});

describe("the routes without a session", () => {
  for (const url of ["/v2/languages/semantics", "/v2/languages/elements/draws"]) {
    it(`${url} reads the active languages only`, async () => {
      const queries = fakeDatabase();
      const res = await call(app.base, "GET", url);
      assert.equal(res.status, 200);
      assert.equal(queries.length, 2);
      for (const { text } of queries) assert.match(text, /"stateAccept" = 'ACTIVE'/);
    });
  }
});

describe("GET /languages/byId/:id", () => {
  const read = async (token, id, language, level) => {
    mock.method(sequelize, "query", async (sql) => {
      const text = typeof sql === "string" ? sql : sql.query;
      return text.includes('"user_language"') ? (level ? { access_level: level } : null) : language;
    });
    const res = await call(app.base, "GET", `/languages/byId/${id}`, { token });
    return [res.status, await res.text()];
  };
  const pending = { id: "7", stateAccept: "PENDING" };

  it("gives the same 404 for unknown, deleted, private and malformed", async () => {
    const answers = [
      await read(member, 7, null),
      await read(member, 7, { id: "7", stateAccept: "DELETED" }, "OWNER"),
      await read(member, 7, pending),
      await read(member, "abc", pending),
      await read(director, 7, { id: "7", stateAccept: "DELETED" }),
    ];
    assert.equal(answers[0][0], 404);
    for (const answer of answers) assert.deepEqual(answer, answers[0]);
  });

  it("answers the owner, the collaborator and the director", async () => {
    assert.equal((await read(member, 7, pending, "OWNER"))[0], 200);
    assert.equal((await read(member, 7, pending, "SHARED"))[0], 200);
    assert.equal((await read(director, 7, pending))[0], 200);
    assert.equal((await read(member, 7, { id: "7", stateAccept: "ACTIVE" }))[0], 200);
  });
});

describe("accessLevel is the level of the session, not of the owner", () => {
  const link = (access_level) => ({ access_level, user: { id: "o", name: "Owner" } });
  const read = async (url, level) => {
    fakeDatabase(rows(level));
    mock.method(OrmLanguage, "count", async () => 1);
    mock.method(OrmLanguage, "findAll", async ({ include }) => {
      const own = include.find(({ as }) => as === "userPermission");
      assert.deepEqual(own.where, { user_id: "director" });
      return [{ id: "3", userLanguages: [link("OWNER")], userPermission: level ? [link(level)] : [] }];
    });
    const res = await call(app.base, "GET", url, { token: director });
    assert.equal(res.status, 200);
    const [language] = (await res.json()).data;
    assert.equal(language.ownerName, "Owner");
    return language;
  };

  for (const url of ["/v2/languages/pending", "/v2/languages/deleted"]) {
    for (const level of ["OWNER", "SHARED"]) {
      it(`${url}: ${level}`, async () => assert.equal((await read(url, level)).accessLevel, level));
    }

    it(`${url}: absent without a link to the language`, async () =>
      assert.ok(!("accessLevel" in (await read(url, null)))));
  }
});

describe("GET /v2/languages/elements/draws", () => {
  it("skips a language whose elements are not an object, in the count and in the rows", async () => {
    const queries = fakeDatabase();
    await call(app.base, "GET", "/v2/languages/elements/draws");
    assert.equal(queries.length, 2);
    for (const { text } of queries) {
      assert.match(text, /jsonb_each\(\s*CASE WHEN jsonb_typeof\(.*\) = 'object'/);
    }
  });
});

describe("GET /v2/users/:userId/languages", () => {
  it("answers 500 when the request fails", async () => {
    mock.method(LanguageUseCase.prototype, "getLanguages", async () => {
      throw new Error("failure");
    });
    const res = await call(app.base, "GET", "/v2/users/member/languages", { token: member });
    assert.equal(res.status, 500);
    assert.equal((await res.json()).message, "Internal Server Error");
  });
});
