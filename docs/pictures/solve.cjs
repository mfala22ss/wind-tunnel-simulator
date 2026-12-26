/* Runs the page's own solvers and keeps what they find on an even grid, so that a picture can follow the air through it. */
const path = require('path'), Tunnel = require(path.join(__dirname, '../../tests/load.cjs'))('base', 'mesher', 'linear', 'flow', 'bodies', 'locate', 'exact', 'terms', 'shape3', 'road-styles', 'road-traced', 'road-faces', 'road-design', 'net3', 'pressure3', 'air3', 'weather', 'engine', 'movers', 'road3', 'road-engine', 'gas-laws', 'gas', 'gas-shapes', 'fluid', 'more-gas', 'more-exact', 'more-fluid');
const COLUMNS = 200;

/* One moment of a flow on an even grid over view = [left, right, bottom, top]. NaN where there is no air. */
function sheet(state, triangles, view, colour) {
  const [left, right, low, high] = view, h = (right - left) / COLUMNS, nx = COLUMNS + 1, ny = Math.round((high - low) / h) + 1, u = new Float32Array(nx * ny).fill(NaN), v = u.slice(), c = u.slice(), { x, y } = state, tint = state[colour];
  for (let t = 0; t < triangles.length; t += 3) {
    const [a, b, d] = [triangles[t], triangles[t + 1], triangles[t + 2]], X = [x[a], x[b], x[d]].map((q) => (q - left) / h), Y = [y[a], y[b], y[d]].map((q) => (q - low) / h);
    const i0 = Math.max(0, Math.ceil(Math.min(...X))), i1 = Math.min(nx - 1, Math.floor(Math.max(...X))), j0 = Math.max(0, Math.ceil(Math.min(...Y))), j1 = Math.min(ny - 1, Math.floor(Math.max(...Y))); if (i0 > i1 || j0 > j1) continue;
    const area = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (!area) continue;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const f = ((i - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (j - Y[0])) / area, g = ((X[1] - X[0]) * (j - Y[0]) - (i - X[0]) * (Y[1] - Y[0])) / area, e = 1 - f - g; if (Math.min(e, f, g) < -1e-6) continue;
      const k = j * nx + i; u[k] = e * state.u[a] + f * state.u[b] + g * state.u[d]; v[k] = e * state.v[a] + f * state.v[b] + g * state.v[d]; c[k] = e * tint[a] + f * tint[b] + g * tint[d];
    }
  }
  return { nx, ny, h, left, low, u, v, c };
}

/* A page scene, stepped as the page steps it. next() gives the state after one more step. */
function play(scene, values, detail = 1) {
  let state = null, triangles = null; const engine = new Tunnel.Engine((m) => { if (m.type === 'mesh') triangles = m.triangles; if (m.type === 'state') state = m; if (m.type === 'trouble') throw new Error(`${scene}: the solver lost its way`); });
  engine.handle({ type: 'start', scene, detail, values: { ...values, sky: { ...Tunnel.weather.STANDARD, ...values.sky } } });
  return { engine, next: (steps = 1) => { for (let i = 0; i < steps; i++) engine.advance(); return state; }, look: (view, colour) => sheet(state, triangles, view, colour), get state() { return state; } };
}

/* How many steps one beat of a rhythm lasts: the mean gap between upward crossings of its average. */
function beat(list) {
  const mean = list.reduce((a, b) => a + b, 0) / list.length, at = []; for (let i = 1; i < list.length; i++) if (list[i - 1] < mean && list[i] >= mean) at.push(i - 1 + (mean - list[i - 1]) / (list[i] - list[i - 1]));
  if (at.length < 3) throw new Error('no rhythm found'); return (at.at(-1) - at[0]) / (at.length - 1);
}

const mixed = (a, b, f) => a.map((v, i) => (Number.isNaN(v) ? b[i] : Number.isNaN(b[i]) ? v : v + f * (b[i] - v)));
/* `count` pictures evenly spread over one beat of `period` steps. */
function round(run, view, colour, period, count) {
  const steps = [run.look(view, colour)]; for (let i = 0; i <= Math.ceil(period); i++) { run.next(); steps.push(run.look(view, colour)); }
  return Array.from({ length: count }, (_, k) => { const at = (k * period) / count, i = Math.floor(at), f = at - i, [a, b] = [steps[i], steps[i + 1]]; return { ...a, u: mixed(a.u, b.u, f), v: mixed(a.v, b.v, f), c: mixed(a.c, b.c, f) }; });
}

/* Speed of the air at a place and time, from pictures `gap` apart. repeats: after the last picture comes the first. */
function wind(sheets, gap, repeats) {
  const n = sheets.length, { nx, ny, h, left, low } = sheets[0];
  const read = (list, i, j, a, b) => { let sum = 0, all = 0; for (const [k, w] of [[j * nx + i, (1 - a) * (1 - b)], [j * nx + i + 1, a * (1 - b)], [(j + 1) * nx + i, (1 - a) * b], [(j + 1) * nx + i + 1, a * b]]) if (!Number.isNaN(list[k])) { sum += w * list[k]; all += w; } return all > 0.3 ? sum / all : NaN; };
  return (x, y, t) => {
    const X = Math.max(0, Math.min(nx - 1.001, (x - left) / h)), Y = Math.max(0, Math.min(ny - 1.001, (y - low) / h)), i = Math.floor(X), j = Math.floor(Y), a = X - i, b = Y - j; if (n === 1) return [read(sheets[0].u, i, j, a, b), read(sheets[0].v, i, j, a, b)];
    const T = repeats ? (((t / gap) % n) + n) % n : Math.max(0, Math.min(n - 1.001, t / gap)), k = Math.floor(T) % n, f = T - Math.floor(T), [p, q] = [sheets[k], sheets[(k + 1) % n]]; return ['u', 'v'].map((s) => (1 - f) * read(p[s], i, j, a, b) + f * read(q[s], i, j, a, b));
  };
}

/* Follows one bit of air. Returns its place every `every`, until `long` has passed or stop(x, y) says so; null if it runs into something. keep(x, y) may move it off a skin that the grid is too coarse to follow. */
function follow(air, [x, y], from, { long, every, stop = () => false, small = 0.02, keep = null }) {
  const out = [[x, y]], n = Math.max(1, Math.ceil(every / small)), dt = every / n; let t = from;
  while (t - from < long - 1e-9) {
    for (let i = 0; i < n; i++, t += dt) { const [u, v] = air(x, y, t), [p, q] = air(x + 0.5 * dt * u, y + 0.5 * dt * v, t + 0.5 * dt); if (Number.isNaN(u + v + p + q)) return null; x += dt * p; y += dt * q; if (keep) [x, y] = keep(x, y); }
    out.push([x, y]); if (stop(x, y)) break;
  }
  return out;
}
module.exports = { Tunnel, play, sheet, beat, round, wind, follow };
