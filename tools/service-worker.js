// Keeps the whole game on the device, so it starts with no network. The three
// values below are filled in when the game is built, by tools/pwa.ts.
const GAME = '__GAME__';
const VERSION = '__VERSION__';
const FILES = ['__FILES__'];

// Games on one GitHub Pages owner share a browser cache. A colon cannot be in
// a game's id, so 'snow' never clears away the files of 'snow-day'.
const PREFIX = `${GAME}:`;
const CACHE = PREFIX + VERSION;
/** The files of a new version that is being opened before it is installed. */
const ARRIVING = `${PREFIX}arriving`;
const SCOPE = new URL(self.registration.scope);
/** How long to wait for a slow network before using the copy on the device. */
const PATIENCE_MS = 5000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(FILES.map((file) => new Request(new URL(file, SCOPE), { cache: 'reload' })));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const old = names.filter((name) => name.startsWith(PREFIX) && name !== CACHE);
      await Promise.all(old.map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  event.respondWith(request.mode === 'navigate' ? openPage(url) : openFile(request));
});

/** The newest version when the network is good enough, and otherwise the kept one. */
async function openPage(url) {
  const kept = await caches.match(new URL('index.html', SCOPE), { cacheName: CACHE });
  if (!kept) return fetch(url);
  const late = new Promise((resolve) => setTimeout(resolve, PATIENCE_MS, null));
  try {
    return (await Promise.race([newestPage(url, kept.clone()), late])) ?? kept;
  } catch {
    return kept;
  }
}

async function newestPage(url, kept) {
  // 'no-cache' asks the server every time, so a new version is never missed.
  const page = await fetch(url, { cache: 'no-cache', credentials: 'same-origin' });
  if (!page.ok) return null;
  const text = await page.clone().text();
  if (text !== (await kept.text())) {
    // A new version. Its script and styles come first, because a page whose
    // script never arrives is only an empty screen.
    const files = [...text.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(([, file]) => new URL(file, SCOPE));
    await (await caches.open(ARRIVING)).addAll(files);
  }
  return page;
}

/** Built files have a new name whenever they change, so a kept copy is always right. */
async function openFile(request) {
  for (const cacheName of [CACHE, ARRIVING]) {
    const kept = await caches.match(request, { cacheName, ignoreSearch: true });
    if (kept) return kept;
  }
  return fetch(request);
}
