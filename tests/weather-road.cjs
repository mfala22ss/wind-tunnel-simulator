/* What the weather does to a vehicle: node tests/weather-road.cjs */
const assert = require('assert'), Tunnel = require('./load.cjs')('wing', 'mesher', 'linear', 'flow', 'bodies', 'exact', 'terms', 'shape3', 'road-styles', 'road-traced', 'road-faces', 'road-design', 'net3', 'pressure3', 'air3', 'weather', 'engine', 'road3', 'road-engine'), CALM = Tunnel.weather.STANDARD, STEPS = 110, FROM = 40;
const run = (sky) => { const list = [], e = new Tunnel.Engine((m) => { if (m.type === 'state' && m.step) list.push({ drag: m.drag, ...m.now }); }); e.handle({ type: 'set', values: { sky } }); e.handle({ type: 'start', scene: 'car', detail: 1, values: { speed: 100, thick: 0 } }); for (let i = 0; i < STEPS; i++) e.advance(); return list; };
const calm = run(CALM), gusty = run({ ...CALM, gusts: 0.3 }), high = run({ ...CALM, high: 4000 }), winds = gusty.map((s) => s.wind), thin = Tunnel.weather({ ...CALM, high: 4000 }).times.density;
assert(calm.every((s) => s.wind === 1), 'no gusts: the wind is as fast as the vehicle');
assert(winds.every((w) => w >= 0.7 && w <= 1.3), 'gusts stay within their share'); assert(Math.max(...winds) - Math.min(...winds) > 0.2, 'the wind must rise and fall'); assert(winds.every((w, i) => !i || Math.abs(w - winds[i - 1]) < 0.045), 'without jumps');
assert(gusty.every((s) => s.speed === 100 && Math.abs(s.road - calm[gusty.indexOf(s)].road) < 1e-9), 'the vehicle and road keep their own speed');
/* The push follows the square of the wind. */
for (let i = FROM; i < STEPS; i++) assert(Math.abs(gusty[i].drag / calm[i].drag / winds[i] ** 2 - 1) < 0.01, `step ${i}: drag ${gusty[i].drag} against ${calm[i].drag} in wind ${winds[i]}`);
for (let i = FROM; i < STEPS; i++) assert(Math.abs(high[i].drag / calm[i].drag / thin - 1) < 0.01, `step ${i}: thin air`);
console.log(`wind ${Math.min(...winds).toFixed(2)} to ${Math.max(...winds).toFixed(2)}, drag at 4,000 m ${thin.toFixed(3)} of sea level: weather on the road ok`);
