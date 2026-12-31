"""Every removable part and fastener of the whole car off and back on, by touching it in the 3D view, plus both stations.
usage: python3 tools/test_all_parts.py [refit] [nostation]      refit = take off by rules only, test the refitting by touch"""
import sys
from harness import *
ok=Report();only=sys.argv[1:]
with sync_playwright() as p:
    b,g=boot(p,W,H);J=g.evaluate;m=Mechanic(g,ok);do,st,tool,step,msg=m.do,m.st,m.tool,m.step,m.msg
    J("()=>{const G=__game;for(const k in G.state.s.parts)if(!/comp:|press:/.test(k)){const q=G.state.s.parts[k];q.cond=90;for(const i in q.sub||{})q.sub[i]=90}G.state.seatPistons(G.state.s.parts);G.state.s.brake.level=.05;G.state.s.inv=[];G.state.s.job={part:'0:padO',text:'t'};G.refresh()}")
    order=J("""()=>{const G=__game,S=G.state,on={},L=S.list.filter(p=>!p.station&&!p.control);for(const p of S.list)on[p.id]=true;const out=[];let g;const rank=p=>p.region===null?-2:/banjo|hfit/.test(p.type)&&p.corner===0?-.5:p.type==='wheel'||p.type==='nut'?p.corner-.7:p.type==='banjo'?p.corner-.5:p.region===0?0:p.region===1?1:p.region==='front'?1.9:p.region===2?2:p.region===3?3:5;do{g=false;for(const p of[...L].sort((a,b)=>rank(a)-rank(b)))if(on[p.id]&&p.blockedBy.every(b=>!on[b])){on[p.id]=false;out.push(p.id);g=true;break}}while(g);return out}""")
    print(len(order),'parts to take off');isbay=lambda i:st(f"G.state.by['{i}'].region===null");tops=[i for i in order if isbay(i)];body=[i for i in order if i not in tops]
    J("()=>{const G=__game;G.hinge('hood',1)}");[do(i,'remove') for i in tops];shot(g,'bay_bare');J("()=>{const G=__game;G.player.leave();G.hinge('hood',0);G.jumpLift(1)}")
    if 'refit' in only:J("""b=>{const S=__game.state,ctx={lift:1,open:()=>true};for(const i of b){const p=S.plan(i,ctx,S.by[i].tool);if(p.error)throw Error(i+p.error);S.commit(i,p.verb)}__game.refresh()}""",body)
    else:
        for i in body:do(i,'remove')
    ok('everything is off the car',J("()=>__game.state.list.filter(p=>!p.station&&!p.control).every(p=>!__game.state.part(p.id).on)"));ok('one inventory item per removed part',st('s.inv.length')==len([i for i in order if not st(f"G.state.by['{i}'].fastener")]))
    J("()=>{__game.player.leave();__game.step(.2)}");shot(g,'p1_bare',3)
    if 'nostation' not in only:
        # rebuild one strut and one control arm on the stations
        J("()=>{const s=__game.state.s,q=s.inv.find(i=>i.type==='strut');q.cond=q.sub.damper=20;const a=s.inv.find(i=>i.type==='arm');a.cond=a.sub.bushR=15;const h=s.inv.find(i=>i.type==='hub');h.cond=h.sub.bearing=18;const x=s.inv.find(i=>i.type==='shaft');x.cond=x.sub.bootO=12;s.money=9000;for(const t of['damper','bushR','bearing','bootO'])__game.state.buy(t);s.last='strut'}")
        n0=st('s.inv.length')
        do('comp:damper','install','strut assembly');ok('strut pieces appear together',J("()=>['comp:spring','comp:mount','comp:bnut0'].every(i=>__game.parts[i].object.visible)"));tool('ratchet');q=m.find('comp:bnut0','ratchet');g.touchscreen.tap(*q[:2]);g.touchscreen.tap(*q[:2]);ok('centre nut is refused while the spring is loaded','loaded' in msg() and st("G.state.part('comp:bnut0').on"),msg())
        do('comp:crank','operate');ok('the spring is visibly shorter',st("G.parts['comp:spring'].object.scale.y")<.75);shot(g,'p1_comp',3);do('comp:bnut0','remove');do('comp:mount','remove');do('comp:spring','remove');do('comp:crank','operate');do('comp:damper','remove');do('comp:damper','install');ok('the new shock went in',st("G.state.part('comp:damper').cond")==100)
        do('comp:spring','install');do('comp:crank','operate');do('comp:mount','install');do('comp:bnut0','install');do('comp:bnut0','tighten');do('comp:crank','operate');do('comp:damper','remove');ok('rebuilt strut is back in stock at full strength',J("()=>__game.state.s.inv.some(i=>i.type==='strut'&&i.sub.damper===100&&i.cond===90)"),st("JSON.stringify(s.inv.filter(i=>i.type=='strut'))"))
        for t,base,seq in [('arm','press:armb',['press:bushR']),('hub','press:hubb',['press:bearing']),('shaft','press:shaftb',['press:bclampO0','press:bootO'])]:
            J("t=>{__game.state.s.last=t}",t);do(base,'install',{'arm':'control arm','hub':'Hub and','shaft':'CV axle'}[t])
            for i in seq:do(i,'remove')
            if t=='arm':shot(g,'p1_press',3)
            for i in reversed(seq):
                do(i,'install')
                if 'clamp' in i:do(i,'tighten')
            do(base,'remove');ok(f'rebuilt {t} is good again',J("t=>__game.state.s.inv.filter(i=>i.type===t).every(i=>i.cond>=85)",t),st("JSON.stringify(s.inv.filter(i=>i.type=='%s'))"%t))
        ok('nothing lost or duplicated at the stations',st('s.inv.length')==n0,(n0,st('s.inv.length')))
        J("()=>{for(let i=__game.state.s.inv.length-1;i>=0;i--)if(['damper','bushR','bearing','bootO'].includes(__game.state.s.inv[i].type))__game.state.s.inv.splice(i,1)}")
    for i in reversed(body):
        do(i,'install')
        if st(f"G.state.by['{i}'].fastener"):do(i,'tighten')
    J("()=>{const G=__game;G.player.leave();G.jumpLift(0);G.hinge('hood',1)}")
    for i in reversed(tops):
        do(i,'install')
        if st(f"G.state.by['{i}'].fastener"):do(i,'tighten')
    ok('car complete, every fastener torqued, inventory empty',J("()=>__game.state.list.filter(p=>!p.station).every(p=>__game.state.part(p.id).on&&(__game.state.part(p.id).tight||!p.fastener))&&__game.state.s.inv.length===0"),st("JSON.stringify(s.inv)"))
    ok('no script or graphics errors',not g.errs,g.errs[:3]);print('hard to find:',m.slow);b.close()
ok.end()
