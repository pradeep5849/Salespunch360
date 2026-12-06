# TST-TRAVEL-CLOCK-F01 — stable daily-travel fixture clock

The PostgreSQL daily-travel integration suite freezes only `Date` at the fixture's recorded 21 November 2026 timeline and restores real timers after disconnecting its disposable database client. This keeps the stop action's business date and the late-GPS capture-age check deterministic as the calendar advances.

The application logic and fixed test records are unchanged. The fixture still exercises morning/evening distance aggregation, repeated recalculation, late GPS idempotency, and saved-expense retention.
