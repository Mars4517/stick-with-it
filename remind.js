'use strict';
const REMINDERS = false; // Off since 2026-12-24: Mars wanted the app without them. On needs the small server in server/ to be online.
// Morning reminders. A phone cannot wake a web app by itself, so a small server (server/worker.js) gives a nudge at the right minute.
// The server only gets the days and times. What the reminder says is put together on this phone (sw.js reads it from the cache),
// so no workout ever leaves the phone.

const REMIND = (() => {
  const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const able = () => location.protocol.startsWith('http') && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  let trouble = false, written = '', timer = 0, prompt = null, line = Promise.resolve();

  // install = first put it on the Home Screen, never = not possible here, ask = the phone has not been asked, off = blocked, trouble = server not reached, on
  const state = () => iphone && !installed() ? 'install' : !able() ? 'never' : Notification.permission === 'denied' ? 'off' : Notification.permission !== 'granted' ? 'ask' : trouble ? 'trouble' : 'on';

  // Must start from a tap, or the phone does not show its question.
  async function ask() {
    if (state() === 'ask') await Notification.requestPermission();
    clearTimeout(timer);
    if (state() === 'on' || state() === 'trouble') { await write(); await send(!S.greeted); }
  }

  const slots = () => { // [[0, '08:00'], ...] each day and time once
    const all = S.workouts.concat(S.draft || []).flatMap(w => w.remind ? w.days.map(d => d + ' ' + w.remind) : []);
    return [...new Set(all)].sort().map(x => [+x[0], x.slice(2)]);
  };
  // One at a time: two at once would sign the phone up twice, and the first message would go to the wrong address.
  const send = (hello = false) => line = line.then(() => signUp(hello));
  const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
  const plan = () => JSON.stringify([slots(), zone()]);
  async function signUp(hello) {
    const now = plan(), days = slots();
    try {
      const phone = await navigator.serviceWorker.ready, answer = await fetch('remind', { signal: AbortSignal.timeout(12000) });
      if (!answer.ok) throw new Error('no reminder server here');
      const { key } = await answer.json(), k = bytes(key);
      let sub = await phone.pushManager.getSubscription();
      const old = sub && sub.options.applicationServerKey;
      if (old && String(new Uint8Array(old)) !== String(k)) { await sub.unsubscribe(); sub = null; } // the server got a new key
      if (!sub && !days.length && !hello) { S.told = ''; trouble = false; keep(); return true; }
      sub = sub || await phone.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
      const r = await fetch('remind', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(12000),
        body: JSON.stringify({ sub, zone: zone(), slots: days, hello }) });
      if (!r.ok) throw new Error('refused');
      S.told = days.length ? now : ''; S.toldAt = Date.now(); if (hello) S.greeted = true; trouble = false; keep(); if (plan() !== now) tell(); // S.told = what the server knows, '' = nothing
    } catch { trouble = true; }
    return !trouble;
  }

  // What the reminder may say, for sw.js.
  async function write() {
    if (!REMINDERS) return;
    const text = JSON.stringify({ workouts: S.workouts.map(w => ({ id: w.id, name: w.name, days: w.days, remind: w.remind, about: aboutIt(w) })), done: S.log.slice(-6).map(l => [l.id, l.at]) });
    if (text === written || !('caches' in window) || !location.protocol.startsWith('http')) return;
    written = text;
    try { await (await caches.open('stick-data')).put('today.json', new Response(text)); } catch { written = ''; }
  }

  // Called after every change, and once when the app opens (first). Waits until you are done tapping.
  function tell(first = false) {
    if (!REMINDERS) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      await write();
      if (state() !== 'on' && state() !== 'trouble') return;
      const have = slots().length > 0;
      if (!have && !S.told) return;
      if (have && plan() === S.told && !(first && Date.now() - S.toldAt > DAY / 2)) return; // twice a day it also checks that the phone is still signed up
      const was = trouble; await send();
      if (was !== trouble && view === 'edit' && !sheet) render();
    }, first ? 600 : 1500);
  }

  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (view === 'home') render(); }); // Android and Chrome on a PC
  addEventListener('appinstalled', () => { prompt = null; if (view === 'home') render(); });

  return {
    state, ask, tell, slots,
    test: () => send(true),
    offer: () => !!prompt && !installed(),
    install: async () => { const p = prompt; prompt = null; if (p) { p.prompt(); await p.userChoice.catch(() => {}); } },
    seen: () => { if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {}); },
  };
})();
