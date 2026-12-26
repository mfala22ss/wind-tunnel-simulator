/* The Gases tab. Shock pictures darken where the density changes, as in a schlieren photograph. */
const { Tunnel, play, wind, follow } = require('./solve.cjs'), { COLOUR, WIDE, num, sec, bands, both, flip, HALFWAY, curtain, traveller, resting, page } = require('./draw.cjs'), { DT, frame, shape, stream, rows } = require('./flat.cjs');
const SHOCK = (levels, clear = 0.3) => levels.map((v) => [v, 1, COLOUR.edge, clear]), sixty = [-60, 60];

function diamond() {
  const view = [-1.6, 7.6, -2.2, 2.2], at = { mach: 2, slope: 10 }, run = play('diamond', at), { put, high } = frame(view); run.next(330); const s = run.look(view, 'f'), scene = run.state, h = (Tunnel.GAS_SHAPES.LONG / 2) * Math.tan((at.slope * Math.PI) / 180), L = Tunnel.GAS_SHAPES.LONG;
  const flow = stream({ air: wind([s], 1, false), seeds: rows(-1.6, -2.2, 2.2, 14), rhythm: 0.85, pace: 1.9, view, put, every: 0.3 });
  return page({ title: 'A sharp wing faster than sound', about: 'Gas is turned all at once by thin slanted shocks at the nose, fans out round the middle corners and is turned back at the tail.', high, back: bands(s, SHOCK([0.25, 0.6, 1.1]), put), ...flow, front: shape([[0, 0], [L / 2, h], [L, 0], [L / 2, -h]], put), note: 'Mach 2, nose angle 10°. Dark: density jumps', side: `Shock at ${scene.now.beta.toFixed(1)}° by the exact law` });
}
function nose() {
  const view = [-3.4, 5.6, -2.4, 2.4], run = play('nose', { mach: 2 }), { put, high } = frame(view); run.next(480); const s = run.look(view, 'f'), R = Tunnel.GAS_SHAPES.NOSE, scene = run.state;
  const flow = stream({ air: wind([s], 1, false), seeds: rows(-3.4, -2.4, 2.4, 14), rhythm: 0.85, pace: 1.9, view, put, every: 0.3, limit: 25 }), body = [...Array.from({ length: 41 }, (_, i) => { const b = Math.PI / 2 + (Math.PI * i) / 40; return [R * Math.cos(b), R * Math.sin(b)]; }), [9, -R], [9, R]];
  return page({ title: 'A round nose faster than sound', about: 'A blunt nose cannot hold a shock on its tip, so a curved shock stands off in front of it.', high, back: bands(s, SHOCK([0.25, 0.7, 1.5]), put), ...flow, front: shape(body, put), note: 'Mach 2. The shock stands off in front', side: `Gap ${scene.now.gap.toFixed(2)} nose radii` });
}
function nozzle() {
  const S = Tunnel.GAS_SHAPES, { DUCT } = S, view = [DUCT.left + 0.15, DUCT.right - 0.1, -1.95, 1.95], run = play('nozzle', { squeeze: 0.7 }), { put, high } = frame(view); run.next(900); const s = run.look(view, 'swirl'), top = Array.from({ length: 90 }, (_, i) => { const x = view[0] - 0.3 + ((view[1] - view[0] + 0.6) * i) / 89; return [x, S.duct(x)]; }), wall = [...top, [view[1] + 1, 9], [view[0] - 1, 9]];
  const flow = stream({ air: wind([s], 1, false), seeds: rows(view[0], -0.93 * S.duct(view[0]), 0.93 * S.duct(view[0]), 9), rhythm: 1.1, pace: 1.5, view, put, every: 0.8, limit: 60 });
  return page({ title: 'Gas rushing through a nozzle', about: 'Gas speeds up to the speed of sound at the throat, goes on faster than sound, and drops back through a shock.', high, back: bands(s, [[0.6, 1, COLOUR.blue, 0.16], [1, 1, COLOUR.amber, 0.3], [1.3, 1, COLOUR.red, 0.25], [1.55, 1, COLOUR.red, 0.25]], put), ...flow, front: shape(wall, put) + shape(wall.map(([x, y]) => [x, -y]), put), note: 'Outside pressure 0.70 of the tank. Gold: past Mach 1', side: `Exit Mach ${run.state.lift.toFixed(2)}` });
}
/* The shock tube starts again and again, as on the page, so everything in it lives for one burst and fades before the next. */
function tube() {
  const X = Tunnel.EXACT.CENTRE, view = [X - 7.4, X + 7.4, -2, 2], run = play('tube', { burst: 8 }), { put, high } = frame(view), sheets = [], LONG = 14.5, F = 30, pace = 3.2, gap = LONG / F; let time = 0; const wait = 0.6;
  for (let i = 0; i <= F; i++) { while (time < i * gap - 1e-9) { run.next(); time += DT; } sheets.push(run.look(view, 'p')); } const air = wind(sheets, gap, false), top = Math.max(...sheets[0].c), low = Math.min(...sheets[0].c);
  let arrows = '', still = ''; for (let i = 0; i < 31; i++) for (let j = 0; j < 7; j++) { const seed = [view[0] - 2.2 + (i + (j % 2) / 2) * 0.62, -1.7 + j * 0.57], path = follow(air, seed, 0, { long: LONG, every: 0.5 }); if (path) { const spots = path.map(put); arrows += traveller(spots, LONG / pace, (HALFWAY * LONG) / pace); still += resting(spots, HALFWAY); } }
  const tints = [0.16, 0.24, 0.45, 0.7, 0.92].map((f) => [low + f * (top - low), 1, COLOUR.red, 0.16]), wall = put([X, 2])[0], fade = curtain(LONG / pace);
  return page({ title: 'A thin wall bursts between two gases', about: 'Squeezed gas on the left is let go. A shock runs right, a widening wave runs left, and the gas between them moves along.', high, back: `<g>${fade}${flip(sheets.slice(0, F).map((s) => bands(s, tints, put)), LONG / pace, (HALFWAY * LONG) / pace)}</g>`, arrows: `<g>${fade}${arrows}</g>`, still, front: `<path d="M0 0H${WIDE}M0 ${num(high)}H${WIDE}" stroke="${COLOUR.body}" stroke-width="5"/><path d="M${num(wall)} 0V${num(high)}" stroke="${COLOUR.edge}" stroke-width="2.5" class="move"><animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;${(wait / LONG).toFixed(3)};${((wait + 0.3) / LONG).toFixed(3)};.97;1" dur="${sec(LONG / pace)}" begin="${sec((-HALFWAY * LONG) / pace)}" repeatCount="indefinite"/></path>`, note: 'Pressure on the left: 8 times the right', side: `Shock at Mach ${run.state.now.strength.toFixed(2)}` });
}
function sound(mach) {
  const { SOUND, SPACE } = Tunnel.SOUND, view = mach > 1 ? [-1.5, 9.5, -2.6, 2.6] : [-4.6, 6.4, -2.6, 2.6], run = play('sound', { mach }), { put, high, k } = frame(view), P = SPACE / SOUND, F = 22, sheets = []; run.next(3); let time = 0;
  for (let i = 0; i < F; i++) { while (time < (i * P) / F - 1e-9) { run.next(); time += DT; } sheets.push(run.look(view, 'p')); } const [x, y] = put([0, 0]);
  const steady = (a, b) => [mach * SOUND, 0], flow = stream({ air: steady, seeds: rows(view[0], -2.6, 2.6, 6), rhythm: P, per: 3, pace: 2.2, view, put, every: 4, limit: 60 });
  return page({ title: mach > 1 ? 'Sound left behind: the Mach cone' : 'Sound from a small siren in the wind', about: mach > 1 ? 'The wind is faster than sound, so every wave is swept back inside a cone.' : 'Round waves leave the siren and the wind carries them along, so they crowd together ahead of it.', high, back: flip(sheets.map((s) => bands(s, both([0.0025, 0.008, 0.02], 0.26), put)), P / 2.2), ...flow, front: `<circle cx="${num(x)}" cy="${num(y)}" r="${num(0.12 * k)}" fill="${COLOUR.body}"/>`, note: `Wind at Mach ${mach}. Red squeezed, blue stretched`, side: mach > 1 ? `Cone ${((Math.asin(1 / mach) * 180) / Math.PI).toFixed(0)}°` : '' });
}
module.exports = { diamond, nose, nozzle, tube, sound: () => sound(0.6), 'sound-cone': () => sound(1.5) };
