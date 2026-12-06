import { expect, it } from "vitest";
import { commercialReadProjectScope } from "./commercial-read-scope";
const actor = {
  id: "manager",
  companyId: "company",
  accountRole: "PROJECT_MANAGER" as const,
};
it("requires the same-company assigned project for a Project Manager", () => {
  expect(commercialReadProjectScope(actor)).toEqual({
    project: { is: { companyId: "company", projectManagerId: "manager" } },
  });
});
it.each(["ACCOUNT_ADMIN", "ACCOUNTANT", "DATA_ENTRY"] as const)(
  "retains existing %s document rules",
  (accountRole) => {
    expect(commercialReadProjectScope({ ...actor, accountRole })).toEqual({});
  },
);
it.each([{ id: "" }, { companyId: "" }])(
  "fails closed on a missing Manager identity: %j",
  (missing) => {
    expect(commercialReadProjectScope({ ...actor, ...missing })).toEqual({
      id: { in: [] },
    });
  },
);
