import { ApiError } from "./api";

/** Reads a data file of the site itself (app/data), in the browser. */
export async function fetchStaticFile<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { signal });
  } catch (cause) {
    if (signal?.aborted) throw signal.reason;
    throw new ApiError(0, "NETWORK", `Could not load ${path} (${String(cause)})`);
  }
  if (!res.ok) throw new ApiError(res.status, "BAD_RESPONSE", `Could not load ${path}`);
  return (await res.json()) as T;
}
