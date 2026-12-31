// Suspension and steering models. Corner frame: outward is -x, up +y, front of the car -z. Right side is mirrored.
import * as THREE from 'three';
import { Kit, PI } from './kit.js';
import { SHIELD_BOLTS } from './brakes.js';
import { bracketBolts, STRUT_TILT, STRUT_AT, TYPES } from './data.js';

export function suspensionModels(M, bolt) {
  const lathe = (g, pts, mat, y) => g.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 40), mat, 0, y, 0);
  const perch = (g, y, f) => lathe(g, [[.025, 0], [.066, .002 * f], [.077, .014 * f], [.074, .017 * f], [.064, .006 * f], [.025, .005 * f]], M.damper, y);
  const coil = (g, r, y0, h, turns, wire, x = 0, z = 0) => { const p = []; for (let i = 0; i <= 150; i++) { const t = i / 150, a = t * PI * 2 * turns, f = t < .08 ? t * .6 : t > .92 ? 1 - (1 - t) * .6 : .048 + (t - .08) / .84 * .904; p.push([x + Math.cos(a) * r, y0 + f * h, z + Math.sin(a) * r]); } g.tube(p, wire, M.spring, Math.round(turns * 44), 9); };
  const nutX = (k, r, h, stud) => { k.cyl(r, h, M.zinc, -h / 2 - .001, 0, 0, 'x', 6).cyl(r * 1.3, .0016, M.zinc, -.0006, 0, 0, 'x', 22).cyl(r * .5, stud, M.zinc, -h - .002, 0, 0, 'x', 12); };
  const eye = (k, x, y, z, axis, r = .022, w = .044) => k.cyl(r, w, M.cast, x, y, z, axis, 26).cyl(r * .72, w + .004, M.rubber, x, y, z, axis, 22).cyl(r * .34, w + .009, M.zinc, x, y, z, axis, 14);
  const boot = (k, pts) => k.lathe(pts, M.rubber, 0, 0, 0, 30);
  const strutPieces = {
    damper(g) { // tube, rod, lower perch, clamp ears
      g.cyl(.0255, .27, M.damper, 0, .135, 0, 'y', 28).cyl(.027, .012, M.damper, 0, .268, 0, 'y', 28).cyl(.0105, .232, M.rod, 0, .376, 0, 'y', 20).cyl(.007, .03, M.zinc, 0, .492, 0, 'y', 14); perch(g, .196, 1);
      g.rbox(.012, .075, .05, .003, M.damper, -.028, .045, 0).rbox(.03, .075, .008, .003, M.damper, -.018, .045, .025).rbox(.03, .075, .008, .003, M.damper, -.018, .045, -.025).rbox(.014, .02, .02, .003, M.damper, .03, .12, .01);
      for (let i = 0; i < 6; i++) g.add(new THREE.TorusGeometry(.0205, .0065, 8, 20), M.rubber, 0, .4 - i * .0125, 0, PI / 2);
    },
    spring(g) { coil(g, .064, .21, .23, 5.6, .0068); },
    mount(g) { // rubber mount, bearing plate, three studs
      perch(g, .455, -1); g.cyl(.03, .008, M.steel, 0, .461, 0, 'y', 32).cyl(.058, .01, M.rubber, 0, .468, 0, 'y', 32).cyl(.066, .008, M.cast, 0, .477, 0, 'y', 32, .05).cyl(.02, .01, M.rubber, 0, .4835, 0, 'y', 24); for (let i = 0; i < 3; i++) { const a = i * 2.1; g.cyl(.0036, .03, M.zinc, Math.cos(a) * .046, .489, Math.sin(a) * .046, 'y', 12); }
    },
  };
  const armPieces = {
    armb(k) { // pressed steel wishbone: two legs, web and bushing sleeves
      k.tube([[.045, -.132, 0], [.14, -.133, .012], [.25, -.127, .06], [.345, -.12, .122]], .015, M.cast, 24, 10).tube([[.045, -.132, 0], [.15, -.133, -.018], [.28, -.127, -.06], [.345, -.12, -.095]], .014, M.cast, 24, 10).rbox(.15, .006, .07, .003, M.cast, .15, -.133, .002).rbox(.1, .006, .13, .003, M.cast, .255, -.128, .006).cyl(.027, .018, M.cast, .03, -.128, 0, 'y', 26);
      k.cyl(.026, .03, M.cast, .36, -.12, .13, 'y', 26).cyl(.024, .034, M.cast, .36, -.12, -.1, 'z', 26);
    },
    bushF(k) { k.cyl(.0205, .042, M.steel, .36, -.12, -.1, 'z', 26).cyl(.0185, .05, M.rubber, .36, -.12, -.1, 'z', 24).cyl(.0085, .056, M.zinc, .36, -.12, -.1, 'z', 14); },
    bushR(k) { k.cyl(.0225, .036, M.steel, .36, -.12, .13, 'y', 26).cyl(.0205, .042, M.rubber, .36, -.12, .13, 'y', 24).cyl(.0085, .048, M.zinc, .36, -.12, .13, 'y', 14); },
    ball(k) { k.cyl(.0185, .024, M.steel, .03, -.132, 0, 'y', 24).cyl(.02, .016, M.rubber, .03, -.114, 0, 'y', 22, .0115).cyl(.0078, .034, M.zinc, .03, -.098, 0, 'y', 14).cyl(.012, .003, M.zinc, .03, -.1455, 0, 'y', 20); },
  };
  const shaftPieces = {
    shaftb(k) { k.cyl(.0125, .32, M.steel, .24, 0, 0, 'x', 18).lathe([[0, .012], [.026, .014], [.034, .02], [.034, .046], [.02, .05], [0, .05]], M.steel, 0, 0, 0, 30).cyl(.0092, .06, M.zinc, -.012, 0, 0, 'x', 14).lathe([[0, .402], [.03, .404], [.036, .412], [.036, .455], [.03, .46], [0, .46]], M.steel, 0, 0, 0, 30).cyl(.0135, .03, M.zinc, .474, 0, 0, 'x', 16); },
    bootO(k) { boot(k, [[.0335, .044], [.036, .048], [.036, .056], [.033, .06], [.034, .066], [.0275, .073], [.029, .08], [.022, .087], [.0235, .094], [.0165, .102], [.0165, .112], [.0135, .113]]); k.cyl(.0368, .006, M.zinc, .052, 0, 0, 'x', 30); },
    bootI(k) { boot(k, [[.0135, .334], [.0165, .335], [.0165, .345], [.0245, .354], [.0225, .362], [.031, .37], [.0285, .378], [.0365, .386], [.034, .393], [.0385, .401], [.0385, .416], [.036, .418]]); k.cyl(.0392, .006, M.zinc, .408, 0, 0, 'x', 30); },
  };
  const hubPieces = {
    hubb(k) { k.lathe([[0, -.072], [.024, -.072], [.03, -.069], [.0325, -.066], [.0325, -.055], [.066, -.0545], [.068, -.052], [.068, -.046], [.066, -.044], [.03, -.042], [.024, -.036], [.024, .004], [0, .004]], M.steel, 0, 0, 0, 56).cyl(.009, .011, M.steel, -.0775, 0, 0, 'x', 16); },
    bearing(k) { k.lathe([[.0245, -.037], [.044, -.036], [.047, -.033], [.047, -.003], [.05, -.001], [.05, .008], [.0245, .008], [.0245, -.037]], M.cast, 0, 0, 0, 48).cyl(.0425, .002, M.rubber, -.0375, 0, 0, 'x', 36); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; k.cyl(.0065, .01, M.zinc, -.0015, Math.cos(a) * .056, Math.sin(a) * .056, 'x', 6).rbox(.008, .024, .024, .004, M.cast, .006, Math.cos(a) * .055, Math.sin(a) * .055, a); } },
  };
  const whole = set => k => { for (const f of Object.values(set)) f(k); };
  const models = {
    ...strutPieces, ...armPieces, ...shaftPieces, ...hubPieces, arm: whole(armPieces), shaft: k => { whole(shaftPieces)(k); for (const [x, y] of [[.052, .0385], [.408, .0405]]) k.cyl(.0038, .006, M.zinc, x, y, 0, 'y', 6); },
    strut(k) { const g = new Kit(); for (const f of Object.values(strutPieces)) f(g); g.cyl(.011, .009, M.zinc, 0, .4985, 0, 'y', 6); const o = new THREE.Matrix4().makeRotationZ(STRUT_TILT).setPosition(...STRUT_AT); for (const [mat, a] of g.m) for (const q of a) k.add(q.applyMatrix4(o), mat); k.rbox(.03, .024, .008, .002, M.damper, .098, .13, -.046, 0, .5, 0).cyl(.006, .012, M.damper, .112, .13, -.055, 'x', 12); },
    topnut(k) { nutX(k, .0072, .0062, .004); }, bnut(k) { nutX(k, .0112, .0085, .004); }, linku(k) { nutX(k, .0082, .007, .004); }, linkl(k) { nutX(k, .0082, .007, .004); }, tnut(k) { nutX(k, .0088, .008, .005); }, rlku(k) { nutX(k, .0078, .0068, .004); }, rlkl(k) { nutX(k, .0078, .0068, .004); },
    bjnut(k) { bolt(k, .0085, .007, .05); }, abolt(k) { bolt(k, .0098, .008, .07); }, jam(k) { bolt(k, .0065, .0055, .026); }, irnut(k) { bolt(k, .0065, .0055, .026); }, rbolt(k) { bolt(k, .0085, .007, .05); }, colbolt(k) { bolt(k, .0065, .0055, .028); }, swbolt(k) { bolt(k, .0068, .0055, .03); }, sfbolt(k) { bolt(k, .0112, .009, .06); },
    shbolt(k) { bolt(k, .0095, .008, .05); }, shtop(k) { bolt(k, .0075, .0065, .024); }, rlo(k) { bolt(k, .0095, .008, .056); }, rli(k) { bolt(k, .0095, .008, .056); }, flo(k) { bolt(k, .009, .0075, .048); }, fli(k) { bolt(k, .009, .0075, .048); }, uo(k) { bolt(k, .009, .0075, .048); }, ui(k) { bolt(k, .009, .0075, .048); }, bbolt(k) { bolt(k, .0085, .007, .036); }, rbb(k) { bolt(k, .0068, .0055, .03); }, rsf(k) { bolt(k, .0112, .009, .06); },
    bclampO(k) { bolt(k, .0048, .004, .012); }, bclampI(k) { bolt(k, .0048, .004, .012); },
    knuckle(k) { knuckleCore(k, 0); // strut clamp, ball joint boss, caliper carrier, tie rod arm
      k.rbox(.026, .12, .044, .008, M.cast, .034, .085, -.012, 0, 0, -.16).rbox(.03, .06, .036, .008, M.cast, .03, -.062, 0).cyl(.0175, .03, M.cast, .03, -.1, 0, 'y', 22).rbox(.02, .022, .1, .006, M.cast, .047, -.042, -.075, .0, -.12, 0).cyl(.0145, .02, M.cast, .06, -.045, -.12, 'y', 20); },
    link(k) { k.tube([[.142, -.094, -.055], [.139, .124, -.055]], .0052, M.damper, 4, 10).cyl(.0125, .016, M.damper, .145, -.1, -.055, 'x', 20).cyl(.0125, .016, M.damper, .136, .13, -.055, 'x', 20).cyl(.0112, .009, M.rubber, .156, -.1, -.055, 'x', 18).cyl(.0112, .009, M.rubber, .126, .13, -.055, 'x', 18).cyl(.005, .024, M.zinc, .172, -.1, -.055, 'x', 12); },
    tieend(k) { k.cyl(.0145, .02, M.cast, .06, -.022, -.12, 'y', 22).cyl(.0135, .011, M.rubber, .06, -.0365, -.12, 'y', 20, .009).cyl(.0058, .046, M.zinc, .06, -.058, -.12, 'y', 12).tube([[.066, -.024, -.121], [.1, -.044, -.126], [.14, -.055, -.1325], [.185, -.056, -.1405]], .0088, M.cast, 16, 12).rbox(.028, .024, .024, .004, M.cast, .16, -.0555, -.1355, 0, .17, 0); },
    tiein(k) { k.tube([[.165, -.056, -.1375], [.3, -.058, -.17], [.345, -.059, -.186]], .0066, M.steel, 10, 12).cyl(.0155, .03, M.cast, .4, -.06, -.2055, 'x', 22); const n = 7; for (let i = 0; i < n; i++) k.add(new THREE.TorusGeometry(.0175 - i * .0009, .0042, 8, 20), M.rubber, .384 - i * .0078, -.0597, -.2 + i * .0024, 0, PI / 2 - .25, 0); k.cyl(.0135, .055, M.rubber, .36, -.0595, -.1925, 'x', 20); },
    rack(k) { // housing, pinion tower and mounting ears, car frame
      k.cyl(.0235, .66, M.alu, 0, .262, -1.52, 'x', 30).cyl(.0275, .04, M.alu, -.31, .262, -1.52, 'x', 26).cyl(.0275, .04, M.alu, .31, .262, -1.52, 'x', 26).cyl(.0125, .74, M.rod, 0, .262, -1.52, 'x', 18).cyl(.03, .07, M.alu, -.24, .284, -1.52, 'y', 26, .024).cyl(.0125, .05, M.steel, -.24, .335, -1.52, 'y', 16).rbox(.034, .034, .034, .005, M.cast, -.24, .32, -1.532).cyl(.036, .1, M.damper, .1, .272, -1.52, 'x', 28).rbox(.05, .03, .05, .006, M.dark, .1, .306, -1.52);
      for (const s of [-1, 1]) k.rbox(.042, .02, .046, .005, M.alu, s * .2, .238, -1.547).cyl(.012, .022, M.rubber, s * .2, .238, -1.555, 'y', 18);
    },
    swaybar(k) { k.tube([[-.612, .2224, -1.345], [-.6, .2224, -1.4], [-.555, .223, -1.56], [-.5, .225, -1.632], [-.42, .225, -1.64], [0, .225, -1.64], [.42, .225, -1.64], [.5, .225, -1.632], [.555, .223, -1.56], [.6, .2224, -1.4], [.612, .2224, -1.345]], .0105, M.damper, 90, 12); for (const s of [-1, 1]) k.rbox(.008, .028, .034, .003, M.damper, s * .612, .2224, -1.345); },
    swbush(k) { k.rbox(.034, .036, .036, .01, M.rubber, 0, .002, 0).rbox(.03, .006, .086, .002, M.cast, 0, -.0165, 0).rbox(.03, .03, .005, .002, M.cast, 0, 0, .02).rbox(.03, .03, .005, .002, M.cast, 0, 0, -.02); },
    subframe(k) { // twin side rails, rear beam, slim front beam, arm brackets
      for (const s of [-1, 1]) { k.tube([[s * .37, .223, -1.735], [s * .37, .217, -1.6], [s * .368, .213, -1.4], [s * .36, .213, -1.2], [s * .33, .215, -1.1]], .024, M.frame, 30, 12); k.rbox(.07, .02, .07, .006, M.frame, s * .37, .204, -1.7).rbox(.09, .02, .08, .006, M.frame, s * .29, .204, -1.13); for (const z of [-1.418, -1.362]) k.rbox(.056, .048, .007, .003, M.frame, s * .412, .206, z); k.rbox(.07, .008, .062, .003, M.frame, s * .41, .2305, -1.16).rbox(.055, .012, .05, .004, M.frame, s * .2, .2265, -1.57).rbox(.05, .012, .1, .004, M.frame, s * .27, .25, -1.64); }
      k.rbox(.68, .034, .11, .012, M.frame, 0, .222, -1.11).rbox(.72, .02, .034, .008, M.frame, 0, .214, -1.59).rbox(.4, .012, .05, .005, M.frame, 0, .243, -1.11);
    },
    rshock(k) { k.cyl(.0215, .2, M.damper, .1, .045, -.15, 'y', 26).cyl(.0098, .2, M.rod, .1, .22, -.15, 'y', 18).cyl(.0275, .1, M.damper, .1, .2, -.15, 'y', 24, .025).rbox(.09, .01, .04, .004, M.cast, .1, .328, -.15).cyl(.022, .02, M.rubber, .1, .312, -.15, 'y', 22); k.cyl(.0175, .03, M.cast, .1, -.07, -.15, 'x', 22).cyl(.013, .034, M.rubber, .1, -.07, -.15, 'x', 18); },
    rspring(k) { coil(k, .047, -.072, .2, 5.4, .0062, .21, .1); k.cyl(.05, .008, M.rubber, .21, -.074, .1, 'y', 26).cyl(.05, .008, M.rubber, .21, .13, .1, 'y', 26); },
    rlarm(k) { // origin at the inner bushing: the arm hinges down when its outer bolt is out
      k.rbox(.33, .012, .066, .004, M.frame, -.172, -.006, 0); for (const z of [-.031, .031]) k.rbox(.33, .034, .006, .002, M.frame, -.172, .004, z); k.cyl(.052, .008, M.frame, -.19, .003, 0, 'y', 28); eye(k, 0, 0, 0, 'z', .02, .044); eye(k, -.345, 0, 0, 'z', .02, .044); },
    flarm(k) { k.tube([[.075, -.08, -.09], [.22, -.084, -.09], [.36, -.08, -.09]], .0115, M.frame, 10, 12); eye(k, .055, -.08, -.09, 'z', .019, .036); eye(k, .38, -.08, -.09, 'z', .019, .036); },
    uarm(k) { k.tube([[.075, .102, 0], [.18, .122, 0], [.28, .112, 0], [.342, .088, 0]], .0125, M.frame, 16, 12); eye(k, .055, .1, 0, 'z', .019, .036); eye(k, .36, .085, 0, 'z', .019, .036); },
    blade(k) { knuckleCore(k, 2); // rear carrier with arm clevises, and the long flat control blade running forward
      k.rbox(.024, .1, .05, .006, M.cast, .036, .06, 0).rbox(.024, .07, .16, .006, M.cast, .036, -.05, .015); for (const [y, z, w] of [[.1, 0, .046], [-.08, -.09, .046], [-.09, .1, .058]]) for (const s of [-1, 1]) k.rbox(.036, .036, .006, .003, M.cast, .054, y, z + s * w / 2);
      k.rbox(.007, .062, .37, .003, M.frame, .072, -.03, -.255, 0, -.06, 0).rbox(.012, .05, .05, .004, M.cast, .088, -.065, -.15).rbox(.012, .04, .04, .004, M.frame, .088, .04, .172).rbox(.009, .013, .13, .003, M.cast, .0895, .045, .1).rbox(.05, .013, .012, .003, M.cast, .068, .045, .038).cyl(.03, .046, M.cast, .1, -.045, -.445, 'x', 28).cyl(.022, .052, M.rubber, .1, -.045, -.445, 'x', 24).rbox(.05, .01, .126, .004, M.frame, .1, -.09, -.445).rbox(.05, .05, .02, .004, M.frame, .1, -.07, -.445); },
    rlink(k) { k.tube([[.13, .04, .18], [.146, -.08, .18]], .0046, M.damper, 4, 10).cyl(.0105, .014, M.damper, .126, .045, .18, 'x', 18).cyl(.0105, .014, M.damper, .146, -.085, .18, 'x', 18).cyl(.0045, .034, M.zinc, .11, .045, .18, 'x', 12).cyl(.0045, .02, M.zinc, .16, -.085, .18, 'x', 12); },
    rbar(k) { k.tube([[-.632, .2374, 1.673], [-.59, .2374, 1.69], [-.52, .236, 1.708], [-.4, .235, 1.71], [0, .235, 1.71], [.4, .235, 1.71], [.52, .236, 1.708], [.59, .2374, 1.69], [.632, .2374, 1.673]], .0088, M.damper, 70, 12); for (const s of [-1, 1]) k.rbox(.007, .024, .03, .002, M.damper, s * .63, .2374, 1.673); },
    rbush(k) { k.rbox(.03, .032, .032, .009, M.rubber, 0, .002, 0).rbox(.028, .006, .084, .002, M.cast, 0, -.0145, 0).rbox(.028, .026, .005, .002, M.cast, 0, 0, .018).rbox(.028, .026, .005, .002, M.cast, 0, 0, -.018); },
    rsub(k) { k.tube([[-.36, .26, 1.5], [-.2, .285, 1.5], [0, .29, 1.5], [.2, .285, 1.5], [.36, .26, 1.5]], .032, M.frame, 40, 14).rbox(.52, .024, .08, .008, M.frame, 0, .262, 1.66); for (const s of [-1, 1]) { k.rbox(.07, .022, .24, .008, M.frame, s * .32, .216, 1.5).rbox(.05, .06, .08, .006, M.frame, s * .33, .245, 1.5).rbox(.05, .02, .1, .004, M.frame, s * .25, .262, 1.71); for (const [x, y, z, w] of [[.387, .2324, 1.593, .058], [.407, .2424, 1.403, .046], [.427, .4074, 1.493, .046]]) for (const q of [-1, 1]) k.rbox(.044, .04, .006, .003, M.frame, s * x, y, z + q * w / 2); k.tube([[s * .34, .27, 1.5], [s * .4, .33, 1.5], [s * .425, .385, 1.49]], .014, M.frame, 10, 10); } },
  };
  function knuckleCore(k, c) { // bearing carrier with lugs for the caliper bracket, dust shield and speed sensor
    k.lathe([[.052, .0105], [.06, .012], [.061, .02], [.055, .034], [.04, .04], [.034, .036], [.034, .0105]], M.cast, 0, 0, 0, 40);
    for (const y of bracketBolts(c)) k.rbox(.02, .03, .05, .006, M.cast, .0395, y * .9, .07, -y * 4).cyl(.0145, .0195, M.cast, .0397, y, .085, 'x', 24);
    for (const [y, z] of SHIELD_BOLTS) k.cyl(.009, .018, M.cast, .0188, y, z, 'x', 20).rbox(.014, .04, .016, .004, M.cast, .021, y * .82, z * .82, Math.atan2(z, y));
    k.rbox(.024, .03, .052, .005, M.cast, .033, .045, -.078);
  }
  void TYPES; return models;
}
