// Loads every external file and reports real progress in bytes.
import * as THREE from 'three';
import { GLTFLoader } from 'addons';

const FILES = {
  car: 'assets/car/sedan.glb', props: 'assets/props/garage.glb', handR: 'assets/hands/right.glb', handL: 'assets/hands/left.glb', hdr: 'assets/env/warehouse_512x256.rgbe.bin',
  floorColor: 'assets/textures/floor_color.webp', floorNormal: 'assets/textures/floor_normal.webp', floorRough: 'assets/textures/floor_rough.webp',
  wallColor: 'assets/textures/wall_color.webp', wallNormal: 'assets/textures/wall_normal.webp',
};
const BYTES = 11.84e6; // approximate total, only used for the loading bar

export async function loadAssets(onProgress) {
  let got = 0;
  const fetchBytes = async url => {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} answered ${r.status}`);
    if (!r.body) { const b = await r.arrayBuffer(); got += b.byteLength; return b; }
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; onProgress(Math.min(.97, got / BYTES)); }
    const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
  };
  const texture = async (url, srgb) => {
    const src = URL.createObjectURL(new Blob([await fetchBytes(url)], { type: 'image/webp' }));
    const t = await new THREE.TextureLoader().loadAsync(src); URL.revokeObjectURL(src);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  // Decode embedded textures through <img>, which works under strict page policies where fetch(blob:) does not.
  const cib = self.createImageBitmap; self.createImageBitmap = undefined;
  const gltf = async url => { const b = await fetchBytes(url); return (await new GLTFLoader().parseAsync(b, '')).scene; };
  try {
    const [car, props, handR, handL, hdr, floorColor, floorNormal, floorRough, wallColor, wallNormal] = await Promise.all([
      gltf(FILES.car), gltf(FILES.props), gltf(FILES.handR), gltf(FILES.handL), fetchBytes(FILES.hdr), texture(FILES.floorColor, true), texture(FILES.floorNormal), texture(FILES.floorRough), texture(FILES.wallColor, true), texture(FILES.wallNormal)]);
    return { car, props, hands: { right: handR, left: handL }, hdr: decodeHDR(hdr, 512, 256), tex: { floorColor, floorNormal, floorRough, wallColor, wallNormal } };
  } finally { self.createImageBitmap = cib; }
}

function decodeHDR(buf, w, h) {
  const s = new Uint8Array(buf), d = new Uint16Array(w * h * 4), half = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < w * h; i++) {
    const y = h - 1 - (i / w | 0), q = (y * w + i % w) * 4, f = 2 ** (s[i * 4 + 3] - 128) / 255;
    for (let c = 0; c < 3; c++) d[q + c] = half(Math.min(200, s[i * 4 + c] * f)); d[q + 3] = half(1);
  }
  const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.mapping = THREE.EquirectangularReflectionMapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true; return t;
}
