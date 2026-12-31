// Render pipeline: 4x MSAA HDR target -> half-resolution ambient occlusion from depth -> filmic composite.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const AO = `varying vec2 vUv;uniform sampler2D tDepth;uniform mat4 invP;uniform vec2 px;uniform float projY;uniform float radius;
vec3 P(vec2 u){vec4 c=invP*vec4(vec3(u,texture2D(tDepth,u).x)*2.-1.,1.);return c.xyz/c.w;}
void main(){float d=texture2D(tDepth,vUv).x;if(d>=1.){gl_FragColor=vec4(1.,1.,0.,1.);return;}
 vec3 p=P(vUv),r=P(vUv+vec2(px.x,0.))-p,l=p-P(vUv-vec2(px.x,0.)),t=P(vUv+vec2(0.,px.y))-p,b=p-P(vUv-vec2(0.,px.y));
 vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
 vec2 g=floor(gl_FragCoord.xy);float a=6.2831*fract(52.9829189*fract(dot(g,vec2(.06711056,.00583715)))),o=0.;
 float R=min(radius*projY/-p.z*.5,.22);
 for(int i=0;i<SAMPLES;i++){float k=(float(i)+.5)/float(SAMPLES),f=a+k*15.08;vec2 u=vUv+vec2(cos(f)*px.x/px.y,sin(f))*R*k;
  vec3 v=P(u)-p;float vv=dot(v,v),q=max(0.,dot(v,n)-.004+.0012*p.z)/(sqrt(vv)+.0001);o+=q*max(0.,1.-vv/(radius*radius));}
 gl_FragColor=vec4(clamp(1.-o*1.75/float(SAMPLES),0.,1.),-p.z/40.,0.,1.);}`;
const BLUR = `varying vec2 vUv;uniform sampler2D tAO;uniform vec2 px;void main(){vec2 c=texture2D(tAO,vUv).xy;float s=0.,w=0.;
 for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=texture2D(tAO,vUv+(vec2(x,y)+.5)*px).xy;float k=max(.001,1.-abs(q.y-c.y)*260./(c.y*8.+.05));s+=q.x*k;w+=k;}gl_FragColor=vec4(s/w,c.y,0.,1.);}`;
const FINAL = `varying vec2 vUv;uniform sampler2D tColor,tAO;uniform float exposure,ao;
vec3 film(vec3 c){c*=exposure/.6;c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
 return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
void main(){vec3 c=texture2D(tColor,vUv).rgb;float o=ao>0.?mix(1.,texture2D(tAO,vUv).x,ao):1.;c*=mix(vec3(o),pow(vec3(o),vec3(1.25,1.15,1.05)),.6);c=film(c);
 vec2 d=vUv-.5;c*=1.-dot(d,d)*.34;c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
 c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;gl_FragColor=vec4(c,1.);}`;

export const QUALITY = {
  high: { label: 'High', dpr: 2, msaa: 4, ao: 14, shadow: 2048 },
  medium: { label: 'Medium', dpr: 1.4, msaa: 4, ao: 8, shadow: 1024 },
  low: { label: 'Low', dpr: 1, msaa: 0, ao: 0, shadow: 1024 },
};

export class Pipeline {
  constructor(renderer) {
    this.r = renderer; this.exposure = 1; this.q = null;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const mk = (f, u, defines = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), defines, depthTest: false, depthWrite: false, toneMapped: false });
    this.ao = mk(AO, { tDepth: null, invP: new THREE.Matrix4(), px: new THREE.Vector2(), projY: 1, radius: .42 }, { SAMPLES: 14 });
    this.blur = mk(BLUR, { tAO: null, px: new THREE.Vector2() });
    this.final = mk(FINAL, { tColor: null, tAO: null, exposure: 1, ao: .85 });
  }
  setQuality(name) {
    this.name = name; const q = this.q = QUALITY[name];
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, q.dpr)); this.dispose();
    this.r.toneMapping = q.msaa ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = this.exposure;
    this.ao.defines.SAMPLES = Math.max(1, q.ao); this.ao.needsUpdate = true;
  }
  dispose() { for (const k of ['main', 'a', 'b']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } }
  resize(w, h) {
    this.r.setSize(w, h); this.dispose(); if (!this.q.msaa) return;
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()), W = s.x, H = s.y, hw = Math.ceil(W / 2), hh = Math.ceil(H / 2);
    this.main = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: this.q.msaa, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    if (this.q.ao) { const o = { type: THREE.HalfFloatType, depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(hw, hh, o); this.b = new THREE.WebGLRenderTarget(hw, hh, o); }
    this.ao.uniforms.px.value.set(1 / W, 1 / H); this.blur.uniforms.px.value.set(1 / hw, 1 / hh);
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  /** Bright outline round the selected component, drawn over the finished frame at every quality level. */
  outline(scene, camera, object, color) {
    const r = this.r, s = r.getDrawingBufferSize(new THREE.Vector2()); if (!this.mask || this.mask.width !== s.x || this.mask.height !== s.y) { this.mask?.dispose(); this.mask = new THREE.WebGLRenderTarget(s.x, s.y); }
    this.flat ??= new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });
    this.edge ??= new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, c: { value: new THREE.Color() } }, vertexShader: VERT, fragmentShader: 'varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform vec3 c;void main(){float m=texture2D(t,vUv).r,e=0.,g=0.;for(int i=0;i<16;i++){float a=float(i)*.3927;vec2 d=vec2(cos(a),sin(a));e=max(e,texture2D(t,vUv+d*px*2.4).r);g+=texture2D(t,vUv+d*px*(3.+float(i-(i/4)*4)*1.6)).r;}gl_FragColor=vec4(c,(1.-m)*max(e,g/16.*.55)+m*.07);}' });
    const vis = [], lay = camera.layers.mask, bg = scene.background, sh = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate, tm = r.toneMapping; object.traverse(o => { if (o.isMesh) { o.layers.enable(5); vis.push(o); } });
    r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false; r.toneMapping = THREE.NoToneMapping; camera.layers.set(5); scene.background = null; scene.overrideMaterial = this.flat; const cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(); r.setClearColor(0, 1); r.setRenderTarget(this.mask); r.clear(); r.render(scene, camera);
    scene.overrideMaterial = null; scene.background = bg; camera.layers.mask = lay; for (const o of vis) o.layers.disable(5); const u = this.edge.uniforms; u.t.value = this.mask.texture; u.px.value.set(1 / s.x, 1 / s.y).multiplyScalar(r.getPixelRatio()); u.c.value.set(color).convertLinearToSRGB(); const ac = r.autoClear; r.autoClear = false; this.pass(this.edge, null); r.autoClear = ac; r.toneMapping = tm; r.setClearColor(cc, ca); r.shadowMap.autoUpdate = sh; r.shadowMap.needsUpdate = need;
  }
  render(scene, camera) {
    const r = this.r; if (!this.main) { r.setRenderTarget(null); r.render(scene, camera); return; }
    r.setRenderTarget(this.main); r.render(scene, camera); const auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (this.q.ao) {
      const u = this.ao.uniforms; u.tDepth.value = this.main.depthTexture; u.invP.value.copy(camera.projectionMatrixInverse); u.projY.value = camera.projectionMatrix.elements[5];
      this.pass(this.ao, this.a); this.blur.uniforms.tAO.value = this.a.texture; this.pass(this.blur, this.b);
    }
    const f = this.final.uniforms; f.tColor.value = this.main.texture; f.tAO.value = this.b?.texture || null; f.ao.value = this.q.ao ? .85 : 0; f.exposure.value = this.exposure;
    this.pass(this.final, null); r.shadowMap.autoUpdate = auto;
  }
}

// Soft contact shadows: films the undersides of everything near the floor from below, blurs it, lays it on the floor.
export class ContactShadows {
  constructor(renderer, scene, w, d, reach = .55, size = 1024) {
    this.r = renderer; this.scene = scene; const o = { depthBuffer: true, type: THREE.UnsignedByteType };
    this.a = new THREE.WebGLRenderTarget(size, size, o); this.b = new THREE.WebGLRenderTarget(size, size, o);
    this.cam = new THREE.OrthographicCamera(-w / 2, w / 2, d / 2, -d / 2, 0, reach); this.cam.position.y = .006; this.cam.rotation.x = Math.PI / 2; this.cam.updateMatrixWorld();
    this.depth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { h: { value: reach } }, vertexShader: 'varying float y;void main(){vec4 p=modelMatrix*vec4(position,1.);y=p.y;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'varying float y;uniform float h;void main(){float k=clamp(1.-y/h,0.,1.);gl_FragColor=vec4(k*k*k,0.,0.,1.);}' });
    this.bl = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: VERT, fragmentShader: 'varying vec2 vUv;uniform sampler2D t;uniform vec2 d;void main(){float s=0.,w=0.;for(int i=-6;i<7;i++){float k=exp(-float(i*i)/14.);s+=texture2D(t,vUv+d*float(i)).r*k;w+=k;}gl_FragColor=vec4(s/w);}' });
    this.fs = new THREE.Scene(); this.fs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bl)); this.fs.children[0].frustumCulled = false; this.fc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.px = 1 / size;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: this.a.texture } }, vertexShader: VERT.replace('vec4(position.xy,0.,1.)', 'projectionMatrix*modelViewMatrix*vec4(position,1.)'), fragmentShader: 'varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=vec4(0.,0.,0.,min(.86,texture2D(t,vec2(vUv.x,1.-vUv.y)).r*1.15));}' }));
    this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.y = .004; this.mesh.renderOrder = -1; scene.add(this.mesh);
  }
  update(hidden = []) {
    const r = this.r, s = this.scene, vis = hidden.map(o => o.visible), auto = r.shadowMap.autoUpdate, need = r.shadowMap.needsUpdate, bg = s.background, col = r.getClearColor(new THREE.Color()).clone(), al = r.getClearAlpha();
    hidden.forEach(o => o.visible = false); this.mesh.visible = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; s.background = null; s.overrideMaterial = this.depth; r.setClearColor(0, 0);
    r.setRenderTarget(this.a); r.clear(); r.render(s, this.cam); s.overrideMaterial = null;
    for (const k of [2.2, 1]) { this.bl.uniforms.t.value = this.a.texture; this.bl.uniforms.d.value.set(this.px * k, 0); r.setRenderTarget(this.b); r.render(this.fs, this.fc); this.bl.uniforms.t.value = this.b.texture; this.bl.uniforms.d.value.set(0, this.px * k); r.setRenderTarget(this.a); r.render(this.fs, this.fc); }
    r.setRenderTarget(null); r.setClearColor(col, al); s.background = bg; r.shadowMap.autoUpdate = auto; r.shadowMap.needsUpdate = need; this.mesh.visible = true; hidden.forEach((o, i) => o.visible = vis[i]);
  }
}
