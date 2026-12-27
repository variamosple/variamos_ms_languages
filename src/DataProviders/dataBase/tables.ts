import { Config } from "../../Config";

/**
 * Where the tables are. The languages service owns language, user_language and
 * external_function, in the schema DB_SCHEMA. The accounts belong to the admin
 * service, in the schema variamos: while the service shares that schema it
 * reads the table, and from a schema of its own it reads the view that the
 * admin publishes for the other services.
 */
const ADMIN_SCHEMA = "variamos";

const schemaName = (name: string): string => {
  // Written into SQL text: only a plain identifier is accepted.
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) {
    throw new Error("DB_SCHEMA must be a plain lowercase identifier");
  }
  return name;
};

export const LANGUAGES_SCHEMA = schemaName(Config.DB.SCHEMA);

export const ACCOUNTS = {
  schema: ADMIN_SCHEMA,
  table: LANGUAGES_SCHEMA === ADMIN_SCHEMA ? "user" : "pub_user",
};

export const TABLES = {
  language: `${LANGUAGES_SCHEMA}.language`,
  userLanguage: `${LANGUAGES_SCHEMA}.user_language`,
  account: `${ACCOUNTS.schema}.${ACCOUNTS.table}`,
};
