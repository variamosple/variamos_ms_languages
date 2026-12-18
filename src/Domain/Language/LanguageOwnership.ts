import { OrmExternalFunction } from "./Entities/ExternalFuntion";
import { OrmUserLanguage } from "./Entities/UserLanguage";

/**
 * Who may change what belongs to a language (EV-113, LGB-04): its owner,
 * the account linked to it with the access level OWNER in user_language.
 * Collaborators (SHARED) and approvers are not owners. The lookups are on
 * one object so that the tests can replace them.
 *
 * language.id, user_language.language_id and external_function.language_id
 * are text columns in the database: a language id is compared as text
 * (text = integer is an error in PostgreSQL).
 */
export const languageOwnership = {
  /** The access level of an account on a language (OWNER, SHARED), or null. */
  async accessLevel(userId: string, languageId: number): Promise<string | null> {
    const row = await OrmUserLanguage.findOne({
      where: { user_id: userId, language_id: String(languageId) as unknown as number },
    });
    const level = row?.access_level;
    return level ? level.trim().toUpperCase() : null;
  },

  async isOwner(userId: string, languageId: number): Promise<boolean> {
    return (await languageOwnership.accessLevel(userId, languageId)) === "OWNER";
  },

  /** The language of an external function, or null if there is none. */
  async externalFunctionLanguage(externalFunctionId: number): Promise<number | null> {
    const row = (await OrmExternalFunction.findOne({
      attributes: ["language_id"],
      where: { id: externalFunctionId },
      raw: true,
    })) as { language_id?: number | null } | null;
    return positiveId(String(row?.language_id ?? ""));
  },
};

/** A positive integer from a path parameter, or null. */
export const positiveId = (value: unknown): number | null => {
  if (typeof value !== "string" || !/^\d{1,9}$/.test(value)) {
    return null;
  }
  const id = Number(value);
  return id > 0 ? id : null;
};
