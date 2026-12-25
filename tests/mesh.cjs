/* The mesh must fill exactly the tunnel minus the bodies, keep every outline edge, and have no bad triangles. */
const Tunnel = require('./load.cjs')('wing', 'mesher');
const assert = require('assert');
for (const flap of process.argv[2] ? [+process.argv[2]] : Array.from({ length: 17 }, (_, i) => 2.5 * i)) {
  const start = performance.now(), m = Tunnel.wingMesh(flap), ms = performance.now() - start, t = m.triangles;
  let area = 0, worst = 180; const edges = new Set();
  for (let i = 0; i < t.length; i += 3) {
    const v = [t[i], t[i + 1], t[i + 2]];
    area += ((m.x[v[1]] - m.x[v[0]]) * (m.y[v[2]] - m.y[v[0]]) - (m.y[v[1]] - m.y[v[0]]) * (m.x[v[2]] - m.x[v[0]])) / 2;
    for (let k = 0; k < 3; k++) {
      const a = v[k], b = v[(k + 1) % 3], c = v[(k + 2) % 3]; edges.add(a + ',' + b);
      const u = [m.x[b] - m.x[a], m.y[b] - m.y[a]], w = [m.x[c] - m.x[a], m.y[c] - m.y[a]];
      worst = Math.min(worst, (Math.acos((u[0] * w[0] + u[1] * w[1]) / Math.hypot(...u) / Math.hypot(...w)) * 180) / Math.PI);
    }
  }
  const shoelace = (loop) => loop.reduce((s, n, i) => { const o = loop[(i + 1) % loop.length]; return s + (m.x[n] * m.y[o] - m.x[o] * m.y[n]) / 2; }, 0);
  const [main, tail, box] = m.loops, solid = shoelace(main) + shoelace(tail);
  let missing = 0; for (const loop of [main, tail]) loop.forEach((n, i) => { if (!edges.has(loop[(i + 1) % loop.length] + ',' + n)) missing++; });
  console.log(`flap ${flap}: ${m.nodeCount} nodes, ${t.length / 3} triangles, smallest corner ${worst.toFixed(1)} deg, missing edges ${missing}, area error ${(area - (800 - solid)).toExponential(1)}, ${ms.toFixed(0)} ms`);
  assert(solid > 1.5 && solid < 2.2, 'wing area ' + solid); assert.equal(missing, 0); assert(Math.abs(area - (800 - solid)) < 1e-6); assert(worst > 12);
}
console.log('mesh ok');
