'use strict';
// Their own machine (Elite Fitness G2) in 3D, built from the photos of it: see gym-photos in the library.
// stick.js says how the stickman stands and which parts move; this file draws both with the phone's graphics chip.
// No 3D on a device? Then stick.js draws the flat picture it always had.
//
// Everything is in cm. x = away from the weight tower toward the foot plate, y = up, z = to the right when you sit on the seat.

const GYM = (() => {
  const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];
  const sub = (p, q) => add(p, q, -1), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], len = p => Math.hypot(...p);
  const unit = p => { const l = len(p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const rad = Math.PI / 180;
  const REST = 4; // the press arms lean forward a little, like the back pad

  // Where the moving parts turn
  const PRESS = [42, 198, 0], GRIP = [44, 84, 29], FLY = 12, FOAMZ = 39, KNEE = [90, 46, 0], ARM = 31, LOW = [106, 11, 0], HIGH = [87, 203, 0], TOWER = -50;

  // [red, green, blue, gloss]
  const hex = (h, gloss) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255, gloss];
  const C = {
    frame: hex('#25282b', .55), shroud: hex('#24272a', .4), inside: hex('#0c0e10', 0), pad: hex('#1f2123', .36), foam: hex('#383b3e', .02), grip: hex('#1d2022', .12), plastic: hex('#1f2225', .3),
    yellow: hex('#f5b41c', .7), steel: hex('#c4cbd0', .9), plate: hex('#3b4045', .12), up: hex('#8e989f', .2), wheel: hex('#191c1e', .4), cable: hex('#121416', .2), chrome: hex('#dfe5e9', 1),
    mat: hex('#33383d', .02), wall: hex('#4c575f', 0), skirt: hex('#616d75', .05), red: hex('#c4202a', .45), black: hex('#1c1f22', .4), strap: hex('#17191b', .05), body: hex('#f3f1ec', .12), nose: hex('#e4e0d8', .1), work: hex('#ff8a3d', .15), hold: hex('#7cc7ff', .2), glove: hex('#7cc7ff', .4),
  };

  /* ---------- Shapes: lists of triangles ---------- */

  const mesh = () => ({ v: [], n: 0 });
  const NOTEX = [-1, -1];
  function tri(m, a, b, c, na, nb, nc, col, ua = NOTEX, ub = NOTEX, uc = NOTEX) {
    if (dot(cross(sub(b, a), sub(c, a)), add(add(na, nb), nc)) < 0) [b, c, nb, nc, ub, uc] = [c, b, nc, nb, uc, ub];
    m.v.push(...a, ...na, ...col, ...ua, ...b, ...nb, ...col, ...ub, ...c, ...nc, ...col, ...uc); m.n += 3;
  }
  const quad = (m, p, n, col, u = []) => { tri(m, p[0], p[1], p[2], n[0], n[1], n[2], col, u[0], u[1], u[2]); tri(m, p[0], p[2], p[3], n[0], n[2], n[3], col, u[0], u[2], u[3]); };

  // Bends with a round corner, like the real tubes
  function bend(pts, r = 8, steps = 6) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = sub(pts[i - 1], pts[i]), b = sub(pts[i + 1], pts[i]), k = Math.min(r, len(a) * .49, len(b) * .49), p = add(pts[i], unit(a), k), q = add(pts[i], unit(b), k);
      for (let s = 0; s <= steps; s++) { const t = s / steps; out.push(add(add(add([0, 0, 0], p, (1 - t) * (1 - t)), pts[i], 2 * t * (1 - t)), q, t * t)); }
    }
    out.push(pts[pts.length - 1]); return out;
  }
  // A tube along a line. r = radius or [sideways, up]. round = ball ends, otherwise flat ones.
  function tube(m, pts, r, col, { seg = 14, round = false, up = [0, 1, 0] } = {}) {
    const [rx, ry] = Array.isArray(r) ? r : [r, r];
    let path = pts.map(p => [p, 1]);
    if (round) {
      const a = unit(sub(pts[0], pts[1])), b = unit(sub(pts[pts.length - 1], pts[pts.length - 2])), k = Math.min(rx, ry), cap = [15, 40, 65, 89].map(d => [Math.sin(d * rad) * k, Math.cos(d * rad)]);
      path = [...cap.slice().reverse().map(([o, s]) => [add(pts[0], a, o), Math.max(.02, s)]), ...path, ...cap.map(([o, s]) => [add(pts[pts.length - 1], b, o), Math.max(.02, s)])];
    }
    let side = null; const rings = path.map(([p, s], i) => {
      const t = unit(sub(path[Math.min(path.length - 1, i + 1)][0], path[Math.max(0, i - 1)][0]));
      if (!side) side = Math.abs(dot(t, up)) > .95 ? unit(cross(t, [1, 0, 0])) : unit(cross(t, up));
      side = unit(sub(side, add([0, 0, 0], t, dot(side, t)))); const w = cross(side, t);
      return Array.from({ length: seg + 1 }, (_, k) => { const a = k / seg * 2 * Math.PI, c = Math.cos(a), d = Math.sin(a); return [add(add(p, side, c * rx * s), w, d * ry * s), unit(add(add([0, 0, 0], side, c / rx), w, d / ry)), t, s]; });
    });
    if (round) { const n = 4; for (let i = 0; i < n; i++) for (const [ring, sign] of [[rings[i], -1], [rings[rings.length - 1 - i], 1]]) for (const q of ring) q[1] = unit(add(add([0, 0, 0], q[1], q[3]), q[2], sign * Math.sqrt(1 - q[3] * q[3]))); }
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < seg; k++) { const a = rings[i - 1][k], b = rings[i - 1][k + 1], c = rings[i][k + 1], d = rings[i][k]; quad(m, [a[0], b[0], c[0], d[0]], [a[1], b[1], c[1], d[1]], col); }
    if (!round) for (const [ring, p, s] of [[rings[0], pts[0], -1], [rings[rings.length - 1], pts[pts.length - 1], 1]]) { const n = add([0, 0, 0], ring[0][2], s); for (let k = 0; k < seg; k++) tri(m, p, ring[k][0], ring[k + 1][0], n, n, n, col); }
  }
  // A box with soft edges. at = its middle, turn = degrees around z (leaning), taper = how much narrower the top is.
  function box(m, at, size, r, col, { turn = 0, taper = 0, yaw = 0 } = {}) {
    const h = size.map(s => s / 2), c = Math.cos(turn * rad), s = Math.sin(turn * rad), cy = Math.cos(yaw * rad), sy = Math.sin(yaw * rad); r = Math.min(r, ...h);
    const spin = p => { const q = [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; return [q[0] * cy - q[2] * sy, q[1], q[0] * sy + q[2] * cy]; };
    const cuts = k => [-h[k], -h[k] + r * .25, -h[k] + r * .6, -h[k] + r, h[k] - r, h[k] - r * .6, h[k] - r * .25, h[k]];
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, cu = cuts(u), cv = cuts(v);
      const at1 = (i, j) => { const p = [0, 0, 0]; p[ax] = sg * h[ax]; p[u] = cu[i]; p[v] = cv[j]; const inn = p.map((x, k) => Math.max(-h[k] + r, Math.min(h[k] - r, x))), n = unit(sub(p, inn)), q = add(inn, n, r); if (taper) q[2] *= 1 - taper * (q[1] / h[1] + 1) / 2; return [add(spin(q), at), spin(n)]; };
      for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const q = [at1(i, j), at1(i + 1, j), at1(i + 1, j + 1), at1(i, j + 1)]; quad(m, q.map(x => x[0]), q.map(x => x[1]), col); }
    }
  }
  // Turned shapes: [[radius, along], ...] around a line through at
  function lathe(m, at, axis, profile, col, seg = 20) {
    const t = unit(axis), a = Math.abs(t[1]) > .9 ? unit(cross(t, [1, 0, 0])) : unit(cross(t, [0, 1, 0])), b = cross(a, t);
    for (let i = 1; i < profile.length; i++) {
      const [r0, h0] = profile[i - 1], [r1, h1] = profile[i], nr = h1 - h0, nh = r0 - r1;
      for (let k = 0; k < seg; k++) {
        const pt = (r, h, q) => { const w = q / seg * 2 * Math.PI; return add(add(add(at, t, h), a, Math.cos(w) * r), b, Math.sin(w) * r); };
        const no = q => { const w = q / seg * 2 * Math.PI; return unit(add(add(add([0, 0, 0], t, nh), a, Math.cos(w) * nr), b, Math.sin(w) * nr)); };
        quad(m, [pt(r0, h0, k), pt(r0, h0, k + 1), pt(r1, h1, k + 1), pt(r1, h1, k)], [no(k), no(k + 1), no(k + 1), no(k)], col);
      }
    }
  }
  const ball = (m, at, r, col) => lathe(m, at, [0, 1, 0], Array.from({ length: 9 }, (_, i) => [r * Math.sin(i / 8 * Math.PI) + .001, -r * Math.cos(i / 8 * Math.PI)]), col, 14);
  const bolt = (m, at, axis, r = 1.1) => { lathe(m, at, axis, [[r * 1.5, 0], [r * 1.5, .35], [r, .36]], C.steel, 14); lathe(m, at, axis, [[r, .3], [r, 1.2], [r * .8, 1.45], [.01, 1.45]], C.steel, 6); };
  function pulley(m, at, axis = [0, 0, 1], r = 5) {
    lathe(m, at, axis, [[.01, -1.5], [r * .72, -1.3], [r * .74, -1.7], [r, -1.7], [r, -1.25], [r * .82, 0], [r, 1.25], [r, 1.7], [r * .74, 1.7], [r * .72, 1.3], [.01, 1.5]], C.wheel);
    for (const s of [1, -1]) { lathe(m, at, axis.map(v => v * s), [[r * .34, 1.3], [r * .34, 2.3], [.01, 2.3]], C.plastic, 14); bolt(m, add(at, axis, 2.3 * s), axis.map(v => v * s), .85); }
  }
  function chain(m, a, b, sag = 0, size = 1) {
    const L = len(sub(b, a)) + sag * 1.2, n = Math.max(2, Math.round(L / (3 * size))), at = t => add(add(a, sub(b, a), t), [0, -1, 0], Math.sin(t * Math.PI) * sag);
    for (let i = 0; i < n; i++) {
      const p = at((i + .5) / n), t = unit(sub(at((i + 1) / n), at(i / n))), e = unit(cross(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), w = i % 2 ? e : cross(e, t), loop = [];
      for (let k = 0; k <= 10; k++) { const q = k / 10 * 2 * Math.PI; loop.push(add(add(p, t, Math.cos(q) * 2.1 * size), w, Math.sin(q) * 1.15 * size)); }
      tube(m, loop, .38 * size, C.steel, { seg: 5, up: cross(t, w) });
    }
  }
  // A flat picture: a print, a sticker. u and v point to its right and up.
  const TEX = { logo: [0, 0, 512, 256], g2: [512, 0, 256, 160], nums: [896, 0, 96, 1024], warn: [512, 176, 128, 288], plate: [0, 512, 512, 256] };
  const print = (m, at, u, v, name, col = C.pad) => {
    const [x, y, w, h] = TEX[name], n = unit(cross(u, v)), uv = (a, b) => [(x + a * w) / 1024, (y + b * h) / 1024];
    quad(m, [add(add(at, u, -.5), v, -.5), add(add(at, u, .5), v, -.5), add(add(at, u, .5), v, .5), add(add(at, u, -.5), v, .5)], [n, n, n, n], col, [uv(0, 1), uv(1, 1), uv(1, 0), uv(0, 0)]);
  };
  const both = fn => { fn(1); fn(-1); };

  /* ---------- The machine, part by part ---------- */

  const PARTS = {
    base(m) {
      // On the floor
      tube(m, [[-46, 5, 0], [140, 5, 0]], [4.6, 3.6], C.frame, { up: [0, 1, 0] }); box(m, [143, 5, 0], [8, 7.4, 9.6], 2.6, C.plastic);
      tube(m, [[TOWER, 4.4, -40], [TOWER, 4.4, 40]], [4.4, 3.4], C.frame); both(s => box(m, [TOWER, 4.4, s * 41], [9.2, 7, 5], 2.2, C.plastic));
      print(m, [138 - 14, 8.75, 0], [0, 0, -5], [-16, 0, 0], 'warn');
      box(m, [129, 9.4, 0], [23, 1.1, 54], .5, C.plastic); print(m, [129, 10.02, 0], [0, 0, -52], [-21, 0, 0], 'plate', C.plastic); both(s => bolt(m, [118, 9, s * 4.8], [0, 0, s]));
      // The weight tower: a round cover on the left and on the right. The opening between them faces the seat, with the same gap at the back.
      const rim = (a, k = 1) => [TOWER + Math.cos(a) * 15.5 * k, Math.sin(a) * 20 * k], out = a => unit([Math.cos(a) / 15.5, 0, Math.sin(a) / 20]);
      for (const s of [1, -1]) {
        const side = s * 90 * rad, from = side - 77.6 * rad, to = side + 77.6 * rad, N = 22;
        for (let i = 0; i < N; i++) {
          const a = from + (to - from) * i / N, b = from + (to - from) * (i + 1) / N, [ax, az] = rim(a), [bx, bz] = rim(b), na = out(a), nb = out(b);
          quad(m, [[ax, 8, az], [bx, 8, bz], [bx, 191, bz], [ax, 191, az]], [na, nb, nb, na], C.shroud);
          const [cx, cz] = rim(a, .95), [dx, dz] = rim(b, .95), ia = na.map(v => -v), ib = nb.map(v => -v), up = [0, 1, 0];
          quad(m, [[cx, 8, cz], [dx, 8, dz], [dx, 191, dz], [cx, 191, cz]], [ia, ib, ib, ia], C.inside);
          quad(m, [[ax, 191, az], [bx, 191, bz], [dx, 191, dz], [cx, 191, cz]], [up, up, up, up], C.shroud);
          tri(m, [TOWER, 189.5, s * 6], [cx, 189.5, cz], [dx, 189.5, dz], up, up, up, C.frame);
        }
        for (const e of [from, to]) { const [ax, az] = rim(e), [cx, cz] = rim(e, .95), n = [0, 0, -s]; quad(m, [[ax, 8, az], [cx, 8, cz], [cx, 191, cz], [ax, 191, az]], [n, n, n, n], C.shroud); }
        for (let i = 0; i < 21; i++) { const a = side - 74.6 * rad + 149.2 * rad * i / 21, b = side - 74.6 * rad + 149.2 * rad * (i + 1) / 21, [ax, az] = rim(a, .985), [bx, bz] = rim(b, .985), na = out(a), nb = out(b); quad(m, [[ax, 9, az], [bx, 9, bz], [bx, 190, bz], [ax, 190, az]], [na, nb, nb, na], C.shroud); } // a second skin, so no light comes through the seams
        for (const [d, y] of [[24, 184], [156, 184], [42, 13], [138, 13]]) { const [x, z] = rim(s * d * rad); bolt(m, [x, y, z], out(s * d * rad), 1); }
      }
      both(s => tube(m, [[TOWER, 6, s * 6], [TOWER, 188, s * 6]], 1.3, C.chrome, { seg: 12 }));
      box(m, [TOWER, 187, 0], [12, 4, 28], 1, C.frame); box(m, [TOWER, 187, 0], [26, 4, 7], 1, C.frame); box(m, [TOWER, 190, 0], [27.5, 1.4, 11], .4, C.frame); box(m, [TOWER, 6.5, 0], [20, 4, 24], 1, C.frame);
      // Uprights and the bar on top, up to the high pulley
      tube(m, bend([[TOWER + 14, 184, 0], [14, 185, 0], [40, 193, 0], [91, 214, 0]], 20, 8), [4.4, 4.7], C.frame); ball(m, [91, 214, 0], 4.4, C.plastic);
      box(m, [12, 190, 0], [18, 1.2, 8], .5, C.frame); for (const x of [6, 18]) bolt(m, [x, 190.6, 0], [0, 1, 0]);
      both(s => { bolt(m, [-30, 184, s * 4.6], [0, 0, s]); bolt(m, [-18, 184.4, s * 4.6], [0, 0, s]); });
      tube(m, [[13, 183, 0], [26, 8, 0]], [4.1, 4.4], C.frame); box(m, [17.2, 129, 0], [10, 22, 9.4], 1.4, C.frame, { turn: 4.2 }); both(s => { bolt(m, [16.6, 136, s * 4.9], [0, 0, s]); bolt(m, [17.8, 122, s * 4.9], [0, 0, s]); });
      box(m, [27, 9, 0], [16, 1.4, 11], .5, C.frame);
      // Where the press arms hang from
      tube(m, [[16, 153, 0], [36, 154, 0]], [2.6, 4.2], C.frame); box(m, [30, 142, 0], [13, 6, 14], 2, C.plastic);
      // Seat and back
      box(m, [27.5, 87, 0], [6.5, 64, 26], 2.6, C.pad, { turn: 4 }); print(m, [30.45, 97, 0], [0, 0, -17], [-.6, 8.5, 0], 'logo');
      for (const y of [103.5, 90]) tube(m, [[29.75 + (97 - y) * .07 + .75, y, -12.4], [29.75 + (97 - y) * .07 + .75, y, 12.4]], .22, C.strap, { seg: 5 });
      box(m, [54, 42.6, 0], [47, 6.2, 33], 2.6, C.pad); tube(m, [[31, 41.2, 16.55], [77, 41.2, 16.55]], .25, C.strap, { seg: 5 }); tube(m, [[31, 41.2, -16.55], [77, 41.2, -16.55]], .25, C.strap, { seg: 5 });
      box(m, [54, 38.6, 0], [34, 1.6, 20], .5, C.frame);
      box(m, [62, 23, 0], [5.6, 32, 5.6], .8, C.frame, { turn: -6 }); knob(m, [62.5, 29, 3]); pulley(m, [60.5, 12, 0], [0, 0, 1], 4.4);
      tube(m, [[24, 32, 0], [86, 34, 0]], [3.4, 3.8], C.frame);
      // Post for the arm pad and the leg rollers
      box(m, [85, 28, 0], [5.4, 46, 5.4], .8, C.frame); box(m, [85, 9, 0], [12, 1.4, 10], .5, C.frame); knob(m, [85, 26, 2.9]);
      both(s => roller(m, [83, 40.5, s * 5.5], [83, 40.5, s * 27], 5.2)); tube(m, [[83, 40.5, -6], [83, 40.5, 6]], 1.3, C.frame);
      // Pulleys and cables
      pulley(m, [87, 203, 0]); both(s => box(m, [87, 207, s * 2.6], [4.5, 11, .7], .3, C.plastic));
      pulley(m, LOW); both(s => box(m, [104.5, 9.5, s * 2.6], [6, 9, .7], .3, C.plastic));
      for (const x of [-24, -3, 14]) { pulley(m, [x, 14, 0], [0, 0, 1], 4.8); both(s => box(m, [x - 2.6, 11, s * 2.7], [4, 9, .7], .3, C.plastic)); }
      pulley(m, [-26, 172, 0]); pulley(m, [22, 172, 0]); pulley(m, [6, 156, 0]); pulley(m, [11, 131, 0]); pulley(m, [26, 131, 0], [0, 0, 1], 4.4); pulley(m, [19, 124, 0], [0, 0, 1], 4.8);
      both(s => { box(m, [17, 172.5, s * 2.7], [12, 4, .7], .3, C.plastic); box(m, [8, 156, s * 2.7], [9, 7, .7], .3, C.plastic); });
      both(s => { box(m, [-15, 127, s * 3.2], [9.6, 18, .8], .3, C.plastic); for (const y of [118, 136]) lathe(m, [-15, y, s * 3.2], [0, 0, 1], [[.1, -.4], [4.8, -.4], [4.8, .4], [.1, .4]], C.plastic); }); bolt(m, [-15, 135, 3.6], [0, 0, 1], 1); bolt(m, [-15, 119, 3.6], [0, 0, 1], 1); bolt(m, [-15, 135, -3.6], [0, 0, -1], 1); bolt(m, [-15, 119, -3.6], [0, 0, -1], 1);
      pulley(m, [6, 44, 0], [0, 0, 1], 4.2); pulley(m, [6, 34, 0], [0, 0, 1], 4.6);
      const wire = (...p) => tube(m, p, .42, C.cable, { seg: 6 });
      wire([-21.4, 171, 0], [-18.6, 140, 0]); wire([-19, 112, 0], [-20, 15, 0]); wire([-11, 112, 0], [-7.6, 15, 0]); wire([-11, 139, 0], [2, 157, 0]); wire([1.6, 16, 0], [2, 44, 0]); wire([10.4, 34, 0], [10, 15, 0]); wire([9.6, 46, 0], [14.6, 124, 0]); wire([2, 46, 0], [7, 130, 0]);
      wire([22, 177, 0], [84, 208, 0]); wire([26, 170, 0], [40, 175, 0]); wire([10, 160, 0], [40, 158, 0]); wire([12, 136, 0], [30, 140, 0]);
      wire([TOWER, 90, 0], [TOWER, 184, 0]); wire([TOWER + 2, 186, 0], [-27, 177, 0]);
      ball(m, [24.6, 126, 0], 2, C.plastic); chain(m, [26, 125, 0], [32.6, 104, 6], 2);
      // The arm pads for knee raises, with the old stepper under them
      tube(m, bend([[-30, 184, 0], [-24, 184, -12], [-22, 176, -27], [-22, 100, -31.5], [-22, 5, -39]], 14, 7), [4.1, 4.1], C.frame);
      tube(m, [[-22, 5, -4], [-22, 5, -92]], [4.4, 3.4], C.frame); box(m, [-22, 5, -94], [9.2, 7, 5], 2.2, C.plastic);
      box(m, [-22, 122, -37.5], [28, 60, 6], 2.6, C.pad); print(m, [-22, 133, -40.6], [-17, 0, 0], [0, 8.5, 0], 'logo'); bolt(m, [-18.2, 150, -26], [1, 0, 0], 1); bolt(m, [-17.6, 96, -30], [1, 0, 0], 1);
      tube(m, bend([[-48, 107, -91], [-48, 107, -36], [-22, 107, -31], [4, 107, -36], [4, 107, -91]], 9), 2.4, C.frame);
      both(s => { const x = -22 + s * 26; box(m, [x, 113.8, -61], [12, 5, 34], 2, C.pad); tube(m, [[x, 107, -84], [x, 107, -93]], 2.8, C.grip, { round: true }); lathe(m, [x, 107, -84], [0, 0, 1], [[.1, -2], [3.6, -2], [3.6, 2], [.1, 2]], C.frame); for (const z of [-52, -68]) bolt(m, [x, 104.8, z], [0, -1, 0], .9); });
      tube(m, [[-35, 49, -36], [-9, 49, -36]], 1.7, C.frame); tube(m, [[-37, 11, -44], [-7, 11, -44]], 1.7, C.frame);
      both(s => {
        const x = -22 + s * 12; tube(m, [[x, 49, -36], [x, 30, -48]], 1.5, C.frame); tube(m, [[x, 34, -45.5], [x, 13, -58]], 2.4, C.frame); bolt(m, [x + s * 1.6, 49, -36], [s, 0, 0], .9);
        tube(m, [[x, 10, -44], [x, 11, -66]], [2, 2.4], C.frame); box(m, [x, 13.2, -77], [12.5, 2.4, 25], 1, C.plastic); for (let i = 0; i < 7; i++) box(m, [x, 14.6, -68 - i * 3], [10.5, .7, 1.1], .3, C.grip); box(m, [x, 16, -65.5], [12.5, 5, 2], .9, C.plastic); tube(m, [[x, 12, -84], [x, 3, -84]], 1.8, C.plastic);
      });
      box(m, [-22, 18, -37.6], [5, 26, 8], 1, C.frame, {});
    },
    // The two upright handles at the end of the arm pads
    posts(m) { both(s => { const x = -22 + s * 26; tube(m, [[x, 107, -84], [x, 116, -84]], 1.8, C.frame); tube(m, [[x, 115, -84], [x, 131, -84]], 2.2, C.grip, { round: true }); }); },
    // The arm pad on its post, with the knob to take it out
    pad(m) {
      box(m, [85, 57, 0], [4.2, 26, 4.2], .6, C.frame); box(m, [90, 70, 0], [14, 1.4, 20], .5, C.frame, { turn: -46 });
      box(m, [91.4, 76.6, 0], [33, 6, 46], 2.6, C.pad, { turn: -46 }); both(s => tube(m, [[80.6, 87, s * 23.05], [102.2, 64.6, s * 23.05]], .25, C.strap, { seg: 5 }));
    },
    // The piece the press arms hang on: swings from the top bar
    swing(m) {
      both(s => { box(m, [42, 181, s * 7.6], [6, 48, 3.4], 1.2, C.frame); bolt(m, [42, 200, s * 9.3], [0, 0, s], 1.6); bolt(m, [42, 175, s * 9.3], [0, 0, s], 1.2); bolt(m, [42, 159.6, s * 14], [0, 1, 0], 1.7); });
      tube(m, [[42, 175, -7], [42, 175, 7]], 1, C.steel, { seg: 8 }); tube(m, [[42, 189, -7], [42, 189, 7]], 1.2, C.frame, { seg: 8 }); pulley(m, [42, 175, 0]);
      box(m, [42, 154, 0], [10, 11.5, 38], 2.8, C.plastic); print(m, [47.06, 154, 0], [0, 0, -15], [0, 7.5, 0], 'logo', C.plastic);
      box(m, [46, 142.6, 0], [2, 11, 17], .7, C.plastic); print(m, [47.06, 142.6, 0], [0, 0, -16], [0, 10, 0], 'g2', C.plastic); both(s => lathe(m, [42, 146.5, s * FLY], [0, 1, 0], [[2.6, 0], [2.6, 2.5]], C.frame));
    },
    // One press arm (the right one): tube, foam roller, yellow handle
    arm(m, s = 1) {
      tube(m, bend([[42, 143.5, s * 2], [42, 143.5, s * 25], [42.5, 134, s * 36], [43, 100, s * FOAMZ]], 15, 8), 3.3, C.frame);
      lathe(m, [43, 100, s * FOAMZ], [0, 1, 0], [[.1, 0], [5.6, 0], [6.4, .8], [6.4, 24.2], [5.6, 25], [3.4, 25]], C.foam, 24); bolt(m, [43, 100, s * FOAMZ], [0, -1, 0], 1.2);
    },
    handle(m, s = 1) {
      tube(m, bend([[43, 101, s * (FOAMZ + 2)], [43, 93, s * (FOAMZ + 7)], [43.4, 84.5, s * (FOAMZ + 5)], [44, 84, s * 36]], 7, 7), 1.9, C.yellow);
      tube(m, [[44, 84, s * 37], [44, 84, s * 23]], 2.1, C.grip, { round: true });
    },
    // The leg arm hangs straight down here. Its turning point is KNEE.
    leg(m) { tube(m, [[90, 48, 0], [90, 46 - ARM - 4, 0]], [3, 3.6], C.frame, { up: [1, 0, 0] }); lathe(m, KNEE, [0, 0, 1], [[.1, -4], [4, -4], [4, 4], [.1, 4]], C.frame); both(s => bolt(m, [90, 46, s * 4], [0, 0, s])); },
    rolls(m) { both(s => roller(m, [90, 46 - ARM, s * 3.4], [90, 46 - ARM, s * 26], 5.4)); },
    // Around 0,0,0
    latbar(m) { tube(m, [[0, 0, -59], [0, 0, 59]], 1.35, C.frame); both(s => tube(m, [[0, 0, s * 30], [0, 0, s * 59]], 2.05, C.foam, { round: true })); lathe(m, [0, 1.2, 0], [0, 1, 0], [[.8, 0], [.8, 2.2]], C.steel, 8); },
    curlbar(m) { tube(m, [[0, 0, -26], [0, 0, 26]], 1.4, C.frame); both(s => tube(m, [[0, 0, s * 8], [0, 0, s * 26]], 1.95, C.grip, { round: true })); tube(m, [[0, 0, -6], [0, 0, 6]], 2.2, C.frame); box(m, [0, -2, 0], [1, 4, 5], .4, C.frame); },
    strap(m) { lathe(m, [0, 0, 0], [0, 1, 0], [[6.1, -3], [6.5, -2.6], [6.5, 2.6], [6.1, 3]], C.strap); },
    mat(m) { box(m, [0, .6, 0], [186, 1.2, 60], .8, C.mat); },
    bag(m) {
      const r = 17; lathe(m, [0, 0, 0], [0, 1, 0], [[.1, 66], [r * .8, 66.3], [r * .97, 68], [r, 71], [r, 90]], C.red, 30); lathe(m, [0, 0, 0], [0, 1, 0], [[r + .1, 90], [r + .1, 146]], C.black, 30); lathe(m, [0, 0, 0], [0, 1, 0], [[r, 146], [r, 164], [r * .9, 169], [r * .55, 174], [.1, 175]], C.red, 30);
      for (const y of [90, 146]) lathe(m, [0, y, 0], [0, 1, 0], [[r + .2, -.5], [r + .5, 0], [r + .2, .5]], C.strap, 30);
      for (let i = 0; i < 4; i++) { const a = i * 90 * rad + .8, c = Math.cos(a), d = Math.sin(a); tube(m, [[c * (r + .5), 148, d * (r + .5)], [c * (r + .5), 164, d * (r + .5)], [c * r * .6, 174, d * r * .6], [0, 193, 0]], [.4, 1.8], C.strap, { seg: 6 }); }
      ball(m, [0, 194, 0], 1.6, C.steel); chain(m, [0, 194, 0], [0, 226, 0], 0, 1.3);
    },
    // A piece of bare wall, its face at x = 0. Only the side you stand at, so it never hides you
    wall(m) {
      const n = [-1, 0, 0], face = (y0, y1, x, col) => quad(m, [[x, y0, -78], [x, y0, 78], [x, y1, 78], [x, y1, -78]], [n, n, n, n], col);
      face(9, 212, 0, C.wall); face(0, 9, -1.2, C.skirt); const up = [0, 1, 0]; quad(m, [[-1.2, 9, -78], [0, 9, -78], [0, 9, 78], [-1.2, 9, 78]], [up, up, up, up], C.skirt);
      for (const s of [1, -1]) { const e = [0, 0, s]; quad(m, [[0, 0, s * 78], [7, 0, s * 78], [7, 212, s * 78], [0, 212, s * 78]], [e, e, e, e], C.skirt); }
      quad(m, [[0, 212, -78], [7, 212, -78], [7, 212, 78], [0, 212, 78]], [up, up, up, up], C.skirt);
    },
    // One weight plate, one high (stretched to size), with half a pin hole at the bottom and the rest of it in the plate below
    plate1(m) { box(m, [0, 0, 0], [22, 1, 23], .015, C.plate); },
    hole(m) {
      const n = [1, 0, 0], x = 11.06, w = .78, N = 10, arch = (y, h, s) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI, b = (i + 1) / N * Math.PI; tri(m, [x, y, 0], [x, y + s * Math.sin(a) * h, Math.cos(a) * w], [x, y + s * Math.sin(b) * h, Math.cos(b) * w], n, n, n, C.inside); } };
      quad(m, [[x, -.5, -w], [x, -.5, w], [x, -.3, w], [x, -.3, -w]], [n, n, n, n], C.inside); arch(-.3, .17, 1); arch(.5, .13, -1);
      quad(m, [[x, -.5, -11.4], [x, -.5, 11.4], [x, -.482, 11.4], [x, -.482, -11.4]], [n, n, n, n], C.inside); // the seam
    },
    // The top weight is another block: thicker, a bit smaller and set back, with a seam across it and the bolt of the cable on top. 0 = its underside
    top(m) { box(m, [-1, 3.3, 0], [18.8, 6.2, 20.6], .5, C.plate); },
    stud(m) {
      const n = [1, 0, 0], x = 8.46, bar = (y, z, h, w) => quad(m, [[x, y - h, z - w], [x, y - h, z + w], [x, y + h, z + w], [x, y + h, z - w]], [n, n, n, n], C.inside);
      bar(3.3, 0, .07, 9.8); bar(2.1, 2.1, 1.7, .07); bar(2.1, -2.1, 1.7, .07);
      lathe(m, [0, 6.4, 0], [0, 1, 0], [[.9, 0], [.9, 3.4]], C.steel, 10); lathe(m, [0, 8.6, 0], [0, 1, 0], [[.01, 0], [1.7, 0], [1.7, 1.5], [.01, 1.5]], C.steel, 6);
    },
    // The pin: straight in, and outside it bends down
    pin(m) { tube(m, bend([[4, 0, 0], [13.6, 0, 0], [15.2, -4.6, -1.5]], 2, 5), .62, C.steel, { seg: 10, round: true }); },
    link(m) { chain(m, [0, 0, 0], [0, 9, 0]); },
    floor(m) { const n = [0, 1, 0]; quad(m, [[-300, 0, -300], [300, 0, -300], [300, 0, 300], [-300, 0, 300]], [n, n, n, n], [.66, .64, .6, 0], Array(4).fill([-3, -3])); },
    unit(m) { // a rod from 0 to 1 with ball ends; the last number says which end a point belongs to
      const N = 14, rows = []; for (let i = 0; i <= 5; i++) rows.push([-Math.cos(i / 5 * 90 * rad), Math.sin(i / 5 * 90 * rad), 0]); for (let i = 0; i <= 5; i++) rows.push([Math.sin(i / 5 * 90 * rad), Math.cos(i / 5 * 90 * rad), 1]);
      const p = (r, k) => { const a = k / N * 2 * Math.PI; return [r[1] * Math.cos(a), r[0] + r[2] * 1e-3, r[1] * Math.sin(a)]; };
      for (let i = 1; i < rows.length; i++) for (let k = 0; k < N; k++) { const q = [p(rows[i - 1], k), p(rows[i - 1], k + 1), p(rows[i], k + 1), p(rows[i], k)], u = [rows[i - 1], rows[i - 1], rows[i], rows[i]].map(r => [r[2], 0]); if (i === 6) { quadRaw(m, q, u); continue; } quad(m, q, q.map(unit), [1, 1, 1, 0], u); }
    },
  };
  function quadRaw(m, q, u) { const n = q.map(p => unit([p[0], 0, p[2]])), ord = [[0, 2, 1], [0, 3, 2]]; for (const o of ord) { for (const i of o) m.v.push(...q[i], ...n[i], 1, 1, 1, 0, ...u[i]); m.n += 3; } }
  function roller(m, a, b, r) { const d = unit(sub(b, a)), l = len(sub(b, a)); lathe(m, a, d, [[.1, 0], [r * .7, 0], [r * .94, .7], [r, 2], [r, l - 2], [r * .94, l - .7], [r * .7, l], [r * .68, l + .8], [.1, l + 1]], C.pad, 24); }
  function knob(m, at) { lathe(m, at, [0, 0, 1], [[1.4, 0], [1.4, 2], [3.4, 2], [3.7, 2.6], [3.7, 4.6], [3.2, 5.2], [.1, 5.3]], C.plastic, 12); }

  /* ---------- Graphics chip ---------- */

  // His shadow on himself, the pads and the mat: a picture seen from the sun, that only says how far away he is
  const SUNSIDE = `vec3 sunside(vec3 p) { vec3 L = normalize(uSun), r = normalize(vec3(L.z, 0., -L.x)), q = p - uTurn; return vec3(dot(q, r), dot(q, cross(L, r)), -dot(q, L)) / 130.; }`;
  const LIT = SUNSIDE + `
    uniform sampler2D uDepth; uniform float uSunny;
    float lit(vec3 p, vec3 n) {
      if (uSunny < .5) return 1.; vec3 s = sunside(p + n * 1.3) * .5 + .5; if (abs(s.x - .5) > .49 || abs(s.y - .5) > .49) return 1.;
      float a = 0., z = s.z - .0022, spin = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) * 1.5;
      for (int i = 0; i < 9; i++) { float k = float(i), t = k * 2.4 + spin; a += step(z, texture2D(uDepth, s.xy + vec2(cos(t), sin(t)) * sqrt((k + .5) / 9.) * .0034).r); }
      return a / 9.;
    }`;
  const VERT = `
    attribute vec3 aP, aN; attribute vec4 aC; attribute vec2 aU;
    uniform mat4 uM; uniform vec4 uCam; uniform vec3 uTurn; uniform vec4 uFit; uniform float uFar, uGrow, uShadow; uniform vec4 uA, uB; uniform vec3 uSun; uniform vec4 uTint;
    varying vec3 vN; varying vec4 vC; varying vec2 vU; varying vec3 vP;
    void main() {
      vec3 p, n; vC = aC; vU = aU;
      if (uA.w > 0.) {
        vec3 d = uB.xyz - uA.xyz; float l = length(d); d = l > .001 ? d / l : vec3(0., 1., 0.);
        vec3 s = normalize(cross(d, abs(d.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), t = cross(s, d);
        n = normalize(s * aN.x + d * aN.y + t * aN.z); p = mix(uA.xyz, uB.xyz, aU.x) + (s * aP.x + d * aP.y + t * aP.z) * (mix(uA.w, uB.w, aU.x) + uGrow); vC = uTint; vU = vec2(-1.);
      } else { p = (uM * vec4(aP, 1.)).xyz; n = normalize((uM * vec4(aN, 0.)).xyz); p += n * uGrow; if (uTint.a >= 0.) vC = uTint; }
      if (uShadow > 0.) p = vec3(p.x - uSun.x / uSun.y * p.y, .12, p.z - uSun.z / uSun.y * p.y);
      vN = n; vP = p; vec3 q = p - uTurn;
      float d = q.x * uCam.x + q.z * uCam.y; vec3 v = vec3(q.x * uCam.y - q.z * uCam.x, q.y * uCam.w - d * uCam.z, q.y * uCam.z + d * uCam.w);
      v /= 1. - v.z / uFar; // the depth too, or tall parts cut through each other
      gl_Position = vec4(v.xy * uFit.xy + uFit.zw, -v.z / 900., 1.);
    }`;
  const FRAG = `
    precision highp float;
    varying vec3 vN; varying vec4 vC; varying vec2 vU; varying vec3 vP;
    uniform sampler2D uTex; uniform vec4 uCam; uniform vec3 uSun, uTurn; uniform vec4 uFlat; uniform float uShadow, uSoft; ${LIT}
    float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
    void main() {
      float edge = 1. - smoothstep(70., 175., length(vP.xz - uTurn.xz));
      if (uShadow > 0.) { gl_FragColor = vec4(0., 0., 0., .42 * edge); return; }
      if (uFlat.a > 0.) { gl_FragColor = vec4(uFlat.rgb * uFlat.a, uFlat.a); return; }
      if (vU.x < -2.) { float k = .62 + .3 * noise(vP.xz * .06) + .16 * noise(vP.xz * .35) + .06 * noise(vP.xz * 1.7); float a = edge * .8; gl_FragColor = vec4(vC.rgb * k * .72 * a, a); return; }
      vec3 n = normalize(vN), eye = normalize(vec3(uCam.x * uCam.w, uCam.z, uCam.y * uCam.w)), sun = normalize(uSun), base = vC.rgb;
      if (vU.x >= 0.) { vec4 t = texture2D(uTex, vU); base = mix(base, t.rgb, t.a); }
      if (dot(n, eye) < 0. && uSoft < .5) n = -n;
      float sunny = lit(vP, n), day = max(dot(n, sun), 0.) * sunny, sky = .5 + .5 * n.y, fill = max(dot(n, normalize(vec3(-eye.z, .3, eye.x))), 0.);
      vec3 c = base * (mix(.62, .92, sky) * mix(.68, 1., sunny) + .62 * day + .2 * fill);
      float g = vC.a, sh = pow(max(dot(n, normalize(sun + eye)), 0.), mix(10., 60., g)), rim = pow(1. - max(dot(n, eye), 0.), 3.);
      c += vec3(.96, .98, 1.) * (sh * g * .75 * sunny + rim * (.2 + .2 * g)) + vec3(.6, .7, .8) * g * .16 * pow(max(n.y, 0.), 2.);
      gl_FragColor = vec4(min(c, 1.), 1.);
    }`;

  // The person has his own way of drawing: a photo of skin, a picture of all small bumps, and light that goes a little into the skin
  const VERT2 = `
    attribute vec3 aP, aN; attribute vec4 aC; attribute vec2 aU;
    uniform mat4 uM; uniform vec4 uCam; uniform vec3 uTurn; uniform vec4 uFit; uniform float uFar, uShadow; uniform vec3 uSun;
    varying vec3 vN, vP; varying vec4 vC; varying vec2 vU; ${SUNSIDE}
    void main() {
      vec3 p = (uM * vec4(aP, 1.)).xyz; vN = (uM * vec4(aN, 0.)).xyz; vC = aC; vU = aU;
      if (uShadow > 1.5) { vP = p; gl_Position = vec4(sunside(p), 1.); return; }
      if (uShadow > 0.) p = vec3(p.x - uSun.x / uSun.y * p.y, .12, p.z - uSun.z / uSun.y * p.y);
      vP = p; vec3 q = p - uTurn;
      float d = q.x * uCam.x + q.z * uCam.y; vec3 v = vec3(q.x * uCam.y - q.z * uCam.x, q.y * uCam.w - d * uCam.z, q.y * uCam.z + d * uCam.w);
      v /= 1. - v.z / uFar;
      gl_Position = vec4(v.xy * uFit.xy + uFit.zw, -v.z / 900., 1.);
    }`;
  const FRAG2 = `
    #extension GL_OES_standard_derivatives : enable
    precision highp float;
    varying vec3 vN, vP; varying vec4 vC; varying vec2 vU;
    uniform sampler2D uSkin, uBumps, uBits; uniform vec4 uCam; uniform vec3 uSun, uTurn; uniform float uShadow, uSoft; ${LIT}
    vec3 real(vec3 c) { return c * c * (.3 + .7 * c); } // from screen colors to light, and back below
    void main() {
      if (uShadow > 0.) { gl_FragColor = vec4(0., 0., 0., .42 * (1. - smoothstep(70., 175., length(vP.xz - uTurn.xz)))); return; }
      vec3 n = normalize(vN), eye = normalize(vec3(uCam.x * uCam.w, uCam.z, uCam.y * uCam.w)), sun = normalize(uSun);
      float kind = floor(vC.z + .5), open = vC.x, alpha = 1.; vec3 base; float shine = .16, hard = 18., soft = 0.;
      if (kind < .5) {
        base = real(texture2D(uSkin, vU).rgb); soft = 1.; shine = .3; hard = 22.;
        #ifdef GL_OES_standard_derivatives
        vec3 b = texture2D(uBumps, vU).xyz * 2. - 1., dx = dFdx(vP), dy = dFdy(vP); vec2 ux = dFdx(vU), uy = dFdy(vU);
        vec3 px = cross(dy, n), py = cross(n, dx), t = px * ux.x + py * uy.x, bt = px * ux.y + py * uy.y; float big = max(dot(t, t), dot(bt, bt));
        if (big > 0.) { float k = inversesqrt(big); n = normalize(n * b.z + (t * b.x - bt * b.y) * k * BUMP); }
        #endif
      }
      else if (kind < 1.5) { float band = step(vU.x, .156), seam = max(1. - abs(vU.x - .156) * 260., 1. - abs(vU.y - .042) * 420.); base = mix(vec3(.05, .066, .086), vec3(.022, .028, .036), band) * (1. - .5 * clamp(seam, 0., 1.)); shine = .05; hard = 8.; }
      else if (kind > 4.5) { float cuff = 1. - smoothstep(.3, .315, vU.x), line = max(1. - abs(vU.x - .3) * 90., 1. - abs(vU.x - .08) * 90.); base = mix(real(vec3(.36, .68, .95)), vec3(.62, .66, .7), cuff) * (1. - .55 * clamp(line, 0., 1.)); shine = .38; hard = 26.; } // boxing glove with a light cuff
      else { vec4 t = texture2D(uBits, vU); alpha = t.a; base = real(t.rgb / max(t.a, .01)); if (kind < 2.5) { shine = .15; alpha = 1.; } else if (kind < 3.5) { shine = 1.2; hard = 90.; alpha = 1.; } else { shine = .22; hard = 14.; } }
      if (kind > .5 && kind < 1.5 && !gl_FrontFacing) { n = -n; open *= .35; }
      if (kind > 3.5 && kind < 4.5) { if (uSoft < .5 ? alpha < .55 : alpha >= .55 || alpha < .02) discard; if (uSoft < .5) alpha = 1.; if (dot(n, eye) < 0.) n = -n; }
      base = mix(base, vec3(1., .125, .004) * (.7 + .7 * dot(base, vec3(.33))), vC.y * .94);
      float sunny = lit(vP, normalize(vN)), d = dot(n, sun), side = max(dot(n, normalize(vec3(-eye.z, .25, eye.x))), 0.), back = max(dot(n, normalize(vec3(-sun.x, .35, -sun.z))), 0.);
      vec3 wrap = soft > .5 ? vec3(.34, .16, .1) : vec3(.12), day = clamp((d + wrap) / (1. + wrap), 0., 1.) * mix(.55, 1., open) * mix(soft > .5 ? vec3(.07, .02, .015) : vec3(0.), vec3(1.), sunny);
      vec3 shade = mix(vec3(open), pow(vec3(open), vec3(.72, 1.06, 1.16)), soft); // folds in skin go red, not grey
      vec3 light = vec3(1.95, 1.86, 1.74) * day + shade * (mix(vec3(.2, .19, .19), vec3(.42, .47, .54), .5 + .5 * n.y) + vec3(.3, .32, .36) * side + vec3(.2, .26, .34) * back);
      vec3 c = base * light; float face = max(dot(n, eye), 0.), sh = pow(max(dot(n, normalize(sun + eye)), 0.), hard);
      c += vec3(1., .97, .92) * shine * open * (sh * step(0., d) * sunny * (.25 + .75 * pow(1. - face, 2.)) + .3 * pow(1. - face, 4.) * (.4 + .6 * max(n.y, 0.)));
      c = c * (1. + c * .12) / (1. + c * .62); c = sqrt(max(c, 0.)); // bright spots never burn out
      gl_FragColor = vec4(min(c, 1.) * alpha, alpha);
    }`.replace('BUMP', '.75');

  // His pictures are read in the background. Until then nothing is drawn, and when one is broken he gets one plain color there
  const pics = {}; let waiting = 0, whenReady = () => {};
  if (HUMAN && typeof Image !== 'undefined' && typeof document !== 'undefined') for (const [k, src] of Object.entries(HUMAN.pictures)) { waiting++; const i = new Image(), done = ok => { pics[k] = ok ? i : null; if (!--waiting) { if (G) G = null; whenReady(); } }; i.onload = () => done(true); i.onerror = () => done(false); i.src = src; }

  let G = null, dead = false;
  function start() {
    if (dead || typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, stencil: true, depth: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
    if (!gl) { dead = true; return null; }
    const make = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
    const prog = gl.createProgram();
    try { gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG)); } catch (e) { if (!gl.isContextLost()) { dead = true; console.warn('3D: ' + e.message); } return null; }
    ['aP', 'aN', 'aC', 'aU'].forEach((n, i) => gl.bindAttribLocation(prog, i, n)); gl.linkProgram(prog); gl.useProgram(prog);
    const u = {}; for (const n of ['uM', 'uCam', 'uTurn', 'uFit', 'uFar', 'uGrow', 'uShadow', 'uA', 'uB', 'uSun', 'uTint', 'uTex', 'uFlat', 'uDepth', 'uSunny', 'uSoft']) u[n] = gl.getUniformLocation(prog, n);
    let man = null; if (HUMAN) {
      gl.getExtension('OES_standard_derivatives'); const p2 = gl.createProgram(), u2 = {};
      try { gl.attachShader(p2, make(gl.VERTEX_SHADER, VERT2)); gl.attachShader(p2, make(gl.FRAGMENT_SHADER, FRAG2)); } catch (e) { if (!gl.isContextLost()) { dead = true; console.warn('3D: ' + e.message); } return null; }
      ['aP', 'aN', 'aC', 'aU'].forEach((n, i) => gl.bindAttribLocation(p2, i, n)); gl.linkProgram(p2); gl.useProgram(p2);
      for (const n of ['uM', 'uCam', 'uTurn', 'uFit', 'uFar', 'uShadow', 'uSun', 'uSoft', 'uSkin', 'uBumps', 'uBits', 'uDepth', 'uSunny']) u2[n] = gl.getUniformLocation(p2, n);
      [['uSkin', 'skin', [225, 175, 145, 255]], ['uBumps', 'bumps', [128, 128, 255, 255]], ['uBits', 'bits', [60, 60, 64, 255]]].forEach(([name, k, plain], i) => {
        gl.uniform1i(u2[name], i + 1); gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, k === 'bits');
        if (pics[k]) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pics[k]); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(plain));
        for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, pics[k] ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v); if (pics[k]) gl.generateMipmap(gl.TEXTURE_2D);
      });
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.activeTexture(gl.TEXTURE0); man = { prog: p2, u: u2, sun: null };
      if (gl.getExtension('WEBGL_depth_texture')) { // no such thing on this phone: then only the shadow on the floor
        const size = 1024, f = gl.createFramebuffer(), t = [gl.createTexture(), gl.createTexture()]; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.activeTexture(gl.TEXTURE4);
        t.forEach((x, i) => { gl.bindTexture(gl.TEXTURE_2D, x); if (i) gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, v); gl.framebufferTexture2D(gl.FRAMEBUFFER, i ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); });
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) man.sun = { f, size, depth: t[1] }; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0);
      }
      for (const [p, q] of [[p2, u2], [prog, u]]) { gl.useProgram(p); gl.uniform1i(q.uDepth, 4); gl.uniform1f(q.uSunny, 0); }
    }
    const parts = {}; const put = (name, fn) => { const m = mesh(); fn(m); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW); parts[name] = { b, n: m.n }; };
    for (const n in PARTS) if (n !== 'arm' && n !== 'handle') put(n, PARTS[n]);
    for (const n of ['arm', 'handle']) { put(n + 'R', m => PARTS[n](m, 1)); put(n + 'L', m => PARTS[n](m, -1)); }
    // The person: his skin moves, so its places are sent every time. The gloves keep their shape
    const H = {}; if (HUMAN) {
      const list = (type, data, how) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, how); return b; }, T = HUMAN.tris(HUMAN.SKIN), g = HUMAN.mesh.glove, still = new Float32Array(g.n * 6);
      H.skin = { place: list(gl.ARRAY_BUFFER, HUMAN.total * 24, gl.DYNAMIC_DRAW), color: list(gl.ARRAY_BUFFER, HUMAN.total * 16, gl.DYNAMIC_DRAW), uv: list(gl.ARRAY_BUFFER, HUMAN.places(HUMAN.SKIN), gl.STATIC_DRAW), tris: list(gl.ELEMENT_ARRAY_BUFFER, T, gl.STATIC_DRAW), n: T.length, key: null };
      for (let i = 0; i < g.n; i++) { still.set(g.P.subarray(i * 3, i * 3 + 3), i * 6); still.set(g.D.subarray(i * 3, i * 3 + 3), i * 6 + 3); }
      H.glove = { place: list(gl.ARRAY_BUFFER, still, gl.STATIC_DRAW), color: list(gl.ARRAY_BUFFER, HUMAN.paint(['glove']), gl.STATIC_DRAW), uv: list(gl.ARRAY_BUFFER, HUMAN.places(['glove']), gl.STATIC_DRAW), tris: list(gl.ELEMENT_ARRAY_BUFFER, g.tris, gl.STATIC_DRAW), n: g.tris.length };
    }
    for (let i = 0; i < 4; i++) gl.enableVertexAttribArray(i);
    const sheet = document.createElement('canvas'); sheet.width = sheet.height = 1024;
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { gl, canvas, prog, u, man, parts, H, put, sheet, drawn: '', on: null };
  }

  // The prints on the machine
  function prints(plates, pin) {
    const key = plates + '/' + pin; if (G.drawn === key) return; G.drawn = key;
    const c = G.sheet.getContext('2d'), gl = G.gl, font = '"Helvetica Neue", Arial, sans-serif'; c.clearRect(0, 0, 1024, 1024); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.save(); c.fillStyle = '#f4f6f7'; c.font = `800 190px ${font}`; c.translate(256, 104); c.transform(1, 0, -.06, 1, 0, 0); c.fillText('elite', 0, 0, 440); c.font = `700 46px ${font}`; c.fillText('F I T N E S S', 82, 118, 260); c.restore();
    c.strokeStyle = '#d8232a'; c.lineWidth = 9; c.beginPath(); c.moveTo(40, 188); c.lineTo(206, 188); c.lineTo(228, 150); c.lineTo(246, 232); c.lineTo(262, 188); c.lineTo(480, 188); c.stroke();
    c.fillStyle = '#c3d82e'; c.font = `900 150px ${font}`; c.fillText('G2', 640, 84, 220);
    c.fillStyle = '#dfe3e6'; c.fillRect(512, 176, 128, 288); c.fillStyle = '#22262a'; c.font = `800 22px ${font}`; c.fillText('⚠ WARNING', 576, 200, 116); for (let y = 226; y < 450; y += 13) c.fillRect(524, y, 70 + (y * 37 % 36), 4);
    c.fillStyle = '#15181a'; c.fillRect(896, 0, 96, 1024);
    const row = 1024 / plates; for (let i = 1; i <= plates; i++) { const y = (i - 1) * row, on = i === pin; c.fillStyle = on ? '#7cc7ff' : '#15181a'; c.fillRect(902, y + row * .14, 84, row * .72); c.strokeStyle = on ? '#7cc7ff' : '#f4f6f7'; c.lineWidth = 4; c.strokeRect(904, y + row * .16, 80, row * .68); c.fillStyle = on ? '#0d1317' : '#f4f6f7'; c.font = `800 ${Math.min(54, row * .66)}px ${font}`; c.fillText(i, 944, y + row * .53, 70); }
    c.strokeStyle = '#4c5359'; c.lineWidth = 7; c.lineCap = 'round'; for (let y = 0; y < 6; y++) for (let x = 0; x < 12; x++) { const s = (x + y) % 2 ? 1 : -1, px = 21 + x * 43, py = 534 + y * 43; c.beginPath(); c.moveTo(px - 11, py - 11 * s); c.lineTo(px + 11, py + 11 * s); c.stroke(); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, G.sheet); gl.generateMipmap(gl.TEXTURE_2D);
  }

  const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const move = (x, y, z, sy = 1) => [1, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const around = (p, m) => mul(mul(move(...p), m), move(-p[0], -p[1], -p[2]));
  const turnZ = d => { const c = Math.cos(d * rad), s = Math.sin(d * rad); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; }; // the bottom swings forward when d > 0
  const turnY = d => { const c = Math.cos(d * rad), s = Math.sin(d * rad); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
  const along = (at, d) => { const y = unit(d), x = unit(cross(y, Math.abs(y[2]) > .9 ? [1, 0, 0] : [0, 0, 1])), z = cross(x, y); return [...x, 0, ...y, 0, ...z, 0, ...at, 1]; };

  // s = { W, H, r, S, ox, oy (where the turning point lands), yaw, tilt, turn, mini, machine, pad, press, fly, leg, up, pin, plates, bar, curl, cable, strap, mat, wall, bag, man, held }
  function draw(ctx, s) {
    if (G && G.gl.isContextLost()) G = null;
    if (!G && !(G = start())) return false;
    const { gl, canvas, u, parts, H } = G, P = G.man, w = Math.round(s.W * s.r), h = Math.round(s.H * s.r);
    if (canvas.width < w || canvas.height < h) { canvas.width = Math.max(canvas.width, w); canvas.height = Math.max(canvas.height, h); }
    prints(s.plates, s.pin);
    gl.clearColor(0, 0, 0, 0); gl.stencilMask(255); gl.depthMask(true); gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
    gl.uniform4f(u.uCam, Math.sin(s.yaw * rad), Math.cos(s.yaw * rad), Math.sin(s.tilt * rad), Math.cos(s.tilt * rad)); gl.uniform3f(u.uTurn, ...s.turn); gl.uniform1f(u.uFar, 760);
    gl.uniform4f(u.uFit, 2 * s.S / s.W, 2 * s.S / s.H, 2 * s.ox / s.W - 1, 1 - 2 * s.oy / s.H);
    const y1 = (s.yaw - 38) * rad;
    if (P) { const q = P.u; gl.useProgram(P.prog); gl.uniform4f(q.uCam, Math.sin(s.yaw * rad), Math.cos(s.yaw * rad), Math.sin(s.tilt * rad), Math.cos(s.tilt * rad)); gl.uniform3f(q.uTurn, ...s.turn); gl.uniform1f(q.uFar, 760); gl.uniform4f(q.uFit, 2 * s.S / s.W, 2 * s.S / s.H, 2 * s.ox / s.W - 1, 1 - 2 * s.oy / s.H); gl.uniform3f(q.uSun, Math.sin(y1) * .62, .95, Math.cos(y1) * .62); gl.useProgram(G.prog); }
    gl.uniform3f(u.uSun, Math.sin(y1) * .62, .95, Math.cos(y1) * .62); gl.uniform4f(u.uFlat, 0, 0, 0, 0); gl.uniform1f(u.uShadow, 0); gl.uniform1f(u.uGrow, 0);
    let last = null;
    const show = (name, M = ID, tint = null) => { const p = parts[name]; if (last !== p) { last = p; gl.bindBuffer(gl.ARRAY_BUFFER, p.b); [3, 3, 4, 2].reduce((o, n, i) => { gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, o); return o + n * 4; }, 0); } gl.uniform4f(u.uA, 0, 0, 0, 0); gl.uniformMatrix4fv(u.uM, false, M); gl.uniform4f(u.uTint, ...(tint || [0, 0, 0, -1])); gl.uniform1f(u.uSoft, 0); gl.drawArrays(gl.TRIANGLES, 0, p.n); };
    const rod = (a, b, r, col, r2 = r) => { show0(); gl.uniform4f(u.uA, ...a, r); gl.uniform4f(u.uB, ...b, r2); gl.uniform4f(u.uTint, ...col); gl.uniform1f(u.uSoft, 0); gl.drawArrays(gl.TRIANGLES, 0, parts.unit.n); };
    const show0 = () => { const p = parts.unit; if (last !== p) { last = p; gl.bindBuffer(gl.ARRAY_BUFFER, p.b); [3, 3, 4, 2].reduce((o, n, i) => { gl.vertexAttribPointer(i, n, gl.FLOAT, false, 48, o); return o + n * 4; }, 0); } };

    // The person. s.man = { pose, world (where he stands), work, one, key }
    const man = s.man; if (man) {
      gl.bindBuffer(gl.ARRAY_BUFFER, H.skin.place); gl.bufferSubData(gl.ARRAY_BUFFER, 0, HUMAN.skin(man.pose));
      if (H.skin.key !== man.key) { H.skin.key = man.key; gl.bindBuffer(gl.ARRAY_BUFFER, H.skin.color); gl.bufferSubData(gl.ARRAY_BUFFER, 0, HUMAN.paint(HUMAN.SKIN, man.work, man.one)); }
    }
    const four = m => [m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, m[9], m[10], m[11], 1];
    const person = shadow => {
      const q = P.u, use = (h, M) => { gl.uniformMatrix4fv(q.uM, false, M); gl.bindBuffer(gl.ARRAY_BUFFER, h.place); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ARRAY_BUFFER, h.color); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 16, 0); gl.bindBuffer(gl.ARRAY_BUFFER, h.uv); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 8, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, h.tris); };
      gl.useProgram(P.prog); gl.uniform1f(q.uShadow, shadow); gl.uniform1f(q.uSoft, 0);
      for (const m of man.pose.gloves) { use(H.glove, mul(man.world, four(m))); gl.drawElements(gl.TRIANGLES, H.glove.n, gl.UNSIGNED_SHORT, 0); }
      use(H.skin, man.world); const n = HUMAN.solid, k = HUMAN.closed; if (!shadow) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); } // you never see the inside of his skin
      gl.drawElements(gl.TRIANGLES, k, gl.UNSIGNED_SHORT, 0);
      if (!shadow) { gl.cullFace(gl.FRONT); gl.drawElements(gl.TRIANGLES, n - k, gl.UNSIGNED_SHORT, k * 2); gl.cullFace(gl.BACK); } gl.drawElements(gl.TRIANGLES, n - k, gl.UNSIGNED_SHORT, k * 2); // the shorts: first the inside, then the outside
      gl.disable(gl.CULL_FACE); gl.drawElements(gl.TRIANGLES, H.skin.n - n, gl.UNSIGNED_SHORT, n * 2);
      if (!shadow) { gl.uniform1f(q.uSoft, 1); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, H.skin.n - n, gl.UNSIGNED_SHORT, n * 2); gl.depthMask(true); } // the thin ends of the hair
      gl.useProgram(G.prog); last = null;
    };

    // First from the sun, then the real picture
    if (man && P.sun) { const t = P.sun; gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, t.size, t.size); gl.disable(gl.BLEND); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); person(2); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, t.depth); gl.activeTexture(gl.TEXTURE0); gl.enable(gl.BLEND); }
    if (P) for (const [p, q] of [[P.prog, P.u], [G.prog, u]]) { gl.useProgram(p); gl.uniform1f(q.uSunny, man && P.sun ? 1 : 0); }
    gl.viewport(0, canvas.height - h, w, h); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, canvas.height - h, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    const T = 74 / s.plates, py = i => 10 + (s.plates - i + .5) * T + (i <= s.pin ? s.up : 0); // the middle of a plate
    const swing = around(PRESS, turnZ(s.press == null ? REST : s.press)), fly = k => mul(swing, around([42, 0, k * FLY], turnY(k * (s.fly || 0)))), legM = around(KNEE, turnZ(s.leg == null ? 11 : s.leg));
    const held = s.held || '', all = pass => {
      if (s.machine) {
        show('base'); show('posts'); if (s.pad) show('pad'); show('swing', swing); show('armR', fly(1)); show('armL', fly(-1)); show('handleR', fly(1)); show('handleL', fly(-1)); show('leg', legM); show('rolls', legM);
        if (!s.bar) show('latbar', move(92, 221, 0)); if (!s.curl) { show('curlbar', move(127, 12.6, 0)); }
        for (let i = 2; i <= s.plates; i++) { const M = move(TOWER, py(i), 0, T); show('plate1', M, i <= s.pin ? C.up : null); if (pass) show('hole', M); }
        const head = move(TOWER, py(1) - T / 2 + .35, 0); show('top', head, C.up); if (pass) show('stud', head);
        show('pin', move(TOWER, py(s.pin) - T / 2 + .7, 0)); if (pass) show('nums');
      }
      if (s.wall && pass && Math.sin(s.yaw * rad) < .02) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); show('wall', move(s.wall, 0, 0)); gl.disable(gl.CULL_FACE); }
      if (s.mat) show('mat', move(...s.mat)); if (s.bag) show('bag', s.bag);
      if (s.bar) show('latbar', move(...s.bar)); if (s.curl) show('curlbar', move(...s.curl));
      if (s.strap) show('strap', along(...s.strap));
      if (s.cable) { const [a, b, c] = s.cable, d = sub(b, a), L = len(d), n = unit(d), k = Math.min(L * .4, c || 8); rod(a, add(b, n, -k), .45, C.cable); rod(add(b, n, -k), add(b, n, -k), 1.9, C.plastic); show('link', along(add(b, n, -k), n)); }
      if (man) person(pass ? 0 : 1);
    };
    // Floor, then the shadow on it (each spot only once), then everything
    if (!s.mini) {
      gl.depthMask(false); show('floor'); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.uniform1f(u.uShadow, 1); all(false); gl.uniform1f(u.uShadow, 0); gl.disable(gl.STENCIL_TEST); gl.depthMask(true);
    }
    // A blue edge around what you hold or hook on to
    if (held) {
      gl.uniform4f(u.uFlat, .486, .78, 1, 1); gl.uniform1f(u.uGrow, s.mini ? 1.6 : 1.05); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
      if (held === 'handles') { show('handleR', fly(1)); show('handleL', fly(-1)); } if (held === 'foam') { show('armR', fly(1)); show('armL', fly(-1)); } if (held === 'posts') show('posts'); if (held === 'rolls') show('rolls', legM); if (held === 'bar') show('latbar', move(...s.bar)); if (held === 'curl') show('curlbar', move(...s.curl)); if (held === 'strap') show('strap', along(...s.strap));
      gl.disable(gl.CULL_FACE); gl.uniform4f(u.uFlat, 0, 0, 0, 0); gl.uniform1f(u.uGrow, 0);
    }
    all(true);
    ctx.drawImage(canvas, 0, 0, w, h, 0, 0, s.W, s.H);
    return true;
  }
  PARTS.nums = m => print(m, [TOWER + 14.72, 47, 7.1], [1.3, 0, -5], [0, 74, 0], 'nums', C.shroud); // on the left cover, right beside the opening, from the first to the last plate

  return { draw, REST, PRESS, GRIP, FLY, FOAMZ, KNEE, ARM, LOW, HIGH, C, waiting: () => waiting > 0, onReady: f => { whenReady = f; }, ready: () => HUMAN && !waiting && !!(G || (G = start())) };
})();
