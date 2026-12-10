/* The December Hotel: a minimal service worker so the hotel can be added to the home screen.
   It caches nothing; every request goes to the network as usual. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
