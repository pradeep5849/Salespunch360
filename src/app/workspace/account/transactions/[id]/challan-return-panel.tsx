"use client";
import { CalendarDatePicker } from "@/components/ui/calendar-date-picker";

import { useState } from "react";
import Link from "next/link";
import { postChallanReturnAction } from "@/app/actions/challan-return";

export type ChallanReturnWarehouse = {
  id: string;
  name: string;
  code: string | null;
  isDefault: boolean;
};

export type ChallanReturnLineOption = {
  sourceLineId: string;
  productId: string;
  warehouseId: string | null;
  itemName: string;
  unitName: string | null;
  unitSymbol: string | null;
  dispatchedQuantity: string;
  alreadyReturnedQuantity: string;
  alreadyInvoicedQuantity: string;
  maxReturnableQuantity: string;
};

export function ChallanReturnPanel({
  sourceDocumentId,
  documentNumber,
  warehouses,
  lines,
  defaultDate,
}: {
  sourceDocumentId: string;
  documentNumber: string;
  warehouses: ChallanReturnWarehouse[];
  lines: ChallanReturnLineOption[];
  defaultDate: string;
}) {
  const preferredWarehouse = lines[0]?.warehouseId ?? "";
  const initialWarehouse =
    warehouses.find((w) => w.id === preferredWarehouse)?.id ??
    warehouses[0]?.id ??
    "";

  const [open, setOpen] = useState(false);
  const [requestKey, setRequestKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : "",
  );
  const [warehouseId, setWarehouseId] = useState(initialWarehouse);
  const [returnDate, setReturnDate] = useState(defaultDate);
  const [reason, setReason] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    id: string;
    documentNumber: string;
    message: string;
  } | null>(null);

  const hasReturnable = lines.some(
    (line) => Number(line.maxReturnableQuantity) > 0,
  );

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const payloadLines = lines
      .map((line) => ({
        sourceLineId: line.sourceLineId,
        raw: (quantities[line.sourceLineId] ?? "").trim(),
        max: Number(line.maxReturnableQuantity),
        itemName: line.itemName,
      }))
      .filter((item) => item.raw !== "");

    if (payloadLines.length === 0) {
      setError("Enter a return quantity for at least one item.");
      return;
    }
    for (const item of payloadLines) {
      const parsed = Number(item.raw);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setError(`Enter a valid positive quantity for ${item.itemName}.`);
        return;
      }
      if (parsed > item.max) {
        setError(
          `Quantity for ${item.itemName} exceeds remaining unbilled quantity (${item.max}).`,
        );
        return;
      }
    }
    if (!warehouseId) {
      setError("Select an active return warehouse.");
      return;
    }

    setSubmitting(true);
    try {
      const key = requestKey || crypto.randomUUID();
      if (!requestKey) setRequestKey(key);
      const res = await postChallanReturnAction({
        creationRequestKey: key,
        sourceDocumentId,
        warehouseId,
        returnDate,
        reason: reason.trim() || undefined,
        lines: payloadLines.map((item) => ({
          sourceLineId: item.sourceLineId,
          quantity: item.raw,
        })),
      });
      if (res.kind === "error") {
        setError(res.message);
      } else {
        setResult({
          id: res.id,
          documentNumber: res.documentNumber,
          message: res.message,
        });
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Return could not be recorded.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="account-card" aria-label="Goods Return on Delivery Challan">
      <h2>Goods Return on Delivery Challan</h2>
      {result ? (
        <div>
          <p>{result.message}</p>
          <p>
            <Link
              href={`/api/account/print/DELIVERY_CHALLAN_RETURN/${result.id}`}
            >
              Print / Preview Return Receipt
            </Link>{" "}
            ·{" "}
            <Link
              href={`/api/account/print/DELIVERY_CHALLAN_RETURN/${result.id}?format=pdf`}
            >
              Download Return PDF
            </Link>
          </p>
        </div>
      ) : !open ? (
        <p>
          Record full or partial physical goods returned against {documentNumber}{" "}
          into the original or another active warehouse in the same branch.{" "}
          <button
            type="button"
            disabled={!hasReturnable || warehouses.length === 0}
            onClick={() => {
              setRequestKey(crypto.randomUUID());
              setError(null);
              setOpen(true);
            }}
          >
            {hasReturnable ? "Return Goods" : "Nothing Left to Return"}
          </button>
        </p>
      ) : (
        <form onSubmit={onSubmit}>
          {error && <p role="alert">{error}</p>}
          <label>
            Return Warehouse{" "}
            <select
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              required
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                  {w.code ? ` (${w.code})` : ""}
                </option>
              ))}
            </select>
          </label>{" "}
          <label>
            Return Date{" "}
            <CalendarDatePicker value={returnDate} onChange={(__dateVal) => setReturnDate(__dateVal)} required />
          </label>{" "}
          <label>
            Reason{" "}
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={1000}
              placeholder="Optional reason"
            />
          </label>
          <div className="table-wrap" role="region" aria-label="Return quantities" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Dispatched</th>
                  <th>Returned</th>
                  <th>Invoiced</th>
                  <th>Max Returnable</th>
                  <th>Return Qty</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => {
                  const maxNum = Number(line.maxReturnableQuantity);
                  return (
                    <tr key={line.sourceLineId}>
                      <td>{line.itemName}</td>
                      <td>{line.dispatchedQuantity}</td>
                      <td>{line.alreadyReturnedQuantity}</td>
                      <td>{line.alreadyInvoicedQuantity}</td>
                      <td>{line.maxReturnableQuantity}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max={line.maxReturnableQuantity}
                          step="0.0001"
                          disabled={maxNum <= 0 || submitting}
                          value={quantities[line.sourceLineId] ?? ""}
                          onChange={(e) =>
                            setQuantities((prev) => ({
                              ...prev,
                              [line.sourceLineId]: e.target.value,
                            }))
                          }
                          aria-label={`Return quantity for ${line.itemName}`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <button type="submit" disabled={submitting}>
            {submitting ? "Recording…" : "Record Return"}
          </button>{" "}
          <button
            type="button"
            disabled={submitting}
            onClick={() => setOpen(false)}
          >
            Cancel
          </button>
        </form>
      )}
    </section>
  );
}
