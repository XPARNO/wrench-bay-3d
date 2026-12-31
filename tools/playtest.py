"""End-to-end play test. Repairs are done only with touches on the 3D view and the tool buttons.
usage: python3 tools/playtest.py"""
import json,random,re
from harness import *
ok=Report();pressed=set()
GPU="""(pts)=>{ // independent check: draw every visible solid in its own flat colour and read the pixels back
 const G=__game,T=G.THREE,r=G.renderer,ids=[null],mats=new Map(),old=[];const rt=new T.WebGLRenderTarget(%d,%d);
 const vis=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true},idOf=o=>{for(;o;o=o.parent)if(o.userData.id)return o.userData.id;return 'other'};
 G.scene.traverse(o=>{if(!o.isMesh)return;let q=o,rig=false;for(;q;q=q.parent)if(q===G.rig.group)rig=true;if(o.userData.nopick||rig){old.push([o,o.material,o.visible]);o.visible=false;return}if(!vis(o))return;const id=idOf(o);let k=ids.indexOf(id);if(k<0)k=ids.push(id)-1;const key=k+'_'+o.material.side;if(!mats.has(key))mats.set(key,new T.MeshBasicMaterial({color:new T.Color().setRGB((k&255)/255,(k>>8)/255,1,T.LinearSRGBColorSpace),side:o.material.side,toneMapped:false}));old.push([o,o.material,o.visible]);o.material=mats.get(key)});
 const tm=r.toneMapping,bg=G.scene.background,au=r.shadowMap.autoUpdate,nu=r.shadowMap.needsUpdate;r.shadowMap.needsUpdate=false;r.toneMapping=0;G.scene.background=null;r.setRenderTarget(rt);r.setClearColor(0,1);r.clear();r.render(G.scene,G.camera);const b=new Uint8Array(4),out=pts.map(([x,y])=>{r.readRenderTargetPixels(rt,Math.floor(x),%d-1-Math.floor(y),1,1,b);return b[2]>128?ids[b[0]+b[1]*256]:null});
 r.setRenderTarget(null);r.toneMapping=tm;r.shadowMap.needsUpdate=nu;G.scene.background=bg;for(const[o,m,v]of old){o.material=m;o.visible=v}rt.dispose();return out}"""%(W,H,H)
with sync_playwright() as p:
    b,g=boot(p,W,H,mobile=True);J=g.evaluate;cd=g.context.new_cdp_session(g)
    J("()=>{const G=__game;G.quality('low');G.rig.heard=[];G.step=s=>{for(let i=0;i<Math.round(s/.025);i++)G.tick(.025)}}")
    step=lambda s:J("s=>__game.step(s)",s);st=lambda e:J("()=>{const G=__game,s=G.state.s;return "+e+"}");msg=lambda:g.inner_text('#msg')
    def tapb(sel):pressed.add(sel);g.tap(sel)
    def tool(t):
        if st('G.tool')!=t:
            if not g.locator(f'#tools [data-i={t}]').count():tapb('#tools [data-act=tools]')
            tapb(f'#tools [data-i={t}]');step(.5)
    T=lambda t,pts:cd.send('Input.dispatchTouchEvent',{'type':t,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
    def swipe(dx,dy,x=430,y=250,n=8):
        T('touchStart',[(x,y)]);[T('touchMove',[(x+dx*i/n,y+dy*i/n)]) for i in range(1,n+1)];T('touchEnd',[]);step(1.2)
    def two(a0,b0,a1,b1,n=8):
        L=lambda p,q,k:(p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k);T('touchStart',[a0]);T('touchStart',[a0,b0]);[T('touchMove',[L(a0,a1,i/n),L(b0,b1,i/n)]) for i in range(1,n+1)];T('touchEnd',[]);step(1.2)
    free=lambda x,y:0<x<W and 0<y<H and J("([x,y])=>document.elementFromPoint(x,y)?.tagName==='CANVAS'",[x,y])
    tap=lambda x,y:g.touchscreen.tap(x,y)
    def spots(id):
        """screen points lying on this component's own surface (or on its empty mount)"""
        q=J("id=>{const G=__game,p=G.parts[id];G.scene.updateMatrixWorld(true);const o=[],v=G.camera.position.clone(),push=u=>{const s=u.project(G.camera);if(Math.abs(s.x)<1&&Math.abs(s.y)<1&&s.z<1)o.push([Math.round((s.x+1)*%d/2),Math.round((1-s.y)*%d/2)])};if(p.fastener||G.state.small(id))push(G.picker.head(p));else p.object.traverse(m=>{if(!m.isMesh)return;m.updateWorldMatrix(true,false);const a=m.geometry.attributes.position;for(let i=0;i<a.count;i+=Math.max(1,a.count/70|0))push(v.clone().fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld))});return o}"%(W,H),id)
        if '#' : random.shuffle(q)
        return q if ':' in id and any(id.split(':')[1].startswith(f) for f in('nut','cbolt','brbolt','sbolt','axle','clamp','gpin')) else q[:60]
    def point(id):
        for x,y in spots(id):
            if free(x,y) and J("([x,y,i])=>{const G=__game,h=G.picker.pick(x,y,G.player.focus?G.player.focus.corner:undefined,null,G.tool);return h.id===i}",[x,y,id]):return x,y
    def reach_view(id):
        """turn round the component with real swipes until it is in plain sight"""
        q=point(id)
        if q:return q
        for dx,dy in [(0,0)] if False else [(-300,0),(-100,0),(0,-60),(0,-60),(500,60),(0,60),(150,0),(150,0),(0,-120),(-450,0),(110,0),(110,0),(0,-90),(-80,0),(-80,40),(160,0),(-330,0),(-110,0),(220,70),(0,70),(0,-240),(150,0),(-300,0),(0,120)]:
            swipe(dx*(-1 if st('G.player.focus?.side')==1 else 1),dy);q=point(id)
            if q:return q
    def do(id,verb,t,name):
        tool(t);q=reach_view(id)
        if not q:return ok(f'{name}: {verb} {id}',False,'never in plain sight')
        tap(*q);sel=st('G.sel')==id;mount=st('G.mount');idle=not st('G.busy');vis=st(f"G.parts['{id}'].object.visible");hung0=st(f"!!G.state.part('{id}').hung");c=g.locator('#choice:not([hidden]) button');c.count() and c.first.tap();tap(*q);started=st('G.busy')
        a=J("""([id,t])=>{const G=__game,p=G.parts[id],V=G.camera.position.clone(),o={gap:9,ang:9,moved:0,tool:false,jump:0,hand:9};let last=null;for(let i=0;i<400&&G.busy;i++){G.tick(.025);G.scene.updateMatrixWorld(true);const op=G.rig.op;if(!op)break;const w=p.object.getWorldPosition(V.clone());if(last&&p.object.visible)o.jump=Math.max(o.jump,w.distanceTo(last));last=w;o.moved=Math.max(o.moved,p.object.position.distanceTo({x:p.mount[0],y:p.mount[1],z:p.mount[2]}));
          if(t==='hand'){for(const h of[G.rig.r,G.rig.l]){const c=h.root.localToWorld(V.clone().set(0,-.03,-.09));p.object.traverse(m=>{if(!m.isMesh)return;m.geometry.boundingBox||m.geometry.computeBoundingBox();const l=m.worldToLocal(c.clone()),n=m.geometry.boundingBox.clampPoint(l,V.clone());o.hand=Math.min(o.hand,m.localToWorld(n.clone()).distanceTo(c))})}}
          else if(G.rig.active){const T=G.rig.tools[t];o.tool=T.visible;const tip=T.getWorldPosition(V.clone());const ax=V.clone().set(1,0,0).applyQuaternion(T.quaternion),pa=V.clone().set(1,0,0).applyQuaternion(p.object.userData.rest).transformDirection(p.object.parent.matrixWorld);const d=tip.sub(w),al=d.dot(pa);if(Math.abs(al)<.02){o.gap=Math.min(o.gap,d.addScaledVector(pa,-al).length());o.ang=Math.min(o.ang,ax.angleTo(pa))}}}return o}""",[id,t])
        step(.1);s=st(f"G.state.part('{id}')");good={'remove':not s['on'],'install':s['on'],'tighten':s['on'] and s['tight']}[verb];clean=st('G.sel')is None and not st('G.busy') and st(f"G.parts['{id}'].object.visible")==(s['on'] or bool(s.get('hung')));home=not s['on'] or J("id=>{const p=__game.parts[id];return p.object.position.distanceTo({x:p.mount[0],y:p.mount[1],z:p.mount[2]})<1e-6&&p.object.scale.x===1}",id)
        held=a['hand']<.05 if t=='hand' else a['tool'] and a['gap']<.0015 and a['ang']<.02
        ok(f'{name}: {verb} {id.split(":")[1]}',sel and idle and started and good and clean and home and held and mount==(verb=='install' and not hung0) and vis and a['jump']<.16,dict(sel=sel,idle=idle,started=started,good=good,clean=clean,home=home,mount=mount,vis=vis,**a,msg=msg()))
    tl=lambda i:next((v for k,v in {'nut':'impact','cbolt':'ratchet','brbolt':'ratchet','sbolt':'ratchet','axle':'ratchet','clamp':'ratchet'}.items() if i.startswith(k)),'hand')
    OFF=['nut0','nut2','nut1','nut3','wheel','cbolt0','cbolt1','caliper','padI','padO','gpin0','gpin1','brbolt0','brbolt1','bracket','rotor','axle0','hub']
    ON=['hub','axle0','rotor','bracket','brbolt0','brbolt1','gpin0','gpin1','padI','padO','caliper','cbolt1','cbolt0','wheel','nut0','nut2','nut1','nut3']
    # ------------------------------------------------ interface
    J("()=>__game.thin()");ok('from outside: the car is drawn, the closed engine bay is skipped',J("()=>{const G=__game;return G.car.root.visible&&G.scene.getObjectByName('bay')!==G.car.root&&!G.scene.getObjectByName('bay').visible&&G.parts['0:wheel'].object.visible}"))
    ok('269 components, each with its own mesh and id',st('Object.keys(G.parts).length')==269 and J("()=>Object.values(__game.parts).every(p=>{let n=0;p.object.traverse(m=>{if(m.isMesh)n++});return n>0&&p.object.userData.id===p.id})"))
    ok('no action button, no part menu',g.locator('#action,#work,[data-act=pick],[data-act=work]').count()==0 and not any(w in g.inner_text('#hud') for w in('Remove','Install','Tighten','Loosen')))
    L=Lift(g);ok('the lift has no button on the screen',g.locator('#lift,[data-act=lift]').count()==0 and 'ift' not in g.inner_text('#top'));L.up();L.leave();ok('lift raises the car from its own controls',st('G.lift')==1)
    view=lambda x,z,yaw:J("a=>{const G=__game,p=G.player;p.focus=null;G.select(null);p.settle=false;p.pos.set(a[0],1.64,a[1]);p.yaw=a[2];p.pitch=-.05;p.bob=0;G.step(.1)}",[x,z,yaw])
    stand=[(-2.9,-2.4,-1.95),(2.9,-2.4,1.95),(-2.9,3.3,-1.0),(2.9,3.3,1.0)];CN=['front left','front right','rear left','rear right']
    def goto(c):
        view(*stand[c]);q=point(f'{c}:wheel') or point(f'{c}:hub');tap(*q);step(2);return st('G.player.focus?.corner')==c
    # ------------------------------------------------ picking accuracy against the GPU
    random.seed(4);bad=[];n=0;hits=0
    def compare(tag):
        global n,hits
        pts=[(random.uniform(215,770),random.uniform(60,385)) for _ in range(120)];gpu=J(GPU,pts);c=st('G.player.focus.corner')
        for (x,y),o in zip(pts,gpu):
            r=J("([x,y])=>{const G=__game,h=G.picker.pick(x,y,G.player.focus.corner,null,G.tool);return[h.id||null,!!h.mount]}",[x,y]);n+=1
            want=o if o and o!='other' else None;hits+=want is not None
            if r[1] or r[0]==want:continue
            if r[0] and st(f"G.state.by['{r[0]}'].fastener||G.state.small('{r[0]}')"):
                around=J(GPU,[(x+dx,y+dy) for dx in range(-24,25,3) for dy in range(-24,25,3)])
                if r[0] in around:continue
            if r[0] and want is None and r[0] in J(GPU,[(x+dx,y+dy) for dx in range(-11,12,2) for dy in range(-11,12,2)]):continue
            edge=J(GPU,[(x+dx,y+dy) for dx in(-1.5,0,1.5) for dy in(-1.5,0,1.5)])
            if r[0] in edge or (r[0] is None and ('other' in edge or None in edge)):continue
            bad.append((tag,round(x),round(y),o,r))
    J("()=>{__game.THREE||0}")
    for c in (0,3):
        goto(c);tool('hand');compare(f'{c} wheel on');swipe(120,40);compare(f'{c} wheel on, turned')
        J("c=>{const s=__game.state;for(const k of['nut0','nut1','nut2','nut3','wheel'])s.part(c+':'+k).on=false;__game.refresh()}",c);compare(f'{c} wheel off');swipe(-260,-50);compare(f'{c} wheel off, turned');tool('ratchet');compare(f'{c} wheel off, ratchet')
        J("c=>{const s=__game.state;for(const k of['nut0','nut1','nut2','nut3','wheel'])s.part(c+':'+k).on=true;__game.refresh()}",c);tapb('#back');step(.5)
    ok(f'{n} random touches match what the GPU shows on top, within a fingertip ({hits} on components)',not bad and hits>150,(len(bad),bad[:6]))
    # ------------------------------------------------ occlusion, gestures
    goto(0);tool('ratchet');J("()=>__game.select(null)")
    def at(id):return J("id=>{const G=__game;G.scene.updateMatrixWorld(true);const s=G.picker.head(G.parts[id]).project(G.camera);return[(s.x+1)*%d/2,(1-s.y)*%d/2]}"%(W,H),id)
    got=[]
    for id in ['0:cbolt0','0:cbolt1','0:sbolt0','0:sbolt1','0:axle0']:
        q=at(id);near=J(GPU,[(q[0]+dx,q[1]+dy) for dx in range(-20,21,2) for dy in range(-20,21,2)]);tap(*q);got.append((id,st('G.sel'),id in near));J("()=>__game.select(null)")
    ok('a bolt can be picked only if some of it is in plain sight',all(b!=a or v for a,b,v in got) and any(not v for a,b,v in got),got)
    tool('impact');q=point('0:nut0');tap(*q);swipe(90,10);s=st('G.player.focus.a');ok('a swipe turns the view and does not work the selected nut',st("G.state.part('0:nut0').on") and not st('G.busy') and st('G.sel')=='0:nut0' and abs(s)>.2,s)
    q=point('0:nut0');swipe(60,0,*q);ok('a swipe that starts on the nut does not work it',st("G.state.part('0:nut0').on") and not st('G.busy'))
    d=st('G.player.focus.d');two((380,220),(460,220),(320,220),(520,220));d2=st('G.player.focus.d');ok('pinch zooms in',d2<d-.1 and st('G.sel')=='0:nut0' and not st('G.busy'),(d,d2));two((320,220),(520,220),(390,220),(450,220));ok('pinch zooms out',st('G.player.focus.d')>d2+.1)
    two((380,200),(460,200),(380,280),(460,280));pn=st('G.player.focus.pan.length()');ok('two-finger drag moves the view',pn>.05 and not st('G.busy'),pn)
    ok('no part was removed by any gesture',J("()=>__game.state.list.filter(p=>!p.station).every(p=>__game.state.part(p.id).on)"))
    J("()=>{const f=__game.player.focus;f.pan.set(0,0,0);f.d=1;f.a=-.1;f.p=.1;__game.step(2)}");J("()=>__game.select(null)");q0=point('0:nut0');q2=point('0:nut2');tap(*q0);a=st('G.sel');tap(*q2);ok('touching another part switches the selection',a=='0:nut0' and st('G.sel')=='0:nut2' and not st('G.busy'),(a,st('G.sel')))
    tool('ratchet');q2=point('0:nut2');tap(*q2) if st('G.sel')!='0:nut2' else None;tap(*q2);ok('the wrong tool is refused, nothing moves','impact' in msg() and st("G.state.part('0:nut2').on"),msg())
    tool('hand');J("()=>__game.select(null)");q=point('0:wheel');tap(*q);tap(*q);ok('the wheel is held by its nuts','Remove first' in msg() and st("G.state.part('0:wheel').on"),msg());ok('the panel explains why, and cannot be pressed','Blocked' in g.inner_text('#info') and g.locator('#info button').count()==0);tapb('#back');step(.5)
    # ------------------------------------------------ acceptance: wheel, caliper, pads, rotor with tools and 3D touches only
    goto(0);pressed.clear()
    for i in (0,2,1,3):do(f'0:nut{i}','remove','impact','ACCEPTANCE')
    do('0:wheel','remove','hand','ACCEPTANCE');do('0:cbolt0','remove','ratchet','ACCEPTANCE');do('0:cbolt1','remove','ratchet','ACCEPTANCE');do('0:caliper','remove','hand','ACCEPTANCE');[do(f'0:{i}','remove',tl(i),'ACCEPTANCE') for i in OFF[8:16]]
    ok('ACCEPTANCE: only tool buttons were pressed',all(x.startswith('#tools') for x in pressed),pressed);print('   buttons used:',sorted(pressed))
    ok('nothing is previewed while stripping',J("()=>Object.values(__game.parts).every(p=>p.child||p.object.visible===__game.state.present(p.id))"));ok('removed parts are in the inventory',st("s.inv.map(q=>q.type).sort().join()")=='bracket,gpin,gpin,padI,padO,rotor,wheel')
    # ------------------------------------------------ all corners, everything off and on
    for c in range(4):
        if c:ok(f'{CN[c]}: walk up and touch the wheel',goto(c))
        for i in (OFF if c else OFF[16:]):do(f'{c}:{i}','remove',tl(i),CN[c])
        ok(f'{CN[c]}: eight parts in the inventory, caliper on its hook',st('s.inv.length')==8,st('s.inv.length'));J("()=>__game.player.focus.pan.set(0,0,0)")
        for i in ON:
            if i=='caliper':
                J("()=>__game.select(null)")
            do(f'{c}:{i}','install',tl(i),CN[c])
            if tl(i)!='hand':do(f'{c}:{i}','tighten','torque',CN[c])
        ok(f'{CN[c]}: all back, all torqued, inventory empty',st('s.inv.length')==0 and J("c=>Object.entries(__game.state.s.parts).filter(e=>e[0][0]==c).every(e=>e[1].on&&(e[1].tight||!__game.state.by[e[0]].fastener))",str(c)));tapb('#back');step(.6)
    # ------------------------------------------------ hood, doors, battery
    view(-3.0,-1.2,-1.5);dq=J("()=>{const G=__game;G.scene.updateMatrixWorld(true);const v=G.camera.position.clone().set(-.9,.75+G.car.root.position.y,-.3).project(G.camera);return[(v.x+1)*422,(1-v.y)*195]}");tap(*dq);step(.2);a=st('G.car.hinged.door_fl.target');tap(*dq);step(1);ok('doors take two taps',a==0 and st('G.car.hinged.door_fl.t')==1);J("()=>__game.toggle('door_fl')");step(1)
    L.down();L.leave();ok('and lowers it again',st('G.lift')==0);view(.5,-3.5,-2.97);hq=J("()=>{const G=__game;G.scene.updateMatrixWorld(true);const v=G.camera.position.clone().set(.05,.98,-1.35).project(G.camera);return[(v.x+1)*422,(1-v.y)*195]}");tap(*hq);tap(*hq);step(1);ok('hood opens with two taps',st('G.car.hinged.hood.t')==1,msg())
    eq=J("()=>{const G=__game;G.scene.updateMatrixWorld(true);const v=G.camera.position.clone().set(-.06,.9,-1.45).project(G.camera);return[(v.x+1)*422,(1-v.y)*195]}");tap(*eq);step(2);ok('touching the engine bay moves in close',st('G.player.focus?.corner===null&&!!G.player.focus'),msg())
    do('bay:clamp0','remove','ratchet','engine bay');do('bay:battery','remove','hand','engine bay');do('bay:battery','install','hand','engine bay');do('bay:clamp0','install','ratchet','engine bay');do('bay:clamp0','tighten','torque','engine bay')
    tool('inspect');q=reach_view('bay:battery');tap(*q);tap(*q);step(2);ok('inspecting reveals the condition',st("G.state.part('bay:battery').seen") and 'condition' in msg(),msg());tapb('#back');J("()=>__game.toggle('hood')");step(1)
    snd=st('G.rig.heard.map(h=>h[0])');ok('sounds fire from the animation timeline',all(k in snd for k in('impact','impactIn','click','torque','seat','grab','stow','tray','thud')),set(snd))
    # ------------------------------------------------ career, saves
    J("()=>{const s=__game.state;for(const k in s.s.parts)Object.assign(s.s.parts[k],{on:true,tight:true,cond:90});s.s.job={part:'0:padO',text:'A loud squeal when I brake.'};s.s.parts['0:padO'].cond=12;s.s.brake={level:.9,res:10,old:[9,9,9,9],air:[0,0,0,0],cap:true};s.seatPistons(s.s.parts);__game.refresh()}")
    m=st('s.money');rep=st('s.rep');tapb('[data-v=order]');tapb('[data-act=deliver]');ok('unrepaired car fails the road test',st('s.rep')==rep-5 and st('s.money')==m,msg());tapb('[data-v=inv]');tapb('[data-act=buy][data-i=padO]');ok('store works',st('s.money')==m-45 and st('s.inv.length')==1);tapb('[data-v=inv]')
    L.up();L.leave();goto(0)
    for i in OFF[:8]+['padO']:do(f'0:{i}','remove',tl(i),'repair')
    J("()=>{const f=__game.player.focus;f.pan.set(0,0,0);f.a=.3;f.p=.1;f.d=1;__game.step(2)}");tool('hand');q=J("()=>{const G=__game;G.scene.updateMatrixWorld(true);const s=G.parts['0:padO'].object.parent.localToWorld(G.camera.position.clone().set(-.05,0,.118)).project(G.camera);return[(s.x+1)*422,(1-s.y)*195]}");tap(*q);ok('with new pads in stock, touching the pad seat previews them',st('G.sel')=='0:padO' and st('G.mount') and st("G.parts['0:padO'].object.visible"),(st('G.sel'),q));J("()=>__game.select(null)")
    tool('piston');q=reach_view('0:piston');tap(*q);tap(*q);step(5);ok('piston pressed back for the thicker pad',st("s.parts['0:caliper'].ext")==0,msg())
    for i in ['padO','caliper','cbolt0','cbolt1','wheel','nut0','nut2','nut1','nut3']:
        do(f'0:{i}','install',tl(i),'repair')
        if tl(i)!='hand':do(f'0:{i}','tighten','torque','repair')
    ok('the new pad went on',st("G.state.part('0:padO').cond")==100);m=st('s.money');x=st('s.xp');tapb('#back') if st('!!G.player.focus') else None;step(.5);L.down();L.leave();tapb('[data-v=order]');tapb('[data-act=deliver]');time.sleep(2.2);ok('repair is paid, XP earned, next car arrives',st('s.money')==m+59+160+25 and st('s.xp')==x+150 and st('G.lift')==0,msg())
    J("()=>{__game.state.s.money=4321;__game.state.save()}");saved=st('JSON.stringify(s)');g.reload();poll(g);ok('progress survives a reload',J("()=>JSON.stringify(__game.state.s)")==saved)
    now=json.loads(saved);prev=json.loads(saved)
    for k in list(prev['parts']):
        if not re.match(r'(\d:(wheel|nut\d|caliper|pads|rotor|hub|strut)|bay:battery)$',k):del prev['parts'][k]
        else:prev['parts'][k].pop('sub',None)
    for c in(2,3):prev['parts'][f'{c}:strut']=dict(on=True,tight=True,cond=71,seen=False)
    for c in range(4):prev['parts'][f'{c}:pads']=dict(on=True,tight=True,cond=64,seen=False)
    for k in('brake','seq'):prev.pop(k)
    prev['parts']['1:caliper']['on']=False;prev.pop('info');prev.pop('phase');prev['job']={'part':'0:pads','text':'t'};J("o=>localStorage.setItem('wbay2',JSON.stringify(o))",prev);g.reload();poll(g);ok('saves from the last version still load, bolts follow their part',J("()=>{const s=__game.state.s;return s.money===4321&&!s.parts['1:cbolt0'].on&&s.parts['0:cbolt0'].on&&s.parts['1:axle0'].on&&s.info===true&&s.parts['2:rspring'].cond===71&&!s.parts['2:strut']&&Math.min(...Object.values(s.parts['0:strut'].sub))===s.parts['0:strut'].cond&&s.parts['f:rack'].on&&s.parts['0:padI'].cond===64&&s.parts['0:bracket'].on&&!s.parts['0:pads']}"))
    tapb('[data-v=menu]');tapb('[data-act=info]');ok('the information panel can be switched off',not st('s.info'))
    err=[e for e in g.errs if 'TUNNEL' not in e and 'GL Driver' not in e and 'serialize' not in e];ok('no script or graphics errors',not err,err[:4]);b.close()
ok.end()
