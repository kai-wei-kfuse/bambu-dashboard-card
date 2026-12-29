# ADR 012 — independent studio camera on the fleet overview

Status: accepted, 2026-12-21

## Context

A camera covering the room belongs beside all printers. Assigning it to one
printer would replace that printer's view and couple it to a user's source
preference. An extra Lovelace card cannot join the workspace's internal grid.

## Decision

Allow one optional `studio_camera` HA camera entity ID on the dashboard card.
Render it after the printers on the unfiltered overview only. Use HA's label,
availability and native authenticated picture card. Never add a synthetic
printer or write per-printer preferences. Keep missing and unavailable states
visible. Opening the larger view must not create a second video stream.
Existing configurations without this field keep their current rendering.

## Validation

Test invalid inputs, availability changes, printer counts, filter and detail
navigation, keyboard dismissal and playback continuity on desktop and mobile.
Check live HA media separately from the synthetic UI tests.
