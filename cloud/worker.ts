import { api } from "../core/service";
interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  APP_PASSWORD?: string;
}
// Standalone owner-only deployment. The hosted edition uses the platform's
// authenticated user ID. This adapter uses a single demo owner and a Worker secret.
export default {
  async fetch(req: Request, env: Env) {
    const pass = env.APP_PASSWORD;
    if (!pass)
      return new Response(
        "Set the APP_PASSWORD Worker secret before using this demo.",
        { status: 503 },
      );
    if (req.headers.get("authorization") !== "Basic " + btoa("owner:" + pass)) {
      return new Response("Owner sign-in required.", {
        status: 401,
        headers: {
          "WWW-Authenticate": 'Basic realm="Waygo"',
          "Cache-Control": "no-store",
        },
      });
    }
    if (new URL(req.url).pathname === "/api/passes")
      return api(req, env.DB, "demo-owner");
    return env.ASSETS.fetch(req);
  },
};
