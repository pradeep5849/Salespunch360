import type { Prisma } from "@prisma/client";
import type { ProjectActor } from "./projects";

/** Match assigned-project access on document details and private evidence reads.
 * Company and branch predicates remain the caller's independent constraints. */
export function commercialReadProjectScope(
  actor: Pick<ProjectActor, "id" | "companyId" | "accountRole">,
): Prisma.CommercialDocumentWhereInput {
  if (actor.accountRole !== "PROJECT_MANAGER") return {};
  if (!actor.id || !actor.companyId) return { id: { in: [] } };
  return {
    project: {
      is: { companyId: actor.companyId, projectManagerId: actor.id },
    },
  };
}
