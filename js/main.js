import * as THREE from 'three';
import { loadAssets } from './assets.js';
import { Pipeline, ContactShadows, QUALITY } from './pipeline.js';
import { buildGarage, ROOM, LIFT_HEIGHT } from './garage.js';
import { buildVehicle } from './vehicle.js';
import { buildParts } from './parts.js';
import { buildTools } from './tools.js';
import { buildStations } from './stations.js';
import { Rig } from './rig.js';
import { Picker } from './picker.js';
import { Player } from './player.js';
import { State } from './state.js';
import { UI } from './ui.js';
import { audio, play } from './audio.js';
import { LiftMachine, UNIT } from './lift.js';
import { PAINTS, TYPES, ASSEMBLIES, TOOLSETS, LIFT } from './data.js';

const wrap = document.getElementById('wrap'), state = new State(), ui = new UI(state, onButton);
let game;
start().catch(e => { console.error(e); ui.fail('The garage could not load. Check your connection, then reopen the page. (' + e.message + ')'); });

async function start() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; wrap.prepend(renderer.domElement);
  const assets = await loadAssets(p => ui.progress(p * .9)); ui.progress(.92, 'Setting up the bay'); await frame();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, .04, 30); scene.add(camera);
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromEquirectangular(assets.hdr).texture; scene.environmentIntensity = .42;
  await Promise.race([document.fonts?.load('800 40px "Barlow Condensed"'), wait(1500)]).catch(() => { });
  const garage = buildGarage(scene, assets); for (const n in garage.lib) garage.lib[n].position.set(0, 0, 0);
  // the car reflects the real room: capture it once from where the car stands
  renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.needsUpdate = true; garage.lift.visible = false; const env = pmrem.fromScene(scene, 0, .1, 30, { size: 256, position: new THREE.Vector3(0, 1.35, -.2) }).texture; garage.lift.visible = true;
  const car = buildVehicle(assets.car, garage.lib); scene.add(car.root); const stations = buildStations(garage), kit = buildParts(car, garage.lib, stations), parts = kit.parts, tools = buildTools(garage.lib);
  for (const m of car.mats) { m.envMap = env; m.envMapIntensity *= .85; } for (const p of Object.values(parts)) for (const q of p.mats) { q.m.envMap = env; q.m.envMapIntensity *= .95; }
  car.root.traverse(o => { if (o.isMesh && !o.material.envMap) { o.material.envMap = env; } }); for (const t of Object.values(tools)) t.traverse(o => { if (o.isMesh) o.material.envMap = env; });
  const pipe = new Pipeline(renderer); pipe.exposure = 1.02;
  for (const o of [garage.marks]) o.userData.nopick = true; const contact = new ContactShadows(renderer, scene, ROOM.x * 2, ROOM.z * 2);
  // empty mounts are drawn as a rim-lit outline so they never hide the parts behind them
  contact.mesh.userData.nopick = true; const mkGhost = k => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.FrontSide, uniforms: { k: { value: k } }, vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,v;uniform float k;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(.25,.62,1.,(f*f*f*.9+.05)*k);}' });
  const preview = mkGhost(.95);
  const player = new Player(camera, renderer.domElement, garage.blockers, tap); player.joystick(document.getElementById('joy'));
  const headlamp = new THREE.SpotLight(0xf4f7ff, 0, 4, .75, .8, .25); camera.add(headlamp, headlamp.target); headlamp.position.set(.05, .08, 0); headlamp.target.position.set(0, 0, -1); // comes on under the car
  for (const h of [assets.hands.right, assets.hands.left]) h.updateMatrixWorld(true);
  const rig = new Rig({ scene, camera, tools, hands: assets.hands, corners: kit.corners, car: car.root }), picker = new Picker({ camera, el: renderer.domElement, state, parts, solids: [car.root, garage.root] });

  const S = () => state.s; let sel = null, tool = 'hand', busy = null, dirty = 3, contactDirty = 2, clockT = 0, frames = 0;
  Object.assign(rig, { stations, parts, squeeze: S().comp ? 1 : 0 }); const machine = new LiftMachine(stations.lift, parts, garage.lift); machine.jump(+S().lift || 0);
  machine.floor = () => !state.wheelOff(); machine.under = () => player.under(); player.canGoUnder = () => !machine.moving && machine.locks && machine.h > LIFT.walk - .01;
  const bases = Object.fromEntries(Object.values(ASSEMBLIES).map(a => [a.base, a])), seats = { arm: 'bushF', hub: 'bearing' };
  for (const [t, k] of Object.entries(seats)) { const p = parts[ASSEMBLIES[t].base], [m, q] = Rig.seat(TYPES[k]); p.mount = m.toArray(); p.rot = q; } parts['press:shaftb'].mount = [-.24, .02, 0];
  for (const k of [0, 1, 2, 3]) parts[k + ':line'].mount = [0, 0, 0];
  const settle = p => { p.object.position.set(...p.mount); if (TYPES[p.type].captive && !state.part(p.id).on) p.object.position.addScaledVector(new THREE.Vector3(...p.axis), -TYPES[p.type].travel); if (p.fastener) p.object.quaternion.copy(p.object.userData.rest); else if (p.rot) p.object.quaternion.copy(p.rot); else p.object.rotation.set(0, 0, 0); }; for (const p of Object.values(parts)) if (p.station || TYPES[p.type].captive) settle(p);
  let mount = false; // the selection is an empty mounting location, not a fitted part
  const G = game = { THREE, state, scene, camera, renderer, car, parts, tools, player, pipe, garage, rig, picker, stations, corners: kit.corners, hoses: kit.hoses, hooksOn: c => kit.hooks[c].visible, tap, select, workId: (id, m) => work({ id, mount: m, point: parts[id].object.getWorldPosition(new THREE.Vector3()) }), onButton: null, toggle, get sel() { return sel; }, get mount() { return mount; }, get tool() { return tool; }, get busy() { return !!busy || rig.busy; }, get lift() { return machine.h; }, machine, setTool, focusPart, refresh, speed: 1 };
  const ctx = { get lift() { return machine.h; }, get cm() { return machine.cm; }, get moving() { return machine.moving; }, get unlocked() { return !machine.locks; }, get under() { return player.under(); }, open: n => car.hinged[n].t > .95 };

  function refresh() {
    const op = rig.op, opId = op && op.verb !== 'inspect' ? op.p.id : null;
    for (const id in parts) {
      const p = parts[id], s = state.part(id), working = opId === id, solid = s.on || !!s.hung || working || !!p.carrier && state.part(p.carrier).on, ghosted = !solid && sel === id && mount && !state.obstacle(id, ctx); let show = solid || ghosted, ghost = ghosted;
      // pieces of an assembly come and go together with the part that carries them
      if (p.holder && !s.on && !working) { const a = bases[p.holder], k = state.itemFor(p.holder), whole = k >= 0 && !!ASSEMBLIES[S().inv[k].type]; if (opId === p.holder && op.verb === 'install' && whole) show = true; else if (sel === p.holder && mount && whole && !opId && !state.obstacle(p.holder, ctx)) show = ghost = true; void a; }
      p.object.visible = show; if (!p.fastener) kit.setWear(p, s.cond);
      p.object.traverse(m => { if (!m.isMesh) return; let q = m; while (q && q.userData.id === undefined) q = q.parent; if (q !== p.object) return; m.material = ghost ? preview : m.userData.solid; m.castShadow = show && !ghost && !m.userData.flat && !m.material.transparent; });
    }
    dirty = 2; contactDirty = 1; hud();
  }
  function hud() { ui.stats(); ui.tools(tool); ui.info(player.focus, sel, mount, ctx, tool); ui.choice(mount && !rig.op && !state.obstacle(sel, ctx) ? sel : null); if (ui.view) ui.panel(); }
  function setTool(t) { if (rig.busy) return; tool = t; rig.setTool(t); if (sel && mount && state.by[sel]?.fastener && (t === 'hand' || t === 'inspect')) sel = null; refresh(); }
  function select(id, empty = false) { if (id !== sel) state.pick = null; sel = id; mount = !!id && empty; panelSel = null; refresh(); }
  function focusPart(id, side) {
    const c = parts[id].region; if (player.focus && player.focus.corner === c) return; const v = new THREE.Vector3(), narrow = camera.aspect < 1 ? .35 : 0, pan = new THREE.Vector3(), sill = () => .3 + machine.h * LIFT_HEIGHT, base = { corner: c, side: 0, flip: 1, pan, sill };
    if (c === null) { side ??= sideOf(id); } if (c === null) player.focus = { ...base, bay: side, a: side < 0 ? -.05 : .1, p: side < 0 ? .95 : .8, d: (side < 0 ? .95 : 1.2) + narrow, near: .4, far: 2.1, lim: [-1.2, 1.2, .2, 1.4], target: () => v.set(side < 0 ? -.4 : .2, .8 + (side < 0 ? 0 : .04) + machine.h * LIFT_HEIGHT, side < 0 ? -1.32 : -1.42) };
    else if (c === 'front' || c === 'rear') player.focus = { ...base, a: c === 'front' ? .15 : Math.PI - .15, p: -.85, d: .95 + narrow, near: .3, far: 1.35, lim: [-3.6, 3.6, -1.45, -.12], target: () => v.set(0, .24 + machine.h * LIFT_HEIGHT, c === 'front' ? -1.42 : 1.55) };
    else if (c === 'lift') { player.focus = { ...base, yaw: -Math.PI / 2, a: 0, p: .1, d: .95 + narrow, near: .5, far: 1.35, lim: [-.85, .85, -.4, .8], target: () => v.set(UNIT[0], UNIT[1] + .14, UNIT[2]) }; before = tool; if (tool !== 'hand') setTool('hand'); }
    else if (stations[c]) player.focus = { ...base, yaw: Math.PI, a: .12, p: .2, d: .82 + narrow, near: .35, far: 1.7, lim: [-1.1, 1.1, -.3, 1.2], target: () => stations[c].group.getWorldPosition(v).add(new THREE.Vector3(0, c === 'comp' ? .25 : .12, 0)) };
    else player.focus = { ...base, side: c % 2 ? 1 : -1, a: c < 2 ? -.12 : .12, p: .1, d: 1 + narrow, near: .3, far: 1.7, flip: c % 2 ? 1 : -1, lim: [-2.75, 2.75, -1.25, 1.1], target: () => kit.corners[c].getWorldPosition(v).add(new THREE.Vector3(c % 2 ? -.05 : .05, .055, 0)) };
    player.look.copy(camera.position).add(new THREE.Vector3(0, 0, -2).applyQuaternion(camera.quaternion)); ui.view = null; ui.panel();
  }
  const sideOf = id => { const p = parts[id], x = p.anchor ? p.anchor.x : p.object.getWorldPosition(new THREE.Vector3()).x; return x < -.05 ? -1 : 1; };
  let before = null; // the tool that was in hand before stepping up to a machine
  function back() {
    if (rig.letGo() || !player.focus || rig.busy) return; const at = player.focus.corner; player.leave();
    if (at === 'lift') { machine.engage(); if (before && before !== 'hand') setTool(before); before = null; } select(null); // nobody at the controls: the locks spring back
  }
  function toggle(name) { const h = car.hinged[name]; if (busy || rig.busy) return; h.target = h.target ? 0 : 1; play('latch'); ui.say(`${h.target ? 'Opened' : 'Closed'} the ${h.label}.`); if (name === 'hood' && !h.target && player.focus?.corner === null) back(); }
  /** Machines are worked at the machine: close enough, on the right side, and only when nothing else is going on. */
  const atPost = () => Math.hypot(player.pos.x - UNIT[0], player.pos.z - UNIT[2]) < 1.75 && player.pos.x < UNIT[0] + .1;
  function stepUp() {
    if (player.focus) { ui.say('The lift controls are out of reach. Step back and walk to the left post.', 'bad'); return false; }
    if (!atPost()) { ui.say(Math.hypot(player.pos.x - UNIT[0], player.pos.z - UNIT[2]) < 2.4 ? 'Go to the outer side of the post to reach the lift controls.' : 'Walk up to the control box on the left lift post.'); return false; } focusPart('lift:raise'); return true;
  }
  /** A hand is on a lift control: the machine takes over until the player lets go. */
  function operate(p, verb) {
    rig.start(p, verb, 'hand', () => { select(null); if (verb === 'unlock') ui.say('Locks released. Now push the lowering lever down.'); }, null, { machine });
    if (verb === 'raise' || verb === 'lower') ui.say(verb === 'raise' ? 'Going up. Tap anywhere to let go.' : 'Coming down. Tap anywhere to let go.'); refresh();
  }
  machine.onlock = () => { dirty = Math.max(dirty, 1); hud(); }; machine.onstop = () => { rig.letGo(); hud(); };
  machine.onrest = () => { S().lift = +machine.h.toFixed(4); state.save(); const w = state.wheelOff(); ui.say(machine.y <= 0 ? 'The car is on the floor.' : `Resting on lock ${machine.level} of ${LIFT.locks}, ${machine.cm} cm up.` + (machine.level === 1 && w ? ` It stays here while the ${state.label(w).toLowerCase()} is off.` : ''), 'good'); refresh(); };

  let panelSel = null; const inLift = o => { for (; o; o = o.parent) if (o === garage.lift) return true; return false; };
  /** Every touch on the 3D view ends up here. First tap selects, a second tap on the same thing works on it. */
  function tap(x, y) {
    if (rig.letGo() || busy || rig.busy) return; const f = player.focus, region = f ? f.corner : undefined, hit = picker.pick(x, y, region, sel, tool);
    if (hit.id && parts[hit.id].region === 'lift' && f?.corner !== 'lift' && !stepUp()) return select(null);
    if (hit.id && (f || hit.point.distanceTo(camera.position) < 6.5)) { if (hit.id === sel && hit.mount === mount) return work(hit); if (!f || parts[hit.id].region !== f.corner) focusPart(hit.id); play('select'); return select(hit.id, hit.mount); }
    const h = hit.front; if (!f && h && h.distance < 6.5 && (picker.machineOf(h.object) === 'lift' || inLift(h.object))) { select(null); if (stepUp()) { play('select'); hud(); } return; }
    if (f || !h || h.distance > 6.5) { if (sel) picker.intent = 'strip'; return select(null); }
    let o = h.object, panel = null; while (o && o !== car.root) { if (o.userData.panel && o.userData.panel !== 'body') panel = o.userData.panel; o = o.parent; }
    if (!o) { const at = picker.stationOf(h.object); if (at) { focusPart(at === 'comp' ? 'comp:crank' : 'press:armb'); return select(null); } return select(null); }
    if (panel) { const g = car.hinged[panel].group; if (panelSel === g) { panelSel = null; return toggle(panel); } select(null); panelSel = g; play('select'); return; }
    select(null); const l = car.root.worldToLocal(h.point.clone()); if (ctx.open('hood') && Math.abs(l.x) < .72 && l.z < -.95 && l.z > -2.05) { if (machine.h - .01 > LIFT.bay) return ui.say('Lower the lift first, at the left post.', 'bad'); focusPart('bay:battery', l.x < 0 ? -1 : 1); return hud(); }
    const near = kit.corners.map((c, i) => [Math.hypot(c.position.y - l.y, c.position.z - l.z) + (Math.sign(c.position.x) === Math.sign(l.x) ? 0 : 9), i]).sort((a, b) => a[0] - b[0])[0]; if (near[0] < .62) { focusPart(near[1] + ':wheel'); hud(); }
  }
  // springs, jaws and hanging arms follow the state of the job
  const jaw = stations.comp, coil = parts['comp:spring'], arms = ['2:rlarm', '3:rlarm'].map(i => parts[i]);
  function follow(dt) {
    const k = 1 - .29 * rig.squeeze, fitted = state.part('comp:spring').on; jaw.jaw.position.y = jaw.jawY[0] + (jaw.jawY[1] - jaw.jawY[0]) * rig.squeeze; coil.squeeze = fitted ? k : 1; coil.mount[1] = .21 * (1 - coil.squeeze); if (rig.op?.p !== coil) { coil.object.scale.y = coil.squeeze; coil.object.position.y = coil.mount[1]; }
    if (kit.followBrakes(state, rig.op, dt)) dirty = Math.max(dirty, 1); for (const p of arms) { const want = state.part(p.id[0] + ':rlo0').on || rig.op?.p.id === p.id[0] + ':rlo0' && rig.op.verb === 'install' || !state.part(p.id).on ? 0 : .3; p.object.rotation.z += (want - p.object.rotation.z) * Math.min(1, dt * 9); }
  }
  scene.updateMatrixWorld(true); for (const p of Object.values(parts)) if (!p.station && !p.child && (p.corner == null || p.car) && !p.fastener && p.type !== 'battery') { const b = new THREE.Box3().setFromObject(p.object), y = car.root.position.y; p.anchor = p.car ? kit.corners[p.corner].position.clone() : b.getCenter(new THREE.Vector3()).setY((b.min.y + b.max.y) / 2 - y); }
  // small parts far away are skipped: they would cost draw calls without being visible
  const at = new THREE.Vector3(), bulky = ['wheel', 'rotor', 'caliper', 'shield', 'booster', 'absmod'], detail = Object.values(parts).filter(p => !bulky.includes(p.type) || p.region === null).map(p => { const l = []; p.object.traverse(m => { if (m.isMesh) { let q = m; while (q.userData.id === undefined) q = q.parent; if (q === p.object) l.push(m); } }); return { p, l, near: true, r: p.fastener ? 1.9 : 2.7 }; });
  const inner = ['padI', 'padO', 'gpin', 'piston', 'bleed', 'bracket', 'brbolt', 'dsbolt', 'cbolt', 'banjo', 'nut', 'hub', 'axle']; // out of sight when leaning over the engine
  const bayFixed = car.root.getObjectByName('bay');
  function thin() {
    // nothing under a closed hood can be seen while the car is down, nor the far wheel's small parts from outside this one
    const f = player.focus, H = car.hinged.hood, shut = !H.t && !H.target && machine.y === 0, outside = f && typeof f.corner === 'number' && Math.abs(f.a) < 1.15 && f.p > -.45 ? f.corner ^ 1 : -1; bayFixed.visible = !shut;
    for (const d of detail) { if (d.p.anchor) car.root.localToWorld(at.copy(d.p.anchor)); else d.p.object.getWorldPosition(at); const big = !d.p.fastener && typeof d.p.region === 'string' && !d.p.station; const near = d.p.region === null && !d.p.fastener && shut || d.p.corner === outside && !d.p.car || f && f.corner === null && inner.includes(d.p.type) || d.p.type === 'piston' && state.part(d.p.child).on ? false : f && f.corner === d.p.region || bulky.includes(d.p.type) || at.distanceTo(camera.position) < d.r + (d.p.type === 'nut' ? 1.6 : 0) + (big || d.p.car ? 1.2 : 0); if (near !== d.near) { d.near = near; for (const m of d.l) m.layers.mask = near ? 1 : 0; } } }
  /** What the animations need to know about the hydraulics. */
  function brakeInfo(p, verb) { const B = S().brake, c = p.corner, q = S().inv.find(i => i.type === 'bfluid'); return { ext: c != null ? state.part(c + ':caliper').ext : 0, air: B.air[c], last: B.air[c] <= .5, age: verb === 'bleed' ? B.old[c] : B.res, from: B.level, cap: B.cap, to: verb === 'draw' ? .04 : Math.min(1, B.level + (q ? q.cond / 100 * 1.6 : 0)) }; }
  // ---- where to put your head while working ----
  const CLOSE = ['press', 'bleed', 'pour', 'draw', 'twist'], sight = new THREE.Raycaster(), GRIPS = { press: [0, 0, -.13], bleed: [.02, -.07, -.2], draw: [0, .16, -.02], pour: [-.12, .13, -.02], twist: [-.1, .1, 0] };
  /** Is the straight line between two points free of anything solid? Hits right at the far end do not count. */
  function sees(from, to, id, slack = .02) { const d = to.clone().sub(from), L = d.length(); sight.set(from, d.divideScalar(L)); sight.near = .03; sight.far = L - slack; for (const h of sight.intersectObjects(picker.solids, true)) { if (h.object.userData.nopick || !picker.shown(h.object)) continue; const q = picker.idOf(h.object); if (q === id || q && !state.present(q)) continue; return false; } return true; }
  /** The nearest viewpoint from which both the work and the hand on the tool are in plain sight. */
  function workView(p, verb) {
    const bay = p.region === null, host = p.object.parent, w = (x, y, z) => new THREE.Vector3(x, y, z), at = p.fastener ? picker.head(p) : p.type === 'resv' ? car.root.localToWorld(w(-.4, .85, -1.265)) : p.object.getWorldPosition(w());
    const hold = (p.fastener ? w(...p.handle).multiplyScalar(.13) : w(...GRIPS[verb])), L = hold.length(), way = hold.transformDirection(host.matrixWorld), grip = at.clone().addScaledVector(way, L), reach = p.fastener ? .56 : bay ? .5 : .5;
    const eye = camera.position.clone(), now = bay ? w(.1, .46, -.4).normalize() : eye.clone().sub(at).normalize(), az = Math.atan2(now.x, now.z), el = Math.asin(now.y); let best = null;
    for (const [da, de] of [[0, 0], [.45, 0], [-.45, 0], [0, -.35], [0, .35], [.45, -.35], [-.45, -.35], [.9, 0], [-.9, 0], [.9, -.35], [-.9, -.35], [1.35, -.2], [-1.35, -.2]]) {
      const e = Math.max(-1.35, Math.min(1.35, el + de)), dir = w(Math.sin(az + da) * Math.cos(e), Math.sin(e), Math.cos(az + da) * Math.cos(e)), from = at.clone().addScaledVector(dir, reach); if (from.y < .16) continue;
      let v = -.35 * (Math.abs(da) + Math.abs(de)) - Math.max(0, dir.dot(way)) * (p.fastener ? .45 : 1.1) - Math.max(0, .46 - from.distanceTo(grip)) * 5; if (best && v + 3 <= best.v) continue; // cannot win any more
      if (sees(from, at, p.id)) v += 2; else if (da || de) continue; if (sees(from, grip, p.id)) v += 1; if ((da || de) && !bay && !sees(eye, from, null, 0)) continue; if (!best || v > best.v) best = { v, from };
    }
    return { from: best ? best.from : eye, at, reach, over: true };
  }
  /** Work on the selected component with whatever is in hand. */
  function work(hit) {
    const id = hit.id, p = parts[id], t = TYPES[p.type], s = state.part(id);
    if (tool === 'inspect' && p.region !== 'lift') { if (!s.on && !s.hung) return ui.say('Nothing is mounted here.'); rig.start(p, 'inspect', tool, () => { s.seen = true; state.save(); select(null); ui.say(state.report(id), s.cond < 40 ? 'bad' : ''); }, hit.point); return refresh(); }
    const pl = state.plan(id, ctx, tool); if (pl.error) { play('no'); return ui.say(pl.error, 'bad'); } if (p.region === 'lift') return operate(p, pl.verb);
    player.job = p.fastener || CLOSE.includes(pl.verb) ? workView(p, pl.verb) : null; rig.reachOver = p.region === null;
    rig.start(p, pl.verb, tool, () => { player.job = null; const text = state.commit(id, pl.verb); if (p.type === 'spring') follow(0); settle(p); if (/^pad|caliper/.test(p.type) && p.corner != null && pl.verb === 'remove') p.object.rotation.set(0, 0, 0); picker.intent = pl.verb === 'remove' ? 'strip' : 'fit'; state.save(); select(null); ui.say(text); }, hit.point, brakeInfo(p, pl.verb)); refresh();
  }

  const auto = { on: S().gfx === 'auto', level: 'high', t: 0, n: 0, wait: 2.5 }; const mobile = matchMedia('(pointer:coarse)').matches;
  function quality(q) { pipe.setQuality(q); for (const l of garage.lights) if (l.castShadow) { l.shadow.mapSize.set(QUALITY[q].shadow, QUALITY[q].shadow); l.shadow.map?.dispose(); l.shadow.map = null; } scene.traverse(o => { if (o.isMesh) o.material.needsUpdate = true; }); resize(); dirty = 3; ui.gfxLabel = (auto.on ? 'Auto: ' : '') + QUALITY[q].label; }
  function resize() { const w = wrap.clientWidth, h = wrap.clientHeight; if (!w || !h) return; pipe.resize(w, h); camera.aspect = w / h; camera.fov = w / h < 1 ? 70 : 54; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(wrap);
  function autotune(dt) { if (!auto.on || document.hidden) return; if ((auto.wait -= dt) > 0) return; auto.t += dt; auto.n++; if (auto.t < 2) return; const fps = auto.n / auto.t; auto.t = auto.n = 0; const down = { high: 'medium', medium: 'low' }[pipe.name]; if (fps < 27 && down) { quality(down); auto.wait = 2; if (ui.view) ui.panel(); } }

  function paintCar() { car.paint.color.set(PAINTS[S().paint % PAINTS.length][1]); const light = [3, 5].includes(S().paint % PAINTS.length); car.paint.metalness = light ? .3 : .5; }
  function poseCar() { car.root.position.y = machine.h * LIFT_HEIGHT; for (const h of Object.values(car.hinged)) h.group.rotation[h.axis] = h.angle * h.t * h.t * (3 - 2 * h.t); }
  async function deliver() {
    if (rig.busy) return; const r = state.deliver(machine.h); if (!r.ok) { play('no'); state.save(); refresh(); if (r.part) { ui.say(r.text, 'bad'); } else ui.say(r.text, 'bad'); return; }
    busy = true; ui.view = null; ui.panel(); play('engine'); ui.say(r.text, 'good'); state.nextCar(); for (const p of Object.values(parts)) if (p.type === 'caliper' || TYPES[p.type].captive) settle(p); state.save(); ui.fade(true); await wait(900);
    player.leave(); select(null); for (const h of Object.values(car.hinged)) h.t = h.target = 0; machine.jump(0); poseCar(); paintCar(); busy = null; sel = null; refresh(); play('cash'); await wait(500); ui.fade(false); ui.say(`${r.text} The next car is in.`, 'good');
  }
  G.onButton = (a, i) => {
    if (a === 'tool') return setTool(i); if (a === 'tools') { ui.set = 1 - ui.set; return hud(); } if (a === 'choose') { if (rig.busy) return; state.pick = +i; const q = S().inv.find(v => v.uid === +i), b = q && parts[sel]?.station && !parts[sel].holder && state.baseFor(q.type); if (b && b !== sel && parts[b].region === parts[sel].region) sel = b; play('select'); return refresh(); } if (a === 'back') return back(); if (a === 'info') S().info = !S().info;
    if (a === 'sound') { S().muted = audio.muted = !S().muted; } if (a === 'gfx') { const o = ['auto', 'high', 'medium', 'low'], n = o[(o.indexOf(S().gfx) + 1) % 4]; S().gfx = n; auto.on = n === 'auto'; auto.wait = 1.5; quality(auto.on ? 'high' : n); }
    if (a === 'full') { try { document.fullscreenElement ? document.exitFullscreen() : (wrap.requestFullscreen || wrap.webkitRequestFullscreen).call(wrap)?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => { }), () => ui.say('Full screen is not available in this browser.')); } catch { ui.say('Full screen is not available in this browser.'); } }
    if (busy || rig.busy) return ui.panel(); if (a === 'buy') { const t = state.buy(i); if (t[0] === 'B') picker.intent = 'strip'; ui.say(t); play(t[0] === 'B' ? 'cash' : 'no'); } if (a === 'sell') { ui.say(state.sell(+i)); play('cash'); } if (a === 'deliver') return deliver();
    if (a === 'reset') { if (!ui.armed) { ui.armed = true; return ui.panel(); } ui.armed = false; const keep = { muted: S().muted, gfx: S().gfx, info: S().info }; state.fresh(); rig.squeeze = 0; for (const p of Object.values(parts)) settle(p); Object.assign(S(), keep); player.leave(); machine.jump(0); sel = null; for (const h of Object.values(car.hinged)) h.target = 0; poseCar(); paintCar(); ui.say('New career started.'); }
    state.save(); refresh();
  };
  addEventListener('keydown', e => { if (e.repeat) return; const k = { Digit1: 'hand', Digit2: 'impact', Digit3: 'ratchet', Digit4: 'torque', Digit5: 'inspect', Digit6: 'flare', Digit7: 'piston', Digit8: 'bleed', Digit9: 'fluid', Digit0: 'siphon' }[e.code]; if (k) { ui.set = TOOLSETS[0].includes(k) ? 0 : 1; setTool(k); } if (e.code === 'Escape') back(); });

  let ticks = 0; function tick(dt) {
    let moving = machine.moving; machine.update(dt); if (moving && sel && parts[sel].region === 'lift' && ticks % 8 === 0) hud();
    for (const h of Object.values(car.hinged)) if (h.t !== h.target) { h.t = h.target > h.t ? Math.min(1, h.t + dt / .7) : Math.max(0, h.t - dt / .7); moving = true; if (h.t === h.target) refresh(); }
    if (moving) { poseCar(); dirty = Math.max(dirty, 1); contactDirty = 1; } if (rig.busy && !rig.op?.p.fastener) dirty = Math.max(dirty, 1);
    player.lean = rig.lean; player.update(dt);
    const under = Math.max(0, Math.min(1, (1.05 - Math.abs(camera.position.x)) * 4)) * (machine.h > .4 && Math.abs(camera.position.z) < 2.4 && camera.position.y < 1.6 ? 1 : 0); const bay = player.focus && player.focus.corner === null ? 2.6 : 0; headlamp.intensity += (Math.max(under * 4.5, bay) - headlamp.intensity) * Math.min(1, dt * 5); rig.bob = player.bob; rig.step(dt); follow(dt); if (++ticks % 12 === 0) thin();
    if (rig.shake) { const a = rig.shake, t = clockT * 60; camera.rotateX(Math.sin(t * 1.9) * .0016 * a); camera.rotateZ(Math.sin(t * 1.3 + 1) * .0018 * a); camera.rotateY(Math.sin(t * 1.1 + 2) * .0011 * a); }
  }
  function draw() {
    frames++; if (dirty > 0 && (rig.busy ? frames % 5 === 0 : frames % 2 === 0 || !machine.moving)) { renderer.shadowMap.needsUpdate = true; dirty--; } if (contactDirty && (frames % 3 === 0 || !machine.moving)) { contact.update([rig.group, garage.floor, garage.marks]); contactDirty = 0; } pipe.render(scene, camera);
    const o = panelSel || (sel && parts[sel].object); if (o && o.visible && !rig.active) pipe.outline(scene, camera, o, mount ? 0x6cc4ff : 0xffb02e);
  }
  Object.assign(G, { tick, draw, thin, quality, contact, setPaint: i => { S().paint = i; paintCar(); }, hinge: (n, t) => { car.hinged[n].t = car.hinged[n].target = t; poseCar(); refresh(); }, jumpLift: v => { machine.jump(v); S().lift = machine.h; poseCar(); refresh(); } });

  audio.muted = S().muted; paintCar(); poseCar(); quality(auto.on ? 'high' : S().gfx); refresh(); void mobile; state.save();
  player.update(0); rig.step(0); follow(1); thin(); draw(); ui.progress(1, 'Ready'); await frame(); draw(); ui.ready(); ui.say('A customer is waiting. Open Order, then walk to the control box on the left lift post to raise the car.');
  let last = performance.now(); if (!self.__manual) renderer.setAnimationLoop(now => { const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, .1) * G.speed; clockT += dt; tick(dt); draw(); autotune(raw); });
  self.__game = G;
}
const wait = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => requestAnimationFrame(() => r()));
function onButton(a, i, b) { game?.onButton(a, i, b); }
