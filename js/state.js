// Career rules and saving. Knows nothing about rendering.
import { CORNERS, TYPES, TOOLS, JOBS, PAINTS, REGIONS, LIFT, ASSEMBLIES, SUBNAME, subKeys, partList } from './data.js';
const KEY = 'wbay2', OLD = 'wbay', LIST = partList(), BY = Object.fromEntries(LIST.map(p => [p.id, p])), rnd = n => Math.random() * n | 0;
const FLUID_TOOLS = ['fluid', 'siphon'], thick = P => Math.min(P.padI, P.padO);
const BASES = Object.fromEntries(Object.entries(ASSEMBLIES).map(([t, a]) => [a.base, { type: t, ...a }])), lowest = sub => Math.min(...Object.values(sub));

export class State {
  constructor() { this.list = LIST; this.by = BY; this.load(); }
  // ---- condition of assemblies: a strut is as good as its worst piece ----
  subOf(type, cond) { return ASSEMBLIES[type] ? Object.fromEntries(subKeys(type).map(k => [k, cond])) : undefined; }
  wear(id, cond, piece) { const s = this.s.parts[id], t = BY[id].type; if (ASSEMBLIES[t]) { s.sub = this.subOf(t, 0); for (const k in s.sub) s.sub[k] = 70 + rnd(28); if (piece) s.sub[piece] = cond; s.cond = lowest(s.sub); } else s.cond = cond; s.seen = false; }
  freshBrake() { return { level: .82 + Math.random() * .15, res: 25 + rnd(30), old: [0, 1, 2, 3].map(() => 25 + rnd(30)), air: [0, 0, 0, 0], cap: true }; }
  freshPart(p) { if (p.station) return { on: p.control, tight: false, cond: 100, seen: true }; const s = { on: true, tight: true, cond: p.fastener ? 100 : 68 + rnd(30), seen: p.fastener }; if (ASSEMBLIES[p.type]) { s.sub = Object.fromEntries(subKeys(p.type).map(k => [k, 68 + rnd(30)])); s.cond = lowest(s.sub); } if (p.type === 'caliper') s.ext = .25; return s; }
  freshParts() { const o = Object.fromEntries(LIST.map(p => [p.id, this.freshPart(p)])); this.seatPistons(o); return o; }
  /** A fitted piston always follows pad wear: thin pads, piston further out. */
  need(c, P = this.s.parts) { return 1 - Math.min(P[c + ':padI'].cond, P[c + ':padO'].cond) / 100; }
  seatPistons(P) { for (let c = 0; c < 4; c++) if (P[c + ':caliper'].on) P[c + ':caliper'].ext = this.need(c, P); }
  newJob() {
    const [type, text, piece, axle, o = {}] = JOBS[rnd(JOBS.length)], list = LIST.filter(p => p.type === type && (axle == null || p.corner == null || (p.corner < 2 ? 0 : 1) === axle)), p = list[rnd(list.length)], B = this.s.brake = this.freshBrake(), P = this.s.parts;
    this.s.job = { part: p.id, text }; if (o.kind) this.s.job.kind = o.kind;
    if (o.kind === 'fluid') { B.res = 92; B.old = [90, 88, 94, 91]; } else if (type !== 'resv') this.wear(p.id, 8 + rnd(25), piece);
    if (o.kind === 'air') { const c = p.corner ?? rnd(4); B.air[c] = .9; B.level = type === 'line' ? .3 : .55; }
    if (o.also) { this.s.job.also = [p.corner + ':' + o.also]; this.wear(this.s.job.also[0], 12 + rnd(20)); }
    if (type === 'caliper') P[p.corner + ':padI'].cond = 45; if (type === 'gpin') P[p.corner + ':padO'].cond = 48; this.seatPistons(P);
  }
  fresh() { this.s = { v: 2, phase: 2, seq: 1, money: 5000, xp: 0, rep: 50, inv: [], parts: this.freshParts(), lift: 0, comp: 0, paint: 0, muted: false, gfx: 'auto', info: true }; this.newJob(); }
  load() {
    let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { }
    if (!s) { try { const o = JSON.parse(localStorage.getItem(OLD)); if (o?.parts && o.job) s = { ...o, v: 2, paint: 1, muted: false, gfx: 'auto', job: { part: o.job.c + ':' + o.job.type, text: o.job.text } }; } catch { } }
    if (!s?.parts || !s.job) return this.fresh();
    s.info ??= true; s.comp ??= 0; s.inv = (s.inv || []).filter(q => TYPES[q.type]?.price || q.type === 'pads'); if (!s.phase) this.migrateSuspension(s); if (s.phase < 2) this.migrateBrakes(s);
    if (!BY[s.job.part]) return this.fresh(); this.s = s; const def = this.freshParts();
    for (const id in def) {
      // parts that older saves never knew: a fastener is there exactly when everything it holds is there
      if (!s.parts[id] && BY[id].fastener && !BY[id].station) { const ok = BY[id].supports.every(q => (s.parts[q] || def[q]).on); def[id].on = def[id].tight = ok; }
      s.parts[id] = { ...def[id], ...s.parts[id] }; const t = BY[id].type; if (ASSEMBLIES[t] && (!s.parts[id].sub || lowest(s.parts[id].sub) !== s.parts[id].cond)) s.parts[id].sub = this.subOf(t, s.parts[id].cond);
    }
    for (const id in s.parts) if (!BY[id]) delete s.parts[id]; for (const q of s.inv) { if (ASSEMBLIES[q.type] && !q.sub) q.sub = this.subOf(q.type, q.cond); q.uid ??= this.uid(); } s.brake ??= this.freshBrake(); for (let c = 0; c < 4; c++) s.parts[c + ':caliper'].ext ??= .25; this.pick = null;
  }
  /** Before the suspension rebuild every corner had the same strut. The rear now has a separate spring and shock. */
  migrateSuspension(s) {
    for (const c of [2, 3]) { const o = s.parts[c + ':strut']; if (!o) continue; for (const t of ['rshock', 'rspring']) s.parts[`${c}:${t}`] = { on: o.on, tight: true, cond: o.cond, seen: !!o.seen }; if (!o.on) { const k = s.inv.findIndex(q => q.type === 'strut'), cond = k >= 0 ? s.inv.splice(k, 1)[0].cond : 60; s.inv.push({ type: 'rshock', cond }, { type: 'rspring', cond }); if (!o.on) s.parts[c + ':rlo0'] = { on: false, tight: false, cond: 100, seen: true }; } }
    if (/^[23]:strut$/.test(s.job.part)) s.job.part = s.job.part[0] + ':rshock'; s.phase = 1;
  }
  /** Phase 2 splits the pads and gives brackets, pins, shields, hoses and sensors a life of their own. */
  migrateBrakes(s) {
    const P = s.parts, off = (c, t) => { P[`${c}:${t}`] = { on: false, tight: false, cond: 78, seen: true }; s.inv.push({ type: t.replace(/\d$/, ''), cond: 78 }); };
    s.inv = s.inv.flatMap(q => q.type === 'pads' ? [{ type: 'padI', cond: q.cond }, { type: 'padO', cond: q.cond }] : [q]);
    for (let c = 0; c < 4; c++) {
      const o = P[c + ':pads']; if (o) for (const t of ['padI', 'padO']) P[`${c}:${t}`] = { ...o };
      // whatever sits further in than a part that is already off has to be off too, and in stock
      if (P[c + ':rotor'] && !P[c + ':rotor'].on) for (const t of ['bracket', 'gpin0', 'gpin1']) off(c, t); const k = P[`${c}:${c < 2 ? 'knuckle' : 'blade'}`]; if (k && !k.on) for (const t of ['shield', 'abs']) off(c, t);
    }
    if (/^\d:pads$/.test(s.job.part)) s.job.part = s.job.part[0] + ':padO'; s.phase = 2;
  }
  uid() { this.s.seq = (this.s.seq || 1) + 1; return this.s.seq; }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); this.saved = true; } catch { this.saved = false; } }
  get level() { return 1 + (this.s.xp / 300 | 0); }
  part(id) { return this.s.parts[id]; }
  label(id) { const p = BY[id], n = TYPES[p.type].name; return p.corner == null ? n : `${CORNERS[p.corner]} ${n.replace(/^(Front|Rear) /, '').toLowerCase()}`; }
  place(id) { const p = BY[id]; return p.region === null ? 'Engine bay' : REGIONS[p.region] || CORNERS[p.region]; }
  blocker(id) { return BASES[id] && this.s.parts[id].on ? undefined : BY[id].blockedBy.find(b => this.s.parts[b].on); }
  /** Fitted, or hanging next to its place on a hook. */
  present(id) { return this.s.parts[id].on || !!this.s.parts[id].hung; }
  missingSupport(id) { return BY[id].supports.find(b => !this.s.parts[b].on && !(BY[id].child && this.s.parts[b].hung)); }
  looseSupport(id) { return BY[id].supports.find(b => BY[b].fastener && !this.s.parts[b].tight); }
  loaded(region) { return Object.keys(BASES).find(b => BASES[b].region === region && this.s.parts[b].on); }
  small(id) { return !!TYPES[BY[id].type].small; }
  canFit(id) { if (this.s.parts[id].on) return false; if (BASES[id]) return !this.loaded(BY[id].region); const h = BY[id].holder; return !(h && !this.s.parts[h].on) && !this.blocker(id) && !this.missingSupport(id); }
  bestSpare(type) { let k = -1; this.s.inv.forEach((q, i) => { if (q.type === type && (k < 0 || q.cond > this.s.inv[k].cond)) k = i; }); return k; }
  worst(type) { let k = -1; this.s.inv.forEach((q, i) => { if (q.type === type && (k < 0 || q.cond < this.s.inv[k].cond)) k = i; }); return k; }
  /** Inventory that fits this mount, grouped: identical items count as one choice. */
  options(id) {
    const p = BY[id], b = BASES[id], types = p.fastener || p.control ? [] : b ? [...new Set(Object.values(BASES).filter(x => x.region === p.region).map(x => x.type)), ...(b.bare ? [p.type] : [])] : [p.type], out = [];
    this.s.inv.forEach((q, i) => { if (!types.includes(q.type)) return; const key = q.type + q.cond + JSON.stringify(q.sub || 0), g = out.find(o => o.key === key); if (g) { g.n++; if (q.uid === this.pick) g.uid = q.uid, g.i = i; } else out.push({ key, i, uid: q.uid, n: 1, type: q.type, cond: q.cond, sub: q.sub }); }); return out.sort((a, b) => b.cond - a.cond);
  }
  /** The player decides which one goes on. Only when there is no real choice is the item implied. */
  mustChoose(id) { const o = this.options(id); return o.length > 1 && !o.some(q => q.uid === this.pick); }
  baseFor(type) { return Object.keys(BASES).find(b => BASES[b].type === type || BY[b].type === type); }
  /** Which inventory item goes on at this mount. Stations take the worst assembly: that is the one to repair. */
  itemFor(id) { const k = this.s.inv.findIndex(q => q.uid === this.pick); if (k >= 0 && this.options(id).some(o => o.uid === this.pick)) return k; const b = BASES[id]; if (!b) return this.bestSpare(BY[id].type); if (b.bare && this.s.mid) { const k = this.bestSpare(BY[id].type); if (k >= 0) return k; } return this.worst(b.type); }
  /** An assembly in a station: 'full' ready to take off, 'bare' only the clamped piece, or 'open'. */
  stage(base) { const b = BASES[base], P = this.s.parts, subs = Object.values(b.subs); if (subs.every(i => P[i].on) && b.fast.every(i => P[i].on && P[i].tight)) return 'full'; return [...subs, ...b.fast].some(i => P[i].on) ? 'open' : 'bare'; }
  /** What an empty station would take, most recently removed assembly first. */
  stationChoice(region) { const k = this.s.inv.find(q => q.uid === this.pick), b = k && this.baseFor(k.type); if (b && BY[b].region === region) return b; const o = Object.keys(BASES).filter(b => BASES[b].region === region && this.itemFor(b) >= 0); return o.sort((a, b) => (BASES[b].type === this.s.last) - (BASES[a].type === this.s.last))[0] || Object.keys(BASES).find(b => BASES[b].region === region); }
  /** Which tool this part asks for right now. */
  wants(id) { const t = TYPES[BY[id].type], s = this.s.parts[id]; if (BY[id].type === 'resv' && s.on && !this.s.brake.cap) return this.s.brake.level > .95 || this.s.brake.res > 40 && this.s.brake.level > .06 ? 'siphon' : 'fluid'; return t.fastener && s.on && !s.tight && !t.captive ? 'torque' : t.tool; }
  /** What stands in the way, or null. Independent of the tool in hand. */
  obstacle(id, ctx, tool = 'hand') {
    const p = BY[id], t = TYPES[p.type], s = this.s.parts[id], P = this.s.parts, low = q => this.label(q).toLowerCase(), squeezed = this.s.comp === 1;
    if (p.region === 'lift') return this.liftObstacle(p.type, ctx); const h0 = ctx.lift + .01, under = p.region === 'front' || p.region === 'rear';
    if (!p.station && ctx.unlocked) return 'Set the lift on its safety locks first';
    if (!p.station && ctx.moving) return 'Wait until the lift has settled on its locks';
    if (!p.station && p.region !== null && h0 < (under ? LIFT.under : LIFT.wheel)) return under && h0 >= LIFT.wheel ? 'Raise the lift higher to work underneath' : 'Raise the lift first, at the left post';
    if (!p.station && p.region === null && ctx.lift - .01 > LIFT.bay) return 'Lower the lift first, at the left post';
    if (t.needsOpen && !ctx.open(t.needsOpen)) return 'Open the hood first';
    const h = this.brakeObstacle(p, s, P, tool); if (h !== undefined) return h;
    if (p.type === 'crank') { if (!P['comp:spring'].on) return squeezed ? null : 'There is no spring to compress'; return squeezed && !(P['comp:mount'].on && P['comp:bnut0'].on && P['comp:bnut0'].tight) ? 'Fit the top mount and torque the centre nut before releasing' : null; }
    if (BASES[id]) {
      const b = BASES[id]; if (!s.on) { const o = this.loaded(p.region); if (o) return `The clamp already holds the ${TYPES[BASES[o].type].name.toLowerCase()}`; return this.itemFor(id) < 0 ? `No ${TYPES[b.type].name.toLowerCase()} in your inventory` : null; }
      const g = this.stage(id); if (g === 'open' || g === 'bare' && !b.bare) return 'Put it back together first'; return p.region === 'comp' && squeezed ? 'Release the compressor first' : null;
    }
    if (p.type === 'bnut' && s.on && !squeezed) return 'The spring is loaded. Compress it with the crank first';
    const n = p.blockedBy.filter(b => P[b].on); if (n.length) { const w = TYPES[BY[n[0]].type].where; return `Remove first: ${low(n[0])}${n.length > 1 ? ` and ${n.length - 1} more` : ''}${w ? ` (${w})` : ''}`; }
    if (s.on) return null;
    const m = this.missingSupport(id); if (m) return 'Fit first: ' + low(m);
    if (p.type === 'spring' && squeezed) return 'Open the compressor jaws first'; if (p.type === 'mount' && !squeezed) return 'Compress the spring first';
    if (!t.fastener) { const l = this.looseSupport(id); if (l) return 'Torque first: ' + low(l); if (this.bestSpare(p.type) < 0) return `No ${t.name.toLowerCase()} in your inventory. Buy one under Parts`; }
    return null;
  }
  /** The machine's own interlocks. ctx: lift = height 0..1, unlocked = pawls held back, under = somebody is below the car. */
  liftObstacle(type, ctx) {
    if (ctx.moving) return 'The lift is still settling'; if (type === 'raise') return ctx.lift > .995 && !ctx.unlocked ? 'The lift is at its highest lock' : null;
    if (type === 'locks') return ctx.lift < .01 ? 'The car is on the floor. There is nothing to release' : null;
    if (ctx.under) return 'Not while you are under the car'; if (ctx.lift < .01) return 'The car is already on the floor'; if (!ctx.unlocked) return 'The safety locks hold the car. Pull the lock release first'; const w = this.wheelOff(); return w && ctx.lift < 1 / LIFT.locks + .03 ? `The ${CORNERS[w[0]].toLowerCase()} wheel is off, so the car stays on the lowest lock` : null;
  }
  wheelOff() { return ['0:wheel', '1:wheel', '2:wheel', '3:wheel'].find(i => !this.s.parts[i].on); }
  /** Rules of the hydraulic side. undefined = nothing special here. */
  brakeObstacle(p, s, P, tool) {
    const c = p.corner, cal = P[c + ':caliper'], open = i => !P[i].on || !P[i].tight;
    if (p.type === 'piston') return cal.on ? 'Take the caliper off its bracket first' : !cal.hung ? 'There is no caliper here' : cal.ext < .02 ? 'The piston is already all the way in' : null;
    if (p.type === 'bleed') { if (!cal.on) return 'Fit the caliper first: air rises to the bleeder only when it sits upright'; if (P[c + ':wheel'].on) return 'Remove first: ' + this.label(c + ':wheel').toLowerCase(); const l = this.openJoint(c); return l ? `Close the system first: ${this.label(l).toLowerCase()} is ${P[l].on ? 'loose' : 'open'}` : this.s.brake.level < .12 ? 'The reservoir is nearly empty. Top it up first' : null; }
    if (p.type === 'rcap') return null;
    if (p.type === 'resv' && s.on && !FLUID_TOOLS.includes(tool) && this.s.brake.level > .1) return 'Draw the old fluid out with the syringe first';
    if (p.type === 'caliper' && !s.on) { if (s.hung && !s.back && !P[c + ':banjo0'].on) return null; const m = this.missingSupport(p.id) || this.blocker(p.id); if (m) return (P[m].on ? 'Remove first: ' : 'Fit first: ') + this.label(m).toLowerCase(); const l = this.looseSupport(p.id); if (l) return 'Torque first: ' + this.label(l).toLowerCase(); const ext = s.hung ? s.ext : this.s.inv[this.itemFor(p.id)]?.ext ?? 0; if (s.hung) return ext > this.need(c) + .06 ? 'The new pads are too thick for it. Press the piston back first' : null; }
    return undefined;
  }
  /** First open or loose hydraulic joint that lets air into this corner. */
  openJoint(c) { const P = this.s.parts; return [`bay:mfit0`, `bay:mfit1`, `bay:mafit0`, `bay:mafit1`, `bay:lfit${c}`, `${c}:hfit0`, `${c}:banjo0`].find(i => !P[i].on || !P[i].tight); }
  /** Opening a hydraulic joint loses fluid and lets air in. */
  leak(p) { const B = this.s.brake, all = /^mfit|^mafit/.test(p.type), hit = all ? [0, 1, 2, 3] : [p.type === 'lfit' ? +p.id.slice(-1) : p.corner]; for (const c of hit) B.air[c] = 1; B.level = Math.max(0, B.level - (all ? .2 : .12)); }
  pedal() { const B = this.s.brake, c = B.air.findIndex(a => a > .15); if (!B.cap) return 'the brake fluid cap is off'; if (B.level < .6) return 'the brake fluid is too low'; if (c >= 0) return `the brake pedal is spongy, there is air in the ${CORNERS[c].toLowerCase()} brake`; return null; }
  /** Hydraulic facts for the information panel: [label, value, tone]. */
  brakeRows(id) {
    const p = BY[id], B = this.s.brake, c = p.corner, pct = v => Math.round(v * 100) + '%';
    if (p.type === 'resv' && this.s.parts[id].on) return [['Fluid level', pct(B.level), B.level < .6 ? 'bad' : 'ok'], ['Fluid', B.res > 70 ? 'Old and dark' : B.res > 40 ? 'Ageing' : 'Clean', B.res > 70 ? 'bad' : B.res > 40 ? 'mid' : 'ok']];
    if (p.type === 'rcap') return [['Status', B.cap ? 'Closed' : 'Open', B.cap ? 'ok' : 'mid']]; if (p.type === 'piston') { const e = this.s.parts[c + ':caliper'].ext; return [['Piston', e < .02 ? 'Fully in' : 'Out ' + pct(e), e < .02 ? 'ok' : 'mid']]; }
    if (p.type === 'bleed') return [['Air', B.air[c] > .15 ? 'Not bled' : 'None', B.air[c] > .15 ? 'bad' : 'ok'], ['Fluid', B.old[c] > 70 ? 'Old and dark' : B.old[c] > 40 ? 'Ageing' : 'Clean', B.old[c] > 70 ? 'bad' : B.old[c] > 40 ? 'mid' : 'ok']]; return [];
  }
  /** What the tool in hand does to this part: {verb} or {error}. */
  plan(id, ctx, tool) {
    const p = BY[id], t = TYPES[p.type], s = this.s.parts[id], o = this.obstacle(id, ctx, tool); if (o) return { error: o + '.' };
    if (p.region === 'lift') return { verb: p.type === 'locks' ? ctx.unlocked ? 'relock' : 'unlock' : p.type };
    if (p.type === 'resv' && s.on && FLUID_TOOLS.includes(tool)) { const B = this.s.brake; if (B.cap) return { error: 'Take the cap off the reservoir first.' }; if (tool === 'siphon') return B.level < .06 ? { error: 'The reservoir is already empty.' } : { verb: 'draw' }; if (B.level > .96) return { error: 'The reservoir is full.' }; return this.s.inv.some(q => q.type === 'bfluid') ? { verb: 'pour' } : { error: 'No brake fluid in your inventory. Buy a bottle under Parts.' }; }
    if (t.control && t.tool !== 'hand') return tool === t.tool ? { verb: p.type === 'piston' ? 'press' : 'bleed' } : { error: `This needs the ${TOOLS[t.tool].toLowerCase()}.` };
    if (p.type === 'rcap') return tool === 'hand' ? { verb: 'twist' } : { error: 'Use your hands for this.' };
    if (p.type === 'caliper' && tool === 'hand') { const hose = this.s.parts[p.corner + ':banjo0'].on; if (s.on) return { verb: hose ? 'hang' : 'remove' }; if (s.hung) return { verb: hose || s.back ? 'unhang' : 'take' }; if (this.mustChoose(id)) return { error: 'Choose which brake caliper to fit.', choose: true }; if ((this.s.inv[this.itemFor(id)].ext || 0) > this.need(p.corner) + .06) return { verb: 'hook' }; }
    if (!t.fastener && !s.on && tool === 'hand' && this.mustChoose(id)) return { error: `Choose which ${t.name.toLowerCase()} to fit.`, choose: true };
    if (!t.fastener) return tool === 'hand' ? { verb: t.control ? 'operate' : s.on ? 'remove' : 'install' } : { error: 'Use your hands for this.' };
    if (t.captive) { if (tool === 'flare') return { verb: !s.on ? 'install' : s.tight ? 'remove' : 'tighten' }; if (tool === 'torque') return { error: 'A socket cannot go over the brake line. Use the line wrench.' }; }
    if (tool === 'torque') return !s.on ? { error: `Thread it on with the ${TOOLS[t.tool].toLowerCase()} first.` } : s.tight ? { error: 'Already torqued.' } : { verb: 'tighten' };
    if (tool === t.tool) return { verb: s.on ? 'remove' : 'install' };
    return { error: `This needs the ${{ impact: 'impact wrench', ratchet: 'ratchet', flare: 'line wrench' }[t.tool]}.` };
  }
  commit(id, verb) {
    const p = BY[id], t = TYPES[p.type], s = this.s.parts[id], P = this.s.parts, n = t.name, b = BASES[id];
    const B = this.s.brake, c = p.corner;
    if (verb === 'twist') { B.cap = !B.cap; return B.cap ? 'Reservoir cap closed.' : 'Reservoir cap off.'; }
    if (verb === 'draw') { B.level = .04; return 'Old brake fluid drawn out.'; }
    if (verb === 'pour') { const k = this.s.inv.findIndex(q => q.type === 'bfluid'), q = this.s.inv[k], want = 1 - B.level, got = Math.min(want, q.cond / 100 * 1.6); B.res = Math.round((B.res * B.level) / (B.level + got)); B.level = Math.min(1, B.level + got); q.cond = Math.round(q.cond - got / 1.6 * 100); if (q.cond < 3) this.s.inv.splice(k, 1); return `Reservoir at ${Math.round(B.level * 100)}%.`; }
    if (verb === 'press') { const x = P[c + ':caliper']; B.level = Math.min(1, B.level + x.ext * .1); x.ext = 0; return 'Piston pressed back into its bore.'; }
    if (verb === 'bleed') { const had = B.air[c] > .15; B.level = Math.max(0, B.level - .13); if (B.level < .1) { B.air[c] = 1; return 'The reservoir ran low and sucked in air. Top it up and bleed again.'; } B.air[c] = Math.max(0, B.air[c] - .5); if (B.air[c] < .15) B.air[c] = 0; B.old[c] = Math.round(B.old[c] + (B.res - B.old[c]) * .65); return B.air[c] ? 'Bubbles in the hose. Bleed it again.' : had ? 'The bubbles have stopped. No air left here.' : B.old[c] > B.res + 12 ? 'Dark fluid is still coming out.' : 'Clean, clear fluid. No bubbles.'; }
    if (verb === 'hang') { s.on = false; s.hung = true; s.seen = true; return 'Caliper hung on a hook. The hose is still connected.'; }
    if (verb === 'hook') { const q = this.s.inv.splice(this.itemFor(id), 1)[0]; this.pick = null; Object.assign(s, { cond: q.cond, ext: q.ext, seen: true, hung: true, back: true }); return 'Hung on a hook: its piston is too far out for these pads. Press it back first.'; }
    if (verb === 'unhang') { s.back = false; s.on = true; s.hung = false; s.ext = this.need(c); return `${n} back on its bracket.`; }
    if (verb === 'take') { s.back = false; s.hung = false; this.s.inv.push({ type: p.type, cond: s.cond, ext: s.ext, uid: this.uid() }); return `${n} added to inventory, ${s.cond}% condition.`; }
    if (verb === 'operate') { this.s.comp = this.s.comp ? 0 : 1; return this.s.comp ? 'Spring compressed.' : 'Spring released.'; }
    if (verb === 'tighten') { s.tight = true; return `${n} torqued to ${t.torque} Nm.`; }
    if (verb === 'remove') {
      if (b && this.stage(id) === 'full') { const sub = { [b.own]: s.cond }; for (const k in b.subs) { sub[k] = P[b.subs[k]].cond; P[b.subs[k]].on = false; } for (const f of b.fast) P[f].on = P[f].tight = false; s.on = false; this.s.inv.push({ type: b.type, cond: lowest(sub), sub, uid: this.uid() }); return `${TYPES[b.type].name} added to inventory, ${lowest(sub)}% condition.`; }
      s.on = false; if (t.fastener) { s.tight = false; if (t.wet) { this.leak(p); return t.captive ? `${n} is open. Fluid drips out and air gets in.` : `${n} is out. Fluid drips out and air gets in.`; } return `${n} added to the tray.`; } if (b) this.s.mid = true; s.seen = true; const q = { type: p.type, cond: s.cond }; if (s.sub) q.sub = { ...s.sub }; if (p.type === 'caliper') q.ext = s.ext; q.uid = this.uid(); this.s.inv.push(q); if (ASSEMBLIES[p.type]) this.s.last = p.type; return `${n} added to inventory, ${s.cond}% condition.`;
    }
    if (t.fastener) { s.on = true; s.tight = false; return `${n} is on but loose. Torque it.`; }
    const q = this.s.inv.splice(this.itemFor(id), 1)[0]; this.pick = null; s.on = true; s.seen = true;
    if (b && q.type === b.type) { s.cond = q.sub[b.own]; for (const k in b.subs) Object.assign(P[b.subs[k]], { on: true, cond: q.sub[k], seen: true }); for (const f of b.fast) P[f].on = P[f].tight = true; this.s.mid = false; return `${TYPES[b.type].name} is in the clamp.`; }
    s.cond = q.cond; if (p.type === 'caliper') { s.hung = false; s.ext = this.need(c); } if (p.type === 'resv') { B.level = 0; B.res = 0; } if (ASSEMBLIES[p.type]) s.sub = { ...(q.sub || this.subOf(p.type, q.cond)) }; if (b) this.s.mid = false; return `${n} fitted.`;
  }
  /** Plain words for an inspection. */
  report(id) { const p = BY[id], s = this.s.parts[id], n = TYPES[p.type].name, w = c => c < 40 ? 'Worn out, replace it.' : c < 60 ? 'Getting tired.' : 'Serviceable.'; if (p.type === 'resv') { const B = this.s.brake; return `Brake fluid ${Math.round(B.level * 100)}%, ${B.res > 70 ? 'dark brown and full of water. Replace it' : B.res > 40 ? 'getting old' : 'clean'}.`; } if (p.type === 'piston') return s && this.s.parts[p.corner + ':caliper'].ext < .02 ? 'Caliper piston: fully in.' : 'Caliper piston: pushed out. Press it back before fitting thicker pads.'; if (p.type === 'bleed') return 'Bleeder screw: closed.'; if (p.type === 'rcap') return `Reservoir cap: ${this.s.brake.cap ? 'closed' : 'off'}.`; if (TYPES[p.type].fastener) return `${n}: ${s.tight ? 'torqued.' : 'loose.'}`; if (s.sub && !BASES[id] && s.cond < 60) { const k = Object.keys(s.sub).find(k => s.sub[k] === s.cond); return `${n}: ${s.cond}%. The ${SUBNAME[k]} is ${s.cond < 40 ? 'worn out' : 'getting tired'}.`; } return `${n}: ${s.cond}% condition. ${w(s.cond)}`; }
  tray() { const o = {}; for (const p of LIST) if (p.fastener && !TYPES[p.type].captive && !this.s.parts[p.id].on && !(p.station && !this.s.parts[p.holder].on)) { const n = TYPES[p.type].name; o[n] = (o[n] || 0) + 1; } return o; }
  sellPrice(q) { return Math.round(TYPES[q.type].price * q.cond / 250); }
  buy(type) { const c = TYPES[type].price; if (this.s.money < c) return 'Not enough money.'; this.s.money -= c; const q = { type, cond: 100, uid: this.uid() }; if (type === 'caliper') q.ext = 0; if (ASSEMBLIES[type]) q.sub = this.subOf(type, 100); this.s.inv.push(q); return `Bought: ${TYPES[type].name.toLowerCase()}.`; }
  sell(i) { const q = this.s.inv.splice(i, 1)[0]; this.s.money += this.sellPrice(q); return 'Sold.'; }
  jobArea() { const p = BY[this.s.job.part]; return p.region === null ? 'engine bay' : p.region === 'front' || p.corner < 2 && p.corner !== null ? 'front of the car' : 'rear of the car'; }
  deliver(height = 0) {
    const bad = LIST.find(p => !p.station && !p.control && (!this.s.parts[p.id].on || !this.s.parts[p.id].tight)); if (bad) return { ok: false, text: `Not ready: ${this.label(bad.id).toLowerCase()} is ${this.s.parts[bad.id].on ? 'loose' : 'missing'}.`, part: bad.id };
    const soft = this.pedal(); if (soft) return { ok: false, text: `Not safe to drive: ${soft}.` };
    if (height > .01) return { ok: false, text: 'Lower the car to the floor first, at the left lift post.' };
    const j = this.s.job, type = BY[j.part].type, B = this.s.brake, dirty = j.kind === 'fluid' && Math.max(B.res, ...B.old) > 35; if (dirty || [j.part, ...(j.also || [])].some(i => this.s.parts[i].cond < 60 && !(j.kind && type === 'resv'))) { this.s.rep = Math.max(0, this.s.rep - 5); return { ok: false, text: 'Road test failed. The customer\'s symptom is still there. Reputation -5.' }; }
    const pay = Math.round([j.part, ...(j.also || [])].reduce((a, i) => a + TYPES[BY[i].type].price, 0) * 1.3) + (j.kind ? 60 : 0) + 160 + this.level * 25; this.s.money += pay; this.s.xp += 150; this.s.rep = Math.min(100, this.s.rep + 8); return { ok: true, pay, text: `Repair passed. Paid $${pay}, 150 XP earned.` };
  }
  /** The next customer. Whatever is clamped in the workshop stays where it is. */
  nextCar() { for (const p of LIST) if (!p.station) this.s.parts[p.id] = this.freshPart(p); this.seatPistons(this.s.parts); this.s.lift = 0; this.s.paint = (this.s.paint + 1 + rnd(PAINTS.length - 1)) % PAINTS.length; this.newJob(); }
}
