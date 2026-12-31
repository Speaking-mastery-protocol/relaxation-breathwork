/* Keeps the app's files on the phone so it opens without a connection.
   The app opens from the saved files. Each time it opens with a connection, all files are checked, and if every
   one loads, the saved set is replaced together. So an update shows the next time the app is opened.
   If you add a file to the app, add it to FILES. Saved breathworks and sessions are not handled here (see js/store.js). */
const CACHE = 'smp-breathwork';
const FILES = ['./', 'manifest.webmanifest',
  'css/fonts.css', 'css/styles.css', 'css/mobile.css', 'css/app.css',
  'js/engine.js', 'js/store.js', 'js/run.js', 'js/app.js',
  'assets/logo.webp', 'assets/background.jpg', 'assets/lungs-empty.webp', 'assets/lungs-full.webp',
  'assets/step-in.webp', 'assets/step-top.webp', 'assets/step-full.webp', 'assets/step-out.webp', 'assets/step-empty.webp',
  'assets/relaxation.webp', 'assets/energy.webp', 'assets/five.webp',
  'assets/icon-192.png', 'assets/icon-512.png', 'assets/icon-maskable-512.png', 'assets/apple-touch-icon.png',
  'fonts/cormorantgaramond-normal-latin.woff2', 'fonts/cormorantgaramond-normal-latin-ext.woff2',
  'fonts/montserrat-normal-latin.woff2', 'fonts/montserrat-normal-latin-ext.woff2'];

async function saveAll() {
  const got = await Promise.all(FILES.map(async f => {
    const res = await fetch(f, {cache: 'no-cache'});
    if (!res.ok || res.redirected) throw new Error('Not loaded: ' + f);
    return [f, res];
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(got.map(([f, res]) => cache.put(f, res)));
}

self.addEventListener('install', e => e.waitUntil(saveAll().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (!url.pathname.startsWith(new URL('./', location.href).pathname)) return;
  const page = e.request.mode === 'navigate';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return await cache.match(page ? './' : e.request, {ignoreSearch: true}) || fetch(e.request);
  })());
  if (page) e.waitUntil(new Promise(r => setTimeout(r, 3000)).then(saveAll).catch(() => {}));
});
