import { handle, type Env } from "./handle.js";

// The Worker itself. Nothing else may be exported here: Cloudflare takes every export for a handler
// and does not start a Worker that exports, say, a number.
export default { fetch: (request: Request, env: Env) => handle(request, env) };
