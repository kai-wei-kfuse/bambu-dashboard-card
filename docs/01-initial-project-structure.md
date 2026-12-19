# Initial project structure

## Architecture

Version: 1.2. See [proposal 003](initial-changes/003-creality-monitoring.md) and [ADR 010](adr/010-creality-monitoring.md) for Creality monitoring. Notification scope remains defined by [ADR 002](adr/002-native-completion-notifications.md).

The product is a complete Home Assistant dashboard and a reusable native custom card. The frontend uses TypeScript, Lit, CSS Grid, and Vite. HA supplies printer state through ha-bambulab and ha_creality_ws. Commands go through HA for Bambu printers only.

The card receives HA state and shares a registry index per HA connection. A printer is identified by its registered platform and print-status sensor, not a hard-coded model list or entity name. Child devices link AMS and external spools to their Bambu printer. Device IDs are keys; domain and translation/unique keys distinguish entities with identical names.

Completion reminders use persistent native HA automations configured by the card through HA's authenticated admin API. Those automations, rather than the browser, detect completion and send notifications. Their configuration is the sole persistent source of reminder settings.

## Modules

- `src/ha`: HA types, registry subscriptions, services, authenticated files.
- `src/domain`: pure printer models, capabilities, project metadata and compatibility checks.
- `src/ui`: visual primitives, media wrappers, translations, theme-aware styles.
- `src/card.ts`: complete multi-printer workspace and dialogs.
- `src/editor.ts`: native visual configuration.
- `dashboards`: complete dashboard configuration, not just component examples.
- `test`: sanitized synthetic fixtures and behavior tests.

## Invariants

1. Every action captures and validates its target device. Switching views never retargets an in-flight action.
2. Zero, unknown, unavailable, disabled, and unsupported are distinct.
3. Unmapped entities remain discoverable in the complete parameter view.
4. Cached projects are never described as completed print history.
5. Start-print checks sliced plates, printer model, nozzle, and explicit AMS mapping before using the existing file and print APIs.
6. A successful API call means submitted, not physically completed. The HA state confirms the hardware result.
7. Credentials and authentication attributes are not displayed or committed. HA supplies authenticated requests.
8. A missing or failed API is reported explicitly, never converted to an empty successful result.
9. Completion reminders run without the frontend and only target an explicitly selected notification destination.

## Non-goals for the first release

Cloud history persistence, arbitrary G-code execution, slicing models, and printer firmware management.

## Revision History

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 2026-10-22 | Initial dashboard architecture. |
| 1.1 | 2026-10-22 | Add native backend completion reminders; see change proposal 002 and ADR 002. |
| 1.2 | 2026-12-19 | Extend discovery to read-only Creality devices per proposal 003 and ADR 010. |
