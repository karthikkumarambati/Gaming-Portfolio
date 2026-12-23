/* Game: state, input, physics, HUD, speedometer, GPS radar, city map, camera modes, main loop */
const KMH = 2.2;
const st = {
  tg: -1, park: 0, hb: false, on: 0, clock: 0, gear: 1, thr: 0, crash: 0, up: 0, s: 3, d: -3.5, v: 0, xp: 0, lvl: 1, paused: true, near: null, seen: 0, roll: 0,
  nitro: 1, nitroOn: false, ghost: 0, cam: store.get('cam', 0), lapT: 0, lapValid: true, best: store.get('best', null), last: null, map: false, zone: '',
  combo: 0, comboT: 0, paint: store.get('paint', 0), tuck: 0, snap: true, scrapeT: 0,
  stats: { top: 0, dist: 0, near: 0, orbs: 0, crash: 0, laps: 0, traps: 0 }
};
const CAMS = ['CHASE', 'FAR CHASE', 'COCKPIT', 'CINEMATIC'];
const K = {};
const blocked = () => st.paused || st.up || st.crash || st.map;
addEventListener('keydown', e => {
  if (e.repeat && e.code !== 'Space') { K[e.code] = 1; return; }
  K[e.code] = 1;
  if (e.code === 'KeyE') interact();
  if (e.code === 'Escape') { if (st.map) toggleMap(false); else closeM(); }
  if (e.code === 'Space') { e.preventDefault(); hornOn(); }
  if (e.code === 'KeyR') restartGame();
  if (e.code === 'KeyP') togglePause();
  if (e.code === 'KeyG') setGear(-st.gear);
  if (e.code === 'KeyI') toggleEngine();
  if (e.code === 'KeyH') setPark(!st.park);
  if (e.code === 'KeyC') cycleCam();
  if (e.code === 'KeyV') cycleWeather();
  if (e.code === 'KeyM') toggleMap();
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => { K[e.code] = 0; if (e.code === 'Space') hornOff(); });
addEventListener('blur', () => { for (const k in K) K[k] = 0; hornOff(); });
hold('mL', 'KeyA'); hold('mR', 'KeyD'); hold('gasB', 'pedA'); hold('brkB', 'pedB'); hold('nosB', 'nos');

/* ---------- small UI helpers ---------- */
function toast(t) {
  const e = $('toast'); e.textContent = t; e.style.opacity = 1;
  clearTimeout(toast.t); toast.t = setTimeout(() => e.style.opacity = 0, 2200);
}
function popup(t, col, big) {
  const e = document.createElement('div');
  e.className = 'pop' + (big ? ' big' : ''); e.style.setProperty('--pc', col || '#00e5ff'); e.innerHTML = t;
  $('pops').appendChild(e); setTimeout(() => e.remove(), 1600);
}
function addXP(n) {
  st.xp = Math.max(0, st.xp + n);
  while (st.xp >= st.lvl * 100) { st.xp -= st.lvl * 100; st.lvl++; popup('LEVEL UP · LVL ' + st.lvl, '#ffd400', true); chime(); }
  $('lvl').textContent = 'LVL ' + st.lvl;
  $('xpt').textContent = st.xp + ' / ' + st.lvl * 100 + ' XP';
  $('xpb').style.width = st.xp / (st.lvl * 100) * 100 + '%';
}

/* ---------- portfolio shops ---------- */
function interact() {
  if (blocked() || !st.near) return;
  const s = st.near;
  st.paused = true; st.v = 0;
  $('mk').textContent = 'SHOP ' + (STOPS.indexOf(s) + 1) + ' / 5 · ' + s.shop;
  $('mt').textContent = s.hd; $('mb').innerHTML = s.h;
  panelFx(s);
  $('modal').classList.remove('hid');
  if (!s.seen) {
    s.seen = true; s.li.classList.add('d'); st.seen++; addXP(80); chime();
    if (st.seen === 5) popup('🏁 ALL SHOPS VISITED!', '#7dff6b', true);
  }
}
function panelFx(s) {
  const pn = document.querySelector('.panel');
  pn.style.setProperty('--acc', hex(s.col)); pn.style.setProperty('--hb', 'url(' + IMGS[HDI[STOPS.indexOf(s)]] + ')');
  pn.scrollTop = 0; pn.classList.remove('in'); void pn.offsetWidth; pn.classList.add('in');
  pn.querySelectorAll('.rv').forEach((e, i) => e.style.setProperty('--i', i));
  pn.querySelectorAll('.cnt').forEach(e => {
    const n = +e.dataset.n, t0 = performance.now();
    (function f() { const k = Math.min(1, (performance.now() - t0 - 500) / 1200); e.textContent = Math.round(n * Math.max(0, k)) + (n > 9 ? '+' : ''); if (k < 1) requestAnimationFrame(f); })();
  });
}
function closeM() { if ($('modal').classList.contains('hid')) return; $('modal').classList.add('hid'); st.paused = false; }

/* ---------- game flow ---------- */
function restartGame() {
  Object.assign(st, { gear: 1, s: 3, d: -3.5, v: 0, xp: 0, lvl: 1, seen: 0, crash: 0, up: 0, ghost: 0, nitro: 1, lapT: 0, lapValid: true, combo: 0, snap: true });
  st.stats = { top: 0, dist: 0, near: 0, orbs: 0, crash: 0, laps: 0, traps: 0 };
  clearStart(); clearSkids();
  STOPS.forEach(s => { s.seen = false; s.li.classList.remove('d'); });
  ORB.forEach(o => o.on = true);
  addXP(0);
  $('crash').classList.add('hid'); $('pov').classList.add('hid'); $('pauseB').textContent = '⏸';
  if (ac) ac.resume();
  gearUI(); toast('Game restarted');
}
function togglePause() {
  if (!$('start').classList.contains('hid') || !$('modal').classList.contains('hid') || st.crash || st.map) return;
  st.up = st.up ? 0 : 1;
  $('pauseB').textContent = st.up ? '▶' : '⏸';
  $('pov').classList.toggle('hid', !st.up);
  if (st.up) renderStats();
  if (ac) st.up ? ac.suspend() : ac.resume();
}
function renderStats() {
  const S_ = st.stats, tb = TRAPS.map(t => '<div><small>' + t.n + ' TRAP</small><b>' + (t.best ? t.best + ' km/h' : '—') + '</b></div>').join('');
  $('stats').innerHTML = '<div><small>TOP SPEED</small><b>' + Math.round(S_.top) + ' km/h</b></div><div><small>DISTANCE</small><b>' + (S_.dist / 1000).toFixed(2) + ' km</b></div>'
    + '<div><small>BEST LAP</small><b>' + fmtT(st.best) + '</b></div><div><small>LAPS</small><b>' + S_.laps + '</b></div>'
    + '<div><small>NEAR MISSES</small><b>' + S_.near + '</b></div><div><small>ORBS</small><b>' + S_.orbs + '</b></div>'
    + '<div><small>SHOPS</small><b>' + st.seen + ' / 5</b></div><div><small>WIPEOUTS</small><b>' + S_.crash + '</b></div>' + tb;
}
function crashNow(m) {
  if (st.ghost > 0 || st.crash) return;
  $('crash').querySelector('small').textContent = m || 'You hit a building · respawning…';
  burst(.7, 180, .9); burst(.4, 1600, .5);
  const p = bike.position;
  for (let i = 0; i < 70; i++) FIRE.emit(p.x, p.y + .8, p.z, rr(-6, 6), rr(1, 7), rr(-6, 6), rr(.4, .9), rr(.12, .25), 1, rr(.5, .8), .2, 1, 0, 12);
  for (let i = 0; i < 14; i++) SMOKE.emit(p.x + rr(-1, 1), p.y + .5, p.z + rr(-1, 1), rr(-1, 1), rr(.5, 2), rr(-1, 1), rr(1.2, 2), 1.2, .5, .5, .55, .45, 2.5);
  st.crash = 1.4; st.v = 0; st.stats.crash++; st.combo = 0;
  $('crash').classList.remove('hid');
}
function respawn() {
  st.crash = 0; $('crash').classList.add('hid');
  st.s = mod(st.s - 10); st.d = -3.5; st.v = 0; st.ghost = 2.5; st.snap = true;
  TR.forEach(v => { if (cd(v.s, st.s) < 55) v.s = mod(v.s + v.dir * 90); });
  addXP(-20); toast('Respawned · −20 XP');
}
function setTarget(i, f) {
  st.tg = (f || st.tg !== i) ? i : -1;
  STOPS.forEach((s, k) => s.li.classList.toggle('tg', k === st.tg));
  document.querySelectorAll('.bms').forEach((b, k) => b.classList.toggle('tg', k === st.tg));
  if (st.tg >= 0) toast('GPS → ' + STOPS[st.tg].hd);
}
function travelTo(i) {
  if (st.paused || st.up || st.crash) { toast('Close the open panel first'); return; }
  if (st.map) toggleMap(false);
  const s = STOPS[i];
  st.s = mod(s.s - 45); st.d = -3.5; st.v = 0; st.snap = true; st.lapValid = false;
  clearStart(st.s); setTarget(i, true);
  $('slist').hidden = true; $('mlist').textContent = 'STOPS ▾';
  toast('Fast travel → ' + s.hd + ' (lap timer paused)');
}

/* ---------- buttons ---------- */
$('mc').onclick = closeM; $('mx').onclick = closeM;
$('pauseB').onclick = togglePause; $('restartB').onclick = restartGame;
$('resB').onclick = togglePause; $('rsB').onclick = restartGame;
{
  const hb = $('hornB');
  hb.addEventListener('pointerdown', e => { hornOn(); try { hb.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => hb.addEventListener(ev, hornOff));
  hb.oncontextmenu = e => e.preventDefault();
}
$('engB').onclick = toggleEngine; $('parkB').onclick = () => setPark(!st.park);
$('gF').onclick = () => setGear(1); $('gR').onclick = () => setGear(-1);
$('sndB').onclick = () => {
  muted = !muted; $('sndB').textContent = muted ? '🔇' : '🔊';
  if (eng) eng.master.gain.value = muted ? 0 : .9;
  rainAmb(WXC.rain);
};
$('camB').onclick = cycleCam; $('wxB').onclick = cycleWeather; $('gfxB').onclick = cycleGfx; $('mapB').onclick = () => toggleMap();
$('prompt').onclick = interact;
$('pf').style.backgroundImage = 'url(' + IMGS[0] + ')';
$('go').onclick = () => {
  $('start').classList.add('hid'); st.paused = false;
  audio(); rainAmb(WXC.rain);
  toast(TOUCH ? 'Tap START ENGINE to ride' : 'Press I (or START ENGINE) to ride');
};
function setPark(v, q) {
  st.park = v ? 1 : 0; $('parkB').classList.toggle('on', !!v);
  if (!q) toast(v ? 'Parking lights ON — traffic keeps clear of your bike' : 'Parking lights OFF');
}
function toggleEngine() {
  if (blocked()) return;
  st.on = st.on ? 0 : 1;
  document.body.classList.toggle('off', !st.on);
  $('engB').classList.toggle('on', !!st.on); $('engT').textContent = st.on ? 'STOP ENGINE' : 'START ENGINE';
  if (st.on) { if (eng) eng.rpm = 250; crank(); setPark(0, true); toast('Engine started — W / GAS to ride · SHIFT / N₂O for nitro'); }
  else { st.thr = 0; setPark(1, true); toast('Engine stopped · parking lights ON'); }
}
function setGear(g) {
  if (st.gear === g) return;
  if (Math.abs(st.v) > 2.5) { toast('Stop first to change gear'); return; }
  st.gear = g; gearUI(); blip(300, .08, .06);
  toast(g > 0 ? 'Gear: FORWARD (D)' : 'Gear: REVERSE (R) ♪ reverse music on');
}
function gearUI() { $('gF').classList.toggle('on', st.gear > 0); $('gR').classList.toggle('on', st.gear < 0); }
function hold(id, key) {
  const b = $(id);
  const on = e => { K[key] = 1; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); };
  const off = () => { K[key] = 0; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on);
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, off));
  b.oncontextmenu = e => e.preventDefault();
}
function cycleCam() { st.cam = (st.cam + 1) % CAMS.length; store.set('cam', st.cam); st.snap = true; toast('Camera: ' + CAMS[st.cam] + ' (C)'); }
function cycleWeather() {
  const ks = Object.keys(WX), k = ks[(ks.indexOf(wxKey) + 1) % ks.length];
  applyWeather(k); rainAmb(WXC.rain); $('wxB').textContent = WXC.icon; toast('Weather: ' + WXC.n + (WXC.rain ? ' · wet roads, lightning' : '') + ' (V)');
}
function cycleGfx() {
  const ks = ['high', 'med', 'low'], k = ks[(ks.indexOf(gfxMode) + 1) % 3];
  setQuality(k); $('gfxB').title = 'Graphics: ' + k.toUpperCase(); toast('Graphics: ' + k.toUpperCase() + (k === 'high' ? ' · bloom + shadows' : k === 'med' ? ' · bloom, no shadows' : ' · fastest'));
}

/* ---------- start screen: paint picker & records ---------- */
PAINTS.forEach((p, i) => {
  const b = document.createElement('button');
  b.className = 'sw' + (i === st.paint ? ' on' : ''); b.style.setProperty('--sw', hex(p.c)); b.title = p.n; b.setAttribute('aria-label', 'Paint ' + p.n);
  b.onclick = () => { st.paint = i; store.set('paint', i); setPaint(i); document.querySelectorAll('.sw').forEach((x, k) => x.classList.toggle('on', k === i)); $('swn').textContent = p.n; };
  $('paints').appendChild(b);
});
setPaint(st.paint); $('swn').textContent = PAINTS[st.paint].n;
$('rec').textContent = st.best ? 'Best lap ' + fmtT(st.best) : 'No lap record yet — set one!';

/* ---------- maps: shared drawing of the city ---------- */
const MAPZ = (() => {
  const road = new Path2D(); pts.forEach((p, i) => i ? road.lineTo(p.x, p.z) : road.moveTo(p.x, p.z)); road.closePath();
  const zones = ZONES.map(z => { const pa = new Path2D(); for (let s = z.s0; s <= z.s1 + 1; s += 8) { const p = P(Math.min(s, z.s1)); s === z.s0 ? pa.moveTo(p.x, p.z) : pa.lineTo(p.x, p.z); } return { pa, c: z.c }; });
  const water = new Path2D(), L = [], Rr = [];
  for (let s = WATER.a; s <= WATER.b; s += 10) { const p = P(s); L.push([p.x - p.nx * 190, p.z - p.nz * 190]); Rr.push([p.x + p.nx * 190, p.z + p.nz * 190]); }
  L.concat(Rr.reverse()).forEach((a, i) => i ? water.lineTo(a[0], a[1]) : water.moveTo(a[0], a[1])); water.closePath();
  const tun = new Path2D(); for (let s = TUN.a; s <= TUN.b; s += 8) { const p = P(s); s === TUN.a ? tun.moveTo(p.x, p.z) : tun.lineTo(p.x, p.z); }
  const hill = new Path2D(); for (let s = HILL.a; s <= HILL.b; s += 8) { const p = P(s); s === HILL.a ? hill.moveTo(p.x, p.z) : hill.lineTo(p.x, p.z); }
  return { road, zones, water, tun, hill };
})();
function routePath(from, to) {
  const pa = new Path2D(), len = mod(to - from);
  for (let k = 0; k <= len; k += 8) { const p = P(from + k); k ? pa.lineTo(p.x, p.z) : pa.moveTo(p.x, p.z); }
  const p = P(to); pa.lineTo(p.x, p.z);
  return pa;
}
/* k = pixels per metre (used to keep line widths sensible) */
function drawCity(g, k, route) {
  g.fillStyle = '#0a2846'; g.fill(MAPZ.water);
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = 'rgba(70,200,120,.18)'; g.lineWidth = 110; g.stroke(MAPZ.hill);
  g.strokeStyle = 'rgba(160,110,70,.35)'; g.lineWidth = 120; g.stroke(MAPZ.tun);
  g.strokeStyle = '#05070f'; g.lineWidth = Math.max(22, 7 / k); g.stroke(MAPZ.road);
  g.strokeStyle = '#3b4370'; g.lineWidth = Math.max(15, 4.6 / k); g.stroke(MAPZ.road);
  MAPZ.zones.forEach(z => { g.strokeStyle = z.c; g.globalAlpha = .5; g.lineWidth = Math.max(3, 1.2 / k); g.stroke(z.pa); });
  g.globalAlpha = 1;
  g.setLineDash([10, 10]); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = Math.max(15, 4.6 / k); g.stroke(MAPZ.tun); g.setLineDash([]);
  if (route) {
    g.shadowColor = route.c; g.shadowBlur = 12; g.strokeStyle = route.c; g.lineWidth = Math.max(8, 3 / k); g.stroke(route.pa);
    g.shadowBlur = 0; g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, .8 / k); g.setLineDash([12, 14]); g.stroke(route.pa); g.setLineDash([]);
  }
}
function currentRoute() {
  const nx = st.tg >= 0 ? STOPS[st.tg] : STOPS.find(s => !s.seen);
  if (!nx) return null;
  const key = Math.round(st.s / 8) + '_' + STOPS.indexOf(nx);
  if (currentRoute.k !== key) { currentRoute.k = key; currentRoute.r = { pa: routePath(st.s, nx.s), c: hex(nx.col), stop: nx }; }
  return currentRoute.r;
}
function icon(g, x, y, kind, a, b) {
  if (kind === 'stop') {
    g.beginPath(); g.arc(x, y, 11, 0, 7); g.fillStyle = a.seen ? hex(a.col) : '#050816'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = hex(a.col); g.stroke();
    if (b) { g.beginPath(); g.arc(x, y, 16, 0, 7); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
    g.fillStyle = a.seen ? '#000' : hex(a.col); g.font = 'bold 12px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(STOPS.indexOf(a) + 1, x, y + 1);
  } else if (kind === 'sig') {
    g.fillStyle = a.st === 'r' ? '#ff3b3b' : a.st === 'y' ? '#ffd400' : '#7dff6b'; g.fillRect(x - 3.5, y - 3.5, 7, 7); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(x - 3.5, y - 3.5, 7, 7);
  } else if (kind === 'trap') {
    g.fillStyle = '#ffd400'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 7, y + 6); g.lineTo(x - 7, y + 6); g.closePath(); g.fill(); g.fillStyle = '#000'; g.font = 'bold 9px Arial'; g.textAlign = 'center'; g.fillText('📷', x, y + 3);
  } else if (kind === 'start') {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#fff' : '#000'; g.fillRect(x - 8 + i * 4, y - 4 + j * 4, 4, 4); }
  }
}
function arrow(g, x, y, ang, sc) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(sc, sc);
  g.beginPath(); g.moveTo(0, -11); g.lineTo(7.5, 8); g.lineTo(0, 4); g.lineTo(-7.5, 8); g.closePath();
  g.fillStyle = '#fff'; g.shadowColor = '#00e5ff'; g.shadowBlur = 12; g.fill(); g.shadowBlur = 0; g.lineWidth = 1.5; g.strokeStyle = '#00e5ff'; g.stroke();
  g.restore();
}

/* Heading-up GPS radar */
const mc = $('mapc'), mx = mc.getContext('2d'), MW = mc.width;
function drawRadar(pp, fwd) {
  const k = MW / 2 / 240, rot = -Math.PI / 2 - Math.atan2(fwd[1], fwd[0]), c = MW / 2;
  const T = (x, z) => { const dx = (x - pp.x) * k, dz = (z - pp.z) * k, cs = Math.cos(rot), sn = Math.sin(rot); return [c + dx * cs - dz * sn, c + dx * sn + dz * cs]; };
  mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, MW, MW);
  mx.save(); mx.beginPath(); mx.arc(c, c, c - 2, 0, 7); mx.clip();
  const bg = mx.createRadialGradient(c, c, 0, c, c, c); bg.addColorStop(0, '#111a3a'); bg.addColorStop(1, '#050816'); mx.fillStyle = bg; mx.fillRect(0, 0, MW, MW);
  mx.strokeStyle = 'rgba(0,229,255,.08)'; mx.lineWidth = 1; [.33, .66].forEach(r => { mx.beginPath(); mx.arc(c, c, c * r, 0, 7); mx.stroke(); });
  mx.save(); mx.translate(c, c); mx.rotate(rot); mx.scale(k, k); mx.translate(-pp.x, -pp.z);
  drawCity(mx, k, currentRoute());
  mx.restore();
  ORB.forEach(o => { if (!o.on || cd(o.s, st.s) > 260) return; const p = P(o.s), q = T(p.x + p.nx * o.d, p.z + p.nz * o.d); mx.fillStyle = '#00ffd0'; mx.fillRect(q[0] - 1.5, q[1] - 1.5, 3, 3); });
  TR.forEach(v => { if (!v.g.visible) return; const q = T(v.g.position.x, v.g.position.z); mx.fillStyle = v.dir > 0 ? '#dfe6ff' : '#ff5a5a'; mx.beginPath(); mx.arc(q[0], q[1], 2.6, 0, 7); mx.fill(); });
  SIG.forEach(sg => { if (cd(sg.s, st.s) > 300) return; const p = P(sg.s), q = T(p.x, p.z); icon(mx, q[0], q[1], 'sig', sg); });
  TRAPS.forEach(t => { if (cd(t.s, st.s) > 300) return; const p = P(t.s), q = T(p.x, p.z); icon(mx, q[0], q[1], 'trap'); });
  { const p = P(0), q = T(p.x, p.z); icon(mx, q[0], q[1], 'start'); }
  STOPS.forEach((s, i) => {
    const p = P(s.s); let q = T(p.x, p.z); const dx = q[0] - c, dy = q[1] - c, r = Math.hypot(dx, dy);
    if (r > c - 18) q = [c + dx / r * (c - 18), c + dy / r * (c - 18)];
    icon(mx, q[0], q[1], 'stop', s, i === st.tg);
  });
  mx.restore();
  arrow(mx, c, c, 0, 1.1);
  /* compass N */
  const N_ = [c + Math.cos(rot - Math.PI / 2) * (c - 12), c + Math.sin(rot - Math.PI / 2) * (c - 12)];
  mx.fillStyle = '#ff3b6b'; mx.font = 'bold 13px Arial'; mx.textAlign = 'center'; mx.textBaseline = 'middle'; mx.fillText('N', N_[0], N_[1]);
  mx.strokeStyle = 'rgba(0,229,255,.6)'; mx.lineWidth = 3; mx.beginPath(); mx.arc(c, c, c - 2, 0, 7); mx.stroke();
}

/* Full city map overlay (M) */
const bmc = $('bmc'), bx = bmc.getContext('2d');
let bmT = null;
STOPS.forEach((s, i) => {
  const b = document.createElement('div');
  b.className = 'bms'; b.style.setProperty('--sc', hex(s.col));
  b.innerHTML = '<b class="n">' + (i + 1) + '</b><span>' + s.hd + '<small>' + zoneAt(s.s).n + '</small></span><em></em><button class="nav">GPS</button><button class="go">GO ⤳</button>';
  b.querySelector('.nav').onclick = () => setTarget(i, true);
  b.querySelector('.go').onclick = () => travelTo(i);
  $('bmStops').appendChild(b);
});
function toggleMap(v) {
  if (v === undefined) v = !st.map;
  if (v && (st.paused || st.up || st.crash)) return;
  st.map = v; $('bigmap').classList.toggle('hid', !v);
  if (v) { sizeBig(); drawBig(); }
}
function sizeBig() {
  const r = bmc.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio);
  bmc.width = Math.max(200, r.width * dpr); bmc.height = Math.max(200, r.height * dpr);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  pts.forEach(p => { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); });
  const pad = 60 * dpr, k = Math.min((bmc.width - 2 * pad) / (x1 - x0), (bmc.height - 2 * pad) / (z1 - z0));
  bmT = { k, ox: (bmc.width - (x1 - x0) * k) / 2 - x0 * k, oz: (bmc.height - (z1 - z0) * k) / 2 - z0 * k, dpr };
}
function drawBig() {
  if (!bmT) return;
  const { k, ox, oz, dpr } = bmT, W = bmc.width, Hh = bmc.height, T = (x, z) => [ox + x * k, oz + z * k];
  bx.setTransform(1, 0, 0, 1, 0, 0);
  const bg = bx.createLinearGradient(0, 0, W, Hh); bg.addColorStop(0, '#0b1030'); bg.addColorStop(1, '#050816'); bx.fillStyle = bg; bx.fillRect(0, 0, W, Hh);
  bx.strokeStyle = 'rgba(0,229,255,.06)'; bx.lineWidth = 1;
  for (let x = 0; x < W; x += 40 * dpr) { bx.beginPath(); bx.moveTo(x, 0); bx.lineTo(x, Hh); bx.stroke(); }
  for (let y = 0; y < Hh; y += 40 * dpr) { bx.beginPath(); bx.moveTo(0, y); bx.lineTo(W, y); bx.stroke(); }
  bx.save(); bx.setTransform(k, 0, 0, k, ox, oz);
  drawCity(bx, k / dpr * 2.2, currentRoute());
  bx.restore();
  bx.save(); bx.scale(dpr, dpr);
  const D = (x, z) => { const q = T(x, z); return [q[0] / dpr, q[1] / dpr]; };
  /* district labels */
  ZONES.forEach((z, i) => {
    if (i === ZONES.length - 1) return;
    const sm = (z.s0 + z.s1) / 2 + (z.id === 'market' ? -120 : z.id === 'down' ? -150 : 0), p = P(sm), q = D(p.x - p.nx * 110, p.z - p.nz * 110);
    bx.font = 'bold 12px Arial'; bx.textAlign = 'center'; bx.fillStyle = z.c; bx.shadowColor = '#000'; bx.shadowBlur = 6; bx.fillText(z.n, q[0], q[1]); bx.shadowBlur = 0;
  });
  ORB.forEach(o => { if (!o.on) return; const p = P(o.s), q = D(p.x, p.z); bx.fillStyle = '#00ffd0'; bx.fillRect(q[0] - 1, q[1] - 1, 2, 2); });
  TR.forEach(v => { const p = P(v.s), q = D(p.x + p.nx * v.d, p.z + p.nz * v.d); bx.fillStyle = v.dir > 0 ? 'rgba(223,230,255,.8)' : 'rgba(255,90,90,.8)'; bx.fillRect(q[0] - 1.2, q[1] - 1.2, 2.4, 2.4); });
  SIG.forEach(sg => { const p = P(sg.s), q = D(p.x, p.z); icon(bx, q[0], q[1], 'sig', sg); });
  TRAPS.forEach(t => { const p = P(t.s), q = D(p.x, p.z); icon(bx, q[0], q[1], 'trap'); });
  { const p = P(0), q = D(p.x, p.z); icon(bx, q[0], q[1], 'start'); bx.fillStyle = '#fff'; bx.font = 'bold 10px Arial'; bx.textAlign = 'left'; bx.fillText('START', q[0] + 12, q[1] + 4); }
  STOPS.forEach((s, i) => { const p = P(s.s), q = D(p.x + p.nx * s.side * 22, p.z + p.nz * s.side * 22); icon(bx, q[0], q[1], 'stop', s, i === st.tg); });
  const p = P(st.s), q = D(bike.position.x, bike.position.z);
  arrow(bx, q[0], q[1], Math.atan2(p.nz, p.nx), 1.2);
  bx.restore();
  const nx = currentRoute();
  $('bmInfo').textContent = 'LAP ' + (Math.floor(st.s / LEN) + 1) + ' · ' + (LEN / 1000).toFixed(1) + ' km circuit · ' + (nx ? 'GPS: ' + nx.stop.hd + ' ' + Math.round(mod(nx.stop.s - st.s)) + ' m' : 'all shops visited');
  document.querySelectorAll('.bms').forEach((b, i) => { b.querySelector('em').textContent = Math.round(mod(STOPS[i].s - st.s)) + ' m'; b.classList.toggle('d', !!STOPS[i].seen); });
  $('bmRec').innerHTML = 'Best lap <b>' + fmtT(st.best) + '</b> · Last <b>' + fmtT(st.last) + '</b><br>' + TRAPS.map(t => t.n + ' trap <b>' + (t.best || '—') + '</b>').join(' · ');
}
bmc.addEventListener('click', e => {
  if (!bmT) return;
  const r = bmc.getBoundingClientRect(), x = (e.clientX - r.left) * bmT.dpr, y = (e.clientY - r.top) * bmT.dpr;
  STOPS.forEach((s, i) => { const p = P(s.s), q = [bmT.ox + (p.x + p.nx * s.side * 22) * bmT.k, bmT.oz + (p.z + p.nz * s.side * 22) * bmT.k]; if (Math.hypot(q[0] - x, q[1] - y) < 22 * bmT.dpr) { setTarget(i, true); drawBig(); } });
});
$('bmClose').onclick = () => toggleMap(false);

/* ---------- Speedometer (analog gauge + rpm + nitro + gear) ---------- */
const spc = $('spd'), sg_ = spc.getContext('2d');
function drawGauge(kmh) {
  const W = spc.width, c = W / 2, R1 = c - 10, a0 = Math.PI * .75, sw = Math.PI * 1.5, MAX = 320;
  const g = sg_; g.clearRect(0, 0, W, W);
  g.beginPath(); g.arc(c, c, c - 2, 0, 7); const bg = g.createRadialGradient(c, c * .8, 0, c, c, c); bg.addColorStop(0, 'rgba(20,26,60,.92)'); bg.addColorStop(1, 'rgba(5,8,22,.92)'); g.fillStyle = bg; g.fill();
  g.lineWidth = 2; g.strokeStyle = 'rgba(0,229,255,.35)'; g.stroke();
  /* red zone */
  g.beginPath(); g.arc(c, c, R1 - 4, a0 + sw * 260 / MAX, a0 + sw); g.strokeStyle = 'rgba(255,40,70,.75)'; g.lineWidth = 6; g.stroke();
  for (let v = 0; v <= MAX; v += 10) {
    const a = a0 + sw * v / MAX, big = v % 40 === 0, r0 = R1 - (big ? 16 : 9);
    g.beginPath(); g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0); g.lineTo(c + Math.cos(a) * R1, c + Math.sin(a) * R1);
    g.strokeStyle = v >= 260 ? '#ff4a6a' : big ? '#fff' : 'rgba(255,255,255,.45)'; g.lineWidth = big ? 2.5 : 1.2; g.stroke();
    if (big) { g.fillStyle = 'rgba(255,255,255,.8)'; g.font = 'bold ' + Math.round(W * .055) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, c + Math.cos(a) * (R1 - 28), c + Math.sin(a) * (R1 - 28)); }
  }
  /* rpm arc */
  const rpm = eng && st.on ? clamp((eng.rpm - 1000) / 5600, 0, 1) : 0;
  g.beginPath(); g.arc(c, c, R1 - 44, a0, a0 + sw); g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 6; g.stroke();
  if (rpm > 0) { const gr = g.createLinearGradient(0, W, W, 0); gr.addColorStop(0, '#00e5ff'); gr.addColorStop(1, '#ff2bd6'); g.beginPath(); g.arc(c, c, R1 - 44, a0, a0 + sw * rpm); g.strokeStyle = gr; g.stroke(); }
  /* nitro arc in the bottom gap */
  g.beginPath(); g.arc(c, c, R1 - 2, Math.PI * .68, Math.PI * .32, true); g.strokeStyle = 'rgba(80,160,255,.18)'; g.lineWidth = 7; g.stroke();
  g.beginPath(); g.arc(c, c, R1 - 2, Math.PI * .68, Math.PI * .68 - Math.PI * .36 * st.nitro, true); g.strokeStyle = st.nitroOn ? '#9fe1ff' : '#3fa9ff'; g.shadowColor = '#3fa9ff'; g.shadowBlur = st.nitroOn ? 14 : 4; g.stroke(); g.shadowBlur = 0;
  g.fillStyle = '#7fc8ff'; g.font = 'bold ' + Math.round(W * .05) + 'px Arial'; g.textAlign = 'center'; g.fillText('N₂O', c, W - 14);
  /* needle */
  const a = a0 + sw * Math.min(kmh, MAX) / MAX;
  g.save(); g.translate(c, c); g.rotate(a);
  g.beginPath(); g.moveTo(-10, -3); g.lineTo(R1 - 8, -1); g.lineTo(R1 - 8, 1); g.lineTo(-10, 3); g.closePath(); g.fillStyle = '#ff2b5a'; g.shadowColor = '#ff2b5a'; g.shadowBlur = 10; g.fill();
  g.restore(); g.shadowBlur = 0;
  g.beginPath(); g.arc(c, c, 7, 0, 7); g.fillStyle = '#ddd'; g.fill();
  g.fillStyle = '#fff'; g.font = 'bold ' + Math.round(W * .17) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Math.round(kmh), c, c + W * .2);
  g.fillStyle = '#00e5ff'; g.font = 'bold ' + Math.round(W * .055) + 'px Arial'; g.fillText('KM/H', c, c + W * .31);
  const gr_ = !st.on ? 'N' : st.gear < 0 ? 'R' : String(eng ? eng.gear : 1);
  g.fillStyle = st.gear < 0 ? '#ff3b3b' : '#ffd400'; g.font = 'bold ' + Math.round(W * .1) + 'px Arial'; g.fillText(gr_, c, c - W * .17);
}

/* ---------- main loop ---------- */
const clk = new THREE.Clock(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), camGoal = new THREE.Vector3(), lookGoal = new THREE.Vector3(), lookCur = new THREE.Vector3();
let lastCam = new THREE.Vector3(), ledT = 0, smokeT = 0, gaugeT = 0, radarT = 0;
applyWeather(wxKey); $('wxB').textContent = WXC.icon;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clk.getDelta(), .05), t = clk.elapsedTime;
  st.frames = (st.frames || 0) + 1;
  const braking = !!(K.KeyS || K.ArrowDown || K.pedB);
  const pa = P(st.s), pb = P(st.s + 6), curv = (pa.nx * pb.nz - pa.nz * pb.nx) / 6;
  let sd = 0;
  st.thr = 0;
  const live = !st.paused && !st.up && !st.crash && !st.map;
  if (live) {
    st.clock += dt; st.lapT += dt;
    trafficStep(dt);
    const nit = !!(K.ShiftLeft || K.ShiftRight || K.KeyN || K.nos) && !!st.on && st.gear > 0 && st.nitro > .02 && !braking;
    if (nit && !st.nitroOn) { nitroBurst(); flashScreen(.06); }
    st.nitroOn = nit;
    st.nitro = nit ? Math.max(0, st.nitro - dt / 3.8) : Math.min(1, st.nitro + dt / 35);
    const thr = (!!(K.KeyW || K.ArrowUp || K.pedA) || nit) && !!st.on;
    st.thr = thr ? 1 : 0;
    if (!st.on && (K.KeyW || K.ArrowUp || K.pedA) && t - (st.ht || -9) > 3) { st.ht = t; toast('Engine is OFF — press START ENGINE (I)'); }
    const top = nit ? 135 : 100;
    if (thr) st.v += st.gear > 0 ? (32 * (1 - Math.pow(Math.max(0, st.v) / top, 1.6)) + 2 + (nit ? 30 : 0)) * dt : -9 * dt;
    else st.v -= Math.sign(st.v) * (st.on ? 8 : 12) * dt;
    if (!nit && st.v > 100) st.v -= (st.v - 100) * 1.2 * dt;
    if (braking) { const bk = 55 * dt; st.v = Math.abs(st.v) <= bk ? 0 : st.v - Math.sign(st.v) * bk; }
    if (Math.abs(st.v) > .5) st.v -= slope(st.s) * 5.5 * dt;
    if (!thr && !braking && Math.abs(st.v) < .3) st.v = 0;
    st.v = Math.max(-22, Math.min(top, st.v));
    sd = ((K.KeyD || K.ArrowRight) ? 1 : 0) - ((K.KeyA || K.ArrowLeft) ? 1 : 0);
    st.d += sd * Math.min(1, .3 + Math.abs(st.v) / 25) * 12 * dt - curv * st.v * st.v * .012 * dt;
    st.ghost = Math.max(0, st.ghost - dt);
    {
      const ad = Math.abs(st.d), walled = inR(st.s, WATER) || inR(st.s, TUN);
      if (walled && ad > 7.7) {
        st.d = Math.sign(st.d) * 7.7;
        if (Math.abs(st.v) > 6) {
          st.v -= st.v * .6 * dt; st.scrapeT -= dt;
          const q = bike.position, sx = q.x + pa.nx * Math.sign(st.d) * .4, sz = q.z + pa.nz * Math.sign(st.d) * .4;
          for (let i = 0; i < 3; i++) FIRE.emit(sx, q.y + .6, sz, rr(-2, 2) - pa.nz * st.v * .3, rr(1, 4), rr(-2, 2) + pa.nx * st.v * .3, rr(.2, .5), rr(.08, .16), 1, .7, .25, 1, 0, 10);
          if (st.scrapeT < 0) { st.scrapeT = .15; scrape(); }
        }
      }
      if (ad > 7.4 && !walled) st.v *= 1 - 1.4 * dt;
      if (ad > 21) st.d = Math.sign(st.d) * 21;
      if (st.ghost <= 0) {
        if (BL.some(b => b.sd === Math.sign(st.d) && cd(b.s, st.s) < b.hw && ad > b.e)) crashNow();
        if (!(st.park && Math.abs(st.v) < 14) && TR.some(v => v.g.visible && cd(v.s, st.s) < v.hl + .9 && Math.abs(v.d - st.d) < v.hw + .45)) crashNow('You hit a vehicle · respawning…');
      }
    }
    const o = st.s;
    st.s += st.v * dt;
    if (st.s < 0) { st.s = 0; st.v = 0; }
    st.stats.dist += Math.abs(st.v * dt);
    st.stats.top = Math.max(st.stats.top, Math.abs(st.v) * KMH);
    if (st.v > 0) {
      SIG.forEach(sg => {
        const d0 = mod(sg.s - 5 - o);
        if (d0 > 0 && d0 <= st.s - o && sg.st === 'r' && st.clock - (sg.vt === undefined ? -9 : sg.vt) > 3) { sg.vt = st.clock; addXP(-15); popup('🚦 RED LIGHT · −15 XP', '#ff3b3b'); blip(220, .25, .08); }
      });
      TRAPS.forEach(tp => {
        const d0 = mod(tp.s - o);
        if (d0 > 0 && d0 <= st.s - o) {
          const kmh = Math.round(st.v * KMH), rec = kmh > tp.best;
          flashScreen(.75); shutter(); addXP(Math.floor(kmh / 10)); st.stats.traps++;
          if (rec) { tp.best = kmh; store.set('trap' + tp.i, kmh); }
          popup('📷 ' + tp.n + ' SPEED TRAP<br><b>' + kmh + ' KM/H</b>' + (rec ? ' · NEW RECORD' : '') + ' · +' + Math.floor(kmh / 10) + ' XP', '#ffd400', true);
        }
      });
    }
    if (Math.floor(o / LEN) < Math.floor(st.s / LEN)) {
      st.stats.laps++;
      if (st.lapValid && st.lapT > 30) {
        const nb = !st.best || st.lapT < st.best;
        st.last = st.lapT;
        if (nb) { st.best = st.lapT; store.set('best', st.best); }
        popup('🏁 LAP ' + (Math.floor(st.s / LEN)) + ' · ' + fmtT(st.lapT) + (nb ? '<br><b>NEW BEST LAP!</b>' : ''), nb ? '#7dff6b' : '#00e5ff', true);
        addXP(nb ? 120 : 60);
      } else popup('LAP ' + Math.floor(st.s / LEN) + ' COMPLETE (not timed)', '#00e5ff', true);
      st.lapT = 0; st.lapValid = true;
    }
    ORB.forEach(q => {
      if (q.on && cd(q.s, st.s) < 3 && Math.abs(q.d - st.d) < 1.8) {
        q.on = false; addXP(10); st.stats.orbs++; st.nitro = Math.min(1, st.nitro + .1); chime(); popup('+10 XP · +N₂O', '#00ffd0');
        const p = P(q.s);
        for (let i = 0; i < 26; i++) FIRE.emit(p.x + p.nx * q.d, p.y + 1.2, p.z + p.nz * q.d, rr(-4, 4), rr(-1, 5), rr(-4, 4), rr(.4, .8), rr(.2, .4), 0, 1, .8, 1, 0, 3);
      }
    });
    /* near misses */
    st.comboT -= dt; if (st.comboT <= 0) st.combo = 0;
    TR.forEach(v => {
      if (!v.g.visible || cd(v.s, st.s) > v.hl + 4) { v.rp = undefined; return; }
      const rel = mod(v.s - st.s) < LEN / 2 ? 1 : -1;
      if (v.rp !== undefined && rel !== v.rp && Math.abs(st.v) > 22 && st.ghost <= 0 && !st.crash) {
        const gap = Math.abs(v.d - st.d) - v.hw - .45;
        if (gap < 1.7) {
          st.combo = Math.min(st.combo + 1, 9); st.comboT = 3; st.stats.near++;
          const xp = 15 * st.combo; addXP(xp); st.nitro = Math.min(1, st.nitro + .12); swoosh();
          popup('NEAR MISS' + (st.combo > 1 ? ' ×' + st.combo : '') + ' · +' + xp + ' XP', '#ff2bd6');
        }
      }
      v.rp = rel;
    });
    /* district title */
    const z = zoneAt(st.s);
    if (z.n !== st.zone) {
      if (st.zone) { const e = $('zone'); e.innerHTML = '<small>ENTERING</small>' + z.n; e.style.setProperty('--zc', z.c); e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); }
      st.zone = z.n;
    }
  }
  if (st.crash > 0) { st.crash -= dt; st.v = 0; if (st.crash <= 0) respawn(); }

  /* ---- bike pose ---- */
  const p = P(st.s), hy = p.y;
  const lt = -sd * .35 - Math.max(-.55, Math.min(.55, curv * st.v * st.v * .004));
  st.roll += (lt - st.roll) * 5 * dt;
  lean.rotation.z = st.crash > 0 ? 1.3 : st.roll;
  const hb = !!st.park && (Math.floor(t * 2.6) % 2 === 0);
  if (hb !== st.hb) { st.hb = hb; hz.forEach(m => m.visible = hb); if (hb) blip(1400, .02, .02); }
  {
    const sT = -(sd * .42 + Math.max(-.3, Math.min(.3, curv * 28)));
    fr.rotation.y += (sT - fr.rotation.y) * Math.min(1, dt * 9);
    st.tuck += (clamp((st.v - 35) / 45, 0, 1) * (st.nitroOn ? 1 : .85) + (st.nitroOn ? .15 : 0) - st.tuck) * Math.min(1, dt * 3);
    const top = riderPose(st.tuck), ca = Math.cos(fr.rotation.y), sa = Math.sin(fr.rotation.y);
    ARM.forEach(([k, m]) => { const x = k * .38, z = .06; setSeg(m, [k * .2, top[1] - .06, top[2] + .03], [x * ca + z * sa, 1.42, -.74 + (-x * sa + z * ca)]); });
  }
  tlm.color.setRGB(st.gear < 0 ? 2.5 : braking ? 3 : .7, st.gear < 0 ? 2.5 : 0, st.gear < 0 ? 2.5 : 0);
  bike.position.set(p.x + p.nx * st.d, hy, p.z + p.nz * st.d);
  bike.rotation.y = -p.th + fr.rotation.y * .3;
  bike.rotation.x = Math.atan(slope(st.s));
  bike.visible = !(st.ghost > 0 && Math.floor(t * 12) % 2);
  w1.rotation.x = w2.rotation.x -= st.v * dt / .43;
  hd.visible = torso.visible = wscreen.visible = st.cam !== 2;
  pads.forEach(p_ => p_.visible = st.cam !== 2);
  /* exhaust heat, nitro flames & particles */
  exTip.getWorldPosition(_v);
  tipM.emissiveIntensity += ((st.nitroOn ? 3 : st.thr * .8) - tipM.emissiveIntensity) * Math.min(1, dt * 6);
  flames.forEach((f, i) => { f.visible = st.nitroOn; if (f.visible) f.scale.set(1, 1, .8 + Math.random() * .6 + i * .2); });
  const fwdx = p.nz, fwdz = -p.nx;
  if (live && st.on) {
    smokeT -= dt;
    if (st.nitroOn) for (let i = 0; i < 4; i++) { const b = Math.random() < .5; FIRE.emit(_v.x, _v.y, _v.z, -fwdx * rr(4, 9) + rr(-.6, .6), rr(0, .8), -fwdz * rr(4, 9) + rr(-.6, .6), rr(.12, .28), rr(.35, .6), b ? .3 : 1, b ? .6 : .45, b ? 1 : .1, .9, -1, 0); }
    else if (smokeT < 0) { smokeT = st.thr ? .04 : .12; SMOKE.emit(_v.x, _v.y, _v.z, -fwdx * 1.2 + rr(-.3, .3), rr(.3, .8), -fwdz * 1.2 + rr(-.3, .3), rr(.8, 1.4), .35, .62, .62, .66, st.thr ? .16 : .08, 1.6); }
  }
  /* skids & tyre smoke */
  w2.getWorldPosition(_w);
  const skidding = live && st.on && ((braking && st.v > 22) || (K.KeyW && braking && Math.abs(st.v) < 2 && st.gear > 0) || (Math.abs(sd) && st.v > 80));
  skid(_w.x, hy, _w.z, skidding && Math.abs(st.v) > 1);
  if (skidding && Math.random() < .5) SMOKE.emit(_w.x, hy + .3, _w.z, rr(-1, 1), rr(.5, 1.4), rr(-1, 1), rr(1, 1.8), .9, .8, .8, .82, .3, 2.6);
  FIRE.update(dt); SMOKE.update(dt);

  /* ---- world animation ---- */
  {
    const d = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    const gp = orbGlow.geometry.attributes.position;
    ORB.forEach((o, i) => {
      const pp = P(o.s), y = pp.y + 1.2 + Math.sin(t * 3 + o.s) * .2;
      ps.set(pp.x + pp.nx * o.d, o.on ? y : -999, pp.z + pp.nz * o.d);
      e.set(0, t * 2 + i, 0); q.setFromEuler(e); sc.setScalar(o.on ? 1 : 0);
      orbMesh.setMatrixAt(i, d.compose(ps, q, sc)); gp.setXYZ(i, ps.x, ps.y, ps.z);
    });
    orbMesh.instanceMatrix.needsUpdate = true; gp.needsUpdate = true;
  }
  STOPS.forEach((s, i) => {
    const near = cd(s.s, st.s) < 180;
    s.bc.material.opacity = s.seen ? .12 : (i === st.tg ? .7 : .45) + Math.sin(t * 3 + s.s) * .1;
    s.holo.rotation.y = t * 1.2; s.ring2.rotation.y = -t * 2; s.holo.position.y = 12.5 + Math.sin(t * 2 + i) * .4;
    s.spot.material.opacity = .45 + Math.sin(t * 5) * .35; s.spot.scale.setScalar(1 + Math.sin(t * 5) * .08);
    s.pl.intensity = near ? 2.4 : 0;
  });
  redGlow.material.opacity = Math.sin(t * 3) > 0 ? 1 : .12;
  TRAPS.forEach(tp => tp.led.visible = Math.sin(t * 8 + tp.i) > 0);
  waterN.offset.x += dt * .01; waterN.offset.y += dt * .02;
  ledT -= dt; if (ledT < 0) { ledT = .1; updateLED(t); }
  tunnelLight.intensity = inR(st.s, TUN, 6) ? .55 + .45 * Math.abs(Math.sin(st.s * .52)) : 0;
  weatherStep(dt);

  st.near = STOPS.find(s => cd(s.s, st.s) < 14) || null;
  const pr = $('prompt');
  pr.style.display = st.near && live ? 'block' : 'none';
  if (st.near) pr.textContent = (TOUCH ? 'Tap here · Enter ' : 'Press E · Enter ') + st.near.shop;
  const nx = (st.tg >= 0 && !STOPS[st.tg].seen) ? STOPS[st.tg] : STOPS.find(s => !s.seen);
  $('obj').innerHTML = nx ? 'NEXT: <b>' + nx.shop + '</b> · ' + Math.round(mod(nx.s - st.s)) + ' m' : 'All shops visited — chase your best lap! (R restarts)';
  $('lapN').textContent = 'LAP ' + (Math.floor(st.s / LEN) + 1);
  $('lapT').textContent = st.lapValid ? fmtT(st.lapT) : '--:--.--';
  $('lapB').textContent = 'BEST ' + fmtT(st.best);
  $('combo').textContent = st.combo > 1 ? 'COMBO ×' + st.combo : '';
  if (!$('slist').hidden && ((st.fc = (st.fc || 0) + 1) % 12 === 0)) STOPS.forEach(s => { s.li.querySelector('.ds').textContent = Math.round(mod(s.s - st.s)) + ' m'; });

  /* ---- camera ---- */
  const kmh = Math.abs(st.v) * KMH, mode = st.cam;
  if (mode === 2) {
    bike.updateMatrixWorld();
    camGoal.set(0, 1.9 - st.tuck * .12, -.5); bike.localToWorld(camGoal);
    const lp = P(st.s + 30);
    lookGoal.set(lp.x + lp.nx * st.d, lp.y + 1.3, lp.z + lp.nz * st.d);
  } else if (mode === 3) {
    const a = t * .22, bp = bike.position;
    camGoal.set(bp.x + (p.nx * Math.cos(a) + fwdx * Math.sin(a)) * 7.5, bp.y + 2.2 + Math.sin(t * .4) * .6, bp.z + (p.nz * Math.cos(a) + fwdz * Math.sin(a)) * 7.5);
    lookGoal.set(bp.x, bp.y + 1, bp.z);
  } else {
    const far = mode === 1, cp = P(st.s - (far ? 15 : 9)), lp = P(st.s + (far ? 22 : 18));
    camGoal.set(cp.x + cp.nx * st.d * .8, cp.y + (far ? 5.6 : 3.4) + st.v * .004, cp.z + cp.nz * st.d * .8);
    lookGoal.set(lp.x + lp.nx * st.d * .9, lp.y + (far ? 1.2 : 1.6), lp.z + lp.nz * st.d * .9);
  }
  const kf = st.snap || mode === 2 ? 1 : 1 - Math.exp(-dt * 12);
  cam.position.lerp(camGoal, kf); lookCur.lerp(lookGoal, st.snap ? 1 : 1 - Math.exp(-dt * 14));
  if (st.snap) { lookCur.copy(lookGoal); st.snap = false; }
  cam.lookAt(lookCur);
  cam.rotateZ(st.roll * (mode === 2 ? .9 : .25));
  if (st.crash > 0) { cam.position.x += (Math.random() - .5) * .8; cam.position.y += (Math.random() - .5) * .6; }
  if (kmh > 180 || st.nitroOn) { const sh_ = (st.nitroOn ? .05 : .02) * Math.min(1, kmh / 260); cam.position.x += (Math.random() - .5) * sh_; cam.position.y += (Math.random() - .5) * sh_; }
  const fovT = (mode === 2 ? 74 : 65) + Math.max(0, st.v) * .2 + (st.nitroOn ? 12 : 0);
  cam.fov += (fovT - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix();
  sky.position.copy(cam.position); stars.position.copy(cam.position);
  clouds.position.set(cam.position.x, cam.position.y + 420, cam.position.z); clouds.rotation.z += dt * .004;
  lightFollow(bike.position.x, hy, bike.position.z);
  /* rain & speed lines */
  const cv = _v.copy(cam.position).sub(lastCam).divideScalar(Math.max(dt, 1e-3)); lastCam.copy(cam.position);
  if (rainObj.visible) rainStep(dt, cv.x, cv.z);
  speedLineStep(dt, clamp((kmh - 170) / 110, 0, 1) * .7 + (st.nitroOn ? .5 : 0));
  /* post FX */
  FXU.blur += ((st.nitroOn ? .32 : clamp((kmh - 200) / 300, 0, .12)) - FXU.blur) * Math.min(1, dt * 5);
  FXU.ca += ((st.nitroOn ? .012 : clamp((kmh - 180) / 8000, 0, .006)) - FXU.ca) * Math.min(1, dt * 5);
  FXU.flash *= Math.exp(-dt * 6);
  if (finalPass) {
    const u = finalPass.uniforms;
    u.uBlur.value = FXU.blur; u.uCA.value = FXU.ca; u.uFlash.value = FXU.flash; u.uTime.value = t; u.uTint.value.copy(FXU.tint);
    u.uVig.value = .38 + FXU.blur * .6 + (st.crash > 0 ? .4 : 0);
  }
  /* HUD */
  gaugeT -= dt; if (gaugeT < 0) { gaugeT = 1 / 40; drawGauge(kmh); }
  radarT -= dt; if (radarT < 0 && !$('rmap').classList.contains('min')) { radarT = 1 / 30; drawRadar({ x: bike.position.x, z: bike.position.z }, [fwdx, fwdz]); }
  if (st.map && ((st.fm = (st.fm || 0) + 1) % 10 === 0)) drawBig();
  engine(dt);
  if (!st.up && !st.map) {
    PD.forEach(o => {
      const q = o.g;
      if (cd(o.s, st.s) > 120) { q.visible = false; return; }
      q.visible = true;
      o.s = mod(o.s + o.dir * o.sp * dt);
      if (!walkable(o.s)) { o.dir *= -1; o.s = mod(o.s + o.dir * 3); }
      o.ph += o.sp * dt * 4.5;
      const pp = P(o.s);
      q.position.set(pp.x + pp.nx * o.off, pp.y + .15 + Math.abs(Math.sin(o.ph)) * .03, pp.z + pp.nz * o.off);
      q.rotation.y = -pp.th + (o.dir > 0 ? 0 : Math.PI);
      const u = q.userData, sw = Math.sin(o.ph) * .6;
      u.l[0].rotation.x = sw; u.l[1].rotation.x = -sw; u.a[0].rotation.x = -sw * .8; u.a[1].rotation.x = sw * .8;
    });
    HOST.forEach((q, i) => { q.userData.a[1].rotation.z = 2.6 + Math.sin(t * 6 + i) * .35; });
  }
  renderFrame();
}

addEventListener('resize', () => {
  R.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); fxResize();
  if (st.map) { sizeBig(); drawBig(); }
});
/* draggable radar panel + stop list */
{
  const rm = $('rmap');
  let dr = null;
  function place(x, y) {
    x = Math.max(0, Math.min(innerWidth - rm.offsetWidth, x)); y = Math.max(0, Math.min(innerHeight - rm.offsetHeight, y));
    rm.style.left = x + 'px'; rm.style.top = y + 'px'; rm.style.right = 'auto';
  }
  const v = store.get('rmpos', null); if (v) place(v[0], v[1]);
  rm.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    const r = rm.getBoundingClientRect(); dr = { x: e.clientX - r.left, y: e.clientY - r.top };
    rm.setPointerCapture(e.pointerId); rm.classList.add('drag'); e.preventDefault();
  });
  rm.addEventListener('pointermove', e => { if (dr) place(e.clientX - dr.x, e.clientY - dr.y); });
  const end = () => { if (!dr) return; dr = null; rm.classList.remove('drag'); const r = rm.getBoundingClientRect(); store.set('rmpos', [r.left, r.top]); };
  rm.addEventListener('pointerup', end); rm.addEventListener('pointercancel', end);
  rm.addEventListener('dblclick', () => { rm.style.left = rm.style.top = rm.style.right = ''; store.set('rmpos', null); });
  $('mmin').onclick = () => { rm.classList.toggle('min'); $('mmin').textContent = rm.classList.contains('min') ? '+' : '–'; };
  $('mlist').onclick = () => {
    const sl = $('slist'), open = sl.hidden;
    sl.hidden = !open; $('mlist').textContent = 'STOPS ' + (open ? '▴' : '▾'); $('mlist').setAttribute('aria-expanded', open);
    if (open) STOPS.forEach(s => { s.li.querySelector('.ds').textContent = Math.round(mod(s.s - st.s)) + ' m'; });
    requestAnimationFrame(() => { if (rm.style.left) place(parseFloat(rm.style.left), parseFloat(rm.style.top)); });
  };
  $('mbig').onclick = () => toggleMap(true);
  addEventListener('resize', () => { if (rm.style.left) place(parseFloat(rm.style.left), parseFloat(rm.style.top)); });
}

trafficStep(0);
addXP(0);
$('loading').classList.add('hid');
frame();
