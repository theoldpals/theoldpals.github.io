// Keeps the page, the list and every photo/clip on the TV so the loop
// keeps going when Wi-Fi drops. Change the version to force a refresh.
const CACHE = 'signage-v1';
const SHELL = ['./', 'index.html', 'playlist.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// The page sends the list of media; download what's new, drop what's gone.
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'precache') return;
  const wanted = new Set(e.data.urls);
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const url of wanted) {
      if (!(await c.match(url))) {
        try {
          const r = await fetch(url, { cache: 'reload' });
          if (r.ok && r.status === 200) await c.put(url, r);
        } catch (err) { /* offline: try again next refresh */ }
      }
    }
    for (const req of await c.keys()) {
      const u = new URL(req.url);
      const isShell = SHELL.some(s => u.pathname.endsWith(s.replace('./', '/')) || u.pathname.endsWith('/'));
      if (!isShell && !wanted.has(req.url)) await c.delete(req);
    }
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // the page and the list: try the network first, fall back to the saved copy
  if (url.pathname.endsWith('/') || url.pathname.endsWith('.html') || url.pathname.endsWith('playlist.json')) {
    const key = url.origin + url.pathname;
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const r = await fetch(req);
        if (r.ok) c.put(key, r.clone());
        return r;
      } catch (err) {
        return (await c.match(key)) || Response.error();
      }
    })());
    return;
  }

  // photos and clips: use the saved copy first
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(url.href);
    if (!hit) return fetch(req);
    const range = req.headers.get('range');
    if (!range) return hit;
    // videos ask for byte ranges; answer them from the saved file
    const blob = await hit.blob();
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const size = blob.size;
    let start = m && m[1] ? parseInt(m[1], 10) : 0;
    let end = m && m[2] ? parseInt(m[2], 10) : size - 1;
    if (m && !m[1] && m[2]) { start = size - parseInt(m[2], 10); end = size - 1; }
    end = Math.min(end, size - 1);
    return new Response(blob.slice(start, end + 1), {
      status: 206,
      headers: {
        'Content-Type': hit.headers.get('Content-Type') || 'video/mp4',
        'Content-Range': `bytes ${start}-${end}/${size}`,
        'Content-Length': String(end - start + 1),
        'Accept-Ranges': 'bytes'
      }
    });
  })());
});
