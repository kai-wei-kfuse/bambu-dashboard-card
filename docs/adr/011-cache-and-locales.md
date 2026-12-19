# ADR 011 — cached project availability and dashboard languages

Status: accepted, 2026-12-19

## Decision

For [#7](https://github.com/kai-wei-kfuse/bambu-dashboard-card/issues/7),
a nonnegative integer byte count is valid list metadata. Zero describes an
empty file, not a usable project. Show it in place, label it and prevent
preview, download and reprint. Validate file size before reading or transferring
content, and reject an empty response if the cache changed. Keep malformed
metadata, unsafe paths and transport failures visible as errors.

For [#8](https://github.com/kai-wei-kfuse/bambu-dashboard-card/issues/8),
adapt the contributed German dictionary and register supported languages in
one place. Derive configuration choices, regional matching and reminder text
from the same catalogs. Preserve existing reminder titles and templates:
the card checks them when recognizing its own saved HA automations. No
runtime translation service or external transmission of device data. The
user requested broad locale coverage in v0.2.0 and accepted machine
translation. Store reviewed and first-pass catalogs together as static
JSON. Register locale names and direction in the same typed registry.

## Validation

Exercise mixed and empty-only caches, real download/transfer boundaries,
locale selection, catalog completeness and notification round trips.
Release v0.2.0 with the same single-module HACS contract.
