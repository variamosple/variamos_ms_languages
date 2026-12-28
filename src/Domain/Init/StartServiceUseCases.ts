import { initKeyStore } from "@variamosple/variamos-security";
import { createApp } from "../../app";
import { Config } from "../../Config";
import { allowedOrigins } from "./allowedOrigins";

const origins = allowedOrigins();
const app = createApp(origins);

async function init() {
  // Load and validate the RSA verification key(s) before listening:
  // without a valid key every protected request would answer 401.
  await initKeyStore();

  await app.listen(Config.PORT);

  console.log("Server on port", "http://localhost:" + Config.PORT);
  console.log("Version", Config.VERSION);
  console.log("Allowed origins (CORS)", origins.join(" "));
}

init().catch((error) => {
  console.error("Failed to initialize server:", error);
  process.exit(1);
});
