export type ReceiptLink = { target: string; amount: string };
export function allocationForTarget(target: string, amount: string) {
  const [kind, id] = target.split(":");
  return kind === "opening"
    ? { openingBalanceId: id, amount }
    : { documentId: id, amount };
}
export function receiptCents(value: string): bigint | null {
  return /^\d{1,16}(\.\d{1,2})?$/.test(value)
    ? BigInt(value.split(".")[0]) * BigInt(100) +
        BigInt((value.split(".")[1] ?? "").padEnd(2, "0"))
    : null;
}
export function receiptLinkReview(
  received: string,
  links: ReceiptLink[],
  outstanding: Map<string, string>,
) {
  const amount = receiptCents(received);
  if (amount === null || amount <= BigInt(0))
    return {
      error: "Enter a positive received amount with up to two decimals.",
      unused: BigInt(0),
    };
  let linked = BigInt(0);
  const seen = new Set<string>();
  for (const row of links) {
    const value = receiptCents(row.amount),
      limit = receiptCents(outstanding.get(row.target) ?? "");
    if (
      seen.has(row.target) ||
      value === null ||
      value <= BigInt(0) ||
      limit === null ||
      value > limit
    )
      return {
        error:
          "Each selected transaction needs one positive link amount within its outstanding balance.",
        unused: amount - linked,
      };
    seen.add(row.target);
    linked += value;
  }
  return {
    error:
      linked > amount ? "Linked amounts exceed the received amount." : null,
    unused: amount - linked,
  };
}

/** Single-invoice discount mode applies all cash plus the explicit discount. */
export function receiptDiscountReview(
  received: string,
  discount: string,
  target: string,
  outstanding: Map<string, string>,
) {
  const cash = receiptCents(received),
    reduction = receiptCents(discount || "0"),
    limit = receiptCents(outstanding.get(target) || "");
  const fail = (error: string) => ({
    error,
    unused: BigInt(0),
    settlementAmount: "0",
    discountAmount: discount || "0",
  });
  if (cash === null || cash <= BigInt(0))
    return fail("Enter a positive received amount with up to two decimals.");
  if (reduction === null)
    return fail(
      "Enter a non-negative payment discount with up to two decimals.",
    );
  if (limit === null)
    return fail("Select an invoice for this customer, branch and Project.");
  if (cash + reduction > limit)
    return fail(
      "Cash received plus payment discount cannot exceed the invoice balance.",
    );
  const gross = cash + reduction;
  const text = `${gross / BigInt(100)}.${String(gross % BigInt(100)).padStart(2, "0")}`;
  if (receiptCents(text) === null)
    return fail("The settlement amount is too large.");
  return {
    error: null,
    unused: BigInt(0),
    settlementAmount: text,
    discountAmount: discount || "0",
  };
}
