export function homeSettlementDocumentTarget(doc: { type: string; documentNumber: string; status: string }, id: string) {
  return {
    number: doc.documentNumber,
    type: doc.type,
    status: doc.status,
    href: doc.type === "SALES_INVOICE"
      ? `/workspace/account/sales/${id}`
      : `/workspace/account/transactions/${id}`,
  };
}
