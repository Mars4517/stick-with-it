'use strict';
// The moving stickmen. Each exercise has a start pose and an end pose, in cm.
// This file bends the elbows and knees to fit, draws the machine around them and lifts the weight plates.
//
// Orange = the muscle that works. Blue = what you hold and where it hooks on.
// The real machine around them is in gym.js, in 3D. m: true = done on that machine. What is off in plans.js still has the old flat drawing.
// Points are [forward, up, sideways] as seen by the stickman. Angles are in degrees:
//   [swing, out]  swing 0 = hanging down, 90 = straight ahead, 180 = up, below 0 = behind. out 90 = straight out to the side.

const STICK = (() => {
  const UPPER = 28, FORE = 31, THIGH = 43, SHIN = 43, LOW = 24, HIGH = 26, FOOT = 16;
  const COL = { body: [243, 241, 236], far: [126, 136, 144], work: '#ff8a3d', hold: '#7cc7ff', frame: '#3a434a', pad: '#5b6771', padDark: '#424c55', plate: '#414b53', lifted: '#96a1a9', cable: '#7d8890', mat: '#1f252a', back: '#191d21' };

  const sin = d => Math.sin(d * Math.PI / 180), cos = d => Math.cos(d * Math.PI / 180);
  const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k, p[2] + q[2] * k];
  const sub = (p, q) => add(p, q, -1);
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const len = p => Math.hypot(...p);
  const unit = p => { const l = len(p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
  const mid = (p, q, k = .5) => add(p, sub(q, p), k);
  const mix = (a, b, t) => typeof a === 'number' ? a + (b - a) * t
    : Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t))
    : a && typeof a === 'object' ? Object.fromEntries(Object.keys(a).map(k => [k, k in b ? mix(a[k], b[k], t) : a[k]])) : a;

  /* ---------- Poses ---------- */

  const BASE = { hip: [0, 89], lean: 2, bend: 0, head: 0, shrug: 0, turn: 0, twist: 0, leg: { f: [0, 4, 11], toe: 0 }, arm: { u: [2, 9], f: [12, 5] } };
  const P = (...p) => Object.assign({}, BASE, ...p);
  const SIT = { hip: [0, 50], lean: -5, leg: { f: [44, 4, 12], toe: 0 } };
  const SEAT = { hip: [0, 58.5], lean: -7, leg: { f: [46, 4, 35], toe: 0, pole: [1, .3, 1.1] } }; // back against the pad, feet beside the rollers
  const SITFRONT = { hip: [12, 59.7], lean: -5, leg: { f: [56.5, 4, 27], toe: 0, pole: [1, .3, .5] } }; // on the front half of the seat, under the high pulley
  const PREACH = { hip: [19.7, 59.5], lean: 14, head: 8, leg: { f: [54, 4, 35], toe: 0, pole: [1, .3, .8] } }; // chest against the arm pad
  const HANG = { hip: [0, 103], lean: 0, arm: { u: [-4, 14], f: [88, 4] } };
  const RAIL = { h: [31, 111, 26], pole: [-.6, -1, .4] }; // hands on the ends of the two arm pads

  // Parts of the machine that decide where a hand or a leg goes. k = how far the move is, 0 to 1.
  const pressTurn = k => GYM.REST + 23.5 * k, flyTurn = k => 4 + 70 * k;
  function legTurn(knee, ankle) { // how far the leg arm swings, with its roller against the shin or the heel
    const d = unit(sub(ankle, knee)), n = [-d[1], d[0]]; let lo = -10, hi = 125;
    for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2, p = [GYM.KNEE[0] + GYM.ARM * sin(m) - knee[0], GYM.KNEE[1] - GYM.ARM * cos(m) - knee[1]]; if (p[0] * n[0] + p[1] * n[1] < 9.9) lo = m; else hi = m; }
    return lo;
  }
  const RIGS = {
    press: (p, k, f) => { const a = pressTurn(k), x = GYM.GRIP[0] - GYM.PRESS[0], y = GYM.GRIP[1] - GYM.PRESS[1]; p.arm = { ...p.arm, h: [GYM.PRESS[0] + x * cos(a) - y * sin(a) - f.at, GYM.PRESS[1] + y * cos(a) + x * sin(a), 30] }; },
    fly: (p, k, f) => { const a = flyTurn(k), r = GYM.FOAMZ - GYM.FLY, x = 42.8 + r * sin(a) - 9.6 * cos(a), z = GYM.FLY + r * cos(a) + 9.6 * sin(a); p.arm = { ...p.arm, h: [x - f.at, 135, z] }; },
  };
  const onPad = off => ({ flat: [.719, -.695, 0], y: [.695, .719, 0], off }), hipHand = { flat: [0, -.1, 1], y: [.86, -.5, 0], off: 3 }; // a flat hand on the slanted arm pad, and the left hand on his hip
  const onHip = { h: [3, 94, 20], pole: [-.3, 0, 1] };

  // at = how far from the machine, face = 0 away from it, 180 toward it, 90 toward you. cam = [turn, tilt].
  // first = 'down' when the exercise starts by lowering. between = the hands go between the legs.
  const FIG = {
    chestpress: { hand: 'in', m: true, rig: 'press', held: 'handles', pad: true, at: 46.5, face: 0, cam: [30, 12], work: ['chest', 'triceps'], lift: 34,
      a: P(SEAT, { arm: { h: [2, 84, 30], pole: [-1, -.35, 1] } }),
      b: P(SEAT, { arm: { h: [52, 96, 30], pole: [-1, -.35, 1] } }) },
    pecfly: { m: true, rig: 'fly', held: 'foam', pad: true, at: 46.5, face: 0, cam: [46, 22], work: ['chest'], lift: 30,
      a: P(SEAT, { arm: { h: [0, 125, 40], pole: [-.1, -1, .7] } }),
      b: P(SEAT, { arm: { h: [18, 125, 34], pole: [.2, -1, .5] } }) },
    pushup: { hand: { flat: [0, -1, 0], y: [1, 0, 0], off: 1.3 }, at: 60, face: 0, cam: [22, 12], work: ['chest', 'triceps'], gear: ['mat'], mat: [-98, 78], first: 'down',
      a: P({ hip: [0, 43.6], lean: 68.6, head: 14, leg: { f: [-80.2, 12.3, 9], toe: 51 }, arm: { h: [45, 2.5, 22], pole: [-1, .6, .9] } }),
      b: P({ hip: [5, 19.5], lean: 86.5, head: 14, leg: { f: [-80.2, 12.3, 9], toe: 51 }, arm: { h: [45, 2.5, 22], pole: [-1, .6, .9] } }) },
    dips: { at: 60, face: 0, cam: [28, 10], work: ['chest', 'triceps'], gear: ['dipbars'], first: 'down',
      a: P({ hip: [-9, 120.5], lean: 14, arm: { h: [2, 108, 24], pole: [-1, .2, .6] }, leg: { t: [6, 3], k: [-78, 0], toe: 30 } }),
      b: P({ hip: [-10, 96], lean: 32, arm: { h: [2, 108, 24], pole: [-1, .2, .6] }, leg: { t: [2, 3], k: [-80, 0], toe: 30 } }) },
    dipsup: { at: 60, face: 0, cam: [28, 10], work: ['triceps'], gear: ['dipbars'], first: 'down',
      a: P({ hip: [1, 120], lean: 2, arm: { h: [2, 108, 22], pole: [-1, .1, .12] }, leg: { t: [4, 3], k: [-70, 0], toe: 30 } }),
      b: P({ hip: [2, 90], lean: 5, arm: { h: [2, 108, 22], pole: [-1, .1, .12] }, leg: { t: [4, 3], k: [-70, 0], toe: 30 } }) },

    pulldown: { hand: 'in', m: true, held: 'bar', pad: true, at: 42, face: 0, cam: [32, 12], work: ['lats', 'biceps'], cable: ['high', 'hands'], grip: 'long',
      a: P(SITFRONT, { lean: -3, arm: { h: [28, 160, 34], pole: [-.2, -1, .5] } }),
      b: P(SITFRONT, { lean: -12, arm: { h: [21, 103, 34], pole: [-.4, -1, .5] } }) },
    vpulldown: { at: 62, face: 180, cam: [34, 12], work: ['lats', 'biceps'], gear: ['seat'], cable: ['high', 'hands'], grip: 'v',
      a: P(SIT, { lean: -2, arm: { h: [13, 153, 5], pole: [.2, -1, .4] } }),
      b: P(SIT, { lean: -14, arm: { h: [7, 91, 5], pole: [0, -1, .25] } }) },
    closepull: { hand: 'out', m: true, held: 'bar', pad: true, at: 42, face: 0, cam: [32, 12], work: ['lats', 'biceps'], cable: ['high', 'hands'], grip: 'long',
      a: P(SITFRONT, { lean: -3, arm: { h: [28, 163, 17], pole: [.2, -1, .2] } }),
      b: P(SITFRONT, { lean: -12, arm: { h: [22, 102, 17], pole: [-.2, -1, .2] } }) },
    straightarm: { hand: 'in', m: true, held: 'bar', at: 124, face: 180, cam: [24, 10], work: ['lats'], cable: ['high', 'hands'], grip: 'long',
      a: P({ hip: [-5, 97], lean: 16, leg: { f: [0, 14, 13], toe: 0 }, arm: { u: [112, 4], f: [118, 0] } }),
      b: P({ hip: [-5, 97], lean: 12, leg: { f: [0, 14, 13], toe: 0 }, arm: { u: [2, 4], f: [10, 0] } }) },
    row: { at: 119, face: 180, cam: [26, 12], work: ['upperback', 'lats', 'biceps'], gear: ['mat', 'footplate'], mat: [-18, 30], cable: [[14, 24, 0], 'hands'], grip: 'v',
      a: P({ hip: [0, 13], lean: 14, leg: { f: [83, 13, 11], toe: -78, pole: [0, 1, .1] }, arm: { h: [64, 37, 5], pole: [-.3, -1, .4] } }),
      b: P({ hip: [0, 13], lean: -4, leg: { f: [83, 13, 11], toe: -78, pole: [0, 1, .1] }, arm: { h: [13, 37, 7], pole: [-1, -.1, .35] } }) },
    bentrow: { at: 100, face: 180, cam: [24, 10], work: ['upperback', 'lats', 'biceps'], cable: ['low', 'hands'], grip: 'bar',
      a: P({ hip: [-16, 81], lean: 50, head: -14, arm: { h: [51, 61, 17], pole: [-1, 0, .4] } }),
      b: P({ hip: [-16, 81], lean: 48, head: -14, arm: { h: [13, 86, 17], pole: [-1, .8, .5] } }) },

    frontraise: { at: 52, face: 0, cam: [22, 9], one: 'R', work: ['frontdelt'], cable: ['low', 'handR'], grip: 'handle',
      a: P({ armR: { u: [6, 4], f: [12, 2] } }),
      b: P({ armR: { u: [84, 2], f: [90, 0] } }) },
    lateral: { at: 64, face: 90, cam: [8, 8], one: 'L', work: ['sidedelt'], cable: [[14, 10, 10], 'handL'], grip: 'handle',
      a: P({ armL: { u: [16, -4], f: [24, -22] }, armR: onHip }),
      b: P({ armL: { u: [14, 82], f: [22, 78] }, armR: onHip }) },
    upright: { at: 50, face: 180, cam: [40, 12], work: ['sidedelt', 'traps'], cable: ['low', 'hands'], grip: 'bar',
      a: P({ arm: { h: [12, 78, 19], pole: [.1, .2, 1] } }),
      b: P({ arm: { h: [14, 116, 19], pole: [.1, .1, 1] } }) },
    shrug: { at: 50, face: 180, cam: [40, 12], loop: 'hold', work: ['traps'], cable: ['low', 'hands'], grip: 'bar',
      a: P({ shrug: -2, arm: { u: [10, 2], f: [12, 0] } }),
      b: P({ shrug: 10, arm: { u: [10, 2], f: [12, 0] } }) },
    reardelt: { at: 60, face: 180, cam: [75, 24], work: ['reardelt', 'upperback'], gear: ['seat', 'frontpad', 'fly'], lift: 30,
      a: P(SIT, { lean: 4, arm: { u: [84, 4], f: [88, -8] } }),
      b: P(SIT, { lean: 4, arm: { u: [84, 80], f: [88, 66] } }) },

    dbrow: { at: 60, face: 0, cam: [30, 12], one: 'R', work: ['lats', 'upperback', 'biceps'], gear: ['bench'], db: 'x', dbs: 'R',
      a: P({ hip: [-6, 84], lean: 62, head: -4, legR: { f: [-28, 4, 11], toe: 0 }, legL: { f: [10, 4, 9], toe: 0 }, armL: { h: [44, 50, 12], pole: [-1, 0, .4] }, armR: { u: [4, 2], f: [6, 0] } }),
      b: P({ hip: [-6, 84], lean: 62, head: -4, legR: { f: [-28, 4, 11], toe: 0 }, legL: { f: [10, 4, 9], toe: 0 }, armL: { h: [44, 50, 12], pole: [-1, 0, .4] }, armR: { u: [-72, 6], f: [4, 0] } }) },
    dblateral: { at: 60, face: 0, cam: [66, 10], work: ['sidedelt'], db: 'x',
      a: P({ arm: { u: [4, 8], f: [12, 4] } }),
      b: P({ arm: { u: [12, 80], f: [18, 76] } }) },
    dbrear: { at: 60, face: 0, cam: [48, 16], work: ['reardelt', 'upperback'], db: 'x',
      a: P({ hip: [-18, 82], lean: 66, head: -6, arm: { u: [8, 4], f: [14, 0] } }),
      b: P({ hip: [-18, 82], lean: 66, head: -6, arm: { u: [14, 78], f: [20, 72] } }) },
    dbcurl: { at: 60, face: 0, cam: [30, 10], work: ['biceps'], db: 'z',
      a: P({ arm: { u: [0, 5], f: [12, 4] } }),
      b: P({ arm: { u: [6, 5], f: [140, 2] } }) },
    dbwrist: { at: 60, face: 0, cam: [28, 12], work: ['forearm'], gear: ['stool'], db: 'z',
      a: P(SIT, { lean: 40, head: 10, arm: { h: [50, 57, 13], pole: [-1, -.6, .1], wrist: -58 } }),
      b: P(SIT, { lean: 40, head: 10, arm: { h: [50, 57, 13], pole: [-1, -.6, .1], wrist: 48 } }) },

    preacher: { hand: 'out', m: true, held: 'curl', pad: true, at: 42, face: 0, cam: [26, 12], work: ['biceps'], cable: ['low', 'hands'], grip: 'bar',
      a: P(PREACH, { arm: { u: [46, 0], f: [57, 0] } }),
      b: P(PREACH, { arm: { u: [46, 0], f: [148, 0] } }) },
    cablecurl: { at: 64, face: 180, cam: [22, 9], work: ['biceps'], cable: ['low', 'hands'], grip: 'bar',
      a: P({ arm: { u: [0, 3], f: [16, 0] } }),
      b: P({ arm: { u: [8, 3], f: [140, 0] } }) },
    reversecurl: { hand: 'in', m: true, held: 'curl', pad: true, at: 42, face: 0, cam: [26, 12], work: ['forearm', 'biceps'], cable: ['low', 'hands'], grip: 'bar',
      a: P(PREACH, { arm: { u: [46, 0], f: [57, 0] } }),
      b: P(PREACH, { arm: { u: [46, 0], f: [136, 0] } }) },
    wristcurl: { at: 104, face: 180, cam: [20, 10], top: 150, work: ['forearm'], gear: ['stool'], cable: ['low', 'hands'], grip: 'bar',
      a: P(SIT, { lean: 40, head: 10, arm: { h: [50, 57, 13], pole: [-1, -.6, .1], wrist: -58 } }),
      b: P(SIT, { lean: 40, head: 10, arm: { h: [50, 57, 13], pole: [-1, -.6, .1], wrist: 48 } }) },

    pushdown: { hand: 'in', m: true, held: 'bar', at: 113, face: 180, cam: [24, 10], work: ['triceps'], cable: ['high', 'hands'], grip: 'long',
      a: P({ lean: 7, leg: { f: [0, 4, 15], toe: 0 }, arm: { u: [6, 2], f: [112, -4] } }),
      b: P({ lean: 7, leg: { f: [0, 4, 15], toe: 0 }, arm: { u: [4, 2], f: [10, -2] } }) },
    overhead: { at: 80, face: 0, cam: [22, 9], work: ['triceps'], cable: ['high', 'hands'], grip: 'v',
      a: P({ hip: [-4, 84], lean: 30, head: 6, legR: { f: [20, 4, 10], toe: 0 }, legL: { f: [-24, 4, 10], toe: 12 }, arm: { u: [138, 6], f: [240, -8] } }),
      b: P({ hip: [-4, 84], lean: 30, head: 6, legR: { f: [20, 4, 10], toe: 0 }, legL: { f: [-24, 4, 10], toe: 12 }, arm: { u: [134, 4], f: [156, -4] } }) },

    squat: { at: 84, face: 180, cam: [28, 10], work: ['quads', 'glutes'], cable: ['low', 'hands'], grip: 'v', first: 'down',
      a: P({ lean: 3, leg: { f: [0, 4, 15], toe: 0, pole: [1, 0, .3] }, arm: { c: [16, -12, 5], pole: [.2, -1, .5] } }),
      b: P({ hip: [-27, 48], lean: 30, head: -14, leg: { f: [0, 4, 15], toe: 0, pole: [1, 0, .3] }, arm: { c: [16, -12, 5], pole: [.2, -1, .5] } }) },
    rdl: { at: 74, face: 180, cam: [22, 9], work: ['hams', 'glutes'], cable: ['low', 'hands'], grip: 'bar', first: 'down',
      a: P({ arm: { h: [11, 79, 17], pole: [-1, 0, .4] } }),
      b: P({ hip: [-21, 84], lean: 62, head: -8, arm: { h: [13, 45, 17], pole: [-1, 0, .4] } }) },
    pullthrough: { at: 66, face: 0, cam: [24, 10], work: ['glutes', 'hams'], cable: ['low', 'hands'], grip: 'v', first: 'down', between: true,
      a: P({ hip: [2, 89], lean: -2, leg: { f: [0, 4, 19], toe: 0 }, arm: { h: [11, 80, 5], pole: [-1, 0, .6] } }),
      b: P({ hip: [-24, 79], lean: 60, head: -8, leg: { f: [0, 4, 19], toe: 0 }, arm: { h: [-7, 50, 5], pole: [1, 0, .6] } }) },
    legext: { hand: 'fwd', m: true, held: 'rolls', pad: true, at: 52.5, face: 0, cam: [28, 12], loop: 'hold', legs: 'R', work: ['quads'], lift: 34,
      a: P(SIT, { hip: [0, 58.7], lean: -13, leg: { t: [86, 6], k: [-1, 2], toe: 6 }, arm: { h: [3, 50, 20], pole: [-1, 0, .5] } }),
      b: P(SIT, { hip: [0, 58.7], lean: -13, leg: { t: [86, 6], k: [79, 2], toe: 0 }, arm: { h: [3, 50, 20], pole: [-1, 0, .5] } }) },
    legcurl: { hand: { R: onPad(2.2), L: hipHand }, m: true, held: 'rolls', pad: true, at: 100, side: 45, face: 180, cam: [52, 11], loop: 'hold', legs: 'R', one: 'R', work: ['hams'], lift: 34, // upright beside the arm pad, the leg nearest to it works
      a: P({ hip: [0, 89], lean: 5, armR: { h: [14, 90, 26], pole: [-1, 0, .3] }, armL: onHip, legL: { f: [-3, 4, 11], toe: 0 }, legR: { t: [12, 9], k: [10, 3], toe: 0 } }),
      b: P({ hip: [0, 89], lean: 7, armR: { h: [14, 90, 26], pole: [-1, 0, .3] }, armL: onHip, legL: { f: [-3, 4, 11], toe: 0 }, legR: { t: [10, 9], k: [-92, 8], toe: 10 } }) },
    kickback: { hand: onPad(1.2), m: true, held: 'strap', pad: true, at: 160, face: 180, cam: [24, 10], one: 'L', work: ['glutes'], cable: ['low', 'ankleL'], grip: 'strap',
      a: P({ lean: 55, head: -14, hip: [-3, 89.4], arm: { h: [58, 72, 14], pole: [-.4, -1, .4] }, legR: { f: [0, 4, 9], toe: 0 }, legL: { t: [22, 3], k: [0, 2], toe: -10 } }),
      b: P({ lean: 57, head: -14, hip: [-3, 89.4], arm: { h: [58, 72, 14], pole: [-.4, -1, .4] }, legR: { f: [0, 4, 9], toe: 0 }, legL: { t: [-30, 3], k: [-42, 2], toe: -6 } }) },
    abduction: { hand: { R: onPad(3.1), L: hipHand }, m: true, held: 'strap', pad: true, at: 108, side: 38, face: 180, cam: [74, 11], one: 'L', work: ['outerhip'], cable: ['low', 'ankleL'], grip: 'strap',
      a: P({ armR: { h: [13, 82, 19], pole: [-1, 0, .3] }, armL: onHip, legR: { f: [0, 4, 6], toe: 0 }, legL: { t: [10, -6], k: [8, -8], toe: 5 } }),
      b: P({ armR: { h: [13, 82, 19], pole: [-1, 0, .3] }, armL: onHip, legR: { f: [0, 4, 6], toe: 0 }, legL: { t: [4, 36], k: [2, 34], toe: 5 } }) },
    adduction: { hand: { R: onPad(4.4), L: hipHand }, m: true, held: 'strap', pad: true, at: 108, side: 54, face: 180, cam: [74, 11], one: 'R', work: ['inner'], cable: ['low', 'ankleR'], grip: 'strap',
      a: P({ armR: { h: [13, 84, 34], pole: [-1, 0, .3] }, armL: onHip, legL: { f: [0, 4, 7], toe: 0 }, legR: { t: [6, 26], k: [4, 24], toe: 5 } }),
      b: P({ armR: { h: [13, 84, 34], pole: [-1, 0, .3] }, armL: onHip, legL: { f: [0, 4, 7], toe: 0 }, legR: { t: [12, -10], k: [10, -12], toe: 5 } }) },
    calf: { at: 58, face: 180, cam: [22, 9], loop: 'hold', work: ['calves'], cable: ['low', 'hands'], grip: 'bar',
      a: P({ arm: { u: [10, 2], f: [12, 0] } }),
      b: P({ hip: [6, 101], leg: { f: [5.4, 16, 11], toe: 48 }, arm: { u: [10, 2], f: [12, 0] } }) },
    dbsquat: { at: 60, face: 0, cam: [28, 10], work: ['quads', 'glutes'], db: 'cup', first: 'down',
      a: P({ lean: 3, leg: { f: [0, 4, 15], toe: 0, pole: [1, 0, .3] }, arm: { c: [16, -12, 5], pole: [.2, -1, .5] } }),
      b: P({ hip: [-27, 48], lean: 30, head: -14, leg: { f: [0, 4, 15], toe: 0, pole: [1, 0, .3] }, arm: { c: [16, -12, 5], pole: [.2, -1, .5] } }) },
    dbrdl: { at: 60, face: 0, cam: [22, 9], work: ['hams', 'glutes'], db: 'z', first: 'down',
      a: P({ arm: { h: [11, 79, 17], pole: [-1, 0, .4] } }),
      b: P({ hip: [-21, 84], lean: 62, head: -8, arm: { h: [13, 45, 17], pole: [-1, 0, .4] } }) },
    splitsquat: { at: 60, face: 0, cam: [28, 10], one: 'R', work: ['quads', 'glutes'], first: 'down',
      a: P({ hip: [0, 80], lean: 4, legR: { f: [32, 4, 9], toe: 0 }, legL: { f: [-38, 11.1, 9], toe: 48 }, arm: { u: [2, 9], f: [4, 5] } }),
      b: P({ hip: [0, 48], lean: 8, legR: { f: [32, 4, 9], toe: 0 }, legL: { f: [-38, 11.1, 9], toe: 48 }, arm: { u: [2, 9], f: [4, 5] } }) },
    onedl: { at: 60, face: 0, cam: [22, 9], one: 'R', work: ['hams', 'glutes'], first: 'down',
      a: P({ hip: [0, 88], lean: 2, legR: { f: [0, 4, 7], toe: 0 }, legL: { t: [0, 3], k: [-30, 2], toe: -20 }, arm: { u: [2, 7], f: [6, 4] } }),
      b: P({ hip: [-12, 86], lean: 74, head: -10, legR: { f: [0, 4, 7], toe: 0 }, legL: { t: [-74, 3], k: [-80, 2], toe: 10 }, arm: { u: [3, 6], f: [7, 3] } }) },
    calfone: { hand: 'down', m: true, at: -22, side: -124, face: 90, cam: [66, 11], loop: 'hold', one: 'L', work: ['calves'],
      a: P({ lean: 8, arm: RAIL, legL: { f: [0, 4, 6], toe: 0 }, legR: { t: [12, 3], k: [-62, 2], toe: 10 } }),
      b: P({ hip: [6, 95.6], lean: 8, arm: RAIL, legL: { f: [6, 10.6, 6], toe: 45 }, legR: { t: [12, 3], k: [-62, 2], toe: 10 } }) },

    highrow: { at: 62, face: 180, cam: [40, 14], work: ['upperback', 'reardelt', 'lats'], gear: ['seat'], cable: ['high', 'hands'], grip: 'long',
      a: P(SIT, { lean: -24, arm: { h: [6, 145, 32], pole: [-.2, -1, .6] } }),
      b: P(SIT, { lean: -28, arm: { h: [-7, 97, 32], pole: [-.9, -.5, 1] } }) },
    pikepush: { hand: { flat: [0, -1, 0], y: [1, 0, 0], off: 1.3 }, at: 60, face: 0, cam: [22, 12], work: ['frontdelt', 'sidedelt', 'triceps'], gear: ['mat'], mat: [-68, 92], first: 'down',
      a: P({ hip: [-2, 85], lean: 131, head: 30, leg: { f: [-46, 12.3, 9], toe: 50 }, arm: { h: [66, 2.5, 21], pole: [-1, .6, .9] } }),
      b: P({ hip: [8, 78], lean: 145, head: 34, leg: { f: [-46, 12.3, 9], toe: 50 }, arm: { h: [66, 2.5, 21], pole: [-1, .6, .9] } }) },
    wallpike: { hand: { flat: [1, 0, 0], y: [0, 1, 0], off: 3 }, at: 60, face: 0, cam: [-24, 9], work: ['frontdelt', 'sidedelt', 'triceps'], wall: 81, first: 'down',
      a: P({ hip: [-14, 88], lean: 55, head: 16, leg: { f: [0, 4, 10], toe: 0 }, arm: { h: [78, 141, 20], pole: [-.3, -1, .6] } }),
      b: P({ hip: [6, 88.8], lean: 59, head: 16, leg: { f: [0, 4, 10], toe: 0 }, arm: { h: [78, 141, 20], pole: [-.3, -1, .6] } }) },
    wristpush: { hand: 'in', m: true, held: 'bar', at: 113, face: 180, cam: [24, 10], work: ['forearm'], cable: ['high', 'hands'], grip: 'long',
      a: P({ lean: 5, leg: { f: [0, 4, 15], toe: 0 }, arm: { h: [27, 98, 15], pole: [-1, -.6, .1], wrist: 42 } }),
      b: P({ lean: 5, leg: { f: [0, 4, 15], toe: 0 }, arm: { h: [27, 98, 15], pole: [-1, -.6, .1], wrist: -52 } }) },
    bwsquat: { at: 60, face: 0, cam: [28, 10], work: ['quads', 'glutes'], first: 'down',
      a: P({ lean: 3, leg: { f: [0, 4, 15], toe: 0, pole: [1, 0, .3] }, arm: { u: [70, 4], f: [82, 0] } }),
      b: P({ hip: [-27, 48], lean: 30, head: -14, leg: { f: [0, 4, 15], toe: 0, pole: [1, 0, .3] }, arm: { u: [80, 4], f: [90, 0] } }) },
    hipraise: { at: 60, face: 0, cam: [22, 14], one: 'R', work: ['glutes', 'hams'], gear: ['mat'], mat: [-84, 62],
      a: P({ hip: [0, 11], lean: -90, head: -20, arm: { h: [6, 6, 22], pole: [0, 0, 1] }, legR: { f: [36, 4, 9], toe: 0, pole: [0, 1, .1] }, legL: { t: [96, 3], k: [96, 2], toe: 0 } }),
      b: P({ hip: [-5, 34], lean: -117, head: 0, arm: { h: [6, 6, 22], pole: [0, 0, 1] }, legR: { f: [36, 4, 9], toe: 0, pole: [0, 1, .1] }, legL: { t: [112, 3], k: [112, 2], toe: 0 } }) },

    crunch: { at: 92, face: 180, cam: [24, 10], work: ['abs'], gear: ['mat'], mat: [-52, 14], cable: ['high', 'hands'], grip: 'v',
      a: P({ hip: [-10, 46], lean: 6, bend: 4, head: 10, leg: { f: [-41, 6, 10], toe: 178, pole: [1, -.6, 0] }, arm: { c: [13, 14, 9], pole: [.6, -1, .5] } }),
      b: P({ hip: [-14, 45], lean: 24, bend: 56, head: 14, leg: { f: [-41, 6, 10], toe: 178, pole: [1, -.6, 0] }, arm: { c: [13, 14, 9], pole: [.6, -1, .5] } }) },
    seatcrunch: { at: 42, face: 0, cam: [28, 10], work: ['abs'], gear: ['seat', 'back', 'abstrap'], cable: [[20, 126, 0], 'neck'],
      a: P(SIT, { lean: -5, bend: 2, head: 8, arm: { c: [11, -7, 8], pole: [-.2, -1, .6] } }),
      b: P(SIT, { lean: 6, bend: 48, head: 10, arm: { c: [11, -7, 8], pole: [-.2, -1, .6] } }) },
    kneeraise: { hand: 'up', m: true, held: 'posts', at: -22, side: -55, face: 270, cam: [146, 13], work: ['abs'],
      a: P(HANG, { leg: { t: [3, 2], k: [-14, 0], toe: 40 } }),
      b: P(HANG, { lean: -2, leg: { t: [108, 3], k: [12, 0], toe: 40 } }) },
    legraise: { hand: 'up', m: true, held: 'posts', at: -22, side: -55, face: 270, cam: [146, 13], work: ['abs'],
      a: P(HANG, { leg: { t: [3, 2], k: [-6, 0], toe: 40 } }),
      b: P(HANG, { lean: -2, leg: { t: [90, 3], k: [82, 0], toe: 40 } }) },
    twistraise: { hand: 'up', m: true, held: 'posts', at: -22, side: -55, face: 270, cam: [160, 14], work: ['abs', 'obliques'], loop: 'sides',
      a: P(HANG, { leg: { t: [3, 2], k: [-14, 0], toe: 40 } }),
      b: P(HANG, { twist: 34, leg: { t: [85, 2], k: [2, 0], toe: 30 } }),
      c: P(HANG, { twist: -34, leg: { t: [85, 2], k: [2, 0], toe: 30 } }) },

    stepper: { at: 60, face: 0, cam: [28, 10], work: ['quads', 'glutes'], gear: ['stepper'], loop: 'steps',
      a: P({ hip: [0, 101], lean: 8, arm: { h: [38, 116, 16], pole: [-.4, -1, .4] }, legR: { f: [2, 12, 9], toe: 4 }, legL: { f: [2, 32, 9], toe: 4 } }),
      b: P({ hip: [0, 101], lean: 8, arm: { h: [38, 116, 16], pole: [-.4, -1, .4] }, legR: { f: [2, 32, 9], toe: 4 }, legL: { f: [2, 12, 9], toe: 4 } }) },
    armcircle: { at: 60, face: 0, cam: [36, 10], work: ['frontdelt', 'sidedelt'], loop: 'circle',
      a: P({ arm: { u: [0, 9], f: [4, 7] } }),
      b: P({ arm: { u: [180, 8], f: [180, 5] } }),
      c: P({ arm: { u: [270, 58], f: [272, 56] } }),
      d: P({ arm: { u: [360, 9], f: [364, 7] } }) },
    openhug: { at: 60, face: 0, cam: [58, 14], work: ['chest'],
      a: P({ arm: { u: [74, -8], f: [92, -62] } }),
      b: P({ lean: -2, arm: { u: [60, 82], f: [70, 86] } }) },
    bodytwist: { hand: 'fist', at: 60, face: 0, cam: [72, 18], work: ['obliques'], loop: 'sides',
      a: P({ leg: { f: [0, 4, 15], toe: 0 }, armR: { h: [27, 122, 5], pole: [-.2, -.5, 1] }, armL: { h: [27, 122, 5], pole: [-.2, -.5, 1] } }),
      b: P({ turn: 62, leg: { f: [0, 4, 15], toe: 0 }, armR: { h: [18, 122, -30], pole: [1, -.5, .3] }, armL: { h: [8, 122, 36], pole: [-1, -.5, .3] } }),
      c: P({ turn: -62, leg: { f: [0, 4, 15], toe: 0 }, armR: { h: [8, 122, 36], pole: [-1, -.5, .3] }, armL: { h: [18, 122, -30], pole: [1, -.5, .3] } }) },
    march: { hand: 'fist', at: 60, face: 0, cam: [28, 10], work: ['quads'], loop: 'steps',
      a: P({ legR: { f: [0, 4, 9], toe: 0 }, legL: { f: [30, 45, 9], toe: 12 }, armR: { u: [34, 6], f: [112, 0] }, armL: { u: [-34, 8], f: [48, 2] } }),
      b: P({ legR: { f: [30, 45, 9], toe: 12 }, legL: { f: [0, 4, 9], toe: 0 }, armR: { u: [-34, 8], f: [48, 2] }, armL: { u: [34, 6], f: [112, 0] } }) },
    legswing: { hand: 'down', m: true, at: -22, side: -124, face: 90, cam: [152, 10], one: 'L', work: ['outerhip', 'inner'], loop: 'swing',
      a: P({ arm: RAIL, legR: { f: [0, 4, 6], toe: 0 }, legL: { t: [20, -24], k: [14, -24], toe: 5 } }),
      b: P({ arm: RAIL, legR: { f: [0, 4, 6], toe: 0 }, legL: { t: [6, 40], k: [4, 38], toe: 5 } }) },
    toetouch: { at: 60, face: 0, cam: [-28, 10], work: ['hams'], loop: 'reach',
      a: P({ leg: { f: [0, 4, 9], toe: 0 }, arm: { h: [9, 79, 20], pole: [-1, 0, .3] } }),
      b: P({ hip: [-12, 87], lean: 88, bend: 38, head: 22, leg: { f: [0, 4, 9], toe: 0 }, arm: { h: [18, 17, 10], pole: [-1, 0, .3] } }) },
    armacross: { at: 60, face: 0, cam: [62, 14], one: 'R', work: ['reardelt'], loop: 'stretch',
      a: P({ armR: { h: [9, 79, 20], pole: [-1, 0, .3] }, armL: { h: [9, 79, 20], pole: [-1, 0, .3] } }),
      b: P({ armR: { h: [24, 126, -34], pole: [0, -.3, 1] }, armL: { h: [21, 127, 8], pole: [0, -1, .8] } }) },
    quadstretch: { hand: { L: 'down', R: [.88, -.48, 0] }, m: true, at: -22, side: -124, face: 90, cam: [66, 11], one: 'R', work: ['quads'], loop: 'stretch',
      a: P({ lean: 4, armL: RAIL, armR: { h: [2, 79, 20], pole: [-1, 0, .3] }, legL: { f: [0, 4, 7], toe: 0 }, legR: { t: [16, 3], k: [-20, 2], toe: 0 } }),
      b: P({ lean: 0, armL: RAIL, armR: { h: [-22, 81, 14], pole: [-1, 0, .5] }, legL: { f: [0, 4, 7], toe: 0 }, legR: { t: [-1, 3], k: [-153, 1], toe: 60 } }) },
    calfstretch: { hand: 'down', m: true, at: -22, side: -124, face: 90, cam: [66, 11], one: 'R', work: ['calves'], loop: 'stretch',
      a: P({ hip: [-14, 80], lean: 6, arm: RAIL, legL: { f: [18, 4, 8], toe: 0 }, legR: { f: [-38, 4, 8], toe: 0 } }),
      b: P({ hip: [2.5, 78.5], lean: 14, arm: RAIL, legL: { f: [18, 4, 8], toe: 0 }, legR: { f: [-38, 4, 8], toe: 0 } }) },
    bag: { at: 50, face: 0, cam: [24, 9], work: [], gear: ['bag'], loop: 'punch',
      a: P({ hip: [0, 85], lean: 8, turn: -18, legL: { f: [22, 4, 9], toe: 0 }, legR: { f: [-20, 4, 12], toe: 0 }, armL: { h: [31, 139, 9], pole: [0, -1, .5] }, armR: { h: [22, 137, 8], pole: [0, -1, .5] } }),
      b: P({ hip: [3, 85], lean: 10, turn: -38, legL: { f: [22, 4, 9], toe: 0 }, legR: { f: [-20, 4, 12], toe: 0 }, armL: { h: [84, 137, 3], pole: [0, -1, .5] }, armR: { h: [20, 137, 6], pole: [0, -1, .5] } }),
      c: P({ hip: [6, 84], lean: 14, turn: 42, legL: { f: [22, 4, 9], toe: 0 }, legR: { f: [-18, 9.3, 11], toe: 34 }, armL: { h: [27, 139, 9], pole: [0, -1, .5] }, armR: { h: [86, 135, 1], pole: [0, -1, .5] } }) },
  };

  // Which pose comes when: [to which pose, how long, pause after, which word to show]
  const LOOPS = {
    up: [[1, 1000, 400, 0], [0, 1900, 500, 1]],
    down: [[1, 1900, 350, 0], [0, 1000, 600, 1]],
    hold: [[1, 1000, 1000, 0], [0, 1900, 500, 1]],
    sides: [[1, 1000, 350, 0], [0, 1700, 350, 1], [2, 1000, 350, 0], [0, 1700, 350, 1]],
    circle: [[1, 900, 0, 0, 1], [2, 450, 0, 0, 1], [3, 450, 0, 0, 1], [0, 1, 0, 0]], // all the way around, without stopping
    swing: [[1, 800, 0, 0], [0, 800, 0, 1]],
    stretch: [[1, 1300, 3200, 0], [0, 1300, 500, 1]],
    reach: [[1, 1900, 2000, 0], [0, 1900, 500, 1]],
    steps: [[1, 620, 60, 0], [0, 620, 60, 0]],
    punch: [[1, 170, 90, 0], [0, 260, 420, 0], [2, 200, 90, 1], [0, 300, 700, 1]],
  };

  const rigged = (f, pose, k) => { if (!f.rig) return pose; const p = { ...pose }; RIGS[f.rig](p, k, f); return p; };
  function moment(id, time) { const m = plain(id, time); m.pose = rigged(FIG[id], m.pose, m.k); return m; }
  function plain(id, time) {
    const f = FIG[id], poses = [f.a, f.b, f.c, f.d], loop = LOOPS[f.loop || (f.first === 'down' ? 'down' : 'up')];
    let t = time % loop.reduce((n, s) => n + s[1] + s[2], 0), from = 0;
    for (const [to, ms, hold, cue, even] of loop) {
      if (t < ms + hold) {
        const x = Math.min(1, t / ms), k = even ? x : x * x * (3 - 2 * x);
        return { pose: mix(poses[from], poses[to], k), cue, k: from === 0 ? k : to === 0 ? 1 - k : 1 };
      }
      t -= ms + hold; from = to;
    }
    return { pose: poses[0], cue: 0, k: 0 };
  }

  /* ---------- From a pose to joints ---------- */

  const dir = ([sw, out], side) => [sin(sw) * cos(out), -cos(sw) * cos(out), side * sin(out)];
  function reach(from, to, l1, l2, pole) { // two bones between two points, bent toward the pole
    let d = sub(to, from), l = len(d);
    const far = l1 + l2 - .2;
    if (l > far) { d = add([0, 0, 0], d, far / l); l = far; }
    const n = unit(d), a = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const q = unit(sub(pole, add([0, 0, 0], n, dot(pole, n))));
    return [add(add(from, n, a), q, h), add(from, d)];
  }
  function solve(p) {
    const j = {}, hi = p.lean + p.bend, hd = hi * .75 + p.head;
    j.upLow = [sin(p.lean), cos(p.lean), 0]; j.fwLow = [cos(p.lean), -sin(p.lean), 0];
    j.up = [sin(hi), cos(hi), 0]; j.fw = [cos(hi), -sin(hi), 0];
    j.hip = [p.hip[0], p.hip[1], 0];
    j.waist = add(j.hip, j.upLow, LOW);
    j.neck = add(j.waist, j.up, HIGH);
    j.headDir = [sin(hd), cos(hd), 0]; j.face = [cos(hd), -sin(hd), 0];
    j.head = add(j.neck, j.headDir, 18);
    const line = add([0, 0, cos(p.turn)], j.fw, sin(p.turn));
    for (const [S, side] of [['R', 1], ['L', -1]]) {
      const arm = p['arm' + S] || p.arm, leg = p['leg' + S] || p.leg;
      const sh = add(add(j.neck, j.up, -3 + p.shrug), line, 17 * side);
      const pole = (arm.pole || [-1, 0, .3]).map((v, i) => i === 2 ? v * side : v);
      let elbow, hand, wrist = null;
      if (arm.u) { elbow = add(sh, dir(arm.u, side), UPPER); hand = add(elbow, dir(arm.f, side), FORE); }
      else {
        const goal = arm.c ? add(add(add(j.neck, j.fw, arm.c[0]), j.up, arm.c[1]), [0, 0, 1], arm.c[2] * side) : [arm.h[0], arm.h[1], arm.h[2] * side];
        if ('wrist' in arm) {
          [elbow, wrist] = reach(sh, goal, UPPER, 25, pole);
          const d = unit(sub(wrist, elbow)), up = unit(sub([0, 1, 0], add([0, 0, 0], d, d[1])));
          hand = add(add(wrist, d, 6.4 * cos(arm.wrist)), up, 6.4 * sin(arm.wrist));
        } else [elbow, hand] = reach(sh, goal, UPPER, FORE, pole);
      }
      let root = add(j.hip, [0, 0, 8.5 * side]);
      let knee, ankle, toe;
      if (leg.t) {
        knee = add(root, dir(leg.t, side), THIGH);
        const d = dir(leg.k, side); ankle = add(knee, d, SHIN);
        const flat = unit(sub([cos(leg.k[0]), sin(leg.k[0]), 0], [0, 0, 0]));
        toe = add(add(ankle, flat, FOOT * cos(leg.toe)), d, FOOT * sin(leg.toe));
      } else {
        [knee, ankle] = reach(root, [leg.f[0], leg.f[1], leg.f[2] * side], THIGH, SHIN, (leg.pole || [1, 0, .12]).map((v, i) => i === 2 ? v * side : v));
        toe = add(ankle, [cos(leg.toe) * FOOT, -sin(leg.toe) * FOOT, side * 2]);
      }
      if (p.twist) [root, knee, ankle, toe] = [root, knee, ankle, toe].map(q => { const a = q[0] - j.hip[0], s = q[2]; return [j.hip[0] + a * cos(p.twist) - s * sin(p.twist), q[1], a * sin(p.twist) + s * cos(p.twist)]; });
      Object.assign(j, { ['shoulder' + S]: sh, ['elbow' + S]: elbow, ['hand' + S]: hand, ['wrist' + S]: wrist, ['root' + S]: root, ['knee' + S]: knee, ['ankle' + S]: ankle, ['toe' + S]: toe });
    }
    j.hands = mid(j.handR, j.handL);
    return j;
  }

  /* ---------- Muscles: [from, to, thickness] on a body part ---------- */

  const side1 = (from, dirTo, back) => { const n = unit(dirTo); return unit(add(sub(back, add([0, 0, 0], n, dot(back, n))), [0, 0, 0])); };
  function muscle(name, j, S) {
    const s = S === 'R' ? 1 : -1, Z = [0, 0, s];
    const at = (base, f, u, z, low) => add(add(add(base, low ? j.fwLow : j.fw, f), low ? j.upLow : j.up, u), Z, z);
    const sh = j['shoulder' + S], el = j['elbow' + S], ha = j['wrist' + S] || j['hand' + S], ro = j['root' + S], kn = j['knee' + S], an = j['ankle' + S], to = j['toe' + S];
    const inner = () => side1(sh, sub(el, sh), add(unit(sub(ha, el)), j.fw, .25));       // the side the elbow bends to
    const behind = () => side1(ro, sub(kn, ro), add(unit(sub(an, kn)), j.fwLow, -.35));    // the back of the thigh
    const along = (p, q, a, b, n, off, w) => [add(mid(p, q, a), n, off), add(mid(p, q, b), n, off), w];
    switch (name) {
      case 'chest': return ['torso', at(j.neck, 6, -8, 7), at(j.neck, 6.5, -16, 6), 9.5];
      case 'upperback': return ['torso', at(j.neck, -5.5, -7, 7), at(j.neck, -5.5, -18, 5), 8.5];
      case 'lats': return ['torso', at(j.neck, -4.5, -15, 11), at(j.waist, -3.5, 0, 6), 8];
      case 'abs': return s > 0 ? ['torso', add(add(j.waist, j.fw, 6), j.up, 9), add(add(j.hip, j.fwLow, 5.5), j.upLow, 7), 9] : null;
      case 'obliques': return ['torso', at(j.waist, 3, 8, 8), at(j.hip, 3, 7, 8, 1), 6.5];
      case 'traps': return ['torso', at(j.neck, -1, 5, 4), add(sh, j.up, 4), 8];
      case 'frontdelt': return ['arm', add(sh, j.fw, 3.5), add(mid(sh, el, .38), j.fw, 3), 9];
      case 'sidedelt': return ['arm', add(add(sh, Z, 2.5), j.up, 2), add(mid(sh, el, .4), side1(sh, sub(el, sh), add([0, 1, 0], Z, 1)), 3), 9];
      case 'reardelt': return ['arm', add(sh, j.fw, -3.5), add(mid(sh, el, .38), j.fw, -3), 9];
      case 'biceps': return ['arm', ...along(sh, el, .3, .85, inner(), 4.4, 7.5)];
      case 'triceps': return ['arm', ...along(sh, el, .2, .85, inner(), -4.4, 7.5)];
      case 'forearm': return ['arm', ...along(el, ha, .08, .62, side1(el, sub(ha, el), [0, 1, 0]), 2.6, 8)];
      case 'quads': return ['leg', ...along(ro, kn, .2, .86, behind(), -4.8, 8.5)];
      case 'hams': return ['leg', ...along(ro, kn, .22, .86, behind(), 4.8, 8.5)];
      case 'glutes': return ['leg', at(ro, -5.5, 1, 0, 1), at(ro, -6, -6, 0, 1), 11];
      case 'calves': return ['leg', ...along(kn, an, .1, .52, side1(kn, sub(an, kn), sub(an, to)), 4.4, 8.5)];
      case 'inner': return ['leg', ...along(ro, kn, .12, .7, Z, -4.6, 8.5)];
      case 'outerhip': return ['leg', at(ro, 0, 5, 4, 1), add(mid(ro, kn, .22), Z, 5), 9.5];
    }
  }

  /* ---------- Drawing ---------- */

  const highPulley = f => [f.reach || 48, 205, 0], // reach = how far it sticks out
     LOWPULLEY = [14, 10, 0], TOWER = [-6, 0, 0];
  const frames = {}; // how each exercise fits in its picture, worked out once

  function camera(f, W, H, o) {
    const yaw = f.cam[0] + (o.yaw || 0), tilt = Math.max(2, Math.min(60, f.cam[1] + (o.tilt || 0)));
    const raw = (w, y, t) => { const d = w[0] * sin(y) + w[2] * cos(y); return [w[0] * cos(y) - w[2] * sin(y), w[1] * cos(t) - d * sin(t), w[1] * sin(t) + d * cos(t), d]; };
    return { raw, yaw, tilt };
  }
  const worldOf = f => { const c = cos(f.face), s = sin(f.face); return p => [f.at + p[0] * c - p[2] * s, p[1], (f.side || 0) + p[0] * s + p[2] * c]; };
  const isCable = f => !!f.cable;
  const hasTower = f => isCable(f) || !!f.lift;

  function frame(id, mini) {
    const key = id + (mini ? '~' : '');
    if (frames[key]) return frames[key];
    if (!FLAT.has(id) && GYM.ready()) return frames[key] = frame3(id, mini);
    const f = FIG[id], w = worldOf(f), cam = camera(f, 0, 0, {}), box = [1e9, -1e9, 1e9, -1e9];
    const put = p => { const q = cam.raw(p, cam.yaw, cam.tilt); box[0] = Math.min(box[0], q[0]); box[1] = Math.max(box[1], q[0]); box[2] = Math.min(box[2], q[1]); box[3] = Math.max(box[3], q[1]); };
    for (const p of [f.a, f.b, f.c, f.d]) if (p) {
      const j = solve(p);
      for (const k of ['hip', 'neck', 'handR', 'handL', 'elbowR', 'elbowL', 'kneeR', 'kneeL', 'toeR', 'toeL', 'ankleR', 'ankleL']) put(w(j[k]));
      for (const [a, b] of [[10, 10], [-10, -10], [10, -10], [-10, 10]]) put(w(add(j.head, [a, b, 0])));
      if (f.grip === 'long') { put(w([j.hands[0], j.hands[1], 52])); put(w([j.hands[0], j.hands[1], -52])); }
    }
    if (!mini) {
      if (hasTower(f)) { put([-24, 0, 0]); put([10, f.top || (f.cable && f.cable[0] === 'high' ? 214 : 178), 0]); if (f.cable && f.cable[0] === 'high') put([(f.reach || 48) + 6, 212, 0]); }
      if (f.gear) { if (f.gear.includes('bag')) { put([f.at + 124, 60, 0]); put([f.at + 124, 190, 0]); } if (f.gear.includes('dipbars') || f.gear.includes('armpads')) { put([f.at - 30, 0, 30]); put([f.at + 34, 0, -30]); } }
      box[2] = Math.min(box[2], cam.raw([f.at, 0, 30], cam.yaw, cam.tilt)[1]);
    }
    const pad = mini ? 7 : 6;
    return frames[key] = { x: box[0] - pad, w: box[1] - box[0] + pad * 2, y: box[2] - pad, h: box[3] - box[2] + pad * 2 };
  }

  // Still drawn the flat way: what is off in plans.js and never got a place on the real machine
  const FLAT = new Set(['dips', 'dipsup', 'vpulldown', 'row', 'bentrow', 'frontraise', 'lateral', 'upright', 'shrug', 'reardelt', 'dbrow', 'dblateral', 'dbrear', 'dbcurl', 'dbwrist', 'cablecurl', 'wristcurl', 'overhead', 'squat', 'rdl', 'pullthrough', 'calf', 'dbsquat', 'dbrdl', 'highrow', 'hipraise', 'crunch', 'seatcrunch', 'stepper']);

  // What the picture shows: the whole move, and as much of the machine as you need to see where you are
  const SEE = { seat: [[-72, 0, 30], [-72, 176, 14], [138, 0, 0]], high: [[-72, 0, 30], [-72, 190, 14], [96, 216, 0], [138, 0, 0]], legs: [[-72, 0, 30], [-72, 120, 14], [142, 0, 0]], station: [[-22, 0, -30], [-22, 158, -30], [-60, 0, 0]], rail: [[-22, 0, -30], [-22, 160, -30]] };
  const seeOf = f => f.cable && f.cable[0] === 'high' ? SEE.high : f.legs || f.cable ? SEE.legs : f.face === 270 ? SEE.station : f.face === 90 ? SEE.rail : SEE.seat;
  function frame3(id, mini) {
    const f = FIG[id], w = worldOf(f), yaw = f.cam[0], tilt = f.cam[1], box = [1e9, -1e9, 1e9, -1e9], turn = [f.at, 60, f.side || 0];
    const put = p => { const q = sub(p, turn), d = q[0] * sin(yaw) + q[2] * cos(yaw), x = q[0] * cos(yaw) - q[2] * sin(yaw), y = q[1] * cos(tilt) - d * sin(tilt), z = q[1] * sin(tilt) + d * cos(tilt), k = 1 / (1 - z / 760); box[0] = Math.min(box[0], x * k); box[1] = Math.max(box[1], x * k); box[2] = Math.min(box[2], y * k); box[3] = Math.max(box[3], y * k); };
    [f.a, f.b, f.c, f.d].forEach((p, i) => { if (!p) return; const j = solve(rigged(f, p, i ? 1 : 0)); for (const k in j) if (/^(hip|neck|hand|elbow|knee|toe|ankle)[RL]?$/.test(k)) for (const e of [-5, 5]) put(w(add(j[k], [e, e, 0]))); for (const e of [[11, 11], [-11, 11], [11, -11], [-11, -11]]) put(w(add(j.head, [...e, 0]))); });
    if (!mini && f.m) seeOf(f).forEach(put);
    if (!mini && f.gear && f.gear.includes('bag')) { put([f.at + 126, 60, 0]); put([f.at + 126, 200, 0]); }
    if (!mini && f.wall) { put([f.at + f.wall, 0, -30]); put([f.at + f.wall, 178, 0]); }
    const pad = mini ? 4 : 5; return { x: box[0] - pad, w: box[1] - box[0] + pad * 2, y: box[2] - pad, h: box[3] - box[2] + pad * 2 };
  }

  // Everything gym.js needs to know for one picture
  function scene(ctx, W, H, id, time, o) {
    const f = FIG[id], now = moment(id, time), j = solve(now.pose), w = worldOf(f), box = frame(id, o.mini), S = Math.min(W / box.w, H / box.h), k = Math.max(0, Math.min(1, now.k));
    const gloves = f.gear && f.gear.includes('bag'), c = cos(f.face), d = sin(f.face), solved = { ...j };
    HUMAN.grab(solved, gloves ? 'glove' : f.hand);
    const cx = f.cable && f.cable[1], end = cx && w(j[cx]), from = cx && (f.cable[0] === 'high' ? GYM.HIGH : [GYM.LOW[0] + 3, GYM.LOW[1], 0]);
    let up = (f.lift || 0) * k; if (cx) { const rest = Math.min(...[f.a, f.b].map(p => len(sub(w(solve(p)[cx]), from)))); up = Math.max(0, len(sub(end, from)) - rest); }
    const one = f.legs, grip = { long: 'bar', bar: 'curl' }[f.grip], s = {
      W, H, r: ctx.getTransform ? ctx.getTransform().a : 2, S, ox: (W - box.w * S) / 2 - box.x * S, oy: (H + box.h * S) / 2 + box.y * S, yaw: f.cam[0] + (o.yaw || 0), tilt: Math.max(2, Math.min(60, f.cam[1] + (o.tilt || 0))), turn: [f.at, 60, f.side || 0],
      mini: o.mini, machine: !!f.m, pad: !!f.pad || (!f.legs && !f.cable), press: f.rig === 'press' ? pressTurn(k) : null, fly: f.rig === 'fly' ? flyTurn(k) : 0, leg: one ? legTurn(w(j['knee' + one]), w(j['ankle' + one])) : null,
      up: up * .75, pin: Math.min(o.plates || 15, o.pin || 4), plates: o.plates || 15, held: f.held,
      man: { pose: HUMAN.pose(solved, now.pose), world: [c, 0, d, 0, 0, 1, 0, 0, -d, 0, c, 0, f.at, 0, f.side || 0, 1], work: f.work, one: f.one, key: id },
    };
    if (grip) s[grip] = end;
    if (f.grip === 'strap') { const S1 = cx.slice(-1), a = j['ankle' + S1], n = j['knee' + S1]; s.strap = [w(mid(a, n, .1)), sub(w(n), w(a))]; }
    if (cx) s.cable = [from, end, grip === 'curl' ? 12 : 9];
    if (f.mat) s.mat = [f.at + (f.mat[0] + f.mat[1]) / 2, 0, 0];
    if (f.wall) s.wall = f.at + f.wall;
    if (gloves) { const t = time % LOOPS.punch.reduce((n, q) => n + q[1] + q[2], 0), hit = [170, 1140].map(h => t > h ? Math.exp(-(t - h) / 260) * Math.sin((t - h) / 75) : 0).reduce((a, b) => a + b, 0) * 2.2, X = f.at + 109, c = cos(hit), d = sin(hit); s.bag = [c, d, 0, 0, -d, c, 0, 0, 0, 0, 1, 0, X + 226 * d, 226 - 226 * c, 0, 1]; }
    return GYM.draw(ctx, s) ? now.cue : -1;
  }

  function draw(ctx, W, H, id, time, o = {}) {
    if (!FLAT.has(id) && GYM.waiting()) { ctx.clearRect(0, 0, W, H); return moment(id, time).cue; }
    if (!FLAT.has(id) && GYM.ready()) { ctx.clearRect(0, 0, W, H); const cue = scene(ctx, W, H, id, time, o); if (cue >= 0) return cue; }
    const f = FIG[id], now = moment(id, time), j = solve(now.pose), w = worldOf(f), cam = camera(f, W, H, o), box = frame(id, o.mini);
    const S = Math.min(W / box.w, H / box.h), ox = (W - box.w * S) * (o.mini ? .5 : .24) - box.x * S, oy = (H + box.h * S) / 2 + box.y * S;
    const turn = [f.at, 60, 0], base = cam.raw(turn, f.cam[0], f.cam[1]); // turning goes around the stickman
    const to = p => { const q = cam.raw(sub(p, turn), cam.yaw, cam.tilt); return [ox + (base[0] + q[0]) * S, oy - (base[1] + q[1]) * S, q[2], q[3]]; };
    const L = p => to(w(p));
    const items = [], G = (z, fn) => items.push([z, fn]);
    const stroke = (pts, color, width) => { ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, width * S); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); };
    const fill = (pts, color) => { ctx.fillStyle = ctx.strokeStyle = color; ctx.lineWidth = 3 * S; ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); };
    const ball = (p, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p[0], p[1], r * S, 0, 7); ctx.fill(); };
    const depth = pts => pts.reduce((n, p) => n + p[2], 0) / pts.length;
    const line = (pts, color, width, push = 0) => G(depth(pts) + push, () => stroke(pts, color, width));
    const slab = (pts, color, thick, push = 0) => { const low = pts.map(p => [p[0], p[1] - thick, p[2]]); G(depth(pts.map(L)) + push, () => { fill(low.map(L), COL.padDark); fill(pts.map(L), color); }); };

    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = ctx.lineJoin = 'round';

    // Floor
    if (!o.mini) {
      const e = hasTower(f) ? -34 : f.at - 70, r = f.at + (f.gear && f.gear.includes('bag') ? 134 : 58);
      ctx.fillStyle = COL.mat; ctx.beginPath();
      [[e, 0, -44], [r, 0, -44], [r, 0, 44], [e, 0, 44]].map(to).forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill();
      const c = L([j.hip[0] * .5 + (j.ankleR[0] + j.ankleL[0]) * .25, 0, 0]);
      ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(c[0], c[1], 34 * S, Math.max(3, 34 * S * sin(cam.tilt)), 0, 0, 7); ctx.fill();
    }

    // Weight tower
    const end = f.cable && (f.cable[1] === 'neck' ? add(j.neck, j.fw, -5) : j[f.cable[1]]);
    const pulley = f.cable && (f.m ? (f.cable[0] === 'high' ? GYM.HIGH : GYM.LOW) : f.cable[0] === 'high' ? highPulley(f) : f.cable[0] === 'low' ? LOWPULLEY : f.cable[0]);
    if (hasTower(f) && !o.mini) {
      let up = (f.lift || 0) * now.k;
      if (f.cable) {
        const rest = Math.min(...[f.a, f.b].map(p => { const q = solve(p); return len(sub(w(f.cable[1] === 'neck' ? add(q.neck, q.fw, -5) : q[f.cable[1]]), pulley)); }));
        up = Math.max(0, len(sub(w(end), pulley)) - rest);
      }
      up = 2 + up * .75;
      const n = o.plates || 15, pin = Math.min(n, o.pin || 4), foot = to(TOWER), T = 74 / n, up1 = cos(cam.tilt) * S;
      const X = foot[0], Y = foot[1], plate = i => Y - (5 + (n - i) * T + (i <= pin ? up : 0)) * up1;
      G(foot[2] - 30, () => {
        const top = Y - 214 * up1;
        ctx.fillStyle = COL.back; ctx.beginPath(); ctx[ctx.roundRect ? 'roundRect' : 'rect'](X - 17 * S, top, 34 * S, Y - top, 5 * S); ctx.fill();
        ctx.strokeStyle = COL.frame; ctx.lineWidth = 3.4 * S; ctx.stroke();
        ctx.lineWidth = 1.6 * S; ctx.beginPath(); for (const dx of [-7, 7]) { ctx.moveTo(X + dx * S, top + 4 * S); ctx.lineTo(X + dx * S, Y - 3 * S); } ctx.stroke();
        ctx.strokeStyle = COL.cable; ctx.lineWidth = Math.max(1, 1.3 * S); ctx.beginPath(); ctx.moveTo(X, top + 3 * S); ctx.lineTo(X, plate(1) - T * up1); ctx.stroke();
        for (let i = 1; i <= n; i++) { ctx.fillStyle = i <= pin ? COL.lifted : COL.plate; ctx.fillRect(X - 12.5 * S, plate(i) - (T - .9) * up1, 25 * S, (T - .9) * up1); }
        const y = plate(pin) - (T - .9) * up1 / 2;
        ctx.strokeStyle = COL.hold; ctx.lineWidth = 3 * S; ctx.beginPath(); ctx.moveTo(X + 2 * S, y); ctx.lineTo(X + 20 * S, y); ctx.stroke();
        ctx.fillStyle = COL.hold; ctx.beginPath(); ctx.arc(X + 20 * S, y, 3.4 * S, 0, 7); ctx.fill();
      });
      if (f.cable && f.cable[0] === 'high') line([to([-6, 211, 0]), to([f.reach || 48, 213, 0])], COL.frame, 6);
    }
    if (f.cable) {
      const e = to(w(end)), q = to(pulley);
      const front = Math.max(e[2], -1e9);
      G(f.cable[1].startsWith('ankle') || f.cable[1].startsWith('hand') && f.face === 90 ? Math.max(q[2], front) : (q[2] + front) / 2, () => stroke([q, f.grip === 'v' ? mid(e, q, Math.min(.5, 15 * S / Math.hypot(e[0] - q[0], e[1] - q[1]))) : e], COL.cable, 1.7));
      if (!o.mini) G(q[2], () => { ball(q, 5.6, COL.hold); ball(q, 2.6, COL.back); });
    }

    // Seats, pads, bars
    for (const g of f.gear || []) if (GEAR[g]) GEAR[g]({ f, j, L, to, w, G, line, slab, ball, stroke, fill, S, ctx, k: now.k, time, mini: o.mini });

    // What you hold
    if (f.db) for (const h of f.db === 'cup' ? [[j.hands[0], j.hands[1], 0]] : [...(f.dbs || 'RL')].map(S1 => j['hand' + S1])) {
      const d = f.db === 'x' ? [1, 0, 0] : f.db === 'z' ? [0, 0, 1] : [0, 1, 0], end = (a, b) => [L(add(h, d, a)), L(add(h, d, b))];
      G(L(h)[2] + 12, () => { stroke(end(-9, 9), COL.hold, 3.4); stroke(end(-11, -8), COL.hold, 9); stroke(end(8, 11), COL.hold, 9); });
    }
    if (f.grip === 'bar' || f.grip === 'long') {
      const half = f.grip === 'long' ? 50 : 27, y = j.hands, pts = f.grip === 'long'
        ? [[y[0], y[1], -half - 5], [y[0], y[1], half + 5]] : [[y[0], y[1], -half], [y[0], y[1], half]];
      G(Math.max(L(j.handR)[2], L(j.handL)[2]) - .5, () => stroke(pts.map(L), COL.hold, 3.6));
    }
    if (f.grip === 'v') { const e = L(j.hands), q = to(pulley), m = mid(e, q, Math.min(.5, 15 * S / Math.hypot(e[0] - q[0], e[1] - q[1]))); G(e[2] + 34, () => { stroke([L(j.handR), m, L(j.handL)], COL.hold, 3.4); for (const h of [j.handR, j.handL]) ball(L(h), 3.4, COL.hold); }); }
    if (f.grip === 'handle') G(L(end)[2] + 9, () => { ctx.strokeStyle = COL.hold; ctx.lineWidth = 3 * S; ctx.beginPath(); ctx.arc(...L(end).slice(0, 2), 6.4 * S, 0, 7); ctx.stroke(); });
    if (f.grip === 'strap') { const s = f.cable[1].slice(-1), a = mid(j['ankle' + s], j['knee' + s], .1); G(1e3, () => stroke([L(add(a, [-5, 0, 0])), L(add(a, [5, 0, 0]))].concat(f.face === 90 ? [L(add(a, [0, 0, -5])), L(add(a, [0, 0, 5]))] : []), COL.hold, 5)); }

    // The stickman. Parts further away are darker, and each part has a thin edge so you can see what is in front.
    const level = pts => pts.reduce((n, p) => n + p[3], 0) / pts.length, middle = level([j.hip, j.neck].map(L));
    const shade = z => { const k = Math.min(1, Math.max(0, (middle - z - 2) / 24)) * .72; return `rgb(${COL.body.map((v, i) => Math.round(v + (COL.far[i] - v) * k)).join()})`; };
    const muscles = (part, S1) => { if (f.one && S1 !== f.one) return; for (const m of f.work) { const q = muscle(m, j, S1); if (q && q[0] === part) stroke([L(q[1]), L(q[2])], COL.work, q[3]); } };
    const edge = (pts, width) => { const p = pts.slice(); p[0] = mid(p[0], p[1], .35); ctx.lineCap = 'butt'; stroke(p, o.edge || COL.back, width); ctx.lineCap = 'round'; };
    const torso = [j.hip, j.waist, j.neck].map(L), tz = depth(torso);
    G(tz, () => {
      const c = shade(1e9);
      stroke([L(j.shoulderL), L(j.shoulderR)], c, 8); stroke([L(j.rootL), L(j.rootR)], c, 8.5);
      stroke(torso, c, 9.5); stroke([L(j.neck), L(j.head)], c, 6);
      const far = L([0, 0, 1])[2] > L([0, 0, -1])[2] ? ['L', 'R'] : ['R', 'L'];
      far.forEach(s => muscles('torso', s));
    });
    G(L(j.head)[2] + 2, () => {
      const h = L(j.head), c = shade(1e9); ball(h, 12.2, o.edge || COL.back); ball(h, 10.6, c);
      ball(L(add(add(j.head, j.face, 10.2), j.headDir, -1)), 2.7, c);
    });
    for (const s of ['R', 'L']) {
      const arm = [j['shoulder' + s], j['elbow' + s]].concat(j['wrist' + s] ? [j['wrist' + s]] : [], [j['hand' + s]]).map(L), az = depth(arm);
      G(az, () => { const c = shade(level(arm)); edge(arm, 12.5); stroke(arm, c, 8); ball(arm[arm.length - 1], f.gear && f.gear.includes('bag') ? 8.6 : 5.4, f.gear && f.gear.includes('bag') ? COL.hold : c); muscles('arm', s); });
      const leg = [j['root' + s], j['knee' + s], j['ankle' + s], j['toe' + s]].map(L), lz = depth(leg);
      G(lz + (f.between && L([0, 0, s === 'R' ? 9 : -9])[2] > L([0, 0, 0])[2] ? 60 : 0), () => { const c = shade(level(leg)); edge(leg, 13); stroke(leg, c, 9); muscles('leg', s); });
    }

    items.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());
    return now.cue;
  }

  /* ---------- The machine parts around the stickman ---------- */

  const both = fn => { fn(1); fn(-1); };
  const GEAR = {
    seat: ({ slab, line, L, mini }) => { if (!mini) line([L([10, 38, 0]), L([10, 2, 0])], COL.frame, 6, -20); slab([[-12, 43, -15], [36, 43, -15], [36, 43, 15], [-12, 43, 15]], COL.pad, 5, -14); },
    stool: ({ slab, line, L }) => { line([L([8, 38, 0]), L([8, 2, 0])], COL.frame, 6, -20); slab([[-14, 43, -16], [34, 43, -16], [34, 43, 16], [-14, 43, 16]], COL.pad, 5, -14); },
    back: ({ G, L, fill }) => { const p = [[-15, 56, -13], [-19, 118, -13], [-19, 118, 13], [-15, 56, 13]].map(L); G(Math.min(...p.map(q => q[2])) - 6, () => { fill([[-20, 56, -13], [-24, 118, -13], [-24, 118, 13], [-20, 56, 13]].map(L), COL.padDark); fill(p, COL.pad); }); },
    frontpad: ({ G, L, fill }) => { const p = [[17, 56, -12], [17, 104, -12], [17, 104, 12], [17, 56, 12]].map(L); G(Math.min(...p.map(q => q[2])) - 4, () => { fill([[22, 56, -12], [22, 104, -12], [22, 104, 12], [22, 56, 12]].map(L), COL.padDark); fill(p, COL.pad); }); },
    press: ({ j, L, line, mini }) => both(s => { const h = j[s > 0 ? 'handR' : 'handL']; if (!mini) line([L([-24, 196, s * 30]), L([h[0], h[1] + 8, h[2]])], COL.frame, 5, -200); line([L(add(h, [0, 9, 0])), L(add(h, [0, -9, 0]))], COL.hold, 4.2, 6); }),
    fly: ({ j, L, line, mini }) => both(s => { const h = j[s > 0 ? 'handR' : 'handL'], c = j[s > 0 ? 'shoulderR' : 'shoulderL']; if (!mini) line([L([c[0] - 4, 142, c[2]]), L([h[0], 142, h[2]]), L([h[0], h[1] + 9, h[2]])], COL.frame, 5, -200); line([L(add(h, [0, 10, 0])), L(add(h, [0, -10, 0]))], COL.hold, 4.2, 6); }),
    flypads: ({ j, L, line, mini }) => both(s => { const h = j[s > 0 ? 'handR' : 'handL'], e = j[s > 0 ? 'elbowR' : 'elbowL'], n = unit([70 - h[0], 0, -h[2]]), a = add(mid(h, e, .12), n, 7), b = add(mid(h, e, .7), n, 7); if (!mini) line([L([-6, 158, s * 14]), L([a[0], 158, a[2]]), L(a)], COL.frame, 5, -200); line([L(a), L(b)], COL.hold, 8, 8); }),
    bench: ({ slab, line, L }) => { line([L([56, 38, 0]), L([56, 2, 0])], COL.frame, 6, -20); slab([[32, 45, -26], [80, 45, -26], [80, 45, 6], [32, 45, 6]], COL.pad, 5, -14); },
    preacher: ({ L, slab, line, G, fill }) => { line([L([40, 52, 0]), L([40, 4, 0])], COL.frame, 6, -20); line([L([10, 3, 0]), L([76, 3, 0])], COL.frame, 6, -40); const p = [[13, 88, -17], [45, 55, -17], [45, 55, 17], [13, 88, 17]]; G(Math.min(...p.map(q => L(q)[2])) - 2, () => { fill(p.map(q => L([q[0] - 4, q[1] - 5, q[2]])), COL.padDark); fill(p.map(L), COL.pad); }); },
    rollerFront: ({ j, L, line, G, stroke, ball }) => { const n = p => { const d = unit(sub(j['ankle' + p], j['knee' + p])); return add(mid(j['ankle' + p], j['knee' + p], .13), [-d[1], d[0], 0], 8.5); }; const a = add(n('R'), [0, 0, 8]), b = add(n('L'), [0, 0, -8]); line([L([j.kneeR[0] + 1, 47, 22]), L(add(a, [0, 0, 3]))], COL.pad, 4, 14); G(Math.max(L(a)[2], L(b)[2]) + 14, () => { stroke([L(a), L(b)], COL.hold, 9); }); },
    rollerBack: ({ f, j, L, line, G, stroke }) => { const an = j['ankle' + f.one], kn = j['knee' + f.one], d = unit(sub(an, kn)), c = add(mid(an, kn, .13), [d[1], -d[0], 0], 9), out = f.one === 'R' ? 1 : -1; line([L([6, 47, out * 24]), L(add(c, [0, 0, out * 11]))], COL.pad, 4, 14); G(L(c)[2] + 14, () => stroke([L(add(c, [0, 0, 10])), L(add(c, [0, 0, -10]))], COL.hold, 9)); },
    holdseat: ({ slab, line, L }) => { line([L([54, 38, 0]), L([54, 2, 0])], COL.frame, 6, -20); slab([[30, 43, -14], [74, 43, -14], [74, 43, 14], [30, 43, 14]], COL.pad, 5, -14); line([L([40, 43, 0]), L([37, 92, 0])], COL.frame, 5, -10); line([L([36, 92, -20]), L([36, 92, 20])], COL.pad, 4.5, -2); },
    mat: ({ slab, f }) => { const long = f.mat; slab([[long[0], 4, -20], [long[1], 4, -20], [long[1], 4, 20], [long[0], 4, 20]], COL.padDark, 3, -60); },
    footplate: ({ L, G, fill }) => G(L([93, 14, -18])[2] - 30, () => { fill([[89, 2, -20], [97, 34, -20], [97, 34, 20], [89, 2, 20]].map(L), COL.pad); }),
    dipbars: ({ L, line }) => both(s => { line([L([-22, 105, s * 24]), L([24, 105, s * 24])], COL.hold, 4.6, -1); line([L([24, 105, s * 24]), L([24, 2, s * 24])], COL.frame, 6, -3); line([L([24, 2, s * 24]), L([-26, 2, s * 24])], COL.frame, 6, -3); }),
    armpads: ({ L, line, G, fill, slab }) => {
      const p = [[-12, 92, -13], [-12, 152, -13], [-12, 152, 13], [-12, 92, 13]].map(L);
      G(Math.min(...p.map(q => q[2])) - 6, () => { fill([[-17, 92, -13], [-17, 152, -13], [-17, 152, 13], [-17, 92, 13]].map(L), COL.padDark); fill(p, COL.pad); });
      line([L([-17, 120, 0]), L([-17, 2, 0])], COL.frame, 7, -12); line([L([-17, 2, -26]), L([-17, 2, 26])], COL.frame, 6, -14);
      both(s => { slab([[-10, 113, s * 18], [26, 113, s * 18], [26, 113, s * 30], [-10, 113, s * 30]], COL.pad, 4, -4); line([L([30, 111, s * 22]), L([30, 128, s * 22])], COL.hold, 4.2, 4); });
    },
    abstrap: ({ j, L, G, stroke }) => G(Math.max(L(j.neck)[2], L(j.handR)[2]) + 12, () => both(s => stroke([L(add(j.neck, j.fw, -5)), L(add(add(j.neck, j.up, 1), [0, 0, 1], s * 7)), L(s > 0 ? j.handR : j.handL)], COL.hold, 3.2))),
    stepper: ({ j, L, line, slab }) => { line([L([36, 6, 0]), L([42, 118, 0])], COL.frame, 6, -10); line([L([39, 116, -20]), L([39, 116, 20])], COL.hold, 4.4, 2); line([L([-34, 4, 0]), L([46, 4, 0])], COL.frame, 8, -30); both(s => { const a = j[s > 0 ? 'ankleR' : 'ankleL']; line([L([-30, 8, s * 9]), L([a[0] - 6, a[1] - 7, s * 9])], COL.frame, 5, -8); line([L([a[0] - 9, a[1] - 6.5, s * 9]), L([a[0] + 20, a[1] - 6.5, s * 9])], COL.pad, 5, -4); }); },
    bag: ({ L, G, S, ctx, time }) => {
      const t = time % LOOPS.punch.reduce((n, s) => n + s[1] + s[2], 0), hit = [170, 1140].map(h => t > h ? Math.exp(-(t - h) / 260) * Math.sin((t - h) / 75) : 0).reduce((a, b) => a + b, 0) * 3.2;
      const top = L([105, 205, 0]), a = L([105 + hit * .4, 168, 0]), b = L([105 + hit, 72, 0]);
      G(a[2] - 10, () => { ctx.strokeStyle = COL.cable; ctx.lineWidth = 2 * S; ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(a[0], a[1]); ctx.stroke(); ctx.strokeStyle = COL.padDark; ctx.lineWidth = 32 * S; ctx.beginPath(); ctx.moveTo(a[0], a[1] + 12 * S); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.strokeStyle = COL.pad; ctx.lineWidth = 28 * S; ctx.stroke(); ctx.strokeStyle = COL.frame; ctx.lineWidth = 6 * S; ctx.beginPath(); ctx.moveTo(top[0] - 24 * S, top[1]); ctx.lineTo(top[0] + 24 * S, top[1]); ctx.stroke(); });
    },
  };

  /* ---------- On the page ---------- */
  // <canvas class="fig" data-ex="squat">        moves, and turns when you drag it
  // <canvas class="fig still" data-ex="squat">  a small picture that stands still

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let live = [], began = 0, showing = '', turned = 0, tilted = 0, drag = null;
  function fit(c) {
    const r = Math.min(3, devicePixelRatio || 1), W = c.clientWidth, H = c.clientHeight;
    if (c.width !== Math.round(W * r) || c.height !== Math.round(H * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r); }
    const ctx = c.getContext('2d'); ctx.setTransform(r, 0, 0, r, 0, 0);
    return [ctx, W, H];
  }
  // The clearest single moment: near the end of the lift.
  const stillTime = id => { const f = FIG[id]; return f.loop === 'punch' ? 200 : f.loop === 'steps' ? 0 : f.loop === 'circle' ? 1125 : f.loop === 'swing' ? 800 : f.loop === 'reach' ? 1900 : f.loop === 'stretch' ? 1300 : f.first === 'down' ? 1900 : 1000; };
  function paint(t) {
    for (const c of live) {
      const [ctx, W, H] = fit(c), cue = draw(ctx, W, H, c.dataset.ex, calm.matches ? (t - began) % 5000 < 2500 ? 0 : stillTime(c.dataset.ex) : t - began, { yaw: turned, tilt: tilted, pin: +c.dataset.pin, plates: +c.dataset.plates });
      const el = c.parentElement.querySelector('.cue');
      if (el && el.dataset.cues) { const word = el.dataset.cues.split('|')[cue] || ''; if (el.textContent !== word) { el.textContent = word; el.classList.toggle('slow', /slow/i.test(word)); } }
    }
  }
  function scan(root = document) {
    root.querySelectorAll('canvas.fig.still').forEach(c => { const [ctx, W, H] = fit(c); if (W) draw(ctx, W, H, c.dataset.ex, stillTime(c.dataset.ex), { mini: true, edge: '#262d32' }); });
    live = [...root.querySelectorAll('canvas.fig:not(.still)')];
    const id = live.map(c => c.dataset.ex).join();
    if (id !== showing) { showing = id; began = performance.now(); turned = tilted = 0; }
    paint(performance.now());
  }
  function loop(t) { if (live.length && document.visibilityState === 'visible') paint(Math.max(t, began)); requestAnimationFrame(loop); }
  requestAnimationFrame(loop); GYM.onReady(() => scan());
  addEventListener('resize', () => scan());
  addEventListener('pointerdown', e => { if (e.target.matches('canvas.fig:not(.still)')) { drag = [e.clientX, e.clientY, turned, tilted]; e.target.setPointerCapture(e.pointerId); } });
  addEventListener('pointermove', e => { if (drag) { turned = drag[2] - (e.clientX - drag[0]) * .6; tilted = drag[3] + (e.clientY - drag[1]) * .25; } });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { drag = null; });

  // For the test: where the whole skin is at one moment, seen from the machine
  function skin(id, time) {
    const f = FIG[id], now = moment(id, time), j = solve(now.pose), w = worldOf(f); HUMAN.grab(j, f.gear && f.gear.includes('bag') ? 'glove' : f.hand); const v = HUMAN.skin(HUMAN.pose(j, now.pose)), points = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 6) points.set(w([v[i], v[i + 1], v[i + 2]]), i); return { points, floor: f.mat ? 1.2 : 0 };
  }
  return { FIG, draw, scan, solve, moment, skin, stillTime, has: id => id in FIG };
})();
