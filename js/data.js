// Game data only: no meshes here. Every removable part is described by this table.
export const CORNERS = ['Front left', 'Front right', 'Rear left', 'Rear right'];
// Corner frame origin (wheel centre) on the car, metres. The front of the car points to -z.
export const CORNER_POS = [[-.787, .3224, -1.29], [.787, .3224, -1.29], [-.787, .3224, 1.493], [.787, .3224, 1.493]];
// Lug positions [y, z] measured from the wheel model itself.
export const LUGS = [[.043, -.031], [.032, .040], [-.040, .032], [-.029, -.040]];
export const REGIONS = { front: 'Front axle', rear: 'Rear axle', comp: 'Spring compressor', press: 'Bench press', lift: 'Vehicle lift' };
// The lift rests on one of its safety locks. Heights are fractions of the full travel: what you can do from where.
export const LIFT = { locks: 7, wheel: 2 / 7, under: 4 / 7, walk: 6 / 7, bay: 2 / 7 };

const UPW = [0, 1, 0], DOWN = [0, -1, 0], IN = [1, 0, 0], OUT = [-1, 0, 0], BACK = [0, 0, 1], FWD = [0, 0, -1];
// Fastener: axis = the way the tool pushes, handle = where the tool handle hangs, head = how far the head stands proud,
// travel = thread length, socket = scale of the socket that fits it.
const F = (name, torque, axis, handle, o = {}) => ({ name, price: 0, fastener: true, tool: 'ratchet', torque, axis, handle, head: .009, travel: .03, socket: .82, blockedBy: ['wheel'], ...o });
// Part: pull = the way it comes off (host frame), pts = where hands take hold (part frame), group = shelf in the store.
const P = (name, price, group, blockedBy, o = {}) => ({ name, price, group, tool: 'hand', anim: 'pull', mount: [0, 0, 0], blockedBy, pull: [-.3, -.05, 0], ...o });
const UNDER = { blockedBy: [] };

export const TYPES = {
  // wheels and brakes
  wheel:   P('Wheel', 180, 'Wheels', LUGS.map((_, i) => 'nut' + i), { anim: 'wheel' }),
  caliper: P('Brake caliper', 140, 'Brakes', ['wheel', 'cbolt0', 'cbolt1'], { anim: 'caliper' }),
  padO:    P('Outer brake pad', 45, 'Brakes', ['caliper'], { pull: [-.1, .02, .1], pts: [[-.05, 0, .125]] }),
  padI:    P('Inner brake pad', 45, 'Brakes', ['caliper'], { pull: [.0, .03, .16], pts: [[.005, 0, .125]] }),
  gpin:    P('Caliper guide pin', 14, 'Brakes', ['caliper'], { pull: [.1, 0, .03], pts: [[.03, 0, 0]], small: true, axis: OUT, head: .003 }),
  bracket: P('Caliper bracket', 65, 'Brakes', ['brbolt0', 'brbolt1', 'padI', 'padO', 'gpin0', 'gpin1'], { pull: [-.06, 0, .16], pts: [[0, .09, .125], [0, -.09, .125]] }),
  rotor:   P('Brake rotor', 120, 'Brakes', ['bracket'], { anim: 'rotor' }),
  shield:  P('Brake dust shield', 32, 'Brakes', ['hub', 'dsbolt0', 'dsbolt1', 'dsbolt2'], { pull: [-.3, -.05, 0], pts: [[.01, .1, -.03], [.01, -.1, -.03]] }),
  abs:     P('ABS wheel speed sensor', 48, 'Brakes', ['absbolt0'], { pull: [.12, -.1, -.03], pts: [[.06, .045, -.073]] }),
  hose:    P('Brake hose', 38, 'Brakes', ['banjo0', 'hfit0'], { pull: [-.05, -.2, .05], pts: [[.18, .02, .15]] }),
  line:    P('Brake line', 42, 'Brakes', ['hfit0'], { pull: [0, -.26, 0] }),
  hub:     P('Hub and bearing', 210, 'Suspension', ['rotor', 'axle0'], { anim: 'hub' }),
  nut:     F('Lug nut', 110, IN, [0, -1, .3], { tool: 'impact', blockedBy: [], head: .018, travel: .026, socket: 1 }),
  brbolt:  F('Caliper bracket bolt', 133, OUT, [0, -.8, -.6], { where: 'behind the brake, swipe round and under', blockedBy: ['caliper'], head: .01, travel: .034, socket: .95 }),
  dsbolt:  F('Dust shield bolt', 9, IN, [0, -1, .3], { blockedBy: ['rotor'], head: .006, travel: .014, socket: .62 }),
  absbolt: F('ABS sensor bolt', 6, OUT, [0, -.6, -.8], { where: 'on the back of the knuckle', head: .006, travel: .018, socket: .62 }),
  banjo:   F('Banjo bolt', 35, OUT, [0, -1, -.35], { where: 'on the back of the caliper', head: .01, travel: .024, socket: .9, wet: true }),
  hfit:    F('Hose to line fitting', 14, UPW, [-.3, 0, 1], { tool: 'flare', captive: 'line', head: .006, travel: .018, wet: true }),
  bleed:   { name: 'Bleeder screw', price: 0, control: true, small: true, axis: OUT, head: .02, tool: 'bleed', blockedBy: ['wheel'] },
  piston:  { name: 'Caliper piston', price: 0, control: true, tool: 'piston', blockedBy: [] },
  cbolt:   F('Caliper bolt', 35, OUT, [0, -.75, -.65], { where: 'behind the brake, swipe round and under', travel: .034 }),
  axle:    F('Axle nut', 230, IN, [0, -1, .35], { blockedBy: ['wheel', 'rotor'], head: .014, travel: .024, socket: 1.32 }),
  // front suspension: MacPherson strut
  strut:   P('Front strut assembly', 320, 'Suspension', ['wheel', 'caliper', 'sbolt0', 'sbolt1', 'linku0', 'topnut0', 'topnut1', 'topnut2'], { anim: 'strut' }),
  sbolt:   F('Strut pinch bolt', 80, BACK, [-1, -.25, 0], { head: .008, travel: .055, socket: .8 }),
  topnut:  F('Strut top nut', 25, DOWN, [-.2, 0, -1], { where: 'under the hood, on the strut tower', blockedBy: [], needsOpen: 'hood', head: .007, travel: .02, socket: .72 }),
  knuckle: P('Steering knuckle', 160, 'Suspension', ['hub', 'shield', 'abs', 'sbolt0', 'sbolt1', 'bjnut0', 'tnut0'], { pull: [-.32, -.06, 0], pts: [[.03, .06, .1], [.03, -.03, -.09]] }),
  arm:     P('Lower control arm', 150, 'Suspension', ['bjnut0', 'abolt0', 'abolt1'], { pull: [0, -.28, 0], pts: [[.06, -.14, 0], [.32, -.12, .1]] }),
  bjnut:   F('Ball joint pinch bolt', 60, BACK, [-.4, -1, 0], { travel: .045 }),
  abolt:   F('Control arm bolt', 120, BACK, [0, -1, 0], { head: .01, travel: .05, socket: .95 }),
  link:    P('Sway bar link', 35, 'Suspension', ['linku0', 'linkl0'], { pull: [0, -.2, -.05], pts: [[.14, .02, -.055]] }),
  linku:   F('Sway bar link upper nut', 45, OUT, [0, -.9, -.45], { where: 'behind the strut, look from underneath', travel: .022, socket: .78 }),
  linkl:   F('Sway bar link lower nut', 45, OUT, [0, -.9, -.45], { travel: .022, socket: .78 }),
  shaft:   P('CV axle', 230, 'Drive', ['axle0', 'hub', 'bjnut0'], { pull: [.02, -.26, .0], pts: [[.12, 0, 0], [.34, 0, 0]] }),
  // steering
  tieend:  P('Outer tie rod', 45, 'Steering', ['tnut0', 'jam0'], { pull: [0, -.22, -.04], pts: [[.1, -.055, -.13]] }),
  tnut:    F('Tie rod end nut', 48, UPW, [0, 0, -1], { travel: .02 }),
  jam:     F('Tie rod clamp bolt', 40, UPW, [0, 0, -1], { travel: .024, socket: .72 }),
  tiein:   P('Inner tie rod', 55, 'Steering', ['tieend', 'irnut0'], { pull: [-.05, -.2, -.05], pts: [[.3, -.06, -.18]] }),
  irnut:   F('Inner tie rod lock bolt', 80, UPW, [0, 0, -1], { travel: .024, socket: .72 }),
  rack:    P('Steering rack', 540, 'Steering', ['rbolt0', 'rbolt1', 'colbolt0', '0:tiein', '1:tiein'], { pull: [0, -.3, 0], pts: [[-.2, .262, -1.52], [.2, .262, -1.52]] }),
  rbolt:   F('Steering rack bolt', 90, UPW, [0, 0, 1], { ...UNDER, travel: .045 }),
  colbolt: F('Steering shaft pinch bolt', 28, BACK, [0, -1, 0], { ...UNDER, travel: .024, socket: .72 }),
  // front crossmember and sway bar
  swaybar: P('Front sway bar', 130, 'Suspension', ['swbush0', 'swbush1', '0:linkl0', '1:linkl0'], { pull: [0, -.28, -.05], pts: [[-.25, .225, -1.64], [.25, .225, -1.64]] }),
  swbush:  P('Front sway bar bushing', 18, 'Suspension', [], { pull: [0, -.16, 0], pts: [[0, 0, 0]] }),
  swbolt:  F('Sway bar bushing bolt', 50, UPW, [0, 0, -1], { ...UNDER, travel: .026, socket: .72 }),
  subframe: P('Front subframe', 390, 'Suspension', ['sfbolt0', 'sfbolt1', 'sfbolt2', 'sfbolt3', 'rack', 'swaybar', '0:arm', '1:arm'], { pull: [0, -.32, 0], pts: [[-.37, .2, -1.4], [.37, .2, -1.4]] }),
  sfbolt:  F('Subframe bolt', 142, UPW, [1, 0, 0], { ...UNDER, head: .011, travel: .05, socket: 1.05 }),
  // rear suspension: control blade multilink, coil spring and shock mounted separately
  rshock:  P('Rear shock absorber', 85, 'Suspension', ['shbolt0', 'shtop0', 'shtop1'], { pull: [-.3, -.12, 0], pts: [[.1, .06, -.15], [.1, .2, -.15]] }),
  shbolt:  F('Rear shock lower bolt', 115, IN, [0, -1, .2], { head: .01, travel: .04, socket: .95 }),
  shtop:   F('Rear shock top bolt', 25, UPW, [-1, 0, 0], { travel: .024 }),
  rspring: P('Rear coil spring', 75, 'Suspension', ['wheel', 'rlo0'], { pull: [-.02, -.3, .02], pts: [[.21, .02, .1]] }),
  rlarm:   P('Rear lower arm', 110, 'Suspension', ['rlo0', 'rli0', 'rspring'], { pull: [0, -.24, 0], pts: [[-.28, 0, 0], [-.06, 0, 0]] }),
  rlo:     F('Rear lower arm outer bolt', 110, FWD, [0, -1, 0], { head: .01, travel: .05, socket: .95 }),
  rli:     F('Rear lower arm inner bolt', 90, FWD, [0, -1, 0], { head: .01, travel: .05, socket: .95 }),
  flarm:   P('Rear front lateral arm', 70, 'Suspension', ['flo0', 'fli0'], { pull: [0, -.24, 0], pts: [[.12, -.08, -.09], [.3, -.08, -.09]] }),
  flo:     F('Lateral arm outer bolt', 110, BACK, [0, -1, 0], { head: .01, travel: .045 }),
  fli:     F('Lateral arm inner bolt', 90, BACK, [0, -1, 0], { head: .01, travel: .045 }),
  uarm:    P('Rear upper arm', 80, 'Suspension', ['uo0', 'ui0'], { pull: [0, -.26, 0], pts: [[.12, .1, 0], [.28, .09, 0]] }),
  uo:      F('Upper arm outer bolt', 110, BACK, [0, -1, 0], { head: .01, travel: .045 }),
  ui:      F('Upper arm inner bolt', 90, BACK, [0, -1, 0], { head: .01, travel: .045 }),
  blade:   P('Control blade and rear knuckle', 190, 'Suspension', ['hub', 'shield', 'abs', 'bbolt0', 'bbolt1', 'uo0', 'flo0', 'rlo0', 'shbolt0', 'rlku0'], { pull: [-.3, -.1, 0], pts: [[.06, -.02, -.3], [.05, 0, 0]] }),
  bbolt:   F('Control blade bolt', 105, UPW, [0, 0, 1], { travel: .034 }),
  rlink:   P('Rear sway bar link', 30, 'Suspension', ['rlku0', 'rlkl0'], { pull: [0, -.2, .05], pts: [[.15, -.02, .18]] }),
  rlku:    F('Rear link upper nut', 40, OUT, [0, -1, 0], { travel: .02, socket: .75 }),
  rlkl:    F('Rear link lower nut', 40, OUT, [0, -1, 0], { travel: .02, socket: .75 }),
  rbar:    P('Rear sway bar', 110, 'Suspension', ['rbush0', 'rbush1', '2:rlkl0', '3:rlkl0'], { pull: [0, -.28, .05], pts: [[-.25, .235, 1.71], [.25, .235, 1.71]] }),
  rbush:   P('Rear sway bar bushing', 16, 'Suspension', [], { pull: [0, -.16, 0], pts: [[0, 0, 0]] }),
  rbb:     F('Rear bushing bolt', 50, UPW, [0, 0, 1], { ...UNDER, travel: .026, socket: .72 }),
  rsub:    P('Rear crossmember', 360, 'Suspension', ['rsf0', 'rsf1', 'rsf2', 'rsf3', 'rbar', '2:rlarm', '3:rlarm', '2:flarm', '3:flarm', '2:uarm', '3:uarm'], { pull: [0, -.32, 0], pts: [[-.3, .24, 1.5], [.3, .24, 1.5]] }),
  rsf:     F('Rear crossmember bolt', 115, UPW, [1, 0, 0], { ...UNDER, head: .011, travel: .05, socket: 1.05 }),
  // brake hydraulics under the hood
  booster: P('Brake booster', 190, 'Brakes', ['bsnut0', 'bsnut1', 'master'], { needsOpen: 'hood', pull: [0, .3, -.12], pts: [[-.5, .8, -1.0], [-.3, .8, -1.0]] }),
  bsnut:   F('Brake booster nut', 24, BACK, [-.7, .7, -.2], { blockedBy: [], needsOpen: 'hood', head: .008, travel: .016, socket: .8 }),
  master:  P('Brake master cylinder', 145, 'Brakes', ['mcnut0', 'mcnut1', 'mfit0', 'mfit1', 'resv'], { needsOpen: 'hood', pull: [0, .26, -.1], pts: [[-.4, .79, -1.14]] }),
  mcnut:   F('Master cylinder nut', 25, BACK, [-.7, .7, -.2], { blockedBy: ['resv'], needsOpen: 'hood', head: .008, travel: .016, socket: .8 }),
  resv:    P('Brake fluid reservoir', 44, 'Brakes', [], { needsOpen: 'hood', pull: [0, .24, -.06], pts: [[-.445, .865, -1.12], [-.355, .865, -1.12]] }),
  rcap:    { name: 'Reservoir cap', price: 0, control: true, tool: 'hand', blockedBy: [], needsOpen: 'hood' },
  mline:   P('Master cylinder lines', 36, 'Brakes', ['mfit0', 'mfit1', 'mafit0', 'mafit1'], { needsOpen: 'hood', pull: [0, .22, 0], pts: [[-.46, .715, -1.37]] }),
  mfit:    F('Master cylinder fitting', 14, IN, [0, 1, -.35], { tool: 'flare', captive: 'mline', blockedBy: [], needsOpen: 'hood', head: .006, travel: .018, wet: true }),
  mafit:   F('ABS inlet fitting', 14, DOWN, [-.4, 0, -1], { tool: 'flare', captive: 'mline', blockedBy: [], needsOpen: 'hood', head: .006, travel: .018, wet: true }),
  absmod:  P('ABS module', 420, 'Brakes', ['ambolt0', 'ambolt1', 'lfit0', 'lfit1', 'lfit2', 'lfit3', 'mafit0', 'mafit1'], { needsOpen: 'hood', pull: [0, .26, -.05], pts: [[-.48, .6, -1.42], [-.39, .6, -1.42]] }),
  ambolt:  F('ABS module bolt', 10, BACK, [0, 1, -.15], { blockedBy: [], needsOpen: 'hood', head: .007, travel: .018, socket: .72 }),
  lfit:    F('ABS outlet fitting', 14, DOWN, [-.4, 0, -1], { tool: 'flare', captive: 'line', blockedBy: [], needsOpen: 'hood', head: .006, travel: .018, wet: true }),
  bfluid:  { name: 'Brake fluid DOT 4', price: 14, group: 'Fluids', fluid: true, blockedBy: [] },
  // electrical
  battery: P('Battery', 130, 'Electrical', ['clamp0'], { anim: 'battery', needsOpen: 'hood' }),
  clamp:   F('Battery clamp bolt', 10, DOWN, [-.25, 0, -1], { blockedBy: [], needsOpen: 'hood', socket: .8 }),
  // vehicle lift: the controls on its power unit
  raise:   { name: 'Raise button', price: 0, control: true, machine: true, tool: 'hand', blockedBy: [] },
  lower:   { name: 'Lowering lever', price: 0, control: true, machine: true, tool: 'hand', blockedBy: [] },
  locks:   { name: 'Safety lock release', price: 0, control: true, machine: true, tool: 'hand', blockedBy: [] },
  // spring compressor: the strut comes apart here. The damper sits in the lower clamp and carries the rest.
  damper:  P('Front shock absorber', 110, 'Strut parts', ['spring'], { base: 'strut', pull: [0, .12, .3], pts: [[-.03, .1, 0], [.03, .3, 0]] }),
  spring:  P('Front coil spring', 70, 'Strut parts', ['mount'], { pull: [0, .36, .05], pts: [[-.066, .3, 0], [.066, .3, 0]] }),
  mount:   P('Upper strut mount and bearing', 45, 'Strut parts', ['bnut0'], { pull: [0, .16, .05], pts: [[-.055, .475, 0], [.055, .475, 0]] }),
  bnut:    F('Strut centre nut', 60, DOWN, [1, 0, .35], { blockedBy: [], head: .01, travel: .024, socket: .95 }),
  crank:   { name: 'Compressor crank', price: 0, control: true, tool: 'hand', blockedBy: [] },
  // bench press: pressed-in parts of the control arm, hub and CV axle
  armb:    P('Control arm body', 0, '', [], { base: 'arm', pull: [0, .1, .25], pts: [[.06, -.14, 0], [.3, -.12, .1]] }),
  bushF:   P('Control arm front bushing', 22, 'Press-in parts', [], { press: true, axis: [0, 0, 1], at: [.36, -.12, -.1] }),
  bushR:   P('Control arm rear bushing', 24, 'Press-in parts', [], { press: true, axis: [0, 1, 0], at: [.36, -.12, .13] }),
  ball:    P('Ball joint', 38, 'Press-in parts', [], { press: true, axis: [0, 1, 0], at: [.03, -.128, 0] }),
  hubb:    P('Hub flange', 0, '', [], { base: 'hub', pull: [0, .1, .25], pts: [[-.05, .05, .02], [-.05, -.05, .02]] }),
  bearing: P('Wheel bearing', 65, 'Press-in parts', [], { press: true, axis: [-1, 0, 0], at: [-.018, 0, 0] }),
  shaftb:  P('CV axle shaft', 0, '', [], { base: 'shaft', pull: [0, .12, .25], pts: [[.14, 0, 0], [.32, 0, 0]] }),
  bootO:   P('Outer CV boot', 20, 'Press-in parts', ['bclampO0'], { pull: [.14, .1, .12], pts: [[.07, 0, 0]] }),
  bootI:   P('Inner CV boot', 20, 'Press-in parts', ['bclampI0'], { pull: [-.14, .1, .12], pts: [[.39, 0, 0]] }),
  bclampO: F('Outer boot clamp screw', 6, DOWN, [1, 0, .4], { blockedBy: [], head: .006, travel: .014, socket: .55 }),
  bclampI: F('Inner boot clamp screw', 6, DOWN, [1, 0, .4], { blockedBy: [], head: .006, travel: .014, socket: .55 }),
};
/** Assemblies that come apart at a station. own = the wear entry of the piece that stays in the clamp. */
export const ASSEMBLIES = {
  strut: { region: 'comp', base: 'comp:damper', own: 'damper', bare: true, subs: { spring: 'comp:spring', mount: 'comp:mount' }, fast: ['comp:bnut0'] },
  arm: { region: 'press', base: 'press:armb', own: 'body', subs: { bushF: 'press:bushF', bushR: 'press:bushR', ball: 'press:ball' }, fast: [] },
  hub: { region: 'press', base: 'press:hubb', own: 'body', subs: { bearing: 'press:bearing' }, fast: [] },
  shaft: { region: 'press', base: 'press:shaftb', own: 'body', subs: { bootO: 'press:bootO', bootI: 'press:bootI' }, fast: ['press:bclampO0', 'press:bclampI0'] },
};
export const subKeys = t => [ASSEMBLIES[t].own, ...Object.keys(ASSEMBLIES[t].subs)];
export const SUBNAME = { body: 'metal body' };
for (const k of ['damper', 'spring', 'mount', 'bushF', 'bushR', 'ball', 'bearing', 'bootO', 'bootI']) SUBNAME[k] = TYPES[k].name.toLowerCase();

export const TOOLS = { hand: 'Hands', impact: 'Impact wrench', ratchet: 'Ratchet', torque: 'Torque wrench', inspect: 'Inspect', flare: 'Line wrench', piston: 'Piston press', bleed: 'Vacuum bleeder', fluid: 'Brake fluid', siphon: 'Fluid syringe' };
export const TOOLSETS = [['hand', 'impact', 'ratchet', 'torque', 'inspect'], ['flare', 'piston', 'bleed', 'fluid', 'siphon']];
// [part type, complaint, worn piece of an assembly, axle]. The customer never names the part.
export const JOBS = [
  ['padO', 'A loud squeal when I brake.'], ['rotor', 'The car shudders when I brake.'], ['padI', 'There is a horrible grinding noise when I brake.', null, null, { also: 'rotor' }],
  ['caliper', 'The car pulls to one side when I brake.'], ['gpin', 'One wheel gets very hot, and it smells after a drive.'], ['hose', 'The brakes drag on one side after I let go of the pedal.'], ['abs', 'The ABS light is on.'], ['shield', 'A tinny scraping sound that follows the wheel speed.'],
  ['line', 'There are wet spots under the car and the brake warning light flickers.', null, null, { kind: 'air' }], ['master', 'The brake pedal slowly sinks when I wait at a light.'], ['booster', 'The brake pedal is rock hard and needs both feet.'],
  ['resv', 'The brake pedal feels spongy.', null, null, { kind: 'air' }], ['resv', 'My last shop said the brake fluid is old and full of water.', null, null, { kind: 'fluid' }], ['hub', 'A humming noise that rises with speed.', 'bearing'], ['battery', 'It barely cranks in the morning.'],
  ['strut', 'It clunks and bounces over bumps.', 'damper', 0], ['strut', 'One front corner sits lower than the other, and it bangs over potholes.', 'spring', 0], ['strut', 'The steering creaks and groans when I park.', 'mount', 0],
  ['link', 'There is a quick rattle from the front on rough roads.', null, 0], ['swbush', 'A squeaky, rubbery clunk from the front over speed bumps.'], ['arm', 'It clunks from the front when I brake or pull away.', 'bushF', 0], ['arm', 'The front tires are worn on the inside edge and the car wanders.', 'bushR', 0], ['arm', 'Something knocks in the front when I turn the wheel over a bump.', 'ball', 0],
  ['tieend', 'The steering has play in it, and the front tires wear unevenly.', null, 0], ['tiein', 'The steering feels loose around the center and knocks.', null, 0], ['rack', 'The steering is stiff in one spot and clunks when I turn.'], ['shaft', 'It clicks loudly when I turn and accelerate.', 'bootO', 0], ['shaft', 'The whole car vibrates when I accelerate.', 'body', 0],
  ['rshock', 'The back keeps bouncing after a bump.', null, 1], ['rspring', 'The back sags, even with an empty trunk.', null, 1], ['rlarm', 'The rear tires are wearing unevenly.', null, 1], ['uarm', 'The back end feels nervous in corners.', null, 1], ['rlink', 'A light rattle from the back on rough roads.', null, 1], ['rbush', 'The back squeaks and leans in turns.'],
];
export const PAINTS = [['Sea blue', 0x0c3a78], ['Candy red', 0x7d0a0c], ['Graphite', 0x2b3035], ['Pearl white', 0xd3d5d2], ['Moss green', 0x1d3f2c], ['Silver', 0x8d959b], ['Burnt orange', 0xa63c0a]];

// The front strut leans inwards: strut frame -> corner frame.
export const STRUT_TILT = -.13, STRUT_AT = [.066, .05, -.012];
const st = (x, y, z) => { const c = Math.cos(STRUT_TILT), s = Math.sin(STRUT_TILT); return [x * c - y * s + STRUT_AT[0], x * s + y * c + STRUT_AT[1], z + STRUT_AT[2]]; };
// Where the flexible hose meets the steel line, corner frame.
/** Booster, master cylinder and reservoir are modelled together; this puts them in the open beside the engine. */
export const bracketBolts = c => c < 2 ? [.06, -.06] : [.06, -.034];
export const BAY_SHIFT = [0, -.07, -.13];
export const HOSE_END = c => c < 2 ? [.262, .15, .11] : [.372, .13, .19];
const AXLE_NUTS = [['nut', LUGS.map(([y, z]) => [-.074, y, z])], ['cbolt', [[.0475, .1, .125], [.0475, -.1, .125]]], ['brbolt', [[.0505, .06, .085], [.0505, -.034, .085]]], ['dsbolt', [[.0075, .083, -.018], [.0075, -.05, -.069], [.0075, -.083, .018]]], ['absbolt', [[.0525, .045, -.094]]], ['axle', [[-.0705, 0, 0]]]];
const FRONT_NUTS = [
  ['sbolt', [[.057, .0734, -.0505], [.0627, .117, -.0505]]], ['bjnut', [[.03, -.1, -.026]]], ['abolt', [[.36, -.12, -.132], [.36, -.145, .13]], [{}, { axis: UPW, handle: [0, 0, 1] }]],
  ['linku', [[.121, .13, -.055]]], ['linkl', [[.187, -.1, -.055]]], ['tnut', [[.06, -.079, -.12]]], ['jam', [[.16, -.071, -.1355]]], ['irnut', [[.4, -.076, -.2055]]],
  ['topnut', [0, 1, 2].map(i => st(Math.cos(i * 2.1) * .046, .4885, Math.sin(i * 2.1) * .046)), [0, 1, 2].map(() => ({ region: null, axis: [Math.sin(STRUT_TILT), -Math.cos(STRUT_TILT), 0] }))],
];
const REAR_NUTS = [
  ['shbolt', [[.076, -.07, -.15]]], ['shtop', [[.072, .322, -.15], [.128, .322, -.15]]], ['rlo', [[.055, -.09, .127]]], ['rli', [[.4, -.09, .127]]], ['flo', [[.055, -.08, -.113]]], ['fli', [[.38, -.08, -.113]]],
  ['uo', [[.055, .1, -.024]]], ['ui', [[.36, .085, -.024]]], ['bbolt', [[.1, -.099, -.49], [.1, -.099, -.4]]], ['rlku', [[.112, .045, .18]]], ['rlkl', [[.172, -.085, .18]]],
];
/** All part records: id, type, corner, region (where you stand to work on it), mount, blocking ids, tool. */
export function partList() {
  const out = [], full = (pre, l) => l.map(b => b.includes(':') ? b : pre + b);
  const add = (pre, type, n, mount, o = {}) => { const t = TYPES[type], corner = /^\d/.test(pre) ? +pre[0] : null; out.push({ id: pre + type + (n ?? ''), type, corner, region: corner, mount: [...mount], axis: t.axis, handle: t.handle, blockedBy: full(pre, t.blockedBy), anim: t.anim || 'thread', tool: t.tool, fastener: !!t.fastener, control: !!t.control, station: false, ...o }); };
  CORNERS.forEach((_, c) => {
    const pre = c + ':'; for (const type of c < 2 ? ['strut', 'knuckle', 'arm', 'link', 'shaft', 'tieend', 'tiein'] : ['rshock', 'rspring', 'flarm', 'uarm', 'blade', 'rlink']) add(pre, type, null, [0, 0, 0]);
    if (c > 1) add(pre, 'rlarm', null, [.4, -.09, .1]);
    for (const type of ['shield', 'abs', 'hub', 'rotor', 'bracket', 'padI', 'padO', 'caliper', 'hose', 'wheel']) add(pre, type, null, [0, 0, 0], type === 'hose' ? { pts: [HOSE_END(c).map((v, i) => v + [-.045, -.03, .01][i])] } : {});
    [.1, -.1].forEach((y, i) => add(pre, 'gpin', i, [.0355, y, .125], { blockedBy: [`${c}:caliper`, `${c}:cbolt${i}`] }));
    // carried by the caliper, so they move with it when it hangs on its hook
    const on = { child: `${c}:caliper` }; add(pre, 'banjo', 0, [.0685, -.02, .132], on); add(pre, 'bleed', null, [.062, .04, .132], on); add(pre, 'piston', null, [.012, 0, .126], on);
    { const [x, y, z] = HOSE_END(c); add(pre, 'hfit', 0, [x, y - .0075, z], {}); } add(pre, 'line', null, [0, 0, 0], { car: true, blockedBy: [`${c}:hfit0`, `bay:lfit${c}`], pts: c < 2 ? [[c ? .5 : -.5, .45, -1.19]] : [[c === 2 ? -.375 : .375, .42, 1.6], [c === 2 ? -.4 : .4, .3, 1.1]] });
    for (const [type, at, o] of [...AXLE_NUTS.map(q => q[0] === 'brbolt' ? [q[0], bracketBolts(c).map(y => [.0505, y, .085])] : q), ...(c < 2 ? FRONT_NUTS : REAR_NUTS)]) at.forEach((m, i) => add(pre, type, i, m, o?.[i]));
  });
  const R = r => ({ region: r }), f = R('front'), r = R('rear');
  for (const t of ['subframe', 'rack', 'swaybar']) add('f:', t, null, [0, 0, 0], f);
  [-1, 1].forEach((s, i) => { add('f:', 'swbush', i, [s * .27, .225, -1.64], { ...f, blockedBy: [`f:swbolt${i * 2}`, `f:swbolt${i * 2 + 1}`] }); add('f:', 'rbolt', i, [s * .2, .219, -1.555], f); for (const [j, z] of [[0, -1.668], [1, -1.612]]) add('f:', 'swbolt', i * 2 + j, [s * .27, .206, z], f); for (const [j, z] of [[0, -1.7], [1, -1.13]]) add('f:', 'sfbolt', i * 2 + j, [s * (j ? .29 : .37), .189, z], f); });
  add('f:', 'colbolt', 0, [-.24, .318, -1.5515], f);
  for (const t of ['rsub', 'rbar']) add('r:', t, null, [0, 0, 0], r);
  [-1, 1].forEach((s, i) => { add('r:', 'rbush', i, [s * .25, .235, 1.71], { ...r, blockedBy: [`r:rbb${i * 2}`, `r:rbb${i * 2 + 1}`] }); for (const j of [0, 1]) { add('r:', 'rbb', i * 2 + j, [s * .25, .216, 1.682 + j * .056], r); add('r:', 'rsf', i * 2 + j, [s * .32, .199, 1.42 + j * .16], r); } });
  add('bay:', 'battery', null, [.43, .60, -1.36], R(null)); add('bay:', 'clamp', 0, [.43, .643, -1.446], R(null));
  const E = R(null); for (const t of ['booster', 'master', 'resv', 'mline', 'absmod']) add('bay:', t, null, t === 'mline' ? [0, 0, 0] : t === 'absmod' ? [0, 0, -.1] : BAY_SHIFT, E); add('bay:', 'rcap', null, [-.4, .9, -1.135], { ...E, child: 'bay:resv' });
  [-1, 1].forEach((s, i) => { add('bay:', 'bsnut', i, [-.4 + s * .122, .72, -1.1348], E); add('bay:', 'mcnut', i, [-.4 + s * .042, .72, -1.2055], E); add('bay:', 'mfit', i, [-.4195, .722, -1.258 - i * .048], E); add('bay:', 'mafit', i, [-.435 + s * .012, .6715, -1.492], E); add('bay:', 'ambolt', i, [-.435 + s * .058, .6, -1.5745], E); });
  for (let i = 0; i < 4; i++) add('bay:', 'lfit', i, [-.471 + i * .024, .6715, -1.53], E);
  for (const [t, at] of [['raise', [.142, .215, .06]], ['lower', [.095, .02, .1]], ['locks', [-.158, .03, .035]]]) add('lift:', t, null, at, { region: 'lift', station: true });
  const C = { region: 'comp', station: true }, B = { region: 'press', station: true };
  for (const t of ['damper', 'spring', 'mount']) add('comp:', t, null, [0, 0, 0], C); add('comp:', 'bnut', 0, [0, .4945, 0], C); add('comp:', 'crank', null, [.16, .33, .06], C);
  for (const t of ['armb', 'hubb', 'shaftb', 'bushF', 'bushR', 'ball', 'bearing', 'bootO', 'bootI']) add('press:', t, null, [0, 0, 0], B);
  add('press:', 'bclampO', 0, [.052, .0395, 0], B); add('press:', 'bclampI', 0, [.408, .0415, 0], B);
  // supports: what has to be in place underneath before this part can go back on
  for (const p of out) p.supports = out.filter(q => q.blockedBy.includes(p.id)).map(q => q.id);
  for (const p of out) { if (p.child) p.supports.push(p.child); if (TYPES[p.type].captive) p.carrier = p.supports.find(q => /line$/.test(q)); }
  // parts pressed into, or clamped on, the piece held in the station
  for (const a of Object.values(ASSEMBLIES)) for (const id of [...Object.values(a.subs), ...a.fast]) { const p = out.find(q => q.id === id); p.holder = a.base; if (!p.supports.length) p.supports.push(a.base); }
  return out;
}
