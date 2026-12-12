"use client";
import { useActionState, useState } from "react";
import { uploadAccountImport } from "@/app/actions/account-finalization";
import { ACCOUNT_IMPORT_FILE_TOO_LARGE, ACCOUNT_IMPORT_MAX_BYTES } from "@/lib/account/import-file-policy";
import { SaveSubmitButton } from "./save-feedback";

export function ImportUploadForm({
  initialType,
  types,
}: {
  initialType: string;
  types: string[];
}) {
  const [type, setType] = useState(initialType);
  const [error, formAction] = useActionState(uploadAccountImport, "");
  const [fileSize, setFileSize] = useState(0);
  const [showServerError, setShowServerError] = useState(true);
  const tooLarge = fileSize > ACCOUNT_IMPORT_MAX_BYTES;
  const message = tooLarge ? ACCOUNT_IMPORT_FILE_TOO_LARGE : showServerError ? error : "";
  return (
    <form action={formAction} className="account-form" onSubmit={() => setShowServerError(true)}
      onReset={(event) => event.preventDefault()}>
      <label>
        Import type
        <select
          name="type"
          required
          value={type}
          onChange={(event) => setType(event.target.value)}
        >
          {types.map((value) => (
            <option key={value} value={value}>
              {value.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </label>
      <p>
        <a href={`/api/account/utilities/templates/${type}?format=xlsx`}>
          Download {type.replaceAll("_", " ").toLowerCase()} Excel sample
        </a>
      </p>
      <label>
        CSV, XLSX or XLS file (up to 10 MiB)
        <input
          name="file"
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={(event) => {
            setFileSize(event.target.files?.[0]?.size ?? 0);
            setShowServerError(false);
          }}
          aria-describedby={message ? "account-import-file-error" : undefined}
          aria-invalid={Boolean(message)}
          required
        />
      </label>
      {message && <p id="account-import-file-error" role="alert">{message}</p>}
      <label className="account-check-label">
        <input name="updateExisting" type="checkbox" /> Explicitly update
        matching records
      </label>
      <p>
        First validate the file, review each row and matched record, then
        confirm the import.
      </p>
      <SaveSubmitButton className="account-primary" pendingLabel="Validating…" disabled={tooLarge}>
        Validate & preview
      </SaveSubmitButton>
    </form>
  );
}
