"use client";

import Link from "next/link";

export default function NotificationsError({ reset }: { reset: () => void }) {
  return (
    <section className="account-card">
      <h1>Notifications unavailable</h1>
      <p role="alert">Notifications could not be loaded.</p>
      <button type="button" onClick={reset}>
        Retry
      </button>{" "}
      <Link href="/workspace/account">Back to Account</Link>
    </section>
  );
}
