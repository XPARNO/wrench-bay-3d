// Meshes and animations for removable parts. Mechanics never touch geometry, they only use the ids from data.js.
// Corner frame: outward is -x, up is +y, the front of the car is -z. Right-hand corners are mirrored.
import * as THREE from 'three';
import { Kit, std, PI, sector, canvasTexture } from './kit.js';
import { CORNER_POS, LUGS, TYPES, STRUT_TILT, STRUT_AT, partList } from './data.js';
import { suspensionModels } from './suspension.js';
import { brakeModels, Hose, HANG, FLUID, PISTON, LINING, fluidColor, hangPose } from './brakes.js';
import { crankModel } from './stations.js';
import { liftModels } from './lift.js';
import { mergeGeometries } from 'addons';

const ease = t => t * t * (3 - 2 * t), clamp = v => Math.min(1, Math.max(0, v));
/** pose(object, t): t = 0 mounted, t = 1 fully removed. */
export const ANIMS = {
  wheel(o, t) { const a = ease(clamp(t / .7)), b = ease(clamp((t - .6) / .4)); o.position.set(-a * .42 - b * .16, Math.sin(a * PI) * .012 - b * .3, b * .1); o.rotation.x = b * .5; },
  caliper(o, t) { const a = ease(clamp(t / .5)), b = ease(clamp((t - .4) / .6)); o.position.set(-b * .2, b * .04, a * .11 + b * .08); o.rotation.x = b * .5; },
  /** from the hook into the hand */
  hook(o, t) { const a = ease(t); o.position.set(HANG.at[0] - a * .16, HANG.at[1] - a * .02, HANG.at[2] + a * .02); o.rotation.set(HANG.rx + a * .3, 0, 0); },
  rotor(o, t) { const a = ease(t); o.position.set(-a * .34, -ease(clamp(t * 2 - 1)) * .06, 0); o.rotation.x = a * 1.2; },
  hub(o, t) { const a = ease(t); o.position.set(-a * .34, -ease(clamp(t * 2 - 1)) * .06, 0); o.rotation.x = a * 2; },
  strut(o, t) { const a = ease(clamp(t / .5)), b = ease(clamp((t - .35) / .65)); o.position.set(-b * .42, -a * .13 - b * .16, 0); o.rotation.z = -b * .5; },
  /** straight pull along the direction given in data.js */
  pull(o, t, m, p) { const a = ease(t), v = TYPES[p.type].pull; o.position.set(m[0] + v[0] * a, m[1] + v[1] * a, m[2] + v[2] * a); },
  battery(o, t, m) { const a = ease(t); o.position.set(m[0], m[1] + a * .5, m[2] - ease(clamp(t * 2 - 1)) * .2); o.rotation.y = a * .4; },
};

/** The cap unscrews and tips over on its strap. */
export function capPose(o, t) { const a = ease(clamp(t / .5)), b = ease(clamp((t - .45) / .55)); o.position.set(-.4 + b * .047, .9 + a * .007 + Math.sin(b * PI) * .02 - b * .001, -1.135); o.rotation.set(0, (1 - b) * -a * 7, -b * 1.9); }
export function buildParts(car, lib, stations) {
  // brushed and turned metal: fine circular scoring on the rotor faces
  const turned = canvasTexture(256, 256, (g, w) => { g.fillStyle = '#85898c'; g.fillRect(0, 0, w, w); for (let i = 0; i < 340; i++) { g.strokeStyle = Math.random() < .5 ? `rgba(40,42,44,${Math.random() * .2})` : `rgba(235,238,240,${Math.random() * .16})`; g.lineWidth = .4 + Math.random() * 1.3; g.beginPath(); g.arc(128, 128, Math.random() * 128, 0, 7); g.stroke(); } });
  const scored = canvasTexture(256, 256, (g, w) => { g.fillStyle = '#6d6a66'; g.fillRect(0, 0, w, w); for (let i = 0; i < 260; i++) { const deep = i % 9 === 0; g.strokeStyle = deep ? 'rgba(18,16,15,.75)' : Math.random() < .5 ? 'rgba(40,34,30,.4)' : 'rgba(225,222,216,.35)'; g.lineWidth = deep ? 1.6 + Math.random() * 2 : .5 + Math.random(); g.beginPath(); g.arc(128, 128, 78 + Math.random() * 50, 0, 7); g.stroke(); } g.strokeStyle = '#5a2d17'; g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 125, 0, 7); g.stroke(); });
  const M = {
    disc: std(0xffffff, .92, .3, { map: turned }), hat: std(0x5f6468, .8, .5), cast: std(0x4a4d50, .72, .55), steel: std(0xa9aeb2, .95, .28), zinc: std(0xb9b6a4, .9, .34), dark: std(0x1b1d1f, .35, .6),
    liner: std(0x17191a, 0, .85, { side: THREE.DoubleSide }), rubber: std(0x121212, 0, .86), caliper: std(0x8e130c, .25, .36), friction: std(0x37302b, .1, .95), plate: std(0x24282b, .5, .5), spring: std(0x1f5fa8, .3, .32), damper: std(0x15171a, .4, .35), rod: std(0xe3e5e6, 1, .1), brass: std(0xb58b3a, .9, .35), alu: std(0xa7abae, .9, .4), frame: std(0x24272a, .45, .58), shield: std(0x4b4f52, .75, .55, { side: THREE.DoubleSide }), copper: std(0x9a5a38, .8, .4),
  };
  const nutHex = new THREE.CylinderGeometry(.0112, .0112, .017, 6), list = partList(), parts = {}, corners = [];
  const wheelSrc = car.wheel;
  // hex flange bolt along the tool axis: origin at the seat, head towards the tool
  const bolt = (k, r, h, L) => { k.cyl(r, h, M.zinc, -h / 2 - .0015, 0, 0, 'x', 6).cyl(r * 1.28, .002, M.zinc, -.001, 0, 0, 'x', 24).cyl(r * .55, .0012, M.cast, -h - .0016, 0, 0, 'x', 16).cyl(r * .56, L, M.zinc, L / 2, 0, 0, 'x', 14); for (let i = 0; i < 6; i++) k.cyl(r * .62, .0011, M.zinc, L * .5 + i * L * .08, 0, 0, 'x', 14); };
  const make = {
    cbolt(k) { bolt(k, .0092, .0075, .034); },
    sbolt(k) { bolt(k, .0088, .0068, .082); },
    clamp(k) { bolt(k, .0085, .0075, .03); },
    axle(k) { k.cyl(.0165, .012, M.zinc, -.0075, 0, 0, 'x', 6).cyl(.021, .002, M.steel, -.0008, 0, 0, 'x', 28).cyl(.0125, .003, M.zinc, -.0145, 0, 0, 'x', 12); },
    nut(k) { k.add(nutHex, M.steel, -.0, 0, 0, 0, 0, PI / 2).cyl(.0135, .004, M.steel, .009, 0, 0, 'x', 24, .0118).add(new THREE.SphereGeometry(.0098, 16, 8, 0, PI * 2, 0, PI / 2), M.steel, -.0082, 0, 0, 0, 0, PI / 2); },
    wheel() {},
    rotor(k) {
      const face = sector(.082, .139, 0, PI * 2); const ring = (r0, r1) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, PI * 2); const h = new THREE.Path(); h.absarc(0, 0, r0, 0, PI * 2, true); s.holes.push(h); return s; };
      const disc = ring(.086, .139); void face; const uvd = (x0, x1) => { const g = new THREE.ExtrudeGeometry(disc, { depth: x1 - x0, bevelEnabled: false, curveSegments: 64 }); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / .28 + .5, p.getY(i) / .28 + .5); g.translate(0, 0, x0); g.rotateY(PI / 2); k.add(g, M.disc); };
      uvd(-.036, -.028); uvd(-.02, -.012); for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; k.box(.008, .044, .0035, M.hat, -.024, Math.cos(a) * .112, Math.sin(a) * .112, a, 0, 0); }
      const hat = ring(.0335, .0735); for (const [y, z] of LUGS) { const h = new THREE.Path(); h.absarc(z, y, .0075, 0, PI * 2, true); hat.holes.push(h); } k.plate(hat, -.0635, -.057, M.hat, .001);
      k.lathe([[.0735, -.0615], [.0765, -.058], [.0765, -.02], [.088, -.017], [.088, -.013], [.07, -.013], [.07, -.0575]], M.hat); k.cyl(.0035, .003, M.steel, -.0645, .052, .012, 'x', 12);
    },
    crank(k) { crankModel(k, M); }, raise(k) { liftModels.raise(k, M); }, lower(k) { liftModels.lower(k, M); }, locks(k) { liftModels.locks(k, M); },
  };
  Object.assign(make, suspensionModels(M, bolt)); const brakes = brakeModels(M, bolt); Object.assign(make, brakes); const studs = k => { for (const [y, z] of LUGS) { k.cyl(.0056, .036, M.zinc, -.0685, y, z, 'x', 14); for (let i = 0; i < 7; i++) k.cyl(.0061, .0012, M.zinc, -.0855 + i * .0034, y, z, 'x', 14); } };
  { const h = make.hubb, r = make.bearing; make.hubb = k => { h(k); studs(k); }; make.hub = k => { make.hubb(k); r(k); }; }
  // everything that stays on the car: knuckle, arm, axle, tie rod, hose
  const fixed = (k, c) => {
    brakes.fixedCorner(k, c);
    if (c < 2) { const t = new Kit(), r = new THREE.Shape(); r.absarc(0, 0, .092, 0, PI * 2); const h = new THREE.Path(); h.absarc(0, 0, .029, 0, PI * 2, true); r.holes.push(h); for (let i = 0; i < 3; i++) { const q = new THREE.Path(), a = i * 2.1; q.absarc(Math.cos(a) * .046, -Math.sin(a) * .046, .0052, 0, PI * 2, true); r.holes.push(q); } const g = new THREE.ExtrudeGeometry(r, { depth: .003, bevelEnabled: false, curveSegments: 30 }); g.rotateX(-PI / 2); t.add(g, M.frame, 0, .4825, 0).add(new THREE.CylinderGeometry(.092, .115, .1, 40, 1, true), M.liner, 0, .433, 0); const o = new THREE.Matrix4().makeRotationZ(STRUT_TILT).setPosition(...STRUT_AT); for (const [mat, a] of t.m) for (const q of a) k.add(q.applyMatrix4(o), mat); } // strut tower
    else k.rbox(.14, .012, .09, .004, M.frame, .1, .342, -.15).cyl(.055, .02, M.frame, .21, .146, .1, 'y', 28).rbox(.07, .012, .16, .004, M.frame, .1, -.012, -.445).rbox(.16, .012, .2, .004, M.frame, .27, .158, .08); // shock tower, spring seat, blade bracket
    // ribbed inner fender liner, front and rear of the wheel
    const low = c < 2 ? .41 : .24, sheet = new THREE.Shape(); sheet.absarc(0, 0, .43, low, PI - low, false); sheet.closePath(); k.plate(sheet, c < 2 ? .3 : .42, c < 2 ? .306 : .426, M.liner, 0); // inner wheel-house wall
    for (const a0 of [-.1, PI - .8]) { k.plate(sector(.372, .377, a0, a0 + .9), -.055, .27, M.liner, 0); for (let i = 0; i < 7; i++) k.plate(sector(.367, .373, a0 + .06 + i * .13, a0 + .075 + i * .13), -.05, .27, M.liner, 0); }
  };

  CORNER_POS.forEach((p, c) => {
    const g = new THREE.Group(); g.position.set(...p); if (c % 2) g.scale.x = -1; car.root.add(g); corners.push(g);
    const f = new Kit(); fixed(f, c); f.build(g).name = 'corner' + c; g.traverse(m => { if (m.material === M.liner) m.castShadow = false; }); // thin sheets would only speckle themselves
  });
  { const k = new Kit(); brakes.fixedBay(k); const o = k.build(); o.name = 'bay'; car.root.add(o); } const hooks = corners.map(g => { const k = new Kit(); brakes.hook(k); const o = k.build(); o.visible = false; g.add(o); return o; }), hoses = [];
  const flatten = o => { const g = mergeGeometries(o.children.map(c => c.geometry)); o.clear(); o.add(new THREE.Mesh(g, M.zinc)); };
  for (const rec of list) {
    const o = new THREE.Group(); o.name = rec.id; o.userData.id = rec.id;
    if (rec.type === 'battery') { const b = lib.car_battery.clone(); b.visible = true; o.add(b); const k = new Kit(); k.rbox(.075, .022, .034, .004, M.dark, 0, .031, -.078); k.build(o); car.root.add(o); }
    else if (rec.corner == null) { const k = new Kit(); make[rec.type](k); k.build(o); (rec.child ? parts[rec.child].object : rec.station ? rec.holder && parts[rec.holder] ? parts[rec.holder].object : stations[rec.region].parts : car.root).add(o); }
    else { if (rec.type === 'wheel') { const w = new THREE.Group(); wheelSrc.children.forEach(m => w.add(m.clone())); if (rec.corner % 2) { w.scale.z = -1; w.rotation.x = .269; } o.add(w); } // right side: undo the mirroring so the cap reads correctly, then turn it onto the studs
      else if (rec.type === 'hose') hoses[rec.corner] = new Hose(o, rec.corner, M); else { const k = new Kit(); make[rec.type](k, rec.corner); k.build(o); } (rec.child ? parts[rec.child].object : rec.car ? car.root : corners[rec.corner]).add(o); }
    // fasteners are modelled along x: turn them onto their own axis
    if (rec.fastener) { o.userData.rest = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...rec.axis)); o.quaternion.copy(o.userData.rest); }
    o.position.set(...rec.mount);
    if (rec.type === 'resv') { const g = new THREE.BoxGeometry(.076, 1, .11); g.translate(0, .5, 0); const f = new THREE.Mesh(g, brakes.materials.liquid); f.position.set(FLUID.x, FLUID.y0, FLUID.z); f.name = 'fluid'; o.add(f); }
    // own materials per part so wear and highlighting stay local
    if (rec.fastener) flatten(o); // one draw call per bolt
    const mats = []; o.traverse(m => { let q = m; while (q && q.userData.id === undefined) q = q.parent; if (m.isMesh && q === o) { m.castShadow = m.receiveShadow = true; if (m.material === M.shield) m.userData.flat = true; m.material = m.material.clone(); m.userData.solid = m.material; mats.push({ m: m.material, color: m.material.color.clone(), rough: m.material.roughness, metal: m.material.metalness, key: Object.keys(M).find(k => M[k].color.equals(m.material.color)) }); } });
    parts[rec.id] = { ...rec, object: o, mats, wear: -1 };
  }
  const RUST = new THREE.Color(0x6a3518), rusty = { rotor: .7, hub: .5, hubb: .5, bearing: .6, caliper: .45, strut: .3, padI: .35, padO: .35, bracket: .65, shield: .75, gpin: .6, hose: .1, line: .8, mline: .5, booster: .35, master: .3, damper: .4, spring: .6, mount: .5 }; for (const t of ['knuckle', 'arm', 'armb', 'link', 'tieend', 'tiein', 'shaft', 'shaftb', 'swaybar', 'swbush', 'subframe', 'rack', 'rshock', 'rspring', 'rlarm', 'flarm', 'uarm', 'blade', 'rlink', 'rbar', 'rbush', 'rsub', 'bushF', 'bushR', 'ball', 'bootO', 'bootI']) rusty[t] = .65;
  const lost = c => 1 - clamp(c / 100); for (const p of Object.values(parts)) if (/^pad/.test(p.type)) { p.backs = []; p.object.traverse(m => { if (!m.isMesh) return; const l = p.mats.find(q => q.m === m.material); l.key === 'friction2' ? p.lining = m : p.backs.push(m); }); }
  /** Fluid level and colour, piston, cap, hook and hose follow the state. busy = the running operation. */
  const eased = [0, 0, 0, 0]; let level = -1, capT = 0;
  function followBrakes(state, op, dt) {
    const B = state.s.brake, S = state.s.parts, id = op?.p.id, fluid = parts['bay:resv'].object.getObjectByName('fluid'); let moved = false;
    const want = op && op.level != null ? op.level : B.level; level = level < 0 || dt >= 1 ? want : level + (want - level) * Math.min(1, dt * 14); fluid.visible = level > .02; fluid.scale.y = Math.max(.001, level * FLUID.h); fluidColor(op?.age ?? B.res, fluid.material.color);
    if (id !== 'bay:rcap') { capT = B.cap ? 0 : 1; capPose(parts['bay:rcap'].object, capT); }
    for (let c = 0; c < 4; c++) {
      const cal = parts[c + ':caliper'], s = S[c + ':caliper'], onHook = s.hung; hooks[c].visible = !!onHook || !!(id === cal.id && op.hook); if (op?.p !== cal && s.on) cal.object.position.set(0, 0, 0), cal.object.rotation.set(0, 0, 0); else if (op?.p !== cal && onHook) hangPose(cal.object, 1);
      const pi = parts[c + ':piston']; if (op?.p !== pi) pi.object.position.x = pi.mount[0] - (s.ext || 0) * PISTON; const tied = S[c + ':banjo0'].on || id === c + ':banjo0', goal = tied ? 0 : 1, was = eased[c]; eased[c] += (goal - eased[c]) * Math.min(1, dt * 11); if (Math.abs(goal - eased[c]) < .002) eased[c] = goal; if (was !== eased[c]) moved = true; hoses[c].update(cal.object, eased[c]);
    } return moved;
  }
  /** Condition 0..100 becomes visible rust, dull metal and thinner pads. */
  function setWear(p, cond) {
    if (p.wear === cond) return; p.wear = cond; const w = clamp((90 - cond) / 80) * (rusty[p.type] || 0);
    if (p.lining) { const k = lost(cond); p.lining.scale.x = 1 - k * LINING / .013; const inner = p.type === 'padI'; p.lining.position.x = (inner ? -.0115 : -.0365) * (1 - p.lining.scale.x); for (const m of p.backs) m.position.x = (inner ? -1 : 1) * k * LINING; }
    if (p.type === 'rotor') for (const q of p.mats) if (q.key === 'disc') q.m.map = cond < 45 ? scored : turned;
    for (const q of p.mats) { if (!rusty[p.type]) continue; q.m.color.copy(q.color).lerp(RUST, q.metal > .3 ? w : w * .3); q.m.roughness = q.rough + (.95 - q.rough) * w; q.m.metalness = q.metal * (1 - w * .75); }
  }
  for (const p of Object.values(parts)) p.mirror = p.corner != null && p.corner % 2 === 1; return { parts, corners, hoses, hooks, followBrakes, setWear, order: list.map(p => p.id), TYPES };
}
