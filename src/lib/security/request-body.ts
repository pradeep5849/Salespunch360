export class RequestBodyTooLarge extends Error {}

export async function readBoundedBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit)
    throw new RequestBodyTooLarge();

  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        void reader.cancel().catch(() => {});
        throw new RequestBodyTooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function readBoundedMultipart(request: Request, limit: number) {
  const contentType = request.headers.get("content-type") ?? "";
  const bytes = await readBoundedBody(request, limit);
  try {
    return await new Response(bytes, {
      headers: { "content-type": contentType },
    }).formData();
  } catch {
    throw new SyntaxError("Invalid multipart request");
  }
}

export async function readBoundedJson(request: Request): Promise<unknown> {
  const bytes = await readBoundedBody(request, 64 * 1024);
  return JSON.parse(new TextDecoder().decode(bytes));
}
