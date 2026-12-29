# ADR 014 — explicit camera pan/tilt buttons

Status: accepted, 2026-12-21

The card configuration maps a camera entity to four distinct HA button
entities. The dashboard owner verifies the physical pairing, including when
the video and motor are separate integrations. A personal tile title cannot
redirect a command. Never infer direction from a name or reuse calibration.

Require all four button states, reject printer-platform targets, and disable
the pad when a target is unavailable. An HA button that has never fired
normally has state unknown. A single click submits one button.press request,
with no hold-to-repeat, retry or client-side motor stop timer. Only use
providers that implement a bounded step at the device or backend. Block
overlap per camera and surface submission errors. Success means HA accepted
the command, not that a physical position was measured.

Validate wrong domains, duplicates, isolation across cameras, missing and
offline entities, busy clicks, error handling and interaction with zoom.
