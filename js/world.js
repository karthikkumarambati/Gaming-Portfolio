/* World: renderer, 5.7 km street circuit, districts, elevation, road, city, sky, water, bridge, tunnel, shops */
const SHOP = ['ABOUT ME STUDIO', 'CAREER GARAGE', 'SKILL ARMORY', 'PROJECT MALL', 'CONTACT HUB'];
const TOUCH = matchMedia('(pointer:coarse)').matches;

/* Graphics presets (changed from the ⚙ button, stored in localStorage) */
const GFX = {
  high: { pr: 2, shadows: 1, bloom: 1, people: 220, rain: 5000, view: 260 },
  med: { pr: 1.25, shadows: 0, bloom: 1, people: 150, rain: 3000, view: 210 },
  low: { pr: 1, shadows: 0, bloom: 0, people: 90, rain: 1600, view: 170 }
};
let gfxMode = store.get('gfx', TOUCH ? 'med' : 'high');
if (!GFX[gfxMode]) gfxMode = 'high';
const Q = GFX[gfxMode];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- Circuit (metres). 7 districts, one closed loop ---------- */
const CP = [[0, 0], [0, -300], [60, -520], [220, -640], [420, -650], [560, -560], [600, -420], [720, -360], [880, -420], [1000, -480], [1300, -480], [1520, -470], [1680, -400], [1720, -240], [1640, -120], [1500, -140], [1420, -60], [1420, 80], [1440, 260], [1380, 420], [1220, 500], [1080, 440], [960, 520], [860, 640], [700, 700], [400, 700], [150, 660], [-60, 560], [-140, 400], [-120, 200], [-40, 90]].map(a => V(a[0], 0, a[1]));
const curve = new THREE.CatmullRomCurve3(CP, true, 'centripetal'), LEN = curve.getLength(), N = Math.round(LEN / 8), STEP = LEN / N;
const pts = [];
for (let i = 0; i < N; i++) {
  const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N);
  pts.push({ x: p.x, z: p.z, nx: -t.z, nz: t.x });
}
const mod = a => ((a % LEN) + LEN) % LEN;
const cd = (a, b) => { const d = mod(a - b); return Math.min(d, LEN - d); };
const F = f => f * LEN;

const ZONES = [
  { id: 'down', n: 'DOWNTOWN NEON', a: 0, b: .105, c: '#00e5ff' },
  { id: 'market', n: 'MARKET STREET', a: .105, b: .29, c: '#ff9a3c' },
  { id: 'bridge', n: 'HARBOR BRIDGE', a: .29, b: .392, c: '#4fc3ff' },
  { id: 'docks', n: 'DOCKYARD', a: .392, b: .515, c: '#ffd400' },
  { id: 'tunnel', n: 'HILL TUNNEL', a: .515, b: .592, c: '#ff7a00' },
  { id: 'hills', n: 'OLD TOWN HILLS', a: .592, b: .74, c: '#7dff6b' },
  { id: 'highway', n: 'SUNSET HIGHWAY', a: .74, b: .9, c: '#ff2bd6' },
  { id: 'down', n: 'DOWNTOWN NEON', a: .9, b: 1.0001, c: '#00e5ff' }
].map(z => Object.assign(z, { s0: z.a * LEN, s1: z.b * LEN }));
const zoneAt = s => { s = mod(s); return ZONES.find(z => s >= z.s0 && s < z.s1) || ZONES[0]; };
const BR = { a: F(.292), a1: F(.316), b0: F(.366), b: F(.392) };
const WATER = { a: F(.299), b: F(.386) };
const TUN = { a: F(.525), b: F(.583) };
const HILL = { a: F(.60), b: F(.73) };
const inR = (s, r, pad) => { s = mod(s); pad = pad || 0; return s > r.a - pad && s < r.b + pad; };

/* Road height: the bridge arches 10 m over the harbour, the old town rolls over a 6 m hill */
function H(s) {
  s = mod(s);
  if (s > BR.a && s < BR.b) return 10 * smooth(BR.a, BR.a1, s) * (1 - smooth(BR.b0, BR.b, s));
  if (s > HILL.a && s < HILL.b) { const f = (s - HILL.a) / (HILL.b - HILL.a); return 6 * Math.pow(Math.sin(Math.PI * f), 2); }
  return 0;
}
const slope = s => (H(s + 1) - H(s - 1)) / 2;

function P(s) {
  s = mod(s);
  const i = Math.floor(s / STEP) % N, j = (i + 1) % N, f = s / STEP - Math.floor(s / STEP), a = pts[i], b = pts[j];
  let nx = a.nx + (b.nx - a.nx) * f, nz = a.nz + (b.nz - a.nz) * f;
  const l = Math.hypot(nx, nz); nx /= l; nz /= l;
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, nx, nz, th: Math.atan2(nz, nx), y: H(s) };
}

STOPS.forEach((s, i) => {
  s.s = LEN * [.06, .19, .45, .665, .82][i];
  s.side = i % 2 ? -1 : 1;
  s.shop = SHOP[i];
});

/* ---------- Renderer, scene, camera, lights ---------- */
const R = new THREE.WebGLRenderer({ antialias: gfxMode !== 'low', powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, Q.pr));
R.setSize(innerWidth, innerHeight);
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 1.05;
R.outputEncoding = THREE.sRGBEncoding;
R.shadowMap.enabled = !!Q.shadows;
R.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(R.domElement);
const S = new THREE.Scene();
S.fog = new THREE.FogExp2(0x1a0d3d, .0042);
const cam = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, .1, 2600);
S.add(cam);
const hemi = new THREE.HemisphereLight(0x7f86ff, 0x24102e, .6);
S.add(hemi);
const MOONDIR = V(-.35, .5, -.79).normalize();
const moonL = new THREE.DirectionalLight(0xaabbff, .55);
moonL.castShadow = !!Q.shadows;
moonL.shadow.mapSize.set(2048, 2048);
Object.assign(moonL.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 10, far: 600 });
moonL.shadow.bias = -.0005;
moonL.shadow.normalBias = .03;
S.add(moonL, moonL.target);
function lightFollow(x, y, z) {
  moonL.target.position.set(x, y, z);
  moonL.position.set(x + MOONDIR.x * 260, y + MOONDIR.y * 260, z + MOONDIR.z * 260);
}
const tunnelLight = new THREE.PointLight(0xffb060, 0, 26, 1.6);
cam.add(tunnelLight);
tunnelLight.position.set(0, 2, -4);

/* ---------- Texture helpers ---------- */
const ANISO = R.capabilities.getMaxAnisotropy();
function canvasTex(c, linear) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISO;
  t.encoding = linear ? THREE.LinearEncoding : THREE.sRGBEncoding;
  return t;
}
function tex(draw, w, h, linear) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return canvasTex(c, linear);
}
function radial(c, soft) {
  return tex((g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, c);
    if (!soft) r.addColorStop(.18, c.replace(/[\d.]+\)$/, '.75)'));
    r.addColorStop(.45, c.replace(/[\d.]+\)$/, '.22)'));
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  }, 128, 128);
}
const LBC = {};
const glowT = radial('rgba(255,255,255,1)');
const poolT = radial('rgba(255,255,255,.9)', true);
/* Paint a canvas pixel by pixel: fn(x,y) -> [r,g,b] */
function pix(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = fn(x, y), k = (y * w + x) * 4;
    d[k] = v[0]; d[k + 1] = v[1]; d[k + 2] = v[2]; d[k + 3] = v[3] === undefined ? 255 : v[3];
  }
  g.putImageData(im, 0, 0);
  return c;
}
/* Normal map from a height array */
function normalFrom(hf, w, h, k) {
  return canvasTex(pix(w, h, (x, y) => {
    const l = hf[y * w + ((x - 1 + w) % w)], r = hf[y * w + ((x + 1) % w)], u = hf[((y - 1 + h) % h) * w + x], d = hf[((y + 1) % h) * w + x];
    let nx = (l - r) * k, ny = (u - d) * k, nz = 1;
    const L = Math.hypot(nx, ny, nz);
    return [(nx / L * .5 + .5) * 255, (ny / L * .5 + .5) * 255, (nz / L * .5 + .5) * 255];
  }), true);
}

/* ---------- Static batching: everything repeated becomes one InstancedMesh per geometry+material ---------- */
const BATCH = new Map(), _o = new THREE.Object3D(), _c = new THREE.Color();
function M4(x, y, z, ry, sx, sy, sz, rx, rz) {
  _o.position.set(x, y, z);
  _o.rotation.set(rx || 0, ry || 0, rz || 0, 'YXZ');
  _o.scale.set(sx || 1, sy === undefined ? (sx || 1) : sy, sz === undefined ? (sx || 1) : sz);
  _o.updateMatrix();
  return _o.matrix.clone();
}
function batch(geo, mat, m, col, flags) {
  const key = geo.uuid + '|' + (Array.isArray(mat) ? mat.map(x => x.uuid).join(',') : mat.uuid);
  let b = BATCH.get(key);
  if (!b) { b = { geo, mat, ms: [], cs: [], f: flags || {} }; BATCH.set(key, b); }
  b.ms.push(m); b.cs.push(col === undefined ? null : col);
}
function flushBatches() {
  BATCH.forEach(b => {
    const im = new THREE.InstancedMesh(b.geo, b.mat, b.ms.length);
    b.ms.forEach((m, i) => im.setMatrixAt(i, m));
    if (b.cs.some(c => c !== null)) b.cs.forEach((c, i) => im.setColorAt(i, _c.set(c === null ? 0xffffff : c)));
    im.castShadow = !!b.f.cs; im.receiveShadow = b.f.rs !== false;
    im.frustumCulled = false;
    S.add(im);
  });
  BATCH.clear();
}
/* Merge several geometries (already transformed) into one */
function mergeGeos(list) {
  const pos = [], nor = [], uv = [];
  list.forEach(g => {
    g = g.index ? g.toNonIndexed() : g;
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    if (g.attributes.uv) uv.push(...g.attributes.uv.array); else for (let i = 0; i < g.attributes.position.count; i++) uv.push(0, 0);
  });
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return m;
}

/* Loft a cross-section profile along the circuit between s0 and s1.
   prof = [[offset, y, absolute?], ...]; y is relative to the road height unless absolute */
function loft(prof, s0, s1, mat, o) {
  o = o || {};
  const vr = o.vr || 16, n = Math.max(1, Math.ceil((s1 - s0) / (o.step || STEP))), m = prof.length;
  const cu = [0];
  for (let j = 1; j < m; j++) cu[j] = cu[j - 1] + Math.hypot(prof[j][0] - prof[j - 1][0], prof[j][1] - prof[j - 1][1]);
  const pos = [], uv = [], idx = [];
  for (let k = 0; k <= n; k++) {
    const s = s0 + (s1 - s0) * k / n, p = P(s);
    for (let j = 0; j < m; j++) {
      const a = prof[j];
      pos.push(p.x + p.nx * a[0], a[2] ? a[1] : p.y + a[1], p.z + p.nz * a[0]);
      uv.push(o.us ? cu[j] / o.us : cu[j] / (cu[m - 1] || 1), s / vr);
      if (k < n && j < m - 1) { const A = k * m + j, B = A + 1, C = A + m, D = C + 1; idx.push(A, B, C, B, D, C); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const me = new THREE.Mesh(g, mat);
  me.receiveShadow = o.rs !== false; me.castShadow = !!o.cs;
  S.add(me);
  return me;
}
const mirror = pr => pr.map(a => [-a[0], a[1], a[2]]).reverse();
/* Ranges of the loop that are NOT inside the given exclusions */
function freeRanges(ex) {
  const out = []; let a = 0;
  ex.slice().sort((p, q) => p.a - q.a).forEach(r => { if (r.a > a) out.push({ a, b: r.a }); a = Math.max(a, r.b); });
  if (a < LEN) out.push({ a, b: LEN });
  return out;
}

/* ---------- Materials & procedural textures ---------- */
const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ envMapIntensity: .5 }, o));
const pm = std({ color: 0x30323e, metalness: .8, roughness: .35, envMapIntensity: .9 });

/* Asphalt: grain, tyre wear, puddles, cracks and worn markings (512px = 14 m x 16 m) */
const ROAD = (() => {
  const W = 512, hf = new Float32Array(W * W), rgh = new Float32Array(W * W);
  const col = pix(W, W, (x, y) => {
    const u = x / W, gr = NZ.fbm(x / 32, y / 32, 4, 16), fi = NZ.n(x * .9 + 300, y * .9);
    const wear = Math.exp(-Math.pow((u - .25) / .07, 2)) + Math.exp(-Math.pow((u - .75) / .07, 2));
    const pud = smooth(.62, .68, NZ.fbm(x / 128 + 9, y / 128 + 3, 2, 4)) * (1 - wear * .6);
    const crack = 0;
    let b = 30 + gr * 26 + (fi - .5) * 18 - wear * 7 - crack * 10;
    let r = b, gg = b, bb = b + 4, ro = .86 - wear * .12 - gr * .08;
    const worn = NZ.n(x / 6, y / 3 + 50) > .25;
    const line = (u0, u1) => u >= u0 && u <= u1 && worn;
    if (line(.032, .052) || line(.948, .968)) { r = gg = bb = 205; ro = .55; }
    if (line(.481, .494) || line(.506, .519)) { r = 225; gg = 178; bb = 38; ro = .55; }
    r = lerp(r, 16, pud); gg = lerp(gg, 16, pud); bb = lerp(bb, 20, pud);
    ro = lerp(ro, .05, pud);
    hf[y * W + x] = (gr * 2 + fi * .35) * (1 - pud);
    rgh[y * W + x] = ro;
    return [r, gg, bb];
  });
  const rc = pix(W, W, (x, y) => { const v = rgh[y * W + x] * 255; return [v, v, v]; });
  return { map: canvasTex(col), rough: canvasTex(rc, true), normal: normalFrom(hf, W, W, 1.1) };
})();
const roadMat = std({ map: ROAD.map, roughnessMap: ROAD.rough, normalMap: ROAD.normal, normalScale: new THREE.Vector2(.7, .7), roughness: 1, metalness: 0, envMapIntensity: 1 });

const kerbMat = std({ map: tex((g, w, h) => { g.fillStyle = '#ddd'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8202a'; g.fillRect(0, h / 2, w, h / 2); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, w * .15, h); }, 16, 32), roughness: .6 });
const swMat = std({
  map: canvasTex(pix(256, 256, (x, y) => {
    const t = (x % 64 < 3 || y % 64 < 3) ? -26 : 0, n = NZ.fbm(x / 16, y / 16, 3, 16) * 30;
    const v = 70 + n + t; return [v * .82, v * .84, v];
  })), roughness: .9, envMapIntensity: .3
});
const concMat = std({ map: canvasTex(pix(128, 128, (x, y) => { const v = 120 + NZ.fbm(x / 16 + 5, y / 16, 4, 8) * 60; return [v, v * .98, v * .95]; })), roughness: .85, envMapIntensity: .3 });
const grassMat = std({ map: canvasTex(pix(256, 256, (x, y) => { const n = NZ.fbm(x / 32 + 11, y / 32, 4, 8), f = NZ.n(x * 1.3, y * 1.3); return [20 + n * 25, 48 + n * 45 + f * 18, 24 + n * 20]; })), roughness: .95, envMapIntensity: .15 });
const groundMat = std({ map: canvasTex(pix(256, 256, (x, y) => { const n = NZ.fbm(x / 32 + 70, y / 32, 4, 8) * 40, j = (x % 128 < 2 || y % 128 < 2) ? -12 : 0; const v = 22 + n + j; return [v * .9, v * .92, v * 1.05]; })), roughness: .95, envMapIntensity: .2 });
groundMat.map.repeat.set(160, 160);

/* ---------- Road surfaces (lofted along the loop) ---------- */
const KERB = [[7, 0], [7.05, .14], [8.3, .14]], WALK = [[8.3, .14], [13, .16]];
loft([[-7, 0], [7, 0]], 0, LEN, roadMat, { vr: 16 });
loft(KERB, 0, LEN, kerbMat, { vr: 4 });
loft(mirror(KERB), 0, LEN, kerbMat, { vr: 4 });
freeRanges([{ a: WATER.a, b: WATER.b }, TUN]).forEach(r => {
  loft(WALK, r.a, r.b, swMat, { vr: 5, us: 5 });
  loft(mirror(WALK), r.a, r.b, swMat, { vr: 5, us: 5 });
});
const gnd = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), groundMat);
gnd.rotation.x = -Math.PI / 2; gnd.position.set(800, -.05, 0); gnd.receiveShadow = true;
S.add(gnd);

/* Bridge ramps: grassy embankments; over the water: deck, barriers, pillars */
[[BR.a - 4, WATER.a], [WATER.b, BR.b + 4]].forEach(([a, b]) => {
  loft([[13, .16], [36, 0, 1]], a, b, grassMat, { vr: 12, us: 12 });
  loft([[-36, 0, 1], [-13, .16]], a, b, grassMat, { vr: 12, us: 12 });
});
const BARRIER = [[8.3, .14], [8.3, 1.1], [9.1, 1.15], [9.1, -1.7]];
loft(BARRIER, WATER.a, WATER.b, concMat, { vr: 6, us: 6 });
loft(mirror(BARRIER), WATER.a, WATER.b, concMat, { vr: 6, us: 6 });
loft([[9.1, -1.7], [-9.1, -1.7]], WATER.a, WATER.b, concMat, { vr: 6, us: 6 });
const pillarG = new THREE.CylinderGeometry(1.1, 1.3, 1, 12).translate(0, .5, 0);
for (let s = WATER.a + 20; s < WATER.b - 10; s += 36) {
  const p = P(s), h = p.y - 1.7;
  [-5.5, 5.5].forEach(o => batch(pillarG, concMat, M4(p.x + p.nx * o, 0, p.z + p.nz * o, 0, 1, h, 1), null, { cs: 1 }));
}

/* Old town hills: raised plateau with grass slopes */
loft([[13, .14], [46, 0], [72, 0, 1]], HILL.a - 6, HILL.b + 6, grassMat, { vr: 12, us: 12 });
loft([[-72, 0, 1], [-46, 0], [-13, .14]], HILL.a - 6, HILL.b + 6, grassMat, { vr: 12, us: 12 });

/* ---------- Water (harbour under the bridge) ---------- */
const waterN = (() => {
  const W = 256, hf = new Float32Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) hf[y * W + x] = NZ.fbm(x / 32 + 100, y / 16, 4, 8);
  const t = normalFrom(hf, W, W, 3);
  t.repeat.set(1, 1);
  return t;
})();
const waterMat = std({ color: 0x06121f, roughness: .1, metalness: .2, normalMap: waterN, normalScale: new THREE.Vector2(.5, .5), envMapIntensity: 1.6 });
loft([[-190, .02, 1], [190, .02, 1]], WATER.a, WATER.b, waterMat, { vr: 26, us: 26, rs: true });

/* ---------- Tunnel: concrete tube, hill mound, portals, light strips ---------- */
const tileMat = std({
  map: canvasTex(pix(128, 128, (x, y) => { const j = (x % 32 < 2 || y % 16 < 2) ? -40 : 0, n = NZ.fbm(x / 16 + 3, y / 16, 3, 8) * 40; const v = 92 + n * .7 + j * .7; return [v, v * .95, v * .86]; })),
  roughness: .45, side: THREE.DoubleSide, envMapIntensity: .5
});
const ARCH = [];
for (let i = 0; i <= 18; i++) { const a = Math.PI - Math.PI * i / 18; ARCH.push([10.6 * Math.cos(a), .14 + 8.6 * Math.sin(a)]); }
loft(ARCH, TUN.a, TUN.b, tileMat, { vr: 4, us: 4, cs: true });
const MOUND = [[-62, 0, 1], [-42, 3], [-24, 10], [-12, 13.5], [0, 14.6], [12, 13.5], [24, 10], [42, 3], [62, 0, 1]];
const rockMat = std({ map: canvasTex(pix(256, 256, (x, y) => { const n = NZ.fbm(x / 32 + 50, y / 32, 5, 8), g = n > .52 ? 1 : 0; return g ? [24 + n * 30, 52 + n * 50, 26 + n * 20] : [60 + n * 60, 56 + n * 55, 52 + n * 45]; })), roughness: .95, envMapIntensity: .2 });
loft(MOUND, TUN.a - 3, TUN.b + 3, rockMat, { vr: 14, us: 14, cs: true });
loft([[8.3, .14], [10.4, .16]], TUN.a, TUN.b, swMat, { vr: 5, us: 5 });
loft(mirror([[8.3, .14], [10.4, .16]]), TUN.a, TUN.b, swMat, { vr: 5, us: 5 });
const dashT = tex((g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h * .7); }, 8, 64);
const stripM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc477).multiplyScalar(2.2), map: dashT, transparent: true, alphaTest: .5, side: THREE.DoubleSide });
[[-3.1, -2.4], [2.4, 3.1]].forEach(([a, b]) => loft([[a, 8.2], [b, 8.2]], TUN.a, TUN.b, stripM, { vr: 6, rs: false }));
const ledM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x00e5ff).multiplyScalar(1.15), side: THREE.DoubleSide });
loft([[-10.45, 1.05], [-10.45, 1.3]], TUN.a, TUN.b, ledM, { rs: false });
loft([[10.45, 1.3], [10.45, 1.05]], TUN.a, TUN.b, ledM, { rs: false });
/* Portals */
[TUN.a, TUN.b].forEach(s => {
  const p = P(s), sh = new THREE.Shape();
  MOUND.forEach((a, i) => i ? sh.lineTo(a[0], a[1] + .3) : sh.moveTo(a[0], a[1]));
  const hole = new THREE.Path();
  ARCH.slice().forEach((a, i) => i ? hole.lineTo(a[0], a[1]) : hole.moveTo(a[0], a[1]));
  sh.holes.push(hole);
  const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), std({ color: 0x55565e, map: concMat.map, roughness: .8, side: THREE.DoubleSide }));
  m.castShadow = m.receiveShadow = true;
  const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = -p.th; S.add(g); g.add(m);
  /* in group space local X = road normal, local Z = backwards: the shape plane XY is already perpendicular to the road */
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.2), label('HILL TUNNEL', '#ff7a00', 13, 2.2));
  sg.position.set(0, 10.6, s === TUN.a ? .2 : -.2); if (s !== TUN.a) sg.rotation.y = Math.PI; g.add(sg);
});

/* ---------- Sky: gradient dome with moon, stars, clouds ---------- */
const skyU = {
  top: { value: new THREE.Color(0x03051a) }, mid: { value: new THREE.Color(0x140c3c) }, hor: { value: new THREE.Color(0x5a2370) },
  glow: { value: new THREE.Color(0xff4f9a) }, sun: { value: MOONDIR.clone() }, sunCol: { value: new THREE.Color(0xdfe6ff) }, sunSize: { value: .9994 }
};
const SKYV = 'varying vec3 vD; void main(){ vD=normalize(position); vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; }';
const SKYF = `uniform vec3 top,mid,hor,glow,sunCol,sun; uniform float sunSize; varying vec3 vD;
void main(){ vec3 d=normalize(vD); float h=d.y;
  vec3 c=mix(hor,mid,smoothstep(0.,.22,h)); c=mix(c,top,smoothstep(.22,.75,h));
  c+=glow*pow(1.-clamp(abs(h),0.,1.),10.)*.55;
  if(h<0.) c=mix(c,hor*.35,smoothstep(0.,-.15,h));
  float s=dot(d,normalize(sun)); c+=sunCol*pow(max(s,0.),180.)*.35; c+=sunCol*smoothstep(sunSize,sunSize+.0003,s)*1.6;
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`;
const skyMat = new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKYV, fragmentShader: SKYF, side: THREE.BackSide, depthWrite: false, fog: false });
const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 16), skyMat);
sky.renderOrder = -2; S.add(sky);
const stars = (() => {
  const g = new THREE.BufferGeometry(), p = [];
  for (let i = 0; i < 1600; i++) { const a = Math.random() * 6.28, e = Math.asin(Math.random() * .97 + .03); p.push(Math.cos(a) * Math.cos(e) * 1800, Math.sin(e) * 1800, Math.sin(a) * Math.cos(e) * 1800); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }));
  m.renderOrder = -1; S.add(m); return m;
})();
const clouds = (() => {
  const W = 256, c = pix(W, W, (x, y) => {
    const n = NZ.fbm(x / 32 + 200, y / 32, 5, 8), r = Math.hypot(x - W / 2, y - W / 2) / (W / 2);
    const a = smooth(.42, .78, n) * (1 - smooth(.6, 1, r));
    return [255, 255, 255, a * 255];
  });
  const t = canvasTex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200), new THREE.MeshBasicMaterial({ map: t, color: 0x6a4a9a, transparent: true, opacity: .55, depthWrite: false, fog: false }));
  m.rotation.x = Math.PI / 2; m.renderOrder = -1; S.add(m); return m;
})();

/* ---------- Banners (portfolio photos) and highway advert boards ---------- */
const IM = [], FOC = [[.45, .3], [.4, .48], [.48, .3], [.22, .17], [.45, .6], [.45, .45], [.5, .4]], HDI = [0, 2, 1, 6, 3];
const BN = [
  { im: 0, c: '#00e5ff', k: 'WELCOME TO MY CITY', t: ['KARTHIK', 'AMBATI'], l: ['Senior WordPress Developer', 'Hyderabad · India'] },
  { im: 2, c: '#ff2bd6', k: 'LIVE PROJECTS', t: ['PROJECTS'], l: ['Ritewaymed · Drogo · MRVV', 'Masters Visa · Cogniflex'] },
  { im: 1, c: '#ffd400', k: 'SKILLS', t: ['WORDPRESS', 'EXPERT'], l: ['PHP · WooCommerce · Plugins', 'HTML5 · CSS · JavaScript'] },
  { im: 3, c: '#7dff6b', k: 'EXPERIENCE', t: ['3+ YEARS'], l: ['MRVV · Tectoro · Masters Visa', 'Sunrise · Yaaron Media'] },
  { im: 5, c: '#ff7a00', k: 'OPEN FOR FREELANCE', t: ['HIRE ME'], l: ['WordPress · WooCommerce', 'karthikkumarambati@gmail.com'] },
  { im: 6, c: '#b18cff', k: 'DESIGN & CREATIVITY', t: ['CREATIVE', 'MIND'], l: ['Custom themes · Responsive UI', 'SEO-friendly builds'] },
  { im: 4, c: '#00e5ff', k: 'CLEAN CODE', t: ['KARTHIK', 'DEV'], l: ['Fast, secure websites', 'Built with passion'] }
];
const AD = [
  { im: 0, c: '#ff2bd6', k: 'NOW HIRING? HIRE ME', t: 'KARTHIK AMBATI', l: 'Senior WordPress Developer · Hyderabad' },
  { im: 2, c: '#00e5ff', k: '13 LIVE PROJECTS', t: 'BUILT TO PERFORM', l: 'WooCommerce · Custom themes · Plugins' },
  { im: 6, c: '#ffd400', k: 'FAST · SECURE · SEO', t: 'WORDPRESS EXPERT', l: 'karthikkumarambati@gmail.com' }
];
function cover(g, im, fx, fy, w, h, ax, ay, z) {
  const r = Math.max(w / im.width, h / im.height) * z, sw = w / r, sh = h / r;
  const sx = Math.max(0, Math.min(im.width - sw, fx * im.width - ax * sw)), sy = Math.max(0, Math.min(im.height - sh, fy * im.height - ay * sh));
  g.drawImage(im, sx, sy, sw, sh, 0, 0, w, h);
}
function fit(g, txt, mw, fs, fam) {
  while (fs > 14) { g.font = 'bold ' + fs + 'px ' + fam; if (g.measureText(txt).width <= mw) break; fs -= 2; }
  g.font = 'bold ' + fs + 'px ' + fam; return fs;
}
[...BN, ...AD].forEach((b, i) => {
  const c = document.createElement('canvas');
  c.width = i < BN.length ? 512 : 1024; c.height = i < BN.length ? 1024 : 512;
  const t = canvasTex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  b.cv = c; b.tx = t;
  b.mat = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .75, roughness: .5, side: THREE.DoubleSide, envMapIntensity: .3 });
});
function drawBanner(b) {
  const g = b.cv.getContext('2d'), w = 512, h = 1024, Fn = 'Impact,"Arial Black",Arial', A = 'Arial';
  g.fillStyle = '#07091c'; g.fillRect(0, 0, w, h);
  const im = IM[b.im];
  if (im) cover(g, im, FOC[b.im][0], FOC[b.im][1], w, 600, .5, .4, 1.1);
  else { g.fillStyle = '#14183a'; g.fillRect(0, 0, w, 600); }
  const gr = g.createLinearGradient(0, 470, 0, 600); gr.addColorStop(0, 'rgba(7,9,28,0)'); gr.addColorStop(1, '#07091c');
  g.fillStyle = gr; g.fillRect(0, 470, w, 130);
  g.fillStyle = b.c; g.fillRect(0, 600, w, 10);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  fit(g, b.k, w - 60, 30, A); g.fillStyle = b.c; g.fillText(b.k, w / 2, 664);
  let y = 742; g.fillStyle = '#fff';
  b.t.forEach((s, i) => { const fs = fit(g, s, w - 60, 72, Fn); g.fillText(s, w / 2, y); if (i < b.t.length - 1) y += fs + 2; });
  y += 52; g.fillStyle = '#ffe9c8';
  b.l.forEach(s => { fit(g, s, w - 50, 30, A); g.fillText(s, w / 2, y); y += 42; });
  fit(g, 'karthikkumarambati.github.io/karthik_kumar', w - 40, 20, A);
  g.fillStyle = '#cfd6ff'; g.fillText('karthikkumarambati.github.io/karthik_kumar', w / 2, h - 26);
  g.strokeStyle = b.c; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  b.tx.needsUpdate = true;
}
function drawAd(b) {
  const g = b.cv.getContext('2d'), w = 1024, h = 512;
  const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#0a0620'); bg.addColorStop(1, '#1d0b3a');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  const im = IM[b.im];
  if (im) { g.save(); cover(g, im, FOC[b.im][0], FOC[b.im][1], 420, h, .5, .4, 1.05); g.restore(); }
  const fade = g.createLinearGradient(300, 0, 440, 0); fade.addColorStop(0, 'rgba(13,7,36,0)'); fade.addColorStop(1, '#120830');
  g.fillStyle = fade; g.fillRect(300, 0, 140, h);
  g.fillStyle = b.c; g.fillRect(440, 90, 8, 330);
  g.textAlign = 'left';
  fit(g, b.k, 520, 34, 'Arial'); g.fillStyle = b.c; g.fillText(b.k, 474, 150);
  fit(g, b.t, 530, 92, 'Impact,"Arial Black",Arial'); g.fillStyle = '#fff'; g.fillText(b.t, 470, 270);
  fit(g, b.l, 520, 30, 'Arial'); g.fillStyle = '#ffe9c8'; g.fillText(b.l, 474, 340);
  g.fillStyle = '#cfd6ff'; g.font = '22px Arial'; g.fillText('karthikkumarambati.github.io/karthik_kumar', 474, 400);
  g.strokeStyle = b.c; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
  b.tx.needsUpdate = true;
}
function redrawAll() { BN.forEach(drawBanner); AD.forEach(drawAd); }
redrawAll();
IMGS.forEach((u, i) => { const im = new Image(); im.onload = () => { IM[i] = im; redrawAll(); }; im.src = u; });
let bi = 0;

/* Neon label (text sign) — colour boosted so it blooms */
function label(txt, col, pw, ph, vert) {
  const k = txt + col + pw + ph + (vert ? 'v' : '');
  if (LBC[k]) return LBC[k];
  const cw = vert ? 256 : 1024, ch = vert ? Math.round(256 * ph / pw) : Math.round(1024 * ph / pw);
  const t = tex((g, w, h) => {
    g.fillStyle = '#07091c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = col; g.lineWidth = Math.max(4, Math.round(Math.min(w, h) * .06));
    g.shadowColor = col; g.shadowBlur = 18; g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowBlur = 24;
    if (vert) {
      const L = txt.split(''), step = (h - 40) / L.length, fs = Math.min(w * .62, step * .86);
      g.font = 'bold ' + fs + 'px Impact,"Arial Black",Arial';
      L.forEach((c, i) => g.fillText(c, w / 2, 20 + step * (i + .5)));
    } else {
      let fs = Math.round(h * .5); const Fn = 'bold FSpx Impact,"Arial Black",Arial';
      g.font = Fn.replace('FS', fs);
      while (g.measureText(txt).width > w * .86 && fs > 12) { fs -= 2; g.font = Fn.replace('FS', fs); }
      g.fillText(txt, w / 2, h / 2);
    }
  }, cw, ch);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return (LBC[k] = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(1.7, 1.7, 1.7), fog: true, side: THREE.DoubleSide }));
}

/* Animated LED screens: one shared canvas updated every few frames */
const LEDC = document.createElement('canvas'); LEDC.width = 512; LEDC.height = 288;
const LEDT = canvasTex(LEDC); LEDT.wrapS = LEDT.wrapT = THREE.ClampToEdgeWrapping;
const LEDM = new THREE.MeshBasicMaterial({ map: LEDT, color: new THREE.Color(1.5, 1.5, 1.5), side: THREE.DoubleSide });
const LEDMSG = ['KARTHIK AMBATI', 'SENIOR WORDPRESS DEVELOPER', 'WOOCOMMERCE · PHP · SEO', '13 LIVE PROJECTS', 'HIRE ME → CONTACT HUB'];
function updateLED(t) {
  const g = LEDC.getContext('2d'), w = 512, h = 288, k = Math.floor(t / 3.2) % LEDMSG.length, f = (t % 3.2) / 3.2;
  const hue = (t * 40) % 360, bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, 'hsl(' + hue + ',80%,14%)'); bg.addColorStop(1, 'hsl(' + ((hue + 90) % 360) + ',80%,8%)');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i++) { const v = (Math.sin(t * 6 + i * 1.7) * .5 + .5) * (Math.sin(t * 2.3 + i) * .3 + .7); g.fillStyle = 'hsl(' + ((hue + i * 8) % 360) + ',100%,60%)'; g.fillRect(8 + i * 21, h - 10 - v * 90, 15, v * 90); }
  g.globalAlpha = Math.min(1, f * 5, (1 - f) * 5);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  fit(g, LEDMSG[k], w - 40, 64, 'Impact,"Arial Black",Arial'); g.fillText(LEDMSG[k], w / 2 + (1 - Math.min(1, f * 4)) * 60, 110);
  g.globalAlpha = 1;
  for (let y = 0; y < h; y += 3) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y, w, 1); }
  LEDT.needsUpdate = true;
}
updateLED(0);

/* ---------- Building facades (procedural, with lit-window emissive maps) ---------- */
function facade(kind, seed) {
  const w = 256, h = 512, c = document.createElement('canvas'), e = document.createElement('canvas');
  c.width = e.width = w; c.height = e.height = h;
  const g = c.getContext('2d'), ge = e.getContext('2d'), Rn = makeNoise(seed).r;
  ge.fillStyle = '#000'; ge.fillRect(0, 0, w, h);
  const noiseFill = (base, amt) => { const im = g.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (NZ.n((i / 4) % w / 3, Math.floor(i / 4 / w) / 3) - .5) * amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0); };
  const win = (x, y, ww, hh, p, cols, frame) => {
    if (Rn() < p) {
      const col = cols[(Rn() * cols.length) | 0], gr = g.createLinearGradient(x, y, x, y + hh);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(40,20,10,.9)');
      g.fillStyle = gr; g.fillRect(x, y, ww, hh);
      if (Rn() < .4) { g.fillStyle = 'rgba(0,0,0,.35)'; for (let k = y; k < y + hh; k += 6) g.fillRect(x, k, ww, 2); }
      if (Rn() < .3) { g.fillStyle = 'rgba(30,10,30,.55)'; g.fillRect(x, y, ww * .3, hh); }
      ge.fillStyle = col; ge.globalAlpha = .6 + Rn() * .4; ge.fillRect(x, y, ww, hh); ge.globalAlpha = 1;
    } else {
      const gr = g.createLinearGradient(x, y, x + ww, y + hh);
      gr.addColorStop(0, '#2a3b55'); gr.addColorStop(.5, '#0e1622'); gr.addColorStop(1, '#162133');
      g.fillStyle = gr; g.fillRect(x, y, ww, hh);
    }
    if (frame) { g.strokeStyle = frame; g.lineWidth = 3; g.strokeRect(x, y, ww, hh); }
  };
  const WARM = ['#ffd59a', '#ffe7c2', '#ffc27a'], COOL = ['#cfe6ff', '#bfe0ff', '#e8f4ff'];
  if (kind === 'glass') {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d3550'); gr.addColorStop(1, '#0b1520');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let cl = 0; cl < 4; cl++) win(cl * 64 + 3, r * 128 + 14, 58, 110, .3, COOL.concat(WARM, ['#9fffe8']));
    g.fillStyle = '#2c3846'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 3, h);
    for (let y = 0; y < h; y += 128) g.fillRect(0, y, w, 12);
  } else if (kind === 'office') {
    g.fillStyle = '#7a766f'; g.fillRect(0, 0, w, h); noiseFill(0, 26);
    for (let r = 0; r < 4; r++) { g.fillStyle = '#6a665f'; g.fillRect(0, r * 128 + 30, w, 4); for (let cl = 0; cl < 4; cl++) win(cl * 64 + 8, r * 128 + 40, 48, 78, .45, WARM.concat(COOL), '#2a2a2a'); }
  } else if (kind === 'brick') {
    for (let y = 0; y < h; y += 8) for (let x = -(y / 8 % 2) * 12; x < w; x += 24) { const v = Rn(); g.fillStyle = 'rgb(' + (100 + v * 40 | 0) + ',' + (44 + v * 18 | 0) + ',' + (34 + v * 12 | 0) + ')'; g.fillRect(x + 1, y + 1, 22, 6); }
    for (let r = 0; r < 4; r++) for (let cl = 0; cl < 3; cl++) {
      const x = 22 + cl * 80, y = r * 128 + 32;
      g.fillStyle = '#d9d2c4'; g.fillRect(x - 5, y - 5, 54, 82); g.fillRect(x - 8, y + 74, 60, 6);
      win(x, y, 44, 70, .5, ['#ffc070', '#ffb060', '#ffd9a0', '#ff9a8a'], '#efe8dc');
      if (Rn() < .2) { g.fillStyle = '#9a9a9a'; g.fillRect(x + 6, y + 84, 30, 16); g.fillStyle = '#666'; g.fillRect(x + 10, y + 88, 22, 8); }
    }
  } else if (kind === 'neon') {
    g.fillStyle = '#10122e'; g.fillRect(0, 0, w, h);
    const NC = ['#ffd9a0', '#ffe9c8', '#9fd8ff', '#ff4fd8', '#00e5ff', '#ffd400'];
    for (let y = 8; y < h; y += 16) for (let x = 6; x < w; x += 16) {
      if (Rn() < .45) { const col = NC[(Rn() * NC.length) | 0]; g.fillStyle = col; g.globalAlpha = .55 + Rn() * .45; g.fillRect(x, y, 9, 10); ge.fillStyle = col; ge.globalAlpha = g.globalAlpha; ge.fillRect(x, y, 9, 10); g.globalAlpha = ge.globalAlpha = 1; }
      else { g.fillStyle = '#1c2250'; g.fillRect(x, y, 9, 10); }
    }
  } else {
    const base = [[88, 98, 110], [122, 74, 50], [63, 93, 74]][seed % 3];
    for (let x = 0; x < w; x++) { const k = .75 + .25 * Math.sin(x / 6 * Math.PI * 2); g.fillStyle = 'rgb(' + (base[0] * k | 0) + ',' + (base[1] * k | 0) + ',' + (base[2] * k | 0) + ')'; g.fillRect(x, 0, 1, h); }
    noiseFill(0, 30);
    for (let cl = 0; cl < 6; cl++) win(10 + cl * 41, 150, 32, 22, .35, ['#ffd08a', '#cfe6ff']);
    g.fillStyle = '#4b4f55'; g.fillRect(48, 330, 160, 182);
    for (let y = 334; y < h; y += 9) { g.fillStyle = '#5d636a'; g.fillRect(50, y, 156, 5); }
    g.fillStyle = '#e0b020'; for (let x = 48; x < 208; x += 20) g.fillRect(x, 322, 10, 6);
  }
  return { map: canvasTex(c), em: canvasTex(e) };
}
const FLOORS = { glass: [10, 14, 18, 24], office: [6, 8, 11, 14], brick: [3, 4, 5], neon: [8, 11, 15], ware: [3], house: [2, 3] };
const FAC = {}, BMAT = {};
const roofMat = std({ map: canvasTex(pix(128, 128, (x, y) => { const v = 34 + NZ.fbm(x / 8 + 9, y / 8, 3, 16) * 30; return [v, v, v * 1.05]; })), roughness: .95, envMapIntensity: .2 });
function bmat(kind, v, fl) {
  const k = kind + v + fl;
  if (BMAT[k]) return BMAT[k];
  const fk = (kind === 'house' ? 'brick' : kind) + v;
  const f = FAC[fk] || (FAC[fk] = facade(kind === 'house' ? 'brick' : kind, (kind.length * 97 + v * 13) | 0));
  const map = f.map.clone(), em = f.em.clone();
  map.needsUpdate = em.needsUpdate = true;
  map.repeat.set(2, fl / 4); em.repeat.set(2, fl / 4);
  const glass = kind === 'glass';
  const m = std({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: kind === 'neon' ? 1.1 : .95, roughness: glass ? .18 : .85, metalness: glass ? .6 : .05, envMapIntensity: glass ? 1.3 : .35 });
  return (BMAT[k] = [m, m, roofMat, roofMat, m, m]);
}
const boxG = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
const planeG = new THREE.PlaneGeometry(1, 1);
const BL = [];

/* ---------- Instanced street lamps (pole, arm, head, glow, light pool on the road) ---------- */
const LAMP = { pole: new THREE.CylinderGeometry(.09, .16, 9, 8).translate(0, 4.5, 0), arm: new THREE.BoxGeometry(.12, .12, 1).translate(0, 0, .5), head: new THREE.BoxGeometry(.5, .16, .95) };
const lampHeadM = new THREE.MeshBasicMaterial({ color: 0xffffff });
const poolM = new THREE.MeshBasicMaterial({ map: poolT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .55, polygonOffset: true, polygonOffsetFactor: -2 });
const GLOW = { p: [], c: [] };
const ZL = { down: 0xdce6ff, market: 0xffb35c, bridge: 0x9fdcff, docks: 0xffbd66, hills: 0xffb35c, highway: 0xffe2a8, tunnel: 0xffc477 };
function lamp(s, sd, off) {
  const p = P(s), o = off * sd, x = p.x + p.nx * o, z = p.z + p.nz * o, y = p.y, col = ZL[zoneAt(s).id];
  const ang = Math.atan2(-p.nx * sd, -p.nz * sd);
  batch(LAMP.pole, pm, M4(x, y, z, 0), null, { cs: 1 });
  batch(LAMP.arm, pm, M4(x, y + 8.9, z, ang, 1, 1, 2.2));
  const hx = x - p.nx * sd * 2.1, hz = z - p.nz * sd * 2.1;
  batch(LAMP.head, lampHeadM, M4(hx, y + 8.8, hz, ang), new THREE.Color(col).multiplyScalar(2.2));
  GLOW.p.push(hx, y + 8.6, hz); _c.set(col); GLOW.c.push(_c.r, _c.g, _c.b);
  batch(planeG, poolM, M4(hx - p.nx * sd * 1.5, y + .06, hz - p.nz * sd * 1.5, 0, 17, 17, 1, -Math.PI / 2), col);
}
/* Additive glow points (lamps, bulbs, aviation lights) — one draw call each */
function glowPoints(arr, size, extra) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr.p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(arr.c, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial(Object.assign({ size, map: glowT, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }, extra || {})));
  m.frustumCulled = false; S.add(m); return m;
}

/* ---------- Trees and palms ---------- */
const trunkG = new THREE.CylinderGeometry(.16, .26, 1, 6).translate(0, .5, 0), trunkM = std({ color: 0x3b2a1c, roughness: .95 });
const crownG = (() => { const g = new THREE.IcosahedronGeometry(1, 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = .82 + NZ.n(x * 2.3 + 5, z * 2.3 + y * 1.7) * .36; a.setXYZ(i, x * k, y * k * (y < 0 ? .75 : 1), z * k); } g.computeVertexNormals(); return g; })(), crownM = std({ color: 0xffffff, roughness: .85, flatShading: true, envMapIntensity: .2 });
const palmG = (() => {
  const L = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.PlaneGeometry(.9, 5, 1, 6), a = g.attributes.position;
    for (let k = 0; k < a.count; k++) { const yy = a.getY(k) + 2.5; a.setXYZ(k, a.getX(k) * (1 - yy / 6), yy, -yy * yy * .09); }
    g.rotateX(-Math.PI / 2.6); g.rotateY(i / 8 * Math.PI * 2); g.computeVertexNormals(); L.push(g);
  }
  return mergeGeos(L);
})();
const palmM = std({ color: 0xffffff, roughness: .8, side: THREE.DoubleSide, envMapIntensity: .2 });
function tree(x, y, z, k) {
  if (k === 'palm') {
    const h = rr(8, 11);
    batch(trunkG, trunkM, M4(x, y, z, 0, 1.1, h, 1.1), null, { cs: 1 });
    batch(palmG, palmM, M4(x, y + h, z, Math.random() * 6), new THREE.Color().setHSL(.3, .55, rr(.18, .28)), { cs: 1 });
  } else {
    const h = rr(2.6, 4), r = rr(1.6, 2.8);
    batch(trunkG, trunkM, M4(x, y, z, 0, 1, h, 1), null, { cs: 1 });
    batch(crownG, crownM, M4(x, y + h + r * .6, z, Math.random() * 6, r, r * rr(.9, 1.25), r), new THREE.Color().setHSL(rr(.22, .36), rr(.4, .6), rr(.14, .26)), { cs: 1 });
  }
}

/* ---------- City generation per district ---------- */
const ZB = {
  down: { step: 16, off: [21, 26], kinds: [['glass', .4], ['neon', .35], ['office', .25]], dep: [13, 15], wid: [13, 15], deco: 1 },
  market: { step: 12.5, off: [19.5, 21], kinds: [['brick', .65], ['neon', .2], ['office', .15]], dep: [12, 13], wid: [11.5, 12.5], deco: 1, awn: 1 },
  docks: { step: 30, off: [30, 38], kinds: [['ware', 1]], dep: [16, 20], wid: [24, 28] },
  hills: { step: 17, off: [19, 27], kinds: [['house', 1]], dep: [9, 11], wid: [9, 11], gap: .25 },
  highway: { step: 42, off: [38, 52], kinds: [['glass', .55], ['office', .45]], dep: [16, 20], wid: [16, 20], gap: .3 }
};
const pickW = a => { let r = Math.random(), t = 0; for (const k of a) { t += k[1]; if (r <= t) return k[0]; } return a[0][0]; };
const farFromRoad = (x, z, s, rad) => {
  const i0 = Math.floor(mod(s) / STEP);
  for (let j = 0; j < N; j += 2) { const ci = Math.abs(i0 - j); if (Math.min(ci, N - ci) > 12 && Math.hypot(pts[j].x - x, pts[j].z - z) < rad) return false; }
  return true;
};
const NEONC = ['#ff2bd6', '#00e5ff', '#ffd400', '#8a6bff', '#ff5a3c'];
const WORDS = ['RAMEN', 'ARCADE', 'NEON BAR', 'TECH', 'PIZZA', 'MOTO', 'SUSHI', 'BOOKS', 'HOTEL', 'CAFE', 'GYM', 'CHAI'];
const VWORDS = ['HOTEL', 'CLUB', 'BAR', 'TECH', 'CAFE'];
const awnG = new THREE.BoxGeometry(1, .22, 1), awnM = std({ color: 0xffffff, roughness: .7 });
const roofPrism = new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2).translate(0, .5, 0);
const roofTileM = std({ color: 0xffffff, roughness: .8, envMapIntensity: .2 });
const glowPlaneM = {};
const REDL = { p: [], c: [] }, BULB = { p: [], c: [] };
/* shipping containers: corrugated steel, tinted per instance */
const contM = std({ map: canvasTex(pix(64, 64, (x, y) => { const v = 170 + Math.sin(x / 64 * Math.PI * 16) * 40 + (y < 3 || y > 60 ? -60 : 0); return [v, v, v]; })), roughness: .7, metalness: .3 });
const CONTC = [0xb8322c, 0x2c5bb8, 0x2c8a4a, 0xd0781c, 0x8a8f96, 0x6a2c8a, 0xc0a020];
const LEDS = [];

for (const z of ZONES) {
  const cfg = ZB[z.id];
  if (!cfg) continue;
  for (let s = z.s0 + cfg.step / 2; s < z.s1; s += cfg.step) for (const sd of [-1, 1]) {
    if (cd(s, 0) < 20 || (sd === 1 && cd(s, 78) < 26) || STOPS.some(t => t.side === sd && cd(t.s, s) < 21)) continue;
    if (inR(s, BR, 26) || inR(s, TUN, 12)) continue;
    if (Math.random() < (cfg.gap || 0)) continue;
    const kind = pickW(cfg.kinds), v = Math.random() < .5 ? 0 : 1, fl = rnd(FLOORS[kind]), h = fl * 3.5;
    const wd = rr(cfg.wid[0], cfg.wid[1]), dep = rr(cfg.dep[0], cfg.dep[1]), o = rr(cfg.off[0], cfg.off[1]) * sd;
    const p = P(s), bx = p.x + p.nx * o, bz = p.z + p.nz * o;
    if (!farFromRoad(bx, bz, s, 14 + Math.max(wd, dep) * .62)) continue;
    batch(boxG, bmat(kind, v, fl), M4(bx, p.y - .2, bz, -p.th, dep, h + .2, wd), null, { cs: 1 });
    BL.push({ s, sd, e: Math.abs(o) - dep / 2 - .5, hw: wd / 2 + .6 });
    const fx = o - sd * (dep / 2 + .06), front = (q, y, along) => [p.x + p.nx * (o - sd * (dep / 2 + q)), p.y + y, p.z + p.nz * (o - sd * (dep / 2 + q))];
    const faceRot = -p.th - sd * Math.PI / 2;
    if (kind === 'house') {
      batch(roofPrism, roofTileM, M4(bx, p.y + h, bz, -p.th, dep / 2 / .866 * 1.08, 2, wd * 1.04), new THREE.Color().setHSL(rr(0, .06), .5, rr(.2, .3)), { cs: 1 });
      if (Math.random() < .8) { const q = front(3, 0); tree(q[0] + p.nz * 4, p.y, q[2] - p.nx * 4); }
      continue;
    }
    /* rooftop: AC units, antennas with red aviation lights */
    if (h > 12 && Math.random() < .7) {
      batch(boxG, roofMat, M4(bx + rr(-2, 2), p.y + h, bz + rr(-2, 2), -p.th, 3, 2, 3), null, { cs: 1 });
      if (h > 30 && Math.random() < .6) { batch(LAMP.pole, pm, M4(bx, p.y + h, bz, 0, .6, 1, .6)); REDL.p.push(bx, p.y + h + 9.2, bz); REDL.c.push(1, .1, .08); }
    }
    if (kind === 'ware') {
      if (Math.random() < .7) for (let k = 0; k < 6; k++) {
        const q = s + rr(-8, 8), pp = P(q), oo = (Math.abs(o) + dep / 2 + rr(4, 12)) * sd, lv = (Math.random() * 3) | 0;
        for (let l = 0; l <= lv; l++) batch(boxG, contM, M4(pp.x + pp.nx * oo, pp.y + l * 2.6, pp.z + pp.nz * oo, -pp.th + rr(-.05, .05), 2.5, 2.6, 6.1), rnd(CONTC), { cs: 1 });
      }
      continue;
    }
    if (!cfg.deco) continue;
    /* ground-floor shop glow + neon word sign */
    const gc = rnd(NEONC);
    const gpm = glowPlaneM[gc] || (glowPlaneM[gc] = new THREE.MeshBasicMaterial({ color: new THREE.Color(gc).multiplyScalar(.9), transparent: true, opacity: .55, side: THREE.DoubleSide }));
    const gp = front(.05, 2);
    batch(planeG, gpm, M4(gp[0], gp[1], gp[2], faceRot, wd * .8, 3, 1));
    if (cfg.awn) { const ap = front(1.2, 3.3); batch(awnG, awnM, M4(ap[0], ap[1], ap[2], -p.th, 2.4, 1, wd * .78), new THREE.Color(rnd(['#b8322c', '#2c6bb8', '#2c9a5a', '#c08a20', '#7a2cb8'])), { cs: 1 }); }
    if (Math.random() < .55) { const sp = front(.1, rr(5.4, 8.5)); batch(planeG, label(rnd(WORDS), gc, 8, 2.5), M4(sp[0], sp[1], sp[2], faceRot, 8, 2.5, 1)); }
    if (z.id === 'down' && h > 26 && Math.random() < .45) {
      const sp = P(s + sd * wd * .35), oo = o - sd * (dep / 2 + 1.1), vw = rnd(VWORDS);
      batch(planeG, label(vw, rnd(NEONC), 2, 1.6 * vw.length + 1, true), M4(sp.x + sp.nx * oo, p.y + 12 + vw.length * .8, sp.z + sp.nz * oo, -p.th, 2, 1.6 * vw.length + 1, 1));
    }
    if (h > 24 && Math.random() < .3) { const lp = front(.08, Math.min(h - 6, 22)); const m = new THREE.Mesh(planeG, LEDM); m.position.set(lp[0], lp[1], lp[2]); m.rotation.y = faceRot; m.scale.set(Math.min(wd * .8, 11), 6.2, 1); S.add(m); LEDS.push(m); }
    else if (h > 18 && Math.random() < .6) { const bq = front(.1, Math.min(h - 7, 17 + Math.random() * 4)); batch(planeG, BN[(bi++) % BN.length].mat, M4(bq[0], bq[1], bq[2], faceRot, 6, 12, 1)); }
  }
}

/* ---------- Lamps along the whole loop ---------- */
for (let s = 0; s < LEN; s += 32) for (const sd of [-1, 1]) {
  const ss = s + (sd > 0 ? 16 : 0);
  if (inR(ss, TUN, 4) || STOPS.some(t => t.side === sd && cd(t.s, ss) < 12)) continue;
  lamp(ss, sd, inR(ss, WATER) ? 9.3 : 12);
  if (!inR(ss, WATER) && ((ss / 32) | 0) % 3 === 0 && zoneAt(ss).id !== 'docks') {
    const p = P(ss), o = 12 * sd;
    batch(planeG, BN[(bi++) % BN.length].mat, M4(p.x + p.nx * (o - sd * 1.4), p.y + 5.2, p.z + p.nz * (o - sd * 1.4), -p.th, 2.4, 4.8, 1));
  }
}
/* Trees / palms */
for (let s = 15; s < LEN; s += 22) for (const sd of [-1, 1]) {
  const z = zoneAt(s).id;
  if (z === 'bridge' || z === 'tunnel' || z === 'docks' || inR(s, TUN, 20)) continue;
  if (z === 'down' && (s / 22 | 0) % 2) continue;
  if (STOPS.some(t => t.side === sd && cd(t.s, s) < 15) || cd(s, 0) < 12) continue;
  const p = P(s), o = (z === 'highway' ? 14.5 : 11) * sd;
  tree(p.x + p.nx * o, p.y + .15, p.z + p.nz * o, z === 'highway' ? 'palm' : 'round');
  if (z === 'hills' || z === 'highway') for (let k = 0; k < 2; k++) {
    const oo = sd * rr(30, z === 'hills' ? 44 : 60), q = P(s + rr(-8, 8));
    if (farFromRoad(q.x + q.nx * oo, q.z + q.nz * oo, s, 18)) tree(q.x + q.nx * oo, z === 'hills' ? q.y : 0, q.z + q.nz * oo, z === 'highway' ? 'palm' : 'round');
  }
}

/* ---------- Market: string lights over the street ---------- */
for (let s = ZONES[1].s0 + 10; s < ZONES[1].s1 - 10; s += 18) {
  if (STOPS.some(t => cd(t.s, s) < 16)) continue;
  const p = P(s), pal = [[1, .6, .25], [1, .35, .25], [1, .85, .4], [.5, .9, 1], [1, .4, .8]];
  for (let i = 0; i <= 16; i++) {
    const f = i / 16, o = lerp(-11.5, 11.5, f), y = p.y + 6.6 - Math.sin(f * Math.PI) * 1.6;
    BULB.p.push(p.x + p.nx * o, y, p.z + p.nz * o); BULB.c.push(...pal[i % pal.length]);
  }
}

/* ---------- Docks: containers and gantry cranes ---------- */
for (let s = ZONES[3].s0 + 40; s < ZONES[3].s1 - 30; s += 26) for (const sd of [-1, 1]) {
  if (STOPS.some(t => t.side === sd && cd(t.s, s) < 24) || Math.random() < .35) continue;
  const p = P(s), oo = sd * rr(14.6, 16), lv = (Math.random() * 3) | 0;
  if (!farFromRoad(p.x + p.nx * oo, p.z + p.nz * oo, s, 16)) continue;
  BL.push({ s, sd, e: Math.abs(oo) - 1.8, hw: 6.7 });
  for (let l = 0; l <= lv; l++) batch(boxG, contM, M4(p.x + p.nx * oo, p.y + l * 2.6, p.z + p.nz * oo, -p.th, 2.5, 2.6, 12.2), rnd(CONTC), { cs: 1 });
}
{
  const yel = std({ color: 0xe0a800, roughness: .6, metalness: .4 });
  [F(.405), F(.43)].forEach((s, i) => {
    const p = P(s), sd = i ? -1 : 1, g = new THREE.Group(), o = sd * 46;
    g.position.set(p.x + p.nx * o, 0, p.z + p.nz * o); g.rotation.y = -p.th; S.add(g);
    const B = (w, h, d, x, y, z) => { const m = new THREE.Mesh(boxG, yel); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
    [[-6, -6], [-6, 6], [6, -6], [6, 6]].forEach(([x, z]) => B(1.2, 34, 1.2, x, 0, z));
    B(14, 1.6, 1.6, 0, 30, -6); B(14, 1.6, 1.6, 0, 30, 6); B(56, 2, 3, -sd * 14, 33, 0); B(6, 4, 5, -sd * 6, 35, 0);
    [-sd * 40, sd * 12].forEach(x => { REDL.p.push(g.position.x + p.nx * x, 36, g.position.z + p.nz * x); REDL.c.push(1, .1, .08); });
  });
}

/* ---------- Harbour bridge: towers, main cables with bulbs, suspenders ---------- */
{
  const towerM = std({ color: 0x9aa3b0, roughness: .6, metalness: .3, envMapIntensity: .8 });
  const T1 = F(.322), T2 = F(.36), top = 38;
  [T1, T2].forEach(s => {
    const p = P(s);
    [-10.6, 10.6].forEach(o => batch(boxG, towerM, M4(p.x + p.nx * o, 0, p.z + p.nz * o, -p.th, 1.8, p.y + top, 2.6), null, { cs: 1 }));
    [p.y + 28, p.y + top - 2].forEach(y => batch(boxG, towerM, M4(p.x, y, p.z, -p.th, 22.8, 1.6, 2), null, { cs: 1 }));
    [-10.6, 10.6].forEach(o => { REDL.p.push(p.x + p.nx * o, p.y + top + .8, p.z + p.nz * o); REDL.c.push(1, .1, .08); });
  });
  const cableY = s => {
    const yT = H(T1) + top - .5;
    if (s < T1) return lerp(H(WATER.a) + 1.4, yT, Math.pow((s - WATER.a) / (T1 - WATER.a), 1.4));
    if (s > T2) return lerp(yT, H(WATER.b) + 1.4, Math.pow((s - T2) / (WATER.b - T2), 1 / 1.4));
    const f = (s - T1) / (T2 - T1); return lerp(yT, H(s) + 4, Math.sin(f * Math.PI));
  };
  const cabM = std({ color: 0xd0d6e0, roughness: .4, metalness: .7 });
  const susp = [];
  [-10.2, 10.2].forEach(o => {
    const cps = [];
    for (let s = WATER.a + 2; s <= WATER.b - 2; s += 6) { const p = P(s); cps.push(V(p.x + p.nx * o, cableY(s), p.z + p.nz * o)); }
    S.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cps), 160, .22, 6), cabM));
    for (let s = WATER.a + 4; s <= WATER.b - 4; s += 4) {
      const p = P(s), x = p.x + p.nx * o, z = p.z + p.nz * o, y = cableY(s);
      BULB.p.push(x, y + .3, z); BULB.c.push(.75, .9, 1);
      if (y - p.y > 2.5 && ((s / 4) | 0) % 2 === 0) susp.push(x, y, z, x, p.y + 1.1, z);
    }
  });
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(susp, 3));
  S.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0x8a93a8 })));
}

/* ---------- Highway billboards ---------- */
{
  const frameM = std({ color: 0x22242c, metalness: .7, roughness: .4 });
  let k = 0;
  for (let s = ZONES[6].s0 + 60; s < ZONES[6].s1 - 40; s += 120) {
    const sd = k % 2 ? -1 : 1, p = P(s), o = sd * 24, x = p.x + p.nx * o, z = p.z + p.nz * o, ry = -p.th - sd * Math.PI / 2 - sd * .5;
    batch(LAMP.pole, frameM, M4(x, 0, z, 0, 3.2, 1.3, 3.2), null, { cs: 1 });
    const g = new THREE.Group(); g.position.set(x, 11.6 + 5, z); g.rotation.y = ry; S.add(g);
    const fr = new THREE.Mesh(boxG, frameM); fr.scale.set(17, 9, .6); fr.position.set(0, -4.5, -.35); fr.castShadow = true; g.add(fr);
    const ad = new THREE.Mesh(planeG, AD[k % AD.length].mat); ad.scale.set(16, 8, 1); ad.position.z = .01; g.add(ad);
    for (let i = -2; i <= 2; i++) { BULB.p.push(...new THREE.Vector3(i * 3.6, 4.6, .9).applyMatrix4(new THREE.Matrix4().compose(g.position, g.quaternion, g.scale)).toArray()); BULB.c.push(1, .95, .8); }
    k++;
  }
}

/* ---------- Shops (the five portfolio stops) ---------- */
const beamT = tex((g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, 8, 128);
beamT.wrapS = beamT.wrapT = THREE.ClampToEdgeWrapping;
function numSprite(n, col) {
  const t = tex((g, w, h) => { g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, 7); g.fillStyle = '#050816'; g.fill(); g.lineWidth = 10; g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 20; g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 120px Impact,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, w / 2, h / 2 + 6); }, 256, 256);
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: new THREE.Color(1.4, 1.4, 1.4) }));
}
STOPS.forEach((st, i) => {
  const p = P(st.s), sd = st.side, c = hex(st.col), g = new THREE.Group();
  const em = new THREE.Color(st.col).multiplyScalar(2);
  g.position.set(p.x + p.nx * sd * 22, p.y, p.z + p.nz * sd * 22);
  g.rotation.y = -p.th; S.add(g);
  BL.push({ s: st.s, sd, e: 13.7, hw: 9.5 });
  const body = new THREE.Mesh(boxG, std({ color: 0x1b1b44, roughness: .5, metalness: .3, envMapIntensity: .8 }));
  body.scale.set(14, 10, 18); body.castShadow = body.receiveShadow = true; g.add(body);
  const tw = new THREE.Mesh(boxG, bmat('glass', i % 2, 8)); tw.scale.set(12, 28, 15); tw.position.y = 10; tw.castShadow = true; g.add(tw);
  const fx = -sd * 7.06, rot = -sd * Math.PI / 2;
  const inner = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: radial('rgba(255,255,255,1)', true), color: new THREE.Color(st.col).multiplyScalar(1.3) }));
  inner.scale.set(15, 4.6, 1); inner.position.set(fx + sd * .02, 2.7, 0); inner.rotation.y = rot; g.add(inner);
  const glassF = new THREE.Mesh(planeG, std({ color: 0x0a0f20, transparent: true, opacity: .45, roughness: .05, metalness: .9, envMapIntensity: 1.6 }));
  glassF.scale.set(16, 5, 1); glassF.position.set(fx - sd * .02, 2.6, 0); glassF.rotation.y = rot; g.add(glassF);
  const sn = new THREE.Mesh(planeG, label(st.shop, c, 13, 3.2)); sn.scale.set(13, 3.2, 1); sn.position.set(fx - sd * .06, 7.5, 0); sn.rotation.y = rot; g.add(sn);
  const neonM = new THREE.MeshBasicMaterial({ color: em });
  [9.3, 5.6].forEach(y => { const nm = new THREE.Mesh(boxG, neonM); nm.scale.set(.18, .18, 16.5); nm.position.set(fx - sd * .12, y, 0); g.add(nm); });
  const aw = new THREE.Mesh(boxG, std({ color: st.col, emissive: st.col, emissiveIntensity: .35, roughness: .6 }));
  aw.scale.set(2.6, .28, 16.4); aw.position.set(fx - sd * 1.3, 4.8, 0); aw.castShadow = true; g.add(aw);
  const bc = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 120, 20, 1, true), new THREE.MeshBasicMaterial({ map: beamT, color: st.col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  bc.position.y = 60; g.add(bc); st.bc = bc;
  const holo = new THREE.Group(); holo.position.set(fx - sd * 4, 12.5, 0); g.add(holo);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, .12, 8, 48), new THREE.MeshBasicMaterial({ color: em }));
  ring.rotation.x = Math.PI / 2; holo.add(ring);
  const ring2 = ring.clone(); ring2.scale.setScalar(.7); ring2.rotation.x = 0; holo.add(ring2);
  const ns = numSprite(i + 1, c); ns.scale.set(2.6, 2.6, 1); holo.add(ns);
  st.holo = holo; st.ring2 = ring2;
  const spot = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.8, 48), new THREE.MeshBasicMaterial({ color: em, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }));
  spot.rotation.x = -Math.PI / 2; spot.position.set(-sd * (22 - 10.6), .2, 0); g.add(spot); st.spot = spot;
  const pl = new THREE.PointLight(st.col, 2.4, 38); pl.position.set(fx - sd * 5, 4, 0); g.add(pl); st.pl = pl;
  const li = document.createElement('button');
  li.className = 'si'; li.style.setProperty('--sc', c);
  li.innerHTML = '<b class="n">' + (i + 1) + '</b><span class="t">' + st.hd + '<small>' + st.shop + '</small></span><em class="ds">–</em><i class="ck">✓</i><span class="go" role="button" title="Fast travel">⤳ GO</span>';
  st.li = li;
  li.onclick = e => { if (e.target.closest('.go')) travelTo(i); else setTarget(i); };
  $('slist').appendChild(li);
});

/* ---------- Start / finish gantry ---------- */
{
  const p = P(0), g = new THREE.Group();
  g.position.set(p.x, 0, p.z); g.rotation.y = -p.th; S.add(g);
  const ck = tex((a, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { a.fillStyle = (x + y) % 2 ? '#eee' : '#111'; a.fillRect(x * w / 16, y * h / 4, w / 16, h / 4); } }, 128, 32);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.5), std({ map: ck, roughness: .6 }));
  f.rotation.x = -Math.PI / 2; f.position.y = .02; f.receiveShadow = true; g.add(f);
  [-8.8, 8.8].forEach(x => { const b = new THREE.Mesh(boxG, pm); b.scale.set(.8, 12, .8); b.position.set(x, 0, 0); b.castShadow = true; g.add(b); const ls = new THREE.Mesh(boxG, ledM); ls.scale.set(.1, 11, .1); ls.position.set(x + (x < 0 ? .42 : -.42), .5, 0); g.add(ls); });
  const bm = new THREE.Mesh(boxG, std({ color: 0x111111 })); bm.scale.set(18.4, 3.4, .7); bm.position.y = 9.4; g.add(bm);
  const sn = new THREE.Mesh(planeG, label('START / FINISH', '#ffffff', 15, 3)); sn.scale.set(15, 3, 1); sn.position.set(0, 11.1, .37); g.add(sn);
  const sn2 = sn.clone(); sn2.position.z = -.37; sn2.rotation.y = Math.PI; g.add(sn2);
}

/* ---------- Orbs (XP pickups) ---------- */
const ORB = [];
for (let s = 60; s < LEN - 30; s += 30) {
  if (STOPS.some(t => cd(t.s, s) < 22)) continue;
  ORB.push({ s, d: (Math.random() * 2 - 1) * 5.5, on: true });
}
const orbMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x00ffd0).multiplyScalar(2) }), ORB.length);
orbMesh.frustumCulled = false; S.add(orbMesh);
const orbGlow = glowPoints({ p: new Array(ORB.length * 3).fill(0), c: [].concat(...ORB.map(() => [0, .9, .7])) }, 3.2);

/* ---------- People, hosts, welcome board, section gantries ---------- */
const PG = { leg: new THREE.CylinderGeometry(.065, .055, .8, 6), torso: new THREE.CylinderGeometry(.16, .19, .6, 8), skirt: new THREE.CylinderGeometry(.17, .33, .5, 10), head: new THREE.SphereGeometry(.14, 10, 8), hair: new THREE.SphereGeometry(.16, 10, 8), arm: new THREE.CylinderGeometry(.045, .04, .6, 6), long: new THREE.BoxGeometry(.28, .5, .1) }, PMc = {};
const pmat = c => PMc[c] || (PMc[c] = std({ color: c, roughness: .75, emissive: c, emissiveIntensity: .12, envMapIntensity: .2 }));
function person(f, top, bot, hair, skin) {
  const g = new THREE.Group(), A = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); return q; }, l = [], a = [];
  [-1, 1].forEach(k => {
    const p = new THREE.Group(); p.position.set(k * .1, .85, 0); p.add(A(PG.leg, pmat(f ? skin : bot), 0, -.4, 0)); g.add(p); l.push(p);
    const q = new THREE.Group(); q.position.set(k * .22, 1.46, 0); q.add(A(PG.arm, pmat(f ? top : skin), 0, -.28, 0)); g.add(q); a.push(q);
  });
  g.add(A(PG.torso, pmat(top), 0, 1.18, 0));
  if (f) g.add(A(PG.skirt, pmat(bot), 0, .9, 0));
  g.add(A(PG.head, pmat(skin), 0, 1.7, 0));
  g.add(A(PG.hair, pmat(hair), 0, 1.74, .02));
  if (f) g.add(A(PG.long, pmat(hair), 0, 1.5, .1));
  g.userData = { l, a };
  return g;
}
const skins = [0xf1c9a5, 0xd9a47c, 0xb97c54, 0x8d5a3b], tops = [0xff2bd6, 0x00e5ff, 0xffd400, 0x7dff6b, 0xff7a00, 0x8a6bff, 0xffffff, 0x333a55], bots = [0x223355, 0x334466, 0x552244, 0x224455, 0x333333], hairs = [0x111111, 0x2b1a10, 0x5a3a1a, 0xb0702a];
const PD = [];
const walkable = s => !inR(s, WATER, 4) && !inR(s, TUN, 4);
for (let i = 0; i < Q.people; i++) {
  let s = Math.random() * LEN; while (!walkable(s)) s = Math.random() * LEN;
  const g = person(Math.random() < .5, rnd(tops), rnd(bots), rnd(hairs), rnd(skins));
  S.add(g);
  PD.push({ g, s, off: (i % 2 ? 1 : -1) * (9 + Math.random() * 1.4), dir: Math.random() < .5 ? 1 : -1, sp: 1.1 + Math.random() * 1.1, ph: Math.random() * 6 });
}
const HOST = [];
function host(x, y, z, A, sc, top) {
  const g = person(true, top, 0x222244, 0x111111, 0xf1c9a5);
  g.scale.setScalar(sc); g.position.set(x, y + .15, z); g.rotation.y = A; S.add(g); HOST.push(g);
}
function girlArt(g, x, y, s, dress, hair) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = hair; g.beginPath(); g.ellipse(0, -195, 34, 46, 0, 0, 6.3); g.fill(); g.fillRect(-32, -195, 64, 70);
  g.fillStyle = '#f1c9a5'; g.fillRect(-14, -80, 10, 80); g.fillRect(4, -80, 10, 80);
  g.fillStyle = '#222'; g.fillRect(-18, -8, 16, 8); g.fillRect(2, -8, 16, 8);
  g.fillStyle = dress; g.beginPath(); g.moveTo(-22, -172); g.lineTo(22, -172); g.lineTo(44, -72); g.lineTo(-44, -72); g.fill();
  g.strokeStyle = '#f1c9a5'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, -165); g.lineTo(-36, -112); g.moveTo(20, -165); g.lineTo(48, -205); g.lineTo(52, -245); g.stroke();
  g.fillStyle = '#f1c9a5'; g.fillRect(-6, -186, 12, 16); g.beginPath(); g.arc(0, -205, 26, 0, 6.3); g.fill();
  g.fillStyle = hair; g.beginPath(); g.arc(0, -208, 28, Math.PI, 2 * Math.PI); g.fill(); g.fillRect(-29, -208, 9, 45); g.fillRect(20, -208, 9, 45);
  g.fillStyle = '#222'; g.beginPath(); g.ellipse(-9, -203, 3, 4.5, 0, 0, 6.3); g.ellipse(9, -203, 3, 4.5, 0, 0, 6.3); g.fill();
  g.fillStyle = 'rgba(255,100,140,.5)'; g.beginPath(); g.arc(-15, -193, 5, 0, 6.3); g.arc(15, -193, 5, 0, 6.3); g.fill();
  g.strokeStyle = '#c03060'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, -194, 8, .2, Math.PI - .2); g.stroke();
  g.restore();
}
{
  const bt = tex((g, w, h) => {
    const r = g.createLinearGradient(0, 0, w, h); r.addColorStop(0, '#1a0b3a'); r.addColorStop(1, '#4a0f5c'); g.fillStyle = r; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,' + Math.random() * .6 + ')'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.strokeStyle = '#ff2bd6'; g.lineWidth = 12; g.strokeRect(10, 10, w - 20, h - 20);
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = 'bold 104px Impact,Arial'; g.fillText('WELCOME', w / 2, 115);
    g.font = 'bold 42px Impact,Arial'; g.fillStyle = '#00e5ff'; g.fillText("TO KARTHIK'S CITY", w / 2, 168);
    g.font = '22px Arial'; g.fillStyle = '#ffd9f7'; g.fillText('5.7 km street circuit · 7 districts · stop at the glowing shops', w / 2, 206);
    girlArt(g, 250, 500, 1.2, '#ff2bd6', '#2b1a10'); girlArt(g, 512, 505, 1.35, '#00e5ff', '#111111'); girlArt(g, 774, 500, 1.2, '#ffd400', '#b0702a');
  }, 1024, 512);
  bt.wrapS = bt.wrapT = THREE.ClampToEdgeWrapping;
  const p = P(78), g = new THREE.Group();
  g.position.set(p.x + p.nx * 21, 0, p.z + p.nz * 21); g.rotation.y = -p.th; S.add(g);
  const bd = new THREE.Group(); bd.rotation.y = -Math.PI / 2 + .7; g.add(bd);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ map: bt, color: new THREE.Color(1.25, 1.25, 1.25), side: THREE.DoubleSide }));
  pl.position.y = 11.5; bd.add(pl);
  [-11, 11].forEach(x => { const b = new THREE.Mesh(boxG, pm); b.scale.set(.7, 12, .7); b.position.set(x, -1, -.4); b.castShadow = true; bd.add(b); });
  const lt = new THREE.PointLight(0xff2bd6, 2.5, 40); lt.position.set(0, 8, 4); bd.add(lt);
  [70, 87].forEach((s, i) => { const q = P(s); host(q.x + q.nx * 10.4, q.y, q.z + q.nz * 10.4, -q.th + Math.PI / 2 - .3, 1.25, i ? 0x00e5ff : 0xff2bd6); });
}
STOPS.forEach(s => {
  const p = P(s.s - 85), g = new THREE.Group(), c = hex(s.col), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(s.col).multiplyScalar(2) });
  g.position.set(p.x, p.y, p.z); g.rotation.y = -p.th; S.add(g);
  [-9.6, 9.6].forEach(x => { const b = new THREE.Mesh(boxG, pm); b.scale.set(.6, 10.5, .6); b.position.set(x, 0, 0); b.castShadow = true; g.add(b); });
  const bm = new THREE.Mesh(boxG, m); bm.scale.set(19.8, .5, .5); bm.position.y = 10.3; g.add(bm);
  const sn = new THREE.Mesh(planeG, label(s.hd + ' »', c, 15, 3.6)); sn.scale.set(15, 3.6, 1); sn.position.set(0, 12.4, 0); g.add(sn);
  const q = P(s.s + 10);
  host(q.x + q.nx * s.side * 10.4, q.y, q.z + q.nz * s.side * 10.4, -q.th + s.side * Math.PI / 2, 1.2, s.col);
});

/* ---------- Speed traps (bridge, tunnel, highway) ---------- */
const TRAPS = [F(.345), F(.555), F(.85)].map((s, i) => ({ s, i, best: store.get('trap' + i, 0), n: ['BRIDGE', 'TUNNEL', 'HIGHWAY'][i] }));
{
  const camM = std({ color: 0x222428, metalness: .6, roughness: .4 });
  TRAPS.forEach(t => {
    const p = P(t.s), g = new THREE.Group(), inT = inR(t.s, TUN);
    g.position.set(p.x, p.y, p.z); g.rotation.y = -p.th; S.add(g);
    const W = inT ? 6 : 9.6, Y = inT ? 6.4 : 7.4;
    if (!inT) [-W, W].forEach(x => { const b = new THREE.Mesh(boxG, pm); b.scale.set(.45, Y, .45); b.position.x = x; g.add(b); });
    const bm = new THREE.Mesh(boxG, pm); bm.scale.set(W * 2, .45, .45); bm.position.y = Y; g.add(bm);
    const sg = new THREE.Mesh(planeG, label('SPEED TRAP', '#ffd400', 7, 1.4)); sg.scale.set(7, 1.4, 1); sg.position.set(0, Y + 1.1, .25); g.add(sg);
    [-3.5, 3.5].forEach(x => { const c = new THREE.Mesh(boxG, camM); c.scale.set(.7, .5, 1); c.position.set(x, Y - .7, 0); g.add(c); });
    const led = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, .2, .2) }));
    led.position.set(0, Y - .35, .3); g.add(led); t.led = led;
  });
}

/* ---------- Finalise instanced batches & glow point clouds ---------- */
flushBatches();
const lampGlow = glowPoints(GLOW, 6.5);
const redGlow = glowPoints(REDL, 4);
const bulbGlow = glowPoints(BULB, 1.6);

/* ---------- Environment map (reflections on wet road, glass, paint, water) ---------- */
const pmrem = new THREE.PMREMGenerator(R);
let envRT = null;
function buildEnv(neon) {
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat));
  const pal = [0xff2bd6, 0x00e5ff, 0xffd400, 0xff7a00, 0x8a6bff, 0xffffff, 0xffb35c];
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * 6.28, y = rr(-6, 14), r = 30;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rr(1, 5), rr(.4, 3)), new THREE.MeshBasicMaterial({ color: new THREE.Color(rnd(pal)).multiplyScalar(neon * rr(.6, 2)), side: THREE.DoubleSide }));
    m.position.set(Math.cos(a) * r, y, Math.sin(a) * r); m.lookAt(0, y, 0); es.add(m);
  }
  const fl = new THREE.Mesh(new THREE.CircleGeometry(60, 16), new THREE.MeshBasicMaterial({ color: 0x0a0a12 }));
  fl.rotation.x = -Math.PI / 2; fl.position.y = -8; es.add(fl);
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(es, .02);
  S.environment = envRT.texture;
}
