// First-person body: gloved hands, the tool they hold, and every physical operation.
// An operation is a timeline: reach -> engage -> work -> back off -> return. The tool tip is solved in world
// space from the fastener itself, so the socket always lands on the real bolt.
import * as THREE from 'three';
import { Hand } from './hand.js';
import { ANIMS, capPose } from './parts.js';
import { hangPose, HANG, PISTON, fluidColor } from './brakes.js';
import { TYPES } from './data.js';
import { play } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = v => Math.min(1, Math.max(0, v)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }, UP = V(0, 1, 0);
const basis = (x, y) => { const X = x.clone().normalize(), Z = X.clone().cross(y).normalize(), Y = Z.clone().cross(X); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };
const handBasis = (fingers, back) => { const Z = fingers.clone().normalize().negate(), X = back.clone().cross(Z).normalize(), Y = Z.clone().cross(X); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); };
const PALM = V(0, -.046, -.08); // centre of a gripped handle, seen from the wrist
// grip: handle centre in the tool frame. idle: where that grip rests in front of the camera, and how the tool is turned.
const HOLD = {
  impact: { grip: V(-.226, -.1, 0), pose: 'trigger', at: V(.205, -.2, -.36), x: V(-.2, .1, -1), y: V(.05, 1, .1) },
  ratchet: { grip: V(-.05, -.18, 0), pose: 'grip', at: V(.2, -.185, -.38), x: V(-.4, -.75, -.5), y: V(-.18, .55, -.82) },
  torque: { grip: V(-.05, -.335, 0), pose: 'grip', at: V(.22, -.2, -.36), x: V(-.4, -.75, -.5), y: V(-.22, .5, -.84) },
  flare: { grip: V(-.0075, -.1, 0), pose: 'grip', at: V(.19, -.2, -.36), x: V(-.4, -.75, -.5), y: V(-.18, .55, -.82) },
  piston: { grip: V(-.13, 0, 0), pose: 'grip', at: V(.2, -.2, -.36), x: V(-.55, .25, -.8), y: V(.1, 1, .25) },
  bleed: { grip: V(-.242, -.07, 0), pose: 'grip', at: V(.24, -.21, -.34), x: V(-.45, .1, -.9), y: V(.05, 1, .1) },
  fluid: { grip: V(-.17, 0, 0), pose: 'clasp', at: V(.2, -.2, -.38), x: V(-.12, 1, -.12), y: V(.2, .2, 1) },
  siphon: { grip: V(-.13, 0, 0), pose: 'grip', at: V(.2, -.19, -.37), x: V(-.45, .75, -.5), y: V(.1, .5, .8) },
};
const REST = { hand: { r: [V(.215, -.175, -.31), V(-.3, .32, -1), V(.45, 1, .3), 'relaxed'], l: [V(-.215, -.175, -.31), V(.3, .32, -1), V(-.45, 1, .3), 'relaxed'] }, inspect: { r: [V(.17, -.2, -.33), V(-.18, .3, -1), V(.5, 1, .2), 'point'], l: [V(-.24, -.5, -.3), V(.2, .2, -1), V(-.3, 1, .2), 'relaxed'] }, away: [V(-.24, -.55, -.3), V(.2, .2, -1), V(-.3, 1, .2), 'relaxed'] };
// where two palms take hold of a part, from its own origin: [sideways, up, depth along the reach]
const GRAB = { wheel: { two: .318, y: -.01, z: 0, d: -.02, low: V(0, -1, -.8) }, rotor: { two: .137, y: 0, z: 0, d: -.03 }, hub: { two: .066, y: 0, z: 0, d: -.05 }, strut: { two: .06, y: .2, z: -.012, d: .05, low: V(0, -.8, -.6) }, caliper: { one: [0, 0, .168] }, battery: { two: .132, y: .12, z: 0, d: 0, low: V(0, -.75, -.6) } };

export class Rig {
  constructor({ scene, camera, tools, hands, corners, car }) {
    this.cam = camera; this.corners = corners; this.car = car; this.tools = tools; this.group = new THREE.Group(); scene.add(this.group); this.r = new Hand(hands.right, true); this.l = new Hand(hands.left, false); this.group.add(this.r.root, this.l.root);
    for (const k in tools) { this.group.add(tools[k]); tools[k].visible = false; } this.tool = 'hand'; this.swap = 1; this.next = null; this.op = null; this.squeeze = 0; this.shake = 0; this.lean = 0; this.t = 0; this.bob = 0; this.pose = { r: 'relaxed', l: 'relaxed' };
  }
  setTool(t) { if (t === this.tool && !this.next) return; this.next = t; }
  get busy() { return !!this.op; }
  world(v) { return this.cam.localToWorld(v.clone()); }
  dir(v) { return v.clone().applyQuaternion(this.camQ); }
  host(p) { return p.object.parent; }

  /** verb: remove | install | tighten | inspect. done(text) runs when hands are back. */
  start(p, verb, tool, done, point, info = {}) {
    const brake = { hang: 'hangOp', unhang: 'hangOp', press: 'pistonOp', bleed: 'bleedOp', pour: 'pourOp', draw: 'drawOp', twist: 'capOp', raise: 'liftOp', lower: 'liftOp', unlock: 'lockOp', relock: 'lockOp' }[verb]; if (brake) { this.op = this[brake](p, verb, info); Object.assign(this.op, { p, verb, clock: 0, done, fired: 0 }); this.op.cues.sort((a, b) => a[0] - b[0]); return this.step(0); }
    const t = TYPES[p.type]; if (verb === 'inspect') this.op = this.inspectOp(p, point); else if (verb === 'operate') this.op = this.crankOp(p); else if (t.press) this.op = this.pressOp(p, t, verb); else this.op = t.fastener ? this.toolOp(p, t, verb, tool) : this.handOp(p, verb); Object.assign(this.op, { p, verb, clock: 0, done, fired: 0 }); this.op.cues.sort((a, b) => a[0] - b[0]); this.step(0);
  }

  toolOp(p, t, verb, tool) {
    const R = .52, E = .16, W = { impact: verb === 'remove' ? .85 : .95, ratchet: 1.35, torque: 1.35, flare: verb === 'tighten' ? .75 : 1.5 }[tool], B = .16, H = .5, T1 = R + E, T2 = T1 + W, T3 = T2 + B, end = T3 + H, o = p.object, host = this.host(p), m = p.mirror ? -1 : 1, axL = V(...p.axis), mount = V(...p.mount), sock = this.tools[tool].userData.socket, CLEAR = .05, flare = tool === 'flare', keep = !!t.captive, lo = verb === 'remove' ? -1 : 1;
    const strokes = flare ? verb === 'tighten' ? 1 : 4 : tool === 'ratchet' ? 4 : tool === 'torque' ? 2 : 0, cues = [[T1 - .03, 'seat']]; if (tool === 'impact') cues.push([T1, verb === 'remove' ? 'impact' : 'impactIn', W]); if (tool === 'ratchet') for (let i = 0; i < strokes; i++) { cues.push([T1 + W * (i / strokes), 'pull']); for (let c = 0; c < 4; c++) cues.push([T1 + W * ((i + .6 + c * .09) / strokes), 'click']); } if (flare) for (let i = 0; i < strokes; i++) cues.push([T1 + W * (i / strokes), 'pull'], [T1 + W * ((i + .7) / strokes), 'tick']); if (tool === 'torque') cues.push([T1, 'pull'], [T1 + W * .56, 'pull'], [T1 + W * .95, 'torque']); if (verb === 'remove') cues.push(keep ? [T1 + W * .8, 'drip'] : [T3 + H * .8, 'tray']); if (verb === 'remove' && t.wet && !keep) cues.push([T2, 'drip']);
    let fly = null; const tipW = V(), spin = new THREE.Quaternion();
    return { dur: end, reach: T1, cues, step: (c) => {
      host.updateWorldMatrix(true, false); const a = axL.clone().transformDirection(host.matrixWorld), h = V(...p.handle).transformDirection(host.matrixWorld), k = clamp((c - T1) / W), seat = ease((c - R) / E), back = ease((c - T2) / B);
      let out = 0, gap = 0, turn = 0, swing = 0; const cyc = k * strokes, ph = cyc % 1, on = k > 0 && k < 1;
      if (tool === 'ratchet' || flare) { swing = lo * (ph < .58 ? -.42 + .84 * ease(ph / .58) : .42 - .84 * ease((ph - .58) / .42)); if (!on) swing = k <= 0 ? -.42 * lo * seat : -.42 * lo * (1 - back); turn = lo * .84 * (Math.floor(Math.min(cyc, strokes)) + (k < 1 ? ease(ph / .58) : 0)); }
      if (tool === 'torque') { const s1 = ease(k / .42), r1 = ease((k - .42) / .14), s2 = ease((k - .56) / .39); swing = -.4 + .8 * s1 - .8 * r1 + .72 * s2; if (k <= 0) swing = -.4 * seat; if (k >= 1) swing = .32 * (1 - back); turn = .25 * s1 + .12 * s2; }
      if (tool === 'impact') turn = lo * k * k * 38;
      const prog = tool === 'impact' ? k : strokes ? clamp((Math.floor(Math.min(cyc, strokes)) + (k < 1 ? ease(ph / .58) : 0)) / strokes) : 0;
      if (keep) { out = verb === 'remove' ? t.travel * prog : verb === 'install' ? t.travel * (1 - prog) : 0; gap = CLEAR * (1 - seat + back); } else if (verb === 'remove') { out = t.travel * prog + CLEAR * back; gap = CLEAR * (1 - seat); } else if (verb === 'install') { out = t.travel * (1 - prog) + CLEAR * (1 - seat); gap = CLEAR * back; } else gap = CLEAR * (1 - seat + back);
      const mw = host.localToWorld(mount.clone()); tipW.copy(mw).addScaledVector(a, -(out + (flare ? .0005 : gap + .003))); if (flare) tipW.addScaledVector(h, gap); const buzz = tool === 'impact' && on ? 1 : 0; if (buzz) tipW.addScaledVector(a, -Math.abs(Math.sin(c * 95)) * .0012);
      const q = basis(a, h.clone().negate()); q.premultiply(spin.setFromAxisAngle(a, swing + (buzz ? Math.sin(c * 118) * .02 : 0))); const w = c < R ? ease(c / R) : c > T3 ? 1 - ease((c - T3) / H) : 1;
      if (sock) { sock.scale.set(1, t.socket, t.socket); sock.rotation.x = tool === 'impact' ? turn : 0; }
      // the fastener itself: on its thread, in the socket, or on its way to the tray
      o.visible = true; o.quaternion.setFromAxisAngle(axL, turn * m).multiply(o.userData.rest); const tip = this.place(tool, tipW, q, w);
      if (!keep && verb === 'remove' && c > T3) { fly ??= V(); const f = (c - T3) / H; if (f < .3) fly.copy(tip); const g = ease((f - .3) / .6), low = this.world(V(.05, -.36, -.4)); const at = fly.clone().lerp(low, g); at.y += Math.sin(g * Math.PI) * .03; o.position.copy(host.worldToLocal(at)); if (g >= 1) o.visible = false; }
      else if (!keep && verb === 'install' && c < R) o.position.copy(host.worldToLocal(tip.clone())); else o.position.copy(mount).addScaledVector(axL, -out);
      this.shake = buzz ? 1 : on && tool === 'torque' ? .35 * Math.sin(k * Math.PI) : on ? .22 : 0; this.lean = w; this.active = c >= T1;
    } };
  }

  handOp(p, verb) {
    const hook = verb === 'take' || verb === 'hook'; if (hook) verb = verb === 'take' ? 'remove' : 'install';
    const g = GRAB[p.type] || { pts: p.pts || TYPES[p.type].pts, low: V(.02, -.85, -.6) }, o = p.object, host = this.host(p), anim = ANIMS[hook ? 'hook' : p.anim], out = verb === 'remove', R = .5, G = .2, D = { wheel: 1, strut: 1, battery: .95 }[p.type] || .8, C = .6, H = .4, low = g.low || V(.04, -.5, -.5), P = V(), Q = new THREE.Quaternion();
    const cues = out ? [[R + G * .6, 'grab'], [R + G + .06, p.type === 'wheel' || p.type === 'rotor' ? 'scrape' : 'slide'], [R + G + D + C * .8, 'stow']] : [[.12, 'stow'], [C + D * .6, 'slide'], [C + D - .03, p.type === 'wheel' ? 'thud' : 'grab']], end = out ? R + G + D + C + H : C + D + G + H;
    return { hook: hook && !out, dur: end, reach: out ? R + G : 0, cues, step: c => {
      host.updateWorldMatrix(true, false); let k, carry, w; if (out) { k = clamp((c - R - G) / D); carry = ease((c - R - G - D) / C); w = c < R ? ease(c / R) : 1 - ease((c - (end - H)) / H); } else { carry = 1 - ease(c / C); k = 1 - clamp((c - C) / D); w = c < C ? 1 : 1 - ease((c - C - D - G) / H); }
      anim(o, k, p.mount, p); P.copy(o.position); Q.copy(o.quaternion); const pw = host.localToWorld(P.clone()); if (carry > 0) { const lo = this.world(low), mid = pw.clone().lerp(lo, carry); mid.y += Math.sin(carry * Math.PI) * .05; pw.copy(mid); o.position.copy(host.worldToLocal(pw.clone())); } o.visible = !(out && carry >= 1) ; o.scale.setScalar(1 - .25 * carry); o.scale.y *= p.squeeze || 1;
      const fwd = g.pts ? pw.clone().add(V(...g.pts[0]).transformDirection(host.matrixWorld).multiplyScalar(V(...g.pts[0]).length())).sub(this.cam.position).normalize() : p.region === null ? V(0, -.62, .78) : V(1, 0, 0).transformDirection(host.matrixWorld), right = g.pts ? this.dir(V(1, 0, 0)) : fwd.clone().cross(UP).normalize(), up = right.clone().cross(fwd).normalize(), hold = out ? ease((c - R) / G) : c < C + D ? 1 : 1 - ease((c - C - D) / G);
      const grab = (hand, side, at) => { const back = right.clone().multiplyScalar(side), wrist = at.clone().addScaledVector(back, .03 + (1 - hold) * .05).addScaledVector(fwd, -.085); this.hand(hand, wrist, handBasis(fwd, back.clone().addScaledVector(up, .25)), w, hold > .4 ? 'clasp' : 'relaxed', side); };
      if (g.two) for (const s of [1, -1]) grab(s > 0 ? 'r' : 'l', s, pw.clone().addScaledVector(right, s * g.two).addScaledVector(up, g.y).addScaledVector(fwd, g.d).addScaledVector(V(0, 0, 1), g.z));
      else if (g.pts) { // hands on named points of the part, each taken by the nearer hand
        const at = g.pts.map(q => host.localToWorld(o.position.clone().add(V(...q)))), side = at.map(q => q.clone().sub(this.cam.position).dot(right)); if (carry > 0) at.forEach((q, i) => q.sub(at[i].clone().sub(pw).multiplyScalar(.25 * carry)));
        if (at.length === 1) { grab('r', 1, at[0]); this.rest('l'); } else { const f = side[0] > side[1] ? 0 : 1; grab('r', 1, at[f]); grab('l', -1, at[1 - f]); } }
      else { const off = V(...g.one).applyMatrix4(new THREE.Matrix4().extractRotation(host.matrixWorld)); off.x = Math.sign(fwd.x) * g.one[0]; off.z = g.one[2]; off.y = g.one[1]; const s = Math.sign(off.dot(right)) || 1; grab(s > 0 ? 'r' : 'l', s, pw.clone().add(off)); this.rest(s > 0 ? 'l' : 'r'); }
      this.shake = k > 0 && k < 1 ? .3 * Math.sin(k * Math.PI) : 0; this.lean = w * (1 - carry); this.active = out ? c > R : true;
    }, finish: () => { o.scale.set(1, p.squeeze || 1, 1); } };
  }

  /** The caliper goes from its bracket onto a hook, or back, with the hose still on it. */
  hangOp(p, verb) {
    const R = .5, G = .2, W = 1.15, H = .4, o = p.object, host = this.host(p), to = verb === 'hang';
    return { hook: true, dur: R + G + W + H, reach: R + G, cues: [[R + G * .6, 'grab'], [R + G + .08, 'slide'], [R + G + W - .05, to ? 'seat' : 'grab']], step: c => {
      host.updateWorldMatrix(true, false); const k = clamp((c - R - G) / W); hangPose(o, to ? k : 1 - k); const w = c < R ? ease(c / R) : 1 - ease((c - R - G - W) / H), f = V(1, 0, 0).transformDirection(host.matrixWorld), rt = f.clone().cross(UP).normalize(), side = 1;
      const grab = (h, s, at) => { const back = rt.clone().multiplyScalar(s); this.hand(h, host.localToWorld(at.applyEuler(o.rotation).add(o.position)).addScaledVector(back, .035).addScaledVector(f, -.085), handBasis(f, back.clone().addScaledVector(UP, .3)), w, c > R * .9 && c < R + G + W ? 'clasp' : 'relaxed', s); }; const near = rt.dot(V(0, 0, 1)) > 0 ? 'r' : 'l'; grab(near, near === 'r' ? side : -side, V(-.02, 0, .165)); this.rest(near === 'r' ? 'l' : 'r'); this.shake = k > 0 && k < 1 ? .2 : 0; this.lean = w; this.active = c > R; } };
  }
  /** A tool that is brought to a point, held there while something happens, and taken back. */
  holdOp(tool, R, W, H, cues, aim, during) { return { dur: R + W + H, reach: R, cues, step: c => { const w = c < R ? ease(c / R) : 1 - ease((c - R - W) / H), k = clamp((c - R) / W), [pos, q] = aim(k, c < R ? 1 - ease((c - R * .6) / (R * .4)) : ease((c - R - W) / .18)); during(k, c); this.place(tool, pos, q, w); this.lean = w; this.active = c > R; } }; }
  pistonOp(p, verb, info) {
    const o = p.object, host = o.parent, g = this.tools.piston, from = info.ext || 0, turns = 4, W = 2.4, cues = [[.6, 'seat']]; for (let i = 0; i < turns * 2; i++) cues.push([.65 + W * i / turns / 2, i % 2 ? 'click' : 'creak']);
    return Object.assign(this.holdOp('piston', .65, W, .5, cues, (k, off) => { host.updateWorldMatrix(true, false); const a = V(1, 0, 0).transformDirection(host.matrixWorld), h = V(0, 0, -1).transformDirection(host.matrixWorld); return [host.localToWorld(V(...p.mount)).addScaledVector(h, off * .13), basis(a, h.clone().negate())]; }, k => { const e = from * (1 - k); o.position.x = p.mount[0] - e * PISTON; g.userData.screw.position.x = -e * PISTON; g.userData.screw.rotation.x = k * turns * Math.PI * 2; this.shake = k > 0 && k < 1 ? .3 : 0; }), {});
  }
  bleedOp(p, verb, info) {
    const o = p.object, host = o.parent, u = this.tools.bleed.userData, R = .65, W = 3, n = 5, cues = [[R, 'seat'], [R + W * .96, 'click']]; for (let i = 0; i < n; i++) cues.push([R + W * (.1 + i * .16), 'pump'], [R + W * (.16 + i * .16), 'gurgle']); fluidColor(info.age || 0, u.jar.material.color);
    return this.holdOp('bleed', R, W, .5, cues, (k, off) => { host.updateWorldMatrix(true, false); const a = V(-1, 0, 0).transformDirection(host.matrixWorld), h = V(0, -1, -.35).transformDirection(host.matrixWorld); return [host.localToWorld(V(p.mount[0] + .0165, p.mount[1], p.mount[2])).addScaledVector(a, -.05 * off), basis(a, h.negate())]; }, (k, c) => {
      const pump = clamp((k - .08) / .82), s = pump * n % 1, sq = pump > 0 && pump < 1 ? Math.sin(Math.min(1, s * 1.6) * Math.PI) : 0; u.lever.rotation.z = -.28 * sq - .05; o.rotation.x = -1.2 * (ease(k / .08) - ease((k - .92) / .08)); u.jar.scale.y = .004 + .034 * pump; u.line.visible = k > .06; u.bubbles.children.forEach((b, i) => { const t = (pump * 3.2 + i / 9) % 1, live = (info.air || 0) > .15 && k > .08 && k < 1 && (info.last ? pump < .45 + i * .03 : true); b.visible = live && i % 3 !== 2 || live && info.air > .6; b.position.copy(u.path.getPoint(t)); b.scale.setScalar(.7 + (i * 37 % 10) / 16); }); this.shake = sq * .25; if (c < R) u.jar.scale.y = .004; });
  }
  pourOp(p, verb, info) {
    const host = this.car, u = this.tools.fluid.userData, s = u.stream, R = .7, W = 2.2, op = this.holdOp('fluid', R, W, .5, [[R + .15, 'pour', W - .4]], k => { host.updateWorldMatrix(true, false); const tilt = ease(k / .12) - ease((k - .88) / .12), a = V(.45 + .4 * tilt, .8 - 1.35 * tilt, .15).normalize().transformDirection(host.matrixWorld), q = basis(a, V(.1, .8, -.5).transformDirection(host.matrixWorld)); return [host.localToWorld(V(-.404, .872, -1.282)), q]; }, k => {
      op.level = info.from + (info.to - info.from) * clamp((k - .12) / .76); op.age = info.age; s.visible = k > .11 && k < .9; if (s.visible) { fluidColor(4, s.material.color); s.quaternion.copy(this.tools.fluid.quaternion).invert(); s.scale.set(1, .942 - .838 - op.level * .05 + .002, 1); } this.shake = 0; }); op.finish = () => { s.visible = false; }; op.level = info.from; op.age = info.age; return op;
  }
  drawOp(p, verb, info) {
    const host = this.car, u = this.tools.siphon.userData, R = .7, W = 1.9, op = this.holdOp('siphon', R, W, .5, [[R + .1, 'gurgle'], [R + .7, 'gurgle'], [R + 1.3, 'gurgle']], (k, off) => { host.updateWorldMatrix(true, false); const a = V(.03, -1, .12).normalize().transformDirection(host.matrixWorld); return [host.localToWorld(V(-.4, .776, -1.265)).addScaledVector(a, -.09 * off), basis(a, V(0, .1, -1).transformDirection(host.matrixWorld))]; }, k => { const e = ease(k); op.level = info.from + (info.to - info.from) * e; op.age = info.age; const f = e * (.03 + .07 * info.from); u.plunger.position.x = -.093 - f; u.body.scale.x = Math.max(.001, f); fluidColor(info.age, u.body.material.color); }); op.level = info.from; op.age = info.age; op.finish = () => { u.plunger.position.x = -.093; u.body.scale.x = .001; }; return op;
  }
  capOp(p, verb, info) {
    const o = p.object, host = o.parent, R = .45, W = 1.05, H = .35, open = info.cap; return { dur: R + W + H, reach: R, cues: [[R, 'grab'], [R + .2, 'click'], [R + .45, 'click'], [R + W, 'tick']], step: c => { host.updateWorldMatrix(true, false); const k = clamp((c - R) / W); capPose(o, open ? k : 1 - k); const w = c < R ? ease(c / R) : 1 - ease((c - R - W) / H), at = o.localToWorld(V(0, .012, 0)), f = V(.74, -.62, .26).transformDirection(host.matrixWorld), b = V(.6, .76, Math.sin(k * 9) * .4).transformDirection(host.matrixWorld); this.hand('r', at.addScaledVector(f, -.15).addScaledVector(b, .02), handBasis(f, b), w, c > R * .8 && c < R + W ? 'pinch' : 'relaxed', 1); this.rest('l'); this.shake = 0; this.lean = w * .6; this.active = c > R; } };
  }

  /** A hand on a machine control: it stays there, and the machine runs, until letGo(). */
  liftOp(p, verb, info) {
    const m = info.machine, R = .45, P = .16, H = .45, up = verb === 'raise', o = p.object, host = o.parent; let on = false; const op = {
      hold: true, holdAt: R + P, release: () => m.release(), dur: R + P * 2 + H, reach: R, cues: [[R, 'grab']], step: c => {
        host.updateWorldMatrix(true, false); const w = c < R ? ease(c / R) : 1 - ease((c - R - P * 2) / H), k = ease((c - R) / P) * (1 - ease((c - R - P) / P)), d = (x, y, z) => V(x, y, z).transformDirection(host.matrixWorld); if (c >= R + P && !on) { on = true; if (up) m.raise(); else m.lower(); }
        if (up) { m.press = k; const f = d(-.16, .16, -1); this.hand('r', m.button.getWorldPosition(V()).addScaledVector(d(0, 0, 1), .021).addScaledVector(f, -.182).addScaledVector(d(1, 0, 0), .0225).addScaledVector(d(0, 1, 0), .0155).addScaledVector(d(0, 0, 1), -.013), handBasis(f, d(.35, 1, .1)), w, 'point', 1); }
        else { m.push = k; const at = m.lever.localToWorld(V(.137, .016, 0)), f = d(-.3, -.12, -1); this.hand('r', at.addScaledVector(f, -.09).addScaledVector(d(0, 1, 0), .016), handBasis(f, d(.15, 1, -.1)), w, c > R * .8 && c < R + P * 1.5 ? 'grip' : 'relaxed', 1); }
        this.rest('l'); this.shake = op.hold && on ? up ? .32 : .14 : 0; this.lean = 0; this.active = c > R;
      } }; return op;
  }
  letGo() { const o = this.op; if (!o?.hold || o.clock < o.holdAt) return false; o.hold = false; o.release(); return true; }
  /** Left hand on the lock release. To free the pawls the right hand gives the motor a short push. */
  lockOp(p, verb, info) {
    const m = info.machine, free = verb === 'unlock', R = .5, W = free ? 1.05 : .4, H = .4; let a = false, b = false; return { dur: R + W + H, reach: R, cues: [[R, 'grab']], step: c => {
      const host = p.object.parent; host.updateWorldMatrix(true, false); const w = c < R ? ease(c / R) : 1 - ease((c - R - W) / H), d = (x, y, z) => V(x, y, z).transformDirection(host.matrixWorld), k = clamp((c - R) / W); m.held = c < R + W; if (free) { m.pull = ease((k - .45) / .4); m.press = k > 0 && k < .55 ? ease(k / .1) * (1 - ease((k - .45) / .1)) : 0; } else m.pull = 1 - ease(k / .8);
      if (c >= R + .06 && !a) { a = true; if (free) m.unlock(); } if (!free && k > .6 && !b) { b = true; m.engage(); }
      const f = d(.25, .05, -1); this.hand('l', m.handle.localToWorld(V(0, .15, .006)).addScaledVector(f, -.088).addScaledVector(d(0, 1, 0), .02), handBasis(f, d(-.1, 1, .15)), w, c > R * .85 && c < R + W ? 'grip' : 'relaxed', -1);
      if (free) { const g = d(-.16, .16, -1); this.hand('r', m.button.getWorldPosition(V()).addScaledVector(d(0, 0, 1), .021).addScaledVector(g, -.182).addScaledVector(d(1, 0, 0), .0225).addScaledVector(d(0, 1, 0), .0155).addScaledVector(d(0, 0, 1), -.013), handBasis(g, d(.35, 1, .1)), w, 'point', 1); } else this.rest('r'); this.shake = m.moving ? .25 : 0; this.lean = 0; this.active = c > R;
    }, finish: () => { m.held = false; m.press = 0; } };
  }

  /** Three turns of the compressor crank; the jaws follow in main.js through this.squeeze. */
  crankOp(p) {
    const R = .45, W = 2.1, H = .4, from = this.squeeze, to = from > .5 ? 0 : 1, o = p.object, cues = [[R, 'grab']]; for (let i = 0; i < 12; i++) cues.push([R + W * (i + .5) / 12, i % 4 ? 'click' : 'creak']);
    return { dur: R + W + H, reach: R, cues, step: c => { const k = clamp((c - R) / W), w = c < R ? ease(c / R) : 1 - ease((c - R - W) / H), a = (to ? -1 : 1) * k * Math.PI * 6; o.rotation.z = a; this.squeeze = from + (to - from) * k; const at = o.localToWorld(V(.078, 0, .062)), f = this.dir(V(0, -.1, -1)); this.hand('r', at.addScaledVector(f, -.085).add(this.dir(V(0, .04, 0))), handBasis(f, this.dir(V(.2, 1, 0))), w, 'grip', 1); this.rest('l'); this.shake = k > 0 && k < 1 ? .3 : 0; this.lean = w; this.active = c > R; }, finish: () => { this.squeeze = to; } };
  }
  /** Where a pressed assembly has to sit so that this piece is under the ram. */
  static seat(t) { const q = new THREE.Quaternion().setFromUnitVectors(V(...t.axis), UP); return [V(...t.at).applyQuaternion(q).negate(), q]; }
  /** Two strokes of the arbor press push a bushing, joint or bearing out, or in. */
  pressOp(p, t, verb) {
    const st = this.stations.press, base = p.object.parent, b = this.parts[p.holder], [pos1, q1] = Rig.seat(t), pos0 = base.position.clone(), q0 = base.quaternion.clone(), o = p.object, out = verb === 'remove', R = .55, W = 1.5, C = .6, H = .35, w0 = out ? R : C + R * .5, dur = w0 + W + (out ? C : 0) + H, low = V(-.12, -.55, -.45);
    const cues = [[w0, 'grab'], [w0 + W * .3, 'creak'], [w0 + W * .74, 'press'], [out ? w0 + W + C * .8 : .1, 'stow']];
    return { dur, reach: w0, cues, step: c => {
      const s = ease(c / (out ? R : C)), k = clamp((c - w0) / W); base.position.copy(pos0).lerp(pos1, s); base.quaternion.copy(q0).slerp(q1, s); b.mount = pos1.toArray(); b.rot = q1; base.updateMatrixWorld(true);
      const st1 = Math.sin(clamp(k / .42) * Math.PI), st2 = Math.sin(clamp((k - .5) / .5) * Math.PI), down = Math.max(st1 * .55, st2), push = ease((k - .5) / .25); st.lever.rotation.x = .35 + down * 1.15; const top = out ? .035 - .06 * push : .095 - .06 * push; st.ram.position.y = .24 + (top - .24) * Math.max(ease(k / .25) * (k < .75 ? 1 : 0), k >= .75 ? 1 - ease((k - .75) / .25) : 0);
      const home = base.getWorldPosition(V()), y = out ? -.075 * push : .075 * (1 - push), at = home.clone(); at.y += y; const carry = out ? ease((c - w0 - W) / C) : 1 - ease(c / C), centre = o.parent.localToWorld(V(...t.at)).sub(home); if (carry > 0) at.lerp(this.world(low).sub(centre), carry); o.position.copy(base.worldToLocal(at.clone())); o.visible = !(out && carry >= 1);
      const g = st.lever.localToWorld(V(.02, .33, 0)), f = this.dir(V(-.15, 0, -1)), w = c < w0 ? ease((c - w0 + R) / R) : 1 - ease((c - w0 - W) / H); this.hand('r', g.addScaledVector(f, -.085).add(this.dir(V(0, .045, 0))), handBasis(f, this.dir(V(.3, 1, 0))), w, 'grip', 1);
      const lw = carry > 0 ? 1 : 0; if (lw && carry < 1) { const f2 = this.dir(V(.35, .1, -1)), pt = at.clone().add(centre); this.hand('l', pt.addScaledVector(f2, -.09).add(this.dir(V(-.03, 0, 0))), handBasis(f2, this.dir(V(-1, .3, 0))), Math.min(1, Math.sin(carry * Math.PI) * 2.5), 'clasp', -1); } else this.rest('l');
      this.shake = push > 0 && push < 1 ? .5 : 0; this.lean = w; this.active = c > R;
    }, finish: () => { st.lever.rotation.x = .35; st.ram.position.y = .24; } };
  }

  inspectOp(p, point) { const R = .4, W = .5, H = .35; return { dur: R + W + H, reach: R + W, cues: [[R, 'tick']], step: c => { const w = c < R ? ease(c / R) : 1 - ease((c - R - W) / H), at = point.clone(), f = at.clone().sub(this.cam.position).normalize(), b = this.dir(V(.35, 1, 0)); at.addScaledVector(f, -.21).add(this.dir(V(.018, -.012, 0))); at.addScaledVector(f, Math.sin(clamp((c - R) / W) * Math.PI * 2) * .006); this.hand('r', at, handBasis(f, b), w, 'point', 1); this.rest('l'); this.shake = 0; this.lean = w * .6; this.active = false; } }; }

  // ---- placement helpers: w blends from the resting pose (0) to the working pose (1) ----
  idleTool(k) { const h = HOLD[k], q = basis(this.dir(h.x), this.dir(h.y)), at = this.world(h.at.clone().add(this.sway())); return [at.sub(h.grip.clone().applyQuaternion(q)), q]; }
  sway() { return V(Math.sin(this.bob * .5) * .006 + Math.sin(this.t * .9) * .0012, -Math.abs(Math.sin(this.bob * .5)) * .006 + Math.sin(this.t * 1.7) * .0018 - (1 - this.swap) * .32, 0); }
  place(k, pos, quat, w) { const [ip, iq] = this.idleTool(k), g = this.tools[k], h = HOLD[k]; g.position.copy(ip).lerp(pos, w); g.quaternion.copy(iq).slerp(quat, w); g.visible = true; const hq = g.quaternion.clone().multiply(TOOL_HAND), wrist = g.position.clone().add(h.grip.clone().applyQuaternion(g.quaternion)).sub(PALM.clone().applyQuaternion(hq)); this.seat(this.r, wrist, hq, h.pose, 1); this.rest('l', true); return g.position.clone().addScaledVector(V(1, 0, 0).applyQuaternion(g.quaternion), .003); }
  restPose(s, away) { const r = away ? REST.away : (REST[this.tool] || REST.hand)[s]; return [this.world(r[0].clone().add(this.sway())), handBasis(this.dir(r[1]), this.dir(r[2])), r[3]]; }
  rest(s, away) { const [p, q, pose] = this.restPose(s, away); this.seat(this[s], p, q, pose, s === 'r' ? 1 : -1); }
  hand(s, pos, quat, w, pose, side) { const [ip, iq, rp] = this.restPose(s); this.seat(this[s], ip.lerp(pos, w), iq.slerp(quat, w), w > .5 ? pose : rp, side); }
  /** Under the hood the forearm comes in level with the hand, so it never crosses the work. */
  seat(h, pos, quat, pose, side) { h.root.position.copy(pos); h.root.quaternion.copy(quat); h.root.updateWorldMatrix(false, true); h.want = pose; let e = V(side * .34, -.62, .12); if (this.reachOver) { const y = this.cam.worldToLocal(pos.clone()).y; e = e.lerp(V(side * .84, Math.max(-.32, y + .42), -.3), clamp(this.lean)); } h.aim(this.world(e)); }

  step(dt) {
    this.t += dt; this.cam.updateMatrixWorld(); this.camQ = this.cam.getWorldQuaternion(new THREE.Quaternion());
    if (this.next && !this.op) { this.swap = Math.max(0, this.swap - dt / .13); if (this.swap === 0) { this.tool = this.next; this.next = null; } } else if (this.swap < 1) this.swap = Math.min(1, this.swap + dt / .17);
    for (const k in this.tools) this.tools[k].visible = false; const op = this.op;
    if (op) { op.clock += dt; if (op.hold) op.clock = Math.min(op.clock, op.holdAt); const c = Math.min(op.clock, op.dur); while (op.fired < op.cues.length && op.cues[op.fired][0] <= c) { const [, n, d] = op.cues[op.fired++]; play(n, d); this.heard?.push([n, +c.toFixed(3)]); } op.step(c); if (op.clock >= op.dur) { op.finish?.(); this.op = null; this.shake = this.lean = 0; this.active = false; op.done(); } }
    if (!this.op) { if (HOLD[this.tool]) { const [p, q] = this.idleTool(this.tool); this.place(this.tool, p, q, 0); } else { this.rest('r'); this.rest('l'); } }
    const k = 1 - Math.exp(-dt * 16); for (const h of [this.r, this.l]) h.set(h.want, dt ? k : 1);
  }
}
const TOOL_HAND = handBasis(V(1, 0, 0), V(0, 0, 1));
