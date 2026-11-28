import { serve } from "@hono/node-server";
import { appConfigFromEnv, createApp } from "./app.js";
import { getEnv } from "./env.js";

const env = getEnv();
const app = createApp(appConfigFromEnv(env));

serve({ fetch: app.fetch, hostname: env.HOST, port: env.PORT }, (info) => {
  console.log(`api listening on http://${env.HOST}:${info.port}`);
});
