import { serve } from "@hono/node-server";
import { appConfigFromEnv, createApp } from "./app.js";
import { createDb } from "./db/index.js";
import { getDatabaseUrl, getEnv } from "./env.js";

const env = getEnv();
const database = createDb(getDatabaseUrl());
const app = createApp(appConfigFromEnv(env), { db: database.db });

serve({ fetch: app.fetch, hostname: env.HOST, port: env.PORT }, (info) => {
  console.log(`api listening on http://${env.HOST}:${info.port}`);
});
