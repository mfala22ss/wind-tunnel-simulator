/* Checks the 3D solver against flows with exact answers and against measured drag. node tests/air3.cjs exact|speed|ball|block|egg [boxes across] */
const Tunnel = require('./load.cjs')('base', 'pressure3', 'air3'), [, , part = 'exact', extra] = process.argv, even = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
let bad = 0; const check = (name, ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${text}`); };
/* A mildly stretched list, mirrored about its middle. */
const uneven = (L, n) => even(0, 1, n).map((t) => L * (t - (0.25 * Math.sin(4 * Math.PI * t)) / (4 * Math.PI)));

if (part === 'exact') {
  /* Taylor-Green vortices in a closed box, one test for each pair of directions: they keep their shape and fade as exp(-2 nu t). */
  const nu = 0.05, END = 1; for (const small of [false, true]) for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) for (const lay of [even.bind(null, 0), (L, n) => uneven(L, n)]) {
    const errors = [16, 32].map((n) => {
      const list = [0, 1, 2].map((d) => (d === a || d === b ? (lay.length === 2 && lay.name !== 'bound even' ? lay(Math.PI, n) : even(0, Math.PI, n)) : even(0, 1, 4))), dt = 0.4 / n, air = new Tunnel.Air3({ x: list[0], y: list[1], z: list[2], viscosity: nu, eddy: 0, upwind: 1, dt, road: null, closed: true, small });
      const each = (f) => { for (let d = 0; d < 3; d++) for (let k = 0; k < air.ax[2].n; k++) for (let j = 0; j < air.ax[1].n; j++) for (let i = 0; i < air.ax[0].n; i++) { const m = [i + 2, j + 2, k + 2], at = m.map((v, e) => (e === d ? air.ax[e].face[v] : air.ax[e].mid[v])); f(d, air.at(i, j, k), at); } }, exact = (d, at, t) => (d === a ? Math.sin(at[a]) * Math.cos(at[b]) : d === b ? -Math.cos(at[a]) * Math.sin(at[b]) : 0) * Math.exp(-2 * nu * t);
      each((d, c, at) => { air.vel[d][c] = exact(d, at, 0); }); air.project(); air.p.fill(0); const steps = Math.round(END / dt); for (let s = 0; s < steps; s++) air.step();
      let sum = 0, count = 0; each((d, c, at) => { sum += (air.vel[d][c] - exact(d, at, air.time)) ** 2; count++; }); air.lost = air.leak(); return { error: Math.sqrt(sum / count), leak: air.lost };
    });
    const order = Math.log2(errors[0].error / errors[1].error); check(`fading vortices in directions ${a}${b}, ${lay.name === 'bound even' ? 'even' : 'uneven'} boxes, ${small ? 7 : 16} digits`, (order > 1.8 || errors[1].error < 2e-5) && errors[1].error < 5e-4 && errors[1].leak < (small ? 1e-4 : 1e-10), `error ${errors.map((e) => e.error.toExponential(2)).join(' then ')}, order ${order.toFixed(2)}, air lost ${errors[1].leak.toExponential(1)}`);
  }
}
if (part === 'exact') {
  /* Every term by itself, against calculus, in a flow that uses all three directions at once. */
  const { sin, cos, sqrt } = Math, nu = 0.03, eddy = 0.8, U = [(x, y, z) => sin(x) * cos(y) * cos(z), (x, y, z) => cos(x) * sin(y) * cos(z), (x, y, z) => -2 * cos(x) * cos(y) * sin(z)], h = 1e-3;
  const slope = (f, e) => (...q) => { const a = [...q], b = [...q]; a[e] += h; b[e] -= h; return (f(...a) - f(...b)) / (2 * h); }, G = U.map((f) => [0, 1, 2].map((e) => slope(f, e)));
  const cases = { 'carried by the air': [1, 0, 0, (d) => (...q) => -[0, 1, 2].reduce((s, e) => s + U[e](...q) * G[d][e](...q), 0)], 'plain viscosity': [0, 1, 0, (d) => (...q) => -3 * nu * U[d](...q)],
    'viscosity with eddies': [0, 1, eddy, (d, box) => { const thick = (...q) => { let s = 0; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) s += 0.5 * (G[i][j](...q) + G[j][i](...q)) ** 2; return nu + (eddy * box) ** 2 * sqrt(s); }; const pull = (e) => (...q) => thick(...q) * (G[d][e](...q) + G[e][d](...q)); return (...q) => [0, 1, 2].reduce((s, e) => s + slope(pull(e), e)(...q), 0); }] };
  for (const [name, [carry, rub, model, want]] of Object.entries(cases)) {
    const errors = [16, 32].map((n) => {
      const list = () => (model ? even(0, Math.PI, n) : uneven(Math.PI, n)), air = new Tunnel.Air3({ x: list(), y: list(), z: list(), viscosity: nu, eddy: model, upwind: 1, road: null, closed: true }), out = air.rate, place = (d, i, j, k) => [i, j, k].map((v, e) => (e === d ? air.ax[e].face[v + 2] : air.ax[e].mid[v + 2]));
      const inside = (f) => { for (let d = 0; d < 3; d++) for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) f(d, [i, j, k], air.at(i, j, k)); };
      inside((d, m, c) => { air.vel[d][c] = U[d](...place(d, ...m)); }); air.rates(out, carry, rub); const fixed = Math.PI / 12; let sum = 0, count = 0, big = 0;
      inside((d, m, c) => { if (m.some((v) => v < n / 6 || v > n - n / 6)) return; const w = want(d, Math.PI / n)(...place(d, ...m)); sum += (out[d][c] - w) ** 2; big += w * w; count++; }); return Math.sqrt(sum / big);
    });
    const order = Math.log2(errors[0] / errors[1]); check(`term: ${name}`, order > 1.8 && errors[1] < 0.02, `off by ${errors.map((e) => (100 * e).toFixed(2) + '%').join(' then ')}, order ${order.toFixed(2)}`);
  }
}
/* A ball and a cube held in a wide stream. Drag from the momentum the solid takes, and again from the momentum missing behind it. */
if (['ball', 'block', 'egg'].includes(part)) {
  const fine = +extra || 14, ball = part === 'ball', near = 1 / fine, grow = (from, to) => { const out = []; let x = from, h = near; while (x < to) { h *= 1.09; x += h; out.push(x); } return out; };
  const core = (a, b) => even(a, b, Math.round((b - a) * fine)), x = [...grow(1.1, 5).map((v) => -v).reverse(), ...core(-1.1, 2), ...grow(2, 11)], side = grow(1, 5), y = [...side.map((v) => -v).reverse(), ...core(-1, 1), ...side];
  const air = new Tunnel.Air3({ x, y, z: y, viscosity: ball ? 0.01 : 1e-5, dt: 0.35 / fine, road: null, slide: part === 'egg', eddy: ball ? 0 : +(process.env.EDDY ?? 0.11), upwind: +(process.env.UP ?? 1), wind: (t) => 1 - Math.exp(-3 * t) });
  const solid = part === 'egg' ? (x, y, z) => { const k = Math.hypot(x, 2 * y, 2 * z), g = Math.hypot(x, 4 * y, 4 * z); return k < 1e-6 ? -0.5 : (k * (k - 1)) / g; } : ball ? (x, y, z) => Math.hypot(x, y, z) - 0.5 : (x, y, z) => { const a = Math.abs(x) - 0.5, b = Math.abs(y) - 0.5, c = Math.abs(z) - 0.5; return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c)); }; air.setSolid(solid);
  const area = part !== 'block' ? Math.PI / 4 : 1, END = ball ? 14 : 30, FROM = ball ? 12 : 14; let sum = 0, n = 0, wake = 0; const halves = [0, 0], counts = [0, 0]; const t = performance.now(); let seed = 1; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
  while (air.time < END) { if (!ball && air.time < 3) for (let c = 0; c < air.size; c++) air.vel[1][c] += 0.02 * chance(); air.step(); if (air.time > FROM) { sum += air.force[0]; n++; const h = air.time > (FROM + END) / 2 ? 1 : 0; halves[h] += air.force[0]; counts[h]++; if (n % 5 === 0) wake += balance(air); } }
  const cd = (2 * sum) / n / area, cw = (2 * wake) / Math.floor(n / 5) / area; console.log(`${part}: ${air.ax.map((a) => a.n).join('x')}, ${fine} boxes across, drag coefficient ${cd.toFixed(3)} (first half ${((2 * halves[0]) / counts[0] / area).toFixed(3)}, second ${((2 * halves[1]) / counts[1] / area).toFixed(3)}), from the air around it ${cw.toFixed(3)}, ${((performance.now() - t) / 1000).toFixed(0)} s, leak ${air.leak().toExponential(1)}`);
}
/* Momentum and pressure in through the front of a big box around the body, less what leaves; friction on the box is tiny and left out. Assumes a steady average. */
function balance(air) {
  const [X, Y, Z] = air.ax, [u, v, w] = air.vel, [, sy, sz] = air.stride, find = (a, v) => { let i = 2; while (a.face[i] < v) i++; return i; }, a = find(X, -3), b = find(X, 5); let sum = 0;
  for (let k = 2; k < 2 + Z.n; k++) for (let j = 2; j < 2 + Y.n; j++) { const s = Y.wide[j] * Z.wide[k], r = j * sy + k * sz; for (const [i, sign] of [[a, 1], [b, -1]]) sum += sign * s * (u[r + i] ** 2 + (air.p[r + i] + air.p[r + i - 1]) / 2); }
  return sum;
}
if (part === 'speed') {
  const [nx, ny, nz] = (extra || '104x48x28').split('x').map(Number), air = new Tunnel.Air3({ x: even(-4, 12, nx), y: even(-3, 3, ny), z: even(0, 4, nz) }); air.setSolid((x, y, z) => Math.max(Math.abs(x) - 1, Math.abs(y) - 0.8, Math.abs(z - 0.8) - 0.6));
  for (let i = 0; i < 40; i++) air.step(); let t = performance.now(); for (let i = 0; i < 100; i++) air.step(); t = (performance.now() - t) / 100; const r = air.right; let q = performance.now(); for (let i = 0; i < 100; i++) air.poisson.solve(r); q = (performance.now() - q) / 100; console.log(`${nx * ny * nz} boxes: ${t.toFixed(1)} ms a step, of which pressure ${q.toFixed(1)}; fastest ${air.fastest().toFixed(2)}, leak ${air.leak().toExponential(1)}`);
}
module.exports = { Tunnel, check, even };
if (['exact'].includes(part)) process.exitCode = bad ? 1 : 0;
