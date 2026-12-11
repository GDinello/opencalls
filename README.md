# Open calls

A small web app listing open calls for composition, multimedia composition and installations, updated daily.

- `calls.json`: the data. Daily updates only change this file.
- `index.html`: the page. If it changes, bump `app-version` in its `<meta>` so the installed app reloads itself.
- `sw.js`: network-first service worker. Online it always shows the latest version; offline it shows the last saved one.

`calls.json` fields: `status` is `ok` (eligible), `check` (to check, with `reason`) or `no` (not eligible, with `reason`). `deadline` is `YYYY-MM-DD`; expired calls are hidden automatically.

## Notifications

- **In the app** (🔔 Notifications): each device chooses deadlines (favourites or all), new calls and closed calls. Settings stay on the device. `sw.js` checks `calls.json` when the app opens and, where the browser allows periodic background sync (installed app on Android or desktop Chrome), about once a day. On iPhone/iPad the app must be added to the Home Screen first.
- **ntfy topics** (alerts with the app closed, no account): `.github/workflows/notify.yml` runs `tools/notify.py` on every `calls.json` update (new calls) and every morning at 07:00 UTC (deadlines in 7 and 1 days, calls closed yesterday). Topics: `opencalls-5fb2f4-new`, `opencalls-5fb2f4-deadlines`, `opencalls-5fb2f4-expired`.
