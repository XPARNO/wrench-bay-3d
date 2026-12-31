"""Phase 2 test: a complete brake job, hydraulics and choosing parts. Everything on the car happens through touches on the 3D view.
usage: python3 tools/test_brakes.py"""
from harness import *
ok = Report()
with sync_playwright() as p:
    b, g = boot(p, W, H); m = Mechanic(g, ok); do, st, js, work, step = m.do, m.st, m.js, m.work, m.step
    js("()=>{const G=__game,s=G.state.s;for(const k in s.parts){const q=s.parts[k];q.cond=90;for(const i in q.sub||{})q.sub[i]=90}for(const k of['0:padI','0:padO'])s.parts[k].cond=15;s.parts['0:rotor'].cond=25;G.state.seatPistons(s.parts);s.brake={level:.8,res:88,old:[90,90,90,90],air:[0,0,0,0],cap:true};s.inv=[];s.money=5000;s.job={part:'0:padI',also:['0:rotor'],text:'Grinding'};G.jumpLift(1);G.refresh()}")
    ok('269 components, 149 fasteners', st('G.state.list.length') == 269 and st('G.state.list.filter(p=>p.fastener).length') == 149)
    ok('no repair action buttons', g.locator('#action,#work,[data-act=work]').count() == 0 and not any(w in g.inner_text('#hud') for w in ('Remove', 'Install', 'Loosen', 'Tighten')))
    for i in range(4): do(f'0:nut{i}', 'remove')
    do('0:wheel', 'remove'); shot(g, 'b01_worn')
    ok('the piston cannot be pressed while the caliper is fitted', 'off its bracket' in js("()=>__game.state.plan('0:piston',{lift:1,open:()=>1},'piston').error"))
    for i in range(2): do(f'0:cbolt{i}', 'remove')
    do('0:caliper', 'hang', during=lambda: (step(1.2), shot(g, 'b02_hanging')) and None); js("()=>{const f=__game.player.focus;f.a=.3;f.p=.1;f.d=.8;__game.step(2)}"); shot(g, 'b03_hung')
    ok('hung: hose still connected, no air, not in the inventory', st("s.parts['0:banjo0'].on&&s.brake.air[0]===0&&!s.inv.some(q=>q.type==='caliper')") and st("G.parts['0:caliper'].object.visible&&G.hooksOn(0)"))
    ok('the hose end follows the caliper', js("()=>{const G=__game;G.scene.updateMatrixWorld(true);const h=G.hoses[0],c=G.parts['0:banjo0'].object.getWorldPosition(G.camera.position.clone()),t=h.tip.getWorldPosition(G.camera.position.clone());return c.distanceTo(t)<.006}"))
    do('0:padI', 'remove'); do('0:padO', 'remove'); ok('worn pads are visibly thinner', st("G.parts['0:padI'].lining.scale.x") < .5)
    for i in range(2): do(f'0:gpin{i}', 'remove'); do(f'0:brbolt{i}', 'remove')
    do('0:bracket', 'remove'); do('0:rotor', 'remove')
    # choosing which part goes on
    for t in ('rotor', 'padI', 'padO', 'padO'): js("t=>{__game.state.buy(t);__game.refresh()}", t)
    m.tool('hand'); q = m.find('0:rotor', 'hand'); m.tap(q); ok('two rotors in stock: the player is asked which one', g.locator('#choice button').count() == 2 and not st('G.busy'), g.inner_text('#hud')); shot(g, 'b04_choice')
    m.tap(q); ok('nothing is fitted until one is chosen', not st('G.busy') and 'Choose' in m.msg(), m.msg()); js("()=>__game.select(null)")
    do('0:rotor', 'install', choose=1); ok('the player can fit the worn rotor', st("s.parts['0:rotor'].cond") == 25, st("s.parts['0:rotor'].cond")); do('0:rotor', 'remove'); do('0:rotor', 'install', choose=0); ok('and swap it for the new one', st("s.parts['0:rotor'].cond") == 100)
    do('0:bracket', 'install')
    for i in range(2): do(f'0:brbolt{i}', 'install'); do(f'0:brbolt{i}', 'tighten'); do(f'0:gpin{i}', 'install')
    do('0:padI', 'install', choose=0); do('0:padO', 'install', choose=0); ok('new pads chosen', st("s.parts['0:padI'].cond===100&&s.parts['0:padO'].cond===100"))
    r = m.tap2('0:caliper', 'hand'); ok('new thick pads: the caliper does not fit until the piston is pressed back', 'too thick' in r and not st('G.busy'), r)
    x0 = st("G.parts['0:piston'].object.position.x"); work('0:piston', 'piston', 'the screw press pushes the piston in', lambda: st("s.parts['0:caliper'].ext") == 0 and st("G.parts['0:piston'].object.position.x") > x0 + .005, ('b05_press', 1.6))
    do('0:caliper', 'unhang')
    for i in range(2): do(f'0:cbolt{i}', 'install'); do(f'0:cbolt{i}', 'tighten')
    # hose replacement opens the system
    js("()=>{__game.state.s.parts['0:hose'].cond=20;__game.state.buy('hose')}"); do('0:banjo0', 'remove'); ok('fluid lost, air in this corner only', st("s.brake.air.join()==='1,0,0,0'&&s.brake.level<.8"), st('s.brake')); js("()=>{const f=__game.player.focus;f.a=1.9;f.p=-.2;f.d=.8;__game.step(2)}"); shot(g, 'b06_dangling')
    r = m.tap2('0:bleed', 'bleed'); ok('an open system cannot be bled', 'Close the system' in r, r)
    do('0:hfit0', 'remove', during=lambda: (step(1.3), shot(g, 'b07_linewrench')) and None); ok('a line nut stays on its line', st("G.parts['0:hfit0'].object.visible")); do('0:hose', 'remove'); do('0:hose', 'install', choose=0); do('0:hfit0', 'install'); do('0:hfit0', 'tighten'); do('0:banjo0', 'install'); do('0:banjo0', 'tighten')
    ok('delivery refused: spongy pedal', 'spongy' in (js("()=>__game.state.pedal()") or ''), js("()=>__game.state.pedal()"))
    work('0:bleed', 'bleed', 'first bleed: bubbles', lambda: 'Bubbles' in m.msg() and st('s.brake.air[0]') > .15, ('b08_bleed', 1.9)); work('0:bleed', 'bleed', 'second bleed: no air left', lambda: st('s.brake.air[0]') == 0)
    # fluid change under the hood
    js("()=>{const G=__game;G.player.leave();G.jumpLift(0);G.hinge('hood',1)}"); r = m.tap2('bay:resv', 'siphon'); ok('the cap has to come off first', 'cap' in r, r)
    work('bay:rcap', 'hand', 'cap off', lambda: not st('s.brake.cap'), ('b09_cap', .8)); h0 = st("G.parts['bay:resv'].object.getObjectByName('fluid').scale.y"); work('bay:resv', 'siphon', 'old fluid drawn out, level visibly drops', lambda: st('s.brake.level') < .06 and st("G.parts['bay:resv'].object.getObjectByName('fluid').scale.y") < h0 * .2, ('b10_syringe', 1.7))
    r = m.tap2('bay:resv', 'fluid'); ok('no bottle, no pouring', 'No brake fluid' in r, r); js("()=>{__game.state.buy('bfluid');__game.state.buy('bfluid')}")
    work('bay:resv', 'fluid', 'fresh fluid poured in, clean and full', lambda: st('s.brake.level') > .95 and st('s.brake.res') < 10, ('b11_pour', 1.8)); work('bay:rcap', 'hand', 'cap closed', lambda: st('s.brake.cap')); shot(g, 'b12_full')
    # what the wheels say: old fluid pushed out by bleeding
    js("()=>{const G=__game;G.player.leave();G.hinge('hood',0);G.jumpLift(1)}"); o = st('s.brake.old[0]'); work('0:bleed', 'bleed', 'bleeding brings the new fluid to the wheel', lambda: st('s.brake.old[0]') < o * .6)
    do('0:wheel', 'install')
    for i in range(4): do(f'0:nut{i}', 'install'); do(f'0:nut{i}', 'tighten')
    ok('pedal firm', js("()=>__game.state.pedal()") is None, js("()=>__game.state.pedal()")); saved = st('JSON.stringify(s)'); js("()=>__game.state.save()"); g.reload(); poll(g); ok('a reload keeps everything', js("()=>JSON.stringify(__game.state.s)") == saved, js("o=>{const a=JSON.parse(o),b=__game.state.s,d=[];const w=(x,y,p)=>{for(const k of new Set([...Object.keys(x||{}),...Object.keys(y||{})])){const u=x?.[k],v=y?.[k];if(u&&typeof u=='object')w(u,v,p+'.'+k);else if(u!==v)d.push([p+'.'+k,u,v])}};w(a,b,'');return d}", saved))
    m = Mechanic(g, ok); money = m.st('s.money'); g.tap('[data-v=order]'); g.tap('[data-act=deliver]'); ok('a car in the air is not handed over', 'Lower the car' in m.msg() and m.st('s.money') == money, m.msg()); g.tap('[data-v=order]'); m.js('()=>{__game.player.leave();__game.jumpLift(0)}'); g.tap('[data-v=order]'); g.tap('[data-act=deliver]'); time.sleep(2.5); ok('the car is delivered and paid', m.st('s.money') > money + 300, m.msg())
    # a caliper that hangs stays hung after a reload
    js("()=>{const s=__game.state.s;for(const i of['0:nut0','0:nut1','0:nut2','0:nut3','0:wheel','0:cbolt0','0:cbolt1'])s.parts[i].on=false;Object.assign(s.parts['0:caliper'],{on:false,hung:true});__game.state.save()}"); g.reload(); poll(g); ok('a hanging caliper is still hanging after a reload', js("()=>{const G=__game;return G.parts['0:caliper'].object.visible&&G.parts['0:caliper'].object.position.z>.1&&G.hooksOn(0)}"))
    ok('no script or graphics errors', not g.errs, g.errs[:4]); print('hard to find:', m.slow); b.close()
ok.end()
