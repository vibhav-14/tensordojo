import { serve } from "@hono/node-server";
import { appConfigFromEnv, createApp } from "./app.js";
import { createAuth } from "./auth/auth.js";
import { createDb } from "./db/index.js";
import { getDatabaseUrl, getEnv } from "./env.js";
import { createJudgeClient } from "./execution/judge-client.js";

const env = getEnv();
const database = createDb(getDatabaseUrl());
const auth = createAuth({ db: database.db, env });
const judge = createJudgeClient({
  url: env.JUDGE_URL,
  secret: env.JUDGE_SECRET,
  refuseUnsafeSandbox: env.NODE_ENV === "production",
});
const app = createApp(appConfigFromEnv(env), { db: database.db, auth, judge });

serve({ fetch: app.fetch, hostname: env.HOST, port: env.PORT }, (info) => {
  console.log(`api listening on http://${env.HOST}:${info.port}`);
});
