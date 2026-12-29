# Change proposal 006 — separate printer fault reminders

## Problem
The fault indicator only helps when the dashboard is open. The owner wants
the same delivery options as completion reminders, with independent settings.

## Why It Matters
Existing completion rules must keep their identity, recipient and behaviour.
The installed Creality printer also needs fault alerts without enabling controls.

## Options
Browser alerts miss closed-page events. Sharing one automation couples the
switches and would require migrating existing rules. A second native rule can
reuse the editor and delivery code while keeping each setting independent.

## Decision
Adopt the separate-rule approach in Stage 2 per [ADR 019](../adr/019-fault-reminders.md).
Extend ADR 010 only for monitoring alerts; printer actions remain Bambu-only.

## Impact
One new detail card per printer, one optional backend automation per device.
No new credentials or printer commands.

## Follow-up Tasks
- [x] Extend the Stage 2 scope and record the detection and delivery contract.
- [ ] Verify phone audio during an actual fault without deliberately causing one.
