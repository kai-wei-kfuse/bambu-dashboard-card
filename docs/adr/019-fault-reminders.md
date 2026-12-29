# ADR 019 — native, independent fault notifications

Accepted 2026-12-29. Extends ADR 002 and the monitoring scope of ADR 010.

## Decision
Keep the completion automation untouched. Key each new fault automation by
device ID in a different namespace. A separate detail card uses the same
notification client, ownership checks, explicit recipient, delivery styles,
test action and runtime verification. Only an administrator can save a rule.
The automation is its own source of truth; no browser state or remote access
to HA is needed for delivery.

Use a single HA template trigger for the combined fault predicate per printer.
For Bambu, a failed print or an asserted registered print-error/HMS sensor
counts. For Creality, use its own error state. Extra reports while the
predicate is true do not retrigger. A clear re-arms it without a cooldown.
Do not replay a fault on initial load or reconnection. Suppress offline
transitions and use event attributes, not executable device data, for details.

## Validation
Check the legacy completion contract, round trips across locales, sensor
ownership, availability, overlapping fault signals, recovery, recipient
and style isolation, separate switches, narrow layouts and HA runtime state.
Keep real phone delivery distinct from loading an automation.
