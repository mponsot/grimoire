// Service worker : met toute l'appli en cache pour l'utiliser hors connexion.
// Pensez à changer VERSION à chaque mise à jour des fichiers.
const VERSION = 'grimoire-v2';
const FILES = [
  './',
  './index.html',
  './app.js',
  './data/trouble-brewing.js',
  './fonts/pagella-bold.woff2',
  './fonts/pagella-regular.woff2',
  './icons-app/apple-touch-icon.png',
  './icons-app/icon-192.png',
  './icons-app/icon-512.png',
  './icons-app/icon-maskable-512.png',
  './icons/baron.webp',
  './icons/chef.webp',
  './icons/confidente.webp',
  './icons/croquemort.webp',
  './icons/diablotin.webp',
  './icons/empathique.webp',
  './icons/empoisonneur.webp',
  './icons/enqueteur.webp',
  './icons/espion.webp',
  './icons/gardien.webp',
  './icons/ivrogne.webp',
  './icons/lavandiere.webp',
  './icons/libraire.webp',
  './icons/maire.webp',
  './icons/majordome.webp',
  './icons/mercenaire.webp',
  './icons/moine.webp',
  './icons/reclus.webp',
  './icons/saint.webp',
  './icons/soldat.webp',
  './icons/vierge.webp',
  './icons/voyante.webp',
  './img/parch-round.jpg',
  './img/parch-tile.jpg',
  './lib/qrcode.js',
  './manifest.webmanifest',
  './tokens/baron.webp',
  './tokens/chef.webp',
  './tokens/confidente.webp',
  './tokens/croquemort.webp',
  './tokens/diablotin.webp',
  './tokens/empathique.webp',
  './tokens/empoisonneur.webp',
  './tokens/enqueteur.webp',
  './tokens/espion.webp',
  './tokens/gardien.webp',
  './tokens/ivrogne.webp',
  './tokens/lavandiere.webp',
  './tokens/libraire.webp',
  './tokens/maire.webp',
  './tokens/majordome.webp',
  './tokens/mercenaire.webp',
  './tokens/moine.webp',
  './tokens/reclus.webp',
  './tokens/saint.webp',
  './tokens/soldat.webp',
  './tokens/vierge.webp',
  './tokens/voyante.webp'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
