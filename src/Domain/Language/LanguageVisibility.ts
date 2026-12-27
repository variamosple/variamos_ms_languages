import { SessionUser } from "@variamosple/variamos-security";
import { QueryTypes } from "sequelize";
import sequelizeVariamos from "../../DataProviders/dataBase/VariamosORM";
import { TABLES } from "../../DataProviders/dataBase/tables";

/**
 * Who sees a language (EV-77, LGB-07, LGB-63). One decision,
 * canViewLanguage, for every route that reads languages for a session:
 * an active language is public, a deleted one is hidden, any other state is
 * for its owner, its collaborators and the language director.
 */

type Actor = Pick<SessionUser, "permissions"> | null | undefined;

/** Held by the language director and by the administrator. */
export const VIEW_ALL_PERMISSION = "languages::get::all";

export interface LanguageAccess {
  stateAccept?: string | null;
  /** The level of the actor in user_language: OWNER, SHARED, or null. */
  accessLevel?: string | null;
}

/** Whether the session sees the languages of everyone, deleted ones listed. */
export const seesAllLanguages = (actor: Actor): boolean =>
  !!actor?.permissions?.includes(VIEW_ALL_PERMISSION);

export const canViewLanguage = (
  actor: Actor,
  { stateAccept, accessLevel }: LanguageAccess,
): boolean => {
  if (stateAccept === "ACTIVE") return true;
  if (stateAccept === "DELETED") return false;
  const level = accessLevel?.trim().toUpperCase();
  return level === "OWNER" || level === "SHARED" || seesAllLanguages(actor);
};

/** On one object so that the tests can replace the lookup. */
export const languageVisibility = {
  /** State of every language, with the access level of the account. */
  async accessRows(
    userId: string,
  ): Promise<(LanguageAccess & { id: string })[]> {
    return sequelizeVariamos.query(
      `
        SELECT l.id, l."stateAccept", ul.access_level AS "accessLevel"
        FROM ${TABLES.language} AS l
        LEFT JOIN ${TABLES.userLanguage} AS ul
          ON ul.language_id = l.id AND ul.user_id = :userId
      `,
      { type: QueryTypes.SELECT, replacements: { userId } },
    );
  },

  /** Whether the session sees one language; false when it does not exist. */
  async isVisible(
    actor: SessionUser | null | undefined,
    languageId: number,
  ): Promise<boolean> {
    // language.id is a text column: the id is compared as text.
    const [row] = await sequelizeVariamos.query<LanguageAccess>(
      `
        SELECT l."stateAccept", ul.access_level AS "accessLevel"
        FROM ${TABLES.language} AS l
        LEFT JOIN ${TABLES.userLanguage} AS ul
          ON ul.language_id = l.id AND ul.user_id = :userId
        WHERE l.id = :languageId
      `,
      {
        type: QueryTypes.SELECT,
        replacements: { userId: actor?.id ?? "", languageId: String(languageId) },
      },
    );
    return !!row && canViewLanguage(actor, row);
  },

  /** The ids, as text like the column, of the languages the session sees. */
  async visibleIds(actor: SessionUser | null | undefined): Promise<string[]> {
    const rows = await languageVisibility.accessRows(actor?.id ?? "");
    return rows
      .filter((row) => canViewLanguage(actor, row))
      .map((row) => String(row.id));
  },
};
