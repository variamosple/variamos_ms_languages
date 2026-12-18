import { initKeyStore } from "@variamosple/variamos-security";
import { createApp } from "../../app";
import { Config } from "../../Config";
import { allowedOrigins } from "./allowedOrigins";

const origins = allowedOrigins();
const app = createApp(origins);

async function init() {
  // sequelizeVariamos.sync({ force: true });

  await app.listen(Config.PORT);
  initKeyStore().then();

  console.log("Server on port", "http://localhost:" + Config.PORT);
  console.log("Version", Config.VERSION);
  console.log("Allowed origins (CORS)", origins.join(" "));
}

init();
