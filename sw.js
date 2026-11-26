const cacheName = 'entrena-conmigo-v2';
const files = ['./','index.html','estilos.css','app.js','plan.js','hero.webp','manifest.webmanifest'];
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('entrena-conmigo-') && key !== cacheName).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== location.origin || event.request.method !== 'GET') return;
  const base = new URL(self.registration.scope);
  if (!files.some(file => new URL(file, base).pathname === url.pathname)) return;
  event.respondWith(fetch(event.request, {cache:'no-cache'}).then(async response => {
    if (!response.ok) return response;
    const cache = await caches.open(cacheName);
    await cache.put(event.request, response.clone());
    return response;
  }).catch(async () => (await caches.match(event.request, {ignoreSearch:true})) ||
    (event.request.mode === 'navigate' ? caches.match(new URL('index.html', base)) : Response.error())));
});
