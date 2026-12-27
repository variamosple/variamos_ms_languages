"use strict";
// Runs every query of the service without a database and gives back the SQL
// text, with the schema read from DB_SCHEMA as it is when this is required.
const { mock } = require("node:test");
const sequelize = require("../dist/DataProviders/dataBase/VariamosORM").default;
require("../dist/app");

const repository = (name, instance) =>
  require(`../dist/DataProviders/repository/${name}`)[instance];

const capture = async () => {
  const sql = [];
  mock.method(sequelize, "query", async (query, options) => {
    sql.push(typeof query === "string" ? query : query.query);
    return options?.type === "SELECT" ? [] : [[], {}];
  });
  const languages = repository("Language/LanguagesRepository", "LanguageRepositoryInstance");
  const admin = repository("Language/AdminLanguagesRepository", "AdminLanguageRepositoryInstance");
  const users = repository("Session/UsersRepository", "UsersRepositoryInstance");
  const { languageVisibility } = require("../dist/Domain/Language/LanguageVisibility");
  const { languageOwnership } = require("../dist/Domain/Language/LanguageOwnership");
  const entities = require("../dist/Domain/Language/Entities/Language");
  const request = { transactionId: "t", data: { userId: "u", languageId: 7, name: "n", pageNumber: 1, pageSize: 5 } };

  mock.method(console, "log", () => {});
  mock.method(console, "error", () => {});
  for (const query of [
    () => languages.getLanguages(request, false),
    () => languages.getPublicLanguages(request),
    () => languages.getDeletedLanguages(request),
    () => languages.getPendingLanguages(request),
    () => languages.getLanguageSemantics(request),
    () => languages.getLanguageElementsDraw(request),
    () => languages.getSharedUsersByLanguage(7),
    () => languages.shareLanguageWithUser(7, "u"),
    () => languages.unshareLanguageWithUser(7, "u"),
    () => admin.getLanguages(request),
    () => admin.deleteLanguage({ transactionId: "t", data: 7 }),
    () => admin.updateLanguage({ transactionId: "t", data: { id: 7, name: "n" } }),
    () => users.getUsersNotShared(request),
    () => languageVisibility.accessRows("u"),
    () => languageVisibility.isVisible({ id: "u" }, 7),
    () => languageOwnership.accessLevel("u", 7),
    () => languageOwnership.externalFunctionLanguage(7),
    () => entities.SearchLanguagesByTypeAndUser("DOMAIN", "u"),
    () => entities.SearchLanguagesByUser({ id: "u" }),
  ]) {
    await query();
  }
  mock.restoreAll();
  return sql;
};

/** The tables named by the queries, without quotes. */
const tablesOf = (sql) =>
  [...new Set(sql.flatMap((text) =>
    [...text.replace(/"/g, "").matchAll(/\b(?:FROM|JOIN|INTO|UPDATE)\s+\(?(\w+\.\w+)/g)].map((m) => m[1]),
  ))].sort((a, b) => Number(a > b) - Number(a < b));

module.exports = { capture, sequelize, tablesOf };
