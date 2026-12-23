// Garde le quiz disponible hors connexion. Le réseau passe en premier pour recevoir les mises à jour.
const CACHE = "quiz-codes-v6";
// Les voix des phrases sont gardées après la première écoute. Leur adresse change quand elles changent.
const VOIX = "quiz-codes-voix";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== VOIX).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).pathname.includes("/voix/")) {
    e.respondWith((async () => {
      const cache = await caches.open(VOIX);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) {
        const path = new URL(req.url).pathname;
        for (const k of await cache.keys()) if (new URL(k.url).pathname === path) await cache.delete(k);
        await cache.put(req, res.clone());
      }
      return res;
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await Promise.race([
        fetch(req),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 4000))
      ]);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") {
        const page = await cache.match("./index.html") || await cache.match("./");
        if (page) return page;
      }
      throw err;
    }
  })());
});
