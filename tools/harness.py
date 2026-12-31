"""Everything the browser tests share: a private web server for this folder, a headless browser and small helpers.
Nothing outside this project is used. One-time setup:  pip install playwright  &&  playwright install chromium"""
import functools, http.server, os, sys, threading, time
try: from playwright.sync_api import sync_playwright
except ImportError: sys.exit('These tests need Playwright:\n  pip install playwright\n  playwright install chromium')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SHOTS = os.path.join(ROOT, 'tools', 'screenshots'); os.makedirs(SHOTS, exist_ok=True)

class _Server(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream'}
    def end_headers(self):  # as strict as a careful web host
        self.send_header('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self'")
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass
_srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(_Server, directory=ROOT)); threading.Thread(target=_srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{_srv.server_port}/index.html'

def poll(g, js="!!(window.__game||document.querySelector('#load.bad'))", timeout=240):
    end = time.time() + timeout
    while time.time() < end:
        if g.evaluate(js): time.sleep(.9); return
        time.sleep(.3)
    raise TimeoutError(js)
def boot(p, w=844, h=390, manual=True, mobile=True):
    """manual=True: the test steps the clock itself, so results do not depend on how fast this machine draws."""
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); c = b.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=mobile, device_scale_factor=1); g = c.new_page(); g.errs = []
    g.route('https://fonts.*/**', lambda r: r.fulfill(status=200, content_type='text/css', body=''))
    g.on('console', lambda m: g.errs.append(m.type + ': ' + m.text) if m.type in ('error', 'warning') and 'GL Driver' not in m.text and 'serialize' not in m.text else None); g.on('pageerror', lambda e: g.errs.append('PAGE ' + str(e)))
    if manual: g.add_init_script('self.__manual=true')
    g.goto(URL); poll(g)
    if g.query_selector('#load.bad'): raise RuntimeError(g.inner_text('#loadtext'))
    return b, g
def shot(g, name, n=3): g.evaluate('n=>{for(let i=0;i<n;i++)__game.draw()}', n); g.screenshot(path=os.path.join(SHOTS, name + '.png'), timeout=120000)

class Report:
    def __init__(self): self.res = []
    def __call__(self, name, good, info=''): self.res.append((bool(good), name)); print(('PASS ' if good else 'FAIL ') + name, '' if good else info, flush=True); return bool(good)
    def end(self):
        bad = [n for o, n in self.res if not o]; print(f'\n{len(self.res) - len(bad)} of {len(self.res)} checks passed'); print('FAILED:', bad, flush=True); sys.exit(1 if bad else 0)

# ---- working on the car by touch only ----
W, H = 844, 390
FIND="""([id,tool])=>{const G=__game,P=G.parts[id],pl=G.player;G.select(null);if(!pl.focus||pl.focus.corner!==P.region||P.region===null){pl.leave();G.focusPart(id)}const f=pl.focus,V=G.camera.position.clone(),[a0,a1,p0,p1]=f.lim;f.pan.set(0,0,0);
 const has=G.state.present(id),free=(x,y)=>x>2&&y>2&&x<%d-2&&y<%d-2&&document.elementFromPoint(x,y)?.tagName==='CANVAS';
 const spots=()=>{G.scene.updateMatrixWorld(true);const o=[],push=u=>{const s=u.project(G.camera);if(s.z<1)o.push([Math.round((s.x+1)*%d/2),Math.round((1-s.y)*%d/2)])};if(P.fastener||G.state.small(id))push(G.picker.head(P));else P.object.traverse(m=>{if(!m.isMesh)return;let q=m;while(q.userData.id===undefined)q=q.parent;if(q!==P.object)return;const a=m.geometry.attributes.position;for(let i=0;i<a.count;i+=Math.max(1,a.count/14|0))push(V.clone().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld))});return o};
 const settle=()=>{for(let i=0;i<9;i++)pl.update(.25);G.thin()};const A=[0,.12,-.12,.24,-.24,.36,-.36,.5,-.5].map(k=>f.a+k*(a1-a0)),Ps=[0,.2,.4,.6,.8,1].map(k=>p0+k*(p1-p0));Ps.unshift(f.p);let n=0;
 for(const d of[(f.near+f.far)/2,f.near*1.35,f.far*.95])for(const p of Ps)for(const a of A){if(a<a0||a>a1)continue;f.a=a;f.p=p;f.d=d;settle();n++;for(const[x,y]of spots()){if(!free(x,y))continue;const h=G.picker.pick(x,y,f.corner,null,tool);if(h.id===id&&!!h.mount===!has)return[x,y,+a.toFixed(2),+f.p.toFixed(2),n]}}return null}"""%(W,H,W,H)
RUN="""([id,t])=>{const G=__game,p=G.parts[id],V=G.camera.position.clone(),o={gap:9,ang:9,tool:false,jump:0,hand:9,cam:9};let last=null;for(let i=0;i<500&&G.busy;i++){G.tick(.025);G.scene.updateMatrixWorld(true);const op=G.rig.op;if(!op)break;const w=p.object.getWorldPosition(V.clone());if(last&&p.object.visible)o.jump=Math.max(o.jump,w.distanceTo(last));last=w;
 if(t!=='hand'&&G.rig.active){const T=G.rig.tools[t];o.tool=T.visible;const tip=T.getWorldPosition(V.clone()),ax=V.clone().set(1,0,0).applyQuaternion(T.quaternion),pa=V.clone().set(1,0,0).applyQuaternion(p.object.userData.rest).transformDirection(p.object.parent.matrixWorld),d=tip.sub(w),al=d.dot(pa);if(Math.abs(al)<.02){o.gap=Math.min(o.gap,d.addScaledVector(pa,-al).length());o.ang=Math.min(o.ang,ax.angleTo(pa))}}
 if(t==='hand')for(const h of[G.rig.r,G.rig.l]){const c=h.root.localToWorld(V.clone().set(0,-.03,-.09)),b=new G.THREE.Box3().setFromObject(p.object);o.hand=Math.min(o.hand,b.distanceToPoint(c))}}return o}"""

class Mechanic:
    """Finds a component by swinging the camera within the player's own limits, then taps it twice, like a player would."""
    def __init__(self, g, report):
        self.g, self.ok, self.slow = g, report, []; g.evaluate("()=>{const G=__game;G.quality('low');G.step=s=>{for(let i=0;i<Math.round(s/.025);i++)G.tick(.025)}}")
    def js(self, code, *a): return self.g.evaluate(code, *a)
    def st(self, e): return self.g.evaluate("()=>{const G=__game,s=G.state.s;return " + e + "}")
    def step(self, s): self.g.evaluate("s=>__game.step(s)", s)
    def msg(self): return self.g.inner_text('#msg')
    def tap(self, q): self.g.touchscreen.tap(q[0], q[1])
    def tool(self, t):
        if self.st('G.tool') == t: return
        if not self.g.locator(f'#tools [data-i={t}]').count(): self.g.tap('#tools [data-act=tools]')
        self.g.tap(f'#tools [data-i={t}]'); self.step(.5)
    def find(self, id, tool): return self.js(FIND, [id, tool])
    def tap2(self, id, tool):
        """select and work, without judging: for operations that should be refused"""
        self.tool(tool); q = self.find(id, tool)
        if not q: return 'not found'
        self.tap(q); self.tap(q); return self.msg()
    def do(self, id, verb, choose=None, during=None):
        st, js = self.st, self.js; captive = st(f"!!G.state.by['{id}'].carrier"); t = 'flare' if captive else 'torque' if verb == 'tighten' else st(f"G.state.by['{id}'].tool"); self.tool(t); q = self.find(id, t)
        if not q: return self.ok(f'{verb} {id}', False, 'cannot be seen or picked from any camera angle')
        if q[4] > 60: self.slow.append((id, q[2:]))
        self.tap(q); sel = st('G.sel') == id; mount = st('G.mount'); off = not st('G.busy'); vis = st(f"G.parts['{id}'].object.visible")
        if self.g.locator('#choice:not([hidden])').count(): (self.g.locator('#choice button', has_text=choose).last if isinstance(choose, str) else self.g.locator('#choice button').nth(choose or 0)).tap(); sel = sel or st('G.sel') == id
        elif choose is not None: self.ok(f'{id}: the choice of parts is offered', False)
        self.tap(q); started = st('G.busy'); why = '' if started else self.msg()
        if during: during()
        a = js(RUN, [id, t]); self.step(.6); s = st(f"G.state.part('{id}')"); good = {'remove': not s['on'], 'install': s['on'], 'tighten': s['on'] and s['tight'], 'hang': bool(s.get('hung')) and not s['on'], 'unhang': s['on'], 'operate': True}[verb]
        held = (a['tool'] and a['gap'] < .0015 and a['ang'] < .02) if t != 'hand' else a['hand'] < .09
        home = not s['on'] or js("id=>{const p=__game.parts[id];return p.object.position.distanceTo({x:p.mount[0],y:p.mount[1],z:p.mount[2]})<1e-4&&Math.abs(p.object.scale.x-1)<1e-6}", id)
        r = dict(sel=sel, mount=mount, off=off, vis=vis, started=started, good=good, home=home, held=held, clear=st('G.sel') is None, why=why, **a, msg=self.msg()); c = sel and off and vis and started and good and home and held and r['clear'] and a['jump'] < .2 and mount == (verb == 'install'); self.ok(f'{verb} {id}', c, r); return c
    def work(self, id, tool, name, check, during=None):
        """a brake service operation: tap twice with the tool, watch it run, then judge the result"""
        self.tool(tool); q = self.find(id, tool)
        if not q: return self.ok(name, False, 'cannot be seen or picked')
        self.tap(q); sel = self.st('G.sel') == id and not self.st('G.busy'); self.tap(q); started = self.st('G.busy')
        if during: self.step(during[1]); shot(self.g, during[0])
        a = self.js("""t=>{const G=__game;let vis=false,n=0,see=0;for(let i=0;i<500&&G.busy;i++){G.tick(.025);if(t!=='hand'&&G.rig.active&&G.rig.op){vis=vis||G.rig.tools[t].visible;if(i%8===0){G.scene.updateMatrixWorld(true);const o=G.camera.position.clone(),w=G.rig.tools[t].getWorldPosition(G.camera.position.clone());if(G.rig.op.p.type==='resv')w.y+=.1;n++;see+=G.picker.clear(w,G.rig.op.p.id,.03)?1:0}}}return{vis,seen:n?see/n:1}}""", tool); self.step(.5)
        return self.ok(name, sel and started and (tool == 'hand' or a['vis'] and a['seen'] >= .5) and check(), dict(sel=sel, started=started, msg=self.msg(), **a))


class Lift:
    """Works the vehicle lift the way a player does: walk to the post, tap a control twice, tap again to let go."""
    def __init__(self, g): self.g = g; g.evaluate("()=>{const G=__game;G.step??=s=>{for(let i=0;i<Math.round(s/.025);i++)G.tick(.025)}}")
    def js(self, code, *a): return self.g.evaluate(code, *a)
    def step(self, s): self.js("s=>__game.step(s)", s)
    def stand(self): self.js("()=>{const G=__game,P=G.player;P.leave();P.settle=false;P.pos.set(-2.95,1.64,.56);P.yaw=-Math.PI/2;P.pitch=-.1;G.select(null);G.step(.4)}")
    def spot(self, id):
        return self.js("""id=>{const G=__game,p=G.parts[id],V=G.camera.position.clone();G.scene.updateMatrixWorld(true);const o=[];p.object.traverse(m=>{if(!m.isMesh)return;const a=m.geometry.attributes.position;for(let i=0;i<a.count;i+=Math.max(1,a.count/30|0)){const s=V.clone().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld).project(G.camera);if(s.z<1)o.push([Math.round((s.x+1)*%d/2),Math.round((1-s.y)*%d/2)])}});const f=G.player.focus?.corner;
          return o.filter(([x,y])=>x>2&&y>2&&x<%d&&y<%d&&document.elementFromPoint(x,y)?.tagName==='CANVAS'&&G.picker.pick(x,y,f,null,G.tool).id===id).sort((a,b)=>a[0]-b[0]).at(-1>>1)||null}""".replace('.at(-1>>1)', '[0]') % (W, H, W-2, H-2), id)
    def tap(self, q): self.g.touchscreen.tap(q[0], q[1])
    def at(self):
        if self.js("()=>__game.player.focus?.corner") != 'lift':
            self.stand(); self.tap(self.spot('lift:raise')); self.step(1.6)
    def use(self, id):
        self.at(); self.js("()=>__game.select(null)"); q = self.spot('lift:' + id); self.tap(q); self.step(.1); self.tap(q)
    def let_go(self): self.tap((300, 200))
    def wait(self, js, n=400):
        for _ in range(n):
            if self.js(js): return True
            self.step(.1)
        return False
    def up(self, level=7):
        self.use('raise'); self.wait(f"()=>__game.machine.level>={level}"); self.let_go(); self.rest()
    def down(self, level=0):
        self.use('locks'); self.wait("()=>!__game.busy"); self.use('lower'); self.wait(f"()=>!__game.machine.moving&&!__game.busy||__game.machine.level<={level}&&__game.machine.y>0&&{level}>0"); self.let_go(); self.rest()
    def rest(self): self.wait("()=>!__game.busy&&!__game.machine.moving"); self.step(.2)
    def leave(self):
        if self.js("()=>!!__game.player.focus"): self.g.tap('#back'); self.step(.6)
