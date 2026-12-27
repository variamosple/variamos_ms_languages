"use strict";
// The rights on a language come from the session token, and the values of a
// request reach the database as bound parameters, never inside the SQL text.
const { after, afterEach, before, describe, it, mock } = require("node:test");
const assert = require("node:assert/strict");
const { call, cleanUp, sessionFor, start } = require("./helpers");
const sequelize = require("../dist/DataProviders/dataBase/VariamosORM").default;

const ACCOUNT = "o'brien-account";
const CREATE = "deprecated-duplicate-languages::create";
const APPROVE = "languages::publish::pending";

let app;

before(async () => {
  app = await start();
});

after(async () => {
  await app.close();
  cleanUp();
});

afterEach(() => mock.restoreAll());

const recordQueries = (answer) => {
  const queries = [];
  mock.method(sequelize, "query", async (sql, options) => {
    const text = typeof sql === "string" ? sql : sql.query;
    queries.push({ text, bind: options?.bind ?? sql.bind });
    return answer;
  });
  return queries;
};

describe("GET /languagesbyuser/:userId", () => {
  for (const [who, held, publishes, develops] of [
    ["a reader", [], false, false],
    ["a developer", [CREATE], false, true],
    ["a director", [APPROVE], true, false],
  ]) {
    it(`binds the account and the rights of ${who}`, async () => {
      const queries = recordQueries([[{ id: "1", name: "n" }], {}]);
      const token = await sessionFor(ACCOUNT, ["languages::query", ...held]);
      const res = await call(app.base, "GET", "/languagesbyuser/someone-else", { token });
      assert.equal(res.status, 200);
      assert.deepEqual((await res.json()).data, [{ id: "1", name: "n" }]);
      assert.equal(queries.length, 1);
      assert.deepEqual(queries[0].bind, [ACCOUNT, publishes, develops]);
      assert.ok(!queries[0].text.includes(ACCOUNT));
    });
  }
});

describe("the state of a language", () => {
  const publish = async (held) => {
    const token = await sessionFor(ACCOUNT, ["languages::approve", ...held]);
    return call(app.base, "PUT", `/languages/7/${ACCOUNT}/stateAccept`, {
      token,
      body: { params: { stateAccept: "ACTIVE" } },
    });
  };

  it("is written for a session that holds the publication right", async () => {
    const queries = recordQueries([1]);
    assert.equal((await publish([APPROVE])).status, 200);
    assert.equal(queries.filter((q) => q.text.startsWith("UPDATE")).length, 1);
  });

  it("is refused without it, and nothing is queried", async () => {
    const queries = recordQueries([1]);
    assert.equal((await publish([CREATE])).status, 400);
    assert.equal(queries.length, 0);
  });
});

describe("creating a language", () => {
  it("is refused to a session without the rights, and nothing is queried", async () => {
    const queries = recordQueries([]);
    const token = await sessionFor(ACCOUNT, ["languages::create"]);
    const res = await call(app.base, "POST", "/languages", {
      token,
      body: {
        transactionId: "t",
        data: { name: "n", type: "DOMAIN", abstractSyntax: {}, concreteSyntax: {}, semantics: {} },
      },
    });
    assert.equal(res.status, 400);
    assert.equal(queries.length, 0);
  });
});
