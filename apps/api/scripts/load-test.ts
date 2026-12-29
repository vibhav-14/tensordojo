// Measures how many signed-in requests one copy of the API answers per second. Learners open a
// problem, save a result and mark a lesson complete, one request after the other without pausing,
// so 60 of them stand for far more real people. It signs up new users, so point it only at a
// database that is thrown away afterwards; it refuses any other machine.
//
//   API_URL=http://localhost:4999 ORIGIN_SECRET=... pnpm exec tsx scripts/load-test.ts
//
// SECONDS (30) and LEARNERS (60) change the size; MAX_P95_MS (off) makes a slow result an error.
import type { ApiResponse, PracticeTestsDto } from "@tensordojo/shared";
import { isLocalUrl } from "../src/env.js";

const api = process.env.API_URL ?? "http://localhost:4000";
if (!isLocalUrl(api)) throw new Error("API_URL must be on this machine: this fills the database");
const site = process.env.WEB_ORIGIN ?? "http://localhost:3000";
const learners = Number(process.env.LEARNERS ?? 60);
const seconds = Number(process.env.SECONDS ?? 30);
const maxP95 = Number(process.env.MAX_P95_MS ?? Infinity);

const run = Date.now();
const PASSWORD = "a password for the load test";
/** Password hashing is meant to be slow, so only this many learners sign up or in at once. */
const SIGN_INS_AT_ONCE = 4;
const SIGN_IN_SECONDS = 10;
/** The API stores at most ten results a minute for one learner. */
const SAVE_EVERY_MS = 6_500;

const times = new Map<string, number[]>();
const problems = new Map<string, number>();

/** One request, timed under `name`; anything but a success is counted as a problem. */
async function call<T>(
  name: string,
  path: string,
  { learner, cookie, method = "GET", body }: RequestOptions,
): Promise<{ data: T | undefined; cookie: string }> {
  const start = performance.now();
  let outcome: string;
  try {
    const res = await fetch(api + path, {
      method,
      headers: {
        origin: site,
        // Every learner has an address of their own, as behind the edge Worker.
        "x-client-ip": `10.${(learner >> 16) & 255}.${(learner >> 8) & 255}.${learner & 255}`,
        "x-origin-secret": process.env.ORIGIN_SECRET ?? "",
        ...(cookie ? { cookie } : {}),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const answer = (await res.json()) as ApiResponse<T>;
    const taken = times.get(name) ?? [];
    times.set(name, taken);
    taken.push(performance.now() - start);
    if (res.ok) {
      const cookies = res.headers.getSetCookie().map((c) => c.split(";")[0]!);
      return { data: (answer as { data: T }).data, cookie: cookies.join("; ") };
    }
    outcome = `${name}: ${res.status} ${JSON.stringify(answer).slice(0, 120)}`;
  } catch (error) {
    outcome = `${name}: ${String(error)}`;
  }
  problems.set(outcome, (problems.get(outcome) ?? 0) + 1);
  return { data: undefined, cookie: "" };
}

interface RequestOptions {
  learner: number;
  cookie?: string;
  method?: string;
  body?: unknown;
}

const account = (learner: number) => ({
  email: `load-${run}-${learner}@example.com`,
  password: PASSWORD,
});

/** Does `work` for 0, 1, 2, ... while `more` says so, at most `atOnce` at a time. */
async function each(atOnce: number, more: (n: number) => boolean, work: Work) {
  let next = 0;
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      while (more(next)) await work(next++);
    }),
  );
}
type Work = (n: number) => Promise<void>;

interface Visit {
  slug: string;
  tests: PracticeTestsDto;
  course: string;
  lesson: string;
}

/** What a learner's browser asks for while they work on one problem and read one lesson. */
async function visit({ slug, tests, course, lesson }: Visit, me: RequestOptions, save: boolean) {
  const on = `/api/problems/${slug}`;
  await call("session", "/api/session", me);
  await call("problem list", "/api/problems", me);
  await call("problem", on, me);
  await call("submissions", `${on}/submissions`, me);
  await call("note", `${on}/note`, me);
  const page = `/api/courses/${course}/lessons/${lesson}`;
  await call("lesson", page, me);
  if (!save) return;
  const cases = tests.cases.map(({ id }) => ({ id, status: "failed", runtimeMs: 1 }));
  const result = { code: "def solve():\n    return 0\n", verdict: "wrong_answer", cases };
  await call("save a result", `${on}/practice`, { ...me, method: "POST", body: result });
  await call("save progress", `${page}/progress`, { ...me, method: "PUT" });
}

const visitor = { learner: 0 };
const { data: list } = await call<{ items: { slug: string }[] }>("setup", "/api/problems", visitor);
const { data: courses } = await call<{ slug: string }[]>("setup", "/api/courses", visitor);
const slug = list?.items[0]?.slug;
const course = courses?.[0]?.slug;
if (!slug || !course) throw new Error(`No content at ${api}: ${[...problems.keys()].join("; ")}`);
const { data: tests } = await call<PracticeTestsDto>(
  "setup",
  `/api/problems/${slug}/tests`,
  visitor,
);
const { data: outline } = await call<{ modules: { lessons: { slug: string }[] }[] }>(
  "setup",
  `/api/courses/${course}`,
  visitor,
);
const lesson = outline?.modules[0]?.lessons[0]?.slug;
if (!tests || !lesson) throw new Error(`Cannot start: ${[...problems.keys()].join("; ")}`);

const cookies: string[] = [];
const all = (n: number) => n < learners;
await each(SIGN_INS_AT_ONCE, all, async (learner) => {
  const body = { ...account(learner), name: `Load ${learner}` };
  const signUp = { learner, method: "POST", body };
  cookies[learner] = (await call("sign up", "/api/auth/sign-up/email", signUp)).cookie;
});
if (problems.size > 0) throw new Error(`Signing up failed: ${[...problems.keys()].join("; ")}`);

const secondsSince = (start: number) => (performance.now() - start) / 1000;
const started = performance.now();
await Promise.all(
  cookies.map(async (cookie, learner) => {
    let saved = -Infinity;
    while (secondsSince(started) < seconds) {
      const save = performance.now() - saved > SAVE_EVERY_MS;
      if (save) saved = performance.now();
      await visit({ slug, tests, course, lesson }, { learner, cookie }, save);
    }
  }),
);
const took = secondsSince(started);
const visited = [...times].filter(([name]) => name !== "setup" && name !== "sign up");

// Alone, because hashing keeps a whole processor busy, and each time from a new address, because
// the API counts sign-ins per address.
const signInStart = performance.now();
const inTime = () => secondsSince(signInStart) < SIGN_IN_SECONDS;
await each(SIGN_INS_AT_ONCE, inTime, async (n) => {
  const signIn = { learner: 1_000 + n, method: "POST", body: account(n % learners) };
  await call("sign in", "/api/auth/sign-in/email", signIn);
});
const signInTook = secondsSince(signInStart);

const share = (sorted: number[], part: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))]!;
function report(name: string, values: number[], inSeconds: number): number {
  const sorted = values.toSorted((a, b) => a - b);
  const p95 = share(sorted, 0.95);
  const columns = [
    name.padEnd(16),
    `${(sorted.length / inSeconds).toFixed(1)}/s`.padStart(9),
    ...[share(sorted, 0.5), p95, share(sorted, 0.99)].map((ms) => ms.toFixed(0).padStart(7)),
  ];
  console.log(columns.join(" "));
  return p95;
}
console.log(`${learners} learners without a pause, ${took.toFixed(0)} s`);
console.log(`${"".padEnd(16)} ${"rate".padStart(9)} ${"p50 ms".padStart(7)}     p95     p99`);
for (const [name, values] of visited) report(name, values, took);
const p95 = report(
  "all of these",
  visited.flatMap(([, values]) => values),
  took,
);
report("sign in", times.get("sign in") ?? [NaN], signInTook);
for (const [problem, count] of problems) console.log(`FAILED ${count} times: ${problem}`);
if (problems.size > 0) process.exitCode = 1;
if (p95 > maxP95) {
  console.log(`FAILED: p95 is ${p95.toFixed(0)} ms, above ${maxP95} ms`);
  process.exitCode = 1;
}
