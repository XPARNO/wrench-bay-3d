// Small modelling helper: collects shapes per material and merges them, so a detailed object costs few draw calls.
import * as THREE from 'three';
import { mergeGeometries, RoundedBoxGeometry } from 'addons';
export const PI = Math.PI;
export const std = (color, metalness = 0, roughness = .6, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });

export class Kit {
  constructor() { this.m = new Map(); this.o = new THREE.Object3D(); }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {};
    this.o.position.set(x, y, z); this.o.rotation.set(rx, ry, rz); this.o.scale.setScalar(s); this.o.updateMatrix(); g.applyMatrix4(this.o.matrix);
    if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this;
  }
  box(w, h, d, mat, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz); }
  rbox(w, h, d, r, mat, x, y, z, rx, ry, rz) { return this.add(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat, x, y, z, rx, ry, rz); }
  // cylinder along axis 'x' | 'y' | 'z'
  cyl(r, h, mat, x, y, z, axis = 'y', seg = 24, r2 = r) { return this.add(new THREE.CylinderGeometry(r2, r, h, seg), mat, x, y, z, axis === 'z' ? PI / 2 : 0, 0, axis === 'x' ? -PI / 2 : 0); }
  // profile of [radius, x] points turned round the x axis
  lathe(pts, mat, x = 0, y = 0, z = 0, seg = 48) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), mat, x, y, z, 0, 0, -PI / 2); }
  tube(pts, r, mat, seg = 24, rad = 10, closed = false) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), seg, r, rad, closed), mat); }
  // 2D outline in the (z, y) plane pushed along x from x0 to x1
  plate(shape, x0, x1, mat, bevel = .002, x = 0, y = 0, z = 0) {
    const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(.0005, x1 - x0 - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 28 });
    g.translate(0, 0, x0 + bevel); g.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)); // (sx, sy, depth) -> (depth, sy, sx)
    const p = g.attributes, n = p.position.count; for (const a of Object.values(p)) for (let i = 0; i < n; i += 3) for (let c = 0; c < a.itemSize; c++) { const q = a.array, t = q[(i + 1) * a.itemSize + c]; q[(i + 1) * a.itemSize + c] = q[(i + 2) * a.itemSize + c]; q[(i + 2) * a.itemSize + c] = t; }
    return this.add(g, mat, x, y, z);
  }
  build(group = new THREE.Group(), shadow = true) { for (const [mat, list] of this.m) { const g = mergeGeometries(list), o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = shadow; group.add(o); } this.m.clear(); return group; }
}
export const sector = (r0, r1, a0, a1) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); s.closePath(); return s; };
export function canvasTexture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
