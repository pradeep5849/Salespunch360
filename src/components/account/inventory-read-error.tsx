"use client";

import Link from "next/link";

export function InventoryReadError({
  title,
  retryLabel,
  reset,
}: {
  title: string;
  retryLabel: string;
  reset: () => void;
}) {
  return (
    <section role="alert" className="account-card">
      <h1>{title}</h1>
      <p>Check your connection and access, then try again.</p>
      <button type="button" onClick={reset}>{retryLabel}</button>{" "}
      <Link href="/workspace/account/inventory">Back to items</Link>
    </section>
  );
}
