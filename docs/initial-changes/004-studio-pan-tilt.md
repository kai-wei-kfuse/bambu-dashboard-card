# Change proposal 004 — control a studio camera through HA

## Problem

The initial command boundary covers Bambu printers only. A studio camera
needs its own target and four independent, single-step pan/tilt controls.

## Why It Matters

A video stream does not establish movement support or physical ownership.
The viewing integration and the motor integration can be separate.

## Options

1. Send vendor commands from the browser. Reject: exposes credentials and
   couples video playback to a vendor session.
2. Bind each camera to explicit one-step HA buttons and use HA permissions.

## Decision

Use option 2. The dashboard owner identifies the four direction buttons.
Keep camera controls separate from printer commands and user display labels.

## Impact

This adds one optional camera action surface. No controls are enabled by
default. Video-only cameras remain supported.

## Follow-up Tasks

- [x] Record ADR 014, update the initial contract and stage plan.
- [x] Verify physical motion with a compatible, authorized provider.
