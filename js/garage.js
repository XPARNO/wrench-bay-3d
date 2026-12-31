// The workshop: shell, lighting, two-post lift and equipment. Props come from assets/props/garage.glb.
import * as THREE from 'three';
import { Kit, std, PI, canvasTexture } from './kit.js';

export const ROOM = { x: 5.5, z: 6, h: 4 };
export { LIFT_HEIGHT } from './lift.js';

export function buildGarage(scene, { props, tex }) {
  const root = new THREE.Group(); scene.add(root); const blockers = [];
  const block = (x0, x1, z0, z1) => blockers.push([x0, x1, z0, z1]);
  const lib = {}; for (const n of props.children) { lib[n.name] = n; n.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); }
  const put = (name, x, y, z, ry = 0, s = 1, rx = 0, rz = 0, parent = root) => {
    const src = lib[name]; if (!src) throw new Error('Missing prop ' + name);
    const o = src.clone(); o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s); parent.add(o); return o;
  };
  const M = {
    steel: std(0x8b9196, .9, .38), dark: std(0x1d2023, .5, .55), black: std(0x111214, .1, .7), white: std(0xd9dbd8, 0, .55), chrome: std(0xd4d7da, 1, .18),
    red: std(0xa3120e, .35, .32), lift: std(0x9c1410, .25, .36), yellow: std(0xe0a800, .1, .5), rubber: std(0x141414, 0, .92), beam: std(0x3b4248, .5, .6), blue: std(0x1b3d5c, .2, .5), wood: std(0x7b5a38, 0, .6),
    lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8.8, 8.2) }), sky: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 3.1, 3.8) }),
  };
  const { x: RX, z: RZ, h: RH } = ROOM, kit = new Kit();

  // ---- floor: scanned painted concrete with painted bay lines ----
  for (const t of [tex.floorColor, tex.floorNormal, tex.floorRough]) t.repeat.set(4.4, 4.8);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RX * 2, RZ * 2), new THREE.MeshStandardMaterial({ map: tex.floorColor, color: 0xf2f4f6, normalMap: tex.floorNormal, normalScale: new THREE.Vector2(.55, .55), roughnessMap: tex.floorRough, roughness: .62, metalness: 0, envMapIntensity: 1.5 }));
  floor.rotation.x = -PI / 2; floor.receiveShadow = true; root.add(floor);
  const marks = new THREE.Mesh(new THREE.PlaneGeometry(RX * 2, RZ * 2), new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: .5, map: canvasTexture(1408, 1536, (g, w, h) => {
    const s = w / (RX * 2), X = x => (x + RX) * s, Z = z => (z + RZ) * s;
    g.strokeStyle = '#1a1c1e88'; g.lineWidth = 2; for (const x of [-2.75, 0, 2.75]) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), h); g.stroke(); } for (const z of [-3, 0, 3]) { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(w, Z(z)); g.stroke(); }
    g.strokeStyle = '#e2ab14'; g.lineWidth = .075 * s; g.strokeRect(X(-2.35), Z(-3), 4.7 * s, 6.1 * s);
    g.save(); g.beginPath(); g.rect(X(-2.35), Z(3.1), 4.7 * s, .32 * s); g.clip(); g.fillStyle = '#e2ab14'; g.fillRect(0, Z(3.1), w, .32 * s); g.fillStyle = '#17181a'; for (let x = -40; x < w + 80; x += .34 * s) { g.beginPath(); g.moveTo(x, Z(3.42)); g.lineTo(x + .17 * s, Z(3.42)); g.lineTo(x + .42 * s, Z(3.1)); g.lineTo(x + .25 * s, Z(3.1)); g.fill(); } g.restore();
    g.lineWidth = .05 * s; g.strokeRect(X(-3), Z(.16), .72 * s, .8 * s); g.save(); g.translate(X(-2.64), Z(.56)); g.rotate(Math.PI / 2); g.fillStyle = '#e2ab14'; g.textAlign = 'center'; g.font = `800 ${.15 * s}px "Barlow Condensed","Arial Narrow",sans-serif`; g.fillText('LIFT', 0, -.05 * s); g.fillText('OPERATOR', 0, .13 * s); g.restore();
    // tyre tracks, stains and worn paint
    for (const x of [-.79, .79]) for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(12,12,13,${.02 + Math.random() * .05})`; g.fillRect(X(x) - .1 * s + Math.random() * 6, Z(1 + Math.random() * 4.6), .2 * s, 30 + Math.random() * 120); }
    for (let i = 0; i < 34; i++) { const a = Math.random() * w, b = Math.random() * h, r = 8 + Math.random() * 46, q = g.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, `rgba(14,11,8,${.12 + Math.random() * .3})`); q.addColorStop(1, 'rgba(14,11,8,0)'); g.fillStyle = q; g.fillRect(a - r, b - r, r * 2, r * 2); }
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .7})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 2); }
  }) })); marks.rotation.x = -PI / 2; marks.position.y = .002; marks.receiveShadow = true; marks.renderOrder = -2; root.add(marks);

  // ---- walls: plaster over a painted lower band ----
  const wallMat = (w) => { const c = tex.wallColor.clone(), n = tex.wallNormal.clone(); c.repeat.set(w / 2.6, RH / 2.6); n.repeat.copy(c.repeat); return new THREE.MeshStandardMaterial({ map: c, normalMap: n, normalScale: new THREE.Vector2(.6, .6), color: 0xe9ebe8, roughness: .86 }); };
  const band = (w) => { const m = wallMat(w); m.color.set(0x35566b); m.roughness = .5; m.map.repeat.y = m.normalMap.repeat.y = 1.25 / 2.6; return m; };
  const wall = (w, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; const a = new THREE.Mesh(new THREE.PlaneGeometry(w, RH), wallMat(w)); a.position.y = RH / 2; const b = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.25), band(w)); b.position.set(0, .625, .004); const s = new THREE.Mesh(new THREE.BoxGeometry(w, .06, .012), M.yellow); s.position.y = 1.27; const k = new THREE.Mesh(new THREE.BoxGeometry(w, .12, .03), M.dark); k.position.y = .06; g.add(a, b, s, k); g.traverse(o => o.receiveShadow = true); root.add(g); };
  wall(RX * 2, 0, -RZ, 0); wall(RX * 2, 0, RZ, PI); wall(RZ * 2, -RX, 0, PI / 2); wall(RZ * 2, RX, 0, -PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RX * 2, RZ * 2), std(0x4b5257, .3, .8)); ceil.rotation.x = PI / 2; ceil.position.y = RH; root.add(ceil);
  for (let z = -5.6; z < 6; z += .4) kit.box(RX * 2, .05, .1, M.beam, 0, RH - .025, z);
  for (const z of [-4, -1.35, 1.35, 4]) { kit.box(RX * 2, .025, .16, M.beam, 0, RH - .1, z).box(RX * 2, .2, .018, M.beam, 0, RH - .2, z).box(RX * 2, .025, .16, M.beam, 0, RH - .31, z); }
  for (const x of [-RX + .06, RX - .06]) for (const z of [-4, -1.35, 1.35, 4]) kit.box(.12, RH, .18, M.beam, x, RH / 2, z);
  // services: air line, conduit, spiral duct
  kit.cyl(.21, RX * 2 - .4, M.steel, 0, 3.42, -5.45, 'x', 28); for (let x = -5; x < 5.2; x += .45) kit.cyl(.216, .02, M.steel, x, 3.42, -5.45, 'x', 28); for (const x of [-3, 0, 3]) kit.rbox(.5, .09, .3, .02, M.dark, x, 3.22, -5.38);
  for (const x of [-RX + .05]) kit.cyl(.02, RZ * 2, M.blue, x, 2.75, 0, 'z').cyl(.014, RZ * 2, M.steel, x, 2.88, 0, 'z'); for (const z of [-2.6, 2.4]) kit.cyl(.02, 1.5, M.blue, -RX + .05, 2, z).rbox(.07, .16, .07, .015, M.dark, -RX + .06, 1.25, z);
  kit.cyl(.014, 2.4, M.steel, RX - .05, 2.8, -4.5).cyl(.014, RZ * 2, M.steel, RX - .05, 2.9, 0, 'z');

  // ---- roller door at the back of the bay with a daylight strip above ----
  put('rollershutter_door', -1.93, 0, RZ - .02, PI, [1, 1, 1]).position.set(1.95, 0, RZ - .01); root.children.at(-1).scale.set(3.55, 1.22, 1);
  kit.box(.12, 3, .1, M.yellow, -2.02, 1.5, RZ - .06).box(.12, 3, .1, M.yellow, 2.02, 1.5, RZ - .06);
  for (const x of [-4.2, 4.2]) { kit.box(1.7, .9, .06, M.dark, x, 2.6, RZ - .03); for (const i of [-.4, .4]) kit.box(.74, .78, .02, M.sky, x + i, 2.6, RZ - .06); }

  // ---- lights ----
  const lights = []; const lampAt = (x, z, along = 'z') => { const L = 1.5, a = along === 'z'; kit.rbox(a ? .24 : L, .07, a ? L : .24, .015, M.white, x, 3.34, z).box(a ? .17 : L - .08, .012, a ? L - .08 : .17, M.lamp, x, 3.3, z); for (const q of [-.55, .55]) kit.cyl(.005, .3, M.dark, x + (a ? 0 : q), 3.53, z + (a ? q : 0)); };
  for (const x of [-2.6, 0, 2.6]) for (const z of [-2.6, 0, 2.6]) if (x || z) lampAt(x, z); lampAt(-3, -4.7, 'x'); lampAt(1.6, -4.7, 'x');
  scene.add(new THREE.HemisphereLight(0xdfe8f2, 0x4a453e, .55));
  const spot = (x, y, z, tx, tz, i, shadow, angle = 1.12) => { const l = new THREE.SpotLight(0xfff4e4, i, 14, angle, .75, 1.6); l.position.set(x, y, z); l.target.position.set(tx, .3, tz); if (shadow) { l.castShadow = true; l.shadow.bias = -.0004; l.shadow.normalBias = .03; l.shadow.radius = 5; l.shadow.camera.near = .4; l.shadow.camera.far = 9; } scene.add(l, l.target); lights.push(l); return l; };
  spot(-2.5, 3.27, -1.7, -.3, -.4, 46, true); spot(2.5, 3.27, 1.4, .3, .3, 46, true); spot(-1.2, 3.2, -4.3, -1.6, -5.6, 16, false, 1.2); spot(3.2, 3.2, -3.4, 4.4, -4.4, 14, false, 1.2); spot(-3.4, 3.2, 3.4, -4.6, 3.6, 14, false, 1.2);

  // ---- two-post lift ----
  const lift = new THREE.Group(); root.add(lift); // moving carriage and arms
  const lz = .56; // columns sit behind the doors, like an asymmetric lift
  for (const s of [-1, 1]) {
    const x = s * 1.8; kit.rbox(.5, .025, .62, .006, M.dark, x, .0125, lz); for (const a of [-.19, .19]) for (const b of [-.25, .25]) kit.cyl(.016, .03, M.steel, x + a, .035, lz + b, 'y', 6);
    kit.box(.03, 2.95, .3, M.lift, x + s * .12, 1.49, lz); for (const q of [-.145, .145]) kit.box(.26, 2.95, .022, M.lift, x, 1.49, lz + q).box(.022, 2.95, .05, M.lift, x - s * .12, 1.49, lz + q * .84);
    kit.cyl(.042, 1.05, M.dark, x + s * .05, .56, lz).cyl(.046, .03, M.steel, x + s * .05, 1.07, lz); kit.box(.3, .06, .36, M.lift, x, 2.97, lz); for (let y = .35; y < 2.8; y += 1.15 / 7) kit.box(.012, .06, .06, M.dark, x + s * .1, y, lz);
    for (const g of [[.5, .02], [.9, .02]]) kit.box(.004, .1, .18, M.yellow, x + s * .137, 1.3 + g[0], lz);
    const c = new Kit(); c.rbox(.16, .62, .22, .01, M.dark, x - s * .02, .42, lz).box(.2, .1, .3, M.lift, x - s * .12, .16, lz);
    for (const d of [-1, 1]) { const tz = d < 0 ? -.66 : 1.02, tx = s * .72, px = x - s * .17, pz = lz + d * .1, L = Math.hypot(tx - px, tz - pz), a = Math.atan2(tx - px, tz - pz), mx = (px + tx) / 2, mz = (pz + tz) / 2, ux = Math.sin(a), uz = Math.cos(a);
      c.box(.1, .075, L * .62, M.lift, px + ux * L * .31, .115, pz + uz * L * .31, 0, a, 0).box(.075, .055, L * .6, M.steel, px + ux * L * .7, .115, pz + uz * L * .7, 0, a, 0).cyl(.052, .12, M.dark, px, .115, pz).cyl(.028, .07, M.steel, tx, .15, tz).cyl(.062, .022, M.rubber, tx, .19, tz).cyl(.045, .05, M.lift, tx, .115, tz); }
    c.build(lift); block(x - .33, x + .33, lz - .42, lz + .42);
  }
  kit.rbox(3.9, .12, .2, .01, M.lift, 0, 3.05, lz); // the power unit with its controls is in lift.js
  kit.tube([[-1.975, 2.8, lz - .12], [-1.93, 3.02, lz - .1], [-1.6, 3.13, lz - .06], [0, 3.14, lz - .05], [1.6, 3.13, lz - .06], [1.95, 3.0, lz - .1], [1.96, 1.2, lz - .1]], .0085, M.black, 60).tube([[-1.965, 3, lz - .176], [-1.6, 3.12, lz - .09], [1.6, 3.12, lz - .09], [1.965, 3, lz - .12], [1.965, .8, lz - .03]], .004, M.steel, 60, 6);

  // ---- north wall: tool storage, bench, pegboard, desk ----
  const cabinet = (x, z, w, drawers, mat, ry = 0) => { const g = new Kit(), h = .92; g.rbox(w, h - .1, .52, .012, mat, 0, .1 + (h - .1) / 2, 0).rbox(w + .02, .035, .56, .008, M.black, 0, h + .015, .005); let y = .15; for (const dh of drawers) { g.rbox(w - .06, dh - .012, .02, .005, mat, 0, y + dh / 2, .262).rbox(w - .1, .018, .022, .006, M.chrome, 0, y + dh - .03, .278); y += dh; } for (const a of [-1, 1]) for (const b of [-1, 1]) g.cyl(.045, .035, M.rubber, a * (w / 2 - .08), .05, b * .19, 'x').box(.05, .05, .05, M.dark, a * (w / 2 - .08), .095, b * .19); const o = g.build(); o.position.set(x, 0, z); o.rotation.y = ry; root.add(o); return o; };
  const Zb = -RZ + .32;
  cabinet(-4.75, Zb, .95, [.2, .16, .13, .13, .09], M.red); cabinet(-3.78, Zb, .95, [.26, .2, .16, .09], M.red); cabinet(-2.81, Zb, .95, [.16, .16, .13, .13, .13], M.red);
  kit.rbox(2.3, .06, .62, .008, M.wood, -1.15, .92, Zb + .03).rbox(2.3, .05, .5, .006, M.steel, -1.15, .22, Zb).box(2.2, .06, .04, M.dark, -1.15, .84, Zb + .28); for (const x of [-2.24, -1.15, -.06]) for (const z of [-.22, .24]) kit.box(.055, .9, .055, M.dark, x, .45, Zb + z);
  put('metal_tool_chest', -4.7, .94, Zb, 0); put('metal_toolbox', -3.95, .94, Zb, .15); put('retro_multimeter', -3.5, .94, Zb + .05, -.2); put('spray_paint_bottles', -3.15, .94, Zb - .05, .4); put('lubricant_spray', -2.98, .94, Zb + .02, 1); put('small_oil_can_01', -2.72, .94, Zb, -.5); put('oil_tin', -2.45, .94, Zb - .06, .2);
  put('drill_press_01', -.35, .95, Zb + .02, 0, 1.05); put('bench_vise', -1.95, .95, Zb + .12, 0, .9); put('car_battery', -.95, .245, Zb, .2); put('car_radiator', -1.75, .245, Zb, 0, .9); put('v6_car_engine', 0, -20, 0); root.children.at(-1).visible = false;
  put('Drill_01', -1.62, .95, Zb + .1, .6);
  const peg = canvasTexture(256, 256, (g, w) => { g.fillStyle = '#26303a'; g.fillRect(0, 0, w, w); g.fillStyle = '#10161b'; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { g.beginPath(); g.arc(i * 16 + 8, j * 16 + 8, 2.6, 0, 7); g.fill(); } }); peg.wrapS = peg.wrapT = THREE.RepeatWrapping; peg.repeat.set(9, 2.2);
  const pb = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.05, .03), std(0xffffff, .1, .6, { map: peg })); pb.position.set(-2.85, 1.98, -RZ + .03); pb.receiveShadow = true; root.add(pb); const pz = -RZ + .065;
  for (let i = 0; i < 9; i++) put('combination_wrench', -5 + i * .11, 2.22, pz, 0, .55 + i * .07, PI / 2, 0);
  for (let i = 0; i < 4; i++) put('screwdriver', -3.92 + i * .1, 2.2, pz + .01, 0, 1 + i * .12, PI, 0);
  put('pipe_wrench', -3.42, 2.12, pz + .02, 0, 1.15); put('adjustable_wrench', -3.22, 2.06, pz + .02, 0, 1.2); put('cross_pein_hammer', -3, 2.12, pz + .02, 0, 1.1); put('cross_pein_hammer', -2.8, 2.12, pz + .02, 0, .85); put('pliers', -2.6, 2.14, pz + .02, 0, 1.2); put('pliers', -2.48, 2.14, pz + .02, 0, 1); put('ratchet_wrench', -2.3, 2.1, pz + .02, -PI / 2, 1.1); put('ratchet_wrench', -2.18, 2.12, pz + .02, -PI / 2, .85);
  for (let i = 0; i < 12; i++) kit.cyl(.009 + i * .0011, .045, M.chrome, -5 + i * .1, 1.65, pz, 'z', 16); kit.box(1.24, .015, .05, M.dark, -4.45, 1.62, pz);
  for (let i = 0; i < 3; i++) kit.add(new THREE.TorusGeometry(.1 + i * .012, .012, 8, 28), [M.red, M.black, M.blue][i], -1.75 + i * .33, 2.1, pz + .02); 
  put('metal_office_desk', 3.95, 0, -5.42, 0, .92); put('computer_monitor', 3.75, .73, -5.6, .12); put('mechanical_keyboard', 3.75, .73, -5.25, .05); put('office_desk_chair', 3.7, 0, -4.55, 2.7); put('clipboard', 4.35, .73, -5.3, -.3); put('wall_clock', 2.35, 2.55, -RZ + .01, 0, 1.35); put('garden_hose_wall_mounted_01', 1.55, 1.6, -RZ + .02);
  put('wheeled_trash_bin', 1.2, 0, -5.5, .1); put('plastic_broom', 2.72, 0, -5.45, 0, 1, -.12); put('first_aid_kit', 2.35, 1.7, -RZ + .08);
  block(-5.5, .15, -6, -5.2); block(.8, 1.6, -6, -5.05); block(1.85, 5, -6, -4.9); block(3.3, 4.1, -5, -4.2);

  // ---- east wall: parts shelving ----
  const S = .1, shelf = [.06, .54, 1.03, 1.5, 1.98];
  for (const z of [-2.55, -1.4, -.25]) { put('steel_frame_shelves_01', RX - .3, 0, z, PI / 2, S); }
  const sx = RX - .32; const fill = [[-2.9, 1, 'cardboard_box_01', .1], [-2.4, 1, 'cardboard_box_01', 1.6], [-2.85, 2, 'plastic_crate_02', PI / 2], [-2.35, 2, 'oil_tin', .3], [-2.2, 2, 'oil_tin', -.2], [-2.6, 3, 'cardboard_box_01', -.1], [-1.7, 1, 'car_battery', PI / 2], [-1.35, 1, 'car_battery', PI / 2 + .1], [-1.05, 1, 'car_battery', PI / 2], [-1.6, 2, 'cardboard_box_01', .05], [-1.12, 2, 'plastic_crate_02', PI / 2 + .05], [-1.4, 3, 'metal_toolbox', PI / 2], [-.6, 1, 'metal_jerrycan', .2], [-.2, 1, 'metal_jerrycan', -.1], [.12, 1, 'oil_tin', 0], [-.5, 2, 'cardboard_box_01', 0], [.02, 2, 'cardboard_box_01', 1.5], [-.3, 3, 'plastic_crate_02', PI / 2]];
  for (const [z, l, n, r] of fill) put(n, sx, shelf[l] + .03, z, r);
  for (let i = 0; i < 6; i++) { const y = shelf[0] + .34, z = -3 + i * .22; put('old_tyre', sx, y, z, 0, 1.02); } for (let i = 0; i < 5; i++) put('rusted_wheel_rim_01', sx, shelf[0] + .27, -1.35 + i * .3, 0, 1.05);
  put('car_radiator', sx, shelf[3] + .03, -.75, PI / 2, .8); block(4.8, 5.5, -3.2, .4);
  put('red_oil_drum', 4.95, 0, 1.15); put('barrel_03', 4.95, 0, 1.9, 1); put('barrel_03', 4.3, 0, 1.55, 2.2); put('small_oil_can_01', 4.95, .885, 1.15, .7); block(3.9, 5.5, .8, 2.3);
  put('old_military_compressor', 4.75, 0, 7.4, 0, .9); block(3.9, 5.5, 2.6, 4.7); put('hand_truck', 5.2, 0, 5.3, -PI / 2 - .3);

  // ---- west wall: lockers, power, safety, welding ----
  for (let i = 0; i < 4; i++) put('metal_school_locker', -RX + .42, 0, -4.3 + i * .57, PI / 2); block(-5.5, -4.6, -4.7, -2.2); put('safety_vest', -RX + .85, 1.02, -2.62, PI / 2, .9);
  put('power_box_01', -RX + .16, 1.65, -1.78, PI / 2); put('korean_fire_extinguisher_01', -RX + .3, 0, -.75, PI / 2); put('portable_welding_cart', -4.95, 0, .6, PI / 2 + .25); put('industrial_gas_cylinder', -5.2, 0, 1.45); put('industrial_gas_cylinder', -5.2, 0, 1.88, 1); block(-5.5, -4.4, .05, 2.2); block(-5.5, -5, -1.1, -.4);
  for (const [n, z] of [[5, 3.1], [4, 3.85]]) for (let i = 0; i < n; i++) put('old_tyre', -5.02 + (i % 2) * .02, .085 + i * .168, z, i, 1.04, PI / 2); block(-5.5, -4.6, 2.7, 4.3);
  put('cardboard_box_01', -5.1, 0, 4.85, .2, 1.2); put('cardboard_box_01', -5.08, .4, 4.88, .5); put('traffic_cone', -4.5, 0, 5.2, .4, .75); put('traffic_cone', 2.75, 0, -2.9, 0, .7); put('traffic_cone', -2.75, 0, 3.2, 1, .7); block(-5.5, -4.2, 4.4, 6); put('security_camera_01', 5.2, 3.0, -5.6, -.7); 

  // ---- roll-around equipment by the bay ----
  put('tool_cart', 3.05, 0, -.95, PI / 2, .92); put('metal_toolbox', 3.05, .885, -1.25, PI / 2 + .2, .8); put('Drill_01', 3.0, .885, -.75, .4); put('combination_wrench', 3.2, .895, -.95, .6); put('screwdriver', 2.9, .9, -1, 0, 1, PI / 2, .7); block(2.55, 3.55, -1.65, -.25);
  put('metal_stool_02', -4.25, 0, -1.35, .3); block(-4.5, -4, -1.6, -1.1);
  // transmission jack and oil drain
  kit.cyl(.2, .1, M.dark, -3.15, .1, 1.7).cyl(.055, .85, M.lift, -3.15, .55, 1.7).cyl(.035, .4, M.chrome, -3.15, 1.1, 1.7).cyl(.24, .1, M.black, -3.15, 1.33, 1.7, 'y', 28, .28); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4; kit.box(.36, .035, .05, M.lift, -3.15 + Math.cos(a) * .22, .1, 1.7 + Math.sin(a) * .22, 0, -a, 0).cyl(.045, .03, M.rubber, -3.15 + Math.cos(a) * .4, .045, 1.7 + Math.sin(a) * .4, 'x'); } block(-3.55, -2.75, 1.3, 2.1);

  // ---- signs ----
  const sign = (w, h, x, y, z, ry, draw) => { const px = 512, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(0xffffff, .05, .5, { map: canvasTexture(px, Math.round(px * h / w), draw) })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; root.add(m); };
  const font = (g, s) => g.font = `800 ${s}px "Barlow Condensed","Arial Narrow",sans-serif`;
  const fit = (g, t, x, y, s, max) => { font(g, s); const w = g.measureText(t).width; if (w > max) font(g, s * max / w); g.fillText(t, x, y); };
  sign(2.5, .62, 3.85, 2.55, -RZ + .012, 0, (g, w, h) => { g.fillStyle = '#c23a16'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(9, 9, w - 18, h - 18); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, 'WRENCH BAY', w / 2, h / 2 + 5, 92, w - 60); });
  sign(.62, .8, -RX + .012, 2.15, -.1, PI / 2, (g, w, h) => { g.fillStyle = '#f3f3ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#0a57a0'; g.beginPath(); g.arc(w / 2, 230, 170, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, 240, 80, PI, 0); g.fill(); g.fillRect(w / 2 - 100, 240, 60, 24); g.fillRect(w / 2 + 40, 240, 60, 24); g.fillRect(w / 2 - 74, 250, 148, 60); g.fillStyle = '#16181a'; g.textAlign = 'center'; fit(g, 'EYE PROTECTION', w / 2, 500, 78, w - 50); fit(g, 'required in this bay', w / 2, 575, 58, w - 90); });
  sign(.8, 1.1, RX - .012, 2.2, 3.2, -PI / 2, (g, w, h) => { g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b3d5c'; g.fillRect(0, 0, w, 110); g.fillStyle = '#fff'; g.textAlign = 'center'; fit(g, 'WHEEL TORQUE', w / 2, 80, 72, w - 50); g.textAlign = 'left'; g.fillStyle = '#222'; [['Compact', '110 Nm'], ['Midsize', '125 Nm'], ['SUV', '140 Nm'], ['Van', '180 Nm']].forEach((r, i) => { font(g, 62); g.fillText(r[0], 40, 210 + i * 105); g.textAlign = 'right'; g.fillText(r[1], w - 40, 210 + i * 105); g.textAlign = 'left'; g.fillRect(40, 232 + i * 105, w - 80, 2); }); });
  sign(1, .3, -RX + .012, 2.12, -3.4, PI / 2, (g, w, h) => { g.fillStyle = '#e2ab14'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181a'; g.textAlign = 'center'; fit(g, 'CREW LOCKERS', w / 2, h / 2 + 32, 92, w - 50); });
  block(-1.12, 1.12, -2.55, 2.75); blockers.at(-1).car = true; // the car
  kit.build(root); return { root, lift, lib, floor, marks, lights, blockers, materials: M };
}
