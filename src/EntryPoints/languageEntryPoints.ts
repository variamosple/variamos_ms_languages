import { Router } from "express";
import ExternalFunctionManagement from "../Domain/Language/externalFunctionUseCases";
import LanguageManagement from "../Domain/Language/languageUseCases";

import {
  hasPermissions,
  isAuthenticated,
} from "@variamosple/variamos-security";
import SessionManagement from "../Domain/Session/sessionUseCases";
import {
  requireExternalFunctionOwner,
  requireLanguageOwner,
  requireVisibleLanguage,
} from "./languageOwnerGuards";

const router = Router();

let _LanguageManagement = new LanguageManagement();
let _ExternalFunctionManagement = new ExternalFunctionManagement();
let _SessionManagement = new SessionManagement();

router.get("/", _LanguageManagement.getVersion);

router.get("/version", _LanguageManagement.getVersion);
router.get(
  "/languages",
  hasPermissions(["languages::query"]),
  _LanguageManagement.getLanguages,
);
router.get(
  "/languages/detail",
  hasPermissions(["languages::query"]),
  _LanguageManagement.getDetailLanguages,
);
router.get(
  "/languages/:type",
  hasPermissions(["languages::query"]),
  _LanguageManagement.getLanguageByType,
);
router.post(
  "/languages",
  hasPermissions(["languages::create"]),
  _LanguageManagement.createLanguage,
);
router.get(
  "/languages/byId/:id",
  isAuthenticated,
  hasPermissions(["languages::query"]),
  _LanguageManagement.getLanguagesById,
);

router.put(
  "/languages/:id",
  hasPermissions(["languages::update"]),
  _LanguageManagement.updateLanguage,
);
router.delete(
  "/languages/:id/:userId",
  hasPermissions(["languages::delete"]),
  _LanguageManagement.deleteLanguage,
);

router.get(
  "/languagesbytypeanduser/:type/:userId",
  hasPermissions(["languages::query"]),
  _LanguageManagement.getLanguageByTypeAndUser,
);
router.get(
  "/languagesbyuser/:userId",
  hasPermissions(["languages::query"]),
  _LanguageManagement.getLanguagesByUser,
);

router.post("/signin", _SessionManagement.signIn);

router.get(
  "/languages/:type/detail",
  hasPermissions(["languages::query"]),
  _LanguageManagement.getDetailLanguageByType,
);

// External functions (EV-113, LGB-04): a session that sees the language reads
// them, the PLE calls them for the models it opens; only the owner of the
// language creates, changes or deletes them.
router.get(
  "/languages/:languageId/externalfunctions",
  isAuthenticated,
  requireVisibleLanguage("languageId", "getExternalFuntions_"),
  _ExternalFunctionManagement.getExternalFuntions,
);

router.post(
  "/languages/:languageId/externalfunctions",
  isAuthenticated,
  requireLanguageOwner("languageId", "createExternalFunction_"),
  _ExternalFunctionManagement.createExternalFunction,
);

router.put(
  "/languages/:id/:userId/stateAccept",
  hasPermissions(["languages::approve"]),
  _LanguageManagement.updateLanguageStateAccept,
);

router.put(
  "/externalfunctions/:exid",
  isAuthenticated,
  requireExternalFunctionOwner("updateExternalFunction_"),
  _ExternalFunctionManagement.updateExternalFunction,
);

router.delete(
  "/externalfunctions/:exid",
  isAuthenticated,
  requireExternalFunctionOwner("deleteExternalFUnction_"),
  _ExternalFunctionManagement.deleteExternalFunction,
);

export default router;
