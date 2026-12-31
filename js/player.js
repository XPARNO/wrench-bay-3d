// First-person walking, orbiting work camera, touch and keyboard input.
import * as THREE from 'three';
import { ROOM } from './garage.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const TAP_SLOP = 9, TAP_TIME = 600; // CSS pixels, milliseconds
export class Player {
  constructor(camera, el, blockers, onTap) {
    this.cam = camera; this.el = el; this.blockers = blockers; this.pos = new THREE.Vector3(-3.05, 1.64, -3.75); this.yaw = -2.36; this.pitch = -.2; this.focus = null; this.move = { x: 0, y: 0 }; this.keys = {}; this.bob = 0; this.ptr = new Map(); this.look = new THREE.Vector3(); this.enabled = true;
    camera.rotation.order = 'YXZ';
    // One finger: tap or rotate. Two fingers: pinch to zoom, drag to move the view. Mouse: right or shift drag moves the view.
    // A touch only counts as a tap if it stayed put, was short, and no second finger joined in.
    this.gesture = null; el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch { } this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.ptr.size === 1) this.gesture = { x: e.clientX, y: e.clientY, t: e.timeStamp, moved: false, pan: e.button === 2 || e.shiftKey }; else if (this.gesture) this.gesture.moved = true; });
    el.addEventListener('pointermove', e => {
      const p = this.ptr.get(e.pointerId), g = this.gesture; if (!p || !g) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, f = this.focus;
      if (!g.moved) { if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < TAP_SLOP) return; g.moved = true; }
      if (f && this.ptr.size === 2) { const q = [...this.ptr.values()].find(v => v !== p), a = Math.hypot(p.x - q.x, p.y - q.y), b = Math.hypot(e.clientX - q.x, e.clientY - q.y); this.zoom(f.d * (a / Math.max(20, b) - 1)); this.pan(dx / 2, dy / 2); }
      else if (f && g.pan) this.pan(dx, dy);
      else if (f && this.ptr.size === 1) { f.a = clamp(f.a - dx * .0065 * (f.flip || 1), f.lim[0], f.lim[1]); f.p = clamp(f.p + dy * .0055, f.lim[2], f.lim[3]); } else if (!f && this.ptr.size === 1) { this.yaw -= dx * .0052; this.pitch = clamp(this.pitch - dy * .0052, -1.25, 1.25); }
      p.x = e.clientX; p.y = e.clientY;
    });
    const up = e => { const had = this.ptr.delete(e.pointerId), g = this.gesture; if (this.ptr.size || !g) return; this.gesture = null; if (had && !g.moved && e.type === 'pointerup' && e.timeStamp - g.t < TAP_TIME && !g.pan && this.enabled) onTap(g.x, g.y); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY * .0012); }, { passive: false });
    addEventListener('keydown', e => { this.keys[e.code] = 1; }); addEventListener('keyup', e => { this.keys[e.code] = 0; }); addEventListener('blur', () => { this.keys = {}; this.move = { x: 0, y: 0 }; });
  }
  joystick(el) {
    const s = el.firstElementChild, end = () => { this.move = { x: 0, y: 0 }; s.style.transform = ''; };
    const mv = e => { if (!el.hasPointerCapture(e.pointerId)) return; const r = el.getBoundingClientRect(), R = r.width * .38; let x = (e.clientX - r.left - r.width / 2) / R, y = (e.clientY - r.top - r.height / 2) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.move = { x, y }; s.style.transform = `translate(${x * R}px,${y * R}px)`; };
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); mv(e); }); el.addEventListener('pointermove', mv); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, end);
  }
  zoom(d) { if (this.focus) this.focus.d = clamp(this.focus.d + d, this.focus.near, this.focus.far); }
  /** Slide the point the camera looks at, in the plane of the screen. */
  pan(dx, dy) { const f = this.focus; if (!f) return; const k = 2 * f.d * Math.tan(this.cam.fov * Math.PI / 360) / this.el.clientHeight, m = this.cam.matrixWorld; f.pan.addScaledVector(new THREE.Vector3().setFromMatrixColumn(m, 0), -dx * k).addScaledVector(new THREE.Vector3().setFromMatrixColumn(m, 1), dy * k); f.pan.clampLength(0, .42); }
  under() { const b = this.blockers.find(q => q.car), p = this.pos; return p.x > b[0] - .2 && p.x < b[1] + .2 && p.z > b[2] - .2 && p.z < b[3] + .2; }
  blocked(x, z) { const r = .24; return Math.abs(x) > ROOM.x - .35 || Math.abs(z) > ROOM.z - .35 || this.blockers.some(b => !(b.car && this.canGoUnder?.()) && x > b[0] - r && x < b[1] + r && z > b[2] - r && z < b[3] + r); }
  update(dt) {
    const k = this.keys, f = this.focus, C = this.cam;
    if (f) {
      // going round to the inboard side: dip under the sill first
      if (f.side) f.p = Math.min(f.p, 1.1 - 1.6 * clamp((Math.abs(f.a) - 1.3) / .4, 0, 1));
      const t = f.target().clone().add(f.pan), cp = Math.cos(f.p), dir = f.side ? new THREE.Vector3(f.side * Math.cos(f.a) * cp, Math.sin(f.p), Math.sin(f.a) * cp) : new THREE.Vector3(Math.sin(f.a + (f.yaw || 0)) * cp, Math.sin(f.p), -Math.cos(f.a + (f.yaw || 0)) * cp);
      const want = t.clone().addScaledVector(dir, f.d * (1 - .05 * (this.lean || 0))); want.y = Math.max(.14, want.y); if (f.side && want.y > f.sill() && Math.abs(want.x) < 1.02) want.x = f.side * 1.02; // stay outside the bodywork
      want.x = clamp(want.x, -ROOM.x + .2, ROOM.x - .2); want.z = clamp(want.z, -ROOM.z + .2, ROOM.z - .2);
      // working with a tool: lean in along the line of sight until the job is within arm's length
      const w = this.job; if (w && this.lean > 0) { const L = w.from.distanceTo(w.at), k = Math.min(1, this.lean * 1.4); if (L > w.reach || w.over) want.lerp(w.at.clone().lerp(w.from, w.reach / L), k); t.lerp(w.at, k * .92); }
      const s = 1 - Math.exp(-dt * (w ? 8 : 6.5)); C.position.lerp(want, s); this.look.lerp(t, s); C.lookAt(this.look); return;
    }
    const fw = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + this.move.y, sd = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.move.x, l = Math.max(1, Math.hypot(fw, sd)), v = dt * 2.3 / l, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    const nx = this.pos.x + (sn * fw + cs * sd) * v, nz = this.pos.z + (cs * fw - sn * sd) * v; if (!this.blocked(nx, this.pos.z)) this.pos.x = nx; if (!this.blocked(this.pos.x, nz)) this.pos.z = nz;
    const mv = Math.min(1, Math.hypot(fw, sd)); this.bob += dt * 8.5 * mv; const want = this.pos.clone(); this.crouch = (this.crouch || 0) + ((this.under() ? 1 : 0) - (this.crouch || 0)) * Math.min(1, dt * 7); want.y -= .68 * this.crouch; want.y += Math.sin(this.bob) * .018 * mv;
    const s = this.settle ? 1 - Math.exp(-dt * 9) : 1; C.position.lerp(want, s); if (this.settle && C.position.distanceTo(want) < .02) this.settle = false;
    C.rotation.set(this.pitch, this.yaw, 0); this.look.copy(C.position).add(new THREE.Vector3(0, 0, -1).applyEuler(C.rotation));
  }
  leave() { if (!this.focus) return; this.focus = null; this.settle = true; const d = new THREE.Vector3(); this.cam.getWorldDirection(d); this.yaw = Math.atan2(-d.x, -d.z); this.pitch = Math.asin(clamp(d.y, -1, 1)); }
}
