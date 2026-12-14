const CACHE_NAME = 'pq26-offline-v2';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/styles.css',
  './assets/data.js',
  './assets/app.js',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/vinwonders-park-map.jpg',
  './images/aquarium-tunnel.jpg',
  './images/bamboo-legend.jpg',
  './images/boss-hotel-grand-world.jpg',
  './images/bun-quay-kien-xay.jpg',
  './images/colors-of-venice.jpg',
  './images/com-gia-dinh-tay-ho.jpg',
  './images/ford-transit-16-seater.jpg',
  './images/grand-world-venice.jpg',
  './images/hon-thom-cable-car.jpg',
  './images/hon-thom-drink.jpg',
  './images/kingkong-mart.jpg',
  './images/kiss-bridge-sunset.jpg',
  './images/kiss-of-the-sea.jpg',
  './images/la-festa-exterior.jpg',
  './images/la-festa-king-balcone.jpg',
  './images/la-restaurant.jpg',
  './images/lazy-river-wave-pool.jpg',
  './images/lotteria-vinwonders.jpg',
  './images/mermaid-show.jpg',
  './images/once-night-show.jpg',
  './images/pho-nuong.jpg',
  './images/ride-amazon-volcano.jpg',
  './images/ride-rabbit-hole.jpg',
  './images/ride-temple-isis.jpg',
  './images/ride-viking-rapids.jpg',
  './images/ride-western-train.jpg',
  './images/sea-shell-aquarium.jpg',
  './images/symphony-of-the-sea.jpg',
  './images/teddy-bear-museum.jpg',
  './images/typhoon-world.jpg',
  './images/vinwonders-castle.jpg',
  './images/vui-fest-night-market.jpg',
  './images/wheel-of-time.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          PRECACHE_URLS.map(async (url) => {
            try {
              const req = new Request(url, { cache: 'reload' });
              const res = await fetch(req);
              if (res && res.ok) {
                await cache.put(url, res);
              }
            } catch {
              // skip individual failure so SW still installs cleanly
            }
          })
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('pq26-offline-') && k !== CACHE_NAME)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isAppShell =
    request.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('/');

  if (isAppShell) {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          if (request.mode === 'navigate') {
            return (await caches.match('./index.html')) || caches.match('./');
          }
          return new Response('', { status: 504, statusText: 'Offline' });
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => new Response('', { status: 504, statusText: 'Offline' }));
    })
  );
});
