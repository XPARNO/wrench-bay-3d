// The customer's car: visual model only. Doors, hood and trunk are hinged groups; wheels go to parts.js.
import * as THREE from 'three';
import { Kit, std, PI } from './kit.js';

const OPEN = { hood: ['x', 1.02], trunk: ['x', -1.2], door_fl: ['y', -.86], door_rl: ['y', -.6], door_fr: ['y', .86], door_rr: ['y', .6] };

export function buildVehicle(gltf, lib) {
  const root = new THREE.Group(), P = (c, o) => new THREE.MeshPhysicalMaterial({ color: c, ...o });
  const paint = P(0x0c3a78, { metalness: .5, roughness: .34, clearcoat: 1, clearcoatRoughness: .025, envMapIntensity: 1.1 });
  const make = {
    primary: () => paint,
    glass: () => P(0x0b0f10, { metalness: 0, roughness: .02, transparent: true, opacity: .38, depthWrite: false, envMapIntensity: 1.5, specularIntensity: 1 }),
    material: () => P(0xffffff, { roughness: .02, transparent: true, opacity: .07, depthWrite: false, envMapIntensity: 1.2 }),
    'black.0': () => std(0x0c0d0e, .05, .56), 'Salon.0': () => std(0xd2d5d8, 1, .13), 'wheel.1': () => P(0xb9bec2, { metalness: .92, roughness: .26, clearcoat: .6, clearcoatRoughness: .1 }),
    right_front_light: s => P(0xffffff, { map: s.map, roughness: .1, metalness: .1, clearcoat: 1 }), 'zad_far.1': () => P(0x8c0206, { roughness: .12, clearcoat: 1, emissive: 0x3a0002, emissiveIntensity: .6 }),
    'Salon.6': s => std(0xffffff, 0, .78, { map: s.map }), 'interior.001': s => std(0xffffff, 0, .9, { map: s.map }), 'Salon.5': s => std(0xffffff, 0, .7, { map: s.map }), interior: s => std(0xffffff, 0, .5, { map: s.map }), 'Salon.2': s => std(0xffffff, 0, .4, { map: s.map }),
    'Salon.3': () => std(0x0a4d18, 0, .3), 'Salon.8': () => std(0x9a0a08, 0, .3), 'Salon.7': () => std(0x0a1c9a, 0, .3),
  };
  const mats = {}, rubber = std(0x0b0b0b, 0, .93, { envMapIntensity: .3 }), hinged = {}; let wheel;
  for (const g of [...gltf.children]) {
    g.traverse(o => { if (!o.isMesh) return; const n = o.material.name; o.castShadow = n !== 'glass' && n !== 'material'; o.receiveShadow = o.castShadow; o.material = g.name === 'wheel' && n === 'black.0' ? rubber : (mats[n] ??= Object.assign(make[n](o.material), { name: n, side: THREE.DoubleSide })); if (!o.castShadow) o.renderOrder = 2; });
    if (g.name === 'wheel') { wheel = g; continue; }
    root.add(g); g.userData.panel = g.name; if (OPEN[g.name]) hinged[g.name] = { group: g, t: 0, target: 0, axis: OPEN[g.name][0], angle: OPEN[g.name][1], label: { hood: 'hood', trunk: 'trunk', door_fl: 'front left door', door_fr: 'front right door', door_rl: 'rear left door', door_rr: 'rear right door' }[g.name] };
  }
  // engine bay and underbody
  const eng = lib.v6_car_engine.clone(); eng.visible = true; eng.position.set(-.03, .345, -1.4); eng.scale.setScalar(.78); eng.rotation.y = PI; root.add(eng);
  const rad = lib.car_radiator.clone(); rad.position.set(0, .36, -1.87); rad.scale.set(1.35, 1.02, .8); root.add(rad);
  const k = new Kit(), cast = std(0x3c4043, .7, .55), pipe = std(0x8f8a80, .9, .42), dark = std(0x16181a, .3, .6), alu = std(0xa4a8ab, .9, .42), hose = std(0x101112, 0, .7), white = P(0xd9ddd6, { roughness: .35, transparent: true, opacity: .82 }), blue = std(0x1959b8, 0, .4);
  k.rbox(.33, .03, .2, .006, dark, .43, .585, -1.36).rbox(.2, .13, .17, .02, white, .5, .79, -1.72).cyl(.026, .02, dark, .5, .865, -1.72).rbox(.13, .17, .13, .02, white, -.52, .67, -1.7).cyl(.022, .022, blue, -.52, .765, -1.7).rbox(.17, .1, .26, .012, dark, .48, .8, -1.08);
  k.tube([[.2, .74, -1.82], [.24, .8, -1.72], [.18, .78, -1.62]], .021, hose).tube([[-.24, .42, -1.82], [-.3, .4, -1.7], [-.22, .44, -1.6]], .021, hose).tube([[.33, .86, -1.36], [.2, .9, -1.28], [.05, .86, -1.2]], .007, std(0x9c1414, 0, .5)).tube([[.46, .85, -1.4], [.5, .8, -1.5], [.42, .6, -1.6]], .007, hose);
  k.rbox(.34, .1, .24, .03, alu, 0, .315, -1.36); for (let i = 0; i < 6; i++) k.box(.3, .01, .008, alu, 0, .262, -1.45 + i * .036); k.cyl(.009, .012, M(), .05, .259, -1.27, 'y', 6); for (const q of [-1, 1]) k.cyl(.034, .06, alu, q * .29, .3224, -1.29, 'x', 24); // oil pan, driveshaft stubs
  k.rbox(1.36, .008, .86, .002, dark, 0, .5, 1.5).rbox(1.36, .008, .34, .002, dark, 0, .36, .95, -1.1).rbox(1.36, .3, .008, .002, dark, 0, .36, 1.905); for (const q of [-1, 1]) k.rbox(.008, .3, .24, .002, dark, q * .64, .36, -1.7); k.rbox(1.24, .3, .008, .002, dark, 0, .4, -1.0); // floor above the rear axle
  function M() { return pipe; }
  k.tube([[.05, .22, -1.1], [.05, .175, -.8], [.02, .17, 0], [.02, .17, .7], [.06, .165, 1.2], [.1, .165, 1.62], [.16, .18, 1.8]], .027, pipe, 60, 14).cyl(.06, .34, pipe, .035, .175, -.55, 'z', 28).cyl(.05, .3, pipe, .02, .172, .35, 'z', 28).rbox(.62, .13, .24, .06, pipe, .18, .2, 1.95).cyl(.024, .22, alu, .44, .235, 2.32, 'z', 20);
  k.rbox(.8, .1, .3, .04, dark, -.05, .235, .72);
  for (const s of [-1, 1]) k.tube([[s * .3, .195, -.95], [s * .32, .192, 0], [s * .3, .195, 1.1]], .0045, alu, 30, 6);
  k.build(root);
  return { root, wheel, paint, hinged, mats: [paint, ...Object.values(mats), rubber] };
}
