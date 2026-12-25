/* Runs the wing at each recorded setting, one process per setting, and compares lift and drag with the original.
   node tests/compare.cjs            all settings
   node tests/compare.cjs 12 0       one setting, prints the history */
const { spawn } = require('child_process');
const reference = require('./reference.json');
const STEPS = 1000;

function runOne(angle, flap) {
  const Tunnel = require('./load.cjs')('wing', 'mesher', 'linear', 'flow');
  const flow = new Tunnel.Flow(Tunnel.wingMesh(flap), { angle });
  const lift = [], drag = [], start = performance.now();
  for (let step = 0; step < STEPS; step++) {
    flow.step();
    const force = flow.forces();
    lift.push(force.lift); drag.push(force.pressureDrag);
  }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const range = (list) => [Math.min(...list), Math.max(...list)];
  const late = (list) => list.slice(-300), settled = (list) => list.slice(150);
  return { angle, flap, lift: mean(late(lift)), drag: mean(late(drag)), liftRange: range(settled(lift)), dragRange: range(settled(drag)),
    nodes: flow.mesh.nodeCount, msPerStep: (performance.now() - start) / STEPS, history: lift.filter((_, i) => i % 100 === 99).map((v, k) => [+v.toFixed(2), +drag[k * 100 + 99].toFixed(3)]) };
}

if (process.argv[2] !== undefined) {
  console.log(JSON.stringify(runOne(+process.argv[2], +process.argv[3] || 0)));
} else {
  const cases = [...reference.steady, ...reference.stalled];
  const run = (item) => new Promise((done) => {
    let out = '', err = '';
    const child = spawn(process.execPath, [__filename, item.angle, item.flap]);
    child.stdout.on('data', (d) => (out += d)); child.stderr.on('data', (d) => (err += d));
    child.on('close', () => { try { done([item, JSON.parse(out)]); } catch { done([item, null, err.slice(0, 600)]); } });
  });
  Promise.all(cases.map(run)).then((results) => {
    let failed = 0;
    for (const [item, got, err] of results) {
      if (!got) { failed++; console.log(`FAIL ${item.angle}/${item.flap} did not run: ${err}`); continue; }
      let ok;
      const f = (v) => v.toFixed(3);
      if (Array.isArray(item.lift)) {
        const overlaps = (a, b) => got[a][0] < b[1] && got[a][1] > b[0], within = (v, b) => v > b[0] && v < b[1];
        ok = overlaps('liftRange', item.lift) && within(got.lift, item.lift) && within(got.drag, item.drag);
        console.log(`${ok ? 'pass' : 'FAIL'} ${item.angle}/${item.flap} lift ${f(got.lift)} range ${got.liftRange.map(f)} (original ${item.lift}) drag ${f(got.drag)} range ${got.dragRange.map(f)} (original ${item.drag}) ${got.msPerStep.toFixed(1)} ms/step`);
      } else {
        const off = (a, b) => (a - b) / b;
        ok = Math.abs(got.lift - item.lift) < Math.max(reference.tolerance.lift * Math.abs(item.lift), reference.tolerance.liftFloor) && Math.abs(off(got.drag, item.drag)) < reference.tolerance.drag;
        console.log(`${ok ? 'pass' : 'FAIL'} ${item.angle}/${item.flap} lift ${f(got.lift)} (original ${item.lift}, ${(100 * off(got.lift, item.lift)).toFixed(0)}%) drag ${got.drag.toFixed(4)} (original ${item.drag}, ${(100 * off(got.drag, item.drag)).toFixed(0)}%) ${got.nodes} nodes ${got.msPerStep.toFixed(1)} ms/step`);
      }
      if (!ok) failed++;
    }
    console.log(failed ? `${failed} of ${results.length} FAILED` : 'all match'); process.exit(failed ? 1 : 0);
  });
}
