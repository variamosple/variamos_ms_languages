import { SessionUser } from "@variamosple/variamos-security";

/**
 * The permissions, as the session token names them, that decide what the
 * /languages routes let an account do with a language. The names are those of
 * the permissions 1 and 2 of the database.
 */
export const DEVELOP_PERMISSION = "deprecated-duplicate-languages::create";
export const PUBLISH_PERMISSION = "languages::publish::pending";

export const languageRights = (actor: SessionUser | null | undefined) => {
  const permissions = actor?.permissions ?? [];
  return {
    /** Creates languages, changes and deletes those it is linked to. */
    develops: permissions.includes(DEVELOP_PERMISSION),
    /** Does the same on every language, and publishes. */
    publishes: permissions.includes(PUBLISH_PERMISSION),
  };
};
