/* The Navier-Stokes equation taken apart: how fast the air here is changing, how much of that it carries along with it, and the pushes from pressure and friction.
   change + carried = pressure + friction. What does not add up is reported as left over, and is the error of the method. Each term is a pair (along x, along y). */
Tunnel.part(function (Tunnel) {
  const NAMES = (Tunnel.TERMS = ['change', 'carried', 'pressure', 'friction']);
  /* Exact flows: slopes of the formula itself, by five-point differences. */
  const H = 0.01, first = (f) => (f(-2 * H) - 8 * f(-H) + 8 * f(H) - f(2 * H)) / (12 * H), second = (f) => (-f(-2 * H) + 16 * f(-H) - 30 * f(0) + 16 * f(H) - f(2 * H)) / (12 * H * H);
  Tunnel.exactTerms = function (name, x, y, value, s) {
    const at = (X, Y, S = s) => Tunnel.exactAt(name, X, Y, value, S), [u, v] = at(x, y), rule = Tunnel.EXACT.FLOWS[name], nu = Tunnel.EXACT.viscosity(name, value), pace = rule.age ? rule.age(0, value, 1) : 0; /* how fast the flow's own clock s runs */
    const pick = (i) => { const X = (h) => at(x + h, y)[i], Y = (h) => at(x, y + h)[i]; return { x: first(X), y: first(Y), bend: second(X) + second(Y), change: pace ? first((h) => at(x, y, s + h)[i]) * pace : 0 }; }, U = pick(0), V = pick(1), P = pick(2);
    return { change: [U.change, V.change], carried: [u * U.x + v * U.y, u * V.x + v * V.y], pressure: [-P.x, -P.y], friction: [nu * U.bend, nu * V.bend], speed: [u, v], thicker: 1 };
  };
  /* Friction in an exact flow at every grid point. For an incompressible flat flow it is the viscosity times the slope of the swirl: (-dw/dy, dw/dx). */
  Tunnel.exactFriction = function (flow, nu) {
    const { x, y, u, v, value, s, name } = flow, out = new Float32Array(x.length), swirl = (X, Y) => Tunnel.exactAt(name, X, Y, value, s)[3], h = 1e-3;
    for (let i = 0; i < x.length; i++) { const a = (-nu * (swirl(x[i], y[i] + h) - swirl(x[i], y[i] - h))) / (2 * h), b = (nu * (swirl(x[i] + h, y[i]) - swirl(x[i] - h, y[i]))) / (2 * h); out[i] = (a * u[i] + b * v[i]) / Math.sqrt(u[i] * u[i] + v[i] * v[i] + 1e-4); } return out;
  };
  /* Solved flows: the same terms the solver adds up around every mesh point. The mesh may move, so the air is carried past the point at the difference of the two speeds. */
  Tunnel.meshFriction = function (flow) {
    const { mesh: { triangles: t }, area, slope, nut, viscosity, turbulent, mass, u, v, kind } = flow, n = u.length, fx = (flow.rubX ||= new Float64Array(n)), fy = (flow.rubY ||= new Float64Array(n)); if (fx.length !== n) { flow.rubX = flow.rubY = null; return Tunnel.meshFriction(flow); } fx.fill(0); fy.fill(0);
    for (let e = 0, o = 0; e < area.length; e++, o += 3) {
      const s = 2 * o, k = area[e] * (viscosity + (turbulent ? nut[e] : 0)); let ux = 0, uy = 0, vx = 0, vy = 0; for (let i = 0; i < 3; i++) { const c = t[o + i], X = slope[s + 2 * i], Y = slope[s + 2 * i + 1]; ux += u[c] * X; uy += u[c] * Y; vx += v[c] * X; vy += v[c] * Y; }
      for (let i = 0; i < 3; i++) { const c = t[o + i], X = slope[s + 2 * i], Y = slope[s + 2 * i + 1]; fx[c] -= k * (ux * X + uy * Y); fy[c] -= k * (vx * X + vy * Y); }
    }
    /* On the edges of the mesh the sum also holds the force of the wall, which is not friction inside the air. */
    for (let i = 0; i < n; i++) { const free = kind[i] === 0 && !flow.still[i]; fx[i] = free ? fx[i] / mass[i] : 0; fy[i] = free ? fy[i] / mass[i] : 0; }
    return [fx, fy];
  };
  Tunnel.meshTerms = function (flow, x, y) {
    const { mesh: { triangles: t }, x: X, y: Y, area, slope, u, v, uOld, vOld, uOlder, vOlder, wu, wv, px, py, mass, dt, viscosity, nut, turbulent } = flow, [fx, fy] = Tunnel.meshFriction(flow); let hit = -1, w = null;
    for (let e = 0, o = 0; e < area.length; e++, o += 3) { const [a, b, c] = [t[o], t[o + 1], t[o + 2]], twice = 2 * area[e], p = ((X[b] - x) * (Y[c] - y) - (Y[b] - y) * (X[c] - x)) / twice, q = ((X[c] - x) * (Y[a] - y) - (Y[c] - y) * (X[a] - x)) / twice; if (p >= -1e-9 && q >= -1e-9 && p + q <= 1 + 1e-9) { hit = e; w = [p, q, 1 - p - q]; break; } }
    if (hit < 0) return null; const nodes = [t[3 * hit], t[3 * hit + 1], t[3 * hit + 2]], sum = [0, 0, 0, 0]; const out = { change: [0, 0], carried: [0, 0], pressure: [0, 0], friction: [0, 0], speed: [0, 0], thicker: 1 };
    for (let e = 0, o = 0; e < area.length; e++, o += 3) for (let k = 0; k < 3; k++) {
      const m = nodes.indexOf(t[o + k]); if (m < 0) continue; const s = 2 * o, g = [0, 0, 0, 0]; let a = 0, b = 0;
      for (let i = 0; i < 3; i++) { const c = t[o + i], near = c === t[o + k] ? 0.5 : 0.25; g[0] += u[c] * slope[s + 2 * i]; g[1] += u[c] * slope[s + 2 * i + 1]; g[2] += v[c] * slope[s + 2 * i]; g[3] += v[c] * slope[s + 2 * i + 1]; a += near * (u[c] - wu[c]); b += near * (v[c] - wv[c]); }
      const part = (w[m] * area[e]) / 3 / mass[nodes[m]]; out.carried[0] += part * (a * g[0] + b * g[1]); out.carried[1] += part * (a * g[2] + b * g[3]); sum[0] += part * (turbulent ? nut[e] : 0);
    }
    nodes.forEach((c, m) => { out.change[0] += (w[m] * (1.5 * u[c] - 2 * uOld[c] + 0.5 * uOlder[c])) / dt; out.change[1] += (w[m] * (1.5 * v[c] - 2 * vOld[c] + 0.5 * vOlder[c])) / dt; out.pressure[0] -= w[m] * px[c]; out.pressure[1] -= w[m] * py[c]; out.friction[0] += w[m] * fx[c]; out.friction[1] += w[m] * fy[c]; out.speed[0] += w[m] * u[c]; out.speed[1] += w[m] * v[c]; });
    out.thicker = 1 + sum[0] / viscosity; return out;
  };
  /* Friction along the way the air moves: positive where it drags the air forward, negative where it holds it back. */
  Tunnel.alongFlow = (fx, fy, u, v) => { const out = new Float32Array(u.length); for (let i = 0; i < out.length; i++) out[i] = (fx[i] * u[i] + fy[i] * v[i]) / Math.sqrt(u[i] * u[i] + v[i] * v[i] + 1e-4); return out; };
  /* For the picture only: second differences are speckled on an uneven mesh, so each point takes the average of the triangles around it, twice. The equation's numbers do not pass through here. */
  Tunnel.softened = function ({ mesh: { triangles: t }, area, kind, still }, list) {
    const n = list.length, sum = new Float64Array(n), weight = new Float64Array(n), free = (i) => kind[i] === 0 && !still[i]; let now = list;
    for (let pass = 0; pass < 2; pass++) {
      sum.fill(0); weight.fill(0);
      for (let e = 0, o = 0; e < area.length; e++, o += 3) { let total = 0, count = 0; for (let i = 0; i < 3; i++) if (pass || free(t[o + i])) { total += now[t[o + i]]; count++; } if (count) for (let i = 0; i < 3; i++) { sum[t[o + i]] += (area[e] * total) / count; weight[t[o + i]] += area[e]; } }
      now = Float32Array.from(sum, (v, i) => (weight[i] ? v / weight[i] : 0));
    }
    return now;
  };
  /* The five numbers on screen: every term measured along the direction of the wind there, and what is left over. */
  Tunnel.balance = (terms) => { const { speed } = terms, l = Math.hypot(...speed) || 1, along = (p) => p.reduce((s, q, i) => s + q * speed[i], 0) / l, out = NAMES.map((k) => along(terms[k])); return [...out, out[0] + out[1] - out[2] - out[3]]; };
});
