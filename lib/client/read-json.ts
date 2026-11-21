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
