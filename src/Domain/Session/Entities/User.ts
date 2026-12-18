import Sequelize from "sequelize";
import sequelize from "../../../DataProviders/dataBase/VariamosORM";

export class User {
  id: string;
  user: string;
  name: string;
  email: string;
  [key: string | symbol]: any;

  constructor(id: string, user: string, name: string, email: string) {
    this.id = id;
    this.name = name;
    this.user = user;
    this.email = email;
  }
}

export const OrmUser = sequelize.define(
  "user",
  {
    id: {
      type: Sequelize.TEXT,
      primaryKey: true,
    },
    user: { type: Sequelize.TEXT },
    name: { type: Sequelize.TEXT },
    email: { type: Sequelize.TEXT },
    // Read to offer only active accounts when a language is shared.
    is_enabled: { type: Sequelize.BOOLEAN },
    is_deleted: { type: Sequelize.BOOLEAN },
  },
  {
    freezeTableName: true,
    schema: "variamos",
    timestamps: false,
  },
);

export const UserSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    user: { type: "string" },
    name: { type: "string" },
    email: { type: "string" },
  },
  required: ["id", "user", "name", "email"],
  additionalProperties: false,
};
