// One gloved hand: a skinned model posed by finger curls, plus a coverall sleeve that follows the wrist.
// Hand frame: origin at the wrist, -z along the fingers, +y out of the back of the hand.
import * as THREE from 'three';
import { std, PI } from './kit.js';

const CHAINS = { thumb: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'] };
for (const f of ['index', 'middle', 'ring', 'pinky']) CHAINS[f] = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(j => `${f}-finger-${j}`);
// curls in radians per joint; spread fans the fingers; thumb is [across the palm, bend, bend]
export const POSES = {
  relaxed: { index: [.28, .4, .22], middle: [.36, .46, .26], ring: [.42, .5, .28], pinky: [.46, .52, .3], thumb: [.12, .16, .2], spread: .03 },
  grip: { index: [1.05, 1.25, .75], middle: [1.18, 1.3, .8], ring: [1.22, 1.32, .8], pinky: [1.24, 1.34, .8], thumb: [.55, .5, .62], spread: 0 },
  trigger: { index: [.62, .95, .55], middle: [1.12, 1.24, .75], ring: [1.16, 1.28, .78], pinky: [1.2, 1.3, .8], thumb: [.42, .34, .4], spread: .02 },
  clasp: { index: [.42, .5, .35], middle: [.46, .52, .36], ring: [.5, .54, .38], pinky: [.54, .56, .4], thumb: [-.18, .12, .22], spread: .07 },
  pinch: { index: [.72, .72, .4], middle: [.8, .78, .42], ring: [.95, .9, .5], pinky: [1.02, .95, .5], thumb: [.48, .24, .3], spread: .01 },
  point: { index: [.06, .08, .05], middle: [1.2, 1.3, .8], ring: [1.24, 1.32, .8], pinky: [1.26, 1.34, .8], thumb: [.5, .5, .6], spread: 0 },
};
const glove = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0e, roughness: .4, metalness: 0, clearcoat: .25, clearcoatRoughness: .45, sheen: .25, sheenRoughness: .5, sheenColor: new THREE.Color(0x2a2f38) });
const cloth = std(0x111b2a, 0, .95), seam = std(0x080d15, 0, .95);
const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), rx = new THREE.Matrix4(), ry = new THREE.Matrix4();

export class Hand {
  constructor(gltf, right) {
    this.right = right; this.root = new THREE.Group(); this.bones = {}; const arm = gltf; let mesh; arm.traverse(o => { if (o.isSkinnedMesh) mesh = o; if (o.isBone) this.bones[o.name] = o; });
    arm.updateMatrixWorld(true); const wrist = this.bones.wrist, inv = wrist.matrixWorld.clone().invert(); this.rest = {}; for (const n in this.bones) this.rest[n] = inv.clone().multiply(this.bones[n].matrixWorld);
    // re-seat the skeleton with the wrist at the origin
    const holder = new THREE.Group(); this.root.add(holder); const sk = mesh.skeleton, bind = sk.boneInverses; for (const b of sk.bones) { b.removeFromParent(); holder.add(b); b.matrixAutoUpdate = false; } mesh.removeFromParent(); mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1); holder.add(mesh); mesh.bind(new THREE.Skeleton(sk.bones, bind), new THREE.Matrix4()); mesh.material = glove; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; this.mesh = mesh;
    for (const n in this.bones) this.bones[n].matrix.copy(this.rest[n]);
    // rolled glove cuff, then the sleeve
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.034, .037, .05, 28, 1, true), glove); cuff.rotation.x = PI / 2; cuff.scale.set(1, 1, .8); cuff.position.z = .024; glove.side = THREE.DoubleSide; const roll = new THREE.Mesh(new THREE.TorusGeometry(.0365, .0032, 10, 32), glove); roll.scale.y = .8; roll.position.z = .048; this.root.add(cuff, roll);
    this.sleeve = new THREE.Group(); const pts = [[.0, .0], [.043, .0], [.0455, .004], [.0455, .028], [.043, .032], [.046, .06], [.044, .1], [.049, .15], [.047, .2], [.053, .28], [.056, .4], [.062, .7], [.066, 1.25]].map(p => new THREE.Vector2(...p)); const tube = new THREE.Mesh(new THREE.LatheGeometry(pts, 26), cloth); tube.material.side = THREE.DoubleSide; const hem = new THREE.Mesh(new THREE.CylinderGeometry(.0462, .0462, .004, 26, 1, true), seam); hem.position.y = .026; this.sleeve.add(tube, hem); this.root.add(this.sleeve); this.sleeve.position.z = .034; this.elbow = new THREE.Vector3(0, -.2, .5);
    this.cur = structuredClone(POSES.relaxed); this.set('relaxed', 1);
  }
  /** Blend the current finger pose towards a named one, k = 0..1. */
  set(name, k = 1) { const t = POSES[name], c = this.cur; for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) for (let i = 0; i < 3; i++) c[f][i] += (t[f][i] - c[f][i]) * k; c.spread += (t.spread - c.spread) * k; this.pose(); }
  pose() {
    const s = this.right ? 1 : -1;
    for (const f in CHAINS) {
      const ch = CHAINS[f], c = this.cur[f]; let parentRest = this.rest.wrist, parentNow = m1.copy(this.rest.wrist);
      ch.forEach((n, i) => {
        const now = m2.copy(parentRest).invert().multiply(this.rest[n]).premultiply(parentNow);
        if (f === 'thumb') { if (i < 3) { now.multiply(rx.makeRotationX(-c[i] * (i ? 1 : .35))); if (!i) now.multiply(ry.makeRotationY(-s * c[0] * .8)); } }
        else if (i > 0 && i < 4) { now.multiply(rx.makeRotationX(-c[i - 1])); if (i === 1) now.multiply(ry.makeRotationY(-s * this.cur.spread * ({ index: -1, middle: 0, ring: .8, pinky: 1.8 }[f]))); }
        this.bones[n].matrix.copy(now); parentRest = this.rest[n]; parentNow = m1.copy(now);
      });
    }
  }
  /** Aim the sleeve at an elbow position given in world space. */
  aim(world) { const p = this.root.worldToLocal(this.elbow.copy(world)); p.z -= .034; p.z = Math.max(p.z, .12); this.sleeve.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.normalize()); }
}
