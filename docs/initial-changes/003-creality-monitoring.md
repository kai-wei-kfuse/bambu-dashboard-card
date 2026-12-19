# Change proposal 003 — monitor Creality alongside Bambu

## Problem

Stage 2 still assumes ha-bambulab is the only source of printers. A Creality
Ender-3 V3 Mega registered in HA cannot appear in the same workspace.

## Why It Matters

Accepting an extra platform in the registry filter alone could offer a Bambu
3MF or an automation to the wrong machine. A second dashboard would duplicate
camera preferences, selection, history and layout.

## Options

1. Widen the filter and guess entity names. Reject: states, units, entity
   domains and command contracts differ.
2. Adapt HA registry bindings per platform and share the read-only views.
3. Connect the browser to a printer socket. Reject: bypasses HA sessions.

## Decision

Use option 2 in Stage 2. Keep the installed card name, YAML and preferences.
Read ha_creality_ws telemetry; retain ha-bambulab as the only printer command
provider. Phone navigation and Creality controls are outside this change.

## Impact

Support mixed discovery and individually selected devices, job status, ETA,
temperatures, layers, previews, cameras, alerts and recorded history. Validate
these against upstream 0.9.10 and synthetic mixed fleets. Mega firmware and
the actual HA installation still need a live read-only check.

## Follow-up Tasks

- [x] Update the initial structure, Stage 2, ADR and development order.
- [x] Record validation and installation steps in current status and guides.
- [ ] Verify live telemetry on the user's Mega.
