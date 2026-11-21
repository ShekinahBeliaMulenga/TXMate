/** Thrown when a request body is larger than the limit given to `readLimitedBody`. */
export class BodyTooLargeError extends Error {
  constructor() { super("The request body is too large."); this.name = "BodyTooLargeError"; }
}

/**
 * Reads a request body but stops as soon as it passes `maxBytes`. The Content-Length header is only a
 * hint (it can be missing, as with chunked uploads, or wrong), so the bytes are counted as they arrive
 * and the connection is cancelled instead of buffering an unbounded upload in memory.
 */
export async function readLimitedBody(request: Request, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw new BodyTooLargeError();
  if (!request.body) return new Uint8Array(0);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  const body = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
  return body;
}

/** `readLimitedBody` then JSON.parse. Throws BodyTooLargeError, or a SyntaxError for invalid JSON. */
export async function readLimitedJson(request: Request, maxBytes: number): Promise<unknown> {
  return JSON.parse(new TextDecoder().decode(await readLimitedBody(request, maxBytes)));
}
