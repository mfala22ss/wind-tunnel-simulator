/* Aircraft scenes solved in two dimensions, and the cylinder. */
const { Tunnel, play, beat, round, wind } = require('./solve.cjs'), { COLOUR, num, bands, both, flip, turning, page } = require('./draw.cjs'), { DT, frame, shape, stream, rows } = require('./flat.cjs');

function wing() {
  const view = [-4.6, 7.4, -2.7, 2.7], at = { angle: 8, flap: 20 }, run = play('wing', at), { put, high } = frame(view); run.next(620); const s = run.look(view, 'p'), { lift, drag } = run.state;
  const air = wind([s], 1, false), pace = 2.2, flow = stream({ air, seeds: rows(-4.6, -2.7, 2.7, 15), rhythm: 0.95, pace, view, put, every: 0.35, limit: 30 });
  return page({ title: 'Wing with a slotted flap', about: 'Arrows of air part at the nose, speed over the top and are turned downward by the flap. Blue is pressure below the open wind, red above.', high, back: bands(s, both([0.15, 0.35, 0.7, 1.2], 0.17), put), ...flow, front: Tunnel.wing(at.flap).map(({ points }) => shape(points.map((q) => Tunnel.turn(q, at.angle)), put)).join(''), note: 'Tilted 8°, flap down 20°. Red pushes, blue pulls', side: `Lift ${lift.toFixed(1)}, drag ${drag.toFixed(2)}` });
}

function cylinder(spin) {
  const view = [-2.4, 12.6, -2.9, 2.9], run = play('cylinder', { reynolds: 100, spin }), { put, high, k } = frame(view); run.next(1100); const lifts = []; for (let i = 0; i < 420; i++) lifts.push(run.next().lift); const steps = beat(lifts), P = steps * DT, F = 20, sheets = round(run, view, 'swirl', steps, F), pace = 2.1;
  const flow = stream({ air: wind(sheets, P / F, true), seeds: rows(-2.4, -2.9, 2.9, 11), rhythm: P, per: 5, pace, view, put, every: 0.5, limit: 40 }), [x, y] = put([0, 0]), turn = spin && Math.PI / Math.abs(spin);
  const dot = `<g transform="translate(${num(x)} ${num(y)})"><circle r="${num(0.5 * k)}" fill="${COLOUR.body}"/><g><circle cx="${num(0.4 * k)}" r="2.2" fill="#fff"/>${spin ? turning('rotate', ['0', spin > 0 ? '-360' : '360'], turn / pace) : ''}</g></g>`;
  return page({ title: spin ? 'A spinning cylinder' : 'Vortices behind a cylinder', about: spin ? 'The dot shows the cylinder turning. It drags air round with it, the wake leans to one side and the cylinder is pushed the other way.' : 'Air peels off one side of the cylinder, then the other. Red spins anticlockwise and blue clockwise.', high, back: flip(sheets.map((s) => bands(s, both([0.35, 0.9, 1.8], 0.24), put)), P / pace), ...flow, front: dot, note: spin ? `Reynolds number 100, skin moving at ${Math.abs(spin)}× the wind` : 'Reynolds number 100', side: spin ? `Mean lift ${(lifts.slice(-Math.round(4 * steps)).reduce((a, b) => a + b, 0) / Math.round(4 * steps)).toFixed(2)}` : 'Red spins anticlockwise, blue clockwise' });
}

function flapping() {
  const view = [-3.2, 9.8, -2.5, 2.5], at = { height: 0.8, rate: 0.16, twist: 20 }, run = play('flapping', at), { put, high, k } = frame(view), P = 1 / at.rate, steps = P / DT, F = 34; run.next(Math.round(9 * steps)); const poses = [], seen = run.state.now;
  const inner = { ...run, next: () => { const s = run.next(); poses.push([s.now.rise, s.now.angle, s.drag]); return s; }, look: run.look }; poses.push([seen.rise, seen.angle, run.state.drag]); const sheets = round(inner, view, 'swirl', steps, F), pace = 2, n = 16;
  const pose = Array.from({ length: n + 1 }, (_, i) => { const t = (i * steps) / n, j = Math.floor(t), f = t - j; return poses[j].map((v, q) => v + f * (poses[j + 1][q] - v)); }), push = poses.slice(0, Math.round(steps)).reduce((a, p) => a + p[2], 0) / Math.round(steps);
  const flow = stream({ air: wind(sheets, P / F, true), seeds: rows(-3.2, -2.5, 2.5, 11), rhythm: P, per: 5, pace, view, put, every: 0.35, limit: 40 }), [x, y] = put([0, 0]), body = Tunnel.fin().points.map(([a, b]) => `${num(a * k)},${num(-b * k)}`).join(' ');
  /* the page turns the wing about its own origin, then lifts it */ const front = `<g transform="translate(${num(x)} ${num(y)})"><g transform="translate(0 ${num(-pose[0][0] * k)})">${turning('translate', pose.map((p) => `0 ${num(-p[0] * k)}`), P / pace)}<g transform="rotate(${num(Math.sign(Tunnel.turn([1, 0], 10)[1]) * -pose[0][1])})">${turning('rotate', pose.map((p) => num(Math.sign(Tunnel.turn([1, 0], 10)[1]) * -p[1])), P / pace)}<path fill="${COLOUR.body}" d="M${body}z"/></g></g></g>`;
  return page({ title: 'A flapping wing pushes itself along', about: 'The wing beats up and down and twists. It leaves a row of vortices that drive a jet backwards.', high, back: flip(sheets.map((s) => bands(s, both([0.5, 1.3, 2.8], 0.24), put)), P / pace), ...flow, front, note: 'Beat height 0.8, rate 0.16, twist 20°', side: `Mean thrust ${push.toFixed(2)}` });
}
module.exports = { wing, cylinder: () => cylinder(0), 'cylinder-spin': () => cylinder(-1), flapping };
