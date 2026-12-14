"use client";

import { InventoryReadError } from "@/components/account/inventory-read-error";

export default function InventoryPageError({ reset }: { reset: () => void }) {
  return (
    <InventoryReadError
      title="Categories could not be loaded"
      retryLabel="Retry categories"
      reset={reset}
    />
  );
}
