"""The vehicle lift as a machine: walking up, two taps, hold and let go, locks, interlocks, sounds, saves. Touches only.
usage: python3 tools/test_lift.py"""
from harness import *
ok = Report()
with sync_playwright() as p:
    b, g = boot(p, W, H); J = g.evaluate; J("()=>__game.quality('low')"); L = Lift(g); m = lambda e: J("()=>{const G=__game,M=G.machine,s=G.state.s;return " + e + "}"); msg = lambda: g.inner_text('#msg'); cd = g.context.new_cdp_session(g)
    ok('no lift button anywhere on the screen', g.locator('#lift,[data-act=lift]').count() == 0 and 'ift' not in g.inner_text('#hud').replace('lift post', ''), g.inner_text('#hud'))
    # from far away nothing can be operated
    q = L.spot('lift:raise') or J("()=>{const G=__game,s=G.parts['lift:raise'].object.getWorldPosition(G.camera.position.clone()).project(G.camera);return[(s.x+1)*422,(1-s.y)*195]}"); L.tap(q); L.tap(q); L.step(.3); ok('out of reach from across the room', m("G.machine.y") == 0 and not m("G.busy") and m("G.player.focus") is None and 'post' in msg(), msg())
    # walk there with the joystick
    def walk(yaw, secs, until):
        J("y=>{const P=__game.player;P.yaw=y;P.pitch=-.1}", yaw); r = g.locator('#joy').bounding_box(); x, y = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
        cd.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': 1}]}); cd.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y - 45, 'id': 1}]})
        for _ in range(int(secs / .1)):
            L.step(.1)
            if J(until): break
        cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    walk(3.1416, 4, "()=>__game.player.pos.z>.5"); ok('the control box can be walked to from the start', m("G.player.pos.z") > .45 and abs(m("G.player.pos.x") + 3.05) < .3, m("G.player.pos.toArray()"))
    J("()=>{__game.player.yaw=-Math.PI/2;__game.step(.2)}"); shot(g, 'l01_walkup')
    q = L.spot('lift:raise'); L.tap(q); L.step(1.6); ok('first tap: selected, close up, nothing moves', m("G.sel") == 'lift:raise' and m("G.player.focus.corner") == 'lift' and m("M.y") == 0 and not m("G.busy"), m("G.sel")); shot(g, 'l02_controls')
    ok('the panel shows height and locks and has no buttons', 'On the floor' in g.inner_text('#info') and g.locator('#info button').count() == 0, g.inner_text('#info'))
    # raise
    g.touchscreen.tap(*(q := L.spot('lift:raise'))); L.step(.3); ok('the hand moves first, the motor waits for it', m("M.mode") == 'idle' and m("G.busy")); L.step(.4)
    ok('button pressed in, motor running', m("M.mode") == 'raise' and m("M.press") > .9 and m("!!M.motor"), m("[M.mode,M.press]"))
    tip = J("()=>{const G=__game;G.scene.updateMatrixWorld(true);const V=G.camera.position.clone(),t=G.rig.r.bones['index-finger-tip'].getWorldPosition(V.clone()),b=G.machine.button.getWorldPosition(V.clone());return t.distanceTo(b)}"); ok('a finger really is on the button', tip < .027, tip)
    y0 = m("G.car.root.position.y"); a0 = m("G.garage.lift.position.y"); ok('the arms start below the sills', J("()=>__game.machine.heard.length>0") and a0 < .02 and y0 < .02, (a0, y0))
    L.step(1.2); shot(g, 'l03_raising'); p1 = m("M.pressure"); ok('pressure gauge shows load', p1 > .5, p1); ok('car and arms rise together once they touch', abs(m("G.car.root.position.y-G.garage.lift.position.y")) < 1e-6 and m("G.car.root.position.y") > .05)
    L.wait("()=>__game.machine.level>=3"); L.step(.3); before = m("M.y"); L.let_go(); ok('one tap lets go: motor stops at once', m("M.mode") == 'settle' and not m("!!M.motor")); L.rest()
    n = m("M.level"); ok('it settles down onto the next lock below', n == 3 and m("M.y") < before and abs(m("M.h") - 3 / 7) < 1e-6 and '49 cm' in msg(), (n, m("M.h"), msg())); ok('height is saved', abs(m("s.lift") - 3 / 7) < .001)
    hs = m("M.heard"); pawls = [h for h in hs if h[0] == 'pawl']; ok('a click at every lock, in step with the movement', len(pawls) == 3 and all(-.006 < h[2] - (.035 + (i + 1) * 1.15 / 7) < .03 for i, h in enumerate(pawls)), pawls)
    # different working heights
    ctx = "{lift:M.h,moving:M.moving,unlocked:!M.locks,under:false,open:()=>true}"; ob = lambda i: m(f"G.state.obstacle('{i}',{ctx},G.state.by['{i}'].tool)||''")
    ok('wheels can be worked on here, the underbody not yet', 'lift' not in ob('0:nut0').lower() and 'higher' in ob('f:rack'), (ob('0:nut0'), ob('f:rack')))
    # controls are dead while working on a wheel
    L.leave(); tried = []
    for id in ('0:nut0', '2:nut0'):
        J("id=>{const G=__game;G.player.leave();G.focusPart(id);G.setTool('impact');G.step(1)}", id); y = m("M.y")
        for kind in ('control', 'post'):
            s = J("""kind=>{const G=__game,f=G.player.focus,V=G.camera.position.clone(),pts=kind==='control'?[G.machine.button,G.machine.lever,G.machine.handle].map(o=>()=>o.getWorldPosition(V.clone())):[2.4,2.1,.95,.5].map(y=>()=>V.clone().set(-1.94,y,.56));for(const a of[-1.3,1.3,-1.8,1.8,-.9,.9])for(const p of[.1,.5]){f.a=a;f.p=p;f.d=1.5;G.step(1.5);G.scene.updateMatrixWorld(true);for(const at of pts){const v=at().project(G.camera),x=Math.round((v.x+1)*422),y=Math.round((1-v.y)*195);if(v.z>1||x<2||y<2||x>842||y>388||document.elementFromPoint(x,y)?.tagName!=='CANVAS')continue;const h=G.picker.pick(x,y,f.corner,null,'impact'),c=(h.id||'').startsWith('lift:');if(kind==='control'?c:!h.id&&h.front&&G.picker.machineOf(h.front.object))return[x,y]}}return null}""", kind)
            if not s: continue
            L.tap(s); L.tap(s); L.step(1); tried.append((id, kind, m("M.y") == y and not m("M.moving") and not m("G.busy") and str(m("G.player.focus.corner")) == id[0] and m("G.sel") is None, msg()))
        g.tap('#back'); L.step(1)
    ok('the lift is dead to the touch while you work on a wheel', any(t[1] == 'control' for t in tried) and all(t[2] for t in tried), tried); print('   touched:', tried)
    # lowering
    L.use('lower'); ok('the lever is refused while the locks hold', 'locks hold' in msg() and not m("G.busy"), msg())
    L.use('locks'); L.step(1.0); shot(g, 'l04_locks'); L.wait("()=>!__game.busy"); ok('lock release: weight taken off, pawls pulled back', not m("M.locks") and m("M.pull") > .9 and m("M.y") > .035 + 3 * 1.15 / 7 and 'Released' in (L.tap(L.spot('lift:lower')) or g.inner_text('#info')), (m("M.locks"), m("M.pull")))
    ok('no repairs on released locks', 'locks' in ob('0:nut0').lower() or 'Set' in ob('0:nut0'), ob('0:nut0'))
    L.leave(); L.wait("()=>!__game.machine.moving"); ok('stepping away: the locks spring back by themselves', m("M.locks") and abs(m("M.h") - 3 / 7) < 1e-6)
    L.up(7); ok('the highest lock', m("M.level") == 7 and m("M.h") == 1)
    L.use('raise'); ok('no pushing against the top', 'highest' in msg() and not m("G.busy"), msg())
    L.use('locks'); L.wait("()=>!__game.busy"); L.use('lower'); L.step(1.6); shot(g, 'l05_lowering'); ok('oil flows, car comes down', m("M.mode") == 'lower' and m("!!M.oil") and m("M.h") < .95 and m("M.push") > .9, m("[M.mode,M.h]")); L.wait("()=>__game.machine.level<=4"); L.let_go(); L.rest(); n = m("M.level"); ok('letting go of the lever: it stops on a lock', n in (3, 4) and m("M.locks") and not m("!!M.oil"), n)
    # somebody underneath
    J("()=>{__game.jumpLift(1)}"); L.leave(); J("()=>{const P=__game.player;P.pos.set(-1.6,1.64,-1);P.yaw=-Math.PI/2}"); walk(-1.5708, 1.2, "()=>false"); ok('you can walk under a car on high locks', m("G.player.under()") and m("G.player.crouch") > .9, m("G.player.pos.toArray()"))
    L.at(); L.use('locks'); L.wait("()=>!__game.busy"); J("()=>{__game.player.pos.set(0,1.64,0)}"); J("()=>__game.select(null)"); q = L.spot('lift:lower'); L.tap(q); L.tap(q); L.step(.2); ok('no lowering with somebody underneath', 'under the car' in msg() and not m("G.busy"), msg())
    J("()=>{__game.player.pos.set(-2.95,1.64,.56)}"); L.use('lower'); L.step(1.2); J("()=>{__game.player.pos.set(0,1.64,0)}"); y = m("M.y"); L.step(.05); ok('and it stops dead if somebody walks in', m("M.mode") in ('settle', 'idle') and not m("!!M.oil"), m("M.mode")); L.rest(); ok('back on a lock', m("M.locks") and m("M.level") >= 1 and m("M.y") > y - .18)
    # a wheel is missing
    J("()=>{__game.player.pos.set(-2.95,1.64,.56);for(const i of['0:nut0','0:nut1','0:nut2','0:nut3','0:wheel'])__game.state.s.parts[i].on=false;__game.jumpLift(3/7)}"); L.down(0); ok('without a wheel it stays on the lowest lock', m("M.level") == 1 and 'wheel is off' in msg(), (m("M.level"), msg())); J("()=>{for(const i of['0:nut0','0:nut1','0:nut2','0:nut3','0:wheel'])__game.state.s.parts[i].on=true;__game.refresh()}")
    L.down(0); ok('all the way down', m("M.y") == 0 and m("G.car.root.position.y") == 0 and 'on the floor' in msg() and m("M.locks"), (m("M.y"), msg()))
    # the top stops by itself
    L.use('raise'); L.wait("()=>!__game.busy&&!__game.machine.moving"); ok('at the top the motor stops by itself', m("M.level") == 7 and any(h[0] == 'relief' for h in m("M.heard")))
    h = m("M.heard.map(h=>h[0])"); ok('every motor and oil sound that starts also stops', h.count('motor on') + h.count('unlock') >= 5 and h.count('oil on') == h.count('oil off') and not m("!!M.motor||!!M.oil"), {k: h.count(k) for k in set(h)})
    ok('the lift tells the hands to put a tool away and gives it back', J("()=>{const G=__game;G.onButton('back');G.step(.5);G.setTool('ratchet');G.step(.5);return true}")); L.stand(); L.tap(L.spot('lift:raise')); L.step(1); a = m("G.tool"); g.tap('#back'); L.step(1); ok('ratchet back in hand', a == 'hand' and m("G.tool") == 'ratchet', (a, m("G.tool")))
    # saves
    J("()=>{__game.jumpLift(3/7);__game.state.save()}"); g.reload(); poll(g); ok('a reload keeps the working height', abs(J("()=>__game.lift") - 3 / 7) < .001, J("()=>__game.lift"))
    J("()=>{const s=JSON.parse(localStorage.wbay2);s.lift=1;for(const i of['raise','lower','locks'])delete s.parts['lift:'+i];localStorage.wbay2=JSON.stringify(s)}"); g.reload(); poll(g); ok('a save from the previous version still loads, car up', J("()=>__game.lift") == 1 and J("()=>__game.state.s.money") > 0)
    ok('no script or graphics errors', not g.errs, g.errs[:4]); b.close()
ok.end()
