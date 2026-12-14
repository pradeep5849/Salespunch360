"use client";

import { useState } from "react";
import { isShareCancellation, preparePrintPdf } from "./share-print-file";

export function ReportShareActions({
  report,
  title,
  query,
}: {
  report: string;
  title: string;
  query: string;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const pdfUrl = `/api/account/reports/${report}/pdf${query ? `?${query}` : ""}`;

  async function share(channel: "whatsapp" | "system") {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const file = await preparePrintPdf(pdfUrl, `${report}-report`);
      if (
        channel === "system" &&
        typeof navigator.share === "function" &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({ title, files: [file] });
        setStatus("Share sheet opened. Confirm sending in your selected app.");
        return;
      }
      if (channel === "whatsapp") {
        const text = `${title} report PDF ready: ${window.location.origin}${pdfUrl}`;
        const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(url, "_blank", "noopener,noreferrer");
        setStatus(
          "Report handed to WhatsApp. Confirm sending inside WhatsApp; delivery is not confirmed here.",
        );
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setStatus("Prepared PDF download for manual sharing.");
    } catch (error) {
      if (isShareCancellation(error)) {
        setStatus("Sharing cancelled.");
      } else {
        setStatus(
          error instanceof Error
            ? error.message
            : "Could not prepare report for sharing.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="account-report-share-actions">
      {" · "}
      <button type="button" disabled={busy} onClick={() => void share("whatsapp")}>
        {busy ? "Preparing…" : "Share on WhatsApp"}
      </button>
      {" · "}
      <button type="button" disabled={busy} onClick={() => void share("system")}>
        Share PDF
      </button>
      {status && (
        <span role="status" style={{ marginLeft: "0.5rem" }}>
          {status}
        </span>
      )}
    </span>
  );
}
