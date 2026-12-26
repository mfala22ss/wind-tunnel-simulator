/* The bodies and ducts gas flows round, and the grids that fit them. All are the same above and below, so only the upper half is solved and the lower half is its mirror image. */
Tunnel.part(function (Tunnel) {
  const RAD = Math.PI / 180, LEFT = -6, RIGHT = 11.4, HIGH = 5.6, LONG = 4, NOSE = 0.8;
  const DUCT = { left: -6.2, right: 9.4, wide: 2.7, throat: 1.35, at: 0, exit: 2.7 };
  /* Smooth weights that crowd points round `at` (0 to 1) by up to `most` times. */
  const crowd = (list, count) => { const N = 2000, sum = [0], weight = (s) => 1 + list.reduce((w, [at, wide, most]) => w + (most - 1) * Math.exp(-(((s - at) / wide) ** 2)), 0); for (let i = 0; i < N; i++) sum.push(sum[i] + weight((i + 0.5) / N)); const out = []; for (let i = 0, k = 0; i <= count; i++) { const want = (sum[N] * i) / count; while (k < N - 1 && sum[k + 1] < want) k++; out.push((k + (want - sum[k]) / (sum[k + 1] - sum[k])) / N); } return out; };
  const pull = (t, k) => (Math.exp(k * t) - 1) / (Math.exp(k) - 1);
  const Shapes = (Tunnel.GAS_SHAPES = {
    LEFT, RIGHT, HIGH, LONG, NOSE, DUCT,
    diamond: (degrees) => (x) => Math.max(0, Math.min(x, LONG - x)) * Math.tan(degrees * RAD),
    /* Half height of the nozzle: narrows to the throat, then opens steadily. */
    duct(x) { const { left, right, wide, throat, exit } = DUCT, bend = (f) => (1 - Math.cos(Math.PI * f)) / 2; return x < -4.6 ? wide : x < 0 ? wide - (wide - throat) * bend((x + 4.6) / 4.6) : throat + (exit - throat) * bend(Math.min(1, x / (right - 0.6))); },
    wedgeGrid(degrees, detail = 1) {
      const columns = Math.round(156 * detail), rows = Math.round(50 * detail), body = Shapes.diamond(degrees), wide = RIGHT - LEFT, f = (v) => (v - LEFT) / wide, marks = [0, LONG / 2, LONG].map(f), s = crowd(marks.map((m) => [m, 0.03, 1.8]), columns); for (const m of marks) { let k = 0; s.forEach((v, i) => { if (Math.abs(v - m) < Math.abs(s[k] - m)) k = i; }); s[k] = m; }
      return Tunnel.gasGrid(columns, rows, (a, t) => { const x = LEFT + wide * s[Math.round(a * columns)], b = body(x); return [x, b + (HIGH - b) * pull(t, 0.9)]; }, { under: 'wall', over: 'far', left: 'far', right: 'far' });
    },
    /* Round nose with a straight body behind it. Grid lines run out from the skin. */
    noseGrid(detail = 1) {
      const rows = Math.round(62 * detail), around = Math.round(46 * detail), along = Math.round(62 * detail), columns = around + along, R = NOSE;
      const place = (a, t) => {
        const i = Math.round(a * columns); let skin, out;
        if (i <= around) { const b = ((i / around) * Math.PI) / 2; skin = [-R * Math.cos(b), R * Math.sin(b)]; const c = i / around, corner = 0.62; out = c < corner ? [LEFT, HIGH * (c / corner)] : [LEFT + (0 - LEFT) * ((c - corner) / (1 - corner)), HIGH]; }
        else { const x = (RIGHT * (Math.exp((0.7 * (i - around)) / along) - 1)) / (Math.exp(0.7) - 1); skin = [x, R]; out = [x, HIGH]; }
        const w = pull(t, 0.7); return [skin[0] + (out[0] - skin[0]) * w, skin[1] + (out[1] - skin[1]) * w];
      };
      const grid = Tunnel.gasGrid(columns, rows, place, { under: 'wall', over: 'far', left: 'wall', right: 'far' }); /* the first column is the line of symmetry ahead of the nose */
      /* Columns run from the front over the top, so the quads must be turned to keep the gas on the left. */
      const q = grid.quads; let area = 0; const { x, y } = grid; { const [a, b, c, d] = q; area = (x[c] - x[a]) * (y[d] - y[b]) - (x[d] - x[b]) * (y[c] - y[a]); } if (area < 0) { for (let k = 0; k < q.length; k += 4) [q[k + 1], q[k + 3]] = [q[k + 3], q[k + 1]]; grid.edges = grid.edges.map(([a, b, kind]) => [b, a, kind]); }
      return grid;
    },
    /* Starts the nozzle from the thin-duct law, so it need not fill from still gas. */
    ductStart(back) { const flow = Tunnel.Laws.nozzle(back, DUCT.exit / DUCT.throat); return (x) => { const { M, p } = Tunnel.Laws.along(flow, Shapes.duct(x) / DUCT.throat, x > 0, DUCT.exit / DUCT.throat), T = 1 / Tunnel.Laws.heat(M); return { p, rho: (1.4 * p) / T, u: M * Math.sqrt(T), v: 0 }; }; },
    ductGrid(detail = 1) { const columns = Math.round(156 * detail), rows = Math.round(30 * detail), { left, right } = DUCT; return Tunnel.gasGrid(columns, rows, (a, t) => { const x = left + (right - left) * a; return [x, Shapes.duct(x) * t]; }, { under: 'wall', over: 'wall', left: 'inlet', right: 'exit' }); },
  });
  /* The picture's mesh: the upper half and its mirror image, sharing the points on the middle line. */
  Tunnel.mirrored = function ({ x, y, quads }) {
    const n = x.length, twin = new Int32Array(n), from = [...Array(n).keys()]; for (let i = 0; i < n; i++) if (Math.abs(y[i]) < 1e-9) twin[i] = i; else { twin[i] = from.length; from.push(i); }
    const triangles = []; for (let q = 0; q < quads.length; q += 4) { const [a, b, c, d] = [quads[q], quads[q + 1], quads[q + 2], quads[q + 3]], short = (x[a] - x[c]) ** 2 + (y[a] - y[c]) ** 2 <= (x[b] - x[d]) ** 2 + (y[b] - y[d]) ** 2; for (const t of short ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) { triangles.push(...t); triangles.push(twin[t[0]], twin[t[2]], twin[t[1]]); } }
    return { triangles: Int32Array.from(triangles), from: Int32Array.from(from), half: n };
  };
});
