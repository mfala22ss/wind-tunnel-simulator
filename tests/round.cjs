/* Cylinder in open air against published results it was not tuned to. node tests/round.cjs <Reynolds> [spin]
   Rhythm: St = -3.3265/Re + 0.1816 + 0.00016 Re (Williamson, laminar shedding, Re 50 to 180). */
const Tunnel = require('./load.cjs')('base', 'mesher', 'linear', 'flow'), assert = require('assert'), Re = +process.argv[2], roll = +(process.argv[3] || 0);
const flow = new Tunnel.Flow(Tunnel.roundMesh(+(process.env.DETAIL || 1)), Tunnel.roundOptions(Re)), lift = [], drag = [], start = performance.now(); let n = 0;
for (; n < 2000; n++) { flow.roll = 2 * (Math.abs(roll) > 0 ? roll : Tunnel.nudge(flow.time)); flow.step(); if (n >= 1100) { const f = flow.forces(); lift.push(2 * f.lift); drag.push(2 * f.drag); } }
const ups = []; const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, mid = mean(lift); for (let i = 1; i < lift.length; i++) if (lift[i - 1] < mid && lift[i] >= mid) ups.push(i - (lift[i] - mid) / (lift[i] - lift[i - 1]));
const St = ups.length > 2 ? (ups.length - 1) / ((ups.at(-1) - ups[0]) * Tunnel.STEP) : 0, want = -3.3265 / Re + 0.1816 + 0.00016 * Re, swing = Math.max(...lift) - Math.min(...lift);
console.log(`Re ${Re} spin ${roll}: St ${St.toFixed(4)} (published ${want.toFixed(4)}), mean drag coefficient ${mean(drag).toFixed(3)}, lift ${mid.toFixed(3)} swing ${swing.toFixed(3)}, ${flow.mesh.nodeCount} nodes, ${((performance.now() - start) / n).toFixed(1)} ms/step`);
if (roll) assert(mid * roll < 0 && Math.abs(mid) > 1); else if (Re < 45) assert(swing < 0.02); else assert(Math.abs(St / want - 1) < 0.06, 'rhythm');
