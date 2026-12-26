/* The engine that runs in the background worker: smooth angle changes, flap changes in mid-run, reset, no blow-ups. */
const assert = require('assert');
const Tunnel = require('./load.cjs')('base', 'mesher', 'linear', 'flow', 'bodies', 'locate', 'exact', 'terms', 'shape3', 'road-styles', 'road-traced', 'road-faces', 'road-design', 'net3', 'pressure3', 'air3', 'weather', 'engine', 'movers', 'road3', 'road-engine');
const posts = []; const engine = new Tunnel.Engine((m) => posts.push(m));
const states = () => posts.filter((m) => m.type === 'state');
engine.handle({ type: 'start', scene: 'flapping', values: { height: 0.4, rate: 0.16, twist: 20 }, detail: 1 });
assert.equal(posts[0].type, 'mesh');
engine.handle({ type: 'steps', count: 120 });
assert.equal(states().length, 121); // the starting state plus 120 steps

engine.handle({ type: 'set', values: { height: 1.2 } }); engine.handle({ type: 'steps', count: 200 });
const heights = states().slice(119).map((s) => s.now.height), rises = states().slice(119).map((s) => s.now.rise), largest = (l) => Math.max(...l.slice(1).map((a, i) => Math.abs(a - l[i])));
assert(largest(heights) < 0.08 && largest(rises) < 0.12, 'the wing jumps'); assert.equal(heights.at(-1), 1.2); assert(Math.max(...rises) > 1.1, 'the wing must beat as high as asked');
assert.equal(posts.filter((m) => m.type === 'mesh').length, 1); console.log('beat height 0.4 to 1.2: largest move in a step', largest(rises).toFixed(3), 'on one mesh');
/* Reaching a new setting must not jerk the wing: a jerk shows on the chart as lift that is not there. A jolt is how far one step stands off its neighbours. */
const lifts = states().map((s) => s.lift), jolts = lifts.map((l, i) => (i && i < lifts.length - 1 ? Math.abs(l - (lifts[i - 1] + lifts[i + 1]) / 2) : 0)), setOff = Math.max(...jolts.slice(118, 150)), arrive = Math.max(...jolts.slice(150));
/* setting off takes a real push; arriving must take none */
console.log('largest jolt in lift: setting off', setOff.toFixed(3), 'arriving', arrive.toFixed(3)); assert(setOff < 1.5 && arrive < 0.3, 'the lift jolts');
const flapped = states().at(-1), wingMesh = posts.find((m) => m.type === 'mesh');

/* a change in mid-run must end where a fresh start with the same setting ends: slow flow past the cylinder, which settles */
posts.length = 0; engine.handle({ type: 'start', scene: 'cylinder', values: { reynolds: 100, spin: 0 }, detail: 1 }); engine.handle({ type: 'steps', count: 100 }); engine.handle({ type: 'set', values: { reynolds: 30 } }); engine.handle({ type: 'steps', count: 500 });
const after = states(), other = []; const second = new Tunnel.Engine((m) => m.type === 'state' && other.push(m)); second.handle({ type: 'start', scene: 'cylinder', values: { reynolds: 30, spin: 0 }, detail: 1 }); second.handle({ type: 'steps', count: 600 });
assert.equal(after.at(-1).now.reynolds, 30); console.log('changed in mid-run: drag', after.at(-1).drag.toFixed(3), 'fresh start:', other.at(-1).drag.toFixed(3)); assert(Math.abs(after.at(-1).drag - other.at(-1).drag) < 0.02);

/* point lookup agrees with a linear field exactly */
const mesh = wingMesh, last = flapped, locate = new Tunnel.Locator(mesh.triangles, last.x.length); locate.move(last.x, last.y);
const field = last.x.map((x, i) => 3 * x - 2 * last.y[i]); let seen = 0;
for (let i = 0; i < 500; i++) { const x = -9 + 38 * ((i * 0.618) % 1), y = -9 + 18 * ((i * 0.377) % 1), t = locate.find(x, y, 0); if (t < 0) continue; seen++; assert(Math.abs(locate.value(t, x, y, field) - (3 * x - 2 * y)) < 1e-3); }
assert(seen > 450, 'found ' + seen);
assert(!posts.some((m) => m.type === 'trouble'), 'the flow blew up and restarted');
assert(states().slice(20).every((s) => Math.abs(s.lift) < 40 && Math.abs(s.drag) < 40), 'force spike ' + Math.max(...states().slice(20).map((s) => Math.abs(s.lift))));
engine.handle({ type: 'reset' }); assert.equal(states().at(-1).step, 0);
/* the other scenes start, answer their sliders and stay finite */
for (const [scene, values, next] of [['car', { speed: 100 }, { speed: 150 }], ['lorry', { speed: 100, fairing: 0 }, { fairing: 1 }], ['racer', { speed: 200, tilt: 12 }, { tilt: 24 }], ['convoy', { speed: 100, gap: 1.5 }, { gap: 2.5 }], ['flapping', { height: 0.8, rate: 0.16, twist: 20 }, { height: 1 }], ['cylinder', { reynolds: 100, spin: 0 }, { reynolds: 60, spin: 1 }], ['shear', { value: 1 }, { value: 2 }], ['channel', { value: 0.1 }, { value: 0.2 }], ['stagnation', { value: 0.2 }, { value: 0.4 }], ['vortex', { value: 0.01 }, { value: 0.05 }], ['vortices', { value: 0.01 }, { value: 0.05 }]]) {
  posts.length = 0; engine.handle({ type: 'start', scene, values, detail: 1 }); engine.handle({ type: 'steps', count: 30 }); engine.handle({ type: 'set', values: next }); engine.handle({ type: 'steps', count: 100 });
  const end = states().at(-1); assert.equal(states().length, 131); assert.equal(end.scene, scene); for (const key in next) assert(Math.abs(end.now[key] - next[key]) < 1e-3, scene + ' ' + key); assert(end.u.every(Number.isFinite) && end.u.reduce((a, b) => Math.max(a, b), 0) > 0.2); console.log('scene', scene, 'ok');
}
console.log('engine ok');
