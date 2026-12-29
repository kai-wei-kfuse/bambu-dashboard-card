# Installation

## Requirements

- Home Assistant with authenticated frontend file requests and the device/entity registries. The initial implementation is tested on HA 2026.10.2; older versions have not been verified rather than being blocked by an arbitrary version gate.
- [ha-bambulab](https://github.com/greghesp/ha-bambulab) for Bambu printers, or [ha_creality_ws](https://github.com/3dg1luk43/ha_creality_ws) for Creality monitoring. A mixed fleet uses both.
- Permission to read the device/entity registries and invoke the required HA services.

The first implementation targets the entity and file API contracts inspected in ha-bambulab v2.2.26. A1 and AMS Lite are the initial hardware targets. Other models require verification; do not assume identical controls or slicing compatibility.

## HACS installation

**Recommended — search in HACS**

1. Open HACS and search for **Bambu Dashboard Card** (or open the [HACS repository link](https://my.home-assistant.io/redirect/hacs_repository/?owner=kai-wei-kfuse&repository=bambu-dashboard-card&category=plugin)).
2. Download the component and select release **v0.2.0**. The default branch remains available for development builds.
3. Check that the resource `/hacsfiles/bambu-dashboard-card/bambu-dashboard-card.js` is registered as a JavaScript module.
4. Refresh the HA frontend and add **Bambu Dashboard** through the card picker.

**Fallback — HACS custom repository**

If the project is not yet visible in your local HACS catalog, refresh the catalog or open **HACS → Custom repositories**, add `https://github.com/kai-wei-kfuse/bambu-dashboard-card` with type **Dashboard**, then download **v0.2.0** and follow steps 3–4 above. Default-store inclusion was merged in [hacs/default#12488](https://github.com/hacs/default/pull/12488), though clean HACS installation remains a separate verification task; see [distribution status](distribution.md).

Release v0.2.0 is a public milestone for early use, not a claim that all hardware controls or models have been physically validated. Its assets include `bambu-dashboard-card.js`, `bambu-dashboard.yaml` and `SHA256SUMS.txt`. Manual users can copy the release JavaScript into HA's `www/bambu-dashboard/` directory and use the dashboard YAML below.

## Creality monitoring

1. Install **Creality WebSocket Integration** in HACS. Restart HA if HACS
   prompts you to. The tested integration version (0.9.10) requires HA 2026.7.0+.
2. In **Settings → Devices & services → Add integration**, choose that
   integration and enter the printer's LAN IP or hostname. HA must reach
   the printer on TCP 9999. The setup probe checks connectivity only.
   Confirm **Print status** is enabled and reports a real state, then compare
   temperatures and progress with the printer during a normal job. We verified
   telemetry on an Ender-3 V3 Mega (F027) with HA 2026.10.2. During warm-up,
   the card shows **Estimating…** while progress and remaining time are both zero.
3. Install or update Bambu Dashboard Card in HACS. If you previously used
   a local development build, switch the existing resource back to the HACS
   URL above. Register only one copy and refresh the frontend.
4. Keep your existing dashboard YAML. Auto discovery includes both brands.
   In selected mode, also check the new printer in the editor. If the printer
   is missing, check its enabled print-status sensor and refresh the registry.
   Use **External camera** to select an HA camera such as a separately
   integrated Xiaomi camera. A printer camera is optional.

Creality details are read-only: job, progress, layers, remaining time, ETA
while printing, live readings, reported faults, HA history and optional media.
Processing may mean a cancellation, so it has no running ETA. The current
error code is not a historical error log. Temperature charts use the recorded
sensor and number entities. AMS, cached projects, printer controls, Bambu
device diagnostics and completion automations below apply only to Bambu.
The development build also supports a [fault reminder](#fault-reminders)
for Creality. It observes the HA status sensor without sending printer commands.

## Languages

The card bundles 60 locales in one JavaScript file. With `language: auto`
(the default), it follows your HA profile. The visual editor lists the
languages by their native names. To override in YAML use a catalog code,
such as `language: de`, `language: fr` or `language: zh-Hant`.

Regional tags use the base language where appropriate, e.g. de-AT → de,
pt-BR → pt and es-419 → es. Traditional Chinese and Latin-script Serbian
have separate catalogs; zh and zh-Hans use Simplified Chinese. Swiss German
uses German, and Norwegian Nynorsk uses Bokmål. Other unrecognized languages
use English. Arabic, Hebrew, Persian and Urdu use a right-to-left layout.

Most new catalogs are machine-assisted. The card sends no data to translation
services. HA-provided entity names, printer values and technical errors may
remain in their original language. Saved reminders keep their language until
you save them again. See [translation guidelines](translations.md).

## Complete dashboard

Create a new blank dashboard in Home Assistant, open its raw configuration editor, and paste [the complete dashboard configuration](../dashboards/bambu-dashboard.yaml). This creates a full-width multi-printer workspace with built-in navigation, not a collection of cards to assemble manually.

Automatic discovery includes supported printers with an enabled print-status sensor. The visual editor can select a subset, change the title/language, and reorder selected devices. Adding a printer through either integration updates the directory without editing entity IDs. Single-printer setups open directly to that printer's detail view by default; set `default_device` (or **Opening view** in the visual editor) to choose a specific starting printer or force **All printers** (`overview`).

The main printer label uses ha-bambulab's **Printer name** sensor. Its HA device name appears as secondary identity; if that sensor is absent, disabled or unavailable, the HA name remains the main label. Parameter search accepts both names. The dashboard does not rename HA devices or alter command targets.

During printing/preparation, the overview and detail show **Estimated finish** below remaining time, calculated from the current clock plus the remaining duration. Dates/times use HA's configured timezone. A paused print needs resuming before a running estimate is shown. This is a changing estimate, not a completed-print timestamp.

The overview filters printers by **All printers**, **Active jobs**, **Faults**, **Idle** or **Offline**, with counts that update from HA. Active jobs include preparation, printing and pauses; idle includes completed jobs with no reported fault. Reported print failures/HMS/print errors count as faults, while offline printers show their last reports as offline. Unknown states are not called healthy. Filters preserve printer order and apply only to the overview. Select a tile's diagnostic strip to open and focus its alert block; hidden or collapsed alert blocks are temporarily revealed without saving layout preferences.

## Studio camera

Available in the development build after v0.2.0.

Open **All printers → Overview → Add camera**. Choose an external HA camera
to preview it, enter an optional title and select **Save camera**. Repeat
for additional cameras. Cameras already on the overview and printer
integrations' own cameras are excluded. If there are no more choices,
use the link to HA integrations to connect another camera first.

Use the pencil on a camera to rename it or **Remove from overview** and
confirm. A blank title follows the HA friendly name. This does not change
the underlying device or the printer-specific selections. Tap a picture
or **Expand** to enlarge it; tap again, click outside or press Escape to
return. The same player stays mounted at both sizes. Studio cameras do not
count as printers and are hidden in status filters and printer details.

The camera list and titles are saved in HA for your account and dashboard. Refresh other
open tabs to see changes. Cards on the same dashboard share your list.
Without a personal list, the optional `studio_camera` YAML setting supplies
a shared default. It must be an HA entity ID, never a stream URL.

```yaml
type: custom:bambu-dashboard-card
discovery: auto
studio_camera: camera.workshop
```

Your first save copies the resulting list to your account. Removing the
last tile saves an empty list, so the default does not reappear on refresh.
Add it again with **Add camera**. Each viewer needs HA access to the camera.

For a streaming camera, HA administrators can use the pencil and switch
**Preload video stream** on or off. This changes HA's shared preference
immediately, even if you cancel the title edit. It can reduce startup time
but keeps the stream running when nobody is watching. Check idle CPU and
network use before leaving it on. It does not start a recording. Removing
the tile does not change this setting. The card only reads the preference
when editing and does not enable it automatically.

### Optional pan and tilt

Viewing a camera does not automatically provide motor control. If your HA
integration supplies single-step movement buttons, map them explicitly in
the card's YAML. Each button must belong to the intended camera and stop
on its own. Do not use continuous movement, calibration or reset actions.

```yaml
studio_ptz:
  camera.workshop:
    up: button.workshop_tilt_up
    down: button.workshop_tilt_down
    left: button.workshop_pan_left
    right: button.workshop_pan_right
```

Use the entity IDs from your HA installation. Each click calls one HA
`button.press`; the dashboard does not repeat or retry. The controls are
available both inline and enlarged. No mapping means no pad. If a mapped
button is unavailable or missing the pad is disabled. A successful HA
request does not verify the motor's physical position.

## External HA cameras

If a printer exposes an empty camera entity, choose **External camera →
Camera source → Hide camera view** and save. This removes its player from
both the overview and details. The project preview fills the freed space.
Use **Camera source** to restore the built-in camera or choose another
source later. This does not disable the entity in HA.

Each overview camera has an **External camera** entry; the detail camera header provides the same picker. First connect the external camera through a Home Assistant integration and verify that HA exposes a `camera.*` entity. Open the picker for the desired printer, choose the external entity and select **Save camera**. The overview and detail then use that same entity and label the source as external. Select **Built-in camera** and save to restore the printer's original source.

The list uses camera states accessible to the current HA session, with entity-registry names/status. Both printer integrations' own cameras are excluded from the external list. Newly added entities appear as HA updates arrive. With no external entities, the picker explains how to connect one and links to HA integrations; it does not invent an external source or scan the network.

Selections are saved per printer and authenticated HA user with native frontend user data, restored on opening or refreshing another client. Selection needs no administrator role; installing/configuring an HA camera integration may require an HA administrator. Already-open tabs are not subscribed to live preference changes. Cancel never saves, failed saves keep the draft, and storage errors remain visible. An unavailable, unknown, disabled or removed selected source is shown explicitly, without silently switching back to the built-in camera.

Authentication and image/video transport remain HA-native. The existing picture-entity renderer uses HA's reported live-stream capability or automatic image mode. No camera URL, username, password or additional streaming backend is configured in this card. Check the entity in HA first: actual playback depends on the integration, camera and client codecs.

## Switch a Bambu printer between LAN and cloud

In the development build, HA administrators can select **Connection settings**
beside a printer's alert strip or under **Device & connection → Connection mode**.
The link opens the Bambu Lab integration and highlights that printer's entry.
It also works when the printer is offline, provided its status sensor is
registered to one unambiguous entry.

After changing the mode on the printer, select the **gear** on the highlighted
row. For LAN-only use, select **LAN mode**, check the IP address and access
code against the printer's network screen, and submit. For cloud use, first
switch the printer back to cloud operation, then select the cloud account
in the same settings. You may need to sign in again. Reuse the existing
entry; do not add another printer. Check **Online** and **Connection mode**
after the integration reloads. The card does not handle printer credentials.

## Diagnostics and recorded history

Each printer's detail overview includes four additional draggable blocks:

- **Alert center:** print failure status, HMS and print-error states, reported error codes/details and official Bambu troubleshooting links when provided. The summary is scoped to those reports, not a full hardware inspection. Offline, unknown, missing and disabled diagnostics remain explicit; they cannot produce an all-clear badge. Incompatible diagnostic details remain visible as an error rather than hiding an asserted fault.
- **Temperature trend:** select the past 1, 6 or 24 hours of actual and target nozzle/bed temperatures. Targets use dashed lines. Historical °C, °F and K samples normalize to °C per record; unknown/unavailable values or missing units leave gaps. Legend values describe the last recorded sample, while live readings remain in **Live parameters**. Click a legend to hide/show that curve; hiding all curves shows an explicit prompt so they can be restored.
- **Device & connection:** online state, Wi-Fi, local/cloud connection mode, SD card, nozzle diameter/material, firmware availability and integration-estimated usage. Usage may need calibration and does not represent component lifetime. Unsupported or disabled fields are labeled explicitly.
- **Recent events:** the past 24 hours of print-status, HMS and print-error changes, newest first. Repeated states are deduplicated and the query's initial carried state is excluded. All events remain accessible by scrolling; this is a state-change timeline, not a complete print archive.

The current job also shows its reported stage, with common stages translated and unfamiliar values preserved. Live parameters include hotend fan speed when reported.

Point at or touch the temperature chart to inspect the recorded state at that time, with each value's actual sample timestamp. Readings use the last state at or before the selected time; they do not interpolate over unknown values. The readout floats inside the plot and cannot move the legend or surrounding cards. Focus the chart and use Left/Right to move one minute, Page Up/Down one hour, or Home/End for the range edges. Range and legend selections are local to the mounted view. Wide charts gain horizontal plot space while retaining text size and height.

History uses the current authenticated HA session and explicitly filters to the selected printer's entities. HA History/Recorder must be enabled and record these entities. The card does not enable entities, change Recorder exclusions, create automations or collect its own history. Successful queries with no data show an empty-state explanation; transport, permission and schema failures show a separate error with **Retry**. A failed refresh retains the last successful result with its timestamp and an explicit stale-data label.

While detail view is mounted, the workspace minute clock refreshes both history blocks; **Refresh history** requests an immediate update. The displayed **As of** time and event timestamps use HA's configured timezone. There is no extra background history poller after leaving the detail view. Existing saved layouts keep their order, and these newly available blocks append through the same layout resolver.

## Reorder detail cards

Open a printer's overview and choose **Edit layout**. Drag a card by its added title bar: the complete original card follows the pointer while its grid placeholder and neighboring cards reflow immediately. Release to accept the preview; Escape, pointer cancellation, blur, resize or release outside the grid restores the order from before that gesture. Mouse, pen and touch use the same pointer interaction; dragging near the viewport edge scrolls toward offscreen cards. The **Move earlier/later** arrow buttons also work by touch or keyboard. Card contents are inactive during editing to prevent accidental device commands.

Full-card dragging uses the standard HTML Popover API to display the original live card above HA's containers, without cloning or reparenting cameras/forms. Web Animations smooth the surrounding cards' movement and respect reduced-motion settings. This requires a modern browser supporting those APIs; the interaction has been verified in Edge. Physical touchscreen testing remains separate from automated touch-pointer coverage.

Gaps and empty grid edges retain the current order. Once the pointer enters a target card, its hover region remains anchored while masonry reflows. A margin equal to half the actual grid spacing prevents fine edge/center jitter from repeatedly reversing the move. Move clearly across the insertion boundary or into another card to change the destination. Actual scrolling adjusts the hover coordinates; there is no timing debounce or delay in the floating card's movement. Already-current orders do not restart reflow animations.

Each card's edit controls include **Visible**, **Start collapsed** and **Normal/Wide**. Hidden cards remain available as editable settings tiles. Collapsed cards show an Expand/Collapse summary during normal viewing; opening it temporarily does not change its saved default. Hidden/collapsed content is unmounted, stopping camera/history work and discarding unsaved forms inside that content. Reordering alone preserves live content. Presentation controls are locked while a drag is active. Wide cards span two columns when space fits two 320px columns plus the existing 14px gap; narrow screens retain one column.

Choose **Save layout** to persist order and presentation, or **Cancel** to discard the draft. **Restore default** previews original order, all cards visible/expanded and normal widths; save to keep that reset. The responsive masonry still determines the number of columns and fills available space. Positions represent card order rather than fixed coordinates, so the same order adapts to desktop and phone widths.

Preferences use HA's native frontend user-data store, independently for each printer and authenticated HA user. The same account restores the order when it opens or refreshes the detail view on another client. This does not subscribe already-open tabs to live layout changes. Newly discovered cards append, and temporarily missing feeder cards retain their saved place when they return. Saving layouts does not require HA administrator privileges. Read/write failures appear in the layout toolbar; a failed save retains the draft.

Legacy v1 order-only values load into the v2 presentation schema without changing the saved order or writing during load. The existing storage key remains the sole source. Saving writes v2; older builds that only support v1 cannot read that value, so update/refresh other clients before editing the same printer there.

## Manual installation / local development

Build with `npm ci` and `npm run build`. Copy `dist/bambu-dashboard-card.js` into `<HA config>/www/bambu-dashboard/`, then register `/local/bambu-dashboard/bambu-dashboard-card.js` as a JavaScript module. A query parameter such as `?v=0.2.0` can identify a new build after deployment.

Do not register both the HACS resource and a manual resource at the same time: both register the same custom element.

## Existing integration behavior

- A1 cameras use the integration's image camera. The component delegates rendering and authentication to HA's picture-entity card.
- A registered light does not prove the physical printer has a working controllable lamp. This is explicitly a hardware validation item.
- Speed options come from the actual select entity and are available while printing.
- The cached-file list is not a complete print log. Empty files stay visible with download and reprint disabled; other projects remain usable. Refresh after fixing the cache. Malformed responses, unsafe paths and API errors remain explicit.
- LAN-mode print previews require `ha-bambulab`'s file cache / FTP to extract `.3mf` cover thumbnails; when HA's image proxy reports no cover image yet (HTTP 500), the card shows the empty preview state until an updated cover arrives.
- Cached projects are inspected for sliced plates, printer model and nozzle before reprinting. Known SD paths require explicit operator verification.
- New print commands and stop operations use a confirmation dialog. A command response is displayed as submitted until a matching HA state is observed.

No printer credentials, HA tokens, PVE access, or Samba service are required in this component's configuration.

## Fault reminders

In the development build, open a printer's detail view → **Printer fault
alerts** → **Settings & test**. Select a destination and style, enable the
reminder and save. Follow the [same phone setup](#completion-reminders)
as for completion. Each reminder has its own switch, phone, style, test
and native HA automation. An existing completion reminder is never migrated.

- Bambu: a failed print, active HMS report or active print error. Disabled
  or missing diagnostic entities cannot contribute. Creality: the print
  status enters `error`. A pause or disconnection alone is not a fault.
- A new fault is announced once. Overlapping signals and changing details
  during the same incident do not send more messages. Once all reports
  clear, the next incident can alert immediately. The message includes
  the printer name and the triggering report's description or code if available.
- No catch-up for startup or unknown/unavailable transitions. HA must be
  connected to see the change. Saving does not send a test.

## Completion reminders

1. Connect your phone using the Home Assistant Companion App and allow its notifications.
2. Open a printer's detail view as an HA administrator, then find **Print completion reminders**.
   In the compact detail workspace, expand **Settings & test** to reveal the form. Its saved status and recipient remain visible while collapsed; errors expand it automatically.
3. Select **Alarm-style sound (Android)**, **Alarm speech (Android)** or **Standard notification**, and explicitly choose a destination.
4. Enable the reminder and choose **Save reminder**. Wait for **Saved and enabled in HA**. Each printer has its own settings.

Use **Test phone reminder** to immediately send one clearly labeled test message using the current phone and reminder style. You can test before saving settings or enabling the automation. The button does not write or toggle the automation. It is disabled while its request is in flight; a completed request can be tested again. **HA accepted the test request** confirms submission, not that the phone displayed it or made a sound. Check the phone to verify delivery, volume and permissions. Notification service errors remain visible in the panel.

The backend is a native HA automation. Settings survive page closure and HA restart. The saved startup setting and actual runtime state are checked separately; **saved** alone does not mean HA loaded it. A runtime switch changed elsewhere may differ from the startup setting. Save again in the dashboard to reapply it, or change the managed configuration deliberately.

For Android alarm-style sound, choose the specific phone App destination. HA's modern `notify.send_message` entity action supports only message/title in the verified version, so it cannot carry the required alarm channel options. The dashboard uses the phone's `notify.mobile_app_*` action with the documented `channel: alarm_stream`, `priority: high`, and `ttl: 0` payload. The phone uses alarm volume even in silent/vibrate ringer modes. Set an audible alarm volume, allow the HA notification channel, and configure Do Not Disturb bypass on the phone if desired. Phone OS battery restrictions can affect delivery. The channel is created when its first notification arrives.

This is an alarm-style notification, not a scheduled Clock-app alarm, and it does not promise continuous ringing or force maximum volume. The immediate-delivery `ttl: 0` setting follows the Companion documentation: an Android cloud message that cannot be delivered immediately may be dropped instead of ringing later when the phone reconnects.

If a test arrives without sound, inspect only that notification's channel/category and alarm volume. Ordinary notification sounds can remain silent. Android retains user-modified channel settings; sending another payload does not override them. Changing the global notification sound is not required by this component.

**Alarm speech (Android)** reads the reminder using the phone's text-to-speech engine and `media_stream: alarm_stream`, at the current alarm volume. It does not rely on the notification channel's sound, change ordinary notification settings or force a volume change. A working TTS engine and audible alarm volume are required. This is an explicit style that must be selected and saved; the dashboard never silently switches styles. It has been verified by a user's audible phone test while ordinary notifications remained silent. That evidence does not establish the cause of a silent alarm-channel notification on another device.

HA must observe `running` or `pause` changing to `finish`. Startup/reconnect states and failed/stopped prints do not trigger a completion reminder. Completion while HA is stopped or the printer is disconnected is not replayed. Delivery still depends on HA, the phone's connectivity and App permissions. Configure a real print test separately to verify the automatic completion trigger; saving settings never sends a test notification.

Managed automations appear in HA's Automations interface with a `Bambu Dashboard` alias. Use the native trace to inspect runs and notification errors. The dashboard refuses to overwrite unrelated or customized automation actions; duplicate the managed automation if you want to customize it. Deleting a card or dashboard does not delete the backend automation. Disable its reminder or remove it through HA if it is no longer wanted.

Automatic recipient guessing, generic broadcast notification actions, and browser-local completion timers are not used.
