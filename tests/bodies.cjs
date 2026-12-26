/* The flapping wing. node tests/bodies.cjs <part> [flap: cruise, lazy, sprint, stiff]
   heave: small up and down motion against Theodorsen's exact thin-wing theory. flap: a hard beat pushes the wing forward. */
const T = require('./load.cjs')('base', 'mesher', 'linear', 'flow', 'bodies'), assert = require('assert'), [, , part] = process.argv, mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, clock = performance.now();
const mesh = (m) => { let least = 1e9; const { x, y, triangles: t } = m; for (let k = 0; k < t.length; k += 3) { const [a, b, c] = [t[k], t[k + 1], t[k + 2]], d = (p, q) => Math.hypot(x[p] - x[q], y[p] - y[q]), area = (x[b] - x[a]) * (y[c] - y[a]) - (y[b] - y[a]) * (x[c] - x[a]); least = Math.min(least, (area * 2 * Math.sqrt(3)) / (d(a, b) ** 2 + d(b, c) ** 2 + d(c, a) ** 2)); } assert(least > 0.15, 'poor triangle ' + least); return least; };
const parts = {
  heave() {
    const m = T.finMesh(); mesh(m); const [height, rate] = [0.1, 0.1], f = new T.Flow(m, { viscosity: 2e-6 }), k = 2 * Math.PI * rate, lift = [], phase = []; f.beat = { height, rate, twist: 0 };
    for (let n = 0; n < 1100; n++) { f.step(); if (n > 560) { lift.push(f.forces().lift); phase.push(f.beatNow.phase); } }
    let c = 0, s = 0; const turns = Math.floor((phase.at(-1) - phase[0]) / 2 / Math.PI), n = phase.findIndex((p) => p > phase[0] + 2 * Math.PI * turns), N = n < 0 ? phase.length : n; for (let i = 0; i < N; i++) { c += (2 / N) * lift[i] * Math.cos(phase[i]); s += (2 / N) * lift[i] * Math.sin(phase[i]); }
    /* half chord 1, speed 1: L = -pi h'' - 2 pi C(k) h', with C the Theodorsen function (Jones's two-pole form, within about 1%) */
    const pole = (a, b) => { const q = k * k + b * b; return [(a * k * k) / q, (a * k * b) / q]; }, [r1, i1] = pole(0.165, 0.0455), [r2, i2] = pole(0.335, 0.3), F = 1 - r1 - r2, G = -i1 - i2, H = height, wantC = -2 * Math.PI * H * k * F, wantS = Math.PI * H * k * k + 2 * Math.PI * H * k * G, got = Math.hypot(c, s), want = Math.hypot(wantC, wantS), lag = ((Math.atan2(s, c) - Math.atan2(wantS, wantC)) * 180) / Math.PI;
    console.log(`heave at k ${k.toFixed(2)}: lift swing ${got.toFixed(3)}, thin-wing theory ${want.toFixed(3)} (${((100 * got) / want - 100).toFixed(1)}%), timing off by ${lag.toFixed(1)} degrees`); assert(Math.abs(got / want - 1) < 0.1 && Math.abs(lag) < 6);
  },
  flap() {
    const thrust = (height, rate, twist) => { const f = new T.Flow(T.finMesh(), { viscosity: 2e-6 }), l = [], u = []; f.beat = { height, rate, twist }; const every = 1 / rate / T.STEP, t0 = performance.now(), steps = Math.round(5 * every); for (let n = 0; n < steps; n++) { f.step(); if (n >= steps - Math.round(2 * every)) { const q = f.forces(); l.push(-q.drag); u.push(q.lift); } } console.log(`flap ${height} ${rate} ${twist}: mean thrust coefficient ${mean(l).toFixed(3)}, mean lift ${mean(u).toFixed(3)}, ${f.mesh.nodeCount} nodes, ${((performance.now() - t0) / steps).toFixed(1)} ms/step, capped ${f.limited || 0}`); return mean(l); };
    const each = { cruise: () => assert(thrust(0.8, 0.16, 20) > 0.2), lazy: () => assert(thrust(0.8, 0.05, 20) < -0.03), sprint: () => assert(thrust(1.2, 0.25, 30) > 1.5), stiff: () => assert(Number.isFinite(thrust(0.8, 0.16, 0))) }; each[process.argv[3] || 'cruise']();
  },
};
parts[part](); console.log(`${part} ok in ${((performance.now() - clock) / 1000).toFixed(0)} s`);
