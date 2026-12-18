/**
 * Origins allowed to call this service from a browser with credentials.
 *
 * Every front of the platform (PLE, languages, administration, laboratory)
 * is served from https://app.variamos.com, the same origin as this service
 * behind the gateway: their calls need no CORS header at all. The list is
 * for the few cross-origin callers, and it replaces "origin: true", which
 * reflected any origin with credentials.
 *
 * CORS_ALLOWED_ORIGINS (comma-separated, exact origins) replaces the
 * default list. Local fronts (localhost and 127.0.0.1, ports 3000 to 3010)
 * stay allowed until the end of LOCAL_DEV_UNTIL (UTC), the date of the
 * same exception in the administration service; then they lapse without
 * a change.
 */
export const DEFAULT_ALLOWED_ORIGINS = ["https://app.variamos.com"];

export const LOCAL_DEV_UNTIL = "2027-01-31";

const LOCAL_DEV_HOSTS = ["localhost", "127.0.0.1"];
const LOCAL_DEV_FIRST_PORT = 3000;
const LOCAL_DEV_LAST_PORT = 3010;

/** An origin as the browser sends it: no trailing slash. */
const normalize = (origin: string): string => origin.trim().replace(/\/+$/, "");

export const localDevOrigins = (): string[] => {
  const origins: string[] = [];
  for (const host of LOCAL_DEV_HOSTS) {
    for (let port = LOCAL_DEV_FIRST_PORT; port <= LOCAL_DEV_LAST_PORT; port++) {
      origins.push(`http://${host}:${port}`);
    }
  }
  return origins;
};

/** True until the last moment of the day LOCAL_DEV_UNTIL, in UTC. */
export const localDevAllowed = (now: Date = new Date()): boolean =>
  now.getTime() <= Date.parse(`${LOCAL_DEV_UNTIL}T23:59:59.999Z`);

export const allowedOrigins = (
  env: NodeJS.ProcessEnv = process.env,
  now: Date = new Date(),
): string[] => {
  const configured = (env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map(normalize)
    .filter((origin) => origin.length > 0);
  const origins = configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS;
  return localDevAllowed(now) ? [...origins, ...localDevOrigins()] : origins;
};

/**
 * The "origin" option of the cors middleware: the request origin is
 * reflected only when it is in the list. A request without an Origin
 * header (same origin, or not a browser) gets no CORS header.
 */
export const corsOrigin =
  (origins: string[]) =>
  (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void,
  ): void => {
    callback(null, !!origin && origins.includes(origin));
  };
