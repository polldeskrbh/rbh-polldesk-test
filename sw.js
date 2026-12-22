/*
 * sw.js — service worker: keeps the app's own files on the phone so it opens with
 * no network. It never stores data from Google (that is kept by js/store.js).
 *
 * WHEN YOU CHANGE ANY FILE IN THIS FOLDER, raise VERSION by one. Phones then
 * download the new files and show "New version ready".
 */
const VERSION = 'rbh-1';
const SHELL = [
  './', './index.html', './config.js', './manifest.webmanifest', './css/styles.css',
  './js/api.js', './js/store.js', './js/sync.js', './js/ui.js', './js/app.js',
  './js/views/login.js', './js/views/dashboard.js', './js/views/mine.js', './js/views/outbox.js',
  './js/views/stations.js', './js/views/officers.js', './js/views/audit.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-180.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // Google calls go straight to the network
  e.respondWith(
    caches.open(VERSION).then((cache) =>
      cache.match(req, { ignoreSearch: true }).then((hit) => {
        if (hit) return hit;
        return fetch(req).catch(() => (req.mode === 'navigate' ? cache.match('./index.html') : Response.error()));
      })
    )
  );
});
