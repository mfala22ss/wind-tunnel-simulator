/* Writes animated SVG: no scripts, nothing loaded from outside, a clear background, colours that read on light and dark pages, and a still version for people who ask for less motion. */
const { either } = require('./calm.cjs');
const COLOUR = { red: '#d9453d', blue: '#3b7ddd', pine: '#2f8a6b', violet: '#8659c4', orange: '#df7a1c', body: '#8b979c', edge: '#66747a', ink: '#737e85', amber: '#c98a1b', green: '#3f9d5c' }, WIDE = 480, NOTE = 24;
const num = (v) => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.').replace(/^-0$/, '0'), pair = ([x, y]) => `${num(x)},${num(y)}`, clean = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), sec = (v) => `${+v.toFixed(3)}s`;

/* Outlines of the places where the grid is above a level (or below it, with sign -1), as SVG path data. */
function region(sheet, level, sign, put) {
  const { nx, ny, h, left, low, c } = sheet, W = nx + 2, H = ny + 2, at = (i, j) => { if (i < 1 || j < 1 || i > nx || j > ny) return -1; const v = c[(j - 1) * nx + i - 1]; return Number.isNaN(v) ? -1 : Math.max(-1, sign * v - level) || 1e-9; }, next = new Map(), points = new Map();
  const cut = (i, j, k, l) => { const key = i + j < k + l ? `${i} ${j} ${k} ${l}` : `${k} ${l} ${i} ${j}`; if (!points.has(key)) { const a = at(i, j), b = at(k, l), f = a / (a - b); points.set(key, put([left + (i - 1 + f * (k - i)) * h, low + (j - 1 + f * (l - j)) * h])); } return key; };
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], ins = q.map(([a, b]) => at(a, b) > 0), ends = []; for (let s = 0; s < 4; s++) if (ins[s] !== ins[(s + 1) % 4]) ends.push([cut(...q[s], ...q[(s + 1) % 4]), ins[s]]);
    /* walk with the inside on one side, so that pieces join head to tail */ for (let s = 0; s < ends.length; s++) if (ends[s][1]) next.set(ends[s][0], ends[(s + 1) % ends.length][0]);
  }
  let d = ''; while (next.size) { const loop = []; let k = next.keys().next().value; while (next.has(k)) { loop.push(points.get(k)); const to = next.get(k); next.delete(k); k = to; } const thin = simple(loop, 0.55); if (thin.length > 3) d += `M${thin.map(pair).join(' ')}z`; } return d;
}
/* Fewer points, none further than `off` from the line they came from. */
function simple(list, off) {
  if (list.length < 3) return list; const keep = new Uint8Array(list.length), stack = [[0, list.length - 1]]; keep[0] = keep[list.length - 1] = 1;
  while (stack.length) { const [a, b] = stack.pop(), [x, y] = list[a], X = list[b][0] - x, Y = list[b][1] - y, l = Math.hypot(X, Y); let far = off, at = -1; for (let i = a + 1; i < b; i++) { const d = l > 1e-6 ? Math.abs((list[i][0] - x) * Y - (list[i][1] - y) * X) / l : Math.hypot(list[i][0] - x, list[i][1] - y); if (d > far) { far = d; at = i; } } if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); } }
  return list.filter((_, i) => keep[i]);
}
/* Coloured shapes for one moment, stronger further out. tints: [level, sign, colour, opacity]. */
const bands = (sheet, tints, put) => tints.map(([level, sign, colour, clear]) => { const d = region(sheet, level, sign, put); return d && `<path fill="${colour}" fill-opacity="${clear}" fill-rule="evenodd" d="${d}"/>`; }).join('');
/* The page's colours: red above and blue below for heat and pressure, orange anticlockwise and violet clockwise for spin. */
const pairOf = (above, below) => (levels, clear = 0.2) => levels.flatMap((v) => [[v, 1, above, clear], [v, -1, below, clear]]), both = pairOf(COLOUR.red, COLOUR.blue), spins = pairOf(COLOUR.orange, COLOUR.violet);

/* Moments shown one after another, each melting into the next, over `lasts` seconds. late: how far in it starts. */
function flip(pictures, lasts, late = 0) {
  const n = pictures.length; if (n === 1) return pictures[0]; return pictures.map((p, i) => `<g${i ? ' opacity="0"' : ''}${i ? ' class="move"' : ''}>${p}<animate attributeName="opacity" values="1;0;0;1" keyTimes="0;${(1 / n).toFixed(4)};${(1 - 1 / n).toFixed(4)};1" dur="${sec(lasts)}" begin="${sec((i * lasts) / n - lasts - late)}" repeatCount="indefinite"/></g>`).join('');
}
/* One arrow carried along points that are evenly spaced in time. late: how far into its trip it is at the start, in seconds. */
const traveller = (points, lasts, late = 0, extra = '') => `<g>${extra}<use href="#a"/><animateMotion values="${points.map(pair).join(';')}" calcMode="linear" rotate="auto" dur="${sec(lasts)}"${late ? ` begin="${sec(-late)}"` : ''} repeatCount="indefinite"/></g>`;
const resting = (points, share) => { const n = points.length - 1, i = Math.min(n - 1, Math.floor(share * n)), f = share * n - i, [a, b] = [points[i], points[i + 1]], x = a[0] + f * (b[0] - a[0]), y = a[1] + f * (b[1] - a[1]); return `<use href="#a" transform="translate(${num(x)} ${num(y)}) rotate(${Math.round((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI)})"/>`; };
/* A scene that plays once and starts again: it fades out and in between, and opens half way through. */
const HALFWAY = 0.55, curtain = (lasts) => `<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.05;.94;1" dur="${sec(lasts)}" begin="${sec(-HALFWAY * lasts)}" repeatCount="indefinite"/>`;
/* A slider or part that turns, moves or changes through a list of values. */
const turning = (type, values, lasts, more = '') => `<animateTransform attributeName="transform" type="${type}" values="${values.join(';')}" dur="${sec(lasts)}" repeatCount="indefinite"${more}/>`;
const text = (x, y, words, more = '') => `<text x="${num(x)}" y="${num(y)}"${more}>${clean(words)}</text>`;

/* The whole file. fade: the arrows thin out towards the sides, so none appears or vanishes in plain sight. */
function page({ title, about, high, back = '', arrows = '', still = '', front = '', note = '', side = '', size = 1, fade = true, tint = COLOUR.pine, tall = high + NOTE, defs = '' }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${num(tall)}" width="${WIDE}" height="${num(tall)}" role="img" aria-labelledby="t d"><title id="t">${clean(title)}</title><desc id="d">${clean(about)}</desc>
<style>text{font:13px "Barlow Semi Condensed","Helvetica Neue",Arial,sans-serif;fill:${COLOUR.ink}}.b{font-weight:700}.still{display:none}@media (prefers-reduced-motion:reduce){.move{display:none}.still{display:inline}}</style>
<defs><g id="a" stroke-linecap="round"><path d="M${num(-9 * size)} 0H${num(-2 * size)}" stroke="${tint}" stroke-width="${num(1.5 * size)}"/><path d="M${num(2.6 * size)} 0L${num(-3.4 * size)} ${num(-2.6 * size)}V${num(2.6 * size)}z" fill="${tint}"/></g><linearGradient id="s"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".08" stop-color="#fff"/><stop offset=".9" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${WIDE}" height="${num(high)}"><rect width="${WIDE}" height="${num(high)}" fill="${fade ? 'url(#s)' : '#fff'}"/></mask><clipPath id="c"><rect width="${WIDE}" height="${num(high)}"/></clipPath>${either(defs)}</defs>
<g clip-path="url(#c)"><g mask="url(#m)">${either(back)}</g><g mask="url(#m)"><g class="move">${arrows}</g><g class="still">${still}</g></g>${either(front)}</g>
${note ? text(2, high + 17, note) : ''}${side ? text(WIDE - 2, high + 17, side, ' text-anchor="end"') : ''}
</svg>\n`;
}
module.exports = { COLOUR, WIDE, NOTE, num, pair, sec, clean, region, simple, bands, both, spins, flip, HALFWAY, curtain, traveller, resting, turning, text, page };
