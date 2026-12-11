// Network-first: online the app always shows the latest version; offline it shows the last one saved.
// It also sends the notifications each person turns on in the app (see "Notifications" in index.html).
const CACHE = "open-calls-v2";
const STATE = "open-calls-state";   // settings and notification memory, kept on this device only
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE && k !== STATE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const r = await fetch(e.request, { cache: "no-store" });
      if (r.ok) (await caches.open(CACHE)).put(e.request, r.clone());
      return r;
    } catch (err) {
      return (await caches.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});

// ---- Notifications ----
const getJ = async (k, d) => { try { const r = await (await caches.open(STATE)).match(k); return r ? await r.json() : d; } catch (e) { return d; } };
const putJ = async (k, v) => (await caches.open(STATE)).put(k, new Response(JSON.stringify(v), { headers: { "content-type": "application/json" } }));
const parse = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, m - 1, d); };
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const dTxt = s => { const d = parse(s); return `${d.getDate()} ${MON[d.getMonth()]}`; };
const left = n => n === 0 ? "closes today" : n === 1 ? "closes tomorrow" : `closes in ${n} days`;
const STEPS = [1, 7];  // reminders 7 days and 1 day before the deadline
let running = null;

async function check(opts = {}) {
  if (running) return running;
  running = (async () => {
    const prefs = await getJ("prefs", null);
    if (!prefs || !prefs.on || self.Notification?.permission !== "granted") return { sent: 0 };
    let calls;
    try { const r = await fetch("calls.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw 0; calls = (await r.json()).calls || []; }
    catch (e) { return { sent: 0, offline: true }; }
    const t = new Date(), today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    const days = s => Math.round((parse(s) - today) / 864e5);
    const fav = new Set(prefs.fav || []);
    const st = await getJ("memory", { seen: null, sent: {} });
    const first = !st.seen;
    const seen = st.seen || {}, sent = st.sent || {};
    const inScope = (id, scope) => scope === "all" || fav.has(id);
    const active = calls.filter(c => c.status !== "no" && days(c.deadline) >= 0);
    const out = [];

    if (prefs.newc && !first) {
      const fresh = active.filter(c => !seen[c.id]);
      if (fresh.length) out.push(fresh.length === 1
        ? { tag: "oc-new", title: "New open call", body: `${fresh[0].title} · deadline ${dTxt(fresh[0].deadline)}`, url: "./#c-" + fresh[0].id }
        : { tag: "oc-new", title: `${fresh.length} new open calls`, body: fresh.slice(0, 5).map(c => `${c.title} (${dTxt(c.deadline)})`).join("\n") + (fresh.length > 5 ? "\n…" : ""), url: "./" });
    }
    if (prefs.deadlines) {
      const due = [];
      for (const c of active) {
        if (!inScope(c.id, prefs.dlScope)) continue;
        const n = days(c.deadline), step = STEPS.find(s => n <= s);
        if (step === undefined) continue;
        const key = `d:${c.id}:${c.deadline}:${step}`;
        if (!sent[key]) { sent[key] = today.getTime(); due.push([c, n]); }
      }
      due.sort((a, b) => a[1] - b[1]);
      if (due.length) out.push(due.length === 1
        ? { tag: "oc-deadline", title: `Deadline: ${due[0][0].title}`, body: `${left(due[0][1])[0].toUpperCase() + left(due[0][1]).slice(1)} (${dTxt(due[0][0].deadline)})`, url: "./#c-" + due[0][0].id }
        : { tag: "oc-deadline", title: `${due.length} deadlines coming up`, body: due.slice(0, 5).map(([c, n]) => `${c.title}: ${left(n)}`).join("\n") + (due.length > 5 ? "\n…" : ""), url: "./" });
    }
    if (prefs.expired) {
      // Calls known to this device whose deadline has passed, whether or not they are still in the list
      const gone = [];
      const byId = new Map(calls.map(c => [c.id, c]));
      for (const [id, s] of Object.entries(seen)) {
        const c = byId.get(id) || s, dl = c.deadline || s.d;
        if (!dl || days(dl) >= 0 || (c.status || s.s) === "no" || !inScope(id, prefs.exScope)) continue;
        const key = `x:${id}:${dl}`;
        if (!sent[key]) { sent[key] = today.getTime(); if (days(dl) >= -7) gone.push({ title: c.title || s.t, deadline: dl }); }
      }
      if (gone.length && !first) out.push(gone.length === 1
        ? { tag: "oc-expired", title: "Call closed", body: `${gone[0].title} closed on ${dTxt(gone[0].deadline)}`, url: "./" }
        : { tag: "oc-expired", title: `${gone.length} calls have closed`, body: gone.slice(0, 5).map(c => `${c.title} (${dTxt(c.deadline)})`).join("\n") + (gone.length > 5 ? "\n…" : ""), url: "./" });
    }

    // Remember what this device has seen; forget anything older than 60 days
    const nseen = {};
    for (const c of calls) nseen[c.id] = { t: c.title, d: c.deadline, s: c.status };
    for (const [id, s] of Object.entries(seen)) if (!nseen[id] && s.d && days(s.d) > -60) nseen[id] = s;
    for (const [k, v] of Object.entries(sent)) if (today.getTime() - v > 120 * 864e5) delete sent[k];
    await putJ("memory", { seen: nseen, sent });

    for (const n of out) await self.registration.showNotification(n.title, { body: n.body, tag: n.tag, icon: "icon-192.png", badge: "icon-192.png", data: { url: n.url } });
    return { sent: out.length, first };
  })();
  try { return await running; } finally { running = null; }
}

self.addEventListener("message", e => {
  const m = e.data || {};
  if (m.type === "check") e.waitUntil(check().then(r => e.source && e.source.postMessage({ type: "checked", ...r })));
  if (m.type === "test") e.waitUntil(self.registration.showNotification("Notifications are on", { body: "You'll get the alerts you chose for Open calls.", tag: "oc-test", icon: "icon-192.png", badge: "icon-192.png", data: { url: "./" } }));
});
self.addEventListener("periodicsync", e => { if (e.tag === "oc-check") e.waitUntil(check()); });
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) if (c.url.startsWith(self.registration.scope)) { await c.focus(); try { await c.navigate(url); } catch (err) {} return; }
    await self.clients.openWindow(url);
  })());
});
