// Eerst het netwerk (zodat updates meteen binnenkomen), anders de bewaarde kopie.
const VERSIE = "1.1";                      // gelijk houden met versie.json
const CACHE = "planbord-" + VERSIE;
const SHELL = ["./", "index.html", "beheer.html", "css/basis.css", "css/bord.css", "css/beheer.css", "update.js", "js/config.js", "js/kern.js", "js/pictos.js", "js/scenes.js", "js/bord.js", "js/beheer.js", "manifest.webmanifest", "manifest-beheer.webmanifest", "icons/bord-192.png", "geluid/melding.wav", "maatjes/kop.webp", "maatjes/duim.webp", "maatjes/feest.webp", "maatjes/tanden.webp", "maatjes/douchen.webp", "maatjes/vissen.webp", "maatjes/kijken.webp", "maatjes/bezoek.webp", "maatjes/aankleden.webp", "maatjes/eten.webp", "maatjes/huiswerk.webp", "maatjes/tas.webp", "maatjes/school.webp", "maatjes/scouting.webp", "maatjes/buiten.webp", "maatjes/bed.webp", "maatjes/logeren.webp", "maatjes/wieltjes.webp", "maatjes/garnalen.webp", "maatjes/stacaravan.webp", "maatjes/vakantie.webp", "maatjes/hengelen.webp", "maatjes/opruimen.webp", "maatjes/slapen.webp"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "no-cache" })))).then(() => self.skipWaiting())));
// Alleen eigen oude kopieën opruimen: de aquarium-app staat op hetzelfde adres
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith("planbord-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const eigen = new URL(e.request.url).origin === location.origin, lib = e.request.url.startsWith("https://cdn.jsdelivr.net/npm/@supabase/");
  if (e.request.method !== "GET" || !(eigen || lib) || e.request.headers.has("range")) return;
  e.respondWith(fetch(e.request, eigen ? { cache: "no-cache" } : undefined).then(r => { if (r.ok || r.type === "opaque") { const k = r.clone(); caches.open(CACHE).then(c => c.put(e.request, k)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
// update.js vraagt welke versie er draait
self.addEventListener("message", e => { if (e.data?.type === "GET_VERSION") e.ports[0]?.postMessage(VERSIE); });
// Herinnering tonen, en bij een tik het bord openen
self.addEventListener("push", e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(l => l.forEach(c => c.postMessage({ type: "pb-melding" }))));      // open bord: de robot roept
  e.waitUntil(self.registration.showNotification(d.title || "Mijn planbord", { body: d.body || "", icon: "icons/bord-192.png", tag: d.tag || "planbord", renotify: true, vibrate: [120, 60, 120] }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => {
    const bord = l.find(c => c.url.split(/[?#]/)[0].replace(/index\.html$/, "") === url);
    return bord ? bord.focus() : self.clients.openWindow(url);
  }));
});
