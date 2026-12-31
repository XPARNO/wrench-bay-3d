// Finds which mechanical component a touch lands on, using rays against the real 3D meshes.
// The first solid surface along the ray wins, so nothing behind another solid part can be picked.
import * as THREE from 'three';
import { TYPES } from './data.js';
const PI = Math.PI;

export class Picker {
  constructor(o) { Object.assign(this, o); this.ray = new THREE.Raycaster(); this.v = new THREE.Vector2(); this.intent = 'strip'; }
  aim(x, y) { const r = this.el.getBoundingClientRect(); this.camera.updateMatrixWorld(); this.v.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); this.ray.setFromCamera(this.v, this.camera); this.ray.near = this.camera.near; this.ray.far = 14; this.px = 2 * Math.tan(this.camera.fov * Math.PI / 360) / r.height; }
  shown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
  front() { const L = this.ray.intersectObjects(this.solids, true); for (const h of L) { if (h.object.userData.nopick || !this.shown(h.object)) continue; const id = this.idOf(h.object); if (id && !this.state.present(id)) continue; return { ...h, id }; } return null; }
  idOf(o) { for (; o; o = o.parent) if (o.userData.id) return o.userData.id; return null; }
  /** World position of the middle of a fastener head, on or off. */
  head(p, out = new THREE.Vector3()) { const t = TYPES[p.type], a = p.axis; return p.object.parent.localToWorld(out.set(p.mount[0] - a[0] * t.head * .6, p.mount[1] - a[1] * t.head * .6, p.mount[2] - a[2] * t.head * .6)); }
  /** True when a straight line from the eye reaches this point without crossing another solid. */
  clear(point, id, slack) { const o = this.ray.ray.origin.clone(), d = this.ray.ray.direction.clone(), eye = this.camera.getWorldPosition(new THREE.Vector3()), dist = eye.distanceTo(point); this.ray.set(eye, point.clone().sub(eye).normalize()); const h = this.front(); this.ray.set(o, d); return !h || h.id === id || h.distance > dist - slack; }
  /** Wants a refit: right after fitting something, or when a better spare than the removed part is in stock. */
  refit(p) { if (this.intent === 'fit' || !p.station && !Object.values(this.parts).some(q => q.region === p.region && !q.fastener && this.state.part(q.id).on)) return true; const k = this.state.bestSpare(p.type); return k >= 0 && this.state.s.inv[k].cond > this.state.part(p.id).cond + 5; }

  /** -> { id, mount, point } | { front } where mount = an empty mounting location. */
  pick(x, y, region, sel, tool) {
    this.aim(x, y); const st = this.state, front = this.front(), fd = front ? front.distance : 1e9, list = Object.values(this.parts).filter(p => region === undefined || p.region === region), near = region !== undefined;
    // fasteners: exact mesh, or within a fingertip of a head that is really in view
    let best = null; for (const p of list) {
      const small = TYPES[p.type].small; if (!p.fastener && !small || p.child && !st.present(p.child)) continue; const on = st.part(p.id).on; if (small && tool !== p.tool || !on && (!st.canFit(p.id) || !small && (tool === 'hand' || tool === 'inspect'))) continue;
      const at = this.head(p), dist = at.distanceTo(this.ray.ray.origin), d = this.ray.ray.distanceToPoint(at), tol = front?.id === p.id ? 1 : near ? Math.max(.013, Math.min(.024, 20 * this.px * dist)) : .012; if (d > tol || best && d >= best.d) continue; if (front?.id === p.id || this.clear(at, p.id, on ? .012 : .035)) best = { d, id: p.id, mount: !on, point: at.clone() };
    }
    const armed = best && !best.mount ? (tool !== 'hand' || TYPES[this.parts[best.id].type].small) && !st.blocker(best.id) : !!best; if (armed) return best;
    // empty mounting locations: the ray must meet the shape the part would fill, on or just inside what is visible
    const reach = p => { const h = this.ray.intersectObject(p.object, true)[0]; return h && h.distance < fd + (p.type === 'wheel' ? .16 : front?.id && !front.fixed && st.part(front.id).on && !['hub', 'rotor'].includes(this.parts[front.id].type) ? .02 : .09) ? h : null; };
    const selP = sel && this.parts[sel]; if (selP && !selP.fastener && !st.present(sel) && reach(selP)) return { id: sel, mount: true, point: reach(selP).point };
    // an empty station: touching the fixture offers what it can take
    const at = front && this.stationOf(front.object); if (at && !front.id && !st.loaded(at)) return { id: st.stationChoice(at), mount: true, point: front.point };
    let mount = null; if (near) for (const p of list) {
      if (p.fastener || p.control || st.present(p.id) || st.blocker(p.id) || p.station && (!p.holder || !st.part(p.holder).on)) continue; let q = p; for (let i = 0; i < 6 && !st.canFit(q.id); i++) { const m = st.missingSupport(q.id); if (!m) break; q = this.parts[m]; } if (q.fastener || st.present(q.id)) continue; const h = reach(p); if (!h) continue; const fp = front?.id;
      // while stripping, only the seat itself counts, not empty space in front of something further back
      if (!this.refit(q) && !(p.type === 'wheel' && fp) && !(front && Math.abs(h.distance - fd) < .04)) continue;
      if (fp && st.part(fp).on) { const hub = front.object && this.radius(p, front.point); if (p.type === 'wheel' && !(hub < .085) && !this.refit(p)) continue; if (p.type !== 'wheel' && ['padI', 'padO', 'rotor'].includes(this.parts[fp].type) && !this.refit(q)) continue; } else if (p.type === 'wheel' && !this.refit(p)) continue;
      if (!mount || h.distance < mount.dist) mount = { id: q.id, mount: true, dist: h.distance, point: h.point.clone() };
    }
    if (mount) return mount; if (best) return best; if (front?.id) return { id: front.id, mount: false, point: front.point };
    // a finger is blunt: just beside a small part still means that part, as long as it is really in view there
    if (near) for (let i = 0; i < 8; i++) { this.aim(x + Math.cos(i * PI / 4) * 9, y + Math.sin(i * PI / 4) * 9); if (!list.some(p => !p.fastener && st.part(p.id).on && this.ray.intersectObject(p.object, true).length)) continue; const h = this.front(); if (h?.id && this.parts[h.id].region === region && !this.parts[h.id].fastener) return { id: h.id, mount: false, point: h.point }; }
    return { front };
  }
  /** Workshop machines carry their controls themselves: which one is this? */
  machineOf(o) { for (; o; o = o.parent) if (o.userData.machine) return o.userData.machine; return null; }
  stationOf(o) { for (; o; o = o.parent) if (o.userData.station) return o.userData.station; return null; }
  radius(p, point) { const l = p.object.parent.worldToLocal(point.clone()); return Math.hypot(l.y, l.z); }
}
