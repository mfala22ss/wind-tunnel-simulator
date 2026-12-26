/* Checks the spin of the 3D air, as drawn in the clouds, against flows whose spin is known by calculus. node tests/spin.cjs */
const assert = require('assert'), Tunnel = require('./load.cjs')('base', 'pressure3', 'air3', 'weather', 'engine', 'road-engine');
const uneven = (n, from, step, grow) => { const mid = new Float64Array(n + 4); let at = from; for (let i = 0; i < n; i++) { mid[2 + i] = at; at += step * grow ** i; } return { n, mid }; };
const ax = [uneven(9, -1, 0.2, 1.1), uneven(7, -0.5, 0.15, 1.2), uneven(8, 0.1, 0.1, 1.15)], [X, Y, Z] = ax.map((a) => a.n), size = X * Y * Z, spin = (flow, friction) => {
  const speeds = [0, 1, 2].map(() => new Float32Array(size)); let o = 0; for (let k = 0; k < Z; k++) for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++, o++) flow(ax[0].mid[2 + i], ax[1].mid[2 + j], ax[2].mid[2 + k]).forEach((v, d) => (speeds[d][o] = v)); return Tunnel.Engine.prototype.curl.call({ road: { air: { ax } } }, speeds, friction);
};
/* A flow that changes at a steady rate in every direction: nine different slopes, so no two can be mixed up. Exact in every box, borders too. */
const A = [[0.3, -1.1, 0.7], [2.3, 0.4, -0.9], [-1.7, 1.3, -0.7]], want = [A[2][1] - A[1][2], A[0][2] - A[2][0], A[1][0] - A[0][1]], got = spin((x, y, z) => A.map((r) => r[0] * x + r[1] * y + r[2] * z), new Float32Array(size).fill(5));
let worst = 0; for (let o = 0; o < size; o++) { for (let d = 0; d < 3; d++) worst = Math.max(worst, Math.abs(got[4 * o + d] - want[d])); assert.equal(got[4 * o + 3], 5); } assert(worst < 1e-5, 'spin off by ' + worst); console.log(`ok steady slopes: spin ${want.map((v) => v.toFixed(1))}, off by at most ${worst.toExponential(1)}`);
/* Seen from the side the page opens on (from -y, x to the right, z up), air turning anticlockwise must come out positive towards the eye. */
const round = spin((x, y, z) => [-(z - 0.5), 0, x]), toEye = [0, -1, 0]; for (let o = 0; o < size; o++) assert(Math.abs(toEye.reduce((s, v, d) => s + v * round[4 * o + d], 0) - 2) < 1e-5); console.log('ok direction: anticlockwise is positive, twice the turning rate');
/* Air moving all together does not spin. */
assert(spin(() => [1, 0.2, -0.3]).every((v) => Math.abs(v) < 1e-6)); console.log('ok straight wind: no spin');
