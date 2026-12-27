import { serve } from "@hono/node-server";
import { appConfigFromEnv, createApp } from "./app.js";
import { createAuth } from "./auth/auth.js";
import { createDb } from "./db/index.js";
import { getEnv } from "./env.js";
import { createJudgeClient, noJudge } from "./execution/judge-client.js";

// Container hosts allow about 10 s between asking a copy to stop and killing it.
const SHUTDOWN_TIMEOUT_MS = 8_000;

const env = getEnv();
const database = createDb(env.DATABASE_URL, { poolMax: env.DATABASE_POOL_MAX });
const auth = createAuth({ db: database.db, env });
const judge = env.JUDGE_URL
  ? createJudgeClient({
      url: env.JUDGE_URL,
      secret: env.JUDGE_SECRET,
      refuseUnsafeSandbox: env.NODE_ENV === "production",
    })
  : noJudge;
const app = createApp(appConfigFromEnv(env), { db: database.db, auth, judge });

const server = serve({ fetch: app.fetch, hostname: env.HOST, port: env.PORT }, (info) => {
  console.log(`api listening on http://${env.HOST}:${info.port}`);
});

/** Finishes the requests in progress, then closes the database. */
function shutDown(signal: string): void {
  console.log(`${signal}: finishing open requests`);
  setTimeout(() => {
    console.error("shutdown took too long; stopping now");
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();
  server.close(() => {
    void database.close().then(
      () => process.exit(0),
      (error: unknown) => {
        console.error("closing the database failed", error);
        process.exit(1);
      },
    );
  });
}
process.once("SIGTERM", shutDown);
process.once("SIGINT", shutDown);
