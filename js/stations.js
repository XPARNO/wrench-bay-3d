// Workshop stations that take assemblies apart: spring compressor and bench press. Origin = where the work sits.
import * as THREE from 'three';
import { Kit, std, PI } from './kit.js';
import { buildLift } from './lift.js';

export function buildStations(garage) {
  const M = { steel: std(0x9aa0a4, .92, .3), dark: std(0x1b1e21, .5, .5), red: std(0x9c1410, .25, .36), blue: std(0x1f4f86, .3, .4), chrome: std(0xd8dbdd, 1, .14), black: std(0x101112, 0, .8), yellow: std(0xe0a800, .1, .5) }, out = {};
  const mk = (name, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); g.userData.station = name; garage.root.add(g); return out[name] = { name, group: g, parts: g }; };
  { // spring compressor: floor stand, lower clamp, fixed and travelling jaws on a screw
    const s = mk('comp', 2.16, .82, -5.42), k = new Kit(), g = s.group;
    k.rbox(.5, .03, .52, .008, M.dark, 0, -.805, .02).rbox(.12, 1.5, .09, .012, M.blue, 0, -.06, -.16).rbox(.16, .05, .13, .01, M.blue, 0, .7, -.16).box(.13, .1, .004, M.yellow, 0, .6, -.113);
    k.cyl(.014, .72, M.chrome, .16, .34, -.09, 'y', 18).cyl(.014, .72, M.chrome, -.1, .34, -.09, 'y', 18).rbox(.34, .04, .05, .008, M.dark, .03, .69, -.1).rbox(.34, .04, .05, .008, M.dark, .03, .0, -.1).rbox(.05, .05, .15, .008, M.dark, .16, .0, -.02);
    k.rbox(.1, .05, .07, .008, M.steel, 0, .06, -.075).rbox(.02, .06, .07, .005, M.steel, -.042, .06, -.01).rbox(.02, .06, .07, .005, M.steel, .042, .06, -.01).cyl(.008, .05, M.steel, .066, .06, 0, 'x', 12).cyl(.018, .03, M.black, .1, .06, 0, 'x', 18); // tube clamp
    for (const q of [-1, 1]) k.rbox(.02, .014, .15, .004, M.steel, q * .078, .232, -.02).rbox(.036, .02, .03, .005, M.steel, q * .07, .232, .035); k.rbox(.2, .03, .03, .006, M.steel, 0, .232, -.09);
    k.build(g); const j = new Kit(); for (const q of [-1, 1]) j.rbox(.02, .014, .15, .004, M.steel, q * .078, 0, -.02).rbox(.036, .02, .03, .005, M.steel, q * .07, 0, .035); j.rbox(.3, .034, .04, .006, M.red, .03, 0, -.09).cyl(.024, .05, M.red, .16, 0, -.09, 'y', 20); s.jaw = j.build(); g.add(s.jaw); s.jawY = [.43, .33];
  }
  { // arbor press on the workbench: ram straight above the origin
    const s = mk('press', -1.12, 1.03, -5.62), k = new Kit(), g = s.group;
    k.rbox(.4, .03, .34, .008, M.blue, 0, -.065, -.02).rbox(.1, .62, .08, .012, M.blue, 0, .25, -.19).rbox(.1, .12, .24, .014, M.blue, 0, .5, -.09); for (const q of [-1, 1]) k.rbox(.05, .042, .13, .006, M.steel, q * .056, -.03, 0); k.cyl(.034, .13, M.dark, .0, .5, -.02, 'x', 26);
    k.build(g); const r = new Kit(); r.rbox(.03, .34, .03, .004, M.steel, 0, .17, 0).cyl(.02, .03, M.chrome, 0, .012, 0, 'y', 22); for (let i = 0; i < 22; i++) r.box(.026, .005, .004, M.dark, 0, .04 + i * .0135, .016); s.ram = r.build(); s.ram.position.y = .24; g.add(s.ram);
    const l = new Kit(); l.cyl(.02, .04, M.dark, .02, 0, 0, 'x', 20).cyl(.008, .34, M.chrome, .02, .17, 0, 'y', 14).add(new THREE.SphereGeometry(.02, 18, 14), M.black, .02, .345, 0); s.lever = l.build(); s.lever.position.set(.07, .5, -.02); s.lever.rotation.x = .35; g.add(s.lever);
  }
  for (const s of Object.values(out)) s.group.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); out.lift = buildLift(garage); return out;
}
export const crankModel = (k, M) => k.cyl(.013, .06, M.steel, -.0, 0, -.045, 'z', 16).rbox(.17, .018, .012, .004, M.cast, 0, 0, 0).cyl(.009, .07, M.dark, .078, 0, .038, 'z', 16).cyl(.018, .016, M.cast, 0, 0, -.004, 'z', 20);
