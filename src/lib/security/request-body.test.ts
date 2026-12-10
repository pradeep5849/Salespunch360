import { expect, it } from "vitest";
import {
  readBoundedBody,
  readBoundedMultipart,
  RequestBodyTooLarge,
} from "./request-body";

it("reads a body exactly at the byte limit", async () => {
  const request = new Request("https://example.invalid", {
    method: "POST",
    body: "é",
  });
  expect(await readBoundedBody(request, 2)).toEqual(new Uint8Array([195, 169]));
});

it("rejects and cancels a stream after its byte budget is exhausted", async () => {
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array([1, 2]));
      controller.enqueue(new Uint8Array([3, 4]));
    },
    cancel() {
      cancelled = true;
    },
  });
  const request = new Request("https://example.invalid", {
    method: "POST",
    headers: { "content-length": "2" },
    body,
    duplex: "half",
  } as RequestInit & { duplex: "half" });
  await expect(readBoundedBody(request, 3)).rejects.toBeInstanceOf(
    RequestBodyTooLarge,
  );
  expect(cancelled).toBe(true);
  expect(body.locked).toBe(false);
});

it("preserves multipart fields, file name, type and content below the limit", async () => {
  const body = new FormData();
  body.set("description", "Synthetic fixture");
  body.set(
    "file",
    new File(["example"], "fixture.txt", { type: "text/plain" }),
  );
  const request = new Request("https://example.invalid", {
    method: "POST",
    body,
  });
  const parsed = await readBoundedMultipart(request, 2048);
  expect(parsed.get("description")).toBe("Synthetic fixture");
  const file = parsed.get("file") as File;
  expect(file.name).toBe("fixture.txt");
  expect(file.type).toBe("text/plain");
  expect(await file.text()).toBe("example");
});
