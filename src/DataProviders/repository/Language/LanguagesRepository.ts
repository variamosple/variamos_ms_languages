import { QueryTypes } from "sequelize";
import { PagedModel } from "../../../Domain/Core/Entities/PagedModel";
import { RequestModel } from "../../../Domain/Core/Entities/RequestModel";
import { ResponseModel } from "../../../Domain/Core/Entities/ResponseModel";
import { LanguageElementDraw } from "../../../Domain/Language/Entities/LanguageElementDraw";
import { LanguageFilter } from "../../../Domain/Language/Entities/LanguageFilter";
import { LanguageSemantic } from "../../../Domain/Language/Entities/LanguageSemantic";
import { Language } from "../../../Domain/Language/Entities/LanguageV2";
import { OrmLanguage } from "../../../Domain/Language/Entities/Language";
import { OrmUserLanguage } from "../../../Domain/Language/Entities/UserLanguage";
import { OrmUser } from "../../../Domain/Session/Entities/User";
import { SemanticsFilter } from "../../../Domain/Language/Entities/SemanticFilter";
import { User } from "../../../Domain/Session/Entities/User";
import sequelizeVariamos from "../../dataBase/VariamosORM";
import { BaseRepository } from "../BaseRepository";
import { TABLES } from "../../dataBase/tables";

/** The elements of a language, or none: jsonb_each fails on a non-object. */
const ELEMENTS_OBJECT = `
  CASE WHEN jsonb_typeof(language."concreteSyntax"->'elements') = 'object'
    THEN language."concreteSyntax"->'elements'
    ELSE '{}'::jsonb
  END`;

export class LanguageRepository extends BaseRepository {
  async getLanguages(
    request: RequestModel<LanguageFilter>,
    withDelete: boolean,
  ): Promise<ResponseModel<Language[]>> {
    const response = new ResponseModel<Language[]>(request.transactionId);
    try {
      const { data: filter = new LanguageFilter() } = request;
      const replacements = this.initilizeReplacements(filter);
      replacements.withDelete = withDelete ? null : "DELETED";
      if (filter.visibleIds?.length === 0) {
        response.totalCount = 0;
        response.data = [];
        return response;
      }
      const visible = filter.visibleIds ? "AND l.id IN (:visibleIds)" : "";
      response.totalCount = await sequelizeVariamos
        .query(
          `
            SELECT COUNT(DISTINCT l.id)
            FROM ${TABLES.language} AS l
            LEFT JOIN ${TABLES.userLanguage} AS ul ON (l.id = ul.language_id AND (:userId IS NOT NULL) AND (ul.access_level = 'OWNER' OR ul.access_level = 'SHARED') AND ul.user_id = :userId)
            WHERE (:name IS NULL OR l.name ILIKE '%' || :name || '%')
              AND (:userId IS NULL OR ul.user_id = :userId)
              AND (:status IS NULL OR l."stateAccept" = :status)
              AND (:withDelete IS NULL OR l."stateAccept" != :withDelete)
              ${visible};
              `,
          { type: QueryTypes.SELECT, replacements },
        )
        .then((result: any) => +result?.[0]?.count || 0);

      response.data = await sequelizeVariamos
        .query(
          `
            SELECT l.*, uo.name AS owner_name, uo.id AS owner_id, ul.access_level
            FROM ${TABLES.language} AS l
            JOIN ${TABLES.userLanguage} AS ul ON (l.id = ul.language_id) 
            JOIN ${TABLES.userLanguage} AS ulo ON (l.id = ulo.language_id AND ulo.access_level = 'OWNER')
            JOIN ${TABLES.account} AS uo ON (ulo.user_id = uo.id)
            WHERE (:name IS NULL OR l.name ILIKE '%' || :name || '%')
              AND (:userId IS NULL OR ul.user_id = :userId)
              AND (:status IS NULL OR l."stateAccept" = :status)
              AND (:userId IS NOT NULL OR ul.access_level = 'OWNER')
              AND (:withDelete IS NULL OR l."stateAccept" != :withDelete)
              ${visible}
              ORDER BY l.name
              LIMIT :pageSize OFFSET (:pageNumber - 1) * :pageSize;
              `,
          {
            type: QueryTypes.SELECT,
            replacements,
          },
        )
        .then((result: any[]) =>
          result.map<Language>((row) =>
            Language.builder()
              .setId(row.id)
              .setName(row.name)
              .setAbstractSyntax(row.abstractSyntax)
              .setConcreteSyntax(row.concreteSyntax)
              .setStateAccept(row.stateAccept)
              .setSemantics(row.semantics)
              .setType(row.type)
              .setOwnerName(row.owner_name)
              .setOwnerId(row.owner_id)
              .setAccessLevel(replacements.userId ? row.access_level : null)
              .setCreatedAt(row.createdAt)
              .setUpdatedAt(row.updatedAt)
              .build(),
          ),
        );
    } catch (error) {
      console.error("Error in getLanguages:", request, error);
      response.withError(500, "Internal server error");
    }

    return response;
  }
  async getPublicLanguages(
    request: RequestModel<LanguageFilter>,
  ): Promise<ResponseModel<Language[]>> {
    const response = new ResponseModel<Language[]>(request.transactionId);
    try {
      const { data: filter = new LanguageFilter() } = request;
      const { Op } = require("sequelize");
      response.totalCount = await OrmLanguage.count({
        where: {
          stateAccept: { [Op.eq]: "ACTIVE" },
        },
      });

      const results = await OrmLanguage.findAll({
        where: {
          stateAccept: { [Op.eq]: "ACTIVE" },
          ...(filter.name && { name: { [Op.iLike]: `%${filter.name}%` } }),
        },
        include: [
          {
            model: OrmUserLanguage,
            as: "userLanguages",
            where: { access_level: { [Op.eq]: "OWNER" } },
            required: true,
            include: [
              {
                model: OrmUser,
                as: "user",
              },
            ],
          },
          {
            model: OrmUserLanguage,
            as: "userPermission",
            where: { user_id: filter.userId},
            required: false,
          },
        ],
        order: [["name", "ASC"]],
        limit: filter.pageSize || undefined,
        offset:
        filter.pageNumber && filter.pageSize
        ? (filter.pageNumber - 1) * filter.pageSize
        : undefined,
      });

      response.data = results.map((row: any) =>
        Language.builder()
          .setId(row.id)
          .setName(row.name)
          .setAbstractSyntax(row.abstractSyntax)
          .setConcreteSyntax(row.concreteSyntax)
          .setStateAccept(row.stateAccept)
          .setSemantics(row.semantics)
          .setType(row.type)
          .setOwnerName(row.userLanguages[0]?.user?.name)
          .setOwnerId(row.userLanguages[0]?.user?.id)
          .setAccessLevel(row.userPermission[0]?.access_level)
          .setCreatedAt(row.createdAt)
          .setUpdatedAt(row.updatedAt)
          .build(),
      );
    } catch (error) {
      console.error("Error in getPublicLanguages:", request, error);
      response.withError(500, "Internal server error");
    }

    return response;
  }

  async getDeletedLanguages(
    request: RequestModel<LanguageFilter>,
  ): Promise<ResponseModel<Language[]>> {
    const response = new ResponseModel<Language[]>(request.transactionId);
    try {
      const { data: filter = new LanguageFilter() } = request;

      const { Op } = require("sequelize");

      response.totalCount = await OrmLanguage.count({
        where: {
          stateAccept: { [Op.eq]: "DELETED" },
        },
        include: [
          {
            model: OrmUserLanguage,
            as: "userLanguages",
            where: { access_level: "OWNER" },
            required: true,
          },
        ],
      });

      const results = await OrmLanguage.findAll({
        where: {
          stateAccept: { [Op.eq]: "DELETED" },
        },
        include: [
          {
            model: OrmUserLanguage,
            as: "userLanguages",
            where: { access_level: "OWNER" },
            required: true,
            include: [
              {
                model: OrmUser,
                as: "user",
              },
            ],
          },
          {
            model: OrmUserLanguage,
            as: "userPermission",
            where: { user_id: filter.userId},
            required: false,
          },
        ],
        order: [["name", "ASC"]],
        limit: filter.pageSize || undefined,
        offset:
          filter.pageNumber && filter.pageSize
            ? (filter.pageNumber - 1) * filter.pageSize
            : undefined,
      });

      response.data = results.map((row: any) =>
        Language.builder()
          .setId(row.id)
          .setName(row.name)
          .setAbstractSyntax(row.abstractSyntax)
          .setConcreteSyntax(row.concreteSyntax)
          .setStateAccept(row.stateAccept)
          .setSemantics(row.semantics)
          .setType(row.type)
          .setOwnerName(row.userLanguages[0]?.user?.name)
          .setOwnerId(row.userLanguages[0]?.user?.id)
          .setAccessLevel(row.userPermission[0]?.access_level)
          .setCreatedAt(row.createdAt)
          .setUpdatedAt(row.updatedAt)
          .build(),
      );
    } catch (error) {
      console.error("Error in getDeletedLanguages:", request, error);
      response.withError(500, "Internal server error");
    }

    return response;
  }

  async getPendingLanguages(
    request: RequestModel<LanguageFilter>,
  ): Promise<ResponseModel<Language[]>> {
    const response = new ResponseModel<Language[]>(request.transactionId);
    try {
      const { data: filter = new LanguageFilter() } = request;

      const { Op } = require("sequelize");
      const visible = filter.visibleIds
        ? { id: { [Op.in]: filter.visibleIds } }
        : {};

      response.totalCount = await OrmLanguage.count({
        where: {
          stateAccept: { [Op.eq]: "PENDING" },
          ...visible,
        },
        include: [
          {
            model: OrmUserLanguage,
            as: "userLanguages",
            where: { access_level: "OWNER" },
            required: true,
          },
        ],
      });

      const results = await OrmLanguage.findAll({
        where: {
          stateAccept: { [Op.eq]: "PENDING" },
          ...visible,
        },
        include: [
          {
            model: OrmUserLanguage,
            as: "userLanguages",
            where: { access_level: "OWNER" },
            required: true,
            include: [
              {
                model: OrmUser,
                as: "user",
              },
            ],
          },
          {
            model: OrmUserLanguage,
            as: "userPermission",
            where: { user_id: filter.userId},
            required: false,
          },
        ],
        order: [["name", "ASC"]],
        limit: filter.pageSize || undefined,
        offset:
          filter.pageNumber && filter.pageSize
            ? (filter.pageNumber - 1) * filter.pageSize
            : undefined,
      });

      response.data = results.map((row: any) =>
        Language.builder()
          .setId(row.id)
          .setName(row.name)
          .setAbstractSyntax(row.abstractSyntax)
          .setConcreteSyntax(row.concreteSyntax)
          .setStateAccept(row.stateAccept)
          .setSemantics(row.semantics)
          .setType(row.type)
          .setOwnerName(row.userLanguages[0]?.user?.name)
          .setOwnerId(row.userLanguages[0]?.user?.id)
          .setAccessLevel(row.userPermission[0]?.access_level)
          .setCreatedAt(row.createdAt)
          .setUpdatedAt(row.updatedAt)
          .build(),
      );
    } catch (error) {
      console.error("Error in getDeletedLanguages:", request, error);
      response.withError(500, "Internal server error");
    }

    return response;
  }

  async getLanguageSemantics(
    request: RequestModel<SemanticsFilter>,
  ): Promise<ResponseModel<LanguageSemantic[]>> {
    const response = new ResponseModel<LanguageSemantic[]>(
      request.transactionId,
    );
    try {
      const { data: filter = new PagedModel() } = request;

      const replacements = this.initilizeReplacements(filter);

      response.totalCount = await sequelizeVariamos
        .query(
          `
            SELECT COUNT(1)
            FROM ${TABLES.language}
            WHERE semantics IS NOT NULL
              AND semantics <> '{}'
              AND language."stateAccept" = 'ACTIVE'
              AND (:searchValue IS NULL OR name || ': [' || type || ']' ILIKE '%' || :searchValue || '%');
          `,
          { type: QueryTypes.SELECT, replacements },
        )
        .then((result: any) => +result?.[0]?.count || 0);

      response.data = await sequelizeVariamos
        .query(
          `
            SELECT id, name, type, semantics
            FROM ${TABLES.language}
            WHERE semantics IS NOT NULL
              AND semantics <> '{}'
              AND language."stateAccept" = 'ACTIVE'
              AND (:searchValue IS NULL OR name || ': [' || type || ']' ILIKE '%' || :searchValue || '%')
            ORDER BY name
            LIMIT :pageSize OFFSET (:pageNumber - 1) * :pageSize;
          `,
          {
            type: QueryTypes.SELECT,
            replacements,
          },
        )
        .then((result: any[]) =>
          //TODO: move this to a mapper file/class
          result.map<LanguageSemantic>((row) => {
            return {
              id: row.id,
              name: row.name,
              semantics: row.semantics,
              type: row.type,
            };
          }),
        );
    } catch (error) {
      console.error("Error in getLanguageSemantics:", request, error);
      response.withError(500, "Internal server error");
    }

    return response;
  }

  async getLanguageElementsDraw(
    request: RequestModel<PagedModel>,
  ): Promise<ResponseModel<LanguageElementDraw[]>> {
    const response = new ResponseModel<LanguageElementDraw[]>(
      request.transactionId,
    );
    try {
      const { data: filter = new PagedModel() } = request;

      const replacements = this.initilizeReplacements(filter);

      response.totalCount = await sequelizeVariamos
        .query(
          `
            SELECT COUNT(1)
            FROM ${TABLES.language},
            LATERAL jsonb_each(${ELEMENTS_OBJECT}) AS kv(key, value)
            WHERE kv.value ? 'draw'
              AND kv.value->>'draw' <> ''
              AND language."stateAccept" = 'ACTIVE';
          `,
          { type: QueryTypes.SELECT },
        )
        .then((result: any) => +result?.[0]?.count || 0);

      response.data = await sequelizeVariamos
        .query(
          `
            SELECT id, name, kv.key AS element_name, kv.value->'draw' AS draw
            FROM ${TABLES.language},
            LATERAL jsonb_each(${ELEMENTS_OBJECT}) AS kv(key, value)
            WHERE kv.value ? 'draw'
              AND kv.value->>'draw' <> ''
              AND language."stateAccept" = 'ACTIVE'
            ORDER BY name, kv.key
            LIMIT :pageSize OFFSET (:pageNumber - 1) * :pageSize;
          `,
          {
            type: QueryTypes.SELECT,
            replacements,
          },
        )
        .then((result: any[]) =>
          //TODO: move this to a mapper file/class
          result.map<LanguageElementDraw>((row) => {
            return {
              id: row.id,
              name: row.name,
              elementName: row.element_name,
              draw: row.draw,
            };
          }),
        );
    } catch (error) {
      console.error("Error in getLanguageElementsDraw:", request, error);
      response.withError(500, "Internal server error");
    }

    return response;
  }

  async getSharedUsersByLanguage(
    languageId: number,
  ): Promise<ResponseModel<User[]>> {
    const response = new ResponseModel<User[]>("getSharedUsersByLanguage");
    try {
      response.data = await sequelizeVariamos
        .query(
          `
                SELECT u.id, u.name
                FROM ${TABLES.account} u
                INNER JOIN ${TABLES.userLanguage} ul ON u.id = ul.user_id
                WHERE (ul.language_id = :languageId AND ul.access_level = 'SHARED')
          `,
          {
            type: QueryTypes.SELECT,
            // language_id is a text column.
            replacements: { languageId: String(languageId) },
          },
        )
        .then((result: any[]) =>
          // Identifier and name only (EV-113, LGB-05).
          result.map((row) => ({ id: row.id, name: row.name }) as User),
        );
    } catch (error) {
      console.error("Error in getSharedUsersByLanguage:", error);
      response.withError(500, "Internal server error");
    }

    return response;
  }

  async shareLanguageWithUser(
    languageId: number,
    userId: string,
  ): Promise<ResponseModel<void>> {
    console.log("shareLanguageWithUser", languageId, userId);
    const response = new ResponseModel<void>("shareLanguageWithUser");
    try {
      await sequelizeVariamos.query(
        `
                INSERT INTO ${TABLES.userLanguage} (user_id, language_id, access_level)
                VALUES (:userId, :languageId, 'SHARED')
          `,
        {
          type: QueryTypes.INSERT,
          replacements: { userId, languageId: String(languageId) },
        },
      );
    } catch (error) {
      console.error("Error in shareLanguageWithUser:", error);
      response.withError(500, "Internal server error");
    }

    return response;
  }

  async unshareLanguageWithUser(
    languageId: number,
    userId: string,
  ): Promise<ResponseModel<void>> {
    console.log("unshareLanguageWithUser", languageId, userId);
    const response = new ResponseModel<void>("unshareLanguageWithUser");
    try {
      await sequelizeVariamos.query(
        `
                DELETE FROM ${TABLES.userLanguage}
                WHERE user_id = :userId AND language_id = :languageId
                  AND access_level = 'SHARED'
          `,
        {
          type: QueryTypes.DELETE,
          // language_id is a text column: text = integer was an error.
          replacements: { userId, languageId: String(languageId) },
        },
      );
    } catch (error) {
      console.error("Error in unshareLanguageWithUser:", error);
      response.withError(500, "Internal server error");
    }

    return response;
  }
}

export const LanguageRepositoryInstance = new LanguageRepository();
