/* Where aeroplanes are solid, and the momentum law of their engines: node tests/plane-solid.cjs */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert'); vm.runInThisContext('var Tunnel = {}');
for (const f of ['plane', 'lattice', 'plane-shape', 'plane-design', 'plane-solid', 'models-planes']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../index_files', f + '.js'), 'utf8'), { filename: f });
const P = vm.runInThisContext('Plane'), { planes } = vm.runInThisContext('Tunnel.MODELS'), level = { angle: 3, ailerons: 0, elevator: 0, rudder: 0 }; let worst = 0;
for (const row of [null, ...planes.filter((_, i) => i % 9 === 0)]) {
  P.design(row); const name = row ? row[0] : 'own', wing = P.surfaces.find((s) => s.name === 'wing' && s.side > 0), mid = wing.root.map((v, i) => (v + wing.tip[i]) / 2);
  assert(P.distance([mid[0] + 0.3 * mid[3], mid[1], mid[2]]) < 0.02, name + ': inside the wing'); assert(P.distance([(P.BODY[0][0] + P.BODY.at(-1)[0]) / 2, 0, 0]) < 0, name + ': inside the body'); assert(P.distance([mid[0], mid[1], mid[2] + 3]) > 0.5, name + ': clear air above'); assert(P.distance([P.BODY[0][0] - 2, 0, 0]) > 1.5, name + ': clear air ahead');
  const engines = P.engines(), said = row ? +row[13][0] : 1; assert(engines.length >= Math.min(said, 6) || said === 0, `${name}: ${engines.length} engines drawn, ${said} published`);
  /* Newton: thrust must equal the air passing each second times what it gains, far behind the disc. */
  const drag = new P.Lattice(P.panels()).solve(level).drag; for (const times of [0.5, 1, 3]) { const jets = P.jets(drag, times), got = jets.reduce((s, { r, gain }) => s + 2 * Math.PI * r * r * (1 + gain / 2) * gain, 0), want = times * (drag + P.roughDrag()) * P.AREA; worst = Math.max(worst, Math.abs(got / want - 1)); }
  assert(P.jets(drag, 0).every((j) => j.gain === 0), name + ': no thrust, no stream');
}
assert(worst < 1e-9, 'thrust ' + worst);
/* The stream neither makes nor loses air: what flows out of a small box flows in. */
const jets = [{ at: [0, 0, 0], r: 1, gain: 0.6 }], v = (x, y, z) => P.blow([1, 0, 0], [x, y, z], jets), H = 1e-3; for (const [x, y, z] of [[-1, 0.2, 0.3], [0, 0.3, 0.1], [2, 0.4, -0.2], [-0.5, 1.6, 0.4], [1, 0, 2]]) { const div = (v(x + H, y, z)[0] - v(x - H, y, z)[0] + v(x, y + H, z)[1] - v(x, y - H, z)[1] + v(x, y, z + H)[2] - v(x, y, z - H)[2]) / (2 * H); assert(Math.abs(div) < 2e-3, `air made at ${[x, y, z]}: ${div}`); }
assert(Math.abs(v(40, 0, 0)[0] - 1.6) < 0.001 && Math.abs(v(0, 0, 0)[0] - 1.3) < 1e-9 && Math.abs(v(-40, 0, 0)[0] - 1) < 0.001, 'half the gain at the disc'); console.log('plane-solid ok: thrust balances to', worst.toExponential(1));
