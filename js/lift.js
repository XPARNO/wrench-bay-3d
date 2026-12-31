// The two-post lift as a machine: power unit on the left post, its three controls, and the hydraulics behind them.
// Nothing here is a menu function. The car only moves while a hand is on a control.
import * as THREE from 'three';
import { Kit, std, PI, canvasTexture } from './kit.js';
import { LIFT } from './data.js';
import { play, loop } from './audio.js';

export const LIFT_HEIGHT = 1.15, STEP = LIFT_HEIGHT / LIFT.locks;
const GAP = .035, TOP = GAP + LIFT_HEIGHT + .014, clamp = v => Math.min(1, Math.max(0, v)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const POST = { x: 1.8, z: .56 }; // both columns
/** Middle of the power unit. Local axes: +z towards the operator, +x to the operator's right. */
export const UNIT = [-1.947, 1.32, POST.z];

/** Three controls, modelled around their own mounts. The moving pieces are added in LiftMachine. */
export const liftModels = {
  raise(k, M) { k.rbox(.1, .15, .07, .008, M.dark, 0, 0, 0).rbox(.088, .138, .004, .003, M.alu, 0, 0, .036).cyl(.027, .008, M.dark, 0, .012, .04, 'z', 30).cyl(.006, .06, M.dark, 0, .1, -.01, 'y', 12); for (const [x, y] of [[-.036, .06], [.036, .06], [-.036, -.06], [.036, -.06]]) k.cyl(.004, .003, M.steel, x, y, .039, 'z', 10); },
  lower(k, M) { k.rbox(.05, .05, .05, .006, M.alu, 0, 0, 0).cyl(.017, .02, M.steel, .0, 0, .034, 'z', 24).rbox(.09, .039, .003, .002, M.alu, .055, -.064, .0); },
  locks(k, M) { k.rbox(.07, .1, .012, .004, M.dark, 0, -.02, -.02); for (const s of [-1, 1]) k.rbox(.008, .06, .05, .003, M.steel, s * .024, -.03, 0); k.cyl(.006, .064, M.steel, 0, -.03, .008, 'x', 14).rbox(.08, .036, .003, .002, M.alu, 0, -.1, -.012); },
};

const text = (w, h, draw) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(0xffffff, .1, .5, { map: canvasTexture(512, Math.round(512 * h / w), draw), polygonOffset: true, polygonOffsetFactor: -1 }));
const font = (g, s) => { g.font = `800 ${s}px "Barlow Condensed","Arial Narrow",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; };
const fit = (g, t, x, y, s, max) => { font(g, s); const w = g.measureText(t).width; if (w > max) font(g, s * max / w); g.fillText(t, x, y); };
const tag = (w, h, t, bg, fg = '#fff') => text(w, h, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; let s = H * .82; font(g, s); const m = g.measureText(t).width; if (m > W * .9) font(g, s * W * .9 / m); g.fillText(t, W / 2, H * .54); });

/** Everything of the lift that is not a control: housing, moving carriage details, cylinders, chains and lock pawls. */
export function buildLift(garage) {
  const M = garage.materials, alu = std(0xa9adb0, .85, .42), paint = std(0x2c3337, .4, .5), green = std(0x128a3c, .1, .35), group = new THREE.Group(); group.position.set(...UNIT); group.rotation.y = -PI / 2; group.userData.machine = 'lift'; garage.root.add(group); const fix = new Kit(), post = new Kit(); // fixed pieces: one draw call per material
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0xc9ccbf, roughness: .3, transparent: true, opacity: .15, depthWrite: false, side: THREE.DoubleSide }), oil = std(0x7a2c06, 0, .12);
  { const k = fix; k.rbox(.39, .74, .012, .004, M.dark, 0, .02, 0); for (const x of [-.17, .17]) for (const y of [-.3, .35]) k.cyl(.009, .008, M.steel, x, y, .01, 'z', 6);
    // valve block, hose port, feet of the motor and the breather of the tank
    k.rbox(.13, .085, .11, .006, alu, 0, .075, .085).cyl(.05, .014, alu, 0, .122, .095, 'y', 30).cyl(.011, .03, M.steel, -.045, .105, .15, 'z', 6).cyl(.02, .02, M.black, -.066, .044, .135, 'y', 24).cyl(.013, .012, M.steel, .035, .06, .143, 'z', 6);
    k.tube([[-.045, .105, .16], [-.05, .12, .19], [-.1, .2, .17], [-.15, .33, .07], [-.181, .44, .025], [-.181, 1.5, .025]], .0085, M.black, 40, 10); // pressure hose up the post
    k.tube([[.142, .3, .05], [.142, .36, .05], [.05, .43, .05], [.02, .42, .09]], .007, M.black, 24, 8).tube([[.17, .28, .04], [.175, .5, .02], [.175, 1.56, .02]], .009, M.steel, 20, 8); // power supply
    k.tube([[-.158, .02, .02], [-.158, -.2, .02], [-.12, -.5, .025], [-.05, -.62, .03]], .004, M.steel, 30, 6).tube([[-.18, .06, .018], [-.196, .5, .012], [-.196, 1.7, .012]], .004, M.steel, 20, 6); // lock cables: to this pawl, and over the beam to the other post
    k.rbox(.19, .012, .15, .004, M.dark, 0, .03, .087); }
  const tank = new Kit(); tank.rbox(.2, .27, .155, .018, plastic, 0, -.11, .092); tank.build(group); const fill = new THREE.Mesh(new THREE.BoxGeometry(.182, 1, .137), oil); fill.geometry.translate(0, .5, 0); fill.position.set(0, -.236, .092); group.add(fill);
  { const k = fix; for (const [y, w] of [[-.03, .04], [-.12, .028], [-.2, .04]]) k.box(w, .002, .001, M.black, -.06, y, .1705); }
  // motor: finned body with a fan under a slotted cowl
  const motor = new THREE.Group(); motor.position.set(0, .13, .095); group.add(motor);
  { const k = new Kit(); k.cyl(.064, .2, paint, 0, .1, 0, 'y', 40); for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; k.box(.012, .17, .003, paint, Math.cos(a) * .068, .1, Math.sin(a) * .068, 0, -a, 0); } k.cyl(.071, .012, paint, 0, .006, 0, 'y', 40).cyl(.074, .05, M.dark, 0, .222, 0, 'y', 40, .07).cyl(.03, .003, M.steel, 0, .2485, 0, 'y', 30); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; k.box(.034, .002, .006, M.black, Math.cos(a) * .049, .2478, Math.sin(a) * .049, 0, -a, 0); }
    k.rbox(.05, .1, .034, .008, paint, -.02, .1, .076).rbox(.056, .034, .001, .0004, alu, -.02, .115, .0935); k.build(motor); }
  // pressure gauge
  const gauge = text(.044, .044, (g, W) => { const c = W / 2; g.fillStyle = '#16181a'; g.fillRect(0, 0, W, W); g.fillStyle = '#f2f2ec'; g.beginPath(); g.arc(c, c, c * .96, 0, 7); g.fill(); g.strokeStyle = '#111'; for (let i = 0; i <= 10; i++) { const a = PI * .75 + i * PI * .15; g.lineWidth = i % 5 ? 7 : 14; g.strokeStyle = i > 8 ? '#c01c10' : '#111'; g.beginPath(); g.moveTo(c + Math.cos(a) * c * .88, c + Math.sin(a) * c * .88); g.lineTo(c + Math.cos(a) * c * .68, c + Math.sin(a) * c * .68); g.stroke(); } font(g, 90); g.fillStyle = '#111'; g.fillText('BAR', c, c * 1.5); }); gauge.geometry = new THREE.CircleGeometry(.0215, 36); gauge.position.set(.0, .082, .1625); group.add(gauge);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(.017, .0022, .001), M.red); needle.geometry.translate(.006, 0, 0); needle.position.set(0, .082, .1638); group.add(needle); { const k = fix; k.cyl(.025, .02, M.dark, 0, .082, .151, 'z', 36).cyl(.003, .003, M.dark, 0, .082, .1645, 'z', 12); }
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.0065, 16, 10), std(0x0f5a26, 0, .3, { emissive: 0x26ff66, emissiveIntensity: .25 })); lamp.position.set(.142, .27, .099); group.add(lamp);
  const plate = text(.33, .165, (g, W, H) => { g.fillStyle = '#e2ab14'; g.fillRect(0, 0, W, H); g.fillStyle = '#14171a'; g.fillRect(8, 8, W - 16, 62); g.fillStyle = '#e2ab14'; fit(g, 'VEHICLE LIFT  3000 kg', W / 2, 42, 52, W - 40); g.fillStyle = '#14171a'; for (const [t, y] of [['UP:  hold the green button', 104], ['DOWN:  1. pull the lock release', 150], ['2. push the lever down', 194]]) fit(g, t, W / 2, y, 42, W - 40); g.fillStyle = '#a3120e'; fit(g, 'NOBODY UNDER A MOVING CAR', W / 2, 236, 40, W - 40); }); plate.position.set(0, .52, .004); group.add(plate);
  fix.rbox(.345, .18, .006, .003, M.dark, 0, .52, -.001); fix.build(group);

  // inside the posts: hydraulic ram, chain over its roller, and a pawl that drops into the lock ladder
  const rams = [], pawls = [], pinKit = new Kit(); for (const s of [-1, 1]) {
    const x = s * POST.x, rod = new THREE.Mesh(new THREE.CylinderGeometry(.027, .027, 1, 24), M.chrome); rod.geometry.translate(0, .5, 0); rod.position.set(x + s * .05, 1.07, POST.z); const k = new Kit(); k.cyl(.05, .04, M.steel, 0, .03, 0, 'z', 26).rbox(.03, .07, .075, .005, M.dark, 0, 0, 0); const head = k.build(); garage.root.add(rod, head);
    const link = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.012, 1, .03), M.dark); m.geometry.translate(0, .5, 0); garage.root.add(m); return m; }; const up = link(), dn = link(); up.position.set(x + s * .1, 1.05, POST.z); rams.push({ s, x, rod, head, up, dn });
    const h = post, px = x + s * .137; h.rbox(.012, .15, .13, .004, M.dark, px, .68, POST.z); for (const q of [-1, 1]) h.rbox(.05, .05, .01, .003, M.steel, px + s * .025, .7, POST.z + q * .03); h.cyl(.007, .08, M.steel, px + s * .03, .705, POST.z, 'z', 14);
    const q = new Kit(); q.rbox(.018, .11, .04, .005, M.red, 0, -.03, 0).rbox(.03, .02, .04, .004, M.red, -s * .008, -.078, 0).cyl(.012, .044, M.red, 0, 0, 0, 'z', 18).cyl(.005, .03, M.steel, s * .012, -.05, 0, 'x', 12); const pawl = q.build(); pawl.position.set(px + s * .03, .705, POST.z); pawl.userData.machine = 'lift'; garage.root.add(pawl); pawls.push({ s, pawl });
    for (const d of [-1, 1]) pinKit.cyl(.009, .11, M.chrome, x - s * .17, 0, POST.z + d * .1, 'y', 14).cyl(.018, .012, M.yellow, x - s * .17, .058, POST.z + d * .1, 'y', 20);
  }
  const pins = [pinKit.build()]; garage.lift.add(pins[0]); const posts = post.build(); posts.userData.machine = 'lift'; garage.root.add(posts);
  for (const o of [group, posts, ...rams.flatMap(r => [r.rod, r.head, r.up, r.dn]), ...pawls.map(p => p.pawl)]) o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = !m.material.transparent; });
  return { name: 'lift', group, parts: group, alu, green, motor, fill, needle, lamp, rams, pawls, pins, tag };
}

export class LiftMachine {
  /** view = buildLift(), parts = the three controls, carriage = moving steel, floor() = may the car touch down? */
  constructor(view, parts, carriage) {
    Object.assign(this, { view, parts, carriage, y: 0, v: 0, mode: 'idle', locks: true, jog: 0, pull: 0, press: 0, push: 0, pressure: 0, flick: 0, spin: 0, t: 0, passed: 0, heard: [] }); this.floor = () => true; this.under = () => false; this.onrest = this.onstop = this.onlock = () => { };
    const M = { green: view.green, black: std(0x121314, .1, .5), steel: std(0xc3c7ca, .95, .22), red: std(0xb3170f, .2, .35) }, add = (id, k, at) => { const o = k.build(); if (at) o.position.set(...at); o.traverse(m => { if (m.isMesh) m.userData.solid = m.material; }); parts[id].object.add(o); return o; }, label = (id, w, t, bg, at, fg) => { const m = view.tag(w, w * .4, t, bg, fg); m.position.set(...at); m.userData.solid = m.material; m.userData.flat = true; parts[id].object.add(m); };
    { const k = new Kit(); k.cyl(.0215, .018, M.green, 0, 0, .009, 'z', 34, .0225).cyl(.0195, .003, M.green, 0, 0, .0195, 'z', 34); this.button = add('lift:raise', k, [0, .012, .044]); label('lift:raise', .08, 'RAISE', '#0e6b30', [0, -.044, .0392]); }
    { const k = new Kit(); k.rbox(.135, .014, .014, .004, M.steel, .066, .008, 0, 0, 0, .1).add(new THREE.SphereGeometry(.0185, 22, 16), M.black, .137, .016, 0); this.lever = add('lift:lower', k, [0, 0, .044]); label('lift:lower', .085, 'LOWER', '#1b3d5c', [.055, -.064, .003]); }
    { const k = new Kit(); k.rbox(.016, .15, .01, .003, M.steel, 0, .072, 0).cyl(.0115, .1, M.red, 0, .15, .006, 'x', 22).add(new THREE.SphereGeometry(.0125, 16, 12), M.red, -.05, .15, .006).add(new THREE.SphereGeometry(.0125, 16, 12), M.red, .05, .15, .006); this.handle = add('lift:locks', k, [0, -.03, .008]); label('lift:locks', .076, 'LOCKS', '#a3120e', [0, -.1, -.009]); }
    this.pose();
  }
  get h() { return clamp((this.y - GAP) / LIFT_HEIGHT); }
  get moving() { return this.mode !== 'idle'; }
  /** Number of the lock the carriage sits on or is just above; 0 = none. */
  get level() { return Math.max(0, Math.min(LIFT.locks, Math.floor((this.y - GAP + .004) / STEP))); }
  get cm() { return Math.round(this.h * LIFT_HEIGHT * 100); }
  jump(h) { const n = Math.round(h * LIFT.locks); this.quiet(); this.y = n ? GAP + n * STEP : 0; this.v = this.pull = this.push = this.press = this.pressure = 0; this.mode = 'idle'; this.locks = true; this.pose(); }
  sound(n, d) { this.heard.push([n, +this.t.toFixed(2), +this.y.toFixed(3)]); play(n, d); }
  quiet() { this.motor?.stop(); this.oil?.stop(); this.motor = this.oil = null; }

  // ---- what the hands do ----
  raise() { this.locks = true; this.mode = 'raise'; this.passed = this.level; this.sound('contactor'); this.motor = loop('motor'); this.heard.push(['motor on', this.t]); this.full = 0; }
  lower() { if (this.locks || this.under()) return false; this.mode = 'lower'; this.passed = this.level; this.sound('valve'); this.oil = loop('oil'); this.heard.push(['oil on', this.t]); return true; }
  /** The hand comes off: motor or valve stops, and the pawls take the weight. */
  release() { if (this.mode !== 'raise' && this.mode !== 'lower') return; const m = this.mode; if (this.motor) this.sound('contactor'); this.quiet(); this.heard.push([m === 'raise' ? 'motor off' : 'oil off', this.t]); this.locks = true; this.mode = 'settle'; this.onstop(m); }
  /** Take the weight off the pawls for a moment, then hold them back. */
  unlock() { this.mode = 'jog'; this.jog = this.y + .012; this.sound('contactor'); this.motor = loop('motor'); }
  engage() { if (this.locks) return; this.locks = true; this.mode = 'settle'; this.sound('pawl'); }

  update(dt) {
    this.t += dt; const B = this.mode, G = B === 'raise' ? .2 : B === 'jog' ? .06 : B === 'lower' ? -.235 : B === 'settle' ? -.13 : 0; this.v += (G - this.v) * Math.min(1, dt * (B === 'settle' ? 14 : 5)); if (B === 'idle') this.v = 0; let y = this.y + this.v * dt;
    if (B === 'raise') {
      while (this.passed < LIFT.locks && y >= GAP + (this.passed + 1) * STEP) { this.passed++; this.flick = 1; this.sound('pawl'); this.onlock(this.passed); }
      if (this.y < GAP && y >= GAP) this.sound('load'); // the pads meet the sills
      if (y >= TOP) { y = TOP; if (!this.full) this.sound('relief'); this.full += dt; if (this.full > .35) this.release(); }
    } else if (B === 'jog') { if (y >= this.jog) { y = this.jog; if (this.motor) this.sound('contactor'); this.quiet(); this.locks = false; this.sound('unlock'); this.mode = 'idle'; } }
    else if (B === 'lower') {
      const low = this.floor() ? 0 : GAP + STEP + .006; while (this.passed > 0 && y < GAP + this.passed * STEP) { this.passed--; this.onlock(this.passed); }
      if (this.under()) this.release(); else if (y <= low) { this.y = y = low; if (!low) { this.quiet(); this.heard.push(['oil off', this.t]); this.locks = true; this.sound('down'); this.mode = 'idle'; this.onstop(B); this.onrest(); } else this.release(); }
    } else if (B === 'settle') { const n = this.level, stop = n ? GAP + n * STEP : 0; if (y <= stop) { this.y = y = stop; this.sound(n ? 'locked' : 'down'); this.flick = n ? .5 : 0; this.mode = 'idle'; this.onrest(); } }
    this.y = Math.max(0, y); const run = B === 'raise' || B === 'jog', to = (k, v, r) => this[k] += (v - this[k]) * Math.min(1, dt * r); to('pressure', run ? this.y < GAP ? .16 : this.full ? .97 : .62 + Math.sin(this.t * 31) * .015 : B === 'lower' ? .34 : this.locks ? 0 : .5, 9); this.flick = Math.max(0, this.flick - dt * 6); if (!this.held) this.pull += ((this.locks ? 0 : 1) - this.pull) * Math.min(1, dt * 12); this.spin += dt * (run ? 34 : 0); this.motor?.set(clamp(this.pressure), clamp(this.v / .2)); this.oil?.set(clamp(-this.v / .235)); this.pose();
  }
  pose() {
    const V = this.view, run = this.mode === 'raise' || this.mode === 'jog', y = this.y; this.carriage.position.y = y - GAP; this.button.position.z = .044 - .011 * this.press; this.lever.rotation.z = -.62 * this.push; this.handle.rotation.x = .62 * this.pull;
    V.motor.position.x = run ? Math.sin(this.t * 190) * .0007 : 0; V.lamp.material.emissiveIntensity = run ? 5 : .25; V.fill.scale.y = .205 - .125 * clamp(y / TOP); V.needle.rotation.z = -(PI * .75 + this.pressure * PI * 1.5);
    const e = y / 2; for (const r of V.rams) { const top = 1.1 + e; r.rod.scale.y = top - 1.07; r.head.position.set(r.x + r.s * .05, top, POST.z); r.up.scale.y = top + .03 - 1.05; const c = .69 + y; r.dn.position.set(r.x + r.s * .0, c, POST.z); r.dn.scale.y = Math.max(.01, top + .03 - c); }
    const a = this.locks ? -.3 * this.flick : -.55; for (const p of V.pawls) p.pawl.rotation.z = -p.s * a; for (const p of V.pins) p.position.y = .2 - .03 * clamp((y - .01) / .05); // the arm restraints drop in as soon as the arms leave the floor
  }
}
