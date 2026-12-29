# ADR 015 — overview camera startup and preloading

Status: accepted, 2026-12-23

## Context

A camera entity may exist without attached hardware. A native card can
also mount before it has any video. Waiting on useless connections and
showing a bare native surface make those cases look identical.

## Decision

- Extend the v1 printer source preference with an explicit hidden choice.
  Existing null and external selections keep their meanings. Reclaim
  overview space for the project preview and retain an accessible picker.
  Do not infer hardware absence from a timeout or a printer model.
- Keep native authenticated playback. Share an in-flight helper load,
  drop obsolete work on source/session changes and display connection
  progress until the native player reports media. Do not persist images.
- In the studio editor, expose the HA camera preload preference to admins
  for streaming sources. It is shared across users and saved immediately,
  independently of the personal title. Only update the preload field.
  Do not implicitly opt in a new camera or leave a failed change checked.

## Validation

Test slow helper resolution, stream status, stale sessions, hidden camera
restore, shared preference reads and writes, failures and narrow layouts.
Compare real first-frame latency and idle load before enabling preloading.
