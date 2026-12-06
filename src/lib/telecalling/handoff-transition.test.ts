import { describe, expect, it } from "vitest";
import { applySalesHandoffTransition } from "./handoff-transition";

describe("Sales handoff state transitions", () => {
  it("allows acknowledgement and completion from PENDING", async () => {
    const update = async () => 1;
    await expect(applySalesHandoffTransition("PENDING", "ACKNOWLEDGED", update, async () => "ACKNOWLEDGED")).resolves.toBeUndefined();
    await expect(applySalesHandoffTransition("PENDING", "ACTION_TAKEN", update, async () => "ACTION_TAKEN")).resolves.toBeUndefined();
  });

  it("allows completion after acknowledgement", async () => {
    await expect(applySalesHandoffTransition("ACKNOWLEDGED", "ACTION_TAKEN", async () => 1, async () => "ACTION_TAKEN")).resolves.toBeUndefined();
  });

  it("retries completion if acknowledgement wins the first race", async () => {
    let writes = 0;
    await expect(applySalesHandoffTransition("PENDING", "ACTION_TAKEN", async () => ++writes === 1 ? 0 : 1, async () => "ACKNOWLEDGED")).resolves.toBeUndefined();
    expect(writes).toBe(2);
  });

  it("does not issue a duplicate write or reopen a completed handoff", async () => {
    let writes = 0;
    const update = async () => { writes++; return 0; };
    await applySalesHandoffTransition("ACKNOWLEDGED", "ACKNOWLEDGED", update, async () => "ACKNOWLEDGED");
    await applySalesHandoffTransition("ACTION_TAKEN", "ACTION_TAKEN", update, async () => "ACTION_TAKEN");
    await applySalesHandoffTransition("ACTION_TAKEN", "ACKNOWLEDGED", update, async () => "ACTION_TAKEN");
    expect(writes).toBe(0);
  });

  it("treats a racing stale acknowledgement as a no-op after completion wins", async () => {
    await expect(applySalesHandoffTransition("PENDING", "ACKNOWLEDGED", async () => 0, async () => "ACTION_TAKEN")).resolves.toBeUndefined();
  });

  it("keeps unresolved status conflicts visible instead of writing an invalid transition", async () => {
    await expect(applySalesHandoffTransition("PENDING", "ACTION_TAKEN", async () => 0, async () => "PENDING")).rejects.toThrow("HANDOFF_STATE_CHANGED");
  });
});
