// import Sequelize, { JSON, JSONB } from "sequelize";
// import variamos_db from "../../../DataProviders/dataBase/variamos";

import { SessionUser } from "@variamosple/variamos-security";
import Sequelize, { Model } from "sequelize";
import { languageRights } from "../LanguageRights";
import sequelize from "../../../DataProviders/dataBase/VariamosORM";
import { OrmUserLanguage } from "./UserLanguage";
import { OrmUser } from "../../Session/Entities/User";
import { LANGUAGES_SCHEMA, TABLES } from "../../../DataProviders/dataBase/tables";

export interface LanguageAttributes {
  id?: number;
  name?: string;
  abstractSyntax?: any;
  concreteSyntax?: any;
  type?: string;
  stateAccept?: string;
  semantics?: any;
  createdAt?: Date;
  updatedAt?: Date;
}

export class OrmLanguage
  extends Model<LanguageAttributes>
  implements LanguageAttributes
{
  id?: number;
  name?: string;
  abstractSyntax?: JSON;
  concreteSyntax?: JSON;
  type?: string;
  stateAccept?: string;
  semantics?: JSON;
  createdAt?: Date;
  updatedAt?: Date;
}

OrmLanguage.init(
  {
    id: {
      type: Sequelize.INTEGER,
      autoIncrement: true,
      primaryKey: true,
      allowNull: false,
    },
    name: {
      type: Sequelize.TEXT,
    },
    abstractSyntax: {
      type: Sequelize.JSONB,
    },
    concreteSyntax: {
      type: Sequelize.JSONB,
    },
    type: {
      type: Sequelize.TEXT,
    },
    semantics: {
      type: Sequelize.JSONB,
    },
    stateAccept: {
      type: Sequelize.TEXT,
    },
    createdAt: {
      type: Sequelize.DATE,
      field: "created_at",
    },
    updatedAt: {
      type: Sequelize.DATE,
      field: "updated_at",
    },
  },
  {
    tableName: "language",
    sequelize,
    freezeTableName: true,
    schema: LANGUAGES_SCHEMA,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

OrmLanguage.belongsToMany(OrmUser, {
  through: "user_language",
  foreignKey: "language_id",
  as: "users",
});

OrmUser.belongsToMany(OrmLanguage, {
  through: "user_language",
  foreignKey: "user_id",
  as: "languages",
});

export class Language {
  id?: number;
  name?: string;
  abstractSyntax?: JSON;
  concreteSyntax?: JSON;
  type?: string;
  stateAccept?: string;
  semantics?: JSON;

  constructor(
    id?: number,
    name?: string,
    abstractSyntax?: JSON,
    concreteSyntax?: JSON,
    type?: string,
    stateAccept?: string,
    semantics?: JSON
  ) {
    this.id = id;
    this.name = name;
    this.abstractSyntax = abstractSyntax;
    this.concreteSyntax = concreteSyntax;
    this.type = type;
    this.stateAccept = stateAccept;
    this.semantics = semantics;
  }
}

export const LanguageSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    abstractSyntax: { type: "object" },
    concreteSyntax: { type: "object" },
    type: { type: "string" },
    stateAccept: { type: "string" },
    semantics: { type: "object" },
  },
  required: ["name", "abstractSyntax", "concreteSyntax", "type", "semantics"],
  additionalProperties: false,
};

export function SearchLanguagesByTypeAndUser(type: string, userId: string) {
  // The query is here and not in variamos.sp_view_languages: that function
  // declares an integer id over a text column, so every call failed. The
  // values are bound, never written into the text of the query.
  return sequelize.query(
    `
      SELECT l.id, l.name, l.type
      FROM ${TABLES.language} l
      WHERE l.type = $1
        AND (
          l."stateAccept" = 'ACTIVE'
          OR (
            l."stateAccept" = 'PENDING'
            AND EXISTS (
              SELECT 1
              FROM ${TABLES.userLanguage} ul
              WHERE ul.language_id = l.id AND ul.user_id = $2
            )
          )
        )
      ORDER BY l.type, l.name
    `,
    { bind: [type, userId] },
  );
}

// The languages of /languagesbyuser: the query of
// variamos.sp_view_languages_by_user, with the rights of the session instead
// of the role tables. A language without any account is not listed.
export function SearchLanguagesByUser(user: SessionUser) {
  const { develops, publishes } = languageRights(user);
  return sequelize.query(
    `
      SELECT l.*
      FROM ${TABLES.language} l
      WHERE l."stateAccept" <> 'DELETED'
        AND EXISTS (
          SELECT 1
          FROM ${TABLES.userLanguage} ul
          WHERE ul.language_id = l.id
        )
        AND (
          l."stateAccept" = 'ACTIVE'
          OR $2::boolean
          OR (
            $3::boolean
            AND EXISTS (
              SELECT 1
              FROM ${TABLES.userLanguage} ul
              WHERE ul.language_id = l.id AND ul.user_id = $1
            )
          )
        )
      ORDER BY l.name
    `,
    { bind: [user.id, publishes, develops] },
  );
}
