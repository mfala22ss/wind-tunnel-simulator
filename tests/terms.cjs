/* Do the terms on screen balance? node tests/terms.cjs exact|cylinder|flapping, or points cylinder|flapping|car */
const Tunnel = require('./load.cjs')('base', 'mesher', 'linear', 'flow', 'bodies', 'locate', 'exact', 'terms', 'shape3', 'road-styles', 'road-traced', 'road-faces', 'road-design', 'net3', 'pressure3', 'air3', 'weather', 'engine', 'movers', 'road3', 'road-engine'), [, , part = 'exact'] = process.argv; let bad = 0;
const check = (name, ok, text) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${text}`); };
if (part === 'exact') for (const [name, value, s] of [['shear', 1, 0], ['channel', 0.2, 0], ['stagnation', 0.3, 0], ['vortex', 0.05, 0.8], ['vortices', 0.05, 0.4]]) {
  let worst = 0, big = 0; for (let i = 0; i < 200; i++) { const x = Tunnel.EXACT.CENTRE + 4 * Math.sin(i * 1.7), y = 2.4 * Math.sin(i * 2.9), t = Tunnel.exactTerms(name, x, y, value, s); for (const d of [0, 1]) { worst = Math.max(worst, Math.abs(t.change[d] + t.carried[d] - t.pressure[d] - t.friction[d])); for (const k of Tunnel.TERMS) big = Math.max(big, Math.abs(t[k][d])); } }
  check(name, worst < 1e-6 && (big > 0.01 || name === 'shear'), `largest term ${big.toFixed(4)}, largest imbalance ${worst.toExponential(1)}`);
}
if (part === 'exact') { const t = Tunnel.exactTerms('channel', 2, 0.5, 0.2, 0); check('a wrong viscosity is caught', Math.abs(t.change[0] + t.carried[0] - t.pressure[0] - 1.1 * t.friction[0]) > 0.01, 'ten per cent too much friction no longer balances'); }
/* The light averaging of the viscosity picture: it keeps an even field, calms speckle and leaves a broad shape as it was. */
if (part === 'exact') {
  const flow = new Tunnel.Flow(Tunnel.roundMesh(1), Tunnel.roundOptions(100)), n = flow.x.length, free = [...Array(n).keys()].filter((i) => flow.kind[i] === 0 && !flow.still[i] && Math.hypot(flow.x[i], flow.y[i]) < 3), gap = (a, b) => Math.sqrt(free.reduce((t, i) => t + (a[i] - b[i]) ** 2, 0) / free.length);
  const even = new Float32Array(n).fill(1), speckle = Float32Array.from(even, (_, i) => ((i * 0.618034) % 1) - 0.5), broad = Float32Array.from(even, (_, i) => Math.sin(flow.x[i]) * Math.cos(flow.y[i])), none = new Float32Array(n), left = gap(Tunnel.softened(flow, speckle), none) / gap(speckle, none), bent = gap(Tunnel.softened(flow, broad), broad) / gap(broad, none);
  check('averaging the viscosity picture', gap(Tunnel.softened(flow, even), even) < 1e-6 && left < 0.4 && bent < 0.04, `speckle falls to ${(100 * left).toFixed(0)}%, a broad shape changes by ${(100 * bent).toFixed(1)}%`);
}
if (part === 'cylinder' || part === 'flapping') {
  const round = part === 'cylinder', flow = round ? new Tunnel.Flow(Tunnel.roundMesh(1), Tunnel.roundOptions(100)) : new Tunnel.Flow(Tunnel.finMesh(1), { viscosity: 2e-6 }), places = round ? [[-1.5, 0.3], [1.2, 0.5], [2, -0.4], [3, 0.6], [4, 0.2], [0.2, 0.75]] : [[-2.5, 0.5], [0, 1.6], [2, 0.6], [3, -0.5], [4, 0]]; if (!round) flow.beat = { height: 0.8, rate: 0.16, twist: 20 }; let rest = 0, size = 0;
  for (let i = 0; i < (round ? 500 : 250); i++) { if (round) flow.roll = 2 * Tunnel.nudge(flow.time); flow.step(); if (i > 150 && i % 10 === 0) for (const [x, y] of places) { const t = Tunnel.meshTerms(flow, x, y); for (const d of [0, 1]) { rest += (t.change[d] + t.carried[d] - t.pressure[d] - t.friction[d]) ** 2; size += Tunnel.TERMS.reduce((s, k) => s + t[k][d] ** 2, 0); } } }
  const share = Math.sqrt(rest / size); check(part, share < (round ? 0.08 : 0.25), `left over ${(100 * share).toFixed(1)}% of the terms (root mean square)`);
}
/* What the person sees: the gap between the two sides at single points spread over the flow, not an average that big terms would rule. */
if (part === 'points') {
  const scene = process.argv[3], [values, steps] = { cylinder: [{ reynolds: 100, spin: 0 }, 300], flapping: [{ height: 0.8, rate: 0.16, twist: 20 }, 200], car: [{ speed: 100, thick: 0 }, 120] }[scene], engine = new Tunnel.Engine(() => {}), seen = [], share = (list, p) => list.sort((a, b) => a - b)[Math.floor(p * (list.length - 1))];
  const note = (terms) => { const b = Tunnel.balance(terms), size = b.slice(0, 4).reduce((s, v) => s + Math.abs(v), 0); seen.push([size, (100 * Math.abs(b[4])) / size]); }, spread = (i, k) => (i * k) % 1;
  engine.handle({ type: 'start', scene, values, detail: 1 }); for (let i = 0; i < steps; i++) engine.handle({ type: 'steps', count: 1 });
  if (engine.road) { const { air } = engine.road, solid = Tunnel.solidOf(scene, 0).all, box = (d, v) => { const { mid } = air.ax[d]; let i = 0; while (mid[i + 3] < v) i++; return i; }; for (let q = 0; q < 140; q++) { const at = [-3 + 8 * spread(q, 0.8191725), 1.2 * spread(q, 0.67), 0.1 + 1.8 * spread(q, 0.5497)]; if (solid(...at) > 0.1) note(air.stepWithTerms(at.map((v, d) => box(d, v)))); } }
  else for (let q = 0; q < 400; q++) { const t = Tunnel.meshTerms(engine.flow, -3 + 9 * spread(q, 0.7548777), -1.6 + 3.2 * spread(q, 0.5698403)); if (t) note(t); }
  for (const [low, high, middle, most] of [[0.01, 0.05, 3, 40], [0.05, 0.2, 2, 20], [0.2, 99, 2, 20]]) { const gaps = seen.filter(([size]) => size >= low && size < high).map((s) => s[1]), m = share(gaps, 0.5), n = share(gaps, 0.9); check(`${scene}, terms adding to ${low} or more`, m < middle && n < most, `${gaps.length} points, the two sides differ by ${m.toFixed(1)}% at a typical point, ${n.toFixed(1)}% at the worst tenth`); }
}
process.exitCode = bad ? 1 : 0;
