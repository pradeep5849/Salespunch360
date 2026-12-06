export type SalesHandoffStatus = "PENDING" | "ACKNOWLEDGED" | "ACTION_TAKEN";
export type SalesHandoffTransition = "ACKNOWLEDGED" | "ACTION_TAKEN";

/**
 * Applies an allowed handoff transition through a conditional database update.
 * Duplicate requests and stale requests against completed work are harmless;
 * callers cannot move a terminal action back to an open state.
 */
export async function applySalesHandoffTransition(
  current: SalesHandoffStatus,
  requested: SalesHandoffTransition,
  update: () => Promise<number>,
  readCurrent: () => Promise<SalesHandoffStatus | null>,
) {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (current === requested || current === "ACTION_TAKEN") return;
    if (await update() === 1) return;
    const latest = await readCurrent();
    if (!latest) throw new Error("NOT_FOUND");
    current = latest;
  }
  if (current === requested || current === "ACTION_TAKEN") return;
  throw new Error("HANDOFF_STATE_CHANGED");
}
