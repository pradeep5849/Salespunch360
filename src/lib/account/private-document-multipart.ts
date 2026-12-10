import { readBoundedMultipart } from "@/lib/security/request-body";

export async function boundedPrivateDocumentMultipart(request: Request, invalid: () => Error) {
  try {
    return await readBoundedMultipart(request, 11 * 1024 * 1024);
  } catch { throw invalid(); }
}
