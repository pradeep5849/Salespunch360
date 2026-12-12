import { beforeEach, expect, it, vi } from "vitest";
import { ACCOUNT_IMPORT_MAX_BYTES } from "@/lib/account/import-file-policy";
import { confirmAccountImport, uploadAccountImport } from "./account-finalization";
import { POST as uploadMobile } from "@/app/api/v1/mobile/account/imports/route";
import { POST as confirmMobile } from "@/app/api/v1/mobile/account/imports/[id]/execute/route";

const mocks = vi.hoisted(() => ({
  authenticate: vi.fn(),
  preview: vi.fn(),
  savePreview: vi.fn(),
  mobilePreview: vi.fn(),
  execute: vi.fn(),
  revalidate: vi.fn(),
  redirect: vi.fn(),
}));
vi.mock("@/lib/account/imports", () => ({
  executeAccountImport: mocks.execute,
  previewAccountImport: mocks.preview,
  saveImportPreview: mocks.savePreview,
}));
vi.mock("@/lib/mobile/account-administration", () => ({
  mobileImportPreview: mocks.mobilePreview,
  mobileImportExecute: mocks.execute,
}));
vi.mock("@/lib/mobile/auth", () => ({ authenticateMobileToken: mocks.authenticate }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

const actor = { id: "actor", companyId: "company" };
const importId = "import-id";
const fileForm = (size: number) => {
  const form = new FormData();
  form.set("type", "ITEMS");
  form.set("file", new File([new Uint8Array(size)], "items.csv"));
  return form;
};
const request = (body?: FormData) =>
  new Request("https://app.example/api/v1/mobile/account/imports", {
    method: "POST",
    headers: { authorization: "Bearer example" },
    body,
  });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.authenticate.mockResolvedValue(actor);
});

it("rejects an oversized attachment before Web or mobile preview and gives the same limit", async () => {
  const form = fileForm(ACCOUNT_IMPORT_MAX_BYTES + 1);
  const web = await uploadAccountImport("", form);
  const mobile = await uploadMobile(request(form));
  expect(web).toBe("Choose a file no larger than 10 MiB.");
  expect(mobile.status).toBe(413);
  expect(await mobile.json()).toEqual({ error: "IMPORT_FILE_TOO_LARGE", message: web });
  expect(mocks.preview).not.toHaveBeenCalled();
  expect(mocks.mobilePreview).not.toHaveBeenCalled();
});

it("accepts a file exactly at the documented Web and mobile preview limit", async () => {
  const form = fileForm(ACCOUNT_IMPORT_MAX_BYTES);
  mocks.savePreview.mockResolvedValue({ id: importId });
  mocks.mobilePreview.mockResolvedValue({ id: importId });
  await uploadAccountImport("", form);
  expect(mocks.preview).toHaveBeenCalledWith(expect.objectContaining({
    type: "ITEMS", bytes: expect.objectContaining({ byteLength: ACCOUNT_IMPORT_MAX_BYTES }),
  }));
  expect(mocks.redirect).toHaveBeenCalledWith(`/workspace/account/utilities/import/${importId}`);

  const mobile = await uploadMobile(request(form));
  expect(mobile.status).toBe(200);
  expect(mocks.mobilePreview).toHaveBeenCalledWith(actor, "ITEMS", expect.objectContaining({
    size: ACCOUNT_IMPORT_MAX_BYTES,
  }), false);
});

it("keeps a stale import review recoverable on Web and mobile", async () => {
  mocks.execute.mockRejectedValue(new Error("IMPORT_TARGET_CHANGED"));
  await expect(confirmAccountImport(importId)).resolves.toEqual({ saveError: "IMPORT_REVIEW_CHANGED" });
  const response = await confirmMobile(request(), { params: Promise.resolve({ id: importId }) });
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ error: "IMPORT_TARGET_CHANGED", message: expect.stringContaining("review the latest values") });
  expect(mocks.revalidate).not.toHaveBeenCalled();
});
