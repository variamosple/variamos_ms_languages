import cookieParser from "cookie-parser";
import express from "express";
import { allowedOrigins, corsOrigin } from "./Domain/Init/allowedOrigins";
import adminLanguagesV1Router, {
  ADMIN_LANGUAGES_V1_ROUTE,
} from "./EntryPoints/adminLanguagesV1EntryPoints";
import healthRouter, { HEALTH_ROUTE } from "./EntryPoints/healthEntryPoints";
import indexRoutes from "./EntryPoints/languageEntryPoints";
import languagesV2Router, {
  LANGUAGES_V2_ROUTE,
} from "./EntryPoints/languagesV2EntryPoints";
import usersV2Router, { USERS_V2_ROUTE } from "./EntryPoints/usersV2EntryPoints";

// No type package for cors in this repository: loaded as before.
const cors = require("cors");

/** The application without listening, so that the tests can start it. */
export const createApp = (origins: string[] = allowedOrigins()) => {
  const app = express();
  app.use(cookieParser(""));
  app.use(cors({ origin: corsOrigin(origins), credentials: true }));

  app.use(express.json({ limit: "60mb" }));
  app.use(express.urlencoded({ extended: true, limit: "60mb" }));
  app.use(HEALTH_ROUTE, healthRouter);
  app.use(ADMIN_LANGUAGES_V1_ROUTE, adminLanguagesV1Router);
  app.use(USERS_V2_ROUTE, usersV2Router);
  app.use(LANGUAGES_V2_ROUTE, languagesV2Router);
  app.use(indexRoutes);
  return app;
};
