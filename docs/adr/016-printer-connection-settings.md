# ADR 016 — per-printer connection settings

Status: accepted, 2026-12-23

## Context

Switching a Bambu printer to LAN-only mode on the printer does not migrate
its existing HA cloud connection. The dashboard may be the first place
where the user notices it is offline. Multiple printers can share a model
and the HA integration may label its entries differently from the tiles.

## Decision

Extend ADR 008 and ADR 009 with a separate admin link beside the overview
diagnostics and in Device & connection. The link uses the HA config entry
of the printer's registered print-status sensor, even when the sensor is
offline. Omit the link without an unambiguous Bambu target. Do not infer
the entry from names, serials, child devices or registry order.

HA's integration page highlights the row identified by the config_entry
query parameter. The user opens the gear there. The integration owns LAN
and cloud credentials, validation and reload; the dashboard never opens
a flow in the background or changes the mode by itself.

## Validation

Verify two same-model printers, offline navigation, view changes, admin
visibility, missing or conflicting entries, and a mixed fleet. Check narrow
layouts and compare the generated targets with the live registry.
