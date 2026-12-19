# ADR 010 — monitor Creality through HA

Status: accepted, 2026-12-19

See [proposal 003](../initial-changes/003-creality-monitoring.md). This extends
ADR 004 and ADRs 007–009 to a second integration without adding a backend.

## Decision

Group registry entries by device and platform. Require an enabled print-status
sensor for discovery. Bind ha_creality_ws entities by domain and translation
key, never by a friendly name, model whitelist, IP or entity ID prefix. Keep
the original registry and state for parameter inspection. Use the same status
mapping for current jobs and recorded changes. Preserve unknowns, zero and
unit information. An error is a printer fault, not proof of a failed print.

Share fleet filters, camera selection, job, alerts, charts, events and layout.
Scope AMS, cached projects, all command targets, Bambu diagnostics and
reminders to Bambu. Enforce ownership at the command boundary, not only by
hiding buttons. A mixed fleet must still allow Bambu operations.

For [ha_creality_ws 0.9.10](https://github.com/3dg1luk43/ha_creality_ws/tree/58c0081/custom_components/ha_creality_ws),
read the file and current error code from print_status attributes. History
records status transitions, not past error codes. Only printing has a running
ETA from print_left_time (normally seconds); processing can also mean
cancellation. Use sensor nozzle_temperature/bed_temperature and number
nozzle_target/bed_target for live and historical temperatures. Optional
printer_camera and current_print_preview use HA media or the existing
unavailable states. A separately registered camera remains selectable.

The Mega reports F027, the model code in Creality Print's machine list.
Expand it for display only. During a live warm-up the printer reported
printing with zero progress and zero seconds remaining. In that combination
show a pending estimate instead of the current time; keep the raw zero and
accept the first positive estimate even if progress is still zero.

## Validation

Test renamed entities, missing state and optional media, disabled entries,
seconds, zero, fault/offline transitions, mixed selection and target isolation.
Run the existing tests, type check, build and smoke the production module.
Verify the actual printer separately: the upstream list does not name Mega.
