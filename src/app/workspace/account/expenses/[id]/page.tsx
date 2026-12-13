import { AccountDate } from "@/components/account/display-preferences";
import { Money, AccountUtcTimestamp } from "@/components/account/account-ui";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { indiaDateText } from "@/lib/follow-up-tasks/date";
import {
  expenseAttachmentAction,
  expenseLifecycleAction,
  payRecurringExpenseAction,
} from "@/app/actions/expenses";
import { getExpense, expenseOptions } from "@/lib/account/expenses";
import { WorkspacePageHeader } from "@/components/workspace/workspace-page-header";
import { ActionFeedbackForm } from "@/components/account/action-feedback-form";
import { SavePendingFields, SaveSubmitButton } from "@/components/account/save-feedback";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params,
    x = await getExpense(id),
    c = x.capabilities;
  const paymentOptions = c.payRecurring ? await expenseOptions() : null;
  const who = (userId: string | null) =>
    x.people.find((p) => p.id === userId)?.name ?? "Historical user";
  const control = (operation: string, label: string) => (
    <ActionFeedbackForm key={operation} action={expenseLifecycleAction}>
      <input type="hidden" name="id" value={id} />
      <SaveSubmitButton name="operation" value={operation}>
        {label}
      </SaveSubmitButton>
    </ActionFeedbackForm>
  );
  const lines = Array.isArray(x.billedItems)
    ? (x.billedItems as { name: string; quantity: string; rate: string }[])
    : [];
  return (
    <div className="employees-shell">
      <section className="employees-content">
        <WorkspacePageHeader
          title={x.transactionNumber}
          backHref="/workspace/account/expenses"
        />
        <dl>
          {Object.entries({
            Type: x.type,
            Status: x.status,
            Date: <AccountDate value={x.transactionDate.toISOString().slice(0, 10)} />,
            ...(x.paidDate
              ? {
                  "Payment date": <AccountDate value={x.paidDate.toISOString().slice(0, 10)} />,
                  "Approval review": x.approvalReviewStatus ?? "Not required",
                  "Review reason": x.approvalReviewReason ?? "None",
                }
              : {}),
            Branch: x.branch?.name ?? "Historical branch",
            Category: x.category?.name ?? "Historical category",
            Project: x.project?.name ?? "No project",
            "Cash / bank":
              x.moneyAccount?.name ??
              (x.type === "REIMBURSEMENT"
                ? "Reimbursement payable"
                : "Not recorded"),
            "Taxable amount": <Money value={x.taxableAmount} />,
            "Tax mode": x.taxMode,
            "Tax rate": x.taxRate.toFixed(2),
            CGST: <Money value={x.cgstAmount} />,
            SGST: <Money value={x.sgstAmount} />,
            IGST: <Money value={x.igstAmount} />,
            CESS: <Money value={x.cessAmount} />,
            "Input tax credit": x.taxCreditTreatment,
            "State of supply": x.stateOfSupplyCode ?? "Not recorded",
            Charges: <Money value={x.additionalCharges} />,
            "Round off": <Money value={x.roundOffAmount} />,
            Total: <Money value={x.totalAmount} />,
            Reference: x.reference ?? "None",
            Notes: x.notes ?? "None",
            Creator: who(x.createdById),
            Approver: x.approvedById
              ? who(x.approvedById)
              : "Automatic / not approved",
            "Approved at": x.approvedAt ? <AccountUtcTimestamp value={x.approvedAt}/> : "Not recorded",
          }).map(([label, value]) => (
            <div key={label} data-branch-ui={label==="Branch"?true:undefined}>
              <dt>{label}</dt>
              <dd style={{ overflowWrap: "anywhere" }}>{value}</dd>
            </div>
          ))}
        </dl>
        {lines.length > 0 && (
          <section>
            <h2>Billed items</h2>
            {lines.map((l, i) => (
              <p key={i}>
                {l.name} · {l.quantity} × <Money value={l.rate} />
              </p>
            ))}
          </section>
        )}
        <section aria-label="Expense actions">
          {c.payRecurring && (
            <ActionFeedbackForm action={payRecurringExpenseAction}>
              <h2>Record recurring bill payment</h2>
              <p>
                Due date stays unchanged. Payment posts on the date entered
                below.
              </p>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="requestKey" value={randomUUID()} />
              <label>
                Payment date
                <input
                  type="date"
                  name="paymentDate"
                  required
                  defaultValue={indiaDateText()}
                />
              </label>
              <label>
                Paid from
                <select
                  aria-label="Paid from"
                  name="moneyAccountId"
                  required
                  defaultValue={x.moneyAccountId ?? ""}
                >
                  <option value="">Select account</option>
                  {paymentOptions?.moneyAccounts
                    .filter(
                      (account) =>
                        !account.branchId || account.branchId === x.branchId,
                    )
                    .map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name}
                      </option>
                    ))}
                </select>
              </label>
              <SaveSubmitButton>Mark recurring bill paid</SaveSubmitButton>
            </ActionFeedbackForm>
          )}
          {c.edit && (
            <Link href={`/workspace/account/expenses/${id}/edit`}>
              Edit draft
            </Link>
          )}
          {c.submit && control("PENDING_APPROVAL", "Submit")}
          {c.cancel && control("CANCELLED", "Cancel expense")}
          {c.approve &&
            control("APPROVED", x.paidDate ? "Approve review" : "Approve")}
          {c.post && control("POSTED", "Post")}
          {c.reject && (
            <ActionFeedbackForm action={expenseLifecycleAction}>
              <input type="hidden" name="id" value={id} />
              <SavePendingFields>
                <label>
                  Rejection reason
                  <input name="reason" required maxLength={500} />
                </label>
              </SavePendingFields>
              <SaveSubmitButton name="operation" value="REJECTED">
                Reject
              </SaveSubmitButton>
            </ActionFeedbackForm>
          )}
          {c.reverse && (
            <ActionFeedbackForm action={expenseLifecycleAction}>
              <input type="hidden" name="id" value={id} />
              <SavePendingFields>
                <label>
                  Reversal date
                  <input type="date" name="entryDate" required />
                </label>
                <label>
                  Reversal reason
                  <input name="reason" required maxLength={500} />
                </label>
              </SavePendingFields>
              <SaveSubmitButton name="operation" value="REVERSED">
                Reverse
              </SaveSubmitButton>
            </ActionFeedbackForm>
          )}
        </section>
        <h2>Attachments</h2>
        {c.attach && (
          <ActionFeedbackForm action={expenseAttachmentAction}>
            <input type="hidden" name="id" value={id} />
            <label>
              Upload PDF or image (maximum 10 MB)
              <input
                type="file"
                name="file"
                accept="application/pdf,image/jpeg,image/png"
                required
              />
            </label>
            <SaveSubmitButton>Upload attachment</SaveSubmitButton>
          </ActionFeedbackForm>
        )}
        {x.attachments.map((a) => (
          <p key={a.id}>
            <a href={`/api/expense-attachments/${a.id}`}>
              Download {a.displayName}
            </a>{" "}
            · {a.sizeBytes} bytes · {<AccountDate value={a.createdAt.toISOString()}/>}
          </p>
        ))}
        {!x.attachments.length && <p>No attachments.</p>}
        <h2>History</h2>
        {x.history.map((h) => {
          const m = h.metadata as { reason?: string } | null;
          return (
            <p key={h.id}>
              {h.eventType.replaceAll("_", " ")} · {who(h.actorUserId)} ·{" "}
              {<AccountUtcTimestamp value={h.createdAt}/>}
              {m?.reason && ` · ${m.reason}`}
            </p>
          );
        })}
      </section>
    </div>
  );
}
