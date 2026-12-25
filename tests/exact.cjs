/* The formulas typed into the page must solve the flow equations too, not only their twins in proofs/Flows.lean.
   Every derivative is measured by finite differences and put into the equations. */
const assert = require('assert'), Tunnel = require('./load.cjs')('wing', 'linear', 'flow', 'exact'), { THICK, HALF } = Tunnel.EXACT, d = 1e-3;
const cases = { shear: [1.3, THICK], channel: [0.12, THICK], stagnation: [0.3, 0.1], vortex: [0.05, 0.05], vortices: [0.04, 0.04] };
for (const [name, [value, nu]] of Object.entries(cases)) {
  const rate = { vortex: 4 * nu, vortices: 2 * nu }[name] || 0, f = (x, y, t = 0) => Tunnel.exactAt(name, x, y, value, 0.8 + rate * t); let worst = 0, size = 0;
  for (let i = 0; i < 300; i++) {
    const x = -4 + 11 * ((i * 0.618) % 1), y = -2.8 + 5.6 * ((i * 0.377) % 1), o = f(x, y), [e, w, n, s, a, b] = [f(x + d, y), f(x - d, y), f(x, y + d), f(x, y - d), f(x, y, d), f(x, y, -d)];
    const X = (k) => (e[k] - w[k]) / (2 * d), Y = (k) => (n[k] - s[k]) / (2 * d), T = (k) => (a[k] - b[k]) / (2 * d), L = (k) => (e[k] + w[k] + n[k] + s[k] - 4 * o[k]) / (d * d);
    worst = Math.max(worst, Math.abs(X(0) + Y(1)), Math.abs(T(0) + o[0] * X(0) + o[1] * Y(0) + X(2) - nu * L(0)), Math.abs(T(1) + o[0] * X(1) + o[1] * Y(1) + Y(2) - nu * L(1)), Math.abs(X(1) - Y(0) - o[3])); size = Math.max(size, Math.abs(o[0]), Math.abs(o[1]));
  }
  assert(worst < 2e-5 && size > 0.3, `${name} misses by ${worst}, top speed ${size}`); console.log(`ok ${name}: largest error ${worst.toExponential(1)} at speeds up to ${size.toFixed(2)}`);
}
for (const y of [-HALF, HALF]) assert.equal(Tunnel.exactAt('channel', 0, y, 0.12)[0], 0);
assert.equal(Tunnel.exactAt('shear', 0, -HALF, 1.3)[0], 0); assert.equal(Tunnel.exactAt('shear', 0, HALF, 1.3)[0], 1.3); console.log('ok air sticks to the walls');
