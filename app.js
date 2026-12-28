'use strict';
// Runs the app. The exercises are in plans.js, the moving stickmen in stick.js, the morning reminders in remind.js.
//
// A workout is { id, name, items, days (0 = Monday), remind ('08:00' or ''), since (when its days were set) }.
// A line in it is { k (its own key), ex, sets, reps, r, w }: reps = the goal (0 = until you need a rest), r and w = the reps
// and plates for next time. They go up and down with you, so what you see in a workout is always what you will do.
// Stepper and bag count in minutes: { k, ex, sets, mins }.

const KEY = 'stick-v3', DAY = 86400000, EX = Object.assign(Object.create(null), EXERCISES, CARDIO);
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const app = document.getElementById('app');
const fresh = () => ({ v: 3, workouts: [], draft: null, own: [], log: [], active: null, notes: {}, body: [], plateKg: 4.5, plates: 15, sound: true, rest: 0, morning: '08:00', told: '', toldAt: 0, greeted: false, stretched: 5 });

let S = fresh();      // everything that is saved, filled in at the bottom of this file
let view = 'home';    // home, exercises, progress, settings, edit, pick, paste, train, finished, install
let sheet = null;     // the panel that slides up: { name, ... }
let shown = '';       // the panel already on screen, so it only slides up once
let slidAt = 0;       // when it slid up. Taps in the first moment do not count, so a double tap on Done is safe
let opened = '';      // the workout on the edit page. 'new' = the one you are making
let picking = null;   // choosing exercises: { chosen } for a workout, { chosen, extra } or { swap } while training
let filter = 'all', search = '', pasted = '', pasteOwn = false, month = 0, lastDone = null;

/* ---------- Saving ---------- */

const limit = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const num = (v, lo, hi, other) => Number.isFinite(Number(v)) && v !== null && v !== '' ? limit(Number(v), lo, hi) : other;
const int = (v, lo, hi, other) => Math.round(num(v, lo, hi, other));
const list = v => Array.isArray(v) ? v : [];
const words = (v, max, other) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max) || other;
const newKey = () => 'k' + Math.random().toString(36).slice(2, 10);
const isKey = v => typeof v === 'string' && /^[a-z0-9]{1,20}$/i.test(v);
const isClock = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

// Exercises of your own, next to the ones in plans.js. gone = deleted, but still known for what you did with it.
let NAMES = null;
const ownId = name => 'own' + [...bare(name).join(' ')].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7).toString(36); // the same name gives the same exercise, also on another phone
const tidyOwn = o => o && words(o.name, 40, '') && /[a-z0-9]/i.test(o.name) ? { id: ownId(words(o.name, 40, '')), name: words(o.name, 40, ''), kind: ['plates', 'body', 'time'].includes(o.kind) ? o.kind : 'body', ...(o.gone ? { gone: true } : {}) } : null;
function learn(own) {
  for (const o of own) EX[o.id] = { name: o.name, group: 'own', own: true, gone: o.gone, body: o.kind === 'body', time: o.kind === 'time', start: 2, sets: 1, mins: 5, gear: '', feel: 'Your own exercise', cues: [], how: [], care: '', like: [], aka: [] };
  NAMES = null;
}
function keepOwn(o) {
  const at = S.own.findIndex(x => x.id === o.id);
  if (at < 0) S.own.push(o); else if (S.own[at].gone) S.own[at] = o;
  learn(S.own); return o.id;
}
function tidyItem(x) {
  const e = x && EX[x.ex];
  if (!e) return null;
  const k = isKey(x.k) ? x.k : newKey();
  if (e.time) return { k, ex: x.ex, sets: int(x.sets, 1, 12, 1), mins: int(x.mins, 1, 90, e.mins) };
  const reps = int(x.reps, 0, 50, 10);
  return { k, ex: x.ex, sets: int(x.sets, 1, 6, 3), reps, r: int(x.r, 1, 99, reps || 10), w: e.body ? 0 : int(x.w, 1, 40, e.start) };
}
function tidyWorkout(w) {
  if (!w || typeof w !== 'object') return null;
  return { id: isKey(w.id) && w.id !== 'new' ? w.id : newKey(), name: words(w.name, 30, ''), items: list(w.items).map(tidyItem).filter(Boolean).slice(0, 25),
    days: [...new Set(list(w.days).filter(d => Number.isInteger(d) && d >= 0 && d < 7))].sort(), remind: REMINDERS && isClock(w.remind) ? w.remind : '', since: num(w.since, 0, 1e14, 0) };
}
function tidyDone(x) {
  if (!x || !EX[x.ex]) return null;
  if (EX[x.ex].time) return { ex: x.ex, sets: int(x.sets, 1, 12, 1), mins: int(x.mins, 1, 600, 1) };
  return { ex: x.ex, sets: int(x.sets, 1, 9, 1), w: int(x.w, 0, 99, 0), r: int(x.r, 0, 999, 0), feel: ['easy', 'hard'].includes(x.feel) ? x.feel : 'good', ...(x.max ? { max: true } : {}) };
}
// Stretches that fit the rest of the workout.
function cooldown(items) {
  const has = (...l) => items.some(x => l.includes(EX[x.ex].group)), up = has('chest', 'back', 'shoulders', 'biceps', 'triceps');
  return COOLDOWN[!has('legs', 'abs') && up ? 'upper' : up ? 'full' : 'lower'].map(ex => ({ k: newKey(), ex, sets: 1, mins: 1 }));
}
const wrap = items => [{ k: newKey(), ex: 'bag', sets: 2, mins: 2 }, ...items, ...cooldown(items)];
// Once, for workouts from before: the stepper broke. The bag goes first, the stretches last. (early = one version put stretches first.)
function bagFirst(items, early) {
  let rest = items.filter(x => x.ex !== 'stepper'), had = rest.length < items.length;
  while (early && rest.length > 1 && EX[rest[0].ex].group === 'stretch') { rest = rest.slice(1); had = true; }
  if (!had) return items;
  if (rest.every(x => EX[x.ex].time)) return rest.some(x => x.ex === 'bag') ? rest : items.map(x => x.ex === 'stepper' ? { ...x, ex: 'march' } : x);
  const bag = rest.find(x => x.ex === 'bag'), l = wrap(rest.filter(x => x !== bag && EX[x.ex].group !== 'stretch'));
  return bag ? [bag, ...l.slice(1)] : l;
}
// Once: what does not fit the machine makes room for what does. Already in the workout? Then it just goes.
function fitMachine(items, other = REPLACED) {
  const has = new Set(items.map(x => x.ex));
  return items.flatMap(x => { const ex = other[x.ex]; if (!ex) return [x]; if (has.has(ex)) return []; has.add(ex); return [{ ...newItem(ex, x.sets, x.reps), k: x.k }]; });
}
// Makes any saved or pasted data safe to use, also after the app itself has changed.
function tidy(raw) {
  const s = fresh(), a = raw.active;
  s.plateKg = num(raw.plateKg, .5, 50, 4.5); s.plates = int(raw.plates, 1, 40, 15); s.sound = raw.sound !== false;
  s.rest = int(raw.rest, -1, 600, 0); s.morning = isClock(raw.morning) ? raw.morning : '08:00';
  s.told = typeof raw.told === 'string' ? raw.told : ''; s.toldAt = num(raw.toldAt, 0, 1e14, 0); s.greeted = raw.greeted === true;
  s.own = list(raw.own).map(tidyOwn).filter(Boolean); learn(s.own);
  s.workouts = list(raw.workouts).map(tidyWorkout).filter(w => w && w.items.length).slice(0, 60);
  for (const w of s.workouts) w.name = w.name || nameFor(w.items);
  s.draft = raw.draft ? tidyWorkout(raw.draft) : null;
  if (!(raw.stretched >= 2)) for (const w of [...s.workouts, s.draft]) if (w) w.items = bagFirst(w.items, raw.stretched === true);
  if (!(raw.stretched >= 4)) for (const w of [...s.workouts, s.draft]) if (w) w.items = fitMachine(w.items);
  if (!(raw.stretched >= 5)) for (const w of [...s.workouts, s.draft]) if (w) w.items = fitMachine(w.items, EASIER);
  for (const [ex, t] of Object.entries(raw.notes || {})) if (EX[ex] && words(t, 80, '')) s.notes[ex] = words(t, 80, '');
  s.body = list(raw.body).map(b => ({ at: num(b && b.at, 0, 1e14, 0), kg: num(b && b.kg, 20, 400, 0) })).filter(b => b.at && b.kg);
  s.log = list(raw.log).map(l => ({ at: num(l && l.at, 0, 1e14, 0), id: l && isKey(l.id) ? l.id : '', name: words(l && l.name, 30, 'Workout'), mins: num(l && l.mins, 0, 600, 0), items: list(l && l.items).map(tidyDone).filter(Boolean) })).filter(l => l.items.length).sort((p, q) => p.at - q.at);
  if (a && list(a.steps).length && a.steps[a.i] && a.steps.every(x => x && EX[x.ex] && x.sets > 0 && list(x.was).length === 2)) s.active = a;
  return s;
}
// Version 2 worked with plans. Their days become workouts of your own.
function fromV2(o) {
  const now = (ex, reps) => { const t = (o.now || {})[ex]; return t && (t[reps] || t[t.last]) || {}; };
  return tidy({ ...o, active: null, workouts: list(o.mine).flatMap(p => list(p.days).map(d => ({ name: p.days.length > 1 ? d.name : p.name, items: [
    ...(p.warmup ? [{ ex: 'stepper', mins: p.warmup }] : []), ...list(d.items).map(([ex, sets, reps]) => ({ ...now(ex, reps), ex, sets, reps })), ...(p.cardio ? [{ ex: 'bag', mins: p.cardio }] : [])] }))) });
}
function load() {
  let text = null;
  try {
    text = localStorage.getItem(KEY);
    const raw = JSON.parse(text), old = text ? null : JSON.parse(localStorage.getItem('workout-v2'));
    if (raw && raw.v === 3) return tidy(raw);
    if (old && old.v === 2) return fromV2(old);
  } catch { try { if (text) localStorage.setItem(KEY + '-unreadable', text); } catch {} } // never throw away what cannot be read
  return fresh();
}
function keep() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { say('Your phone would not save this. Free up some space.'); }
}
function save() { keep(); REMIND.tell(); }

/* ---------- Words and numbers ---------- */

const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const many = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
const and = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
const low = s => s.charAt(0).toLowerCase() + s.slice(1);
const kg = w => Number((w * S.plateKg).toFixed(1)) + ' kg';
const title = id => esc(EX[id].name) + (EX[id].note ? ', ' + EX[id].note.toLowerCase() : '');
const load1 = (ex, w) => EX[ex].body || EX[ex].time ? '' : ', ' + many(w, 'plate');
// For a line of a workout and for something you did. 0 reps as the goal means: until you need a rest.
const amount = x => EX[x.ex].time ? (x.sets > 1 ? `${x.sets} × ` : '') + x.mins + ' min' : x.reps === 0 ? `${many(x.sets, 'set')} until rest` : `${x.sets} × ${x.r}`;
const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const midnight = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const daysAgo = t => Math.round((midnight(Date.now()) - midnight(t)) / DAY);
const wday = t => (new Date(t).getDay() + 6) % 7;
const dateText = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const timeText = t => new Date(2000, 0, 1, ...t.split(':')).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const daysText = d => !d.length ? 'Any day' : d.length === 7 ? 'Every day' : d.length === 1 ? WEEK[d[0]] : d.map(n => WEEK[n].slice(0, 3)).join(', ');
const inDays = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'on ' + WEEK[(wday(Date.now()) + n) % 7];

/* ---------- Your workouts and their days ---------- */

const byId = id => S.workouts.find(w => w.id === id);
const cur = () => opened === 'new' ? S.draft : byId(opened);
const inOrder = () => S.workouts.slice().sort((a, b) => (a.days[0] ?? 9) - (b.days[0] ?? 9)); // like your week: Monday first, no fixed day last
const planned = day => inOrder().filter(w => w.days.includes(day));
const doneToday = w => S.log.some(l => l.id === w.id && daysAgo(l.at) === 0);
const daysTo = w => w.days.length ? Math.min(...w.days.map(d => (d - wday(Date.now()) + 7) % 7 || (doneToday(w) ? 7 : 0))) : Infinity;
const upNext = () => S.workouts.filter(w => daysTo(w) > 0 && w.days.length).sort((a, b) => daysTo(a) - daysTo(b))[0];
function missed() { // planned yesterday or the day before, and not done since
  for (const back of [1, 2]) {
    const from = midnight(Date.now() - back * DAY), before = midnight(from - DAY / 2), early = x => x.days.includes(wday(before)) ? from : before; // a day early counts too
    const w = planned(wday(from)).find(x => x.since < from && daysTo(x) > 0 && !S.log.some(l => l.id === x.id && l.at >= early(x)));
    if (w) return { w, back };
  }
  return null;
}
function weeksInRow() {
  const weeks = new Set(S.log.map(l => Math.floor((daysAgo(l.at) + 6 - wday(Date.now())) / 7)));
  let n = 0;
  for (let i = weeks.has(0) ? 0 : 1; weeks.has(i); i++) n++;
  return n;
}
const restFor = ex => S.rest < 0 ? 0 : S.rest || (EX[ex].big ? 120 : 75);
function minutes(items) {
  const secs = items.reduce((t, x) => t + (EX[x.ex].time ? x.sets * x.mins * 60 + (x.sets - 1) * 60 : x.sets * ((EX[x.ex].each ? 80 : 45) + (restFor(x.ex) || 60))), 0);
  return Math.max(5, Math.round(secs / 300) * 5);
}
const aboutIt = w => `${many(w.items.length, 'exercise')}, about ${minutes(w.items)} min`;

// The name it gets when you do not think of one.
function nameFor(items) {
  const g = [...new Set(items.map(x => EX[x.ex].group))].filter(x => !['cardio', 'own', 'stretch'].includes(x)), only = (...l) => g.every(x => l.includes(x));
  if (!g.length) return items.some(x => EX[x.ex].group === 'cardio') ? 'Cardio' : 'My workout';
  if (g.length === 1) return { legs: 'Leg day', biceps: 'Arms', triceps: 'Arms' }[g[0]] || GROUPS.find(x => x[0] === g[0])[1];
  return only('biceps', 'triceps') ? 'Arms' : only('chest', 'shoulders', 'triceps') ? 'Push day' : g.includes('back') && only('back', 'biceps', 'shoulders') ? 'Pull day' : only('legs', 'abs') ? 'Lower body' : g.includes('legs') ? 'Full body' : 'Upper body';
}
function freeName(name, not) {
  const taken = n => S.workouts.some(w => w.id !== not && w.name.toLowerCase() === n.toLowerCase());
  let n = 1, out = name;
  while (taken(out)) out = name.slice(0, 27) + ' ' + ++n;
  return out;
}
// The same big muscles two days in a row: say so, but let him.
function tooClose(w) {
  const big = x => [...new Set(x.items.map(i => EX[i.ex].group))].filter(g => ['chest', 'back', 'shoulders', 'legs'].includes(g)), mine = big(w);
  for (const o of [w, ...S.workouts.filter(x => x.id !== w.id)]) {
    const both = big(o).filter(g => mine.includes(g));
    if (both.length) for (const d of w.days) for (const n of [(d + 1) % 7, (d + 6) % 7]) if (o.days.includes(n)) return `Your ${and(both)} would get work on ${and((n === (d + 1) % 7 ? [d, n] : [n, d]).map(x => WEEK[x]))}. With a day in between they grow better.`;
  }
  return '';
}

/* ---------- How much, and how it gets harder ---------- */

function lastTime(ex) {
  for (let i = S.log.length - 1; i >= 0; i--) { const it = S.log[i].items.find(x => x.ex === ex); if (it) return it; }
  return null;
}
// What to start an exercise with: what you use for it in another workout, else what you did last, else a careful first guess.
function known(ex, reps) {
  const was = S.workouts.flatMap(w => w.items).filter(x => x.ex === ex), same = was.find(x => x.reps === reps), any = was[0] || lastTime(ex);
  if (same) return { w: same.w, r: same.r };
  if (EX[ex].body) return { w: 0, r: reps || 10 };
  if (any) return reps ? { w: limit(Math.floor(any.w * (30 + any.r) / (30 + reps) + .3), 1, S.plates), r: reps } : { w: any.w, r: any.r };
  return { w: Math.min(EX[ex].start, S.plates), r: reps || 10 };
}
const newItem = (ex, sets = 3, reps = 10) => EX[ex].time ? { k: newKey(), ex, sets: EX[ex].sets, mins: EX[ex].mins } : { k: newKey(), ex, sets, reps, ...known(ex, reps) };

// "Too easy": two more reps. Once one plate more is within reach: that plate, with fewer reps.
// A plate is a big jump when the weight is small, so light exercises climb higher in reps first.
const repsWith = (to, w, r) => Math.round(30 * (w / to * (1 + r / 30) - 1) * 10) / 10; // about how many reps with another weight
function harder({ ex, reps, w, r }) {
  if (EX[ex].body) return { w: 0, r: Math.min(99, r + 2) };
  const reach = repsWith(w + 1, w, r + 5);
  return w < S.plates && (r >= 20 || reach >= reps - 2.5) ? { w: w + 1, r: Math.max(5, reps - 2) } : { w, r: Math.min(99, r + 2) };
}
function easier({ ex, reps, w, r }) {
  return EX[ex].body || w <= 1 || r > reps - 2 ? { w, r: Math.max(3, r - 2) } : { w: w - 1, r: reps };
}
// After going until rest: one plate more once that still gives about 8 reps, one less if it was very heavy.
function afterRest({ ex, w, r }) {
  if (EX[ex].body) return { w, r };
  const more = repsWith(w + 1, w, r);
  if (w < S.plates && (r >= 25 || more >= 7.5)) return { w: w + 1, r: Math.max(8, Math.round(more)) };
  return w > 1 && r < 6 ? { w: w - 1, r: limit(Math.round(repsWith(w - 1, w, r)), 6, 15) } : { w, r };
}
const changeText = (s, to) => s.reps === 0 ? EX[s.ex].body ? `beat ${to.r} reps` : many(to.w, 'plate') : to.w !== s.w ? `${many(to.w, 'plate')}, ${to.r} reps` : `${to.r} reps`;
const score = x => EX[x.ex].body ? x.r : x.w * (1 + x.r / 30);
const bestOf = (ex, log = S.log) => log.flatMap(l => l.items.filter(x => x.ex === ex).map(x => ({ ...x, at: l.at }))).reduce((a, b) => !a || score(b) > score(a) ? b : a, null);

/* ---------- Workouts as text, to and from the chat ---------- */

const chatName = id => EX[id].name + (EX[id].note ? ` (${EX[id].note.toLowerCase()})` : '');
const workoutText = w => `${w.name} (${w.days.map(d => WEEK[d]).join(', ') || 'any day'})\n` + w.items.map(x => `- ${chatName(x.ex)} ` + (EX[x.ex].time ? (x.sets > 1 ? x.sets + 'x' : '') + x.mins + ' min' : `${x.sets}x${x.reps ? x.r : ' max'}${load1(x.ex, x.w)}`)).join('\n') + '\n';
function resultsText() {
  const feel = { easy: ', too easy', hard: ', too hard', good: '' }, b = S.body[S.body.length - 1];
  return `One plate is ${S.plateKg} kg, the machine has ${S.plates}.${b ? ` I weigh ${b.kg} kg.` : ''}\n\nMY WORKOUTS\n\n${inOrder().map(workoutText).join('\n') || 'None yet.\n'}\nWHAT I DID\n`
    + (S.log.slice(-10).map(l => `\n${dateText(l.at)}, ${l.name}, ${l.mins} min\n` + l.items.map(x => `- ${chatName(x.ex)} ` + (x.mins ? (x.sets > 1 ? x.sets + 'x' : '') + x.mins + ' min' : `${x.sets}x${x.r}${load1(x.ex, x.w)}${x.max ? ', until rest' : feel[x.feel]}`)).join('\n') + '\n').join('') || '\nNothing yet.\n');
}
const bare = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(w => w.length > 3 ? w.replace(/s$/, '') : w);
const names = () => NAMES = NAMES || Object.entries(EX).filter(([id, e]) => !e.own || S.own.some(o => o.id === id && !o.gone)).flatMap(([id, e]) => [e.name, `${e.name} ${e.note || ''}`, `${e.note || ''} ${e.name}`, ...e.aka].map(n => [id, bare(n)]));
function findExercise(text) {
  const t = bare(text), same = names().find(([, n]) => n.join() === t.join());
  if (same) return same[0];
  let best = null, top = .49;
  for (const [id, n] of names()) {
    const both = n.filter(w => t.includes(w)).length, s = both / (new Set([...n, ...t]).size);
    if (s > top) { top = s; best = id; }
  }
  return best;
}
const UNTIL = /\b(?:to failure|(?:un)?til (?:you need (?:a |to )?)?(?:rest|failure|fail)|max(?:imum)?(?: reps)?|amrap|as many(?: reps)? as (?:you can|possible))\b/gi;
const ONEDAY = '(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)s?';
const SOMEDAYS = new RegExp(`(?:\\b(?:on|every) )?\\b${ONEDAY}\\b(?:(?: ?[,&+/] ?(?:and )?| and | )${ONEDAY}\\b)*`, 'gi');
const DAYLIST = new RegExp(`^(?:(?:any|every) ?day|daily|(?:(?:on|every) )?${ONEDAY}(?:(?: ?[,&+/] ?(?:and )?| and | )${ONEDAY})*)$`, 'i');
const daysIn = s => /\b(?:every ?day|daily)\b/i.test(s) ? [0, 1, 2, 3, 4, 5, 6] : [...new Set((s.match(new RegExp(`\\b${ONEDAY}\\b`, 'gi')) || []).map(d => ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'].indexOf(d.slice(0, 2).toLowerCase())))].sort();
const BULLET = /^\s*(?:[-•–·*+]|\d+[.)])\s+/, LIFT = /\d ?[x×] ?(?:\d|max)|\d+ ?min|\d+ sets/i;
// "Warm-up: 5 min" or "Cardio after: 10 min on the stepper". Null when it is about something else, like a cardio bike.
function readExtra(part) {
  const m = part.trim().match(/^(warm.?up|cool.?down|cardio)\b(\D*)(?:(\d+) ?[x×] ?)?(\d+) ?min(?:ute)?s?\b(.*)$/i);
  if (!m) return null;
  const other = (m[2] + ' ' + m[5]).replace(/\b(?:after|before|first|last|at|the|end|on|with|light|easy|of|for|about|then)\b|[^a-z0-9]+/gi, ' ').trim(), ex = other ? findExercise(other) : /^cool/i.test(m[1]) ? 'toetouch' : 'bag';
  return ex && EX[ex].time ? { first: /^warm/i.test(m[1]), it: { ex, sets: int(m[3], 1, 12, 1), mins: int(m[4], 1, 90, 5) } } : null;
}
function readWorkouts(text, takeOwn) {
  const out = [], missed = [], own = [], lines = text.split(/^what i did$/im)[0].split(/\r?\n/);
  const mine = (name, kind) => { const o = takeOwn && tidyOwn({ name: name.replace(/^[\s:,\-–]+|[\s:,\-–]+$/g, ''), kind }); if (!o) return null; if (!S.own.some(x => x.id === o.id && !x.gone)) { own.push(o); learn([o]); } return o.id; };
  let now = null, before = null, after = null;
  const head = (name, days) => out.push(now = { name, days, items: [] });
  const add = it => { if (!now) head('', []); now.items.push(it); };
  const addTime = (ex, sets, mins, line) => ex && EX[ex].time ? add({ ex, sets: int(sets, 1, 12, 1), mins: int(mins, 1, 90, 5) }) : missed.push(line);
  const addReps = (ex, sets, n, w, line) => { const reps = +n ? limit(+n, 1, 50) : 0; if (ex && !EX[ex].time) add({ ex, sets: limit(+sets, 1, 6), reps, ...known(ex, reps), ...(w && !EX[ex].body ? { w: limit(w, 1, S.plates), r: reps || 10 } : {}) }); else missed.push(line); };
  lines.forEach((raw, i) => {
    const plain = raw.trim().replace(/^(?:#{1,6}|>)\s+/, '').replace(BULLET, '').replace(/^(\*\*|__)(.*?)\1/, '$2').trim(), bullet = BULLET.test(raw);
    if (!plain) return;
    // First the way this app writes it. Then a name can be anything, also "Cardio 2" or "Sunday pump".
    const titled = plain.match(/^(.*?)[\s:*_]*\(([^()]+)\)[\s:*_]*$/);
    if (titled && DAYLIST.test(titled[2].trim())) { head(titled[1], daysIn(titled[2])); return; }
    const extra = plain.split(/[,;+]| and /).map(readExtra); // in a list it is for that workout, on a line of its own for all of them
    if (extra.every(Boolean)) { for (const { first, it } of extra) if (bullet && now) add(it); else if (first) before = it; else after = it; return; }
    const block = !bullet && !(lines[i - 1] || '').trim() && (l => BULLET.test(l) && LIFT.test(l))(lines.slice(i + 1).find(l => l.trim()) || ''); // stands on top of a list with exercises
    const t = plain.match(/^(.+?) (?:(\d+)x)?(\d+) min$/), p = !t && plain.match(/^(.+?) (\d+)x(\d+| max)(?:, (\d+) plates?)?$/), name1 = (t || p || [])[1], ex1 = name1 && findExercise(name1);
    const asWritten = ex => { if (t) addTime(ex || mine(name1, 'time'), t[2], t[3], plain); else addReps(ex || mine(name1, p[4] ? 'plates' : 'body'), p[2], p[3], +p[4], plain); };
    if (ex1) { asWritten(ex1); return; }
    const named1 = name1 && !/^rest(?:\W|between|after|for|about|times?|sets?|each|exercises?|the)*$/i.test(name1);
    // Then all the other ways somebody could write it
    const line = plain.replace(/[*_`#>|]/g, ' ').replace(/\s+/g, ' ').replace(/(\d) ?[x×] ?/gi, '$1 x ').replace(UNTIL, 'max').trim();
    if (!line || /^plan(?: name)?\s*[:\-]|\d\s*(?:days|times|workouts|x)\s*(?:a|per)\s*week|^rest\b/i.test(line) && !named1) return;
    const time = line.match(/(?:(\d+)\s*(?:x|×|rounds?|sets?)\s*(?:of\s*)?)?(\d+)\s*min/i);
    if (time) {
      const said = line.slice(0, time.index).replace(/[:,\-–]+\s*$/, ''), rest = line.slice(time.index + time[0].length).replace(/^(?:utes?)?\s*(?:of|on)?(?: the)?/i, ''), ex = findExercise(said) || findExercise(rest);
      if (ex && EX[ex].time || !block && !named1) { addTime(ex || mine(said.trim() || rest, 'time'), time[1], time[2], line); return; }
    }
    if (named1 && !block) { asWritten(null); return; }
    const m = !time && line.match(/(\d+)\s*(?:x|×|sets?\s*(?:of|x|×|,)?)\s*(\d+|max)(?:\s*(?:-|–|to)\s*\d+)?/i);
    if (m) {
      const rest = line.slice(m.index + m[0].length), said = line.slice(0, m.index).replace(/[:,\-–]+\s*$/, ''), ex = findExercise(said || rest) || mine(said || rest.replace(/^\s*(?:of|on)\b/i, ''), /\bkg\b|plates?\b|\bpin\b/i.test(rest) ? 'plates' : 'body');
      const plates = rest.match(/(\d+)\s*plates?/i) || rest.match(/(?:pin|plates?)\s*(?:at|in|on|:)?\s*(\d+)/i), kilos = rest.match(/(\d+(?:[.,]\d+)?)\s*kg/i);
      addReps(ex, m[1], m[2], plates ? +plates[1] : kilos ? Math.round(parseFloat(kilos[1].replace(',', '.')) / S.plateKg) : 0, line);
      return;
    }
    const found = line.match(SOMEDAYS), name = line.replace(SOMEDAYS, ' ').replace(/\b(?:every ?day|daily)\b/i, ' ').replace(/[\s,~(\-–:]*(?:about )?\d+ ?min(?:ute)?s?\)?$/i, '').replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/^[\s:,\-–]+|[\s:,(\-–]+$/g, '').replace(/\s+/g, ' ');
    if (/[.!?]$/.test(line) || !block && /^(tip|note|start|keep)\b/i.test(line) || name.length > 30 && !found) return;
    head(name, daysIn(line));
  });
  const workouts = out.filter(w => w.items.length).slice(0, 14);
  for (const w of workouts) {
    if (before && !EX[w.items[0].ex].time) w.items.unshift({ ...before });
    if (after && !EX[w.items[w.items.length - 1].ex].time) w.items.push({ ...after });
    w.name = w.name || nameFor(w.items);
  }
  return { workouts: workouts.map(tidyWorkout), missed, own };
}
const sameName = w => S.workouts.find(x => x.name.toLowerCase() === w.name.toLowerCase());
const usualTime = () => S.workouts.some(w => w.remind) ? S.morning : ''; // reminders on for one: also on for the next one
function keepPasted(workouts) {
  const had = S.workouts.slice(), used = [];
  for (const w of workouts) {
    const old = had.find(x => !used.includes(x) && x.name.toLowerCase() === w.name.toLowerCase());
    if (old) { used.push(old); Object.assign(old, { items: w.items }, w.days.length ? { days: w.days, since: Date.now() } : {}); }
    else S.workouts.push({ ...w, name: freeName(w.name), since: Date.now(), remind: w.days.length ? usualTime() : '' });
  }
}

/* ---------- Training ---------- */

const step = () => S.active.steps[S.active.i];
const asStep = x => ({ ...x, was: [x.w ?? 0, x.r ?? 0], ticks: 0 }); // was = how it stood in the workout when you began
const itemOf = s => { const w = byId(S.active.id); return w && w.items.find(x => x.k === s.k && x.ex === s.ex); };
// Every change while you train is also changed in the workout itself, so it is still there next time.
function change(to) { const s = step(), it = itemOf(s); Object.assign(s, to); if (it) Object.assign(it, to); }
function begin(id) {
  const w = byId(id);
  S.active = { id, name: w.name, at: Date.now(), i: 0, steps: w.items.map(asStep), from: w.items.map(x => x.k), restEnd: 0, timeEnd: 0 };
  view = 'train';
}
// You can close the training and change the workout itself. What you still have to do goes along.
function follow() {
  const a = S.active, w = a && byId(a.id);
  if (!w) return;
  const at = a.steps[a.i], from = a.from || a.steps.map(s => s.k), now = k => w.items.find(x => x.k === k);
  a.steps = a.steps.filter(s => s.done || !from.includes(s.k) || now(s.k)).concat(w.items.filter(x => !from.includes(x.k)).map(asStep));
  for (const s of a.steps) { const it = !s.done && itemOf(s); if (it) { Object.assign(s, it); s.ticks = Math.min(s.ticks, s.sets); } }
  a.name = w.name; a.from = w.items.map(x => x.k); a.i = a.steps.indexOf(at);
  if (a.i < 0) { a.restEnd = a.timeEnd = 0; a.i = Math.max(0, a.steps.findIndex(s => !s.done && !s.skip)); }
}
function go(at) { // to the next one that is not done, also when you do them in another order
  const a = S.active, n = a.steps.length, next = a.steps.map((_, i) => (a.i + 1 + i) % n).find(i => !a.steps[i].done && !a.steps[i].skip);
  a.restEnd = a.timeEnd = 0;
  if (next === undefined) finish(at); else a.i = next;
}
function visit(i) { const a = S.active; a.i = i; a.restEnd = a.timeEnd = 0; step().skip = false; if (EX[step().ex].time) step().ticks = 0; }
function timeDone(at) { const s = step(); s.done = true; s.did = Math.max(1, s.ticks); sheet = null; go(at); } // a panel about this one has no use any more
function finish(at = Date.now()) {
  const a = S.active, done = a.steps.filter(s => s.done);
  S.active = null; view = 'home';
  if (!done.length) return;
  const items = done.map(s => EX[s.ex].time ? { ex: s.ex, sets: s.did, mins: s.mins } : { ex: s.ex, sets: s.sets, w: s.w, r: s.r, feel: s.feel, ...(s.reps ? {} : { max: true }) });
  const best = items.filter(x => { const old = !EX[x.ex].time && bestOf(x.ex); return old && score(x) > score(old); });
  lastDone = { at: a.at, id: a.id, name: a.name, mins: limit(Math.round((at - a.at) / 60000), 1, 240), items };
  S.log.push(lastDone); S.log.sort((p, q) => p.at - q.at);
  lastDone = { ...lastDone, best, changed: done.filter(s => s.to && s.feel !== 'good') };
  view = 'finished';
}

/* ---------- Sound, and a screen that stays on ---------- */

let audio = null, awake = null;
function wakeAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient'; // leaves your music playing
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state !== 'running') audio.resume();
  } catch {}
}
function beep() {
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  if (!S.sound || !audio) return;
  try {
    [0, .22, .44].forEach((d, n) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
      o.frequency.value = n === 2 ? 1175 : 880;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .18);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .2);
    });
  } catch {}
}
async function keepAwake() {
  try {
    if (view === 'train' && !awake && navigator.wakeLock && document.visibilityState === 'visible') {
      awake = await navigator.wakeLock.request('screen');
      awake.addEventListener('release', () => { awake = null; });
    } else if (view !== 'train' && awake) await awake.release();
  } catch { awake = null; }
}

/* ---------- Building blocks ---------- */

const btn = (act, text, cls = 'second', arg = '') => `<button class="${cls}" data-act="${act}" data-arg="${arg}">${text}</button>`;
const ICONS = {
  home: '<path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12"/>', plus: '<path d="M12 5v14M5 12h14"/>', play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
  exercises: '<circle cx="12" cy="4.5" r="2.3"/><path d="M12 8v6M6 10h12M12 14l-4 6.5M12 14l4 6.5"/>', progress: '<path d="M4 19V5M4 19h16M8 15l3.5-4 3 2.5L20 7"/>',
  settings: '<path d="M4 7h8M18 7h2M4 17h2M12 17h8"/><circle cx="15" cy="7" r="2.6"/><circle cx="9" cy="17" r="2.6"/>', grip: '<path d="M5 8.5h14M5 15.5h14"/>',
  share: '<path d="M12 15V4M8.5 7 12 3.5 15.5 7M7 11H5.5v9.5h13V11H17"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>', add: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const TABS = [['home', 'Workouts'], ['exercises', 'Exercises'], ['new', 'New workout'], ['progress', 'Progress'], ['settings', 'Settings']];
const tabs = () => `<nav class="tabs">${TABS.map(([v, t]) => v === 'new' ? `<button class="plus" data-act="new" data-arg="" aria-label="${t}">${icon('plus')}</button>` : `<button data-act="tab" data-arg="${v}" ${view === v ? 'class="on" aria-current="page"' : ''}>${icon(v)}${t}</button>`).join('')}</nav>`;
const letters = id => `<b>${esc(EX[id].name.split(' ').slice(0, 2).map(w => w[0]).join('').toUpperCase())}</b>`;
const still = id => EX[id].own ? `<span class="mine" aria-hidden="true">${letters(id)}</span>` : `<canvas class="fig still" data-ex="${id}" aria-hidden="true"></canvas>`;
const named = id => esc(EX[id].name) + (EX[id].note ? ` <i>${EX[id].note}</i>` : '');
const line = (id, sub, act, arg, end = '') => `<button class="line" data-act="${act}" data-arg="${arg}">${still(id)}<span><b>${named(id)}</b><small>${sub}</small></span>${end}</button>`;
const how2 = x => amount(x) + load1(x.ex, x.w);
const strip = items => `<span class="strip">${items.slice(0, 6).map(x => still(x.ex)).join('')}${items.length > 6 ? `<em>+${items.length - 6}</em>` : ''}</span>`;
const stage = (id, pin, extra = '', cls = '') => EX[id].own ? `<div class="stage mine ${cls}">${letters(id)}${extra}</div>` : `<div class="stage ${cls}"><canvas class="fig" data-ex="${id}" data-pin="${pin || 1}" data-plates="${S.plates}" role="img" aria-label="Moving stickman: ${esc(EX[id].name)}. ${esc(EX[id].how.join(' '))}"></canvas><span class="cue" data-cues="${EX[id].cues.join('|')}" aria-hidden="true"></span>${extra}</div>`;
const dial = (key, name, value, sub, lo, hi) => `<div class="dial"><button data-act="${key}" data-arg="-1" aria-label="Less: ${name}" ${value <= lo ? 'disabled' : ''}>−</button><div><span>${name}</span><b>${value}</b><span>${sub}</span></div><button data-act="${key}" data-arg="1" aria-label="More: ${name}" ${value >= hi ? 'disabled' : ''}>+</button></div>`;
const maxBox = sub => `<div class="dial max"><div><span>Reps</span><b>Max</b><span>${sub}</span></div></div>`;
const chips = (act, options, on) => `<div class="chips">${options.map(([v, t]) => `<button data-act="${act}" data-arg="${v}" ${String(v) === String(on) ? 'class="on" aria-pressed="true"' : ''}>${t}</button>`).join('')}</div>`;
const toggle = (act, on, text, sub = '', arg = '') => `<button class="toggle" role="switch" aria-checked="${!!on}" data-act="${act}" data-arg="${arg}"><span><b>${text}</b>${sub ? `<small>${sub}</small>` : ''}</span><i></i></button>`;
const each = ex => EX[ex].each ? 'each ' + EX[ex].each : 'each set';

function weekStrip() {
  const now = Date.now(), t = wday(now), done = new Set(S.log.map(l => daysAgo(l.at)));
  return `<div class="week">${WEEK.map((n, d) => {
    const ago = t - d, did = done.has(ago), plan = planned(d).filter(w => ago <= 0 || w.since < midnight(now - ago * DAY) + DAY);
    return `<span class="${did ? 'done' : plan.length ? ago > 0 ? 'gone' : 'plan' : ''} ${ago ? '' : 'today'}" role="img" aria-label="${n}: ${did ? 'done' : plan.length ? and(plan.map(w => esc(w.name))) : 'free'}"><small>${n[0]}</small><b>${did ? '✓' : new Date(midnight(now) - ago * DAY + DAY / 2).getDate()}</b></span>`;
  }).join('')}</div>`;
}
const SETUP = { install: 'Works once the app is on your Home Screen.', never: 'Starts working once the app is on your phone.', off: 'Notifications are blocked. Turn them on for this app in your phone\'s Settings.', ask: 'Tap Allow when your phone asks. No question? Switch this off and on again.', trouble: 'Could not reach the reminder service. It tries again when you open the app.', on: '' };
function remindText(w) {
  if (!w.days.length) return 'Pick a day first.';
  return !w.remind ? 'On the days you train.' : `At ${timeText(w.remind)}, ${w.days.length === 7 ? 'every day' : 'on ' + and(w.days.map(d => WEEK[d]))}.` + (SETUP[REMIND.state()] ? `<br><em>${SETUP[REMIND.state()]}</em>` : '');
}

// One line over your last workouts. Drag over it to see each one.
function chart(points, name) {
  const p = points.slice(-20), W = 320, H = 132, lo = Math.min(...p.map(x => x.v)), hi = Math.max(...p.map(x => x.v)), pad = Math.max(1, (hi - lo) * .15), a = lo - pad, b = hi + pad;
  const x = i => p.length < 2 ? W / 2 : 14 + i * (W - 28) / (p.length - 1), y = v => 12 + (b - v) * (H - 24) / (b - a), last = p.length - 1;
  return `<figure class="chart" data-points="${esc(JSON.stringify(p.map((q, i) => [Math.round(x(i)), Math.round(y(q.v)), q.text])))}"><figcaption>${esc(p[last].text)}</figcaption>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${name}: from ${esc(p[0].text)} to ${esc(p[last].text)}"><path class="grid" d="M0 ${y(lo)}H${W}M0 ${y(hi)}H${W}"/>${p.length > 1 ? `<path class="run" d="M${p.map((q, i) => x(i).toFixed(1) + ' ' + y(q.v).toFixed(1)).join('L')}"/>` : ''}${p.length <= 12 ? p.map((q, i) => `<circle cx="${x(i)}" cy="${y(q.v)}" r="3.5"/>`).join('') : ''}<circle class="at" cx="${x(last)}" cy="${y(p[last].v)}" r="6"/></svg></figure>`;
}
const spark = p => { const lo = Math.min(...p), hi = Math.max(...p), y = v => hi === lo ? 14 : 24 - (v - lo) / (hi - lo) * 20; return `<svg class="spark" viewBox="0 0 64 28" aria-hidden="true">${p.length > 1 ? `<path d="M${p.map((v, i) => (4 + i * 56 / (p.length - 1)).toFixed(1) + ' ' + y(v).toFixed(1)).join('L')}"/>` : ''}<circle cx="${p.length > 1 ? 60 : 32}" cy="${y(p[p.length - 1])}" r="3.5"/></svg>`; };
const setText = x => EX[x.ex].body ? `${x.r} reps` : `${many(x.w, 'plate')}, ${x.r} reps`;
const story = ex => S.log.flatMap(l => l.items.filter(x => x.ex === ex).map(x => ({ ...x, at: l.at })));

function monthGrid() {
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth() - month, 1), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(), today = midnight(now), done = new Set(S.log.map(l => midnight(l.at)));
  const cells = Array.from({ length: n }, (_, i) => { const t = new Date(first.getFullYear(), first.getMonth(), i + 1).getTime(); return `<i class="${done.has(t) ? 'done' : t >= today && planned(wday(t)).length ? 'plan' : ''} ${t === today ? 'today' : ''}">${i + 1}</i>`; });
  const did = [...done].filter(t => t >= first.getTime() && t < new Date(first.getFullYear(), first.getMonth() + 1, 1).getTime()).length;
  return `<div class="card"><div class="title first"><h2>${first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><span class="arrows"><button data-act="month" data-arg="1" aria-label="Month before">‹</button><button data-act="month" data-arg="-1" aria-label="Month after" ${month ? '' : 'disabled'}>›</button></span></div>
    <div class="month" role="img" aria-label="${many(did, 'day')} trained">${WEEK.map(d => `<small>${d[0]}</small>`).join('')}${'<i></i>'.repeat(wday(first))}${cells.join('')}</div></div>`;
}

/* ---------- Screens ---------- */

const VIEWS = {
  home() {
    const now = Date.now(), a = S.active, today = planned(wday(now)), open = today.filter(w => !doneToday(w)), next = upNext(), late = missed(), did = S.log.some(l => daysAgo(l.at) === 0);
    const top = `<div class="top"><b class="brand">Stick With It</b><span class="dim">${dateText(now)}</span></div>`;
    if (!S.workouts.length && !a) return top + `${stage('squat', 4, '', 'tall')}<div class="mid"><h1>Make your first workout</h1><p class="dim">Pick the exercises, set your weights and your days. After that you only press Start.</p></div>
      <div class="bottom above">${btn('new', '+ New workout', 'big')}${btn('go', 'Paste one from the chat', 'second', 'paste')}</div>`;
    const then = next ? `Next: ${esc(next.name)} ${inDays(daysTo(next))}.` : '';
    const hero = a ? (() => { const n = a.steps.filter(s => s.done).length; return `<section class="card hero"><h2>${esc(a.name)} is not finished</h2><p class="dim">${daysAgo(a.at) ? 'Started ' + dateText(a.at) + '. ' : ''}You did ${n} of ${many(a.steps.length, 'exercise')}.</p>${btn('continue', 'Continue', 'big')}${btn('end', n ? 'End it and save what I did' : 'Stop it')}</section>`; })()
      : open.length ? open.map(w => `<section class="card hero"><p class="label">Today</p><h2>${esc(w.name)}</h2><p class="dim">${aboutIt(w)}</p>${btn('start', 'Start', 'big', w.id)}</section>`).join('')
      : `<section class="card hero"><h2>${did ? 'Done for today' : 'Nothing planned today'}</h2><p class="dim">${did ? 'Good work. Eat, sleep, grow. ' : ''}${then || (did ? '' : S.workouts.some(w => w.days.length) ? '' : 'Pick any workout below, or give them days so the week plans itself.')}</p>${late && !did ? btn('start', `${esc(late.w.name)}, missed ${late.back === 1 ? 'yesterday' : 'on ' + WEEK[wday(now - late.back * DAY)]}<small>Do it now</small>`, 'second go tall', late.w.id) : ''}</section>`;
    return top + weekStrip() + hero + `<h2 class="gap">My workouts</h2>${inOrder().map(w => `<div class="workout"><button data-act="open" data-arg="${w.id}"><b>${esc(w.name)}</b><small>${daysText(w.days)} · ${aboutIt(w)}</small>${strip(w.items)}</button><button class="play" data-act="start" data-arg="${w.id}" aria-label="Start ${esc(w.name)}">${icon('play')}</button></div>`).join('')}
      ${btn('new', '+ New workout', 'second dash')}
      ${REMIND.offer() ? `<div class="card row"><span><b>Put it on your Home Screen</b><small>Then it opens like an app${REMINDERS ? ' and can remind you' : ''}.</small></span>${btn('install', 'Install', 'chip on')}</div>` : ''}`;
  },

  edit() {
    const w = cur(), isNew = opened === 'new', close = tooClose(w);
    const lines = w.items.map(x => `<div class="row"><button class="line" data-act="item" data-arg="${x.k}">${still(x.ex)}<span><b>${named(x.ex)}</b><small>${EX[x.ex].off ? EX[x.ex].dumb ? 'Needs dumbbells' : 'Not on the list anymore' : how2(x)}</small></span></button><button class="grip" aria-label="Drag to move ${esc(EX[x.ex].name)}">${icon('grip')}</button></div>`).join('');
    return `<div class="top">${isNew ? btn('cancelnew', 'Cancel', 'link') : btn('tab', 'Back', 'link', 'home')}${isNew ? '<b>New workout</b><span class="link"></span>' : btn('sheet', 'More', 'link', 'more')}</div>
      <input class="name" data-set="name" maxlength="30" aria-label="Name of this workout" value="${esc(w.name)}" placeholder="${isNew && !w.items.length ? 'Give it a name' : esc(nameFor(w.items))}" enterkeyhint="done" autocomplete="off">
      <h2 class="gap">Exercises</h2>${lines ? `<div class="lines moving">${lines}</div>` : '<p class="dim">Pick them from the list, with your own sets, reps and weights.</p>'}
      ${btn('add', '+ Add exercises', lines ? 'second' : 'second go')}
      ${lines ? '' : `<p class="label">Or start from a ready-made one</p><div class="all">${chips('fill', READY.map(d => [d.id, d.name]), '')}</div>${btn('go', 'Paste one from the chat', 'second', 'paste')}`}
      ${!lines ? '' : `<h2 class="gap">Days</h2><div class="week pick">${WEEK.map((n, d) => `<button data-act="day" data-arg="${d}" class="${w.days.includes(d) ? 'on' : ''}" aria-pressed="${w.days.includes(d)}" aria-label="${n}">${n[0]}</button>`).join('')}</div>
      <p class="tip">${w.days.length ? w.days.length === 7 ? 'Every day.' : `Every ${and(w.days.map(d => WEEK[d]))}.` : 'No fixed days: start it whenever you like.'}</p>${close ? `<p class="tip">${close}</p>` : ''}
      ${REMINDERS ? `<div class="card">${toggle('remind', w.remind, 'Remind me in the morning', `<span id="remindtext">${remindText(w)}</span>`)}${w.remind ? `<input type="time" data-set="remind" aria-label="Time of the reminder" value="${w.remind}">` : ''}</div>` : ''}`}
      <div class="grow"></div><div class="bottom">${isNew ? w.items.length ? btn('savenew', 'Save workout', 'big') : '<p class="note">Add an exercise to save it.</p>' : btn('start', 'Start', 'big', w.id)}</div>`;
  },

  pick() {
    const p = picking, got = p.chosen || [];
    return `<div class="top">${btn('cancelpick', 'Cancel', 'link')}<b>${p.swap ? 'Pick another one' : 'Add exercises'}</b><span class="link"></span></div>${finder()}<div id="found">${exerciseList()}</div>
      <div class="grow"></div>${got.length ? `<div class="bottom">${btn('addchosen', `Add ${many(got.length, 'exercise')}`, 'big')}</div>` : ''}`;
  },

  exercises: () => `<div class="top"><h1>Exercises</h1></div>${finder()}<div id="found">${exerciseList()}</div>`,

  paste() {
    return `<div class="top">${btn('tab', 'Back', 'link', 'home')}</div><h1>Paste a workout</h1><p class="dim">Copy what you got in the chat, or from somebody else with this app. Then tap Paste.</p>${btn('paste', 'Paste', 'second go')}
      <textarea id="pastetext" data-set="pasted" rows="5" aria-label="The workout" placeholder="Leg day (Monday, Thursday)&#10;Cable squat 3x10, 4 plates&#10;Leg extension 3x12, 3 plates">${esc(pasted)}</textarea><div id="found">${foundWorkouts()}</div>`;
  },

  train() {
    const a = S.active, s = step(), e = EX[s.ex], first = !S.log.length && !a.steps.some(x => x.done);
    const top = `<div class="top">${a.i ? btn('back', 'Back', 'link') : '<span class="link"></span>'}<button class="count" data-act="sheet" data-arg="list">${a.i + 1} of ${a.steps.length}<span class="dim"> ▾</span></button>${btn('pause', 'Close', 'link')}</div>
      <div class="bar">${a.steps.map((x, i) => `<i class="${i === a.i ? 'now' : x.done ? 'on' : ''}"></i>`).join('')}</div>`;
    const rest = a.restEnd ? `<div class="rest"><span>Rest</span><b id="clock"></b><div class="two">${btn('morerest', '+ 30 sec')}${btn('skiprest', "I'm ready", 'second go')}</div></div>` : e.own ? '' : `<button class="how" data-act="how" data-arg="${s.ex}">How to</button>`;
    const head = `<div class="title"><h1>${named(s.ex)}</h1>${btn('sheet', 'Swap', 'chip', 'swap')}</div>`, note = S.notes[s.ex] ? `<p class="tip mine">${esc(S.notes[s.ex])}</p>` : '';
    if (e.time) {
      const on = a.timeEnd || a.restEnd || s.ticks;
      return top + stage(s.ex, 1, rest) + head + `<p class="goal">${s.sets > 1 ? on ? `<b>Round ${Math.min(s.sets, s.ticks + 1)}</b> of ${s.sets}` : `<b>${s.sets} rounds</b> of <b>${s.mins} min</b>, 1 min rest` : `<b>${s.mins} min</b>`}</p>
        ${on ? `<div class="clock" ${a.restEnd ? '' : 'id="clock"'}>${clock(s.mins * 60)}</div>` : `<div class="pair">${dial('mins', 'Minutes', s.mins, s.sets > 1 ? 'each round' : 'in total', 1, 90)}${dial('sets', 'Rounds', s.sets, s.sets > 1 ? '1 min rest' : 'no rest', 1, 12)}</div>`}${note}${e.care ? `<p class="tip">${e.care}</p>` : ''}
        <div class="grow"></div><div class="bottom">${on ? btn('timedone', 'Done', 'big') : btn('timer', 'Start the clock', 'big') + btn('skip', 'Skip it today')}</div>`;
    }
    const was = lastTime(s.ex), side = e.each ? 'each ' + e.each : '';
    const tip = !s.reps ? 'Keep going until you need a rest. Stop before your form gets messy.' : first ? s.sets === 1 ? '' : s.sets === 2 ? `Do ${s.r} reps, rest, do ${s.r} more. Then tap Done.` : `Do ${s.r} reps, rest, and go again, ${s.sets} times in total. Then tap Done.`
      : !was && !e.body && s.w === Math.min(e.start, S.plates) ? `${many(s.w, 'plate')} is a first guess. Too light? Add one.`
      : was && !was.max && (s.w > was.w || s.w === was.w && s.r > was.r) ? `Up from last time: that was ${was.sets} × ${was.r}${load1(s.ex, was.w)}.` : '';
    return top + stage(s.ex, s.w, rest) + head + `<div class="title goal"><p><b>${many(s.sets, 'set')}</b> ${s.reps ? `of <b>${s.r} reps</b>` : '<b>until rest</b>'}${side ? ', ' + side : ''}</p><button class="chip ${s.reps ? '' : 'on'}" data-act="max" aria-pressed="${!s.reps}">Until rest</button></div>
      <div class="pair">${e.body ? '' : dial('w', 'Plates', s.w, kg(s.w), 1, S.plates)}${s.reps ? dial('r', 'Reps', s.r, each(s.ex), 1, 99) : maxBox(was && was.max && was.w === s.w ? 'last time ' + was.r : 'as many as you can')}</div>
      <div class="dial sets"><button data-act="sets" data-arg="-1" aria-label="One set less" ${s.sets < 2 ? 'disabled' : ''}>−</button><div role="group" aria-label="Sets"><span>Sets, tap when done</span><p>${Array.from({ length: s.sets }, (_, i) => `<button class="tick ${i < s.ticks ? 'on' : i === s.ticks ? 'now' : ''}" data-act="tick" data-arg="${i}" aria-label="Set ${i + 1}${i < s.ticks ? ', done' : ''}">${i < s.ticks ? '✓' : i + 1}</button>`).join('')}</p></div><button data-act="sets" data-arg="1" aria-label="One set more" ${s.sets > 5 ? 'disabled' : ''}>+</button></div>
      ${note}${tip ? `<p class="tip up">${tip}</p>` : ''}${e.care ? `<p class="tip">${e.care}</p>` : ''}
      <div class="grow"></div><div class="bottom">${btn('done', `Done<small>${s.sets === 1 ? 'with this exercise' : s.sets === 2 ? 'with both sets' : `with all ${s.sets} sets`}</small>`, 'big')}</div>`;
  },

  finished() {
    const l = lastDone, moved = l.items.reduce((n, x) => n + (x.w ? x.sets * x.r * x.w * S.plateKg * (EX[x.ex].each ? 2 : 1) : 0), 0), next = upNext(), row = weeksInRow();
    const rows = (h, items, text, cls) => items.length ? `<div class="card left"><h2>${h}</h2><ul class="list">${items.map(x => `<li><span>${title(x.ex)}</span><span class="${cls(x)}">${text(x)}</span></li>`).join('')}</ul></div>` : '';
    return `<div class="mid tall"><h1>Workout done</h1><p class="dim">${many(l.items.length, 'exercise')} in ${l.mins} min${row > 1 ? `. ${row} weeks in a row` : ''}</p>
      ${moved ? `<div class="moved"><b>${Math.round(moved).toLocaleString()} kg</b><span>moved in total</span></div>` : ''}
      ${rows('New best', l.best, setText, () => 'good')}${rows('Changed for next time', l.changed, s => changeText(s, s.to), s => s.feel === 'easy' ? 'good' : '')}
      <p class="dim">${next ? `Next: ${esc(next.name)} ${inDays(daysTo(next))}. ` : ''}Get some protein in and rest.</p></div>
      <div class="bottom">${btn('tab', 'Close', 'big', 'home')}</div>`;
  },

  progress() {
    const top = '<div class="top"><h1>Progress</h1></div>', b = S.body, kgNow = b[b.length - 1], inMonth = S.log.filter(l => new Date(l.at).getMonth() === new Date().getMonth() && daysAgo(l.at) < 32).length;
    const lifts = [...new Set(S.log.slice().reverse().flatMap(l => l.items.map(x => x.ex)))].filter(ex => !EX[ex].time), tile = (n, t) => `<div><b>${n}</b><small>${t}</small></div>`;
    return top + (S.log.length ? `<div class="stats">${tile(S.log.length, S.log.length === 1 ? 'workout' : 'workouts')}${tile(inMonth, 'this month')}${tile(weeksInRow(), 'weeks in a row')}</div>` : '<p class="dim">After your first workout you see here how much stronger you get.</p>') + monthGrid()
      + (lifts.length ? `<h2 class="gap">Getting stronger</h2><div class="lines">${lifts.map(ex => { const all = story(ex), from = all[0], to = all[all.length - 1]; return line(ex, all.length > 1 && setText(from) !== setText(to) ? `${setText(from)}<br>now ${setText(to)}` : setText(to), 'how', ex, spark(all.slice(-12).map(score))); }).join('')}</div>` : '')
      + `<div class="card"><h2>Body weight</h2>${b.length ? chart(b.map(x => ({ v: x.kg, text: `${x.kg} kg, ${dateText(x.at)}` })), 'Body weight') : '<p class="dim">Weigh yourself every week or two, in the morning.</p>'}<div class="two"><input type="number" id="bodykg" inputmode="decimal" step="0.1" min="20" max="400" aria-label="Your weight in kg" placeholder="${kgNow ? kgNow.kg : 'kg'}">${btn('body', 'Save weight')}</div></div>`
      + (S.log.length ? `<h2 class="gap">All workouts</h2>${S.log.map((l, i) => [l, i]).reverse().slice(0, 100).map(([l, i]) => `<details class="card"><summary><span><b>${esc(l.name)}</b><small>${dateText(l.at)}, ${l.mins} min</small></span></summary>
        <ul class="list">${l.items.map(x => `<li><span>${title(x.ex)}</span><span>${amount(x) + load1(x.ex, x.w)}${x.max ? '<br>until rest' : ''}</span></li>`).join('')}</ul>${btn('delete', 'Delete this one', 'second', i)}</details>`).join('')}` : '')
      + `<div class="card"><h2>Want advice?</h2><p class="dim">This copies your workouts and results. Paste it in the chat and ask what to change.</p>${btn('copyresults', 'Copy it for the chat')}</div>`;
  },

  settings() {
    const st = REMIND.state(), on = S.workouts.filter(w => w.remind && w.days.length);
    return `<div class="top"><h1>Settings</h1></div>
      ${!REMINDERS ? '' : `<div class="card"><h2>Reminders</h2><p class="dim">${SETUP[st] && st !== 'ask' ? SETUP[st] : !on.length ? 'Open a workout, pick its days and switch the reminder on.' : st === 'ask' ? 'Your phone has to say yes first. Until then no reminder comes.' : `On for ${and(on.map(w => esc(w.name)))}.`}</p>${st === 'on' && on.length ? btn('test', 'Send me one now') : st === 'ask' && on.length ? btn('allow', 'Allow reminders', 'second go') : st === 'install' ? btn('sheet', 'Show me how', 'second', 'install') : ''}</div>`}
      <div class="card"><label for="rest">Rest between sets</label><select id="rest" data-set="rest">${[[0, 'Automatic'], [45, '45 seconds'], [60, '1 minute'], [90, '1:30'], [120, '2 minutes'], [180, '3 minutes'], [-1, 'No timer']].map(([v, t]) => `<option value="${v}" ${v === S.rest ? 'selected' : ''}>${t}</option>`).join('')}</select><p class="tip">Automatic is 2 minutes for big moves and 1:15 for small ones.</p>
        ${toggle('sound', S.sound, 'Beep when the rest is over')}</div>
      <div class="card"><label for="plateKg">One plate weighs (kg)</label><input id="plateKg" data-set="plateKg" type="number" inputmode="decimal" min="0.5" max="50" step="0.5" value="${S.plateKg}">
        <label for="plates">Plates on the machine</label><input id="plates" data-set="plates" type="number" inputmode="numeric" min="1" max="40" value="${S.plates}"></div>
      <div class="card"><h2>Backup</h2><p class="dim">Everything is saved on this phone only. Copy it into Notes now and then.</p>${btn('backup', 'Copy backup')}
        <label for="backuptext">Bring back a backup</label><textarea id="backuptext" rows="2" placeholder="Paste it here"></textarea>${btn('restore', 'Restore')}</div>`;
  },

  install: () => `<div class="top"><b class="brand">Stick With It</b></div>${stage('chestpress', 4, '', 'tall')}<h1 class="gap">Put it on your Home Screen first</h1><p class="dim">Your workouts ${REMINDERS ? 'and reminders ' : ''}live in that app, not in this page.</p>${installSteps()}<div class="grow"></div><div class="bottom">${btn('tab', 'Not now, just look around', 'second', 'home')}</div>`,
};
const installSteps = () => `<ol class="steps"><li><span>${icon('dots')}</span>In Safari, tap the three dots at the bottom</li><li><span>${icon('share')}</span>Tap Share. On an older iPhone this button is at the bottom right away</li><li><span>${icon('add')}</span>Scroll down and tap Add to Home Screen. Leave "Open as Web App" on</li><li><span>${icon('home')}</span>Open Stick With It from your Home Screen</li></ol>`;
const finder = () => `<input type="search" data-set="search" aria-label="Search" placeholder="Search" value="${esc(search)}" enterkeyhint="search" autocomplete="off">` + chips('filter', [['all', 'All'], ...groups().map(g => [g[0], g[1].split(' ')[0]])], filter);
const groups = () => S.own.some(o => !o.gone) ? [['own', 'Mine'], ...GROUPS] : GROUPS;
function exerciseList() {
  const p = view === 'pick' ? picking : null, act = !p ? 'how' : p.swap ? 'swapto' : 'choose', got = p && p.chosen || [], q = bare(search).filter(Boolean);
  const hit = id => { const all = bare([EX[id].name, EX[id].note, EX[id].feel, EX[id].group, ...EX[id].aka].join(' ')); return q.every(w => all.some(x => x.startsWith(w))); };
  const html = groups().filter(g => filter === 'all' || g[0] === filter).map(([g, name]) => {
    const ids = Object.keys(EX).filter(id => EX[id].group === g && !EX[id].off && hit(id) && (g !== 'own' || S.own.some(o => o.id === id && !o.gone)));
    return ids.length ? `<h2 class="gap">${name}</h2><div class="lines">${ids.map(id => !p ? line(id, EX[id].feel, act, id) : `<div class="line"><button class="look" data-act="how" data-arg="${id}" aria-label="How to: ${title(id)}">${still(id)}<i>?</i></button><button data-act="${act}" data-arg="${id}"><span><b>${named(id)}</b><small>${EX[id].feel}</small></span>${act === 'choose' ? `<em class="pickdot ${got.includes(id) ? 'on' : ''}">${got.includes(id) ? got.indexOf(id) + 1 : '+'}</em>` : ''}</button></div>`).join('')}</div>` : '';
  }).join('');
  return (html || '<p class="dim gap">Nothing found with that name.</p>') + btn('newown', '+ Make my own exercise', 'second dash');
}
function foundWorkouts() {
  if (!pasted.trim()) return '';
  const no = readWorkouts(pasted).missed, { workouts, missed: still } = readWorkouts(pasted, pasteOwn);
  return (no.length ? `<div class="card"><h2>I don't know ${no.length === 1 ? 'this one' : 'these'}</h2><p class="dim">${no.map(esc).join('<br>')}</p>${pasteOwn && still.length ? '' : toggle('pasteown', pasteOwn, no.length === 1 ? 'Add it as my own exercise' : 'Add them as my own exercises')}</div>` : '')
    + (workouts.length ? workouts.map(w => `<h2 class="gap">${esc(w.name)}</h2><p class="dim">${daysText(w.days)}${sameName(w) ? '. This replaces the one you have with this name' : ''}</p><div class="lines">${w.items.map(x => line(x.ex, how2(x), 'how', x.ex)).join('')}</div>`).join('') + `<div class="bottom">${btn('savepasted', workouts.length === 1 ? 'Save this workout' : `Save ${workouts.length} workouts`, 'big')}</div>`
      : no.length ? '' : '<p class="dim gap">No exercises found in that text.</p>');
}

const SHEETS = {
  // Setting up one line of a workout. After adding a few, it goes past them one by one.
  item({ id, todo = [], at = 1, n = 1 }) {
    const x = cur().items.find(i => i.k === id), e = EX[x.ex], next = todo.length && cur().items.find(i => i.k === todo[0]);
    return `${n > 1 ? `<p class="label">${at} of ${n}</p>` : ''}${stage(x.ex, x.w, '', 'small')}<div class="title"><h2>${named(x.ex)}</h2>${btn('how', 'How to', 'chip', x.ex)}</div>
      ${e.time ? `<div class="pair">${dial('imins', 'Minutes', x.mins, x.sets > 1 ? 'each round' : 'in total', 1, 90)}${dial('isets', 'Rounds', x.sets, x.sets > 1 ? '1 min rest' : 'no rest', 1, 12)}</div>`
      : `<div class="pair">${dial('isets', 'Sets', x.sets, 'with a rest', 1, 6)}${x.reps ? dial('ireps', 'Reps', x.r, each(x.ex), 1, 50) : maxBox('as many as you can')}</div>
      <div class="pair">${e.body ? '' : dial('iw', 'Plates', x.w, kg(x.w), 1, S.plates)}<button class="dial until ${x.reps ? '' : 'on'}" role="switch" aria-checked="${!x.reps}" data-act="iuntil" data-arg=""><b>Until rest</b><span>${x.reps ? 'no fixed reps' : 'on'}</span></button></div>`}
      <input data-set="note" data-ex="${x.ex}" maxlength="80" aria-label="Your own note" placeholder="${EX[x.ex].dumb ? "Your own note, like: 5 kg each" : "Your own note, like: seat on 3"}" value="${esc(S.notes[x.ex] || '')}" enterkeyhint="done" autocomplete="off">
      <div class="three">${btn('moveitem', 'Move up', 'second', -1)}${btn('moveitem', 'Move down', 'second', 1)}${btn('dropitem', 'Remove')}</div>${next ? btn('nextitem', `Next<small>${title(next.ex)}</small>`, 'big') : btn('close', 'Done', 'big')}`;
  },
  how({ id }) {
    const e = EX[id], video = encodeURIComponent(`${e.name} ${e.note || ''} proper form`), all = e.time ? [] : story(id), best = all.length && bestOf(id), got = view === 'pick' && picking.chosen && picking.chosen.includes(id);
    const past = all.length ? `<div class="past">${chart(all.map(x => ({ v: score(x), text: `${setText(x)}, ${dateText(x.at)}` })), 'How strong you are')}<p class="tip">Your best: ${setText(best)}, ${dateText(best.at)}</p></div>` : '';
    const steps = e.own ? '<p class="dim">Your own exercise.</p>' : `${e.set ? `<h3>Get ready</h3><ol>${e.set.map(h => `<li>${h}</li>`).join('')}</ol><h3>Do it</h3>` : ''}<ol>${e.how.map(h => `<li>${h}</li>`).join('')}</ol>${e.bad ? `<h3>Common mistakes</h3><ul class="wrong">${e.bad.map(h => `<li>${h}</li>`).join('')}</ul>` : ''}<p class="watch"><b>Watch out:</b> ${e.care}</p>
      <p class="key"><i class="work"></i><span>You should feel it here: ${low(e.feel)}</span></p><p class="key"><i class="hold"></i><span>Set up: ${low(e.gear)}</span></p>`;
    return `${stage(id, (lastTime(id) || {}).w || e.start || 1, '<span class="turn">Drag me to turn</span>')}<h2 class="gap">${named(id)}</h2>${view === 'progress' ? past + steps : steps + past}
      ${e.own ? '' : `<a href="https://www.youtube.com/results?search_query=${video}" target="_blank" rel="noopener">See a real person do it</a>`}
      ${view === 'exercises' ? btn('addto', '+ Add to a workout', 'second', id) + (e.own ? btn('dropown', 'Delete this exercise', 'second bad', id) : '') : ''}${sheet.from ? btn('unhow', 'Back', 'big') : view === 'pick' && picking.chosen ? btn('take', got ? 'Leave it out' : 'Add this one', 'big', id) : btn('close', 'Got it', 'big')}`;
  },
  own({ kind, text }) {
    return `<h2>Your own exercise</h2><p class="dim">For anything that is not in the list, like planks.</p><input data-set="ownname" maxlength="40" aria-label="Name of the exercise" placeholder="Name" value="${esc(text)}" enterkeyhint="done" autocomplete="off">
      <p class="label">How do you count it?</p>${chips('ownkind', [['body', 'Reps'], ['plates', 'Reps and plates'], ['time', 'Minutes']], kind)}${btn('saveown', 'Save it', 'big')}`;
  },
  addto({ id }) {
    return `<h2>Add ${low(title(id))} to</h2><div class="stack">${inOrder().map(w => btn('putin', `${esc(w.name)}<small>${daysText(w.days)}</small>`, 'second tall', w.id)).join('')}${btn('putin', '+ A new workout', 'second go tall', 'new')}</div>${btn('close', 'Cancel')}`;
  },
  more() {
    return `<h2>${esc(cur().name)}</h2><div class="stack">${btn('send', 'Send it to someone')}${btn('copyone', 'Copy as text')}${btn('twin', 'Make a second one like this')}${btn('remove', 'Delete this workout', 'second bad')}</div>${btn('close', 'Cancel')}`;
  },
  install: () => `<h2>Put it on your Home Screen</h2><p class="dim">${REMINDERS ? 'Reminders only work from there.' : 'Then it opens like an app, also without internet.'}</p>${installSteps()}${btn('close', 'Got it', 'big')}`,
  list() {
    const a = S.active;
    return `<h2>${esc(a.name)}</h2><p class="dim">Tap one to do it now. The order is up to you.</p><div class="lines">${a.steps.map((x, i) => line(x.ex, how2(x), 'jump', i, `<em class="state ${x.done ? 'good' : ''}">${x.done ? '✓' : i === a.i ? 'Now' : x.skip ? 'Skipped' : ''}</em>`)).join('')}</div>${btn('extra', '+ Add one for today')}${btn('close', 'Back to it', 'big')}`;
  },
  feel() {
    const s = step(), choice = (id, text, to, cls = 'second') => btn('feel', `${text}<small>${to}</small>`, cls + ' tall', id);
    if (!s.reps) {
      const to = afterRest(s);
      return `<h2>How many reps did you get?</h2><p class="dim">${title(s.ex)}${load1(s.ex, s.w)}. About how many in each set.</p>${dial('r', 'Reps', s.r, each(s.ex), 1, 99)}
        <p class="tip ${to.w > s.w ? 'up' : ''}">${to.w > s.w ? `Strong. Next time ${many(to.w, 'plate')}.` : to.w < s.w ? `That was heavy. Next time ${many(to.w, 'plate')}.` : `Next time ${EX[s.ex].body ? '' : 'the same weight, '}try to beat ${s.r}.`}</p>${btn('feel', 'Save', 'big', 'max')}`;
    }
    return `<h2>How was that?</h2><p class="dim">${title(s.ex)}, ${s.sets} × ${s.r}${load1(s.ex, s.w)}</p>
      ${choice('hard', 'Too hard', 'Next time ' + changeText(s, easier(s)))}${choice('easy', 'Too easy', 'Next time ' + changeText(s, harder(s)))}${choice('good', 'Just right', 'Same again next time', 'big')}`;
  },
  swap() {
    const s = step(), has = S.active.steps.map(x => x.ex), like = EX[s.ex].like.filter(id => !has.includes(id) && !EX[id].off);
    return `<h2>Swap ${low(title(s.ex))}</h2><p class="dim">Machine can't do it, or it hurts? ${like.length ? 'These train about the same muscles.' : 'Nothing else here is much like it, so pick any other or skip it.'}</p>
      <div class="lines">${like.map(id => line(id, EX[id].gear, 'swapto', id)).join('')}</div>
      ${itemOf(s) ? toggle('always', sheet.always, 'Do this every time', 'Not only today') : ''}${btn('pickswap', 'Show all exercises')}${btn('skip', 'Skip it today')}`;
  },
};

function say(text) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
  document.body.append(t); setTimeout(() => t.remove(), 3200);
}
const place = () => [view, view === 'edit' ? opened : '', S.active && view === 'train' ? S.active.i : ''].join();
let lastPlace = '';
function render() {
  if (view === 'train' && !S.active || view === 'edit' && !cur()) view = 'home';
  const y = scrollY, stay = place() === lastPlace, f = document.activeElement, key = f && f.dataset && f.dataset.act ? `[data-act="${f.dataset.act}"][data-arg="${f.dataset.arg || ''}"]` : '';
  const old = app.querySelector('.sheet'), slid = old ? old.scrollTop : 0, name = sheet ? sheet.name + (sheet.id || '') : '';
  app.innerHTML = VIEWS[view]() + (['home', 'exercises', 'progress', 'settings'].includes(view) ? tabs() : '')
    + (sheet ? `<div class="veil" data-act="close"><div class="sheet ${name === shown ? '' : 'rise'}" role="dialog" aria-modal="true">${SHEETS[sheet.name](sheet)}</div></div>` : '');
  app.className = view + (view === 'home' && !S.workouts.length && !S.active ? ' empty' : '');
  document.documentElement.classList.toggle('held', !!sheet);
  if (sheet && name === shown) app.querySelector('.sheet').scrollTop = slid;
  if (sheet && name !== shown) slidAt = performance.now();
  shown = name; lastPlace = place();
  scrollTo(0, stay ? y : 0);
  const chip = app.querySelector('.chips .on'); if (chip) chip.parentElement.scrollLeft = chip.offsetLeft - (chip.parentElement.clientWidth - chip.offsetWidth) / 2;
  if (key && app.querySelector(key)) app.querySelector(key).focus({ preventScroll: true });
  STICK.scan(app); pulse(); keepAwake();
}

/* ---------- Buttons ---------- */

async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) { say('Your phone blocked copying. Try again.'); return; }
  }
  say(done);
}
const item = () => cur().items.find(x => x.k === sheet.id);
const makeNew = (items = [], name = '') => { S.draft = { id: 'draft', name, items, days: [], remind: '', since: 0 }; opened = 'new'; view = 'edit'; sheet = null; };
const mayStart = () => { // somebody who starts another one is done with the first
  if (!S.active) return true;
  if (S.active.steps.some(s => s.done) && !confirm(`${S.active.name} is not finished. Save what you did and start this one?`)) return false;
  finish(); return true;
};

const actions = {
  tab: v => { view = v; sheet = null; search = ''; filter = 'all'; month = 0; },
  go: v => { view = v; sheet = null; pasted = ''; pasteOwn = false; },
  close: () => { sheet = null; },
  sheet: name => { sheet = { name }; },
  how: id => { sheet = { name: 'how', id, from: sheet && sheet.name === 'item' ? sheet : null }; },
  unhow: () => { sheet = sheet.from; },
  take: id => { actions.choose(id); sheet = null; },
  newown: () => { sheet = { name: 'own', kind: 'body', text: search.trim() }; },
  ownkind: k => { sheet.kind = k; },
  saveown: () => {
    const o = tidyOwn({ name: sheet.text, kind: sheet.kind });
    if (!o) { say('Give it a name first.'); return; }
    const id = keepOwn(o), swap = picking && picking.swap; sheet = null; search = ''; filter = 'all';
    if (view === 'pick' && swap) actions.swapto(id); else if (view === 'pick' && !picking.chosen.includes(id)) picking.chosen.push(id);
    say(view === 'exercises' ? `${o.name} is in your list.` : `${o.name} is added.`);
  },
  dropown: id => {
    if (S.workouts.some(w => w.items.some(x => x.ex === id))) { say('First take it out of your workouts.'); return; }
    if (confirm(`Delete ${EX[id].name}?`)) { S.own.find(o => o.id === id).gone = true; learn(S.own); sheet = null; }
  },
  filter: g => { filter = g; },

  // Making and changing a workout
  new: () => makeNew(),
  open: id => { opened = id; view = 'edit'; },
  cancelnew: () => { if (S.draft.items.length && !confirm('Throw this new workout away?')) return; S.draft = null; view = 'home'; },
  savenew: () => {
    const w = { ...tidyWorkout(S.draft), id: newKey(), since: Date.now() };
    w.name = freeName(w.name || nameFor(w.items)); S.workouts.push(w); S.draft = null; view = 'home'; say(`${w.name} is saved.`);
  },
  fill: id => { const d = READY.find(x => x.id === id); S.draft.items = wrap(d.items.map(x => newItem(...x))); S.draft.name = S.draft.name || freeName(d.name); },
  add: () => { picking = { chosen: [] }; filter = 'all'; search = ''; view = 'pick'; },
  choose: id => { const c = picking.chosen, i = c.indexOf(id); if (i < 0) c.push(id); else c.splice(i, 1); },
  cancelpick: () => { view = picking.swap || picking.extra ? 'train' : 'edit'; picking = null; },
  addchosen: () => {
    const items = picking.chosen.map(id => newItem(id));
    if (picking.extra) { S.active.steps.push(...items.map(asStep)); view = 'train'; say(items.length === 1 ? 'Added at the end.' : 'Added at the end, all of them.'); }
    else { cur().items.push(...items); view = 'edit'; sheet = { name: 'item', id: items[0].k, todo: items.slice(1).map(x => x.k), at: 1, n: items.length }; }
    picking = null;
  },
  item: k => { sheet = { name: 'item', id: k }; },
  nextitem: () => { const [id, ...todo] = sheet.todo; sheet = { ...sheet, id, todo, at: sheet.at + 1 }; },
  isets: d => { const x = item(); x.sets = limit(x.sets + +d, 1, EX[x.ex].time ? 12 : 6); },
  imins: d => { const x = item(); x.mins = nextMins(x.mins, +d); },
  ireps: d => { const x = item(); x.reps = x.r = limit(x.r + +d, 1, 50); },
  iw: d => { const x = item(); x.w = limit(x.w + +d, 1, S.plates); },
  iuntil: () => { const x = item(); x.reps = x.reps ? 0 : limit(x.r, 1, 50); },
  moveitem: d => { const l = cur().items, i = l.findIndex(x => x.k === sheet.id), to = limit(i + +d, 0, l.length - 1); l.splice(to, 0, l.splice(i, 1)[0]); say(to === i ? to ? 'It is already last.' : 'It is already first.' : `Now number ${to + 1}.`); },
  dropitem: () => {
    const w = cur(), k = sheet.id;
    if (w.items.length === 1 && opened !== 'new') { say('A workout needs at least one exercise.'); return; }
    if (sheet.todo && sheet.todo.length) actions.nextitem(); else sheet = null;
    w.items = w.items.filter(x => x.k !== k);
  },
  day: d => { const w = cur(), n = +d; w.days = w.days.includes(n) ? w.days.filter(x => x !== n) : [...w.days, n].sort(); w.since = Date.now(); if (!w.remind && w.days.length === 1 && opened === 'new') w.remind = usualTime(); if (!w.days.length) w.remind = ''; },
  remind: () => {
    const w = cur();
    if (!w.days.length) { say('Pick a day first.'); return; }
    w.remind = w.remind ? '' : S.morning;
    if (w.remind) { if (REMIND.state() === 'install') sheet = { name: 'install' }; else REMIND.ask().then(() => { save(); if (view === 'edit' && !sheet) render(); }); } // the page does not wait for it
  },
  addto: id => { sheet = { name: 'addto', id }; },
  putin: to => {
    const ex = sheet.id;
    if (to === 'new') { makeNew([newItem(ex)]); return; }
    byId(to).items.push(newItem(ex)); sheet = null; say(`Added to ${byId(to).name}.`);
  },
  send: async () => {
    const text = workoutText(cur()) + '\nCopy this whole message. Then in Stick With It: + and Paste.'; sheet = null;
    if (!navigator.share) return copy(text, 'Copied. Paste it in a message.');
    try { await navigator.share({ text }); } catch {}
  },
  copyone: () => { sheet = null; return copy(workoutText(cur()), 'Copied. Paste it wherever you like.'); },
  twin: () => { const w = cur(), t = { ...tidyWorkout({ ...w, days: [], remind: '' }), id: newKey(), name: freeName(w.name), since: Date.now() }; t.items.forEach(x => { x.k = newKey(); }); S.workouts.push(t); opened = t.id; sheet = null; say(`This is ${t.name}.`); },
  remove: () => { const w = cur(); if (!confirm(`Delete ${w.name} for good? What you did with it stays in Progress.`)) return; S.workouts = S.workouts.filter(x => x !== w); sheet = null; view = 'home'; },
  paste: async () => {
    try { pasted = await navigator.clipboard.readText(); if (!pasted.trim()) say('Nothing copied yet.'); }
    catch { say('Tap the box below and paste it there.'); }
  },
  pasteown: () => { pasteOwn = !pasteOwn; },
  savepasted: () => { const { workouts, own } = readWorkouts(pasted, pasteOwn); own.forEach(keepOwn); keepPasted(workouts); pasted = ''; S.draft = null; view = 'home'; say(workouts.length === 1 ? `${workouts[0].name} is saved.` : `${workouts.length} workouts saved.`); },

  // Training
  start: id => { if (mayStart()) begin(id); },
  continue: () => { view = 'train'; if (step().done) go(); }, pause: () => { view = 'home'; }, end: () => finish(),
  back: () => visit(S.active.i - 1),
  jump: i => { visit(+i); sheet = null; },
  extra: () => { picking = { chosen: [], extra: true }; sheet = null; filter = 'all'; search = ''; view = 'pick'; },
  timer: () => { S.active.timeEnd = Date.now() + step().mins * 60000; },
  timedone: () => timeDone(),
  mins: d => change({ mins: nextMins(step().mins, +d) }),
  w: d => change({ w: limit(step().w + +d, 1, S.plates) }),
  r: d => change({ r: limit(step().r + +d, 1, 99) }),
  max: () => { const s = step(); change({ reps: s.reps ? 0 : limit(s.r, 1, 50) }); }, // stays like this until you switch it back
  sets: d => { const s = step(); change({ sets: limit(s.sets + +d, 1, EX[s.ex].time ? 12 : 6) }); s.ticks = Math.min(s.ticks, s.sets); },
  tick: i => {
    const a = S.active, s = step(), rest = restFor(s.ex);
    if (+i < s.ticks) { s.ticks = +i; a.restEnd = 0; }
    else if (+i + 1 >= s.sets) { s.ticks = s.sets; a.restEnd = 0; sheet = { name: 'feel' }; }
    else { s.ticks = +i + 1; a.restEnd = rest ? Date.now() + rest * 1000 : 0; }
  },
  skiprest: () => restOver(),
  morerest: () => { S.active.restEnd += 30000; },
  done: () => { S.active.restEnd = 0; sheet = { name: 'feel' }; },
  feel: how => {
    const s = step(), it = itemOf(s), to = how === 'max' ? afterRest(s) : how === 'easy' ? harder(s) : how === 'hard' ? easier(s) : { w: s.w, r: s.r }, old = s.to ? [s.to.w, s.to.r] : s.was;
    // The same exercise in another workout goes along, if it stood at the same weight and reps before.
    for (const x of S.workouts.flatMap(w => w.items)) if (x === it || x.ex === s.ex && x.reps === s.reps && x.w === old[0] && x.r === old[1]) Object.assign(x, to);
    Object.assign(s, { done: true, to, feel: how !== 'max' ? how : to.w > s.w ? 'easy' : to.w < s.w ? 'hard' : 'good', ticks: s.sets });
    sheet = null; go();
  },
  always: () => { sheet.always = !sheet.always; },
  swapto: id => {
    const s = step(), it = itemOf(s), always = sheet ? sheet.always : picking && picking.always, now = newItem(id, s.sets, s.reps ?? 10);
    if (it && always) { now.k = it.k; for (const n in it) delete it[n]; Object.assign(it, now); }
    S.active.steps[S.active.i] = asStep(now); S.active.restEnd = S.active.timeEnd = 0; sheet = picking = null; view = 'train';
  },
  pickswap: () => { picking = { swap: true, always: sheet.always }; sheet = null; filter = EX[step().ex].group; search = ''; view = 'pick'; },
  skip: () => { step().skip = true; sheet = null; go(); },

  // Progress and settings
  month: d => { month = Math.max(0, month + +d); },
  body: () => {
    const v = parseFloat(app.querySelector('#bodykg').value.replace(',', '.'));
    if (!(v >= 20 && v <= 400)) { say('Type your weight in kg first.'); return; }
    S.body = S.body.filter(b => daysAgo(b.at) !== 0); S.body.push({ at: Date.now(), kg: Math.round(v * 10) / 10 }); say('Saved.');
  },
  copyresults: () => copy(resultsText(), 'Copied. Paste it in the chat.'),
  delete: i => { if (confirm('Delete this workout from your progress for good?')) S.log.splice(+i, 1); },
  sound: () => { S.sound = !S.sound; if (S.sound) beep(); },
  test: () => { say('Sending...'); REMIND.test().then(ok => say(ok ? 'Sent. It can take a few seconds.' : 'That did not work. Try again in a minute.')); },
  allow: () => { REMIND.ask().then(() => { if (view === 'settings') render(); }); },
  install: () => REMIND.install(),
  backup: () => copy(JSON.stringify({ ...S, active: null, draft: null, told: '', toldAt: 0, greeted: false }), 'Copied. Paste it into Notes.'),
  restore: () => {
    let s;
    try { const raw = JSON.parse(app.querySelector('#backuptext').value); if (!raw || !Array.isArray(raw.log) || ![2, 3].includes(raw.v)) throw 0; s = raw.v === 2 ? fromV2(raw) : tidy({ ...raw, active: null }); }
    catch { say("That isn't a backup from this app."); return; }
    const going = S.active && S.active.steps.every(x => !EX[x.ex].own || s.own.some(o => o.id === x.ex)) ? S.active : null; // what you are doing right now goes on, if it can
    if (confirm(`Replace everything on this phone with this backup (${many(s.workouts.length, 'workout')}, done ${many(s.log.length, 'time')})?${S.active && !going ? ` ${S.active.name}, which you are doing now, stops.` : ''}`)) { S = Object.assign(s, { active: going, told: S.told, toldAt: S.toldAt, greeted: S.greeted }); say('Restored.'); }
  },
};
const nextMins = (m, d) => limit(m + d * (d > 0 ? m >= 10 ? 5 : 1 : m > 10 ? 5 : 1), 1, 90);

app.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]');
  if (!b || b.classList.contains('veil') && e.target !== b) return;
  if (sheet && performance.now() - slidAt < 350) return;
  wakeAudio();
  await actions[b.dataset.act](b.dataset.arg);
  if (view !== 'train') follow();
  save(); render();
});
app.addEventListener('input', e => {
  const k = e.target.dataset.set, v = e.target.value, found = app.querySelector('#found');
  if (k === 'name') cur().name = v.slice(0, 30);
  if (k === 'ownname') sheet.text = v;
  if (k === 'note') { if (v.trim()) S.notes[e.target.dataset.ex] = v.slice(0, 80); else delete S.notes[e.target.dataset.ex]; }
  if (k === 'pasted') { pasted = v; found.innerHTML = foundWorkouts(); STICK.scan(app); }
  if (k === 'search') { search = v; found.innerHTML = exerciseList(); STICK.scan(app); }
});
app.addEventListener('change', e => {
  const k = e.target.dataset.set, v = e.target.value;
  if (k === 'name' && opened !== 'new') { const w = cur(); w.name = e.target.value = freeName(words(v, 30, nameFor(w.items)), w.id); }
  if (k === 'remind' && !isClock(v)) e.target.value = cur().remind;
  if (k === 'remind' && isClock(v)) { cur().remind = S.morning = v; app.querySelector('#remindtext').innerHTML = remindText(cur()); } // no new page, the wheel is still open
  if (k === 'plateKg') S.plateKg = num(v, .5, 50, 4.5);
  if (k === 'plates') { S.plates = int(v, 1, 40, 15); for (const x of S.workouts.flatMap(w => w.items)) if (x.w > S.plates) x.w = S.plates; }
  if (k === 'rest') S.rest = int(v, -1, 600, 0);
  save();
});
app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.target.blur(); });

// Dragging an exercise to another place, and reading a chart with your finger
let drag = null;
app.addEventListener('pointerdown', e => {
  const g = e.target.closest('.grip');
  if (g) {
    const row = g.closest('.row'), rows = [...row.parentElement.children], from = rows.indexOf(row);
    drag = { row, rows, from, to: from, y: e.clientY, h: row.offsetHeight };
    try { g.setPointerCapture(e.pointerId); } catch {}
    row.classList.add('held');
  } else readChart(e);
});
app.addEventListener('pointermove', e => {
  if (!drag) { readChart(e); return; }
  const by = e.clientY - drag.y;
  drag.to = limit(drag.from + Math.round(by / drag.h), 0, drag.rows.length - 1);
  drag.rows.forEach((r, i) => { r.style.transform = `translateY(${r === drag.row ? by : i > drag.from && i <= drag.to ? -drag.h : i < drag.from && i >= drag.to ? drag.h : 0}px)`; });
});
for (const n of ['pointerup', 'pointercancel']) app.addEventListener(n, () => {
  if (!drag) return;
  const { from, to } = drag, l = cur().items; drag = null;
  if (n === 'pointerup' && to !== from) l.splice(to, 0, l.splice(from, 1)[0]);
  save(); render();
});
function readChart(e) {
  const c = e.target.closest('.chart');
  if (!c || e.pointerType !== 'mouse' && e.type === 'pointermove' && !e.isPrimary) return;
  const box = c.querySelector('svg').getBoundingClientRect(), x = (e.clientX - box.x) / box.width * 320, p = JSON.parse(c.dataset.points).reduce((a, b) => Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a);
  c.querySelector('figcaption').textContent = p[2];
  const at = c.querySelector('.at'); at.setAttribute('cx', p[0]); at.setAttribute('cy', p[1]);
}

// The clocks use the real time. After the phone was locked they catch up with every round and rest that went by.
function restOver(from = Date.now()) { const a = S.active, s = step(); a.restEnd = 0; if (EX[s.ex].time) a.timeEnd = from + s.mins * 60000; } // the next round starts by itself
function pulse() {
  const a = S.active, end = view === 'train' && a && (a.restEnd || a.timeEnd);
  if (!end) return;
  const left = Math.ceil((end - Date.now()) / 1000), el = document.getElementById('clock');
  if (left > 0) { if (el) el.textContent = clock(left); return; }
  beep();
  for (let at = end; at && at <= Date.now(); at = S.active === a && (a.restEnd || a.timeEnd)) {
    if (a.restEnd) { restOver(at); continue; }
    const s = step(); s.ticks++; a.timeEnd = 0;
    if (s.ticks >= s.sets) timeDone(at); else a.restEnd = at + 60000;
  }
  save(); render();
}
setInterval(pulse, 250);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (view === 'home') render(); // a new day may have started
  REMIND.seen(); pulse(); keepAwake();
});

if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
S = load();
if (S.active && daysAgo(S.active.at) === 0) view = 'train';
else if (S.draft && S.draft.items.length) { opened = 'new'; view = 'edit'; } // closed halfway through making one
else if (REMIND.state() === 'install' && !S.workouts.length) view = 'install';
render(); REMIND.seen(); REMIND.tell(true);
