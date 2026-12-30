const CACHE = 'tappy-arcade-v8';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './audio.js',
  './tappy-pet.js',
  './map.js',
  './game.js',
  './app.js',
  './games/bubble-pop.js',
  './games/zipper.js',
  './games/zen-pond.js',
  './games/ball-pit.js',
  './games/color-mix.js',
  './games/magna-beads.js',
  './games/kinetic-sand.js',
  './games/bubble-bath.js',
  './games/xylophone.js',
  './games/wind-chimes.js',
  './games/abacus.js',
  './games/pattern-train.js',
  './games/butterfly-garden.js',
  './games/aquarium.js',
  './games/fruit-sorter.js',
  './games/balloon-pump.js',
  './games/switches.js',
  './games/keyboard.js',
  './games/dial.js',
  './games/cracker.js',
  './games/color-swipe.js',
  './manifest.json',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-180.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
