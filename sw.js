// Fa funzionare il gioco anche senza internet.
// Per pubblicare una versione nuova basta caricare i file aggiornati: la pagina e le frasi
// vengono cercate prima in rete (se risponde entro 3 secondi) e la copia salvata sul telefono si aggiorna da sola.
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
// prima la rete (così arrivano gli aggiornamenti), ma senza aspettarla più di 3 secondi:
// con poco campo si apre subito la copia salvata e la versione nuova arriva in sottofondo, per la volta dopo
const ATTESA_RETE = 3000;
let reteLentaDa = 0;   // se la pagina è appena arrivata dalla copia per rete lenta, anche le frasi non aspettano
function reteOppureCopia(e, chiave, attesa = ATTESA_RETE) {
  let salva = null;
  // richiesta nuova (solo l'indirizzo): così non si interrompe se intanto la pagina è già partita dalla copia,
  // e senza la memoria del browser, che farebbe aspettare in fila le richieste uguali
  const rete = fetch(new Request(e.request.url, { cache: 'no-store', credentials: 'same-origin' })).then(r => {
    if (r.ok) { const copy = r.clone(); salva = caches.open(CACHE).then(c => c.put(chiave, copy)); }
    return r;
  });
  e.waitUntil(rete.then(() => salva).catch(() => {}));   // la copia si aggiorna anche se la pagina è già partita
  const copia = caches.match(chiave);
  return new Promise(res => {
    let fatto = false;
    const usa = r => { if (!fatto) { fatto = true; res(r); } };
    rete.then(r => r.ok ? usa(r) : copia.then(c => usa(c || r)),     // errore del sito: meglio la copia salvata
              () => copia.then(c => usa(c || Response.error())));     // niente rete: la copia salvata
    setTimeout(() => copia.then(c => { if (c && !fatto) { reteLentaDa = Date.now(); usa(c); } }), attesa);   // rete lenta: la copia salvata
  });
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (e.request.mode === 'navigate') {
    e.respondWith(reteOppureCopia(e, './index.html'));          // la pagina del gioco
  } else if (url.origin === location.origin && url.pathname.endsWith('/frasi.js')) {
    e.respondWith(reteOppureCopia(e, './frasi.js', Date.now() - reteLentaDa < 30000 ? 0 : ATTESA_RETE));   // l'elenco delle frasi
  } else {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
  }
});
