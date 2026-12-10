/* The December Hotel service worker.
   - lets the hotel be added to the home screen (no caching: every request goes to the network)
   - evening reminders: the server sends an empty push; the text is written here.
     The page registers /sw.js?g=<guest link>&o=<first opened>&l=<language>. */
const P = new URL(self.location.href).searchParams;
const G = P.get('g') || '', OPENED = P.get('o') || '', LANG = P.get('l') === 'ka' ? 'ka' : 'en';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});

function evening() {
  if (!OPENED) return 0;
  const a = new Date(OPENED), n = new Date();
  const d = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  return Math.max(1, Math.min(7, d + 1));
}
self.addEventListener('push', (e) => {
  const n = evening();
  const title = LANG === 'ka' ? (n ? 'საღამო №' + n + ' გაიხსნა ✦' : 'ახალი საღამო გაიხსნა ✦') : (n ? 'Evening ' + n + ' is open ✦' : 'A new evening is open ✦');
  const body = n === 7
    ? (LANG === 'ka' ? 'დღეს ბოლო საღამოა: დიდი დარბაზი გელოდება.' : 'Tonight is the last evening: the grand hall is waiting.')
    : (LANG === 'ka' ? 'შენი ოთახი The December Hotel-ში გელოდება.' : 'Your room at The December Hotel is waiting.');
  e.waitUntil(self.registration.showNotification(title, { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: 'tdh-evening', data: { url: G ? '/hotel/?g=' + G : '/hotel/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/hotel/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
