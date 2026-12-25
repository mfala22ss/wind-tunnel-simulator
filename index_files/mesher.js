/* Triangle mesh between the bodies and the tunnel walls: graded points, Delaunay triangulation, smoothing. */
Tunnel.part(function (Tunnel) {
  function random(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

  /* Incremental Delaunay triangulation (Bowyer-Watson). Returns corner indices, three per triangle. */
  Tunnel.delaunay = function (px, py, count) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < count; i++) { minX = Math.min(minX, px[i]); maxX = Math.max(maxX, px[i]); minY = Math.min(minY, py[i]); maxY = Math.max(maxY, py[i]); }
    const span = Math.max(maxX - minX, maxY - minY), cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const X = new Float64Array(count + 3), Y = new Float64Array(count + 3);
    X.set(px.subarray(0, count)); Y.set(py.subarray(0, count));
    X.set([cx - 300 * span, cx + 300 * span, cx], count); Y.set([cy - 170 * span, cy - 170 * span, cy + 340 * span], count);
    const tri = new Int32Array(9 * count + 60), next = new Int32Array(9 * count + 60).fill(-1), free = [];
    tri.set([count, count + 1, count + 2]);
    let used = 1, last = 0, stamp = 0;
    const mark = new Int32Array(3 * count + 20), side = (a, b, p) => (X[b] - X[a]) * (Y[p] - Y[a]) - (Y[b] - Y[a]) * (X[p] - X[a]);
    const inCircle = (t, p) => {
      const a = tri[3 * t], b = tri[3 * t + 1], c = tri[3 * t + 2], ax = X[a] - X[p], ay = Y[a] - Y[p], bx = X[b] - X[p], by = Y[b] - Y[p], dx = X[c] - X[p], dy = Y[c] - Y[p];
      return (ax * ax + ay * ay) * (bx * dy - dx * by) - (bx * bx + by * by) * (ax * dy - dx * ay) + (dx * dx + dy * dy) * (ax * by - bx * ay) > 0;
    };
    /* Visit points along a snake so each search starts close to its target. */
    const rows = Math.ceil(Math.sqrt(count / 4)), order = Array.from({ length: count }, (_, i) => i), key = new Float64Array(count);
    for (let i = 0; i < count; i++) { const r = Math.min(rows - 1, Math.floor(((py[i] - minY) / (maxY - minY)) * rows)), f = (px[i] - minX) / (maxX - minX); key[i] = r + (r % 2 ? 1 - f : f) * 0.999; }
    order.sort((a, b) => key[a] - key[b]);
    const cavity = [], rim = [];
    for (const p of order) {
      let t = last;
      for (let guard = 0; guard < 4 * count; guard++) {
        let moved = false;
        for (let k = 0; k < 3; k++) if (side(tri[3 * t + k], tri[3 * t + ((k + 1) % 3)], p) < 0 && next[3 * t + k] >= 0) { t = next[3 * t + k]; moved = true; break; }
        if (!moved) break;
      }
      stamp++; cavity.length = rim.length = 0; cavity.push(t); mark[t] = stamp;
      for (let i = 0; i < cavity.length; i++) {
        const c = cavity[i];
        for (let k = 0; k < 3; k++) {
          const n = next[3 * c + k];
          if (n >= 0 && mark[n] === stamp) continue;
          if (n >= 0 && inCircle(n, p)) { mark[n] = stamp; cavity.push(n); } else rim.push(tri[3 * c + k], tri[3 * c + ((k + 1) % 3)], n);
        }
      }
      for (const c of cavity) free.push(c);
      const starts = new Map(), made = [];
      for (let i = 0; i < rim.length; i += 3) {
        const a = rim[i], b = rim[i + 1], n = rim[i + 2], id = free.length ? free.pop() : used++;
        tri[3 * id] = a; tri[3 * id + 1] = b; tri[3 * id + 2] = p; next[3 * id] = n;
        if (n >= 0) for (let k = 0; k < 3; k++) if (tri[3 * n + k] === b && tri[3 * n + ((k + 1) % 3)] === a) next[3 * n + k] = id;
        starts.set(a, id); made.push(id);
      }
      for (const id of made) { const n = starts.get(tri[3 * id + 1]); next[3 * id + 1] = n; next[3 * n + 2] = id; }
      last = made[0];
    }
    const dead = new Set(free), out = [];
    for (let t = 0; t < used; t++) if (!dead.has(t) && tri[3 * t] < count && tri[3 * t + 1] < count && tri[3 * t + 2] < count) out.push(tri[3 * t], tri[3 * t + 1], tri[3 * t + 2]);
    return out;
  };

  const inside = (points, x, y) => {
    let odd = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) { const [ax, ay] = points[i], [bx, by] = points[j]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd; }
    return odd;
  };

  /* Places points along a closed outline so that spacing follows size(x, y); sharp corners are kept exactly. */
  function walkOutline({ points, corners }, size) {
    const at = corners.map(([x, y]) => { let best = 0, d = Infinity; points.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; best = i; } }); return best; }).sort((a, b) => a - b);
    if (!at.length) at.push(0);
    const out = [];
    at.forEach((from, c) => {
      const to = at[(c + 1) % at.length], loop = [];
      let i = from; do { loop.push(points[i]); i = (i + 1) % points.length; } while (i !== to); loop.push(points[to]);
      const sum = [0];
      for (let k = 1; k < loop.length; k++) { const [ax, ay] = loop[k - 1], [bx, by] = loop[k]; sum.push(sum[k - 1] + Math.hypot(bx - ax, by - ay) / size((ax + bx) / 2, (ay + by) / 2)); }
      const pieces = Math.max(3, Math.round(sum.at(-1)));
      for (let n = 0, k = 1; n < pieces; n++) {
        const target = (sum.at(-1) * n) / pieces; while (sum[k] < target) k++;
        const f = (target - sum[k - 1]) / (sum[k] - sum[k - 1] || 1), a = loop[k - 1], b = loop[k];
        out.push({ x: a[0] + f * (b[0] - a[0]), y: a[1] + f * (b[1] - a[1]), corner: n === 0 && corners.length > 0 });
      }
    });
    return out;
  }

  /* bodies: outlines. box: { left, right, bottom, top }. size: wanted triangle size at a point, before grading.
     Returns node positions, triangles, and one node loop per body followed by the box loop. */
  Tunnel.mesh = function (bodies, box, { bodySize, fieldSize, growth = 0.16, largest = 1, sweeps = 14, cell = 0.1 }) {
    const outlines = bodies.map((body) => walkOutline(body, bodySize));
    const columns = Math.ceil((box.right - box.left) / cell) + 1, rowsCount = Math.ceil((box.top - box.bottom) / cell) + 1;
    const wall = outlines.flat().map((p, i, all) => ({ ...p, h: bodySize(p.x, p.y) }));
    const wallX = Float64Array.from(wall, (p) => p.x), wallY = Float64Array.from(wall, (p) => p.y), wallH = Float64Array.from(wall, (p) => p.h);
    const sizeGrid = new Float64Array(columns * rowsCount), nearGrid = new Float64Array(columns * rowsCount);
    for (let j = 0; j < rowsCount; j++) for (let i = 0; i < columns; i++) {
      const x = box.left + i * cell, y = box.bottom + j * cell;
      let h = Infinity, near = Infinity;
      for (let n = 0; n < wallX.length; n++) {
        const dx = wallX[n] - x, dy = wallY[n] - y, d = Math.sqrt(dx * dx + dy * dy), h0 = wallH[n], grown = d > 2 * h0 ? h0 + growth * (d - 2 * h0) : h0;
        if (d < near) near = d;
        if (grown < h) h = grown;
      }
      sizeGrid[j * columns + i] = Math.min(h, fieldSize(x, y, near), largest); nearGrid[j * columns + i] = near;
    }
    const sample = (grid, x, y) => {
      const fx = Math.max(0, Math.min(columns - 1.001, (x - box.left) / cell)), fy = Math.max(0, Math.min(rowsCount - 1.001, (y - box.bottom) / cell)), i = Math.floor(fx), j = Math.floor(fy), s = fx - i, t = fy - j, k = j * columns + i;
      return (1 - t) * ((1 - s) * grid[k] + s * grid[k + 1]) + t * ((1 - s) * grid[k + columns] + s * grid[k + columns + 1]);
    };
    const size = (x, y) => sample(sizeGrid, x, y);
    const frame = walkOutline({ points: densify([[box.left, box.bottom], [box.right, box.bottom], [box.right, box.top], [box.left, box.top]]), corners: [[box.left, box.bottom], [box.right, box.bottom], [box.right, box.top], [box.left, box.top]] }, size);
    const X = [], Y = [], loops = [], bins = Array.from({ length: columns * rowsCount }, () => []);
    const bin = (x, y) => Math.floor((y - box.bottom) / cell) * columns + Math.floor((x - box.left) / cell);
    const add = (x, y) => { bins[bin(x, y)].push(X.length); X.push(x); Y.push(y); return X.length - 1; };
    for (const outline of [...outlines, frame]) loops.push(outline.map((p) => add(p.x, p.y)));
    const fixed = X.length, solid = (x, y) => sample(nearGrid, x, y) < 15 * cell && bodies.some((b) => inside(b.points, x, y));
    const crowded = (x, y, r) => {
      const reach = Math.ceil(r / cell), ci = Math.floor((x - box.left) / cell), cj = Math.floor((y - box.bottom) / cell);
      for (let j = Math.max(0, cj - reach); j <= Math.min(rowsCount - 1, cj + reach); j++) for (let i = Math.max(0, ci - reach); i <= Math.min(columns - 1, ci + reach); i++)
        for (const n of bins[j * columns + i]) if ((X[n] - x) ** 2 + (Y[n] - y) ** 2 < r * r) return true;
      return false;
    };
    const next = random(7);
    for (let front = 0; front < X.length; front++) {
      const h = size(X[front], Y[front]), start = next() * 6.283;
      for (let k = 0; k < 9; k++) {
        const a = start + k * 0.698, r = h * (0.92 + 0.1 * next()), x = X[front] + r * Math.cos(a), y = Y[front] + r * Math.sin(a);
        if (x <= box.left || x >= box.right || y <= box.bottom || y >= box.top) continue;
        const room = 0.8 * size(x, y);
        if (x - box.left < room / 2 || box.right - x < room / 2 || y - box.bottom < room / 2 || box.top - y < room / 2 || crowded(x, y, room) || solid(x, y)) continue;
        add(x, y);
      }
    }
    const count = X.length, x = Float64Array.from(X), y = Float64Array.from(Y);
    const owner = new Int32Array(count).fill(-1); loops.forEach((loop, b) => loop.forEach((n) => (owner[n] = b)));
    const keep = (list) => {
      const out = [];
      for (let t = 0; t < list.length; t += 3) {
        const [a, b, c] = [list[t], list[t + 1], list[t + 2]];
        if (owner[a] >= 0 && owner[b] >= 0 && owner[c] >= 0 && bodies.some((body) => inside(body.points, (x[a] + x[b] + x[c]) / 3, (y[a] + y[b] + y[c]) / 3))) continue;
        if (owner[a] >= 0 && owner[a] < bodies.length && owner[a] === owner[b] && owner[b] === owner[c] && sliver(loops[owner[a]], a, b, c)) continue;
        out.push(a, b, c);
      }
      return out;
    };
    /* Three neighbours along one outline: the triangle lies between the true curve and its chord. */
    const place = new Int32Array(count); loops.forEach((loop) => loop.forEach((n, i) => (place[n] = i)));
    function sliver(loop, a, b, c) { const n = loop.length, s = [place[a], place[b], place[c]].sort((p, q) => p - q), gaps = [s[1] - s[0], s[2] - s[1], n - s[2] + s[0]].sort((p, q) => p - q); return gaps[0] === 1 && gaps[1] === 1 && Math.abs((x[b] - x[a]) * (y[c] - y[a]) - (y[b] - y[a]) * (x[c] - x[a])) < 1e-3 * Math.hypot(x[b] - x[a], y[b] - y[a]) ** 2; }
    let triangles = keep(Tunnel.delaunay(x, y, count));
    const sx = new Float64Array(count), sy = new Float64Array(count), weight = new Float64Array(count);
    for (let sweep = 1; sweep <= sweeps; sweep++) {
      sx.fill(0); sy.fill(0); weight.fill(0);
      for (let t = 0; t < triangles.length; t += 3) {
        const a = triangles[t], b = triangles[t + 1], c = triangles[t + 2], gx = (x[a] + x[b] + x[c]) / 3, gy = (y[a] + y[b] + y[c]) / 3;
        const w = ((x[b] - x[a]) * (y[c] - y[a]) - (y[b] - y[a]) * (x[c] - x[a])) / size(gx, gy) ** 3;
        for (const n of [a, b, c]) { sx[n] += w * gx; sy[n] += w * gy; weight[n] += w; }
      }
      for (let n = fixed; n < count; n++) if (weight[n]) { x[n] = sx[n] / weight[n]; y[n] = sy[n] / weight[n]; }
      if (sweep % 2 === 0 || sweep === sweeps) triangles = keep(Tunnel.delaunay(x, y, count));
    }
    return { x, y, triangles: Int32Array.from(triangles), nodeCount: count, loops };
  };
  function densify(corners) {
    return corners.flatMap((a, i) => { const b = corners[(i + 1) % corners.length]; return Array.from({ length: 400 }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / 400, a[1] + ((b[1] - a[1]) * k) / 400]); });
  }

  const BOX = { left: -10, right: 30, bottom: -10, top: 10 };
  Tunnel.BOX = BOX;
  /* Fine near the noses, tails and slot, medium around the wing and in the wake, coarse far away. */
  Tunnel.wingMesh = function (flapDegrees, detail = 1, noseSize = 0.012) {
    const bodies = Tunnel.wing(flapDegrees), [main, flap] = bodies;
    const nose = [-2.5, 0], flapNose = flap.points.reduce((a, b) => (b[0] < a[0] ? b : a)), tail = flap.corners[0];
    const marks = [[nose, noseSize], [main.corners[0], 0.012], [main.corners[1], 0.012], [flapNose, 0.014], [tail, 0.014]];
    const other = (list, x, y) => { let d = Infinity; for (let i = 0; i < list.length; i += 3) d = Math.min(d, (list[i][0] - x) ** 2 + (list[i][1] - y) ** 2); return Math.sqrt(d); };
    const bodySize = (x, y) => {
      let h = 0.045; for (const [p, s] of marks) h = Math.min(h, s + 0.1 * Math.hypot(p[0] - x, p[1] - y));
      const a = other(main.points, x, y), b = other(flap.points, x, y);
      return Math.max(0.01, Math.min(h, Math.max(a, b) / 4.5)) / detail;
    };
    const fieldSize = (x, y, near) => {
      const wake = x > tail[0] - 1 ? 0.09 + 0.025 * Math.max(0, x - tail[0]) + 0.12 * Math.max(0, Math.abs(y - tail[1] * 0.7) - 0.7 - 0.08 * (x - tail[0])) : Infinity;
      return Math.min(wake, 0.1 + 0.16 * Math.max(0, near - 0.8)) / detail;
    };
    const mesh = Tunnel.mesh(bodies, BOX, { bodySize, fieldSize, largest: 0.9 / detail });
    mesh.outlines = bodies.map((b) => b.points); mesh.corners = bodies.map((b) => b.corners); mesh.flap = flapDegrees;
    return mesh;
  };
  /* A cylinder one unit across, fine at its skin and along its wake. */
  Tunnel.roundMesh = function (detail = 1) {
    const points = Array.from({ length: 720 }, (_, i) => [0.5 * Math.cos((i * Math.PI) / 360), 0.5 * Math.sin((i * Math.PI) / 360)]);
    const fieldSize = (x, y, near) => { const wake = x > 0 ? 0.075 + 0.014 * x + 0.12 * Math.max(0, Math.abs(y) - 1.3 - 0.05 * x) : Infinity; return Math.min(wake, 0.03 + 0.16 * near) / detail; };
    return Tunnel.mesh([{ points, corners: [] }], BOX, { bodySize: () => 0.03 / detail, fieldSize, largest: 0.9 / detail });
  };
});
