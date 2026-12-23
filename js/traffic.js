/* Traffic: rounded vehicle models, two-way lanes, brake lights, traffic signals */
const PAINT = {};
const paint = c => PAINT[c] || (PAINT[c] = new THREE.MeshPhysicalMaterial({ color: c, metalness: .55, roughness: .35, clearcoat: 1, clearcoatRoughness: .08, envMapIntensity: 1.2 }));
const glassM = std({ color: 0x0b1220, metalness: .9, roughness: .06, envMapIntensity: 1.7 });
const tyreM = std({ color: 0x0c0c0e, roughness: .9 }), rimM = std({ color: 0xc7ccd4, metalness: .95, roughness: .25, envMapIntensity: 1.2 });
const trimM = std({ color: 0x111216, roughness: .6, metalness: .3 });
const hlM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.5, 2.2) });
const tlM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .08, .06) });
const beamPoolT = canvasTex(pix(64, 128, (x, y) => { const u = (x / 63 - .5) * 2, v = y / 127, a = Math.pow(Math.max(0, 1 - u * u), 1.6) * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.15)), 1.2) * (.25 + .75 * v); return [255, 240, 214, a * 255]; }));
beamPoolT.wrapS = beamPoolT.wrapT = THREE.ClampToEdgeWrapping;
const beamPoolM = new THREE.MeshBasicMaterial({ map: beamPoolT, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .45, polygonOffset: true, polygonOffsetFactor: -3 });

/* Side profile -> extruded body. pts run front-bottom, over the roof, to rear-bottom (front is -z).
   wheels = [[z, archRadius]] ; the bottom edge gets proper wheel arches */
function profileShape(ptsA, wheels, yb) {
  const s = new THREE.Shape();
  s.moveTo(ptsA[0][0], ptsA[0][1]);
  for (let i = 1; i < ptsA.length; i++) s.lineTo(ptsA[i][0], ptsA[i][1]);
  if (wheels) wheels.slice().sort((a, b) => b[0] - a[0]).forEach(([z, r]) => { s.lineTo(z + r, yb); s.absarc(z, yb, r, 0, Math.PI, false); });
  s.lineTo(ptsA[0][0], yb);
  return s;
}
function extrude(shape, width, bev) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(width - 2 * bev) / 2);
  g.rotateY(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
const WHEEL = {};
function wheelGeo(r, w) {
  const k = r + '_' + w;
  if (!WHEEL[k]) WHEEL[k] = { t: new THREE.CylinderGeometry(r, r, w, 20).rotateZ(Math.PI / 2), m: mergeGeos([new THREE.CylinderGeometry(r * .62, r * .62, w + .03, 14).rotateZ(Math.PI / 2), new THREE.BoxGeometry(w + .05, r * 1.1, r * .16), new THREE.BoxGeometry(w + .05, r * .16, r * 1.1)]) };
  return WHEEL[k];
}

/* Geometry per vehicle type, built once */
const VG = (() => {
  const G = {};
  G.car = {
    body: extrude(profileShape([[-2.25, .45], [-2.3, .62], [-2.24, .8], [-1.5, .98], [-.8, 1.04], [1.5, 1.06], [2.15, 1.02], [2.3, .8], [2.27, .45]], [[-1.42, .43], [1.42, .43]], .42), 1.84, .07),
    glass: extrude(new THREE.Shape([[-.86, 1.0], [1.58, 1.0], [.82, 1.48], [-.22, 1.46]].map(a => new THREE.Vector2(a[0], a[1]))), 1.6, .04),
    roof: [.3, 1.49, 1.05, 1.5], wz: [-1.42, 1.42], wr: .36, ww: .24, wx: .82, hl: 2.3, hw: .95, lf: [-2.27, .78, .62], lb: [2.29, .86, .62]
  };
  G.jeep = {
    body: extrude(profileShape([[-2.05, .55], [-2.1, .8], [-2.0, 1.12], [-1.25, 1.22], [-.9, 1.26], [1.85, 1.28], [2.05, 1.2], [2.08, .55]], [[-1.3, .5], [1.3, .5]], .5), 1.95, .08),
    glass: extrude(new THREE.Shape([[-.98, 1.2], [1.88, 1.2], [1.84, 1.88], [-.55, 1.86]].map(a => new THREE.Vector2(a[0], a[1]))), 1.72, .05),
    roof: [.65, 1.9, 2.4, 1.74], wz: [-1.3, 1.3], wr: .42, ww: .3, wx: .86, hl: 2.1, hw: 1, lf: [-2.06, 1.0, .66], lb: [2.08, 1.0, .7], rack: 1
  };
  G.van = {
    body: extrude(profileShape([[-2.35, .45], [-2.4, .9], [-2.15, 1.2], [-1.5, 1.95], [2.25, 2.02], [2.38, 1.9], [2.38, .45]], [[-1.5, .43], [1.55, .43]], .42), 2.0, .08),
    glass: extrude(new THREE.Shape([[-2.088, 1.318], [1.9, 1.32], [1.9, 1.86], [-1.616, 1.863]].map(a => new THREE.Vector2(a[0], a[1]))), 2.02, 0),
    wz: [-1.5, 1.55], wr: .36, ww: .25, wx: .9, hl: 2.4, hw: 1.02, lf: [-2.38, .9, .68], lb: [2.39, 1.0, .74]
  };
  G.bus = {
    body: extrude(profileShape([[-4.6, .5], [-4.66, 2.9], [-4.4, 3.15], [4.5, 3.15], [4.62, 2.9], [4.62, .5]], [[-3, .58], [2.8, .58]], .55), 2.5, .12),
    glass: extrude(new THREE.Shape([[-4.7, 1.35], [4.66, 1.7], [4.66, 2.75], [-4.7, 2.78]].map(a => new THREE.Vector2(a[0], a[1]))), 2.52, 0),
    wz: [-3, 2.8], wr: .5, ww: .3, wx: 1.08, hl: 4.65, hw: 1.27, lf: [-4.68, .9, .85], lb: [4.64, 1.0, .9], stripe: 1
  };
  G.truck = {
    body: extrude(profileShape([[-4.2, .6], [-4.25, 1.6], [-4.0, 2.85], [-2.3, 2.9], [-2.25, .6]], [[-3.1, .58]], .6), 2.3, .1),
    glass: extrude(new THREE.Shape([[-4.25, 1.756], [-2.6, 1.75], [-2.6, 2.73], [-4.054, 2.731]].map(a => new THREE.Vector2(a[0], a[1]))), 2.32, 0),
    wz: [-3.1, .6, 2.3], wr: .5, ww: .34, wx: 1.02, hl: 4.25, hw: 1.22, lf: [-4.24, 1.0, .8], lb: [4.12, .9, .9], cargo: 1
  };
  G.auto = {
    body: extrude(profileShape([[-1.25, .35], [-1.3, 1.0], [-1.0, 1.15], [1.2, 1.15], [1.25, .35]], [[-.95, .32], [.75, .32]], .32), 1.3, .06),
    glass: extrude(new THREE.Shape([[-1.05, 1.12], [1.22, 1.12], [1.2, 1.95], [-.75, 1.95]].map(a => new THREE.Vector2(a[0], a[1]))), 1.32, .03),
    wz: [-.95, .75], wr: .28, ww: .16, wx: .58, hl: 1.3, hw: .8, lf: [-1.3, .9, 0], lb: [1.26, .7, .45], auto: 1
  };
  return G;
})();
const busStripeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(.1, 1.4, 1.6) });
const canvasM = std({ color: 0x14151a, roughness: .9 });
const cargoT = tex((g, w, h) => { for (let x = 0; x < w; x++) { const k = .8 + .2 * Math.sin(x / w * Math.PI * 40); g.fillStyle = 'rgb(' + (215 * k | 0) + ',' + (218 * k | 0) + ',' + (222 * k | 0) + ')'; g.fillRect(x, 0, 1, h); } }, 256, 64);

function buildVehicle(type, c) {
  const d = VG[type], g = new THREE.Group(), add = (geo, m, x, y, z, sx, sy, sz) => { const q = new THREE.Mesh(geo, m); q.position.set(x || 0, y || 0, z || 0); if (sx) q.scale.set(sx, sy, sz); g.add(q); return q; };
  g.rotation.order = 'YXZ';
  const body = add(d.body, d.auto ? paint(0xffc400) : paint(c)); body.castShadow = true;
  add(d.glass, d.auto ? canvasM : glassM);
  if (d.roof) add(boxG, paint(c), 0, d.roof[1], d.roof[0], d.roof[3], .05, d.roof[2]);
  if (d.rack) [-.6, .6].forEach(x => add(boxG, trimM, x, 1.9, .6, .06, .1, 2.2));
  if (d.stripe) [-1.26, 1.26].forEach(x => add(boxG, busStripeM, x, 1.2, 0, .02, .12, 9));
  if (d.cargo) {
    const cm = std({ map: cargoT, color: c, roughness: .6, metalness: .2 });
    add(boxG, cm, 0, .75, .95, 2.4, 2.55, 6.3).castShadow = true;
    add(boxG, trimM, 0, .55, .2, 2.1, .25, 8);
  }
  /* bumpers / grille */
  if (!d.auto) { if (!d.bump) d.bump = mergeGeos([new THREE.BoxGeometry(d.hw * 1.9, .14, .12).translate(0, d.lf[1] - .25, d.lf[0] - .02), new THREE.BoxGeometry(d.hw * 1.9, .14, .12).translate(0, d.lb[1] - .31, d.lb[0] + .02)]); add(d.bump, trimM); }
  const wg = wheelGeo(d.wr, d.ww), wheels = [];
  d.wz.forEach(z => {
    const xs = d.auto && z < 0 ? [0] : [-d.wx, d.wx];
    xs.forEach(x => {
      const w = new THREE.Group(); w.position.set(x, d.wr, z); g.add(w);
      const t = new THREE.Mesh(wg.t, tyreM); t.castShadow = true; w.add(t);
      w.add(new THREE.Mesh(wg.m, rimM));
      wheels.push(w);
    });
  });
  /* lights: emissive lenses + glow points + road light pool */
  const lx = d.lf[2], tx = d.lb[2], lp = [], lc = [];
  if (!d.lens) d.lens = [mergeGeos((lx ? [-lx, lx] : [0]).map(x => new THREE.BoxGeometry(.34, .16, .05).translate(x, d.lf[1], d.lf[0] - .01))), mergeGeos([-tx, tx].map(x => new THREE.BoxGeometry(.32, .14, .05).translate(x, d.lb[1], d.lb[0] + .01)))];
  add(d.lens[0], hlM); add(d.lens[1], tlM);
  (lx ? [-lx, lx] : [0]).forEach(x => { lp.push(x, d.lf[1], d.lf[0] - .15); lc.push(1, .95, .85); });
  const tailStart = lp.length / 3;
  [-tx, tx].forEach(x => { lp.push(x, d.lb[1], d.lb[0] + .15); lc.push(.5, .03, .02); });
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  pg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
  const lights = new THREE.Points(pg, new THREE.PointsMaterial({ size: type === 'bus' || type === 'truck' ? 2.6 : 2.1, map: glowT, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  lights.frustumCulled = false; g.add(lights);
  const pool = new THREE.Mesh(planeG, beamPoolM); pool.rotation.x = -Math.PI / 2; pool.scale.set(4.2, 12, 1); pool.position.set(0, .07, d.lf[0] - 6.2); g.add(pool);
  return { g, hl: d.hl, hw: d.hw, wheels, wr: d.wr, lights, tailStart };
}
/* small motorbike with rider (other traffic) */
const riderM = std({ color: 0x223355, roughness: .8 }), helmM = paint(0xcc3333);
function buildMoto(c) {
  const g = new THREE.Group(), add = (geo, m, x, y, z, sx, sy, sz) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.scale.set(sx, sy, sz); g.add(q); return q; };
  g.rotation.order = 'YXZ';
  const wg = wheelGeo(.32, .12), wheels = [];
  [-.68, .68].forEach(z => { const w = new THREE.Group(); w.position.set(0, .32, z); w.add(new THREE.Mesh(wg.t, tyreM)); w.add(new THREE.Mesh(wg.m, rimM)); g.add(w); wheels.push(w); });
  add(boxG, paint(c), 0, .55, -.05, .32, .42, 1.15).castShadow = true;
  add(boxG, riderM, 0, .95, .15, .42, .7, .32).rotation.x = -.35;
  add(new THREE.SphereGeometry(.17, 12, 10), helmM, 0, 1.78, 0, 1, 1, 1);
  add(boxG, hlM, 0, .85, -.66, .16, .12, .04); add(boxG, tlM, 0, .82, .64, .16, .1, .04);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute([0, .85, -.75, 0, .82, .72], 3));
  pg.setAttribute('color', new THREE.Float32BufferAttribute([1, .95, .85, .5, .03, .02], 3));
  const lights = new THREE.Points(pg, new THREE.PointsMaterial({ size: 1.5, map: glowT, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  lights.frustumCulled = false; g.add(lights);
  const pool = new THREE.Mesh(planeG, beamPoolM); pool.rotation.x = -Math.PI / 2; pool.scale.set(2.4, 8, 1); pool.position.set(0, .07, -4.6); g.add(pool);
  return { g, hl: .9, hw: .45, wheels, wr: .32, lights, tailStart: 1 };
}

const VC = [0xc62828, 0x1e63c8, 0xf2c200, 0x2e7d32, 0xf4f4f4, 0x18181c, 0x6a1b9a, 0xe65100, 0x8e9399, 0x0d47a1, 0x7b5e3a];
const TY = [['car', .36], ['jeep', .48], ['truck', .56], ['bus', .62], ['van', .71], ['auto', .84], ['bike', 1]];
const SP = { car: [14, 24], jeep: [14, 22], truck: [10, 14], bus: [11, 15], van: [13, 20], auto: [9, 13], bike: [14, 20] };
const TR = [];
function spawn(dir, n) {
  const arr = [];
  for (let i = 0; i < n; i++) {
    const r = Math.random(), type = TY.find(t => r <= t[1])[0];
    const o = type === 'bike' ? buildMoto(rnd(VC)) : buildVehicle(type, rnd(VC)), sp = SP[type];
    const base = (sp[0] + Math.random() * (sp[1] - sp[0])) * (dir > 0 ? 1 : 1.15);
    o.g.visible = false; S.add(o.g);
    arr.push(Object.assign(o, { type, dir, base, spd: base, s: (i + Math.random() * .5) / n * LEN, d: dir > 0 ? -3.5 + (Math.random() - .5) : 3.5 + (Math.random() - .5), brake: 0, rel: 0 }));
  }
  arr.sort((a, b) => a.s - b.s);
  arr.forEach((v, i) => { v.lead = arr[dir > 0 ? (i + 1) % n : (i - 1 + n) % n]; TR.push(v); });
}
spawn(1, 64);
spawn(-1, 72);
function clearStart(s0) {
  s0 = s0 === undefined ? 3 : s0;
  TR.forEach(v => { v.spd = 0; if (v.dir > 0 && (mod(v.s - s0) < 70 || mod(s0 - v.s) < 30)) v.s = mod(v.s + LEN * .37); });
}
clearStart();

/* ---------- Traffic signals ---------- */
const SIG = [.12, .24, .43, .62, .77, .95].map((f, i) => ({
  s: LEN * f, i, st: 'g',
  mr: new THREE.MeshBasicMaterial({ color: 0x2a0808 }), my: new THREE.MeshBasicMaterial({ color: 0x2a2208 }), mg: new THREE.MeshBasicMaterial({ color: 0x082a10 })
}));
const zt = tex((g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e8e8e8'; for (let x = 0; x < w; x += 32) g.fillRect(x + 4, 0, 16, h); }, 256, 32);
zt.wrapS = zt.wrapT = THREE.ClampToEdgeWrapping;
const zm = new THREE.MeshStandardMaterial({ map: zt, transparent: true, depthWrite: false, opacity: .85, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2 });
const lnM = new THREE.MeshBasicMaterial({ color: 0xdddddd }), hdM = std({ color: 0x111118, roughness: .6 }), cg = new THREE.CircleGeometry(.2, 16);
const visorG = new THREE.CylinderGeometry(.24, .24, .25, 12, 1, true, 0, Math.PI).rotateX(Math.PI / 2);
SIG.forEach(sg => {
  const p = P(sg.s), g = new THREE.Group();
  g.position.set(p.x, p.y, p.z); g.rotation.y = -p.th; S.add(g);
  const z = new THREE.Mesh(new THREE.PlaneGeometry(14, 3), zm); z.rotation.x = -Math.PI / 2; z.position.y = .04; g.add(z);
  [[-3.5, 5], [3.5, -5]].forEach(a => { const l = new THREE.Mesh(new THREE.PlaneGeometry(6.6, .35), lnM); l.rotation.x = -Math.PI / 2; l.position.set(a[0], .05, a[1]); g.add(l); });
  [-9.6, 9.6].forEach(x => { const b = new THREE.Mesh(boxG, pm); b.scale.set(.4, 7.6, .4); b.position.set(x, 0, 0); b.castShadow = true; g.add(b); });
  const bm = new THREE.Mesh(boxG, pm); bm.scale.set(19.2, .4, .4); bm.position.y = 7.4; g.add(bm);
  [[-3.5, 1], [3.5, -1]].forEach(([x, f]) => {
    const h = new THREE.Mesh(boxG, hdM); h.scale.set(.7, 1.9, .5); h.position.set(x, 5.35, 0); g.add(h);
    [[.6, sg.mr], [0, sg.my], [-.6, sg.mg]].forEach(([y, m]) => {
      const c = new THREE.Mesh(cg, m); c.position.set(x, 6.3 + y, f * .26); if (f < 0) c.rotation.y = Math.PI; g.add(c);
      const v = new THREE.Mesh(visorG, hdM); v.position.set(x, 6.3 + y + .02, f * .36); if (f < 0) v.rotation.y = Math.PI; g.add(v);
    });
  });
});
const SIGC = { r: new THREE.Color(3, .15, .1), y: new THREE.Color(3, 1.9, .1), g: new THREE.Color(.15, 3, .5) };

function trafficStep(dt) {
  SIG.forEach(sg => {
    const ph = (st.clock + sg.i * 3.7) % 16;
    sg.st = ph < 7 ? 'g' : ph < 9 ? 'y' : 'r';
    sg.mr.color.copy(sg.st === 'r' ? SIGC.r : _c.setHex(0x2a0808));
    sg.my.color.copy(sg.st === 'y' ? SIGC.y : _c.setHex(0x2a2208));
    sg.mg.color.copy(sg.st === 'g' ? SIGC.g : _c.setHex(0x082a10));
  });
  const view = Q.view;
  TR.forEach(v => {
    if (dt > 0) {
      const l = v.lead;
      let tg = v.base;
      if (l && l !== v) {
        const gap = (v.dir > 0 ? mod(l.s - v.s) : mod(v.s - l.s)) - l.hl - v.hl;
        if (gap < 22) tg = Math.min(tg, Math.max(0, (gap - 3) * 1.2));
      }
      if (st.park || st.ghost > 0) {
        const dd = Math.abs(v.d - st.d);
        if (dd < 2.6) { const gp = (v.dir > 0 ? mod(st.s - v.s) : mod(v.s - st.s)) - v.hl - 1.2; if (gp > -1 && gp < 30) tg = Math.min(tg, Math.max(0, (gp - 4) * 1.2)); }
      }
      SIG.forEach(sg => {
        const line = sg.s + (v.dir > 0 ? -5 : 5), fd = (v.dir > 0 ? mod(line - v.s) : mod(v.s - line)) - v.hl;
        if (sg.st !== 'g' && fd > -1.5 && fd < 40 && (sg.st === 'r' || fd > 9)) tg = Math.min(tg, Math.max(0, (fd - 1) * 1.2));
      });
      const dv = Math.max(-28 * dt, Math.min(9 * dt, tg - v.spd));
      v.brake = dv < -2 * dt || v.spd < .5 ? 1 : 0;
      v.spd += dv;
      v.s = mod(v.s + v.dir * v.spd * dt);
    }
    const near = cd(v.s, st.s) < view;
    v.g.visible = near;
    if (near) {
      const p = P(v.s);
      v.g.position.set(p.x + p.nx * v.d, p.y, p.z + p.nz * v.d);
      v.g.rotation.y = -p.th + (v.dir > 0 ? 0 : Math.PI);
      v.g.rotation.x = Math.atan(v.dir * slope(v.s));
      const rot = v.spd * dt / v.wr;
      v.wheels.forEach(w => w.rotation.x -= rot);
      if (v.brake !== v.lb) {
        v.lb = v.brake;
        const c = v.lights.geometry.attributes.color, k = v.brake ? 1.6 : .5;
        for (let i = v.tailStart; i < c.count; i++) c.setXYZ(i, k, k * .06, k * .04);
        c.needsUpdate = true;
      }
    }
  });
}
