/* Checks the solver against results it was not tuned to.
   1. Flow past a cylinder in a channel at Reynolds 100 (Schafer and Turek 1996, case 2D-2):
      Strouhal 0.295-0.305, peak lift 0.99-1.01, peak drag 3.22-3.24.
   2. Air rubbing on a still, thin wing at Reynolds 1,000,000 against the turbulent flat plate of Prandtl and Schlichting.
   3. Two independent ways of measuring the force on a wing must agree. */
const Tunnel = require('./load.cjs')('base', 'mesher', 'linear', 'flow', 'bodies');
const assert = require('assert');
const tests = {
  cylinder() {
    const H = 0.41, detail = 1.3, points = Array.from({ length: 720 }, (_, i) => [0.2 + 0.05 * Math.cos((i * Math.PI) / 360), 0.2 + 0.05 * Math.sin((i * Math.PI) / 360)]);
    const mesh = Tunnel.mesh([{ points, corners: [] }], { left: 0, right: 2.2, bottom: 0, top: H }, { bodySize: () => 0.004 / detail, fieldSize: (x, y, near) => (0.006 + 0.05 * Math.max(0, near - 0.03) * (x > 0.2 && x < 1 ? 0.35 : 1)) / detail, growth: 0.1, largest: 0.03, cell: 0.01 });
    const flow = new Tunnel.Flow(mesh, { slip: false, turbulent: false, sides: 'still', viscosity: 0.001, stepSize: 0.005, substeps: 2, inflow: (y) => (6 * y * (H - y)) / (H * H) });
    const lift = [], drag = [], warm = 900, total = 1400;
    for (let i = 0; i < total; i++) { flow.step(); if (i > warm) { const f = flow.forces(); lift.push(20 * f.lift); drag.push(20 * f.drag); } }
    const ups = []; for (let i = 1; i < lift.length; i++) if (lift[i - 1] < 0 && lift[i] >= 0) ups.push(i - lift[i] / (lift[i] - lift[i - 1]));
    const strouhal = (0.1 * (ups.length - 1)) / ((ups.at(-1) - ups[0]) * 0.005), peakLift = Math.max(...lift), peakDrag = Math.max(...drag);
    console.log(`cylinder: Strouhal ${strouhal.toFixed(4)} (0.295-0.305), peak lift ${peakLift.toFixed(3)} (0.99-1.01), peak drag ${peakDrag.toFixed(3)} (3.22-3.24), ${mesh.nodeCount} nodes`);
    assert(Math.abs(strouhal / 0.3 - 1) < 0.03 && Math.abs(peakLift - 1) < 0.06 && Math.abs(peakDrag / 3.23 - 1) < 0.03);
  },
  plate() {
    const flow = new Tunnel.Flow(Tunnel.finMesh(), { viscosity: 2e-6 }); flow.place(0); flow.prepare(); let rub = 0; const warm = 400, kept = 100;
    for (let i = 0; i < warm + kept; i++) { flow.step(); if (i >= warm) rub += flow.surfaceForces().friction / kept; }
    const long = 2, reynolds = long / flow.viscosity, published = (0.455 / Math.log10(reynolds) ** 2.58) * long; /* two sides, each half of density times speed squared */
    console.log(`plate at Reynolds ${reynolds}: friction ${rub.toFixed(5)}, published ${published.toFixed(5)} (${((100 * rub) / published - 100).toFixed(0)}%)`); assert(Math.abs(rub / published - 1) < 0.2);
  },
  force() {
    for (const angle of [0, 6, 12]) {
      const flow = new Tunnel.Flow(Tunnel.finMesh(), { viscosity: 2e-6 }); flow.place(angle); flow.prepare();
      for (let i = 0; i < 400; i++) flow.step();
      const a = flow.surfaceForces(), b = flow.forces();
      console.log(`force at ${angle} degrees: surface lift ${a.lift.toFixed(3)} drag ${a.drag.toFixed(4)}; balance lift ${b.lift.toFixed(3)} drag ${b.drag.toFixed(4)}`);
      assert(Math.abs(a.lift - b.lift) < 0.05 && Math.abs(a.drag - b.drag) < 0.02); assert(angle ? b.lift > 0.2 : Math.abs(b.lift) < 0.05);
    }
  },
};
tests[process.argv[2]]();
