// Brake system models. Corner parts use the corner frame (outward -x, up +y, front -z); lines and everything under the hood use the car frame.
import * as THREE from 'three';
import { Kit, std, PI, sector } from './kit.js';
import { CORNER_POS, HOSE_END, bracketBolts } from './data.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Where a caliper hangs on its hook: offset from its fitted place, and tilt. */
export const HANG = { at: [.02, .03, .115], rx: .12 };
export const hangPose = (o, t) => { const k = t * t * (3 - 2 * t), out = Math.min(1, k * 1.6); o.position.set(HANG.at[0] * k, HANG.at[1] * k, HANG.at[2] * out); o.rotation.set(HANG.rx * k, 0, 0); };
/** Travel of the piston between brand new and fully worn pads, and how much lining there is to lose. */
export const PISTON = .0105, LINING = .0095;
export const FLUID = { x: -.4, y0: .838, h: .05, z: -1.135 };
const NEW = new THREE.Color(0xe3b34a), OLD = new THREE.Color(0x2a1406); export const fluidColor = (age, c = new THREE.Color()) => c.copy(NEW).lerp(OLD, Math.min(1, age / 95));

export function brakeModels(M, bolt) {
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0xe9ebe4, roughness: .32, transparent: true, opacity: .46, depthWrite: false, side: THREE.DoubleSide }), liquid = std(0xe3b34a, 0, .16), black = std(0x141618, .05, .55), gold = std(0xb9a05a, .85, .36), label = std(0xe0b21c, 0, .5);
  M.friction2 = std(0x3b342e, .08, .96);
  const pad = (k, inner) => { // steel backing plate with ears that slide in the bracket, lining with a centre groove
    const [a, b, c, d] = inner ? [.0015, .0075, -.0115, .0015] : [-.0555, -.0495, -.0495, -.0365], x = (a + b) / 2;
    k.plate(sector(.091, .139, -.44, .44), a, b, M.plate, .0008); for (const s of [-1, 1]) { k.rbox(b - a, .034, .015, .0015, M.plate, x, s * .068, .117); k.plate(sector(.094, .1365, s > 0 ? .02 : -.38, s > 0 ? .38 : -.02), c, d, M.friction2, .001); }
    if (inner) k.rbox(.0012, .012, .03, .0004, M.steel, -.0004, -.046, .1); else k.rbox(.0012, .03, .02, .0004, M.steel, -.0561, 0, .115); // wear indicator, shim
  };
  const fit = (k, r = .0066) => k.cyl(r, .011, gold, -.0065, 0, 0, 'x', 6).cyl(r * .72, .006, gold, -.0145, 0, 0, 'x', 14).cyl(r * .62, .014, gold, .007, 0, 0, 'x', 14);
  const models = {
    padI: k => pad(k, true), padO: k => pad(k, false),
    caliper(k) {
      const arc = (r0, r1, a) => sector(r0, r1, -a, a); k.plate(arc(.151, .172, .5), -.066, .052, M.caliper, .004).plate(arc(.098, .168, .5), .0145, .024, M.caliper, .003);
      for (const s of [-1, 1]) { k.plate(sector(.1, .166, s > 0 ? .12 : -.48, s > 0 ? .48 : -.12), -.068, -.0565, M.caliper, .003); k.rbox(.011, .044, .032, .004, M.caliper, .041, s * .094, .1285, s * .3).rbox(.03, .024, .024, .004, M.caliper, .034, s * .0765, .137, s * .4); }
      k.plate(arc(.142, .166, .2), -.067, -.0565, M.caliper, .002); // the fingers leave a gap in line with the piston
      k.lathe([[.0245, .0165], [.031, .0165], [.0318, .05], [.029, .058], [.022, .0615], [0, .0615]], M.caliper, 0, 0, .126, 40).lathe([[.0244, .017], [.0244, .05], [0, .05]], M.cast, 0, 0, .126, 36);
      k.cyl(.0105, .01, M.caliper, .0575, -.02, .132, 'x', 22).cyl(.0085, .012, M.caliper, .0565, .04, .132, 'x', 20); for (let i = -2; i < 3; i++) k.box(.024, .003, .024, M.cast, .03, i * .011, .163, 0);
    },
    piston(k) { k.lathe([[0, .001], [.0215, .001], [.0225, .002], [.0225, .036], [0, .036]], M.rod, 0, 0, 0, 40).cyl(.0165, .0015, M.cast, .0004, 0, 0, 'x', 30).add(new THREE.TorusGeometry(.0236, .0019, 8, 36), M.rubber, .0062, 0, 0, 0, PI / 2, 0); },
    bleed(k) { k.cyl(.0052, .008, gold, .0045, 0, 0, 'x', 6).cyl(.0034, .012, gold, .013, 0, 0, 'x', 14).cyl(.0045, .003, gold, .0185, 0, 0, 'x', 14).cyl(.0056, .003, M.zinc, .001, 0, 0, 'x', 16); },
    gpin(k) { k.cyl(.0062, .05, M.rod, -.026, 0, 0, 'x', 18).cyl(.0098, .003, M.steel, -.0015, 0, 0, 'x', 6).lathe([[.0068, -.019], [.0098, -.018], [.0082, -.0145], [.0102, -.011], [.0084, -.0075], [.0098, -.004], [.0064, -.003]], M.rubber, 0, 0, 0, 24); },
    bracket(k, c) { // two arms reach over the disc and carry the pads; the bar behind bolts to the knuckle
      k.rbox(.016, .17, .024, .004, M.cast, .0205, 0, .073).rbox(.016, .02, .02, .004, M.cast, .0205, 0, .067);
      for (const s of [-1, 1]) { k.rbox(.08, .023, .034, .004, M.cast, -.022, s * .101, .1265).rbox(.018, .03, .05, .005, M.cast, .0105, s * .0935, .0985, -s * .42).cyl(.0085, .002, M.dark, .0184, s * .1, .125, 'x', 20); for (const [x, w] of [[.0045, .009], [-.0525, .009]]) k.rbox(w, .0015, .021, .0005, M.steel, x, s * .0887, .118); }
      for (const y of bracketBolts(c)) k.cyl(.0135, .014, M.cast, .021, y, .083, 'x', 24);
      k.rbox(.011, .19, .012, .003, M.cast, -.0615, 0, .149);
    },
    shield(k) { // pressed steel, open behind the caliper
      const s = sector(.0515, .136, .78, PI * 2 - .78); for (const [y, z] of SHIELD_BOLTS) { const h = new THREE.Path(); h.absarc(z, y, .0045, 0, PI * 2, true); s.holes.push(h); } k.plate(s, .0078, .0094, M.shield, 0).plate(sector(.1345, .1365, .78, PI * 2 - .78), -.004, .0094, M.shield, 0).plate(sector(.103, .106, .9, PI * 2 - .9), .0062, .0082, M.shield, .0006);
      for (const [y, z] of SHIELD_BOLTS) k.cyl(.0105, .0014, M.shield, .0074, y, z, 'x', 22);
    },
    abs(k) { // sensor nose points at the bearing, cable clips along the arch to its plug
      k.cyl(.0085, .03, black, .036, .045, -.073, 'x', 22).cyl(.0062, .014, M.steel, .015, .045, -.073, 'x', 18).rbox(.005, .018, .036, .002, black, .05, .045, -.0835).cyl(.0098, .02, black, .056, .045, -.073, 'x', 20)
        .tube([[.064, .045, -.073], [.085, .046, -.075], [.108, .075, -.1], [.15, .14, -.13], [.22, .2, -.125], [.285, .235, -.11]], .0031, M.rubber, 40, 8).rbox(.026, .016, .02, .003, black, .29, .238, -.108); for (const p of [[.108, .075, -.1], [.22, .2, -.125]]) k.rbox(.012, .012, .012, .003, black, ...p);
    },
    booster(k) {
      const y = .79, x = -.4, L = p => k.add(new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 60), black, x, y, 0, PI / 2, 0, 0);
      L([[0, -1.003], [.098, -1.003], [.103, -1.008], [.103, -1.028], [.1065, -1.03], [.1065, -1.036], [.101, -1.038], [.096, -1.05], [.07, -1.062], [.044, -1.066], [.042, -1.0675], [0, -1.0675]].reverse()); for (const s of [-1, 1]) k.rbox(.05, .036, .006, .003, black, x + s * .115, y, -1.0015);
      k.cyl(.007, .02, M.rubber, x + .062, y + .045, -1.066, 'z', 16).tube([[x + .062, y + .045, -1.072], [x + .066, y + .05, -1.095], [x + .12, y + .06, -1.1], [x + .18, y + .05, -1.13]], .0065, M.rubber, 24, 10).rbox(.05, .03, .001, .0004, label, x - .035, y + .052, -1.0585, .42);
    },
    master(k) {
      const y = .79, x = -.4; k.cyl(.0165, .125, M.alu, x, y, -1.138, 'z', 28).cyl(.0195, .02, M.alu, x, y, -1.083, 'z', 28).cyl(.0125, .014, M.alu, x, y, -1.206, 'z', 6).rbox(.11, .032, .0075, .003, M.alu, x, y, -1.0715);
      for (const z of [-1.128, -1.176]) k.cyl(.0095, .012, M.alu, x - .0155, y + .002, z, 'x', 20); for (const z of [-1.115, -1.165]) k.cyl(.0105, .018, M.alu, x, y + .021, z, 'y', 22).cyl(.0092, .006, M.rubber, x, y + .031, z, 'y', 22); k.rbox(.03, .014, .02, .003, black, x + .024, y - .004, -1.15);
    },
    resv(k) { // see-through tank; the fluid inside is its own mesh, scaled to the real level
      const { x, z } = FLUID; k.rbox(.084, .05, .118, .012, plastic, x, .8625, z).rbox(.08, .012, .114, .005, plastic, x, .8895, z).cyl(.0215, .016, plastic, x, .9, z, 'y', 32, .021).cyl(.0165, .003, M.dark, x, .8965, z, 'y', 26); for (const q of [-1.115, -1.165]) k.cyl(.0082, .014, plastic, x, .8335, q, 'y', 20);
      for (const [y, w] of [[.879, .024], [.848, .018]]) k.box(w, .0012, .0006, M.dark, x - .02, y, z - .0594); k.rbox(.0012, .012, .1, .0004, M.dark, x - .0425, .8885, z);
    },
    rcap(k) { k.cyl(.0245, .015, label, 0, .0055, 0, 'y', 36).cyl(.0225, .003, label, 0, .0145, 0, 'y', 36).rbox(.034, .004, .007, .0015, black, 0, .0168, 0); for (let i = 0; i < 24; i++) { const a = i * PI / 12; k.box(.0022, .012, .0022, label, Math.cos(a) * .0245, .0055, Math.sin(a) * .0245, 0, -a, 0); } },
    mline(k) { [0, 1].forEach(i => { const z = -1.258 - i * .048, x = -.435 + (i ? 1 : -1) * .012; k.tube([[-.4255, .722, z], [-.446, .722, z], [-.46 - (1 - i) * .01, .72, z - .02], [-.466 + i * .012, .728, -1.39], [x, .742, -1.45], [x, .725, -1.486], [x, .7, -1.492], [x, .676, -1.492]], .0026, M.steel, 60, 8); }); },
    absmod(k) {
      const x = -.435; k.rbox(.088, .075, .078, .004, M.alu, x, .632, -1.417).rbox(.086, .056, .1, .007, black, x, .5665, -1.417).cyl(.026, .05, M.damper, x, .62, -1.353, 'z', 30).rbox(.04, .03, .03, .004, black, x + .055, .565, -1.42).tube([[x + .07, .565, -1.42], [x + .095, .57, -1.4], [x + .1, .62, -1.33], [x + .11, .66, -1.2]], .008, M.rubber, 24, 10); for (const s of [-1, 1]) k.rbox(.026, .024, .005, .002, M.cast, x + s * .056, .6, -1.4712).rbox(.012, .024, .03, .002, M.cast, x + s * .047, .6, -1.459);
      for (let i = 0; i < 4; i++) k.cyl(.0085, .003, gold, -.471 + i * .024, .6695, -1.43, 'y', 20); for (const s of [-1, 1]) k.cyl(.0085, .003, gold, x + s * .012, .6695, -1.392, 'y', 20);
    },
    brbolt: k => bolt(k, .0108, .009, .032), dsbolt: k => bolt(k, .0062, .005, .01), absbolt: k => bolt(k, .0062, .005, .014), ambolt: k => bolt(k, .0072, .006, .02), hfit: k => fit(k), mfit: k => fit(k), mafit: k => fit(k), lfit: k => fit(k),
    banjo(k) { k.cyl(.0088, .008, gold, -.0055, 0, 0, 'x', 6).cyl(.0122, .0016, M.copper, -.0008, 0, 0, 'x', 26).cyl(.005, .024, gold, .012, 0, 0, 'x', 16).cyl(.006, .001, M.cast, -.0098, 0, 0, 'x', 16); },
    bsnut(k) { k.cyl(.0088, .0075, M.zinc, -.0045, 0, 0, 'x', 6).cyl(.0118, .0016, M.zinc, -.0006, 0, 0, 'x', 24).cyl(.0042, .006, M.zinc, -.0105, 0, 0, 'x', 14); }, mcnut(k) { models.bsnut(k); },
  };
  /** Rigid steel line from the hose bracket to the ABS module, car frame. */
  models.line = (k, c) => {
    const s = c % 2 ? 1 : -1, [hx, hy, hz] = HOSE_END(c), C = CORNER_POS[c], x = C[0] - s * hx, y = C[1] + hy - .012, z = C[2] + hz, lx = -.471 + c * .024, top = [[lx, .705, -1.53], [lx, .676, -1.53]];
    const start = [[x, y - .004, z], [x, y - .024, z], [x - s * .012, y - .036, z]], over = [[lx, .748, -1.472], [lx, .737, -1.516]];
    const mid = c === 0 ? [[-.485, y + .01, z - .01], [-.464, .5, -1.2], [-.474, .6, -1.24], [-.476, .62, -1.38]] : c === 1 ? [[.485, y + .01, z - .01], [.45, .5, -1.12], [.4, .57, -1.045], [.2, .605, -1.03], [-.1, .605, -1.03], [-.24, .59, -1.08], [-.35, .575, -1.2], [-.375, .6, -1.38]]
      : [[s * .375, y - .03, z - .06], [s * .372, y - .025, 1.5], [s * .39, .37, 1.24], [s * .4, .3, 1.1], [s * .36, .22, .85], [s * .34, .205, .5], [s * .34, .202, -.2], [s * .34, .204, -.86], ...(c === 2 ? [[-.345, .26, -1.01], [-.35, .5, -1.05], [-.37, .555, -1.18], [-.39, .59, -1.38]] : [[.33, .26, -1.01], [.31, .5, -1.03], [.2, .625, -1.03], [-.1, .625, -1.03], [-.26, .575, -1.09], [-.36, .565, -1.2], [-.38, .6, -1.36]])];
    k.tube([...start, ...mid, ...over, ...top], .0026, M.steel, c < 2 ? 110 : 240, 7); if (c > 1) for (const q of [.5, -.2, -.7]) k.rbox(.024, .01, .014, .002, black, s * .34, .2075, q);
  };
  // fittings that stay on the body: hose bracket, grommet, hook tab, booster and module brackets
  models.fixedCorner = (k, c) => {
    const [x, y, z] = HOSE_END(c), wall = c < 2 ? .3 : .42; k.rbox(wall - x + .006, .004, .036, .001, M.frame, (wall + x) / 2 - .004, y + .012, z).rbox(.004, .036, .036, .001, M.frame, wall - .002, y + .008, z); if (c < 2) k.cyl(.009, .012, M.rubber, .302, y - .002, z - .01, 'x', 20);
    k.rbox(.03, .003, .036, .001, M.frame, .03, .272, .262, .78).rbox(.004, .02, .02, .001, M.frame, .03, .262, .262);
    if (!c) return;
  };
  models.hook = k => k.tube([[.03, .258, .268], [.03, .268, .262], [.03, .262, .255], [.03, .235, .258], [.034, .19, .262], [.041, .15, .264], [.043, .128, .26], [.043, .121, .25], [.043, .13, .243]], .0021, M.rod, 40, 8);
  models.fixedBay = k => { k.rbox(.29, .23, .006, .003, M.frame, -.4, .715, -1.1255).rbox(.12, .012, .11, .003, M.frame, -.435, .532, -1.517); for (const s of [-1, 1]) k.rbox(.006, .14, .12, .002, M.frame, -.4 + s * .142, .68, -1.063).rbox(.028, .09, .004, .001, M.frame, -.435 + s * .057, .572, -1.5665); };
  models.materials = { liquid, plastic, gold }; return models;
}
export const SHIELD_BOLTS = [[.083, -.018], [-.05, -.069], [-.083, .018]];

/** Flexible hose that follows the caliper: fitted, hanging on its hook, or dangling from the body when its banjo bolt is out. */
export class Hose {
  constructor(object, corner, M) {
    this.o = object; this.end = V(...HOSE_END(corner)); this.free = 0; this.key = ''; const k = new Kit(), t = new Kit(), e = this.end;
    k.rbox(.03, .015, .015, .003, M.zinc, e.x - .006, e.y, e.z).cyl(.0068, .02, M.steel, e.x - .026, e.y, e.z, 'x', 18).rbox(.014, .004, .026, .001, M.steel, e.x + .002, e.y + .0085, e.z); k.build(object);
    t.cyl(.0112, .0062, M.zinc, 0, 0, 0, 'x', 26).cyl(.0068, .02, M.steel, .002, -.0165, .003, 'y', 18); this.tip = t.build(); object.add(this.tip);
    this.tube = new THREE.Mesh(this.geo([V(), V(0, .1, 0), V(0, .2, 0)]), M.rubber); object.add(this.tube); this.a = V(); this.q = new THREE.Quaternion();
  }
  geo(p) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, false, 'centripetal'), 30, .0051, 8); }
  /** pose = the caliper object, free = 0 bolted on .. 1 dangling */
  update(cal, free) {
    const h = cal.position, key = [h.x, h.y, h.z, cal.rotation.x, free].map(v => v.toFixed(4)).join(); if (key === this.key) return; this.key = key; const e = this.end;
    this.a.set(.0654, -.02, .132).applyEuler(cal.rotation).add(h); this.q.setFromEuler(cal.rotation); if (free) { this.a.lerp(V(e.x - .05, e.y - .2, e.z + .035), free); this.q.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(.3, .4, 2.9)), free); }
    this.tip.position.copy(this.a); this.tip.quaternion.copy(this.q); const out = V(.002, -.026, .003).applyQuaternion(this.q).add(this.a), dir = V(.006, -.03, .012).applyQuaternion(this.q), mid = this.a.clone().lerp(e, .5).add(V(0, -.03 + .03 * free, .045 * (1 - free) + .012)), g = this.geo([out, out.clone().add(dir.multiplyScalar(.55)), mid, V(e.x - .055, e.y - .012 * free, e.z + .006), V(e.x - .034, e.y, e.z)]), G = this.tube.geometry;
    for (const n of ['position', 'normal']) { G.attributes[n].array.set(g.attributes[n].array); G.attributes[n].needsUpdate = true; } g.dispose(); G.computeBoundingSphere(); G.boundingBox = null;
  }
}
