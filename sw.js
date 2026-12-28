// Runs beside the app: makes it open without internet, and shows the reminders.
const CACHE = 'stick-6', DATA = 'stick-data';
const FILES = ['./', 'app.js', 'plans.js', 'body.js', 'human.js', 'gym.js', 'stick.js', 'remind.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^(workout|stick)-/.test(k) && k !== CACHE && k !== DATA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Online it takes the newest version, offline (or after 2.5 s) the saved one.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/remind')) return;
  const net = fetch(e.request, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(e.request, r.clone());
    return r;
  });
  net.catch(() => {});
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(e.request, { ignoreSearch: true });
    if (!saved) return net;
    const slow = new Promise(ok => setTimeout(ok, 2500, saved));
    return Promise.race([net.catch(() => saved), slow]);
  })());
});

// The server only says "08:00" (or "hello" for a test). The words come from what the app saved on this phone.
async function reminder(what) {
  if (what === 'hello') return ['Reminders are on', 'This is how your phone tells you it is a training day.'];
  let saved = null;
  try { saved = await (await (await caches.open(DATA)).match('today.json')).json(); } catch {}
  const now = new Date(), day = (now.getDay() + 6) % 7, today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const all = saved ? saved.workouts.filter(w => w.days.includes(day) && w.remind === what) : [];
  const left = all.filter(w => !saved.done.some(([id, at]) => id === w.id && at >= today)), names = left.map(w => w.name);
  if (all.length && !left.length) return ['Already done today', 'Nice. Eat well and rest.'];
  if (!left.length) return ['Time to train', 'Tap to see what is on for today.'];
  return [(names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]) + ' today', left[0].about[0].toUpperCase() + left[0].about.slice(1) + '. Stick with it.'];
}
self.addEventListener('push', e => e.waitUntil((async () => {
  const [title, body] = await reminder(e.data ? e.data.text() : '');
  await self.registration.showNotification(title, { body, tag: 'today', icon: 'icon-192.png' });
  if (self.navigator.setAppBadge) await self.navigator.setAppBadge(1).catch(() => {});
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(open => open.length ? open[0].focus() : self.clients.openWindow('./')));
});
