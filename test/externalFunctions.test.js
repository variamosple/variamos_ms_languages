"use strict";
// EV-113, LGB-04: the routes of the external functions need a session;
// reading them is for a session that sees the language;
// creating, changing and deleting one is for the owner of the language.
const { after, afterEach, before, describe, it, mock } = require("node:test");
const assert = require("node:assert/strict");
const { call, cleanUp, sessionFor, start } = require("./helpers");
const { languageOwnership } = require("../dist/Domain/Language/LanguageOwnership");
const { VIEW_ALL_PERMISSION } = require("../dist/Domain/Language/LanguageVisibility");
const sequelize = require("../dist/DataProviders/dataBase/VariamosORM").default;
const { OrmExternalFunction } = require("../dist/Domain/Language/Entities/ExternalFuntion");

const OWNER = "owner-account";
const OTHER = "other-account";
const LANGUAGE = 7;
const OTHER_LANGUAGE = 8;
const FUNCTION_ID = 41;

const body = (extra = {}) => ({
  transactionId: "t",
  data: { name: "n", label: "l", url: "https://example.test/f", resulting_action: "download", ...extra },
});

const ROUTES = [
  ["GET", `/languages/${LANGUAGE}/externalfunctions`],
  ["POST", `/languages/${LANGUAGE}/externalfunctions`, body()],
  ["PUT", `/externalfunctions/${FUNCTION_ID}`, body()],
  ["DELETE", `/externalfunctions/${FUNCTION_ID}`],
];

let app;
let ownerToken;
let otherToken;
let dbCalls;

before(async () => {
  app = await start();
  ownerToken = await sessionFor(OWNER);
  otherToken = await sessionFor(OTHER);
});

after(async () => {
  await app.close();
  cleanUp();
});

/** Ownership answered from a table; the ORM writes counted, never run. */
const fakeDatabase = () => {
  dbCalls = [];
  mock.method(languageOwnership, "accessLevel", async (userId, languageId) =>
    userId === OWNER && languageId === LANGUAGE ? "OWNER" : null,
  );
  mock.method(languageOwnership, "externalFunctionLanguage", async (id) =>
    id === FUNCTION_ID ? LANGUAGE : null,
  );
  for (const name of ["findAll", "create", "update", "destroy"]) {
    mock.method(OrmExternalFunction, name, async (...args) => {
      dbCalls.push(name);
      return name === "findAll" ? [] : name === "update" ? [1] : name === "destroy" ? 1 : { id: 1 };
    });
  }
};

afterEach(() => mock.restoreAll());

describe("without a session", () => {
  for (const [method, url, payload] of ROUTES) {
    it(`${method} ${url} answers 401 and touches nothing`, async () => {
      fakeDatabase();
      const res = await call(app.base, method, url, { body: payload });
      assert.equal(res.status, 401);
      assert.deepEqual(dbCalls, []);
    });
  }

  it("refuses a token signed with another key", async () => {
    fakeDatabase();
    const forged = ownerToken.split(".").slice(0, 2).join(".") + ".c2lnbmF0dXJl";
    const res = await call(app.base, "DELETE", `/externalfunctions/${FUNCTION_ID}`, { token: forged });
    assert.equal(res.status, 401);
    assert.deepEqual(dbCalls, []);
  });
});

describe("with the session of another account", () => {
  for (const [method, url, payload] of ROUTES.slice(1)) {
    it(`${method} ${url} answers 403 and writes nothing`, async () => {
      fakeDatabase();
      const res = await call(app.base, method, url, { token: otherToken, body: payload });
      assert.equal(res.status, 403);
      assert.deepEqual(dbCalls, []);
    });
  }
});

describe("with the session of the owner", () => {
  it("creates an external function (cookie)", async () => {
    fakeDatabase();
    const res = await call(app.base, "POST", `/languages/${LANGUAGE}/externalfunctions`, { token: ownerToken, body: body() });
    assert.equal(res.status, 200);
    assert.deepEqual(dbCalls, ["create"]);
  });

  it("changes it (Bearer)", async () => {
    fakeDatabase();
    const res = await call(app.base, "PUT", `/externalfunctions/${FUNCTION_ID}`, { bearer: ownerToken, body: body({ language_id: LANGUAGE }) });
    assert.equal(res.status, 200);
    assert.deepEqual(dbCalls, ["update"]);
  });

  it("deletes it", async () => {
    fakeDatabase();
    const res = await call(app.base, "DELETE", `/externalfunctions/${FUNCTION_ID}`, { token: ownerToken });
    assert.equal(res.status, 200);
    assert.deepEqual(dbCalls, ["destroy"]);
  });

  it("cannot move it to a language it does not own", async () => {
    fakeDatabase();
    const res = await call(app.base, "PUT", `/externalfunctions/${FUNCTION_ID}`, { token: ownerToken, body: body({ language_id: OTHER_LANGUAGE }) });
    assert.equal(res.status, 403);
    assert.deepEqual(dbCalls, []);
  });

  it("cannot create one on a language it does not own", async () => {
    fakeDatabase();
    const res = await call(app.base, "POST", `/languages/${OTHER_LANGUAGE}/externalfunctions`, { token: ownerToken, body: body() });
    assert.equal(res.status, 403);
    assert.deepEqual(dbCalls, []);
  });

  it("gets 404 for an external function that does not exist", async () => {
    fakeDatabase();
    const res = await call(app.base, "DELETE", "/externalfunctions/999", { token: ownerToken });
    assert.equal(res.status, 404);
    assert.deepEqual(dbCalls, []);
  });

  it("gets 400 for an identifier that is not a positive integer", async () => {
    fakeDatabase();
    for (const url of ["/externalfunctions/abc", "/externalfunctions/0", "/languages/1e3/externalfunctions"]) {
      const method = url.startsWith("/languages") ? "POST" : "DELETE";
      const res = await call(app.base, method, url, { token: ownerToken, body: body() });
      assert.equal(res.status, 400, url);
    }
    assert.deepEqual(dbCalls, []);
  });
});

describe("reading the external functions of a language", () => {
  /** `row`: state and access level of the language, or none when unknown. */
  const read = async (token, row, id = LANGUAGE) => {
    fakeDatabase();
    const lookups = [];
    mock.method(sequelize, "query", async (_sql, options) => {
      lookups.push(options.replacements);
      return row ? [row] : [];
    });
    const res = await call(app.base, "GET", `/languages/${id}/externalfunctions`, { token });
    return { status: res.status, body: await res.text(), lookups };
  };

  // [state, access level, any session, language director]
  for (const [stateAccept, accessLevel, session, director] of [
    ["ACTIVE", null, 200, 200],
    ["PENDING", null, 404, 200],
    [null, null, 404, 200],
    ["PENDING", "OWNER", 200, 200],
    ["PENDING", "SHARED", 200, 200],
    ["DELETED", null, 404, 404],
    ["DELETED", "OWNER", 404, 404],
  ]) {
    for (const [who, permissions, expected] of [
      ["a session", [], session],
      ["the director", [VIEW_ALL_PERMISSION], director],
    ]) {
      it(`${stateAccept}, linked as ${accessLevel}, ${who}: ${expected}`, async () => {
        const token = await sessionFor(OTHER, permissions);
        const { status, lookups } = await read(token, { stateAccept, accessLevel });
        assert.equal(status, expected);
        assert.deepEqual(dbCalls, expected === 200 ? ["findAll"] : []);
        // language.id is a text column.
        assert.deepEqual(lookups, [{ userId: OTHER, languageId: String(LANGUAGE) }]);
      });
    }
  }

  it("gives the same 404 for unknown, deleted, private and malformed", async () => {
    const answers = [
      await read(otherToken, null),
      await read(otherToken, { stateAccept: "DELETED", accessLevel: "OWNER" }),
      await read(otherToken, { stateAccept: "PENDING", accessLevel: null }),
      await read(otherToken, null, "abc"),
    ];
    assert.equal(answers[0].status, 404);
    assert.equal(JSON.parse(answers[0].body).message, "Language not found.");
    for (const { status, body } of answers) {
      assert.deepEqual([status, body], [answers[0].status, answers[0].body]);
    }
  });

  it("shows nothing when the lookup fails", async () => {
    fakeDatabase();
    mock.method(sequelize, "query", async () => {
      throw new Error("no database");
    });
    const res = await call(app.base, "GET", `/languages/${LANGUAGE}/externalfunctions`, { token: otherToken });
    assert.equal(res.status, 500);
    assert.deepEqual(dbCalls, []);
  });
});

describe("deleting an external function that another request has just deleted", () => {
  it("answers 404", async () => {
    fakeDatabase();
    mock.method(OrmExternalFunction, "destroy", async () => 0);
    const res = await call(app.base, "DELETE", `/externalfunctions/${FUNCTION_ID}`, { token: ownerToken });
    assert.equal(res.status, 404);
    assert.equal((await res.json()).message, "External function not found.");
  });
});
