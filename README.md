# Open calls

A small web app listing open calls for composition, multimedia composition and installations, updated daily.

- `calls.json`: the data. Daily updates only change this file.
- `index.html`: the page. If it changes, bump `app-version` in its `<meta>` so the installed app reloads itself.
- `sw.js`: network-first service worker. Online it always shows the latest version; offline it shows the last saved one.

`calls.json` fields: `status` is `ok` (eligible), `check` (to check, with `reason`) or `no` (not eligible, with `reason`). `deadline` is `YYYY-MM-DD`; expired calls are hidden automatically.
