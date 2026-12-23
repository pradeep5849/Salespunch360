"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { LegacyMoneyForm } from "./money-form";
import {
  receiptEntryReview,
  createReceiptMoneyAccount,
} from "@/app/actions/receipt-entry";
import { createSaleCustomerAction } from "@/app/actions/account-masters";
import { saveSettlementWithFeedback } from "@/app/actions/commercial";
import { CountryPhoneField } from "@/components/country-phone-field";
import {
  allocationForTarget,
  receiptCents,
  receiptLinkReview,
  receiptDiscountReview,
  type ReceiptLink,
} from "@/lib/account/receipt-link-review";
import { useDisplayPreferences } from "@/components/account/display-preferences";
import {
  formatMoney,
  formatCalendarDate,
} from "@/lib/account/display-preferences";
import { reportCalendarDate } from "@/lib/account/reports/dates";
type Props = Parameters<typeof LegacyMoneyForm>[0];
function ReviewDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      style={{ width: "min(95vw,700px)", maxHeight: "90dvh", overflow: "auto" }}
    >
      <header style={{ display: "flex", justifyContent: "space-between" }}>
        <h2>{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function ReceiptEntry(p: Props) {
  const decimal = (value: bigint) =>
    `${value / BigInt(100)}.${String(value % BigInt(100)).padStart(2, "0")}`;
  const display = useDisplayPreferences(),
    router = useRouter(),
    draft = p.initialDraft,
    initialProject = p.projects.find((row) => row.id === p.initialProjectId);
  const [branchId, setBranch] = useState(
    draft?.branchId ??
      initialProject?.branchId ??
      p.branches.find((row) => row.id === p.initialBranchId)?.id ??
      p.branches[0]?.id ??
      "",
  );
  const [customers, setCustomers] = useState(p.customers),
    [accounts, setAccounts] = useState(p.moneyAccounts);
  const [partyId, setParty] = useState(
      draft?.partyId ?? initialProject?.customerId ?? "",
    ),
    [search, setSearch] = useState(""),
    [billingName, setBillingName] = useState(
      p.customers.find(
        (row) => row.id === (draft?.partyId ?? initialProject?.customerId),
      )?.name ?? "",
    );
  const [projectId, setProject] = useState(initialProject?.id ?? "");
  const [amount, setAmount] = useState(draft?.amount ?? ""),
    [date, setDate] = useState(reportCalendarDate()),
    [notes, setNotes] = useState(draft?.notes ?? "");
  const [accountId, setAccount] = useState(draft?.moneyAccountId ?? ""),
    [key, setKey] = useState(() => crypto.randomUUID());
  const [isCheque, setIsCheque] = useState(draft?.paymentMode === "CHEQUE"),
    [chequeNumber, setChequeNumber] = useState(""),
    [chequeDate, setChequeDate] = useState(reportCalendarDate);
  const [discountMode, setDiscountMode] = useState(false),
    [discount, setDiscount] = useState(""),
    [discountInvoice, setDiscountInvoice] = useState("");
  const [links, setLinks] = useState<ReceiptLink[]>([]),
    [editLinks, setEditLinks] = useState<ReceiptLink[]>([]),
    [editAmount, setEditAmount] = useState("");
  const [dialog, setDialog] = useState<
      "links" | "party" | "account" | "menu" | null
    >(null),
    [pending, setPending] = useState(false),
    [creating, setCreating] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const [reviewData, setReview] = useState<{
      context: string;
      balance: string | null;
      receiptNumber: string | null;
      advanceNumber: string | null;
    } | null>(null),
    [reviewError, setReviewError] = useState("");
  const [fileReset, setFileReset] = useState(0);
  const accountKey = useRef(crypto.randomUUID());
  const attempted = useRef<FormData | null>(null);
  const [uncertain, setUncertain] = useState(false);
  useEffect(() => {
    let live = true;
    if (branchId)
      receiptEntryReview(branchId, partyId || undefined)
        .then((row) => {
          if (live) {
            setReview({ ...row, context: branchId + ":" + partyId });
            setReviewError("");
          }
        })
        .catch(() => {
          if (live)
            setReviewError(
              "Unable to load the current balance and receipt number. Retry or refresh before saving.",
            );
        });
    return () => {
      live = false;
    };
  }, [branchId, partyId, message]);
  const review =
    reviewData?.context === branchId + ":" + partyId ? reviewData : null;
  const docs = p.documents.filter(
    (row) =>
      row.partyId === partyId &&
      row.branchId === branchId &&
      row.type === "SALES_INVOICE" &&
      (!projectId || row.projectId === projectId),
  );
  const openingTargets = projectId
    ? []
    : p.openings.filter(
        (row) =>
          row.partyType === "CUSTOMER" &&
          row.partyId === partyId &&
          row.branchId === branchId,
      );
  const targets = [
    ...docs.map((row) => ({
      ...row,
      target: `document:${row.id}`,
      label: `Invoice ${row.documentNumber}`,
    })),
    ...openingTargets.map((row) => ({
      target: `opening:${row.id}`,
      label: "Customer opening balance",
      issueDate: row.effectiveDate,
      outstanding: row.outstanding,
      grandTotal: undefined,
    })),
  ];
  const limits = new Map(targets.map((row) => [row.target, row.outstanding]));
  const discountReview = receiptDiscountReview(
    amount,
    discount,
    `document:${discountInvoice}`,
    limits,
  );
  const allocation = discountMode
      ? !p.discountEnabled
        ? {
            ...discountReview,
            error:
              "Payment discounts are disabled. Turn off discount mode before saving.",
          }
        : discountReview
      : receiptLinkReview(amount, links, limits),
    editing = receiptLinkReview(editAmount, editLinks, limits);
  const selectedAccount = accounts.find(
    (row) =>
      row.id === accountId &&
      (!row.branchId || row.branchId === branchId) &&
      (!isCheque || row.type === "BANK"),
  );
  const linked = links.reduce(
    (sum, row) => sum + (receiptCents(row.amount) ?? BigInt(0)),
    BigInt(0),
  );
  const isFull =
    (receiptCents(amount) ?? BigInt(0)) > BigInt(0) &&
    (discountMode ? Boolean(discountInvoice) : linked === receiptCents(amount));
  const type = p.allowedTypes.includes("CUSTOMER_RECEIPT")
    ? "CUSTOMER_RECEIPT"
    : "CUSTOMER_ADVANCE";
  const mode = isCheque
    ? "CHEQUE"
    : selectedAccount?.type === "CASH" || selectedAccount?.type === "PETTY_CASH"
      ? "CASH"
      : "BANK";
  const number =
    (isFull ? review?.receiptNumber : review?.advanceNumber) ??
    "Assigned when saved";
  const payload = {
    idempotencyKey: key,
    type,
    branchId,
    partyId,
    projectId: projectId || undefined,
    paymentMode: mode,
    ...(isCheque ? { chequeNumber: chequeNumber.trim(), chequeDate } : {}),
    moneyAccountId: accountId,
    amount,
    transactionDate: date,
    billingName,
    notes,
    allocations: discountMode
      ? [
          {
            documentId: discountInvoice,
            amount: discountReview.settlementAmount,
            discountAmount: discountReview.discountAmount,
          },
        ]
      : links.map((row) => allocationForTarget(row.target, row.amount)),
  };
  const availableCustomers = customers.filter(
    (row) =>
      (!row.branchId || row.branchId === branchId) &&
      (!search ||
        `${row.name} ${row.phone ?? ""}`
          .toLowerCase()
          .includes(search.toLowerCase()) ||
        row.id === partyId),
  );
  function selectParty(id: string) {
    setParty(id);
    setProject("");
    setBillingName(customers.find((row) => row.id === id)?.name ?? "");
    setLinks([]);
    setDiscountInvoice("");
    setDiscount("");
    setKey(crypto.randomUUID());
  }
  async function save(form: FormData) {
    if (pending || creating) return;
    setError("");
    if (!selectedAccount) {
      setError("Select a saved payment account.");
      return;
    }
    if (isCheque && (!chequeNumber.trim() || !chequeDate)) {
      setError("Enter the new cheque number and date.");
      return;
    }
    if (allocation.error) {
      setError(allocation.error);
      return;
    }
    if (dialog === "links") {
      setError("Confirm or cancel the link review before saving.");
      return;
    }
    setPending(true);
    try {
      if (!uncertain) attempted.current = form;
      const submitted =
        uncertain && attempted.current ? attempted.current : form;
      const result = await saveSettlementWithFeedback(submitted);
      if (result.kind === "error") {
        setError(result.message);
        return;
      }
      setUncertain(false);
      attempted.current = null;
      if (submitted.get("saveMode") === "new") {
        setAmount("");
        setDiscountMode(false);
        setDiscountInvoice("");
        setDiscount("");
        setParty("");
        setProject("");
        setBillingName("");
        setLinks([]);
        setNotes("");
        setIsCheque(false);
        setChequeNumber("");
        setChequeDate(reportCalendarDate());
        setSearch("");
        setKey(crypto.randomUUID());
        setFileReset((value) => value + 1);
        setMessage("Receipt saved. Ready for a new payment.");
        router.refresh();
      } else if (result.redirectTo) router.push(result.redirectTo);
    } catch {
      setUncertain(true);
      setError(
        "Unable to confirm saving. Your draft and request reference were kept. Retry the same payment; do not enter it again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <style>{`.receipt-entry{gap:12px!important}.receipt-entry fieldset{display:grid;gap:14px!important;padding:14px!important;border:0!important;margin:0!important}.receipt-entry label{gap:5px!important;margin:0!important;font-size:14px}.receipt-entry input,.receipt-entry select{min-height:40px!important;padding:8px 10px!important;font-size:14px!important}.receipt-entry textarea{min-height:70px!important;padding:8px 10px!important;font-size:14px!important}.receipt-entry p{margin:4px 0!important}.receipt-entry footer button:first-child,.receipt-entry footer button:nth-child(2){flex:1}.receipt-entry-number-date{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}.receipt-entry-number-date input{width:100%;min-width:0}`}</style>
      <form
        onReset={(event) => event.preventDefault()}
        action={save}
        className="stack receipt-entry"
        style={{ maxWidth: 760, margin: "0 auto", paddingBottom: 95 }}
      >
        <header>
          <h1>Payment-In</h1>
          {p.companyName && <p>Firm: {p.companyName}</p>}
          {projectId && (
            <p>
              Project: {p.projects.find((row) => row.id === projectId)?.name}
            </p>
          )}
        </header>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        {uncertain && (
          <p role="alert">
            Draft changes are locked until retrying this same receipt confirms
            the result.
          </p>
        )}
        <input type="hidden" name="payload" value={JSON.stringify(payload)} />
        <fieldset disabled={pending || creating || uncertain}>
          <div className="receipt-entry-number-date">
            <div>
              <label>
                Receipt No.
                <input readOnly value={number} />
              </label>
              <small>
                Preview only; confirmed number is assigned when saved.
              </small>
            </div>
            <label>
              Date
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          </div>
          {p.branches.length > 1 && (
            <label data-branch-ui>
              Branch
              <select
                value={branchId}
                onChange={(e) => {
                  setBranch(e.target.value);
                  setProject("");
                  setParty("");
                  setBillingName("");
                  setLinks([]);
                  setDiscountInvoice("");
                  setDiscount("");
                  setAccount("");
                  setKey(crypto.randomUUID());
                }}
              >
                {p.branches.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Search saved customers
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name or mobile number"
            />
          </label>
          <label>
            Customer Name
            <select
              aria-label="Customer Name"
              required
              value={partyId}
              onChange={(e) => selectParty(e.target.value)}
            >
              <option value="">Select customer</option>
              {availableCustomers.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                  {row.phone ? ` · ${row.phone}` : ""}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              setError("");
              setDialog("party");
            }}
          >
            + Add New Party
          </button>
          {partyId && (
            <p aria-live="polite">
              Party Balance:{" "}
              {review?.balance != null
                ? formatMoney(review.balance, display)
                : "Loading…"}
            </p>
          )}
          {reviewError && <p role="alert">{reviewError}</p>}
          <label>
            Billing Name (optional)
            <input
              value={billingName}
              maxLength={240}
              onChange={(e) => setBillingName(e.target.value)}
            />
          </label>
          <label>
            Received
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          {type === "CUSTOMER_RECEIPT" &&
            (p.discountEnabled || discountMode) && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={discountMode}
                    onChange={(event) => {
                      if (event.target.checked && !p.discountEnabled) return;
                      setDiscountMode(event.target.checked);
                      setDiscountInvoice(
                        links.length === 1 ? links[0].target.slice(9) : "",
                      );
                      setDiscount("");
                      setLinks([]);
                    }}
                  />
                  Apply payment discount
                </label>
                {discountMode && (
                  <>
                    <label>
                      Invoice
                      <select
                        aria-label="Invoice"
                        required
                        value={discountInvoice}
                        onChange={(event) =>
                          setDiscountInvoice(event.target.value)
                        }
                      >
                        <option value="">Select invoice</option>
                        {docs.map((doc) => (
                          <option key={doc.id} value={doc.id}>
                            {doc.documentNumber} · Outstanding{" "}
                            {formatMoney(doc.outstanding, display)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Payment Discount
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={discount}
                        onChange={(event) => setDiscount(event.target.value)}
                      />
                    </label>
                    <p>
                      Cash received plus discount settles the selected invoice.
                      Use Link without discount mode for multiple invoices or
                      unused credit.
                    </p>
                    {!discountReview.error && (
                      <p>
                        Applied to invoice:{" "}
                        {formatMoney(discountReview.settlementAmount, display)}
                      </p>
                    )}
                  </>
                )}
              </>
            )}
          {partyId && type === "CUSTOMER_RECEIPT" && !discountMode && (
            <button
              type="button"
              onClick={() => {
                setEditLinks(links.map((row) => ({ ...row })));
                setEditAmount(amount);
                setDialog("links");
              }}
            >
              Link
            </button>
          )}
          <p>
            Total Amount: <strong>{formatMoney(amount || "0", display)}</strong>
          </p>
          {partyId && (
            <p>
              Unused credit:{" "}
              {allocation.unused >= BigInt(0)
                ? formatMoney(decimal(allocation.unused), display)
                : "Linked amounts exceed received"}
            </p>
          )}
          <label>
            <input
              type="checkbox"
              checked={isCheque}
              onChange={(event) => {
                setIsCheque(event.target.checked);
                if (event.target.checked && selectedAccount?.type !== "BANK")
                  setAccount("");
              }}
            />
            Receive by cheque
          </label>
          {isCheque && (
            <>
              <label>
                Cheque number
                <input
                  required
                  maxLength={80}
                  value={chequeNumber}
                  onChange={(event) => setChequeNumber(event.target.value)}
                />
              </label>
              <label>
                Cheque date
                <input
                  type="date"
                  required
                  value={chequeDate}
                  onChange={(event) => setChequeDate(event.target.value)}
                />
              </label>
              <p>The payment stays pending until the cheque is cleared.</p>
            </>
          )}
          <label>
            Payment Type
            <select
              aria-label="Payment Type"
              required
              value={accountId}
              onChange={(e) => setAccount(e.target.value)}
            >
              <option value="">Select account</option>
              {accounts
                .filter(
                  (row) =>
                    (!row.branchId || row.branchId === branchId) &&
                    (!isCheque || row.type === "BANK"),
                )
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              setError("");
              accountKey.current = crypto.randomUUID();
              setDialog("account");
            }}
          >
            + Add Payment Type
          </button>
          <label>
            Description
            <textarea
              aria-label="Description"
              maxLength={5000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <label>
            Attachment (PDF, PNG or JPEG; 10 MB combined)
            <input
              key={fileReset}
              type="file"
              name="attachments"
              multiple
              accept="application/pdf,image/png,image/jpeg"
            />
          </label>
        </fieldset>
        <button
          id="receipt-preview-submit"
          hidden
          type="submit"
          name="saveMode"
          value="preview"
        />
        <footer
          style={{
            position: "fixed",
            left: 0,
            right: 0,
            maxWidth: 760,
            margin: "0 auto",
            bottom: 0,
            background: "white",
            padding: 12,
            display: "flex",
            gap: 12,
            borderTop: "1px solid #ddd",
            zIndex: 2,
          }}
        >
          <button
            disabled={pending || creating}
            type="submit"
            name="saveMode"
            value="new"
          >
            Save &amp; New
          </button>
          <button
            disabled={pending || creating}
            type="submit"
            name="saveMode"
            value="close"
          >
            {pending ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            disabled={pending || creating}
            aria-label="Receipt actions"
            onClick={() => setDialog("menu")}
          >
            ⋮
          </button>
        </footer>
        {dialog === "menu" && (
          <ReviewDialog title="Receipt actions" onClose={() => setDialog(null)}>
            <p>
              Share and Print save this receipt once, then open its authorized
              preview.
            </p>
            <button
              type="button"
              onClick={() => {
                setDialog(null);
                setTimeout(
                  () =>
                    document.getElementById("receipt-preview-submit")?.click(),
                  0,
                );
              }}
            >
              Share
            </button>
            <button
              type="button"
              onClick={() => {
                setDialog(null);
                setTimeout(
                  () =>
                    document.getElementById("receipt-preview-submit")?.click(),
                  0,
                );
              }}
            >
              Print
            </button>
          </ReviewDialog>
        )}
      </form>
      {dialog === "links" && (
        <ReviewDialog
          title="Link Payment To Txns"
          onClose={() => setDialog(null)}
        >
          <label>
            Total Received
            <input
              type="number"
              min="0.01"
              step="0.01"
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
            />
          </label>
          {targets.length === 0 && (
            <p>No eligible transactions for this customer and branch.</p>
          )}
          {targets.map((doc) => {
            const target = doc.target,
              selected = editLinks.find((row) => row.target === target);
            return (
              <article key={target}>
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(selected)}
                    onChange={(e) =>
                      setEditLinks(
                        e.target.checked
                          ? [...editLinks, { target, amount: "" }]
                          : editLinks.filter((row) => row.target !== target),
                      )
                    }
                  />
                  {doc.label}
                </label>
                <p>
                  Date:{" "}
                  {doc.issueDate
                    ? formatCalendarDate(doc.issueDate, display)
                    : "—"}{" "}
                  {doc.grandTotal && (
                    <>
                      {" "}
                      · Original amount: {formatMoney(doc.grandTotal, display)}
                    </>
                  )}
                  {" · Outstanding: "}
                  {formatMoney(doc.outstanding, display)}
                </p>
                {selected && (
                  <label>
                    Link Amount
                    <input
                      type="number"
                      min="0.01"
                      max={doc.outstanding}
                      step="0.01"
                      value={selected.amount}
                      onChange={(e) =>
                        setEditLinks(
                          editLinks.map((row) =>
                            row.target === target
                              ? { ...row, amount: e.target.value }
                              : row,
                          ),
                        )
                      }
                    />
                  </label>
                )}
              </article>
            );
          })}
          <p>
            Unused Amount:{" "}
            {editing.unused >= BigInt(0)
              ? formatMoney(decimal(editing.unused), display)
              : "Linked amounts exceed received"}
          </p>
          {editing.error && <p role="alert">{editing.error}</p>}
          <button type="button" onClick={() => setDialog(null)}>
            Cancel
          </button>
          <button
            type="button"
            disabled={Boolean(editing.error)}
            onClick={() => {
              setLinks(editLinks);
              setAmount(editAmount);
              setDialog(null);
            }}
          >
            Done
          </button>
        </ReviewDialog>
      )}
      {(dialog === "party" || dialog === "account") && (
        <ReviewDialog
          title={dialog === "party" ? "Add New Party" : "Add Payment Type"}
          onClose={() => {
            if (!creating) setDialog(null);
          }}
        >
          <form
            onReset={(event) => event.preventDefault()}
            className="stack"
            action={async (form) => {
              if (creating) return;
              setCreating(true);
              setError("");
              try {
                if (dialog === "party") {
                  const row = await createSaleCustomerAction(branchId, {
                    name: String(form.get("name")),
                    phone: String(form.get("phone") ?? ""),
                  });
                  setCustomers((rows) => [...rows, row]);
                  setParty(row.id);
                  setProject("");
                  setBillingName(row.name);
                  setLinks([]);
                  setDiscountInvoice("");
                  setDiscount("");
                } else {
                  const row = await createReceiptMoneyAccount({
                    branchId,
                    name: String(form.get("name")),
                    type: String(form.get("type")),
                    creationRequestKey: accountKey.current,
                  });
                  setAccounts((rows) => [
                    ...rows.filter((item) => item.id !== row.id),
                    row,
                  ]);
                  setAccount(row.id);
                }
                setDialog(null);
                setKey(crypto.randomUUID());
              } catch {
                setError(
                  "Unable to confirm creation. Your receipt draft is intact. Check existing records before retrying.",
                );
              } finally {
                setCreating(false);
              }
            }}
          >
            <label>
              Name
              <input name="name" required maxLength={160} disabled={creating} />
            </label>
            {dialog === "party" ? (
              <label>
                Mobile number
                <CountryPhoneField
                  name="phone"
                  disabled={creating}
                />
              </label>
            ) : (
              <label>
                Account type
                <select name="type" disabled={creating}>
                  {!isCheque && <option value="CASH">Cash</option>}
                  <option value="BANK">Bank</option>
                </select>
              </label>
            )}
            <button disabled={creating} type="submit">
              {creating ? "Saving…" : "Save and select"}
            </button>
            <button
              disabled={creating}
              type="button"
              onClick={() => setDialog(null)}
            >
              Cancel
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
        </ReviewDialog>
      )}
    </>
  );
}
