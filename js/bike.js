/* Player sport bike: clear-coat fairing, steering assembly, rider with tuck, lights, nitro flames */
const PAINTS = [
  { n: 'Crimson', c: 0xc4161c }, { n: 'Neon Cyan', c: 0x00a8c8 }, { n: 'Lime', c: 0x6cc000 }, { n: 'Solar', c: 0xff6d00 },
  { n: 'Purple', c: 0x6a1bd6 }, { n: 'Midnight', c: 0x17181d }, { n: 'Pearl', c: 0xe6e6ec }
];
const bike = new THREE.Group(), lean = new THREE.Group();
bike.rotation.order = 'YXZ';
bike.add(lean);
const M = (c, m, r, e) => std({ color: c, metalness: m, roughness: r, emissive: e || 0, envMapIntensity: .9 });
const bodyPaint = new THREE.MeshPhysicalMaterial({ color: PAINTS[0].c, metalness: .5, roughness: .3, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.4 });
const blk = M(0x151517, .5, .5), sil = M(0xc4c9d1, .95, .22), rub = M(0x0b0b0b, 0, .92), carbon = M(0x1c1d22, .6, .35);
const jk = M(0x16171c, .2, .65), jkAcc = new THREE.MeshPhysicalMaterial({ color: PAINTS[0].c, roughness: .4, clearcoat: .6 });
const hm = new THREE.MeshPhysicalMaterial({ color: PAINTS[0].c, metalness: .4, roughness: .25, clearcoat: 1, envMapIntensity: 1.3 });
const visorM = std({ color: 0x05050a, metalness: 1, roughness: .05, envMapIntensity: 2 });
const legM = M(0x1d2540, 0, .8);

function seg(a, b, r, m) {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), m);
  me.userData.L = d.length();
  me.position.copy(A).add(B).multiplyScalar(.5);
  me.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  me.castShadow = true;
  lean.add(me);
  return me;
}
function box(w, h, d, m, x, y, z, rx) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y, z); if (rx) b.rotation.x = rx;
  b.castShadow = true; lean.add(b); return b;
}
function wheel(z, front) {
  const g = new THREE.Group(); g.position.set(0, .43, z);
  const t = new THREE.Mesh(new THREE.TorusGeometry(.33, .105, 14, 36), rub); t.rotation.y = Math.PI / 2; t.castShadow = true; g.add(t);
  const r = new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .06, 28), bodyPaint); r.rotation.z = Math.PI / 2; g.add(r);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .14, 12), sil); hub.rotation.z = Math.PI / 2; g.add(hub);
  for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.065, .44, .035), M(0x222326, .8, .3)); b.rotation.x = k * Math.PI * 2 / 5; b.position.y = 0; g.add(b); }
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(front ? .2 : .15, front ? .2 : .15, .012, 28), sil); disc.rotation.z = Math.PI / 2; disc.position.x = .07; g.add(disc);
  lean.add(g); return g;
}
const w1 = wheel(-.95, true), w2 = wheel(.95), FRP = [w1], ARM = [];
/* calipers (do not spin) */
const calF = box(.05, .12, .14, M(0xd01818, .5, .4), .1, .62, -1.08); FRP.push(calF);
box(.05, .1, .12, M(0xd01818, .5, .4), .1, .55, 1.05);

/* fairing: one extruded side profile (nose, tank, seat, tail) */
{
  const pr = [[-1.17, 1.18], [-1.02, 1.42], [-.82, 1.52], [-.5, 1.47], [-.1, 1.44], [.2, 1.2], [.55, 1.22], [.95, 1.33], [1.22, 1.31], [1.18, 1.2], [.7, 1.05], [.32, .98], [.15, .6], [-.45, .56], [-.62, .92], [-.95, 1.0], [-1.12, 1.05]];
  const sh = new THREE.Shape(pr.map(a => new THREE.Vector2(a[0], a[1])));
  const g = new THREE.ExtrudeGeometry(sh, { depth: .3, bevelEnabled: true, bevelThickness: .08, bevelSize: .06, bevelOffset: -.06, bevelSegments: 4, curveSegments: 8 });
  g.translate(0, 0, -.15); g.rotateY(-Math.PI / 2); g.computeVertexNormals();
  const f = new THREE.Mesh(g, bodyPaint); f.castShadow = true; lean.add(f);
  /* seat */
  const seat = box(.3, .07, .5, M(0x0e0e10, .1, .7), 0, 1.24, .38, -.08);
  /* race number decals on the side panels */
  const nt = tex((c, w, h) => { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 4, h / 2 - 4, 0, 0, 7); c.fill(); c.fillStyle = '#111'; c.font = 'bold 92px Impact,Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('27', w / 2, h / 2 + 4); }, 192, 128);
  nt.wrapS = nt.wrapT = THREE.ClampToEdgeWrapping;
  [-1, 1].forEach(k => { const d = new THREE.Mesh(new THREE.PlaneGeometry(.34, .23), new THREE.MeshStandardMaterial({ map: nt, transparent: true, roughness: .4, polygonOffset: true, polygonOffsetFactor: -4 })); d.position.set(k * .235, 1.12, -.72); d.rotation.y = k * Math.PI / 2; lean.add(d); });
  /* tail tidy + plate */
  box(.2, .14, .03, M(0xf2f2f2, .1, .5), 0, .98, 1.32, .4);
}
/* frame, swingarm, engine, exhaust */
[-1, 1].forEach(k => {
  FRP.push(seg([k * .11, .43, -.95], [k * .08, 1.4, -.74], .034, sil));
  FRP.push(seg([k * .11, .43, -.95], [k * .1, .7, -.88], .05, M(0xd4a017, .9, .3)));
  seg([k * .13, .62, .25], [k * .12, .43, .95], .035, blk);
  seg([k * .16, 1.22, -.5], [k * .14, .66, .1], .03, carbon);
});
box(.34, .42, .6, M(0x2a2a2e, .85, .35), 0, .66, -.08);
box(.26, .22, .3, sil, 0, .92, -.25);
seg([.18, .5, -.2], [.2, .48, .45], .05, sil);
seg([.2, .48, .45], [.24, .86, .98], .075, M(0x9aa0aa, .95, .2));
const exTip = new THREE.Object3D(); exTip.position.set(.25, .9, 1.05); lean.add(exTip);
const tipM = std({ color: 0x331a10, emissive: 0xff5a10, emissiveIntensity: 0, metalness: .9, roughness: .3 });
const tip = seg([.235, .87, 1.0], [.25, .91, 1.07], .085, tipM);
/* front fender, hugger */
FRP.push(box(.16, .05, .55, bodyPaint, 0, .9, -.98, .1));
box(.16, .05, .5, carbon, 0, .9, .78, -.4);
/* headstock, headlights, windscreen, clip-ons, mirrors */
const hh = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 10), blk); hh.position.set(0, 1.3, -.92); lean.add(hh); FRP.push(hh);
const hlLens = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) });
[-1, 1].forEach(k => { const l = new THREE.Mesh(new THREE.BoxGeometry(.11, .05, .03), hlLens); l.position.set(k * .085, 1.24, -1.16); l.rotation.x = -.5; lean.add(l); });
const drl = new THREE.Mesh(new THREE.BoxGeometry(.26, .015, .02), new THREE.MeshBasicMaterial({ color: new THREE.Color(.4, 2.4, 3) })); drl.position.set(0, 1.31, -1.12); drl.rotation.x = -.6; lean.add(drl);
const wscreen = box(.36, .3, .02, std({ color: 0x88aacc, transparent: true, opacity: .45, roughness: .05, metalness: .2, envMapIntensity: 2 }), 0, 1.62, -.86, -.55);
FRP.push(wscreen);
FRP.push(seg([-.34, 1.42, -.68], [.34, 1.42, -.68], .022, blk));
[-.36, .36].forEach(x => FRP.push(seg([x * .9, 1.42, -.68], [x * 1.1, 1.42, -.66], .04, rub)));
[-1, 1].forEach(k => { FRP.push(seg([k * .2, 1.5, -.8], [k * .32, 1.62, -.78], .012, blk)); const mr = box(.12, .07, .03, blk, k * .34, 1.63, -.78); FRP.push(mr); });
/* tail light */
const tlm = new THREE.MeshBasicMaterial({ color: new THREE.Color(.6, 0, 0) });
box(.26, .05, .04, tlm, 0, 1.26, 1.26);
/* neon underglow */
const ugM = new THREE.MeshBasicMaterial({ color: new THREE.Color(PAINTS[0].c).multiplyScalar(2.2) });
[-1, 1].forEach(k => box(.02, .02, .9, ugM, k * .17, .5, -.05));

/* ---------- rider ---------- */
const torso = seg([0, 1.3, .42], [0, 1.9, -.05], .17, jk);
const pads = [-1, 1].map(k => { const p = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), jkAcc); lean.add(p); return p; });
const hd = new THREE.Group(); lean.add(hd);
{
  const h = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 16), hm); h.castShadow = true; hd.add(h);
  const v = new THREE.Mesh(new THREE.SphereGeometry(.205, 20, 12, -Math.PI * .72, Math.PI * .44, Math.PI * .34, Math.PI * .3), visorM); v.rotation.y = Math.PI; hd.add(v);
  const st = new THREE.Mesh(new THREE.TorusGeometry(.2, .018, 6, 24, Math.PI), M(0xffffff, .3, .4)); st.rotation.y = Math.PI / 2; hd.add(st);
}
[-1, 1].forEach(k => {
  ARM.push([k, seg([k * .2, 1.85, -.02], [k * .38, 1.42, -.68], .06, jk)]);
  seg([k * .15, 1.28, .42], [k * .27, 1.0, -.15], .095, legM);
  seg([k * .27, 1.0, -.15], [k * .21, .6, .32], .075, legM);
  box(.1, .1, .28, blk, k * .21, .55, .38);
});
const fr = new THREE.Group();
fr.position.set(0, 1.4, -.74);
lean.add(fr);
FRP.forEach(m => fr.attach(m));
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _u = new THREE.Vector3(0, 1, 0);
function setSeg(m, A, B) {
  _a.set(A[0], A[1], A[2]); _b.set(B[0], B[1], B[2]);
  const d = _b.clone().sub(_a), L = d.length();
  m.position.copy(_a).add(_b).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(_u, d.normalize());
  m.scale.y = L / m.userData.L;
}
/* Rider posture: t = 0 upright, 1 full racing tuck. Returns the shoulder point */
function riderPose(t) {
  const top = [0, lerp(1.9, 1.66, t), lerp(-.05, -.34, t)];
  setSeg(torso, [0, 1.3, .42], top);
  hd.position.set(0, top[1] + lerp(.24, .2, t), top[2] + lerp(-.1, -.2, t));
  hd.rotation.x = lerp(0, -.35, t);
  pads.forEach((p, i) => p.position.set((i ? 1 : -1) * .19, top[1] - .03, top[2] + .02));
  return top;
}

/* indicators / parking lights */
const AM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.6, 0) }), hz = [];
[[-1, fr, .3, -.12, -.3], [1, fr, .3, -.12, -.3], [-1, lean, .16, 1.2, 1.24], [1, lean, .16, 1.2, 1.24]].forEach(([k, par, x, y, z]) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 8), AM);
  m.position.set(k * x, y, z); m.visible = false; par.add(m);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: 0xffa000, blending: THREE.AdditiveBlending, depthWrite: false }));
  sp.scale.set(1.1, 1.1, 1); m.add(sp); hz.push(m);
});
/* blob shadow (helps when real shadows are off) */
const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3), new THREE.MeshBasicMaterial({ map: radial('rgba(0,0,0,.8)', true), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
sh.rotation.x = -Math.PI / 2; sh.position.y = .05; bike.add(sh);
const glow = new THREE.PointLight(PAINTS[0].c, 1.2, 7); glow.position.set(0, .3, 0); bike.add(glow);
/* headlight: real spot light + faint volumetric cone + light pool on the road */
const beam = new THREE.SpotLight(0xfff4e0, 4, 120, .45, .55, 1.2);
beam.position.set(0, 1.3, -1.1); beam.target.position.set(0, 0, -30);
bike.add(beam, beam.target);
const coneM = new THREE.MeshBasicMaterial({ map: beamT, color: 0xfff1d6, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const cone = new THREE.Mesh(new THREE.CylinderGeometry(.08, 3.2, 18, 20, 1, true), coneM);
cone.geometry.translate(0, -9, 0); cone.rotation.x = Math.PI / 2 + .1; cone.position.set(0, 1.25, -1.15); bike.add(cone);
const bpool = new THREE.Mesh(planeG, beamPoolM.clone()); bpool.material.opacity = .42; bpool.rotation.x = -Math.PI / 2; bpool.scale.set(7, 20, 1); bpool.position.set(0, .08, -12); bike.add(bpool);
/* nitro flames (child of exhaust tip) */
const flameT = radial('rgba(255,255,255,1)');
const flames = [[0x3fa9ff, .9], [0xff7a1a, 1.3]].map(([c, l]) => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(.09 * l, .9 * l, 10, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.5), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.geometry.translate(0, -.45 * l, 0); m.rotation.x = -Math.PI / 2 - .35; m.visible = false; exTip.add(m); return m;
});
S.add(bike);
bike.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });

function setPaint(i) {
  const c = PAINTS[i].c;
  bodyPaint.color.setHex(c); hm.color.setHex(c); jkAcc.color.setHex(c);
  ugM.color.setHex(c === 0x17181d ? 0x00e5ff : c).multiplyScalar(2.2);
  glow.color.setHex(c === 0x17181d ? 0x00e5ff : c);
}
