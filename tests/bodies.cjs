/* Moving things. node tests/bodies.cjs <part> [flap: cruise, lazy, sprint, stiff; convoy: gap in metres]
   square: a square bar in fast air, measured drag about 2.1 and rhythm about 0.13 (Lyn and Rodi's experiment, Reynolds number 22,000).
   heave: small up and down motion against Theodorsen's exact thin-wing theory. flap: a hard beat pushes the wing forward.
   car, lorry, racer, convoy: sound meshes, steady running, and the effects each one is there to show. */
const T = require('./load.cjs')('wing', 'mesher', 'linear', 'flow', 'bodies'), assert = require('assert'), [, , part] = process.argv, mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, clock = performance.now();
const mesh = (m) => { let least = 1e9; const { x, y, triangles: t } = m; for (let k = 0; k < t.length; k += 3) { const [a, b, c] = [t[k], t[k + 1], t[k + 2]], d = (p, q) => Math.hypot(x[p] - x[q], y[p] - y[q]), area = (x[b] - x[a]) * (y[c] - y[a]) - (y[b] - y[a]) * (x[c] - x[a]); least = Math.min(least, (area * 2 * Math.sqrt(3)) / (d(a, b) ** 2 + d(b, c) ** 2 + d(c, a) ** 2)); } assert(least > 0.15, 'poor triangle ' + least); return least; };
const run = (name, setting, steps = 900, from = 400) => {
  const m = T.roadMesh(name, setting), quality = mesh(m), f = new T.Flow(m, { ...T.roadOptions(name, 100), buildUp: 75 * T.STEP }), h = T.VEHICLES[name].height, sums = f.bodies.map(() => []), lift = [], t0 = performance.now();
  for (let n = 0; n < steps; n++) { f.step(); if (n >= from) { f.bodies.forEach((b, k) => sums[k].push((2 * f.forces(b).drag) / h)); lift.push((2 * f.forces().lift) / h); } }
  const out = { drag: sums.map(mean), lift: mean(lift), swing: Math.max(...lift) - Math.min(...lift) }; assert(Number.isFinite(out.lift)); console.log(`${name} ${setting}: drag coefficient ${out.drag.map((d) => d.toFixed(3))}, lift ${out.lift.toFixed(3)}, swing ${out.swing.toFixed(2)}, ${m.nodeCount} nodes, worst triangle ${quality.toFixed(2)}, ${((performance.now() - t0) / steps).toFixed(1)} ms/step, capped ${f.limited || 0}`); return out;
};
const parts = {
  square() {
    const side = Array.from({ length: 50 }, (_, i) => -0.5 + i / 50), points = [...side.map((s) => [s, -0.5]), ...side.map((s) => [0.5, s]), ...side.map((s) => [-s, 0.5]), ...side.map((s) => [-0.5, -s])], corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    const m = T.mesh([{ points, corners }], T.BOX, { bodySize: () => 0.05, fieldSize: (x, y, near) => Math.min(x > 0 ? 0.09 + 0.014 * x + 0.12 * Math.max(0, Math.abs(y) - 1.4 - 0.05 * x) : 9, 0.06 + 0.16 * near), largest: 0.9 });
    m.boxy = true; const f = new T.Flow(m, { slip: false, viscosity: 1 / 22000 }), lift = [], drag = []; for (let n = 0; n < 2600; n++) { f.step(); if (n > 1000) { const q = f.forces(); lift.push(2 * q.lift); drag.push(2 * q.drag); } }
    const ups = []; for (let i = 1; i < lift.length; i++) if (lift[i - 1] < 0 && lift[i] >= 0) ups.push(i); const St = (ups.length - 1) / ((ups.at(-1) - ups[0]) * T.STEP); console.log(`square bar: drag coefficient ${mean(drag).toFixed(2)} (measured about 2.1), rhythm ${St.toFixed(3)} (about 0.13), ${m.nodeCount} nodes`);
    assert(Math.abs(mean(drag) - 2.1) < 0.3 && Math.abs(St - 0.13) < 0.025);
  },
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
  car() { assert(run('car', 0).drag[0] < 0.4); },
  lorry() { const plain = run('lorry', 0), fitted = run('lorry', 1); assert(fitted.drag[0] < 0.9 * plain.drag[0], 'the fairing must cut drag'); },
  racer() { const flat = run('racer', 0), steep = run('racer', 24), total = (r) => r.drag.reduce((a, b) => a + b, 0); assert(flat.lift < -1 && steep.lift < 1.2 * flat.lift && total(steep) > 1.2 * total(flat), 'more wing must mean more push and more drag'); },
  convoy() { const gap = +(process.argv[3] || 1.5), [front, rear] = run('convoy', gap, 1600, 600).drag; assert(rear < (gap < 3 ? 0.2 : 0.5) * front, 'the rear van must be sheltered'); },
};
parts[part](); console.log(`${part} ok in ${((performance.now() - clock) / 1000).toFixed(0)} s`);
