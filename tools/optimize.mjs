// Offline asset build: bakes transforms, simplifies geometry, splits the car into
// hinged parts and packs everything as small quantised GLB files.
// usage: node tools/optimize.mjs <three dir> <sedan.glb> <props dir> <out dir> <sharp module>
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {createRequire} from 'node:module';
const [threeDir,sedan,propsDir,out,sharpPath]=process.argv.slice(2);
const imp=p=>import(pathToFileURL(path.resolve(threeDir,p)));
const T=await imp('build/three.module.js');
const {MeshoptDecoder}=await imp('examples/jsm/libs/meshopt_decoder.module.js');
const {MeshoptSimplifier:S}=await imp('examples/jsm/libs/meshopt_simplifier.module.js');
const sharp=createRequire(import.meta.url)(path.resolve(sharpPath));
await MeshoptDecoder.ready;await S.ready;
const COMP={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},NUM={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
const NORM={5120:v=>Math.max(v/127,-1),5121:v=>v/255,5122:v=>Math.max(v/32767,-1),5123:v=>v/65535};

function open(file){
  const d=fs.readFileSync(file),n=d.readUInt32LE(12),j=JSON.parse(d.subarray(20,20+n)),bin=d.subarray(28+n),cache=[];
  const view=i=>{if(cache[i])return cache[i];const v=j.bufferViews[i],e=v.extensions?.EXT_meshopt_compression||v.extensions?.KHR_meshopt_compression;
    if(!e)return cache[i]=new Uint8Array(bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength));
    const o=new Uint8Array(e.count*e.byteStride);MeshoptDecoder.decodeGltfBuffer(o,e.count,e.byteStride,new Uint8Array(bin.subarray(e.byteOffset||0,(e.byteOffset||0)+e.byteLength)),e.mode,e.filter);return cache[i]=o};
  const acc=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],b=view(a.bufferView),C=COMP[a.componentType],k=NUM[a.type],st=v.byteStride||v.extensions?.EXT_meshopt_compression?.byteStride||C.BYTES_PER_ELEMENT*k,r=a.type==='SCALAR'?new Uint32Array(a.count):new Float32Array(a.count*k),dv=new DataView(b.buffer,b.byteOffset,b.byteLength),g={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType],f=a.normalized?NORM[a.componentType]:x=>x;
    for(let q=0;q<a.count;q++)for(let c=0;c<k;c++)r[q*k+c]=f(dv[g]((a.byteOffset||0)+q*st+c*C.BYTES_PER_ELEMENT,true));return r};
  const prims=[],world={};
  const walk=(i,p,trail)=>{const x=j.nodes[i],m=new T.Matrix4();if(x.matrix)m.fromArray(x.matrix);else m.compose(new T.Vector3(...x.translation||[0,0,0]),new T.Quaternion(...x.rotation||[0,0,0,1]),new T.Vector3(...x.scale||[1,1,1]));m.premultiply(p);
    world[x.name]=new T.Vector3().setFromMatrixPosition(m);
    if(x.mesh!=null)for(const q of j.meshes[x.mesh].primitives){const pos=acc(q.attributes.POSITION).slice(),nor=acc(q.attributes.NORMAL).slice(),uv=q.attributes.TEXCOORD_0!=null?acc(q.attributes.TEXCOORD_0):null,idx=acc(q.indices).slice(),v=new T.Vector3,nm=new T.Matrix3().getNormalMatrix(m);
      for(let a=0;a<pos.length;a+=3){v.fromArray(pos,a).applyMatrix4(m).toArray(pos,a);v.fromArray(nor,a).applyMatrix3(nm).normalize().toArray(nor,a)}
      if(m.determinant()<0)for(let a=0;a<idx.length;a+=3){const t=idx[a];idx[a]=idx[a+1];idx[a+1]=t}
      prims.push({trail:[...trail,x.name],mat:q.material,pos,nor,uv,idx})}
    (x.children||[]).forEach(c=>walk(c,m,[...trail,x.name]))};
  j.scenes[j.scene||0].nodes.forEach(i=>walk(i,new T.Matrix4(),[]));
  const image=t=>{const x=j.textures[t],im=j.images[x.extensions?.EXT_texture_webp?.source??x.source];return Buffer.from(view(im.bufferView))};
  return{j,prims,world,image}
}
function merge(list,keepUV){const nv=list.reduce((a,p)=>a+p.pos.length/3,0),ni=list.reduce((a,p)=>a+p.idx.length,0),o={pos:new Float32Array(nv*3),nor:new Float32Array(nv*3),uv:keepUV?new Float32Array(nv*2):null,idx:new Uint32Array(ni)};let v=0,i=0;
  for(const p of list){o.pos.set(p.pos,v*3);o.nor.set(p.nor,v*3);if(keepUV&&p.uv)o.uv.set(p.uv,v*2);for(let k=0;k<p.idx.length;k++)o.idx[i+k]=p.idx[k]+v;v+=p.pos.length/3;i+=p.idx.length}return o}
function weld(m){const map=new Map(),re=new Uint32Array(m.pos.length/3),keep=[];
  for(let i=0;i<re.length;i++){const k=[0,1,2].map(c=>Math.round(m.pos[i*3+c]*2e4)).join()+'|'+[0,1,2].map(c=>Math.round(m.nor[i*3+c]*24)).join()+(m.uv?'|'+Math.round(m.uv[i*2]*4096)+','+Math.round(m.uv[i*2+1]*4096):'');let r=map.get(k);if(r===undefined){r=keep.length;map.set(k,r);keep.push(i)}re[i]=r}
  return gather(m,keep,m.idx.map(i=>re[i]))}
function gather(m,keep,idx){const o={pos:new Float32Array(keep.length*3),nor:new Float32Array(keep.length*3),uv:m.uv&&new Float32Array(keep.length*2),idx};keep.forEach((s,d)=>{for(let c=0;c<3;c++){o.pos[d*3+c]=m.pos[s*3+c];o.nor[d*3+c]=m.nor[s*3+c]}if(m.uv){o.uv[d*2]=m.uv[s*2];o.uv[d*2+1]=m.uv[s*2+1]}});return o}
function simplify(m,ratio,err){m=weld(m);const target=Math.floor(m.idx.length*ratio/3)*3;
  if(ratio<1){const attr=m.nor;m.idx=S.simplifyWithAttributes(m.idx,m.pos,3,attr,3,[.35,.35,.35],null,target,err,[])[0]}
  const keep=[],re=new Int32Array(m.pos.length/3).fill(-1),idx=new Uint32Array(m.idx.length);for(let i=0;i<idx.length;i++){const s=m.idx[i];if(re[s]<0){re[s]=keep.length;keep.push(s)}idx[i]=re[s]}
  return gather(m,keep,idx)}

class Writer{constructor(credit){this.j={asset:{version:'2.0',generator:'wrench-bay optimize.mjs',copyright:credit},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],materials:[],textures:[],images:[],samplers:[{magFilter:9729,minFilter:9987}],accessors:[],bufferViews:[],buffers:[{}],extensionsUsed:['KHR_mesh_quantization','EXT_texture_webp'],extensionsRequired:['KHR_mesh_quantization','EXT_texture_webp']};this.b=[];this.n=0}
  view(buf,extra={}){const p=(4-this.n%4)%4;if(p){this.b.push(Buffer.alloc(p));this.n+=p}this.j.bufferViews.push({buffer:0,byteOffset:this.n,byteLength:buf.byteLength,...extra});this.b.push(Buffer.from(buf.buffer,buf.byteOffset,buf.byteLength));this.n+=buf.byteLength;return this.j.bufferViews.length-1}
  accessor(a){return this.j.accessors.push(a)-1}
  async texture(buf,size,q=82){const i=await sharp(buf).resize(size,size,{withoutEnlargement:true,fit:'fill'}).webp({quality:q}).toBuffer();this.j.images.push({mimeType:'image/webp',bufferView:this.view(i)});return this.j.textures.push({sampler:0,extensions:{EXT_texture_webp:{source:this.j.images.length-1}}})-1}
  mesh(name,m,mat,parent){const nv=m.pos.length/3,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<nv*3;i++){lo[i%3]=Math.min(lo[i%3],m.pos[i]);hi[i%3]=Math.max(hi[i%3],m.pos[i])}
    const ce=lo.map((v,i)=>(v+hi[i])/2),sc=Math.max(...hi.map((v,i)=>v-lo[i]))/2||1,P=new Int16Array(nv*4),N=new Int8Array(nv*4);
    for(let i=0;i<nv;i++)for(let c=0;c<3;c++){P[i*4+c]=Math.round((m.pos[i*3+c]-ce[c])/sc*32767);N[i*4+c]=Math.round(m.nor[i*3+c]*127)}
    const at={POSITION:this.accessor({bufferView:this.view(P,{byteStride:8,target:34962}),componentType:5122,normalized:true,count:nv,type:'VEC3',min:lo.map((v,i)=>Math.round((v-ce[i])/sc*32767)),max:hi.map((v,i)=>Math.round((v-ce[i])/sc*32767))}),NORMAL:this.accessor({bufferView:this.view(N,{byteStride:4,target:34962}),componentType:5120,normalized:true,count:nv,type:'VEC3'})};
    if(m.uv)at.TEXCOORD_0=this.accessor({bufferView:this.view(m.uv,{byteStride:8,target:34962}),componentType:5126,count:nv,type:'VEC2'});
    const I=nv<65536?new Uint16Array(m.idx):m.idx,ix=this.accessor({bufferView:this.view(I,{target:34963}),componentType:nv<65536?5123:5125,count:I.length,type:'SCALAR'});
    this.j.meshes.push({name,primitives:[{attributes:at,indices:ix,material:mat}]});this.j.nodes.push({name,mesh:this.j.meshes.length-1,translation:ce,scale:[sc,sc,sc]});const id=this.j.nodes.length-1;if(parent!=null)(this.j.nodes[parent].children??=[]).push(id);else this.j.scenes[0].nodes.push(id);return id}
  group(name,pos){this.j.nodes.push({name,translation:pos});this.j.scenes[0].nodes.push(this.j.nodes.length-1);return this.j.nodes.length-1}
  save(f){let p=(4-this.n%4)%4;this.b.push(Buffer.alloc(p));this.n+=p;this.j.buffers[0].byteLength=this.n;if(!this.j.images.length){for(const k of['images','textures','samplers'])delete this.j[k]}let t=JSON.stringify(this.j);while(Buffer.byteLength(t)%4)t+=' ';const jb=Buffer.from(t),h=Buffer.alloc(20);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+jb.length+this.n,8);h.writeUInt32LE(jb.length,12);h.write('JSON',16);const h2=Buffer.alloc(8);h2.writeUInt32LE(this.n,0);h2.write('BIN\0',4);fs.writeFileSync(f,Buffer.concat([h,jb,h2,...this.b]));console.log(f,((28+jb.length+this.n)/1e6).toFixed(2)+' MB')}}

// The source wheel has moulded lug bolts and a crude brake disc: cut them out, the game mounts real parts there.
export const LUGS=[[.043,-.031],[.032,.040],[-.040,.032],[-.029,-.040]];
function carve(m,name){const k=[];for(let i=0;i<m.idx.length;i+=3){const v=[0,1,2].map(c=>m.idx[i+c]*3),r=v.map(a=>Math.hypot(m.pos[a+1],m.pos[a+2]));
  if(name==='black.0'){if(Math.max(...r)<.19&&!(Math.max(...r)<.036&&v.every(a=>m.pos[a]<-.05)))continue}
  else if(LUGS.some(l=>v.every(a=>Math.hypot(m.pos[a+1]-l[0],m.pos[a+2]-l[1])<.0135)))continue;
  k.push(m.idx[i],m.idx[i+1],m.idx[i+2])}m.idx=new Uint32Array(k)}

// Stray underbody boxes reach into the wheel wells, where the suspension parts go.
function clearArches(m){const k=[];for(let i=0;i<m.idx.length;i+=3){let hit=false;for(let c=0;c<3;c++){const a=m.idx[i+c]*3,x=Math.abs(m.pos[a]),y=m.pos[a+1],z=m.pos[a+2];if(x>.56&&x<.86&&y<.8)for(const w of[-1.29,1.493])if(Math.hypot(y-.322,z-w)<.352)hit=true}
  if(!hit)k.push(m.idx[i],m.idx[i+1],m.idx[i+2])}console.log('arch triangles removed',(m.idx.length-k.length)/3);m.idx=new Uint32Array(k)}

// Cut clean rectangular openings in the floor pan where the front subframe and rear axle sit.
function subtractBox(m,[x0,x1,y1,z0,z1]){const P=Array.from(m.pos),N=Array.from(m.nor),out=[];const cut=(a,b,t)=>{const i=P.length/3;for(let c=0;c<3;c++){P.push(P[a*3+c]+(P[b*3+c]-P[a*3+c])*t);N.push(N[a*3+c]+(N[b*3+c]-N[a*3+c])*t)}return i};
  const planes=[[0,x0,1],[0,x1,-1],[1,y1,-1],[2,z0,1],[2,z1,-1]];
  for(let i=0;i<m.idx.length;i+=3){const t=[m.idx[i],m.idx[i+1],m.idx[i+2]],lo=c=>Math.min(...t.map(v=>P[v*3+c])),hi=c=>Math.max(...t.map(v=>P[v*3+c]));if(hi(0)<=x0||lo(0)>=x1||lo(1)>=y1||hi(2)<=z0||lo(2)>=z1){out.push(...t);continue}
    let poly=t;const keep=[];for(const[c,v,s]of planes){const d=q=>(P[q*3+c]-v)*s,ins=[],outs=[];for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length],da=d(a),db=d(b);(da>=0?ins:outs).push(a);if(da*db<0){const n=cut(a,b,da/(da-db));ins.push(n);outs.push(n)}}if(outs.length>2)keep.push(outs);poly=ins;if(poly.length<3)break}
    for(const q of keep)for(let j=1;j<q.length-1;j++)out.push(q[0],q[j],q[j+1])}
  m.pos=new Float32Array(P);m.nor=new Float32Array(N);m.idx=new Uint32Array(out)}
const OPENINGS=[[-.6,.6,.33,-1.8,-1.02],[-.7,.7,.47,.98,1.9]];

// ---------- car ----------
const HINGE={hood:'bonnet_dummy',trunk:'boot_dummy',door_fl:'door_lf_dummy',door_rl:'door_lr_dummy',door_fr:'door_rf_dummy',door_rr:'door_rr_dummy'};
const CAR={primary:[.36,.0007],glass:[.2,.0012],right_front_light:[.16,.002],'Salon.0':[.2,.002],'black.0':[.22,.0016],'Salon.6':[.4,.0012],'interior.001':[.7,.001],'Salon.5':[.7,.001]};
{const a=open(sedan),w=new Writer('Ford Focus Sedan by BHP3D, CC BY 4.0, https://sketchfab.com/3d-models/ford-focus-sedan-9bc5e9e5edd5487f97d8501a22c3c8b5 (modified: simplified and split)');const G={};
 for(const p of a.prims){const t=p.trail;if(t.includes('Plane'))continue;let g=Object.keys(HINGE).find(k=>t.includes(HINGE[k]));if(!g){if(t.some(n=>/^wheel(\.\d+)?$/.test(n))){if(!t.includes('wheel.003'))continue;g='wheel'}else g='body'}
  ((G[g]??={})[a.j.materials[p.mat].name]??=[]).push(p);p.m=p.mat}
 const mats={};let total=0;
 for(const g in G){const o=g==='wheel'?a.world['wheel.003']:HINGE[g]?a.world[HINGE[g]]:new T.Vector3(),node=w.group(g,o.toArray());
  for(const name in G[g]){const src=a.j.materials[G[g][name][0].m],tex=src.pbrMetallicRoughness.baseColorTexture;
   if(!(name in mats)){const m={name,doubleSided:true,pbrMetallicRoughness:{baseColorFactor:src.pbrMetallicRoughness.baseColorFactor,metallicFactor:0}};if(tex)m.pbrMetallicRoughness.baseColorTexture={index:await w.texture(a.image(tex.index),512)};mats[name]=w.j.materials.push(m)-1}
   let [r,e]=CAR[name]||[.6,.002];if(g==='wheel'){r=name==='black.0'?.38:1;e=name==='black.0'?.008:.0005}
   let m=merge(G[g][name],!!tex);const before=m.idx.length/3;for(let i=0;i<m.pos.length;i+=3){m.pos[i]-=o.x;m.pos[i+1]-=o.y;m.pos[i+2]-=o.z}
   if(g==='wheel')carve(m,name);if(g==='body'&&name==='black.0'){clearArches(m);for(const b of OPENINGS)subtractBox(m,b)}
   m=simplify(m,r,e);total+=m.idx.length/3*(g==='wheel'?4:1);console.log(g,name,before,'->',m.idx.length/3,m.pos.length/3);w.mesh(g+':'+name,m,mats[name],node)}}
 console.log('car triangles on screen',total);w.save(path.join(out,'car/sedan.glb'))}

// ---------- props ----------  name:[triangles,texture size,mesh filter]
const PROPS={v6_car_engine:[9000,1024],car_battery:[2500,512],car_radiator:[4000,512],ratchet_wrench:[2500,512],combination_wrench:[700,256],adjustable_wrench:[1000,256],pipe_wrench:[1200,256],screwdriver:[700,256],pliers:[1000,256],cross_pein_hammer:[700,256],Drill_01:[2900,512],tool_cart:[4500,512],metal_tool_chest:[4500,512],metal_toolbox:[2500,512],drill_press_01:[4500,512],steel_frame_shelves_01:[2600,512],old_tyre:[2200,512],rollershutter_door:[1100,1024,/door$/],wooden_workbench:[3500,512],bench_vise:[2500,256],korean_fire_extinguisher_01:[3000,512],red_oil_drum:[1500,512],barrel_03:[1400,512],metal_jerrycan:[2200,512],lubricant_spray:[900,256],small_oil_can_01:[1800,256],oil_tin:[800,256],cardboard_box_01:[900,512],plastic_crate_02:[2800,256],traffic_cone:[900,256],first_aid_kit:[1200,256],metal_school_locker:[2400,512],computer_monitor:[1200,256],mechanical_keyboard:[2500,256],metal_office_desk:[3000,512],office_desk_chair:[3500,512],wall_clock:[2200,256],power_box_01:[2600,512],garden_hose_wall_mounted_01:[4200,256],modular_airduct_rectangular_01:[1,16],portable_welding_cart:[5500,512],old_military_compressor:[5500,512],industrial_gas_cylinder:[2000,512],retro_multimeter:[2200,256],spray_paint_bottles:[1500,256],wheeled_trash_bin:[2200,512],clipboard:[900,256],metal_stool_02:[2500,512],plastic_broom:[2200,256],hand_truck:[3000,256],safety_vest:[2000,256],security_camera_01:[1500,256],rusted_wheel_rim_01:[2500,256]};
delete PROPS.modular_airduct_rectangular_01;
{const w=new Writer('CC0 1.0 props: Poly Haven and Mint, see CREDITS.md');let total=0;
 for(const name in PROPS){const [tri,size,filter]=PROPS[name],a=open(path.join(propsDir,name+'.glb'));const by={};
  for(const p of a.prims){if(filter&&!filter.test(p.trail.at(-1)))continue;(by[p.mat]??=[]).push(p)}
  const all=Object.values(by).flat().reduce((s,p)=>s+p.idx.length/3,0),node=w.group(name,[0,0,0]);
  for(const k in by){const s=a.j.materials[k],p=s.pbrMetallicRoughness||{},m={name:name+':'+k,doubleSided:!!s.doubleSided,alphaMode:s.alphaMode,alphaCutoff:s.alphaCutoff,pbrMetallicRoughness:{baseColorFactor:p.baseColorFactor,metallicFactor:p.metallicFactor,roughnessFactor:p.roughnessFactor}};
   if(p.baseColorTexture)m.pbrMetallicRoughness.baseColorTexture={index:await w.texture(a.image(p.baseColorTexture.index),size)};
   if(p.metallicRoughnessTexture)m.pbrMetallicRoughness.metallicRoughnessTexture={index:await w.texture(a.image(p.metallicRoughnessTexture.index),size/2,78)};
   if(s.normalTexture&&size>256)m.normalTexture={index:await w.texture(a.image(s.normalTexture.index),size/2,85),scale:s.normalTexture.scale};
   const id=w.j.materials.push(m)-1,g=simplify(merge(by[k],true),Math.min(1,tri/all),.012);total+=g.idx.length/3;w.mesh(name+':'+k,g,id,node)}}
 console.log('prop triangles',total);w.save(path.join(out,'props/garage.glb'))}
