// Service worker: app shell precache + runtime caching of Quran data and
// CDN libraries. Model weights are cached by the inference worker itself
// (Cache Storage) and are not handled here.

const VERSION = 'qrec-v3';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/engine.js',
  'js/worker.js',
  'js/audio.js',
  'js/quran.js',
  'js/lessons.js',
  'js/core/alphabet.js',
  'js/core/letters.js',
  'data/letters.json',
  'js/core/analysis.js',
  'js/core/muaalem.js',
  'js/core/rules.js',
  'data/surahs.json',
  'fonts/AmiriQuran-arabic.woff2',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('qrec-v') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const RUNTIME = 'qrec-runtime-v1';

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // models & reciters' audio: leave to the browser / worker caches
  if (/huggingface\.co|hf\.co|everyayah\.com/.test(url.hostname)) return;

  if (url.origin === self.location.origin) {
    // app files: network first (fresh deploys), fall back to cache offline
    if (url.pathname.includes('/data/quran/') || url.pathname.endsWith('/data/search.json')) {
      e.respondWith(cacheFirst(req, RUNTIME).then(isolate));
    } else {
      e.respondWith(networkFirst(req).then(isolate));
    }
    return;
  }
  if (url.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(cacheFirst(req, RUNTIME));
  }
});

// GitHub Pages cannot set headers, so the service worker adds COOP/COEP to
// make the page cross-origin isolated: this enables multi-threaded WASM
// inference. `credentialless` keeps CDN / Hugging Face / audio loads working.
function isolate(res) {
  if (!res || res.status === 0 || res.type === 'opaque') return res;
  const h = new Headers(res.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Embedder-Policy', 'credentialless');
  h.set('Cross-Origin-Resource-Policy', 'cross-origin');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}

async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    const c = await caches.open(name);
    c.put(req, res.clone());
  }
  return res;
}

async function networkFirst(req) {
  try {
    const res = await fetch(req);
    if (res.ok) {
      const c = await caches.open(VERSION);
      c.put(req, res.clone());
    }
    return res;
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === 'navigate') return caches.match('index.html');
    throw err;
  }
}
