/* The way the original starts, turns and moves its flap, against ours. Values read from its chart and sliders, see reference.json. */
const assert = require('assert'), { motion: want } = require('./reference.json');
const Tunnel = require('./load.cjs')('wing', 'mesher', 'linear', 'flow', 'bodies', 'locate', 'exact', 'terms', 'shape3', 'weather', 'engine', 'movers');
const near = (name, got, [low, high]) => { const ok = got >= low && got <= high; console.log(`${ok ? 'pass' : 'FAIL'} ${name}: ${+got.toFixed(3)} (${low} to ${high})`); if (!ok) process.exitCode = 1; };
const parts = {
  start() { const s = run(130); near('fastest air at first step', s[1].fastest, [0, 0.1]); const drag = s.map((q) => q.drag), peak = Math.max(...drag); near('drag peak while the wind builds', peak, want.start.dragPeak); near('step of that peak', drag.indexOf(peak), want.start.dragPeakStep); near('drag at step 100', drag[100], want.start.dragAfter); },
  turn() { run(100); engine.handle({ type: 'set', values: { angle: 25 } }); const s = run(350).slice(100), lift = s.map((q) => q.lift), done = s.findIndex((q) => q.angle === 25); near('steps to turn 25 degrees', done, want.turn.steps); near('lift peak while turning', Math.max(...lift.slice(0, done + 5)), want.turn.liftPeak); near('largest later lift', Math.max(...lift.slice(done + 15)), want.turn.liftLater); near('lift just after turning', lift[done + 5], want.turn.liftAfter); },
  flap() { run(100); engine.handle({ type: 'set', values: { flap: 40 } }); const s = run(200).slice(100), moves = s.slice(1).map((q, i) => q.flap - s[i].flap), done = s.findIndex((q) => q.flap === 40); near('steps to lower the flap 40 degrees', done, want.flap.steps); near('largest flap move in one step', Math.max(...moves), want.flap.fastest); near('flap never stands still on the way', moves.slice(2, done - 2).filter((m) => m <= 0).length, [0, 0]); near('largest force', Math.max(...s.map((q) => Math.abs(q.lift))), [0, 15]); },
};
let states = []; const engine = new Tunnel.Engine((m) => { if (m.type === 'trouble') { console.log('FAIL blew up'); process.exitCode = 1; } if (m.type === 'state') states.push({ step: m.step, angle: m.now.angle, flap: m.now.flap, lift: m.lift, drag: m.drag, fastest: Math.max(...m.u) }); });
engine.handle({ type: 'start', scene: 'wing', values: { angle: 0, flap: 0 }, detail: 1 });
function run(count) { engine.handle({ type: 'steps', count }); return states; }
parts[process.argv[2]](); assert(states.every((s) => Number.isFinite(s.lift + s.drag)));
