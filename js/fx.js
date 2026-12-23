/* Effects: bloom post-processing, colour grading, weather & time of day, particles, rain, speed lines, skid marks */

/* ---------- Post-processing (bloom + speed blur + chromatic aberration + vignette + grain) ---------- */
const FinalShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: .38 }, uCA: { value: 0 }, uBlur: { value: 0 }, uFlash: { value: 0 }, uGrain: { value: .03 }, uTint: { value: new THREE.Vector3(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime,uVig,uCA,uBlur,uFlash,uGrain; uniform vec3 uTint; varying vec2 vUv;
  float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    vec2 c=vUv-.5; float r=length(c); vec3 col=vec3(0.); float tot=0.;
    for(int i=0;i<8;i++){ float k=float(i)/7.; vec2 uv=vUv-c*k*uBlur*r; float w=1.-k*.6;
      col.r+=texture2D(tDiffuse,uv-c*uCA*r).r*w; col.g+=texture2D(tDiffuse,uv).g*w; col.b+=texture2D(tDiffuse,uv+c*uCA*r).b*w; tot+=w; }
    col/=tot; col*=uTint; col*=1.-uVig*smoothstep(.3,.85,r); col+=vec3(uFlash);
    col=LinearTosRGB(vec4(col,1.)).rgb;
    col+=(hs(vUv*vec2(1731.,977.)+fract(uTime))-.5)*uGrain;
    gl_FragColor=vec4(col,1.);
  }`
};
let composer = null, bloomPass = null, finalPass = null;
function setupPost() {
  composer = null;
  if (!Q.bloom || !THREE.EffectComposer || !THREE.UnrealBloomPass || !THREE.ShaderPass) return;
  try {
    const w = innerWidth * R.getPixelRatio(), h = innerHeight * R.getPixelRatio();
    const rt = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: R.capabilities.isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType });
    composer = new THREE.EffectComposer(R, rt);
    composer.addPass(new THREE.RenderPass(S, cam));
    bloomPass = new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth / (gfxMode === 'high' ? 1 : 2), innerHeight / (gfxMode === 'high' ? 1 : 2)), .85, .55, .6);
    composer.addPass(bloomPass);
    finalPass = new THREE.ShaderPass(FinalShader);
    composer.addPass(finalPass);
  } catch (e) { composer = null; }
}
setupPost();
function renderFrame() {
  if (composer) composer.render();
  else R.render(S, cam);
}
const FXU = { blur: 0, ca: 0, flash: 0, tint: new THREE.Vector3(1, 1, 1) };
function flashScreen(a) {
  FXU.flash = Math.max(FXU.flash, a);
  if (!composer) { const f = $('flash'); f.style.transition = 'none'; f.style.opacity = a; requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; }); }
}

/* ---------- Weather / time of day ---------- */
const WX = {
  night: { n: 'NIGHT', icon: '🌙', top: 0x03051a, mid: 0x140c3c, hor: 0x5a2370, glow: 0xff4f9a, sunCol: 0xdfe6ff, sunSize: .9994, dir: [-.35, .5, -.79], fog: 0x1a0d3d, dens: .0042, hemi: [0x7f86ff, 0x24102e, .6], moon: [0xaabbff, .55], stars: 1, cloud: [0x6a4a9a, .5], rain: 0, wet: .25, exp: 1.05, neon: 1, tint: [1, 1, 1], blm: .85 },
  rain: { n: 'RAIN', icon: '🌧', top: 0x04060e, mid: 0x0d1226, hor: 0x2a2a48, glow: 0xff5fa8, sunCol: 0x000000, sunSize: 1.1, dir: [-.35, .5, -.79], fog: 0x10131f, dens: .0072, hemi: [0x6a78c8, 0x181828, .5], moon: [0x8899cc, .18], stars: 0, cloud: [0x23253a, .95], rain: 1, wet: 1, exp: 1.12, neon: 1.25, tint: [.93, .98, 1.06], blm: 1.0 },
  dusk: { n: 'DUSK', icon: '🌇', top: 0x1d2c70, mid: 0x6a3a8a, hor: 0xff8a4a, glow: 0xffa060, sunCol: 0xffb46a, sunSize: .9982, dir: [.55, .07, -.83], fog: 0x6a3f63, dens: .0026, hemi: [0xffc0a0, 0x3a2c4a, 1.0], moon: [0xff9a58, 1.25], stars: .2, cloud: [0xff8a6a, .65], rain: 0, wet: 0, exp: .95, neon: .75, tint: [1.04, 1, .96], blm: .6 }
};
let wxKey = store.get('wx', 'night');
if (!WX[wxKey]) wxKey = 'night';
let WXC = WX[wxKey];
const roadBase = roadMat.color.clone();
function applyWeather(k) {
  wxKey = k; WXC = WX[k]; store.set('wx', k);
  const w = WXC;
  skyU.top.value.setHex(w.top); skyU.mid.value.setHex(w.mid); skyU.hor.value.setHex(w.hor); skyU.glow.value.setHex(w.glow);
  skyU.sunCol.value.setHex(w.sunCol); skyU.sunSize.value = w.sunSize;
  MOONDIR.set(w.dir[0], w.dir[1], w.dir[2]).normalize(); skyU.sun.value.copy(MOONDIR);
  S.fog.color.setHex(w.fog); S.fog.density = w.dens;
  hemi.color.setHex(w.hemi[0]); hemi.groundColor.setHex(w.hemi[1]); hemi.intensity = hemi.userData.base = w.hemi[2];
  moonL.color.setHex(w.moon[0]); moonL.intensity = w.moon[1];
  stars.material.opacity = w.stars; stars.visible = w.stars > 0;
  clouds.material.color.setHex(w.cloud[0]); clouds.material.opacity = w.cloud[1];
  roadMat.roughness = lerp(1, .32, w.wet); roadMat.envMapIntensity = lerp(.9, 2.1, w.wet);
  roadMat.color.copy(roadBase).multiplyScalar(lerp(1, .62, w.wet));
  swMat.roughness = lerp(.9, .35, w.wet);
  R.toneMappingExposure = w.exp;
  FXU.tint.set(w.tint[0], w.tint[1], w.tint[2]);
  if (bloomPass) bloomPass.strength = w.blm;
  rainObj.visible = !!w.rain;
  buildEnv(w.neon);
}

/* ---------- Particles (GPU points with per-particle size/alpha/colour) ---------- */
function Particles(n, additive) {
  const g = new THREE.BufferGeometry();
  this.n = n; this.i = 0;
  this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.sz = new Float32Array(n); this.al = new Float32Array(n);
  this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.gr = new Float32Array(n); this.grav = new Float32Array(n); this.a0 = new Float32Array(n);
  for (let k = 0; k < n; k++) this.pos[k * 3 + 1] = -999;
  g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
  g.setAttribute('size', new THREE.BufferAttribute(this.sz, 1));
  g.setAttribute('alpha', new THREE.BufferAttribute(this.al, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { map: { value: glowT }, scale: { value: innerHeight * .5 } },
    vertexShader: 'attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float scale; void main(){ vC=color; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale/max(.1,-mv.z); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying float vA;\nvoid main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC,vA*t.a);\n#include <encodings_fragment>\n}',
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
  });
  this.mat = m;
  this.obj = new THREE.Points(g, m); this.obj.frustumCulled = false; S.add(this.obj);
}
Particles.prototype.emit = function (x, y, z, vx, vy, vz, life, size, r, g, b, alpha, grow, grav) {
  const k = this.i = (this.i + 1) % this.n;
  this.pos[k * 3] = x; this.pos[k * 3 + 1] = y; this.pos[k * 3 + 2] = z;
  this.v[k * 3] = vx; this.v[k * 3 + 1] = vy; this.v[k * 3 + 2] = vz;
  this.col[k * 3] = r; this.col[k * 3 + 1] = g; this.col[k * 3 + 2] = b;
  this.life[k] = this.max[k] = life; this.sz[k] = size; this.al[k] = this.a0[k] = alpha; this.gr[k] = grow || 0; this.grav[k] = grav || 0;
};
Particles.prototype.update = function (dt) {
  for (let k = 0; k < this.n; k++) {
    if (this.life[k] <= 0) continue;
    this.life[k] -= dt;
    if (this.life[k] <= 0) { this.al[k] = 0; this.pos[k * 3 + 1] = -999; continue; }
    this.v[k * 3 + 1] -= this.grav[k] * dt;
    const dr = 1 - Math.min(1, 1.6 * dt);
    this.v[k * 3] *= dr; this.v[k * 3 + 2] *= dr;
    this.pos[k * 3] += this.v[k * 3] * dt; this.pos[k * 3 + 1] += this.v[k * 3 + 1] * dt; this.pos[k * 3 + 2] += this.v[k * 3 + 2] * dt;
    this.sz[k] += this.gr[k] * dt;
    this.al[k] = this.a0[k] * (this.life[k] / this.max[k]);
  }
  const a = this.obj.geometry.attributes;
  a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = a.alpha.needsUpdate = true;
};
const FIRE = new Particles(900, true), SMOKE = new Particles(500, false);

/* ---------- Rain (line streaks wrapped around the camera) ---------- */
const RN = Q.rain, rainP = new Float32Array(RN * 3), rainBuf = new Float32Array(RN * 6);
for (let i = 0; i < RN; i++) { rainP[i * 3] = rr(-45, 45); rainP[i * 3 + 1] = rr(-2, 30); rainP[i * 3 + 2] = rr(-45, 45); }
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainBuf, 3));
const rainObj = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xa9bce0, transparent: true, opacity: .42, depthWrite: false }));
rainObj.frustumCulled = false; rainObj.visible = false; S.add(rainObj);
function rainStep(dt, vx, vz) {
  const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
  for (let i = 0; i < RN; i++) {
    let x = rainP[i * 3], y = rainP[i * 3 + 1] - 30 * dt, z = rainP[i * 3 + 2];
    if (y < -3) y += 33;
    x = ((x - vx * dt + 45) % 90 + 90) % 90 - 45; z = ((z - vz * dt + 45) % 90 + 90) % 90 - 45;
    rainP[i * 3] = x; rainP[i * 3 + 1] = y; rainP[i * 3 + 2] = z;
    const k = i * 6;
    rainBuf[k] = cx + x; rainBuf[k + 1] = cy + y; rainBuf[k + 2] = cz + z;
    rainBuf[k + 3] = cx + x + vx * .012 + .1; rainBuf[k + 4] = cy + y + .9; rainBuf[k + 5] = cz + z + vz * .012;
  }
  rainGeo.attributes.position.needsUpdate = true;
}

/* ---------- Speed lines (attached to the camera) ---------- */
const SLN = 140, slP = new Float32Array(SLN * 3), slBuf = new Float32Array(SLN * 6);
for (let i = 0; i < SLN; i++) { const a = Math.random() * 6.28, r = rr(2.2, 7); slP[i * 3] = Math.cos(a) * r * 1.5; slP[i * 3 + 1] = Math.sin(a) * r; slP[i * 3 + 2] = rr(-60, 0); }
const slGeo = new THREE.BufferGeometry(); slGeo.setAttribute('position', new THREE.BufferAttribute(slBuf, 3));
const speedLines = new THREE.LineSegments(slGeo, new THREE.LineBasicMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
speedLines.frustumCulled = false; cam.add(speedLines);
function speedLineStep(dt, k) {
  speedLines.material.opacity = k * .55; speedLines.visible = k > .01;
  if (!speedLines.visible) return;
  const v = 90 + k * 160, L = 1.5 + k * 9;
  for (let i = 0; i < SLN; i++) {
    let z = slP[i * 3 + 2] + v * dt; if (z > 2) z -= 62; slP[i * 3 + 2] = z;
    const j = i * 6; slBuf[j] = slBuf[j + 3] = slP[i * 3]; slBuf[j + 1] = slBuf[j + 4] = slP[i * 3 + 1]; slBuf[j + 2] = z; slBuf[j + 5] = z - L;
  }
  slGeo.attributes.position.needsUpdate = true;
}

/* ---------- Skid marks (ring buffer of quads on the road) ---------- */
const SKN = 900, skBuf = new Float32Array(SKN * 18);
for (let i = 1; i < skBuf.length; i += 3) skBuf[i] = -999;
const skGeo = new THREE.BufferGeometry(); skGeo.setAttribute('position', new THREE.BufferAttribute(skBuf, 3));
const skidMesh = new THREE.Mesh(skGeo, new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }));
skidMesh.frustumCulled = false; S.add(skidMesh);
let skI = 0, skLast = null;
function skid(x, y, z, on) {
  if (!on) { skLast = null; return; }
  if (skLast && Math.hypot(x - skLast[0], z - skLast[2]) > .35) {
    const dx = x - skLast[0], dz = z - skLast[2], l = Math.hypot(dx, dz), px = -dz / l * .11, pz = dx / l * .11, k = skI * 18, Y = y + .03, Y0 = skLast[1] + .03;
    const q = [skLast[0] - px, Y0, skLast[2] - pz, skLast[0] + px, Y0, skLast[2] + pz, x - px, Y, z - pz, skLast[0] + px, Y0, skLast[2] + pz, x + px, Y, z + pz, x - px, Y, z - pz];
    for (let i = 0; i < 18; i++) skBuf[k + i] = q[i];
    skI = (skI + 1) % SKN; skGeo.attributes.position.needsUpdate = true;
    skLast = [x, y, z];
  } else if (!skLast) skLast = [x, y, z];
}
function clearSkids() { for (let i = 1; i < skBuf.length; i += 3) skBuf[i] = -999; skGeo.attributes.position.needsUpdate = true; skLast = null; }

/* ---------- Lightning (rain mode) ---------- */
let boltT = 8;
function weatherStep(dt) {
  if (!WXC.rain) return;
  boltT -= dt;
  if (boltT < 0) {
    boltT = rr(9, 22);
    flashScreen(.35); hemi.intensity = 3.2;
    setTimeout(() => thunder(), 400 + Math.random() * 1400);
  }
  hemi.intensity += ((hemi.userData.base || .5) - hemi.intensity) * Math.min(1, dt * 4);
}

/* ---------- Graphics quality (live switch) ---------- */
function setQuality(k) {
  gfxMode = k; store.set('gfx', k); Object.assign(Q, GFX[k]);
  R.setPixelRatio(Math.min(devicePixelRatio, Q.pr)); R.setSize(innerWidth, innerHeight);
  const sh = !!Q.shadows;
  if (R.shadowMap.enabled !== sh) { R.shadowMap.enabled = sh; moonL.castShadow = sh; S.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
  setupPost();
  if (bloomPass) bloomPass.strength = WXC.blm;
}
function fxResize() {
  if (composer) { composer.setSize(innerWidth, innerHeight); }
  FIRE.mat.uniforms.scale.value = SMOKE.mat.uniforms.scale.value = innerHeight * .5;
}
