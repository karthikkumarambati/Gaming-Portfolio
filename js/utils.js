/* Utilities: DOM helper, maths, colours, local storage, time formatting, noise */
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hex = n => '#' + n.toString(16).padStart(6, '0');
const rnd = a => a[(Math.random() * a.length) | 0];
const rr = (a, b) => a + Math.random() * (b - a);

/* Small wrapper around localStorage (fails silently in private mode / file://) */
const store = {
  get(k, d) { try { const v = localStorage.getItem('ncr_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ncr_' + k, JSON.stringify(v)); } catch (e) {} }
};

/* 83.456 s -> "1:23.45" */
function fmtT(t) {
  if (t == null || !isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
}

/* Seeded value noise + fractal noise, used to paint procedural textures */
function makeNoise(seed) {
  let s = seed || 1;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const G = 256, g = new Float32Array(G * G);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (x, y) => g[((y & 255) * G) + (x & 255)];
  const n = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), u), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u), v);
  };
  /* fbm that tiles on a period of p cells */
  const fbm = (x, y, oct, p) => {
    let a = 0, amp = .5, f = 1;
    for (let o = 0; o < oct; o++) {
      const P = p * f, X = x * f, Y = y * f;
      const xi = Math.floor(X), yi = Math.floor(Y), xf = X - xi, yf = Y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const w = (i, j) => at(((i % P) + P) % P, ((j % P) + P) % P);
      a += amp * lerp(lerp(w(xi, yi), w(xi + 1, yi), u), lerp(w(xi, yi + 1), w(xi + 1, yi + 1), u), v);
      amp *= .5; f *= 2;
    }
    return a;
  };
  return { n, fbm, r };
}
const NZ = makeNoise(1337);
