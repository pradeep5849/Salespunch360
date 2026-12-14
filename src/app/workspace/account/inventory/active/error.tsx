"use client";

import { InventoryReadError } from "@/components/account/inventory-read-error";

export default function InventoryPageError({ reset }: { reset: () => void }) {
  return (
    <InventoryReadError
      title="Item activation could not be loaded"
      retryLabel="Retry items"
      reset={reset}
    />
  );
}
