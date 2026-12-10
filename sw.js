// Fa funzionare il gioco anche senza internet.
// Per pubblicare una versione nuova basta caricare i file aggiornati: la pagina e le frasi
// vengono sempre cercate prima in rete (se c'è) e la copia salvata sul telefono si aggiorna da sola.
// Se cambiano icone o manifest, cambiare anche il nome qui sotto (v2 -> v3).
const CACHE = 'ruota-fausto-v2';
const FILES = ['./', './index.html', './frasi.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// prima la rete (così arrivano gli aggiornamenti), altrimenti la copia salvata
function reteOppureCopia(req, chiave) {
  return fetch(req).then(r => {
    if (!r.ok) return caches.match(chiave).then(c => c || r);   // errore del sito: meglio la copia salvata
    const copy = r.clone(); caches.open(CACHE).then(c => c.put(chiave, copy));
    return r;
  }).catch(() => caches.match(chiave));
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (e.request.mode === 'navigate') {
    e.respondWith(reteOppureCopia(e.request, './index.html'));          // la pagina del gioco
  } else if (url.origin === location.origin && url.pathname.endsWith('/frasi.js')) {
    e.respondWith(reteOppureCopia(e.request, './frasi.js'));            // l'elenco delle frasi
  } else {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
  }
});
