'use strict';
// The person in the 3D pictures. stick.js says where the joints are, this file bends the skin around them, gym.js draws it.
// The shape itself is in body.js, made by make/body.mjs. It is saved standing up with the arms half out.
//
// Every point of the skin knows which joint moves it and how far along. A knee is not one hinge but seven small steps, so it bends round.

const HUMAN = (() => {
  if (typeof BODY === 'undefined') return null;
  const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k], sub = (p, q) => add(p, q, -1), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], len = p => Math.hypot(...p);
  const unit = p => { const l = len(p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const flatten = (v, n) => add(v, n, -dot(v, n)), rad = Math.PI / 180; // what is left of v when you look along n

  /* ---------- Turning ---------- */

  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qinv = q => [-q[0], -q[1], -q[2], q[3]], qrot = (q, v) => { const t = cross(q, v).map(x => x * 2), c = cross(q, t); return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]]; };
  const qturn = (axis, a) => { const s = Math.sin(a / 2); return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(a / 2)]; };
  function qfrom(a, b) { const d = dot(a, b); if (d < -.9999) return qturn(unit(cross(a, Math.abs(a[0]) < .9 ? [1, 0, 0] : [0, 1, 0])), Math.PI); const c = cross(a, b), w = 1 + d, l = Math.hypot(c[0], c[1], c[2], w); return [c[0] / l, c[1] / l, c[2] / l, w / l]; } // the shortest way from a to b
  function qmix(a, b, t) { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (d < 0) { b = b.map(v => -v); d = -d; } let s = 1 - t, u = t; if (d < .9995) { const o = Math.acos(d), n = Math.sin(o); s = Math.sin(s * o) / n; u = Math.sin(t * o) / n; } const q = a.map((v, i) => v * s + b[i] * u), l = Math.hypot(...q); return q.map(v => v / l); }
  function qaxes(x, y, z) { // from three directions
    const t = x[0] + y[1] + z[2]; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; } else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; } else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; } else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
    const l = Math.hypot(...q); return q.map(v => v / l);
  }
  // Turn by q, and what was at from ends up at to. 12 numbers: three directions and a place
  const put = (q, from, to) => { const x = qrot(q, [1, 0, 0]), y = qrot(q, [0, 1, 0]), z = qrot(q, [0, 0, 1]); return [...x, ...y, ...z, to[0] - x[0] * from[0] - y[0] * from[1] - z[0] * from[2], to[1] - x[1] * from[0] - y[1] * from[1] - z[1] * from[2], to[2] - x[2] * from[0] - y[2] * from[1] - z[2] * from[2]]; };

  /* ---------- How it stands in body.js ---------- */

  const A50 = 50 * rad, L8 = 8 * rad, HIP = [0, 89, 0], WAIST = [0, 113, 0], NECK = [0, 139, 0];
  const REST = s => { const ad = [0, -Math.cos(A50), Math.sin(A50) * s], ld = [0, -Math.cos(L8), Math.sin(L8) * s], S = [0, 136, 17 * s], R = [0, 89, 8.5 * s]; return { ad, ld, S, E: add(S, ad, 28), W: add(S, ad, 52.5), R, K: add(R, ld, 43), A: add(R, ld, 86) }; };
  const RESTS = { R: REST(1), L: REST(-1) }, BALL = 10.6; // BALL = from the ankle to where the toes bend

  // Everything about one pose. j = the joints from stick.js, o = { hands: how they hold, turn, twist }
  function pose(j, o = {}) {
    const m = { trunk: [], R: {}, L: {}, hands: [] }, Z = [0, 0, 1];
    let fw = j.fwLow, side = Z; if (o.twist) { const c = Math.cos(o.twist * rad), s = Math.sin(o.twist * rad), y = v => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; fw = y(fw); side = y(side); }
    const low = unit(flatten(fw, side)), qp = qaxes(low, unit(cross(side, low)), side);
    const line = unit(sub(j.shoulderR, j.shoulderL)), qc = qaxes(unit(cross(j.up, line)), j.up, line);
    const look = (o.turn || 0) * Math.pow((o.turn || 0) / 62, 2) * .6 * rad, hs = add([0, 0, Math.cos(look)], j.face, Math.sin(look)), qh = qaxes(unit(cross(j.headDir, hs)), j.headDir, hs);
    for (let i = 0; i <= 6; i++) m.trunk.push(put(qmix(qp, qc, i / 6), WAIST, j.waist));
    for (let i = 1; i <= 4; i++) m.trunk.push(put(qmix(qc, qh, i / 4), NECK, j.neck));
    m.trunk.push(m.trunk[10]);
    m.head = put(qh, [0, 0, 0], j.head);
    for (const s of ['R', 'L']) {
      const z = s === 'R' ? 1 : -1, r = RESTS[s], A = [], G = [];
      // Arm: the shoulder in five steps, the turn of the upper arm in four, the elbow in six, the turn of the forearm in five
      const sh = j['shoulder' + s], el = j['elbow' + s], wr = j['grip' + s] || j['hand' + s], up = unit(sub(el, sh)), fo = unit(sub(wr, el)), qs = qfrom(r.ad, qrot(qinv(qc), up));
      let crease = add(flatten(fo, up), flatten(j.fw, up), .22); if (len(crease) < .02) crease = flatten([0, 1, 0], up); crease = unit(crease);
      const q1 = qmul(qc, qs), c0 = qrot(q1, [1, 0, 0]), tw = Math.atan2(dot(cross(c0, crease), up), dot(c0, crease));
      for (let i = 1; i <= 5; i++) A.push(put(qmul(qturn(up, tw * .3 * i / 5), qmul(qc, qmix([0, 0, 0, 1], qs, i / 5))), r.S, sh));
      for (let i = 1; i <= 4; i++) A.push(put(qmul(qturn(up, tw * (.3 + .7 * i / 4)), q1), r.S, sh));
      const q2 = qmul(qturn(up, tw), q1), qe = qfrom(up, fo); for (let i = 1; i <= 6; i++) A.push(put(qmul(qmix([0, 0, 0, 1], qe, i / 6), q2), r.E, el));
      const q3 = qmul(qe, q2), t0 = qrot(q3, [1, 0, 0]), h = j['holds' + s] || { mesh: 'soft' }, thumb = h.thumb ? unit(flatten(h.thumb, fo)) : t0; let ft = Math.atan2(dot(cross(t0, thumb), fo), dot(t0, thumb)); if (h.thumb && h.over && ft * h.over < 0 && Math.abs(ft) > 2.2) ft += h.over * 2 * Math.PI;
      for (let i = 1; i <= 5; i++) A.push(put(qmul(qturn(fo, ft * i / 5), q3), r.E, el));
      const hy = h.y || fo, hz = h.thumb ? unit(flatten(h.thumb, hy)) : t0, hx = z > 0 ? cross(hz, hy) : cross(hy, hz), at = h.at || add(wr, fo, 0);
      m.hands.push([h.mesh, [...hx, ...hy, ...hz, ...at]]);
      // Leg: the hip in six steps, the knee in seven
      const ro = j['root' + s], kn = j['knee' + s], an = j['ankle' + s], to = j['toe' + s], th = unit(sub(kn, ro)), sn = unit(sub(an, kn)); let front = add(flatten(sn, th), flatten(low, th), -.35).map(v => -v); front = unit(front);
      const qt = qmul(qaxes(front, th, cross(front, th)), qinv(qaxes([1, 0, 0], r.ld, cross([1, 0, 0], r.ld)))); for (let i = 1; i <= 6; i++) G.push(put(qmix(qp, qt, i / 6), r.R, ro));
      const qk = qfrom(th, sn); for (let i = 1; i <= 7; i++) G.push(put(qmul(qmix([0, 0, 0, 1], qk, i / 7), qt), r.K, kn));
      const fx = unit(sub(to, an)), fz = unit(flatten(cross(fx, sn.map(v => -v)), fx)), fy = cross(fz, fx), qf = qaxes(fx, fy, fz), foot = put(qf, r.A, an);
      // On your toes: they stay flat on the floor, the rest of the foot goes up
      const pitch = Math.asin(Math.max(-1, Math.min(1, -fx[1]))), ballAt = add(add(an, fx, BALL), fy, -2.6), bend = pitch > .15 && ballAt[1] < 5.5 && ballAt[1] > -1 ? pitch : 0;
      m[s] = { arm: A, leg: G, foot: [foot, bend ? put(qmul(qturn(fz, bend), qf), add(add(r.A, [1, 0, 0], BALL), [0, 1, 0], -2.6), ballAt) : foot] };
    }
    return m;
  }

  /* ---------- Hands on what they hold ---------- */

  const UPPER = 28, WRIST = 24.5;
  function bend(from, to, pole) { let d = sub(to, from), l = len(d); const far = UPPER + WRIST - .15; if (l > far) { d = add([0, 0, 0], d, far / l); l = far; } const n = unit(d), a = (UPPER * UPPER - WRIST * WRIST + l * l) / (2 * l), h = Math.sqrt(Math.max(0, UPPER * UPPER - a * a)); return [add(add(from, n, a), unit(flatten(pole, n)), h), add(from, d)]; }
  // hold = 'in' (thumbs to each other, palms down), 'out' (palms up), 'up' (thumbs up), 'fwd', 'open' (loose), 'fist', 'down' (loose, palms down), 'glove', the way the thumb points as [x, y, z], or { flat: which way the palm pushes, y: where the fingers point, off }
  function grab(j, hold = 'open', poles = {}) {
    for (const [s, z] of [['R', 1], ['L', -1]]) {
      const how = hold[s] || hold, goal = j['hand' + s], el = j['elbow' + s], sh = j['shoulder' + s], bar = { in: [0, 0, -z], out: [0, 0, z], up: [0, 1, 0], fwd: [1, 0, 0] }[how] || (Array.isArray(how) ? unit(how) : null);
      const pole = poles[s] || (() => { const n = unit(sub(goal, sh)), k = flatten(sub(el, sh), n); return len(k) > .3 ? k : [-1, -.3, z * .3]; })();
      if (how.y) {
        const x = how.flat, y = unit(flatten(typeof how.y === 'function' ? how.y(z) : how.y, x)), at = add(goal, x, how.off || 0), w = add(add(at, y, -6.4), x, -2.4), [e, g] = bend(sh, w, pole);
        j['elbow' + s] = e; j['grip' + s] = g; j['holds' + s] = { mesh: 'flat', y, thumb: z > 0 ? cross(y, x) : cross(x, y), at: add(add(g, y, 6.4), x, 2.4) };
      } else if (bar && j['wrist' + s]) {
        const w = j['wrist' + s], y = unit(flatten(sub(goal, w), bar)); j['grip' + s] = w; j['holds' + s] = { mesh: 'grip', y, thumb: bar, at: add(w, y, 6.4) };
      } else if (bar) {
        let e = el, w = goal, y; for (let i = 0; i < 4; i++) { y = unit(flatten(unit(sub(i ? w : goal, e)), bar)); w = add(goal, y, -6.4); [e, w] = bend(sh, w, pole); }
        j['elbow' + s] = e; j['grip' + s] = w; j['holds' + s] = { mesh: 'grip', y, thumb: bar, at: add(w, y, 6.4) };
      } else { const fo = unit(sub(j['wrist' + s] || goal, el)), y = j['wrist' + s] ? unit(sub(goal, j['wrist' + s])) : fo; j['grip' + s] = add(el, fo, WRIST); j['holds' + s] = { mesh: how === 'glove' ? 'glove' : how === 'fist' ? 'grip' : 'soft', y, at: add(j['grip' + s], y, 6.4) }; if (how === 'glove') j['holds' + s].thumb = [0, .4, -z]; if (how === 'down') j['holds' + s].thumb = [0, 0, -z]; }
    }
    return j;
  }

  /* ---------- Reading body.js, and moving the skin ---------- */

  const text = typeof atob === 'function' ? atob : s => Buffer.from(s, 'base64').toString('binary');
  const mesh = {}, SKIN = ['body', 'shorts', 'shoe', 'sole'];
  for (const [name, b] of Object.entries(BODY.parts)) {
    const s = text(b.d), raw = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i);
    const v = new DataView(raw.buffer), twice = b.half || b.moves, N = b.n, all = twice ? N * 2 : N, m = { n: all, one: N, P: new Float32Array(all * 3), D: new Float32Array(all * 3), dark: new Float32Array(all) }; let o = 0;
    for (let i = 0; i < N * 3; i++, o += 2) m.P[i] = v.getInt16(o, true) / 150;
    for (let i = 0; i < N; i++) { for (let t = 0; t < 3; t++) m.D[i * 3 + t] = v.getInt8(o++) / 127; m.dark[i] = v.getUint8(o++) / 255; }
    if (b.moves) { m.spine = new Float32Array(N); m.chain = new Uint8Array(N); m.step = new Float32Array(N); for (let i = 0; i < N; i++) { m.spine[i] = v.getUint8(o++) / 25; m.chain[i] = v.getUint8(o++); m.step[i] = v.getUint16(o, true) / 3000; o += 2; } }
    if (b.muscles) { m.muscle = raw.slice(o, o + N * 4); o += N * 4; }
    if (twice) for (let i = 0; i < N; i++) { for (let t = 0; t < 3; t++) { const k = t === 2 ? -1 : 1; m.P[(N + i) * 3 + t] = m.P[i * 3 + t] * k; m.D[(N + i) * 3 + t] = m.D[i * 3 + t] * k; } m.dark[N + i] = m.dark[i]; }
    const T = []; for (let q = 0; q < b.q; q++, o += 8) { const a = [0, 2, 4, 6].map(k => v.getUint16(o + k, true)); T.push(a[0], a[1], a[2], a[0], a[2], a[3]); if (twice && a.every(k => k < N)) T.push(a[0] + N, a[2] + N, a[1] + N, a[0] + N, a[3] + N, a[2] + N); }
    m.tris = new Uint16Array(T); mesh[name] = m;
  }
  const total = SKIN.reduce((n, k) => n + mesh[k].n, 0), moved = new Float32Array(total * 6), M = new Float32Array(12);
  // Where every point of the skin is now: place and direction, six numbers each, one part after the other
  function skin(p) {
    let o = 0;
    for (const name of SKIN) {
      const m = mesh[name], N = m.one;
      for (let i = 0; i < m.n; i++) {
        const h = i < N ? i : i - N, side = i < N ? p.R : p.L, c = m.chain[h]; let t = m.step[h], a, b, f;
        if (c === 3) { [a, b] = side.foot; f = t; }
        else {
          const s = m.spine[h], k = Math.min(9, s | 0); a = p.trunk[k]; b = p.trunk[k + 1]; f = s - k;
          if (c) { const L = c === 1 ? side.arm : side.leg; t = Math.min(t, L.length - .001); const u = t | 0; if (u) { a = L[u - 1]; b = L[u]; f = t - u; } else { for (let q = 0; q < 12; q++) M[q] = a[q] + (b[q] - a[q]) * f; a = M; b = L[0]; f = t; } }
        }
        const g = 1 - f, x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2], nx = m.D[i * 3], ny = m.D[i * 3 + 1], nz = m.D[i * 3 + 2];
        const m0 = a[0] * g + b[0] * f, m1 = a[1] * g + b[1] * f, m2 = a[2] * g + b[2] * f, m3 = a[3] * g + b[3] * f, m4 = a[4] * g + b[4] * f, m5 = a[5] * g + b[5] * f, m6 = a[6] * g + b[6] * f, m7 = a[7] * g + b[7] * f, m8 = a[8] * g + b[8] * f;
        moved[o++] = m0 * x + m3 * y + m6 * z + a[9] * g + b[9] * f; moved[o++] = m1 * x + m4 * y + m7 * z + a[10] * g + b[10] * f; moved[o++] = m2 * x + m5 * y + m8 * z + a[11] * g + b[11] * f;
        moved[o++] = m0 * nx + m3 * ny + m6 * nz; moved[o++] = m1 * nx + m4 * ny + m7 * nz; moved[o++] = m2 * nx + m5 * ny + m8 * nz;
      }
    }
    return moved;
  }
  // The colors: a muscle that works turns orange, right where it is
  const COL = { body: [.95, .85, .77], shorts: [.27, .32, .365], shoe: [.3, .35, .4], sole: [.85, .86, .86], head: [.95, .85, .77], hair: [.23, .225, .23], brows: [.2, .19, .19], lips: [.87, .69, .61], eyes: [.93, .92, .9], grip: [.95, .85, .77], soft: [.95, .85, .77], flat: [.95, .85, .77], glove: [.486, .78, 1] }, WORK = [1, .5, .16];
  function paint(names, work, one) {
    let n = 0; for (const k of names) n += mesh[k].n; const c = new Float32Array(n * 4), on = new Set((work || []).map(w => BODY.muscles.indexOf(w))); let o = 0;
    for (const name of names) { const m = mesh[name], base = COL[name]; for (let i = 0; i < m.n; i++) { const h = i < m.one ? i : i - m.one, s = i < m.one ? 'R' : 'L'; let t = 0; if (m.muscle && (!one || one === s)) for (let k = 0; k < 2; k++) if (on.has(m.muscle[h * 4 + k * 2])) t += m.muscle[h * 4 + k * 2 + 1] / 255; t = Math.min(1, t); t = t * t * (3 - 2 * t); const d = m.dark[i]; for (let q = 0; q < 3; q++) c[o++] = (base[q] + (WORK[q] - base[q]) * t) * (.42 + .58 * d); c[o++] = name === 'glove' ? .4 : name === 'shoe' || name === 'hair' ? .12 : .1; } }
    return c;
  }
  const tris = names => { const out = []; let at = 0; for (const k of names) { for (const i of mesh[k].tris) out.push(i + at); at += mesh[k].n; } return new Uint16Array(out); };
  return { pose, grab, skin, paint, tris, mesh, SKIN, total, HEAD: ['head', 'hair', 'brows', 'lips', 'eyes'], HANDS: ['grip', 'soft', 'flat', 'glove'] };
})();
