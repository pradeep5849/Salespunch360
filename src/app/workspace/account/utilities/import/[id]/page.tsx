import {
  AccountCard,
  AccountPageHeader,
} from "@/components/account/account-shell";
import { requirePermission } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { confirmAccountImport } from "@/app/actions/account-finalization";
import { SaveFeedbackForm, SaveSubmitButton } from "@/components/account/save-feedback";
import {
  assertImportPreviewScope,
  type ImportPreview,
} from "@/lib/account/imports";
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await requirePermission("ACCOUNT_ACCOUNTS"),
    { id } = await params;
  const job = await db.accountImportJob.findFirst({
    where: { id, companyId: actor.companyId! },
  });
  if (!job) throw new Error("IMPORT_JOB_NOT_FOUND");
  const preview = job.metadata as unknown as ImportPreview & {
    result?: { created: number; updated: number; skipped: number };
  };
  assertImportPreviewScope(actor, preview);
  return (
    <>
      <AccountPageHeader
        title={`${job.importType.replaceAll("_", " ")} preview`}
        subtitle={`${job.validCount} valid · ${job.invalidCount} errors · ${job.status}`}
      />
      <AccountCard>
        {preview.result && (
          <p role="status">
            Created {preview.result.created} · Updated {preview.result.updated}{" "}
            · Skipped {preview.result.skipped}
          </p>
        )}
        <div className="account-list">
          {preview.rows.map((row) => (
            <div key={row.rowNumber}>
              <section>
                <h2>
                  Row {row.rowNumber} · {row.action}
                </h2>
                {row.before&&<section aria-label="Current record before import"><h3>Before</h3><dl>{Object.entries(row.before).map(([key,value])=><div key={key}><dt>{key.replaceAll("_"," ")}</dt><dd>{value||"—"}</dd></div>)}</dl></section>}
                <h3>{row.action==="UPDATE"?"After import":"Planned values"}</h3>
                <dl>
                  {Object.entries(row.values).map(([key, value]) => (
                    <div key={key}>
                      <dt>{key.replaceAll("_", " ")}</dt>
                      <dd>{value || "—"}</dd>
                    </div>
                  ))}
                </dl>
                {row.resolved.existingId && (
                  <p>Matched record: {row.resolved.existingId}</p>
                )}
                <p>
                  {[...row.errors, ...row.warnings].join(" · ") || "Validated"}
                </p>
              </section>
            </div>
          ))}
        </div>
        {job.invalidCount === 0 && job.status === "READY" && (
          <SaveFeedbackForm
            action={confirmAccountImport.bind(null, id)}
            errorMessages={{
              IMPORT_REVIEW_CHANGED: "A record changed after this preview. Validate the file again and review the latest values.",
              IMPORT_NOT_AUTHORIZED: "You no longer have permission to execute this import.",
              IMPORT_CONFIRMATION_UNAVAILABLE: "This preview can no longer be confirmed. Refresh to review its status.",
            }}
          >
            <p>
              Confirm these row values and actions before changing company
              records.
            </p>
            <SaveSubmitButton className="account-danger" pendingLabel="Executing import…">
              Confirm & execute import
            </SaveSubmitButton>
          </SaveFeedbackForm>
        )}
      </AccountCard>
    </>
  );
}
