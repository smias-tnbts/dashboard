// Service worker: dashboard tetap terbuka tanpa sinyal.
// Naikkan VERSION setiap kali file aplikasi diubah agar cache diperbarui.
const VERSION = 'smias-v2.9.1';
const TILES = 'smias-tiles-v1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'config.js', 'vendor/xlsx.mini.min.js', 'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// File aplikasi: ambil versi terbaru dari jaringan, pakai cache saat offline.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  // Ubin peta: cache dulu, jaringan bila belum ada (dibatasi ±2000 ubin).
  if (/(tile\.opentopomap\.org|tile\.openstreetmap\.org|server\.arcgisonline\.com)$/.test(url.hostname)) {
    e.respondWith(caches.open(TILES).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { c.put(req, res.clone()); c.keys().then(k => { if (k.length > 2000) k.slice(0, k.length - 2000).forEach(x => c.delete(x)); }); }
      return res;
    }))));
    return;
  }
  if (!same && !font) return;
  e.respondWith(
    fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
