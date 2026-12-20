/**
 * Reads a JSON body for client code. When the reply is not JSON (an HTML error page from a proxy or
 * tunnel while the server is down or restarting, or an empty body), it throws a plain-language
 * message instead of the browser's "Unexpected token '<', "<!DOCTYPE "... is not valid JSON".
 * It throws exactly when `response.json()` would, so existing try/catch handling keeps working.
 */
export async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error(
      response.ok
        ? "The server sent a reply we couldn't read. Please try again."
        : "TXMate can't be reached right now. It may be restarting, so please try again in a moment.",
    );
  }
}

/**
 * For screens that handle a bad reply by checking for nothing: returns the parsed body, or null when the reply is not
 * JSON. Never throws.
 */
export async function readJsonOrNull<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

/**
 * For screens that show `body.error` to the person: returns the parsed body, or `{ error }` with a plain message when
 * the reply is not JSON. Never throws.
 */
export async function readJsonOrError<T extends { error?: string }>(response: Response): Promise<T> {
  try {
    return (await response.json()) as T;
  } catch {
    return { error: "The server returned an unexpected response." } as T;
  }
}

/**
 * Like `readJson`, but only for replies that say they are JSON. Anything else (an HTML error page, say) throws a plain
 * message before parsing is tried.
 */
export async function readJsonStrict(response: Response): Promise<Record<string, unknown>> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) throw new Error("The server returned an unexpected response.");
  return (await response.json()) as Record<string, unknown>;
}
