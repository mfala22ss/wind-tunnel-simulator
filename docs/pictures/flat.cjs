/* The flat scenes: every arrow follows the air that the page's solver or formula gives for that scene. */
const { Tunnel, play, beat, round, wind, follow } = require('./solve.cjs'), { COLOUR, WIDE, pair, num, bands, both, flip, traveller, resting, turning, page } = require('./draw.cjs');
const DT = Tunnel.STEP, TURN = 0.618034, EVEN = 0.7548777, MOST = 26, frame = ([l, r, b, t]) => { const k = WIDE / (r - l); return { put: ([x, y]) => [(x - l) * k, (t - y) * k], high: (t - b) * k, k }; }, shape = (points, put, more = `fill="${COLOUR.body}"`) => `<path ${more} d="M${points.map((p) => pair(put(p))).join(' ')}z"/>`;

/* Air that crosses the picture in a steady stream. rhythm: the flow repeats after this long; a steady flow may take any. seeds: where the air is let in. pace: how much of the flow's time passes in a second. */
function stream({ air, seeds, rhythm, per = 1, pace, view, put, every, limit = 60, stop, keep }) {
  let arrows = '', still = ''; const [l, r, b, t] = view, gone = stop || ((x) => x > r + 0.6);
  seeds.forEach((seed, row) => { for (let m = 0; m < per; m++) {
    const from = rhythm * ((m + ((row * TURN) % 1)) / per), path = follow(air, seed, from, { long: limit, every, stop: gone, keep }); if (!path || !gone(...path.at(-1))) continue; /* too slow to cross: left out, not cut off */ const own = (path.length - 1) * every, turns = Math.max(1, Math.ceil(own / rhythm)), lasts = turns * rhythm, spots = path.map(put); while ((spots.length - 1) * every < lasts - 1e-6) spots.push(spots.at(-1));
    for (let n = 0; n < turns; n++) { const age = (((n * rhythm - from) % lasts) + lasts) % lasts; arrows += traveller(spots, lasts / pace, age / pace); if (age < own) still += resting(path.map(put), age / own); }
  } }); return { arrows, still };
}
/* Air that goes round and comes back: each arrow takes exactly one turn before it repeats. */
function rounds({ air, seeds, pace, put, every, limit = 80 }) {
  let arrows = '', still = ''; for (const [n, seed] of seeds.entries()) {
    const path = follow(air, seed, 0, { long: limit, every, small: 0.01 }); if (!path) continue; let best = -1, near = 1e9, out = false; const size = Math.max(...path.map((p) => Math.hypot(p[0] - seed[0], p[1] - seed[1])));
    for (let i = 1; i < path.length; i++) { const d = Math.hypot(path[i][0] - seed[0], path[i][1] - seed[1]); if (d > 0.5 * size) { if (best > 0) break; out = true; } if (out && d < 0.3 * size && d < near) { near = d; best = i; } } if (best < 0) continue;
    /* close the small gap left at the end, and keep at most MOST places per turn */ const off = [seed[0] - path[best][0], seed[1] - path[best][1]], m = Math.min(MOST, best), spots = Array.from({ length: m + 1 }, (_, i) => { const f = (i * best) / m, j = Math.min(best - 1, Math.floor(f)), g = f - j; return put([0, 1].map((d) => path[j][d] + g * (path[j + 1][d] - path[j][d]) + (off[d] * f) / best)); }), lasts = best * every, share = (n * EVEN) % 1; arrows += traveller(spots, lasts / pace, (share * lasts) / pace); still += resting(spots, share);
  } return { arrows, still };
}
/* Air that lingers, such as a wake: each arrow is let in somewhere, followed for `life`, and fades in and out. */
function linger({ air, seeds, life, pace, put, every, keep }) {
  let arrows = '', still = ''; const lasts = life / pace; for (const [n, seed] of seeds.entries()) { const path = follow(air, seed, 0, { long: life, every, keep }); if (!path || path.length < 3) continue; const spots = path.map(put), late = ((n * EVEN) % 1) * lasts, fade = `<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.25;.75;1" dur="${lasts.toFixed(3)}s" begin="${(-late).toFixed(3)}s" repeatCount="indefinite"/>`; arrows += traveller(spots, lasts, late, fade); if (n % 2) still += resting(spots, 0.5); } return { arrows, still };
}
const rows = (x, low, high, n) => Array.from({ length: n }, (_, i) => [x, low + ((i + 0.5) * (high - low)) / n]);
module.exports = { DT, TURN, frame, shape, stream, rounds, linger, rows };
