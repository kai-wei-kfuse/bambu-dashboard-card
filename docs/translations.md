# Dashboard translations

Select **Automatic** to follow the Home Assistant language or choose a
language in the card editor. This also controls the language used when
saving completion and fault reminders. No API key or network translation is needed.

The 60 catalogs include English and Simplified Chinese, Danish from
[@briis](https://github.com/kai-wei-kfuse/bambu-dashboard-card/pull/4),
German adapted from [@Ralle1968](https://github.com/kai-wei-kfuse/bambu-dashboard-card/issues/8),
and 56 additional machine-assisted or converted catalogs. Some technical
terms may need native-speaker review. Corrections are welcome.

## Contribute

1. Find the [JSON catalog](../src/ui/locales/) for your language. For a
   new language, copy `en.json` and add its import, native name and optional
   `rtl: true` to [the registry](../src/ui/i18n.ts).
2. Translate values, not keys. Keep the exact tokens `{printer}`,
   `{project}`, `alarm_stream`, `notify.mobile_app_*`, `ha-bambulab` and
   `ha_creality_ws`. Do not add HTML or HA templates. Distinguish pause,
   resume and cancellation: only a pause is resumable.
3. Each language needs a unique `completedTitle` and `faultNotifications`.
   Existing saved automations are matched by title and message. Preserve
   those keys, `completedMessage` and `faultMessage` unless compatibility
   for already saved reminders has been planned.
4. Run `npm ci`, `npm test`, `npm run typecheck` and `npm run build`.
   Check long labels in a narrow view. Include the language code, key,
   current string and suggested wording when reporting translation issues.
