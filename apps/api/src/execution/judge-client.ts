// HTTP client for the internal judge service (apps/judge). Every failure becomes one of two
// errors the routes branch on: JudgeBusyError (the judge's queue is full) or
// JudgeUnavailableError (anything else: network, timeout, bad status, malformed response).
import type {
  JudgeExecuteRequest,
  JudgeExecuteResponse,
  JudgeHealthResponse,
  JudgeLimits,
} from "@tensordojo/shared";
import { z } from "zod";

/** Limits sent with every run. The judge clamps them to its own maximums. */
export const JUDGE_LIMITS: JudgeLimits = { time_ms: 5_000, memory_mb: 256 };

/** Client-side deadline for one judge call, above the judge's own time budget for a run. */
export const JUDGE_TIMEOUT_MS = 60_000;

/** How long a /health answer is trusted before the production sandbox check asks again. */
const HEALTH_CACHE_MS = 60_000;

const SECRET_HEADER = "X-Judge-Secret";
const HTTP_SERVICE_UNAVAILABLE = 503;

export class JudgeBusyError extends Error {
  override name = "JudgeBusyError";
  constructor() {
    super("judge queue is full");
  }
}

export class JudgeUnavailableError extends Error {
  override name = "JudgeUnavailableError";
}

/** The judge runs without isolation (`local-unsafe`) while the API runs in production. */
class UnsafeSandboxError extends JudgeUnavailableError {
  override name = "UnsafeSandboxError";
}

export interface JudgeClient {
  execute(req: JudgeExecuteRequest, opts: { signal?: AbortSignal }): Promise<JudgeExecuteResponse>;
  health(): Promise<JudgeHealthResponse>;
}

/** This site runs without a judge. Planned, unlike every other reason a judge is unavailable. */
export class NoJudgeError extends JudgeUnavailableError {
  override name = "NoJudgeError";
  constructor() {
    super("no judge is configured");
  }
}

/** Stands in where no judge is configured: everything that needs one answers "unavailable". */
export const noJudge: JudgeClient = {
  execute: () => Promise.reject(new NoJudgeError()),
  health: () => Promise.reject(new NoJudgeError()),
};

export interface JudgeClientOptions {
  /** Base URL, e.g. http://127.0.0.1:4100. */
  url: string;
  secret: string;
  /** Refuse to execute on a judge whose /health reports `local-unsafe` (set in production). */
  refuseUnsafeSandbox?: boolean;
  fetch?: typeof fetch;
}

const verdictSchema = z.enum([
  "accepted",
  "wrong_answer",
  "runtime_error",
  "time_limit_exceeded",
  "memory_limit_exceeded",
  "compile_error",
  "internal_error",
]);
const count = z.number().int().min(0);
/**
 * Upper bound on any runtime the judge reports; the judge caps runtimes at the time limit and
 * the measured wall time, so a larger value is a broken judge (and would overflow storage).
 */
export const MAX_REPORTED_RUNTIME_MS = 600_000;
const runtime = count.max(MAX_REPORTED_RUNTIME_MS);

const executeResponseSchema = z.object({
  verdict: verdictSchema,
  passed: count,
  total: count,
  runtime_ms: runtime,
  cases: z.array(
    z.object({
      id: z.string(),
      status: z.enum(["passed", "failed", "error", "not_run"]),
      actual: z.unknown(),
      expected: z.unknown(),
      stdout: z.string(),
      error: z.string().nullable(),
      runtime_ms: runtime,
    }),
  ),
  stderr: z.string(),
});

const healthResponseSchema = z.object({
  ok: z.literal(true),
  docker: z.boolean(),
  runner_image: z.boolean(),
  sandbox: z.enum(["docker", "local-unsafe"]),
});

const busyBodySchema = z.object({ error: z.literal("busy") });

function sameCaseIds(req: JudgeExecuteRequest, res: JudgeExecuteResponse): boolean {
  const sent = req.cases.map((c) => c.id);
  const got = new Set(res.cases.map((c) => c.id));
  return res.cases.length === sent.length && sent.every((id) => got.has(id));
}

export function createJudgeClient(options: JudgeClientOptions): JudgeClient {
  const doFetch = options.fetch ?? fetch;
  const base = options.url.replace(/\/+$/, "");
  let sandboxCheck: { at: number; result: Promise<void> } | undefined;

  async function call(path: string, init: RequestInit, signal?: AbortSignal): Promise<Response> {
    const deadline = AbortSignal.timeout(JUDGE_TIMEOUT_MS);
    try {
      return await doFetch(`${base}${path}`, {
        ...init,
        signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
      });
    } catch (cause) {
      throw new JudgeUnavailableError(`judge ${path} request failed`, { cause });
    }
  }

  async function readJson<T>(res: Response, schema: z.ZodType<T>, path: string): Promise<T> {
    let body: unknown;
    try {
      body = await res.json();
    } catch (cause) {
      throw new JudgeUnavailableError(`judge ${path} returned a non-JSON body`, { cause });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new JudgeUnavailableError(`judge ${path} returned a malformed body`, {
        cause: parsed.error,
      });
    }
    return parsed.data;
  }

  /** The error for an unexpected status; the unread body is cancelled to free the connection. */
  async function badStatus(res: Response, path: string): Promise<JudgeUnavailableError> {
    await res.body?.cancel().catch(() => {});
    return new JudgeUnavailableError(`judge ${path} answered ${res.status}`);
  }

  async function health(): Promise<JudgeHealthResponse> {
    const res = await call("/health", { method: "GET" });
    if (!res.ok) throw await badStatus(res, "/health");
    return readJson(res, healthResponseSchema, "/health");
  }

  async function checkSandbox(): Promise<void> {
    const { sandbox } = await health();
    if (sandbox === "local-unsafe") {
      console.error(
        "!!! judge reports sandbox=local-unsafe (no isolation) while the API runs in production; " +
          "refusing to run user code. Point JUDGE_URL at a Docker-sandboxed judge. !!!",
      );
      throw new UnsafeSandboxError("judge sandbox is local-unsafe in production");
    }
  }

  /** The cached result of the production sandbox check; a failed /health call is not cached. */
  function ensureSafeSandbox(): Promise<void> {
    const now = Date.now();
    if (!sandboxCheck || now - sandboxCheck.at >= HEALTH_CACHE_MS) {
      const entry = { at: now, result: Promise.resolve() };
      entry.result = checkSandbox().catch((err: unknown) => {
        // Only forget this check: a newer one may have replaced it while it was pending.
        if (!(err instanceof UnsafeSandboxError) && sandboxCheck === entry)
          sandboxCheck = undefined;
        throw err;
      });
      sandboxCheck = entry;
    }
    return sandboxCheck.result;
  }

  async function execute(
    req: JudgeExecuteRequest,
    { signal }: { signal?: AbortSignal },
  ): Promise<JudgeExecuteResponse> {
    if (options.refuseUnsafeSandbox) await ensureSafeSandbox();
    const res = await call(
      "/execute",
      {
        method: "POST",
        headers: { "content-type": "application/json", [SECRET_HEADER]: options.secret },
        body: JSON.stringify(req),
      },
      signal,
    );
    if (res.status === HTTP_SERVICE_UNAVAILABLE) {
      const busy = busyBodySchema.safeParse(await res.json().catch(() => null));
      if (busy.success) throw new JudgeBusyError();
    }
    if (!res.ok) throw await badStatus(res, "/execute");
    // `actual` and `expected` came out of JSON.parse, so they are JSON values.
    const body = (await readJson(res, executeResponseSchema, "/execute")) as JudgeExecuteResponse;
    if (!sameCaseIds(req, body)) {
      throw new JudgeUnavailableError("judge /execute returned results for other cases");
    }
    return body;
  }

  return { execute, health };
}
