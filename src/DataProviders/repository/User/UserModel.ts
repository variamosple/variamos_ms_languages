import Sequelize, { Model } from "sequelize";
import sequelizeVariamos from "../../dataBase/VariamosORM";
import { ACCOUNTS } from "../../dataBase/tables";

export interface UserAttributes {
  id?: string;
  name?: string;
  email?: string;
}

export class UserModel extends Model<UserAttributes> implements UserAttributes {
  declare id: string;
  declare name: string;
  declare email: string;
}

UserModel.init(
  {
    id: {
      type: Sequelize.TEXT,
      primaryKey: true,
    },
    name: { type: Sequelize.TEXT },
    email: { type: Sequelize.TEXT },
  },
  {
    tableName: ACCOUNTS.table,
    freezeTableName: true,
    schema: ACCOUNTS.schema,
    timestamps: false,
    sequelize: sequelizeVariamos,
  }
);
