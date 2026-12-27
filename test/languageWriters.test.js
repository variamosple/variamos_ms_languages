"use strict";
// Who changes and who deletes a language by /languages/:id: the owner does
// both, a collaborator (SHARED) only changes it, an approver does both on any
// language. The access level is read by a text id. The queries are recorded;
// nothing reaches a database.
const { after, afterEach, before, describe, it, mock } = require("node:test");
const assert = require("node:assert/strict");
const { call, cleanUp, sessionFor, start } = require("./helpers");
const sequelize = require("../dist/DataProviders/dataBase/VariamosORM").default;

const ACCOUNT = "session-account";
const LANGUAGE = 7;
const CREATE = "deprecated-duplicate-languages::create";
const APPROVE = "languages::publish::pending";

const BODY = {
  transactionId: "t",
  data: {
    name: "n",
    type: "DOMAIN",
    stateAccept: "ACTIVE",
    abstractSyntax: {},
    concreteSyntax: {},
    semantics: {},
  },
};

let app;
let tokens;

before(async () => {
  app = await start();
  const routes = ["languages::update", "languages::delete"];
  const rights = [[], [CREATE], [CREATE, APPROVE]];
  tokens = new Map(await Promise.all(rights.map(async (held) =>
    [held.length, await sessionFor(ACCOUNT, [...routes, ...held])])));
});

after(async () => {
  await app.close();
  cleanUp();
});

afterEach(() => mock.restoreAll());

/** The session of the next requests holds the permissions; the database answers
 * the access level and the rows changed. Records the queries. */
let token;
const fakeDatabase = (permissions, level, changed = 1) => {
  token = tokens.get(permissions.length);
  const queries = [];
  mock.method(sequelize, "query", async (sql, options) => {
    const text = typeof sql === "string" ? sql : sql.query;
    queries.push({ text, bind: options?.bind ?? sql.bind });
    if (text.includes('"user_language"')) return level ? { access_level: level } : null;
    return changed;
  });
  return queries;
};

const update = () =>
  call(app.base, "PUT", `/languages/${LANGUAGE}`, { token, body: BODY });
const remove = (id = LANGUAGE) =>
  call(app.base, "DELETE", `/languages/${id}/${ACCOUNT}`, { token });
const writes = (queries) => queries.filter((q) => q.text.startsWith("UPDATE"));

// access_level is a padded or a plain text: both are read.
const CASES = [
  ["the owner", [CREATE], "OWNER", { update: 200, delete: 200 }],
  ["the owner, padded level", [CREATE], "OWNER     ", { update: 200, delete: 200 }],
  ["a collaborator", [CREATE], "SHARED", { update: 200, delete: 400 }],
  ["another account", [CREATE], null, { update: 400, delete: 400 }],
  ["an owner without the create permission", [], "OWNER", { update: 400, delete: 400 }],
  ["an approver without a link", [CREATE, APPROVE], null, { update: 200, delete: 200 }],
];

for (const [name, action] of [["update", update], ["delete", remove]]) {
  describe(`${name} a language`, () => {
    for (const [who, permissions, level, expected] of CASES) {
      it(`${who}: ${expected[name]}`, async () => {
        const queries = fakeDatabase(permissions, level);
        const res = await action();
        assert.equal(res.status, expected[name]);
        assert.equal(writes(queries).length, expected[name] === 200 ? 1 : 0);
      });
    }

    it("reads the access level by a text id", async () => {
      const queries = fakeDatabase([CREATE], "OWNER");
      await action();
      const access = queries.find((q) => q.text.includes('"user_language"'));
      assert.match(access.text, new RegExp(`"language_id" = '${LANGUAGE}'`));
    });
  });
}

describe("the state written", () => {
  it("goes back to PENDING when the owner changes the language", async () => {
    const queries = fakeDatabase([CREATE], "OWNER");
    await update();
    assert.ok(writes(queries)[0].bind.includes("PENDING"));
    assert.ok(!writes(queries)[0].bind.includes("ACTIVE"));
  });

  it("is DELETED when the owner deletes it: the row stays", async () => {
    const queries = fakeDatabase([CREATE], "OWNER");
    await remove();
    assert.ok(writes(queries)[0].bind.includes("DELETED"));
  });
});

describe("delete a language that is not there", () => {
  const NOT_FOUND = { message: "Language not found.", transactionId: "deleteLanguage_" };
  const answer = async (res) => {
    const { message, transactionId } = await res.json();
    return [res.status, { message, transactionId }];
  };

  // Unknown, already deleted, or deleted by a request at the same time: no
  // row changes.
  for (const [who, permissions, level] of [
    ["an approver", [CREATE, APPROVE], null],
    ["the owner", [CREATE], "OWNER"],
  ]) {
    it(`${who} gets 404 when no row changes`, async () => {
      const queries = fakeDatabase(permissions, level, 0);
      assert.deepEqual(await answer(await remove()), [404, NOT_FOUND]);
      assert.equal(writes(queries).length, 1);
    });
  }

  it("changes only a row that is not deleted yet, a null state included", async () => {
    const queries = fakeDatabase([CREATE, APPROVE], null);
    assert.equal((await remove()).status, 200);
    assert.match(
      writes(queries)[0].text,
      /"id" = \S+ AND \("stateAccept" != \S+ OR "stateAccept" IS NULL\)/,
    );
  });

  for (const id of ["abc", "0", `${LANGUAGE}abc`, "1e3"]) {
    it(`an approver gets 404 for the id ${id}, nothing is written`, async () => {
      const queries = fakeDatabase([CREATE, APPROVE], null);
      assert.deepEqual(await answer(await remove(id)), [404, NOT_FOUND]);
      assert.deepEqual(writes(queries), []);
    });
  }

  it("the owner cannot delete by an id followed by letters", async () => {
    const queries = fakeDatabase([CREATE], "OWNER");
    assert.equal((await remove(`${LANGUAGE}abc`)).status, 400);
    assert.deepEqual(writes(queries), []);
  });
});
