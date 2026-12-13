"use client";

import { InventoryReadError } from "@/components/account/inventory-read-error";

export default function InventoryPageError({ reset }: { reset: () => void }) {
  return (
    <InventoryReadError
      title="Units could not be loaded"
      retryLabel="Retry units"
      reset={reset}
    />
  );
}
