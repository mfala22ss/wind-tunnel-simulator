/* The engine that runs in the background worker: smooth angle changes, flap changes in mid-run, reset, no blow-ups. */
const assert = require('assert');
const Tunnel = require('./load.cjs')('wing', 'mesher', 'linear', 'flow', 'bodies', 'locate', 'exact', 'terms', 'shape3', 'road-styles', 'road-traced', 'road-faces', 'road-design', 'net3', 'pressure3', 'air3', 'weather', 'engine', 'movers', 'road3', 'road-engine');
const posts = []; const engine = new Tunnel.Engine((m) => posts.push(m));
const states = () => posts.filter((m) => m.type === 'state');
engine.handle({ type: 'start', scene: 'wing', values: { angle: 0, flap: 0 }, detail: 1 });
assert.equal(posts[0].type, 'mesh');
engine.handle({ type: 'steps', count: 120 });
assert.equal(states().length, 121); // the starting state plus 120 steps
const calm = states().at(-1).lift;

engine.handle({ type: 'set', values: { angle: 12 } }); engine.handle({ type: 'steps', count: 200 });
const angles = states().slice(119).map((s) => s.now.angle);
assert(Math.max(...angles.map((a, i) => (i ? Math.abs(a - angles[i - 1]) : 0))) < 3.5, 'angle jumps');
assert.equal(angles.at(-1), 12); assert(states().at(-1).lift > calm + 1.5, 'lift must rise with angle');
console.log('angle 0 to 12: lift', calm.toFixed(2), 'to', states().at(-1).lift.toFixed(2), 'mesh kept:', posts.filter((m) => m.type === 'mesh').length === 1);

const before = states().length, start = performance.now();
engine.handle({ type: 'set', values: { angle: 0, flap: 20 } }); engine.handle({ type: 'steps', count: 400 });
const after = states().slice(before);
assert.equal(after.at(-1).now.flap, 20); assert(after.every((s) => Number.isFinite(s.lift)));
const fresh = new Tunnel.Flow(Tunnel.wingMesh(20), { angle: 0 }); for (let i = 0; i < 700; i++) fresh.step();
console.log('flap moved in mid-run: lift', after.at(-1).lift.toFixed(3), 'fresh start with the same flap:', fresh.forces().lift.toFixed(3), 'extremes', Math.min(...after.map((s) => s.lift)).toFixed(1), Math.max(...after.map((s) => s.lift)).toFixed(1), ((performance.now() - start) / 1000).toFixed(1) + ' s');
assert(Math.abs(after.at(-1).lift - fresh.forces().lift) < 0.25);

/* point lookup agrees with a linear field exactly */
const mesh = posts.filter((m) => m.type === 'mesh').at(-1), last = after.at(-1), locate = new Tunnel.Locator(mesh.triangles, last.x.length); locate.move(last.x, last.y);
const field = last.x.map((x, i) => 3 * x - 2 * last.y[i]); let seen = 0;
for (let i = 0; i < 500; i++) { const x = -9 + 38 * ((i * 0.618) % 1), y = -9 + 18 * ((i * 0.377) % 1), t = locate.find(x, y, 0); if (t < 0) continue; seen++; assert(Math.abs(locate.value(t, x, y, field) - (3 * x - 2 * y)) < 1e-3); }
assert(seen > 450, 'found ' + seen);
assert(!posts.some((m) => m.type === 'trouble'), 'the flow blew up and restarted');
assert(states().slice(20).every((s) => Math.abs(s.lift) < 40 && Math.abs(s.drag) < 40), 'force spike ' + Math.max(...states().slice(20).map((s) => Math.abs(s.lift))));
engine.handle({ type: 'reset' }); assert.equal(states().at(-1).step, 0);
/* the other scenes start, answer their sliders and stay finite */
for (const [scene, values, next] of [['car', { speed: 100 }, { speed: 150 }], ['lorry', { speed: 100, fairing: 0 }, { fairing: 1 }], ['racer', { speed: 200, tilt: 12 }, { tilt: 24 }], ['convoy', { speed: 100, gap: 1.5 }, { gap: 2.5 }], ['flapping', { height: 0.8, rate: 0.16, twist: 20 }, { height: 1 }], ['cylinder', { reynolds: 100, spin: 0 }, { reynolds: 60, spin: 1 }], ['shear', { value: 1 }, { value: 2 }], ['channel', { value: 0.1 }, { value: 0.2 }], ['stagnation', { value: 0.2 }, { value: 0.4 }], ['vortex', { value: 0.01 }, { value: 0.05 }], ['vortices', { value: 0.01 }, { value: 0.05 }]]) {
  posts.length = 0; engine.handle({ type: 'start', scene, values, detail: 1 }); engine.handle({ type: 'steps', count: 30 }); engine.handle({ type: 'set', values: next }); engine.handle({ type: 'steps', count: 100 });
  const end = states().at(-1); assert.equal(states().length, 131); assert.equal(end.scene, scene); for (const key in next) assert.equal(end.now[key], next[key], scene + ' ' + key); assert(end.u.every(Number.isFinite) && end.u.reduce((a, b) => Math.max(a, b), 0) > 0.2); console.log('scene', scene, 'ok');
}
console.log('engine ok');
