/* Every aeroplane in the catalogue is built and solved: it must balance, keep its published span and area, and lift like a wing of its shape. node tests/models.cjs */
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
vm.runInThisContext('var Tunnel = {}'); for (const f of ['plane', 'lattice', 'plane-shape', 'plane-design', 'models-planes']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../index_files', f + '.js'), 'utf8'), { filename: f });
const [P, T] = [vm.runInThisContext('Plane'), vm.runInThisContext('Tunnel')], level = { angle: 3, ailerons: 0, elevator: 0, rudder: 0 }, own = [P.SPAN, P.AREA, P.SPEED];
assert(P.SCALE === 1, 'the page\'s own aeroplane needs its scale from the start');
const finite = (a) => a.every(Number.isFinite), names = new Set(), ratios = []; let worst = 0;
for (const row of T.MODELS.planes) {
  const [name, , , , , span, length, , area] = row; assert(!names.has(name), 'listed twice: ' + name); names.add(name); P.design(row); const k = P.SCALE;
  const tips = P.surfaces.filter((s) => s.name === 'wing').flatMap((s) => [s.root[1], s.tip[1]]); assert(Math.abs((Math.max(...tips) - Math.min(...tips)) * k - span) < 0.01 * span, name + ': span'); assert(Math.abs(P.AREA * k * k - area) < 0.01 * area, name + ': area'); assert(Math.abs((P.BODY.at(-1)[0] - P.BODY[0][0]) * k - length) < 0.02 * length, name + ': length');
  const wings = P.surfaces.filter((s) => s.name === 'wing').reduce((sum, s) => sum + (Math.abs(s.tip[1] - s.root[1]) * (s.root[3] + s.tip[3])) / 2, 0); assert(Math.abs(wings / P.AREA - 1) < 0.01, name + ': the drawn wing has another area');
  const lattice = new P.Lattice(P.panels()), at = lattice.solve(level), more = lattice.solve({ ...level, angle: 4 }); assert(finite(Object.values(at)), name + ': not a number'); assert(Math.abs(at.pitch) < 2e-3, `${name}: pitch ${at.pitch}`); assert(more.pitch < at.pitch, name + ': not stable'); assert(Math.abs(at.roll) + Math.abs(at.yaw) < 1e-8, name + ': lopsided');
  const slope = ((more.lift - at.lift) * 180) / Math.PI, AR = P.SPAN ** 2 / P.AREA, sweep = Math.tan(((P.model.sweep ?? 10) * Math.PI) / 180), book = (2 * Math.PI * AR) / (2 + Math.sqrt(4 + AR * AR * (1 + sweep * sweep))); ratios.push([slope / book, name]); worst = Math.max(worst, Math.abs(at.pitch));
  assert(finite([...P.bodyShape()]) && finite([...P.wingShape(lattice, level)]), name + ': shape');
}
ratios.sort((a, b) => a[0] - b[0]); console.log(`ok ${names.size} aeroplanes: span, length and area as published, all stable, worst pitch at 3 degrees ${worst.toExponential(1)}`);
console.log(`lift slope over Helmbold's rule for the wing alone: ${ratios[0][0].toFixed(2)} (${ratios[0][1]}) to ${ratios.at(-1)[0].toFixed(2)} (${ratios.at(-1)[1]})`); assert(ratios[0][0] > 0.85 && ratios.at(-1)[0] < 1.6);
P.design(null); assert.deepEqual([P.SPAN, P.AREA, P.SPEED], own); assert.equal(P.MASS, null); console.log('ok back to the page\'s own aeroplane');
