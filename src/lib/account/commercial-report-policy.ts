import type { Prisma } from "@prisma/client";
import { postedJournalAt } from "./settlement-policy";

/** Lifecycle cancellation cannot erase a posted document's dated economic effect. */
export function economicDocumentsAt(asOf: Date, from?: Date): Prisma.CommercialDocumentWhereInput {
  return {
    status: { in: ["POSTED", "CANCELLED"] },
    journalEntry: {
      is: {
        ...postedJournalAt(asOf),
        entryDate: { gte: from, lte: asOf },
      },
    },
  };
}

/** GST working reports recognize a replacement in the period it was posted. */
export function gstDocumentsInPeriod(from: Date, to: Date): Prisma.CommercialDocumentWhereInput {
  return {
    ...economicDocumentsAt(to),
    OR: [
      { previousLifecycleSources: { none: {} }, issueDate: { gte: from, lte: to } },
      {
        previousLifecycleSources: { some: {} },
        journalEntry: { is: { entryDate: { gte: from, lte: to } } },
      },
    ],
  };
}
