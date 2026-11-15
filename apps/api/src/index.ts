import { serve } from "@hono/node-server";
import { createApp } from "./app.js";

const PORT = 4000;
const DEFAULT_WEB_ORIGIN = "http://localhost:3000";

const app = createApp({ webOrigin: process.env.WEB_ORIGIN ?? DEFAULT_WEB_ORIGIN });

serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`api listening on http://localhost:${info.port}`);
});
