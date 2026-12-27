"use client";
import { CalendarDatePicker } from "@/components/ui/calendar-date-picker";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { contributeOwnerAssetAction } from "@/app/actions/owner-identity";

type Option = { id: string; name: string; isActive?: boolean };

export function OwnerAssetContributionForm({
  owners,
  branches,
}: {
  owners: Option[];
  branches: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const requestKey = useRef<{ intent: string; key: string } | null>(null);
  const activeOwners = owners.filter((o) => o.isActive !== false);

  if (!activeOwners.length || !branches.length) return null;

  return (
    <details className="account-card" style={{ marginTop: 16 }}>
      <summary style={{ cursor: "pointer", fontWeight: 600 }}>
        Contribute Asset (Non-Cash)
      </summary>
      <p style={{ marginTop: 8, fontSize: 13, color: "#475467" }}>
        Records a direct owner asset contribution without creating an artificial
        cash or bank entry (DR Fixed Assets / CR Owner Capital).
      </p>
      <form
        style={{ display: "grid", gap: 10, marginTop: 12 }}
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const fd = new FormData(form);
          const payload = {
            branchId: String(fd.get("branchId") ?? ""),
            ownerFinancialAccountId: String(
              fd.get("ownerFinancialAccountId") ?? "",
            ),
            name: String(fd.get("name") ?? "").trim(),
            assetType: String(fd.get("assetType") ?? "EQUIPMENT"),
            category: String(fd.get("category") ?? "").trim() || undefined,
            agreedValue: String(fd.get("agreedValue") ?? "").trim(),
            contributionDate: String(fd.get("contributionDate") ?? ""),
            description:
              String(fd.get("description") ?? "").trim() || undefined,
          };
          const intent = JSON.stringify(payload);
          if (requestKey.current?.intent !== intent) {
            requestKey.current = { intent, key: crypto.randomUUID() };
          }
          setError("");
          setSuccess("");
          startTransition(async () => {
            const result = await contributeOwnerAssetAction({
              ...payload,
              idempotencyKey: requestKey.current!.key,
            });
            if (result.kind === "error") {
              setError(result.message);
              return;
            }
            requestKey.current = null;
            setSuccess(result.message);
            form.reset();
            router.refresh();
          });
        }}
      >
        <label>
          Owner / Partner
          <select name="ownerFinancialAccountId" required disabled={pending}>
            {activeOwners.map((owner) => (
              <option key={owner.id} value={owner.id}>
                {owner.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Branch
          <select name="branchId" required disabled={pending}>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Asset Name
          <input name="name" maxLength={240} required disabled={pending} />
        </label>
        <label>
          Asset Type
          <select name="assetType" defaultValue="EQUIPMENT" disabled={pending}>
            <option value="EQUIPMENT">Equipment</option>
            <option value="VEHICLE">Vehicle</option>
            <option value="FURNITURE">Furniture</option>
            <option value="COMPUTER">Computer</option>
            <option value="TOOL">Tool</option>
            <option value="OTHER">Other</option>
          </select>
        </label>
        <label>
          Category (optional)
          <input name="category" maxLength={120} disabled={pending} />
        </label>
        <label>
          Agreed Value
          <input
            name="agreedValue"
            type="number"
            min="0.01"
            step="0.01"
            required
            disabled={pending}
          />
        </label>
        <label>
          Contribution Date
          <CalendarDatePicker name="contributionDate" defaultValue={new Date().toISOString().slice(0, 10)} required disabled={pending} />
        </label>
        <label>
          Description (optional)
          <textarea
            name="description"
            rows={2}
            maxLength={2000}
            disabled={pending}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        {success && <p role="status">{success}</p>}
        <button type="submit" className="account-primary" disabled={pending}>
          {pending ? "Posting…" : "Post Asset Contribution"}
        </button>
      </form>
    </details>
  );
}
