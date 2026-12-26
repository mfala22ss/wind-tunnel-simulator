/* The README's moving pictures: node tests/pictures.cjs. Every scene and every picture is shown, each file is safe and complete, and an arrow keeps time with the flow it was drawn from. */
const fs = require('fs'), path = require('path'), assert = require('assert'), root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), folder = 'docs/pictures';
const readme = read('README.md'), shown = [...readme.matchAll(/(?:src="|\]\()(docs\/pictures\/[^")]+)/g)].map((m) => m[1]), files = fs.readdirSync(path.join(root, folder)).filter((f) => /\.(svg|jpg)$/.test(f)), MOST = 700 * 1024;
/* Tags that animate without anything around them that goes away when less motion is asked for. */
function restless(svg) {
  const open = [], loose = []; for (const [, end, tag, more, shut] of svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    if (end) { open.pop(); continue; } if (tag.startsWith('animate') && !open.includes(true)) loose.push(tag); if (!shut) open.push(/class="[^"]*\bmove\b/.test(more)); } return loose;
}
for (const f of shown) assert(fs.existsSync(path.join(root, f)), 'missing: ' + f); for (const f of files) assert(shown.includes(`${folder}/${f}`), 'not in the README: ' + f);
for (const [, f] of readme.matchAll(/\]\((?!https?:|#)([^)]+)\)/g)) assert(fs.existsSync(path.join(root, f)), 'broken link: ' + f);
for (const [tag] of readme.matchAll(/<img[^>]*>/g)) assert(/alt="[^"]{12,}"/.test(tag), 'needs words for people who cannot see it: ' + tag);
const scenes = [...read('index_files/scenes-tabs.js').match(/Tunnel\.TABS = \[[\s\S]*?\n {2}\];/)[0].matchAll(/(\w+): '/g)].map((m) => m[1]); assert(scenes.length === 21, 'scenes: ' + scenes.length); for (const s of scenes) assert(files.includes(s + '.svg'), 'no picture of ' + s);
for (const f of files.filter((n) => n.endsWith('.svg'))) {
  const svg = read(`${folder}/${f}`); assert(svg.length < MOST, `${f}: ${svg.length} bytes`); assert(!/<script|<image|<foreignObject|(href|src)="(?!#)|url\((?!#)|\son\w+=/.test(svg), f + ': must hold no script and load nothing'); assert(!/NaN|undefined|Infinity/.test(svg), f + ': a number is missing');
  assert(/<title id="t">[^<]{4,}/.test(svg) && /<desc id="d">[^<]{30,}/.test(svg), f + ': needs a title and a description'); assert(/<animate/.test(svg), f + ': does not move');
  const open = []; for (const [, shut, name, self] of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) { if (shut) assert(open.pop() === name, `${f}: ${name} closed out of turn`); else if (!self) open.push(name); } assert(!open.length, f + ': left open');
  assert(/<style>text\{[^{}]*fill:#[0-9a-f]{3,6}\}/i.test(svg), `${f}: the words have lost their colour`);
  assert.deepStrictEqual(restless(svg), [], f + ': these still move when less motion is asked for');
  if (/animateMotion/.test(svg)) assert(svg.includes('prefers-reduced-motion') && /class="still">.*?<use/s.test(svg), f + ': needs a still version'); }
/* One turn round the vortex must last 2 pi over its turning rate, and the arrow must come back to where it began. */
const { Tunnel, wind, follow } = require('../docs/pictures/solve.cjs'), X = Tunnel.EXACT.CENTRE, S = 0.6, r = 1.3, rate = (1 - Math.exp((-r * r) / S)) / (r * r), turn = (2 * Math.PI) / rate, end = follow((x, y) => Tunnel.exactAt('vortex', x, y, 0.01, S), [X + r, 0], 0, { long: turn, every: turn / 40, small: 0.01 }).at(-1), off = Math.hypot(end[0] - X - r, end[1]); assert(off < 1e-3, 'turn is out by ' + off);
/* A picture read back at its own places gives the solver's numbers. */
const put = (n) => Float32Array.from(n), sheet = require('../docs/pictures/solve.cjs').sheet({ x: put([0, 4, 0, 4]), y: put([0, 0, 2, 2]), u: put([0, 4, 0, 4]), v: put([0, 0, 2, 2]), p: put([1, 1, 1, 1]) }, [0, 1, 2, 1, 3, 2], [0, 4, 0, 2], 'p'), [u, v] = wind([sheet], 1, false)(1.37, 0.61, 0); assert(Math.abs(u - 1.37) < 1e-5 && Math.abs(v - 0.61) < 1e-5, 'reading the air');
console.log(`pictures ok: ${files.length} files, ${scenes.length} scenes shown, a full turn of the vortex closes to ${off.toExponential(1)}`);
