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
const CREATE = { id: 1 };
const APPROVE = { id: 2 };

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
let token;

before(async () => {
  app = await start();
  token = await sessionFor(ACCOUNT, ["languages::update", "languages::delete"]);
});

after(async () => {
  await app.close();
  cleanUp();
});

afterEach(() => mock.restoreAll());

/** Answers the permissions and the access level; records the queries. */
const fakeDatabase = (permissions, level) => {
  const queries = [];
  mock.method(sequelize, "query", async (sql, options) => {
    const text = typeof sql === "string" ? sql : sql.query;
    queries.push({ text, bind: options?.bind ?? sql.bind });
    if (text.includes("sp_view_permissions_by_user")) return [permissions, {}];
    if (text.includes('"user_language"')) return level ? { access_level: level } : null;
    return 1;
  });
  return queries;
};

const update = () =>
  call(app.base, "PUT", `/languages/${LANGUAGE}`, { token, body: BODY });
const remove = () =>
  call(app.base, "DELETE", `/languages/${LANGUAGE}/${ACCOUNT}`, { token });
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
