import Ajv from "ajv";
import { Request, Response } from "express";
import { Config } from "../../Config";
import { pool } from "../../DataProviders/dataBase/VariamosDB";
import { UsersRepositoryInstance } from "../../DataProviders/repository/Session/UsersRepository";
import { RequestApiSchema } from "../Init/entities/request";
import {
  ResponseAPIError,
  ResponseAPISuccess,
} from "../Init/entities/response";
import {
  Language,
  LanguageSchema,
  OrmLanguage,
  SearchLanguagesByTypeAndUser,
  SearchLanguagesByUser,
} from "./Entities/Language";
import {
  OrmUserLanguage,
  SearchUserPermissions,
  UserLanguage,
} from "./Entities/UserLanguage";

const ajv = new Ajv();

export default class LanguageManagement {
  getDetailLanguages = async (
    _req: Request,
    res: Response,
  ): Promise<Response> => {
    try {
      const searchLanguage = (await OrmLanguage.findAll()) as Language;
      const responseApi = new ResponseAPISuccess();
      responseApi.message = "Language were found successfully v2";
      responseApi.data = JSON.parse(JSON.stringify(searchLanguage));
      responseApi.transactionId = "getDetailLanguages_";

      return res.status(200).json(responseApi);
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "03";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "getDetailLanguages_";
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };

  getDetailLanguageByType = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    try {
      const searchLanguageByType = (await OrmLanguage.findAll({
        where: { type: req.params.type.toUpperCase() },
      })) as Language;

      const responseApi = new ResponseAPISuccess();
      responseApi.message = "Language were found successfully v2";
      responseApi.data = JSON.parse(JSON.stringify(searchLanguageByType));
      responseApi.transactionId = "getDetailLanguageByType_";

      return res.status(200).json(responseApi);
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "04";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "getDetailLanguageByType_";
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };

  getVersion = async (_req: Request, res: Response): Promise<Response> => {
    try {
      let version = {
        Application: "variamos_ms_languages",
        Version: Config.VERSION,
        Environment: Config.NODE_ENV,
      };
      return res.status(200).json(version);
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "05";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "getLanguages_";
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };

  getLanguages = async (_req: Request, res: Response): Promise<Response> => {
    try {
      const searchLanguage = (await OrmLanguage.findAll({
        attributes: ["id", "name", "type"],
      })) as Language;

      const responseApi = new ResponseAPISuccess();
      responseApi.message = "Languages were found successfully v2";
      responseApi.data = JSON.parse(JSON.stringify(searchLanguage));
      responseApi.transactionId = "getLanguages_";

      return res.status(200).json(responseApi);
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "05";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "getLanguages_";
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };

  getLanguagesById = async (
    _req: Request,
    res: Response,
  ): Promise<Response> => {
    try {
      const userId = _req.user?.id;
      const id = _req.params.id;

      if (!userId) {
        const responseApi = new ResponseAPIError();
        responseApi.message = "User not authenticated";
        responseApi.transactionId = "getLanguageById_";
        return res.status(401).json(responseApi);
      }
      const searchLanguage = (await OrmLanguage.findByPk(id)) as Language;

      const userRoles = _req.user?.roles;
      const accesslevel = await UsersRepositoryInstance.getAccessLevel(
        userId,
        parseInt(_req.params.id),
      );
      const languageStatus = searchLanguage.stateAccept;
      
      if (languageStatus == "DELETED") {
        const responseApi = new ResponseAPIError();
        responseApi.message = "This language has been deleted.";
        responseApi.transactionId = "getLanguageById_";
        return res.status(404).json(responseApi);
      }

      if (
        languageStatus == "ACTIVE" ||
        userRoles?.find((role) => role.toLowerCase() === "language director") ||
        accesslevel == "SHARED" ||
        accesslevel == "OWNER"
      ) {
        const responseApi = new ResponseAPISuccess();
        responseApi.message = "Language was found successfully by id";
        responseApi.data = JSON.parse(JSON.stringify(searchLanguage));
        responseApi.transactionId = "getLanguageById_";

        return res.status(200).json(responseApi);
      } else {
        const responseApi = new ResponseAPIError();
        responseApi.message = "User not authorized to access this language";
        responseApi.transactionId = "getLanguageById_";
        return res.status(403).json(responseApi);
      }
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "05";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "getLanguages_";
      pool;

      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };
  getLanguageByType = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    try {
      const searchLanguageByType = (await OrmLanguage.findAll({
        attributes: ["id", "name", "type"],
        where: { type: req.params.type.toUpperCase() },
      })) as Language;

      const responseApi = new ResponseAPISuccess();
      responseApi.message = "Language were found successfully";
      responseApi.data = JSON.parse(JSON.stringify(searchLanguageByType));
      responseApi.transactionId = "getLanguageByType_";

      return res.status(200).json(responseApi);
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "06";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "getLanguageByType_";
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };

  getLanguageByTypeAndUser = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    try {
      const type = req.params.type.toUpperCase();
      // The drafts are those of the session account, whatever the path says,
      // as in getLanguagesByUser.
      const userId = req.user?.id!;
      const searchLanguageByType = await SearchLanguagesByTypeAndUser(
        type,
        userId,
      );

      const responseApi = new ResponseAPISuccess();
      responseApi.message = "Language were found successfully";
      responseApi.data = JSON.parse(JSON.stringify(searchLanguageByType[0]));
      responseApi.transactionId = "getLanguageByTypeAndUser_";

      return res.status(200).json(responseApi);
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "06";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "getLanguageByTypeAndUser_";
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };

  getLanguagesByUser = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    let transactionId = "getLanguageByUser_";
    try {
      let userId = req.user?.id!;
      console.log(userId);
      const searchLanguageByType = await SearchLanguagesByUser(userId);

      const responseApi = new ResponseAPISuccess();
      responseApi.message = "Language were found successfully";
      responseApi.data = JSON.parse(JSON.stringify(searchLanguageByType[0]));
      responseApi.transactionId = transactionId;

      return res.status(200).json(responseApi);
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "06";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = transactionId;
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };

  createLanguage = async (req: Request, res: Response) => {
    try {
      const userId: string = req.user?.id!;

      let validate = ajv.compile(RequestApiSchema);
      let valid = validate(req.body);

      if (!valid)
        throw new Error(
          "Something wrong in request definition. Validate: " +
            JSON.stringify(validate.errors),
        );

      let language: Language = new Language();
      language = Object.assign(language, req.body.data);

      language.stateAccept = "PENDING";

      validate = ajv.compile(LanguageSchema);
      valid = validate(req.body.data);
      if (!valid)
        throw new Error(
          "Something wrong in data definition. Validate: " +
            JSON.stringify(validate.errors),
        );

      const permissions = (await SearchUserPermissions(userId))[0];
      if (!permissions) {
        throw "You are not authorized to create this record.";
      }
      if (permissions.length == 0) {
        throw "You are not authorized to create this record.";
      }

      let permissionApproveLanguages = false;
      let permissionCreateLanguages = false;
      for (let i = 0; i < permissions.length; i++) {
        let element: any = permissions[i];
        if (element.id == 1) {
          permissionCreateLanguages = true;
        } else if (element.id == 2) {
          permissionApproveLanguages = true;
        }
      }

      if (!permissionApproveLanguages) {
        if (!permissionCreateLanguages) {
          throw "You are not authorized to create this record.";
        }
        language.stateAccept = "PENDING";
      }

      let newLanguage: any = await OrmLanguage.create(language, {
        fields: [
          "name",
          "abstractSyntax",
          "concreteSyntax",
          "type",
          "stateAccept",
          //add semantics support
          "semantics",
        ],
      });

      let userLanguage: UserLanguage = new UserLanguage();
      userLanguage.language_id = newLanguage.id;
      userLanguage.user_id = userId;

      let newUserLanguage = await OrmUserLanguage.create(userLanguage, {
        fields: ["user_id", "language_id"],
      });

      if (newLanguage) {
        const responseApi = new ResponseAPISuccess();
        responseApi.message = "Language created successfully";
        responseApi.data = JSON.parse(JSON.stringify(language));
        responseApi.transactionId = "createLanguage_";

        return res.status(200).json(responseApi);
      }
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "01";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "createLanguage_";
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };

  updateLanguage = async (req: Request, res: Response): Promise<Response> => {
    try {
      const userId = req.user?.id!;
      let validate = ajv.compile(RequestApiSchema);
      let valid = validate(req.body);

      if (!valid)
        throw new Error(
          "Something wrong in request definition. Validate: " +
            JSON.stringify(validate.errors),
        );

      let language: Language = new Language();
      language = Object.assign(language, req.body.data);
      language.id = parseInt(req.params.id);

      validate = ajv.compile(LanguageSchema);
      valid = validate(req.body.data);
      if (!valid)
        throw new Error(
          "Something wrong in data definition. Validate: " +
            JSON.stringify(validate.errors),
        );

      const permissions = (await SearchUserPermissions(userId))[0];
      if (!permissions) {
        throw "You are not authorized to modify this record.";
      }
      if (permissions.length == 0) {
        throw "You are not authorized to modify this record.";
      }

      let permissionApproveLanguages = false;
      let permissionCreateLanguages = false;
      for (let i = 0; i < permissions.length; i++) {
        let element: any = permissions[i];
        if (element.id == 1) {
          permissionCreateLanguages = true;
        } else if (element.id == 2) {
          permissionApproveLanguages = true;
        }
      }

      if (!permissionApproveLanguages) {
        if (!permissionCreateLanguages) {
          throw "You are not authorized to modify this record.";
        }
        let userLanguage = (await OrmUserLanguage.findOne({
          where: {
            user_id: userId,
            language_id: language.id,
          },
        })) as UserLanguage;
        if (!userLanguage) {
          throw "You are not authorized to modify this record.";
        }
        language.stateAccept = "PENDING";
      }

      let updateLanguage = await OrmLanguage.update(
        {
          name: language.name,
          abstractSyntax: language.abstractSyntax,
          concreteSyntax: language.concreteSyntax,
          type: language.type,
          stateAccept: language.stateAccept,
          //add semantics field
          semantics: language.semantics,
        },
        {
          where: { id: language.id },
        },
      );

      if (updateLanguage.toString() === "0")
        throw new Error("Something wrong, Language not found.");

      const responseApi = new ResponseAPISuccess();
      responseApi.message = "Language updated successfully";
      responseApi.data = JSON.parse(JSON.stringify(language));
      responseApi.transactionId = "updateLanguage_";

      return res.status(200).json(responseApi);
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "02";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "updateLanguage_";
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };

  deleteLanguage = async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id!;
      const id = parseInt(req.params.id);

      const permissions = (await SearchUserPermissions(userId))[0];
      if (!permissions) {
        throw "You are not authorized to delete this record.";
      }
      if (permissions.length == 0) {
        throw "You are not authorized to delete this record.";
      }

      let permissionApproveLanguages = false;
      let permissionCreateLanguages = false;
      for (let i = 0; i < permissions.length; i++) {
        let element: any = permissions[i];
        if (element.id == 1) {
          permissionCreateLanguages = true;
        } else if (element.id == 2) {
          permissionApproveLanguages = true;
        }
      }

      if (!permissionApproveLanguages) {
        if (!permissionCreateLanguages) {
          throw "You are not authorized to delete this record.";
        }
        let userLanguage = (await OrmUserLanguage.findOne({
          where: {
            user_id: userId,
            language_id: id,
          },
        })) as UserLanguage;
        if (!userLanguage) {
          throw "You are not authorized to delete this record.";
        }
      }

      const deleteLanguage = await OrmLanguage.update(
        {
          stateAccept: "DELETED",
        },
        {
          where: { id: id },
        },
      );

      if (deleteLanguage.toString() === "1") {
        const responseApi = new ResponseAPISuccess();
        responseApi.message = "Language deleted successfully";
        responseApi.transactionId = "deleteLanguage_";

        return res.status(200).json(responseApi);
      }
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "07";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "deleteLanguage_";
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };

  updateLanguageStateAccept = async (req: Request, res: Response) => {
    try {
      const userId = req.user?.id!;
      const id = parseInt(req.params.id);
      console.log("BACKEND req.body:", JSON.stringify(req.body));
      const { stateAccept } = req.body.params;

      const permissions = (await SearchUserPermissions(userId))[0];
      if (!permissions) {
        throw "You are not authorized to update this record.";
      }
      if (permissions.length == 0) {
        throw "You are not authorized to update this record.";
      }

      let permissionApproveLanguages = false;
      for (let i = 0; i < permissions.length; i++) {
        let element: any = permissions[i];
        if (element.id == 2) {
          permissionApproveLanguages = true;
        }
      }

      if (!permissionApproveLanguages) {
        throw "You are not authorized to update this record.";
      }

      const updateLanguage = (await OrmLanguage.update(
        {
          stateAccept: stateAccept?.toString(),
        },
        {
          where: { id: id },
        },
      )) as Language;
      console.log(
        "update language : ",
        updateLanguage,
        "\n- id : ",
        id,
        "\n- stateAccept : ",
        stateAccept,
      );
      if (updateLanguage) {
        const responseApi = new ResponseAPISuccess();
        responseApi.message = "Language stateAccept updated successfully";
        responseApi.transactionId = "updateLanguageStateAccept_";

        return res.status(200).json(responseApi);
      }
    } catch (e) {
      const responseApi = new ResponseAPIError();
      responseApi.message = "Internal Server Error";
      responseApi.errorCode = "02";
      responseApi.data = JSON.parse(
        JSON.stringify('{"messageError": "' + e + '"}'),
      );
      responseApi.transactionId = "updateLanguageStateAccept_";
      console.log(JSON.stringify(responseApi));
      return res.status(400).json(responseApi);
    }
  };
}
