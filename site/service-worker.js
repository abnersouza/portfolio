// Retire the old React site's Workbox worker. Keep unrelated caches and page state.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const scope = self.registration.scope;
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith('workbox-precache-') && key.endsWith(scope))
      .map(key => caches.delete(key)));
    await self.registration.unregister();
    const pages = await self.clients.matchAll({type:'window', includeUncontrolled:true});
    for (const page of pages) page.postMessage('portfolio:retired');
  })());
});
