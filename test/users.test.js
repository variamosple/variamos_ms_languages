"use strict";
// EV-113, LGB-05: /v2/users/* needs a session; listing, sharing and
// unsharing are for the owner of the language, the list of collaborators
// for its owner and collaborators; accounts come with id and name only.
const { after, afterEach, before, describe, it, mock } = require("node:test");
const assert = require("node:assert/strict");
const { call, cleanUp, sessionFor, start } = require("./helpers");
const { languageOwnership } = require("../dist/Domain/Language/LanguageOwnership");
const { OrmUser } = require("../dist/Domain/Session/Entities/User");
const { OrmUserLanguage } = require("../dist/Domain/Language/Entities/UserLanguage");
const sequelize = require("../dist/DataProviders/dataBase/VariamosORM").default;

const OWNER = "owner-account";
const MEMBER = "member-account";
const OTHER = "other-account";
const LANGUAGE = 7;

const ROUTES = [
  ["GET", `/v2/users/shared/${LANGUAGE}`],
  ["GET", `/v2/users/${LANGUAGE}?name=ann`],
  ["POST", `/v2/users/share/${OTHER}/${LANGUAGE}`],
  ["POST", `/v2/users/unshare/${MEMBER}/${LANGUAGE}`],
  ["GET", `/v2/users/${OWNER}/languages`],
];

let app;
const tokens = {};
let db;

before(async () => {
  app = await start();
  for (const id of [OWNER, MEMBER, OTHER]) tokens[id] = await sessionFor(id);
});

after(async () => {
  await app.close();
  cleanUp();
});

afterEach(() => mock.restoreAll());

/** Access levels from a table; the queries recorded, with fixed answers. */
const fakeDatabase = () => {
  db = { calls: [], where: null, attributes: null };
  mock.method(languageOwnership, "accessLevel", async (userId, languageId) => {
    if (languageId !== LANGUAGE) return null;
    return { [OWNER]: "OWNER", [MEMBER]: "SHARED" }[userId] ?? null;
  });
  mock.method(OrmUserLanguage, "findAll", async () => {
    db.calls.push("user_language");
    return [{ user_id: OWNER }, { user_id: MEMBER }];
  });
  mock.method(OrmUser, "count", async () => 1);
  mock.method(OrmUser, "findAll", async (options) => {
    db.calls.push("user");
    db.where = options.where;
    db.attributes = options.attributes;
    db.limit = options.limit;
    return [{ id: "u1", name: "Ann", email: "ann@test", user: "ann" }];
  });
  mock.method(sequelize, "query", async (sql, options) => {
    db.calls.push(sql.trim().split(/\s+/)[0]);
    db.sql = sql;
    db.replacements = options?.replacements;
    return [{ id: MEMBER, name: "Member", email: "member@test", user: "member" }];
  });
};

describe("without a session", () => {
  for (const [method, url] of ROUTES) {
    it(`${method} ${url} answers 401 and reads nothing`, async () => {
      fakeDatabase();
      const res = await call(app.base, method, url);
      assert.equal(res.status, 401);
      assert.deepEqual(db.calls, []);
    });
  }

  it("the former open paths under /v2/users answer 401", async () => {
    fakeDatabase();
    for (const url of ["/v2/users/public", "/v2/users/version", "/v2/users/deleted"]) {
      const res = await call(app.base, "GET", url);
      assert.equal(res.status, 401, url);
    }
    assert.deepEqual(db.calls, []);
  });
});

describe("with the session of an account outside the language", () => {
  for (const [method, url] of ROUTES.slice(0, 4)) {
    it(`${method} ${url} answers 403`, async () => {
      fakeDatabase();
      const res = await call(app.base, method, url, { token: tokens[OTHER] });
      assert.equal(res.status, 403);
      assert.deepEqual(db.calls, []);
    });
  }

  it("cannot read the languages of another account (unchanged)", async () => {
    fakeDatabase();
    const res = await call(app.base, "GET", `/v2/users/${OWNER}/languages`, { token: tokens[OTHER] });
    assert.equal(res.status, 403);
  });
});

describe("with the session of a collaborator", () => {
  it("reads the collaborators, id and name only", async () => {
    fakeDatabase();
    const res = await call(app.base, "GET", `/v2/users/shared/${LANGUAGE}`, { token: tokens[MEMBER] });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.deepEqual(json.data, [{ id: MEMBER, name: "Member" }]);
    assert.deepEqual(db.replacements, { languageId: String(LANGUAGE) });
    assert.doesNotMatch(db.sql, /email/);
  });

  for (const [method, url] of ROUTES.slice(1, 4)) {
    it(`${method} ${url} answers 403`, async () => {
      fakeDatabase();
      const res = await call(app.base, method, url, { token: tokens[MEMBER] });
      assert.equal(res.status, 403);
      assert.deepEqual(db.calls, []);
    });
  }
});

describe("with the session of the owner", () => {
  it("searches active accounts by name, id and name only, 10 at most", async () => {
    fakeDatabase();
    const res = await call(app.base, "GET", `/v2/users/${LANGUAGE}?name=%20ann%20&pageSize=500&email=x`, { token: tokens[OWNER] });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.deepEqual(json.data, [{ id: "u1", name: "Ann" }]);
    assert.deepEqual(db.attributes, ["id", "name"]);
    assert.equal(db.limit, 10);
    assert.equal(db.where.is_enabled, true);
    assert.equal(db.where.is_deleted, false);
    assert.equal(db.where.email, undefined);
    const [like] = Object.getOwnPropertySymbols(db.where.name).map((s) => db.where.name[s]);
    assert.equal(like, "%ann%");
  });

  it("takes % and _ literally", async () => {
    fakeDatabase();
    const res = await call(app.base, "GET", `/v2/users/${LANGUAGE}?name=${encodeURIComponent("%_%")}`, { token: tokens[OWNER] });
    assert.equal(res.status, 200);
    const [like] = Object.getOwnPropertySymbols(db.where.name).map((s) => db.where.name[s]);
    assert.equal(like, "%\\%\\_\\%%");
  });

  it("refuses a search shorter than 3 characters, or none", async () => {
    fakeDatabase();
    for (const query of ["", "?name=", "?name=an", "?name=%20%20an%20", `?name=${"a".repeat(101)}`]) {
      const res = await call(app.base, "GET", `/v2/users/${LANGUAGE}${query}`, { token: tokens[OWNER] });
      assert.equal(res.status, 400, query);
    }
    assert.deepEqual(db.calls, []);
  });

  it("shares and unshares; unshare never removes the owner", async () => {
    fakeDatabase();
    let res = await call(app.base, "POST", `/v2/users/share/${OTHER}/${LANGUAGE}`, { token: tokens[OWNER] });
    assert.equal(res.status, 200);
    assert.deepEqual(db.replacements, { userId: OTHER, languageId: String(LANGUAGE) });
    res = await call(app.base, "POST", `/v2/users/unshare/${MEMBER}/${LANGUAGE}`, { token: tokens[OWNER] });
    assert.equal(res.status, 200);
    assert.match(db.sql, /access_level = 'SHARED'/);
  });

  it("gets 400 for a language identifier that is not a positive integer", async () => {
    fakeDatabase();
    const res = await call(app.base, "GET", "/v2/users/shared/abc", { token: tokens[OWNER] });
    assert.equal(res.status, 400);
  });
});
