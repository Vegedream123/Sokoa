// Service worker : réseau d'abord, repli sur le cache. Les données Supabase ne sont jamais mises en cache ici.
const V = "sokoa-v1b";
const SHELL = ["./", "./index.html", "./styles.css", "./app.js", "./views.js", "./actions.js", "./api.js", "./data.js", "./config.js", "./icon.svg", "./manifest.webmanifest"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).hostname.endsWith("supabase.co")) return;
  e.respondWith(fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r).then((m) => m || caches.match("./index.html"))));
});
