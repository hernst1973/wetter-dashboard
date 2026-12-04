// Service Worker für "Wetter & Bahn"
// Macht die Seite installierbar und hält die App-Hülle (Seite, Symbole, Kartenbibliothek) vor,
// damit sie schnell startet. Wetter-, Radar- und Bahndaten werden immer live geladen.
// Bei jeder neuen Version die Nummer erhöhen, dann werden alte Zwischenspeicher gelöscht.
const CACHE = "wetter-bahn-v2";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png"];
const LIBS = [
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c =>
    Promise.all(SHELL.concat(LIBS).map(u => c.add(u).catch(() => {})))   // einzelne Fehler sind nicht schlimm
  ));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Die Seite selbst: immer zuerst aus dem Netz (so kommen neue Versionen sofort an),
  // ohne Netz die zuletzt gespeicherte Fassung
  if (req.mode === "navigate" || (url.origin === location.origin && url.pathname.endsWith("/index.html"))) {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put("./index.html", copy));
      return res;
    }).catch(() => caches.match("./index.html").then(r => r || caches.match("./"))));
    return;
  }

  // Symbole, Manifest und Kartenbibliothek: aus dem Zwischenspeicher, sonst aus dem Netz
  if ((url.origin === location.origin) || LIBS.includes(req.url)) {
    e.respondWith(caches.match(req).then(r => r || fetch(req)));
  }
  // Alles andere (Wetter, Radar, Karten, Bahn) geht direkt ins Netz
});
