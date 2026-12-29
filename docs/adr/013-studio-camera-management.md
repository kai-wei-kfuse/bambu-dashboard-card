# ADR 013 — manage multiple overview cameras

Status: accepted, 2026-12-21

## Context

ADR 012 supplies a shared single-camera default. Users need to add more
views, preview them and label or remove tiles from the overview without
editing YAML or replacing a printer camera.

## Decision

- Keep the existing dashboard configuration as the default for users who
  have not saved a personal list. The first explicit edit saves the entire
  list, including any retained default. An empty saved list means no tiles.
- Use HA frontend user data scoped to the authenticated user and HA panel
  (`bambu_dashboard.studio_cameras.v1.<panelUrl>`). Cards on the same
  dashboard share this list. Save only entity IDs and optional display
  names. Never rewrite the whole Lovelace dashboard from a runtime card.
- Offer enabled external HA cameras only. Reuse ADR 007's discovery,
  authenticated player and availability reporting. Preview a chosen source
  before adding, exclude duplicates, and expose HA setup when none remain.
  Edits and removals affect only the overview. Each tile has its own zoom
  target and the same player at both sizes.
- Show errors and preserve failed edits. Drop stale responses on connection
  or panel changes. As with other user preferences, reload other open tabs
  to see changes; there is no live cross-tab subscription.

## Validation

Cover add, preview, rename, cancellation, removal down to zero, reload,
default compatibility, unavailable sources, failure and session changes.
Check multi-camera zoom and controls on desktop and narrow screens.
