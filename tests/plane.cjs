/* The aeroplane's solver against results it was not tuned to, and against itself. */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
for (const f of ['plane', 'lattice']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../index_files', f + '.js'), 'utf8'), { filename: f });
const P = vm.runInThisContext('Plane'), still = { angle: 0, ailerons: 0, elevator: 0, rudder: 0 }, near = (a, b, t, what) => { assert(Math.abs(a - b) <= t, `${what}: ${a} against ${b}`); console.log(`ok ${what}: ${a.toFixed(4)} (expected ${b.toFixed(4)})`); };
const wing = (AR, sweep, across, along) => { const h = AR / 2, back = h * Math.tan(sweep * Math.PI / 180), base = { chordwise: along, spanwise: across, camber: 0, twist: 0, from: 2, to: 2, even: true }; return new P.Lattice(P.panels([{ ...base, side: -1, root: [back, -h, 0, 1], tip: [0, 0, 0, 1] }, { ...base, side: 1, root: [0, 0, 0, 1], tip: [back, h, 0, 1] }]), { area: AR, span: AR, chord: 1, balance: [0, 0, 0] }); };
const slope = (w) => w.solve({ ...still, angle: 0.5 }).lift / (0.5 * Math.PI / 180);
/* A straight piece of vortex: add up the Biot-Savart law in 200,000 small steps and compare. */
{ const p = [0.3, 0.7, -0.4], a = [-1, 0.2, 0.1], b = [1.5, -0.3, 0.6], sum = [0, 0, 0], N = 200000; for (let i = 0; i < N; i++) { const f = (i + 0.5) / N, r = p.map((v, k) => v - a[k] - f * (b[k] - a[k])), d = b.map((v, k) => (v - a[k]) / N), l = Math.hypot(...r) ** 3 * 4 * Math.PI; sum[0] += (d[1] * r[2] - d[2] * r[1]) / l; sum[1] += (d[2] * r[0] - d[0] * r[2]) / l; sum[2] += (d[0] * r[1] - d[1] * r[0]) / l; } const v = [0, 0, 0]; P.segment(v, p, a, b, 1, 0); near(Math.hypot(...v), Math.hypot(...sum), 1e-8, 'vortex piece, formula against adding up'); assert(v.every((c, k) => Math.abs(c - sum[k]) < 1e-8));
  const far = [0, 0, 0], one = [0, 0, 0]; P.segment(far, p, a, [1e6, a[1], a[2]], 1, 0); P.leg(one, p, a, 1, 0); assert(one.every((c, k) => Math.abs(c - far[k]) < 1e-6)); console.log('ok endless leg equals a very long piece'); }
near(slope(wing(5, 45, 4, 1)), 3.443, 0.006, 'swept wing in Bertin and Cummings, lift per radian');
for (const AR of [2, 6]) { const h = 2 * Math.PI * AR / (2 + Math.sqrt(4 + AR * AR)); near(slope(wing(AR, 0, 24, 4)), h, 0.08 * h, `straight wing ${AR} times as long as wide, against Helmbold`); }
near(slope(wing(400, 0, 60, 1)), 2 * Math.PI, 0.1, 'endless wing, 2 pi');
{ const w = wing(8, 0, 30, 4), f = w.solve({ ...still, angle: 5 }), e = f.lift ** 2 / (Math.PI * 8 * f.drag); near(f.nearDrag, f.drag, 0.06 * f.drag, 'induced drag, on the wing against in the wake'); assert(e > 0.9 && e <= 1.0001); console.log('ok no flat wing beats the ideal: efficiency', e.toFixed(3)); }
const all = new P.Lattice(P.panels()), go = (c) => all.solve({ ...still, ...c }), show = (n, f) => console.log(n, Object.entries(f).map(([k, v]) => `${k} ${v.toFixed(4)}`).join('  '));
const a = go({}), b = go({ angle: 4 }), ail = go({ ailerons: 10 }), ele = go({ elevator: 10 }), rud = go({ rudder: 10 }); show('level', a); show('4 deg', b); show('ailerons', ail); show('elevator', ele); show('rudder', rud);
assert(b.lift > a.lift + 0.3 && b.pitch < a.pitch, 'not stable'); assert(Math.abs(a.roll) + Math.abs(a.yaw) + Math.abs(a.side) < 1e-9, 'lopsided');
/* Ailerons change lift only through the square of their angle: the same for left and right, four times as much for twice the angle, while roll simply reverses. */
{ const other = go({ ailerons: -10 }), twice = go({ ailerons: 20 }), grown = (twice.lift - a.lift) / (ail.lift - a.lift); assert(Math.abs(other.lift - ail.lift) < 1e-9 && Math.abs(other.roll + ail.roll) < 1e-9, 'left and right differ'); near(grown, 4, 0.4, 'lift change for twice the aileron'); }
assert(ail.roll > 0.02 && ele.pitch < a.pitch - 0.1 && ele.lift > a.lift && rud.yaw > 0.01);
assert(go({ angle: 4, ailerons: 10 }).yaw < 0, 'adverse yaw missing'); console.log('ok steering: ailerons roll right and drag the nose left, elevator down pitches down, rudder swings right');
const t = performance.now(); go({ angle: 3 }); console.log('plane ok', all.panels.length, 'panels', (performance.now() - t).toFixed(0), 'ms');
