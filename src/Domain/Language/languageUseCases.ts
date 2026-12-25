import Ajv from "ajv";
import { Request, Response } from "express";
import { literal, Op } from "sequelize";
import { Config } from "../../Config";
import { pool } from "../../DataProviders/dataBase/VariamosDB";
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
import { languageOwnership, positiveId } from "./LanguageOwnership";
import { canViewLanguage, languageVisibility } from "./LanguageVisibility";

const ajv = new Ajv();

/** Only the languages that the session sees. */
const visibleTo = async (req: Request) => ({
  // language.id is a text column: the ids stay texts.
  id: { [Op.in]: (await languageVisibility.visibleIds(req.user)) as unknown as number[] },
});

/** The same, limited to the type in the path. */
const visibleOfType = async (req: Request) => ({
  type: req.params.type.toUpperCase(),
  ...(await visibleTo(req)),
});

export default class LanguageManagement {
  getDetailLanguages = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    try {
      const searchLanguage = (await OrmLanguage.findAll({
        where: await visibleTo(req),
      })) as Language;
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
        where: await visibleOfType(req),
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

  getLanguages = async (req: Request, res: Response): Promise<Response> => {
    try {
      const searchLanguage = (await OrmLanguage.findAll({
        attributes: ["id", "name", "type"],
        where: await visibleTo(req),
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
      const languageId = positiveId(id);
      const searchLanguage = languageId
        ? ((await OrmLanguage.findByPk(id)) as Language | null)
        : null;
      const visible =
        !!searchLanguage &&
        canViewLanguage(_req.user, {
          stateAccept: searchLanguage.stateAccept,
          accessLevel: await languageOwnership.accessLevel(userId, languageId!),
        });

      // One answer for unknown, deleted and private: the caller cannot tell
      // which languages exist.
      if (!visible) {
        const responseApi = new ResponseAPIError();
        responseApi.message = "Language not found.";
        responseApi.transactionId = "getLanguageById_";
        return res.status(404).json(responseApi);
      }

      const responseApi = new ResponseAPISuccess();
      responseApi.message = "Language was found successfully by id";
      responseApi.data = JSON.parse(JSON.stringify(searchLanguage));
      responseApi.transactionId = "getLanguageById_";

      return res.status(200).json(responseApi);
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
        where: await visibleOfType(req),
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
        // The owner and the collaborators change a language.
        const level = await languageOwnership.accessLevel(userId, language.id);
        if (level !== "OWNER" && level !== "SHARED") {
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
      const id = positiveId(req.params.id);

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
        // Only the owner deletes it, not the collaborators.
        if (!id || !(await languageOwnership.isOwner(userId, id))) {
          throw "You are not authorized to delete this record.";
        }
      }

      // The state is in the condition: of two deletions at the same time,
      // only one changes the row. A state can be null in the database.
      const [deleted] = id
        ? await OrmLanguage.update(
            { stateAccept: "DELETED" },
            {
              where: {
                id,
                stateAccept: { [Op.or]: [{ [Op.ne]: "DELETED" }, { [Op.is]: literal("NULL") }] },
              },
            },
          )
        : [0];

      // Unknown and already deleted: the same answer as getLanguagesById.
      if (!deleted) {
        const responseApi = new ResponseAPIError();
        responseApi.message = "Language not found.";
        responseApi.transactionId = "deleteLanguage_";
        return res.status(404).json(responseApi);
      }

      const responseApi = new ResponseAPISuccess();
      responseApi.message = "Language deleted successfully";
      responseApi.transactionId = "deleteLanguage_";

      return res.status(200).json(responseApi);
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
