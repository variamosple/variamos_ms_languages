import { ResponseModel } from "../Domain/Core/Entities/ResponseModel";
import { NextFunction, Request, RequestHandler, Response } from "express";
import {
  languageOwnership,
  positiveId,
} from "../Domain/Language/LanguageOwnership";
import { languageVisibility } from "../Domain/Language/LanguageVisibility";

/**
 * Guards placed after isAuthenticated (req.user is the session account).
 * 400: the identifier in the path is not a positive integer; 403: the
 * session account is not the owner of the language; 404: the external
 * function does not exist; 500: the lookup failed.
 */

const refuse = (
  res: Response,
  transactionId: string,
  status: number,
  message: string,
) => res.status(status).json(new ResponseModel(transactionId).withError(status, message));

const NOT_OWNER = "Only the owner of the language can do this.";

/** The session account must own the language named by the path parameter. */
export const requireLanguageOwner =
  (param: string, transactionId: string): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction) => {
    const languageId = positiveId(req.params[param]);
    if (languageId === null) {
      return refuse(res, transactionId, 400, `${param} must be a positive integer.`);
    }
    const userId = req.user?.id;
    try {
      if (!userId || !(await languageOwnership.isOwner(userId, languageId))) {
        return refuse(res, transactionId, 403, NOT_OWNER);
      }
    } catch (error) {
      console.error("Error checking the owner of a language:", error);
      return refuse(res, transactionId, 500, "Internal Server Error");
    }
    return next();
  };

/**
 * The session account must own the language named by the path parameter,
 * or be one of its collaborators (SHARED).
 */
export const requireLanguageMember =
  (param: string, transactionId: string): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction) => {
    const languageId = positiveId(req.params[param]);
    if (languageId === null) {
      return refuse(res, transactionId, 400, `${param} must be a positive integer.`);
    }
    const userId = req.user?.id;
    try {
      const level = userId
        ? await languageOwnership.accessLevel(userId, languageId)
        : null;
      if (level !== "OWNER" && level !== "SHARED") {
        return refuse(res, transactionId, 403, "Only the owner and the collaborators of the language can do this.");
      }
    } catch (error) {
      console.error("Error checking the access to a language:", error);
      return refuse(res, transactionId, 500, "Internal Server Error");
    }
    return next();
  };

/**
 * The session must see the language named by the path parameter. Unknown,
 * deleted, private and malformed give the same 404: the caller cannot tell
 * which languages exist.
 */
export const requireVisibleLanguage =
  (param: string, transactionId: string): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction) => {
    const languageId = positiveId(req.params[param]);
    try {
      if (
        languageId === null ||
        !(await languageVisibility.isVisible(req.user, languageId))
      ) {
        return refuse(res, transactionId, 404, "Language not found.");
      }
    } catch (error) {
      console.error("Error checking the visibility of a language:", error);
      return refuse(res, transactionId, 500, "Internal Server Error");
    }
    return next();
  };

/**
 * The session account must own the language of the external function :exid.
 * When the body moves the function to another language (data.language_id),
 * it must own that language too.
 */
export const requireExternalFunctionOwner =
  (transactionId: string): RequestHandler =>
  async (req: Request, res: Response, next: NextFunction) => {
    const externalFunctionId = positiveId(req.params.exid);
    if (externalFunctionId === null) {
      return refuse(res, transactionId, 400, "exid must be a positive integer.");
    }
    const userId = req.user?.id;
    try {
      const languageId =
        await languageOwnership.externalFunctionLanguage(externalFunctionId);
      if (languageId === null) {
        return refuse(res, transactionId, 404, "External function not found.");
      }
      if (!userId || !(await languageOwnership.isOwner(userId, languageId))) {
        return refuse(res, transactionId, 403, NOT_OWNER);
      }
      const target = req.body?.data?.language_id;
      if (
        target !== undefined &&
        target !== languageId &&
        !(typeof target === "number" &&
          Number.isInteger(target) &&
          target > 0 &&
          (await languageOwnership.isOwner(userId, target)))
      ) {
        return refuse(res, transactionId, 403, NOT_OWNER);
      }
    } catch (error) {
      console.error("Error checking the owner of an external function:", error);
      return refuse(res, transactionId, 500, "Internal Server Error");
    }
    return next();
  };
