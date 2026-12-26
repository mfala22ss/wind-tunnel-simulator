/* Things that move through air: road vehicles (one unit is one metre) and a flapping wing (two units long).
   Vehicles are the slice along the centre line, so the wheels are drawn but do not touch the air. The road is the floor of the tunnel. */
Tunnel.part(function (Tunnel) {
  const ROAD = (Tunnel.ROAD = -10), BOX = Tunnel.BOX;
  /* Rounds the corners of a polygon given anticlockwise as [x, y, radius], y measured up from the road. */
  function rounded(corners, shift = 0) {
    const out = [], square = [], n = corners.length; /* radius 0 keeps a true square edge */
    corners.forEach(([x, y, radius], i) => {
      if (!radius) { square.push([shift + x, ROAD + y]); out.push(square.at(-1)); return; }
      const a = corners[(i + n - 1) % n], b = corners[(i + 1) % n], p = Math.hypot(a[0] - x, a[1] - y), q = Math.hypot(b[0] - x, b[1] - y), ax = (a[0] - x) / p, ay = (a[1] - y) / p, bx = (b[0] - x) / q, by = (b[1] - y) / q;
      const half = Math.acos(Math.max(-1, Math.min(1, ax * bx + ay * by))) / 2, back = Math.min(radius / Math.tan(half), 0.48 * p, 0.48 * q), r = back * Math.tan(half), far = r / Math.sin(half), m = Math.hypot(ax + bx, ay + by), cx = x + (far * (ax + bx)) / m, cy = y + (far * (ay + by)) / m;
      const from = Math.atan2(y + back * ay - cy, x + back * ax - cx); let sweep = Math.atan2(y + back * by - cy, x + back * bx - cx) - from; sweep = Math.atan2(Math.sin(sweep), Math.cos(sweep));
      const pieces = Math.max(4, Math.ceil(Math.abs(sweep) / 0.08)); for (let k = 0; k <= pieces; k++) out.push([shift + cx + r * Math.cos(from + (sweep * k) / pieces), ROAD + cy + r * Math.sin(from + (sweep * k) / pieces)]);
    });
    return { points: dense(out), corners: square };
  }
  function dense(points, most = 0.02) { return points.flatMap((a, i) => { const b = points[(i + 1) % points.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / most)); return Array.from({ length: n }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }); }
  /* A NACA four-digit section of chord 1 about its pivot, sharp at the tail. side -1 turns it upside down, so that it pushes down. */
  function section({ chord, camber = 0, thick, pivot = 0.5, side = 1, at = [0, 0] }) {
    const N = 160, half = (t) => 5 * thick * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4), mid = (t) => (t < 0.4 ? (camber / 0.16) * (0.8 * t - t * t) : (camber / 0.36) * (0.2 + 0.8 * t - t * t)), points = [];
    for (let i = 0; i < 2 * N; i++) { const a = (Math.PI * i) / N, t = (1 + Math.cos(a)) / 2, y = mid(t) + (a < Math.PI ? 1 : -1) * half(t); points.push([at[0] + chord * (t - pivot), at[1] + side * chord * y]); }
    if (side < 0) points.reverse(); const tail = points.reduce((a, b) => (b[0] > a[0] ? b : a)); return { points, corners: [tail] };
  }
  const CAR = [[-2.02, 0.19, 0.12], [1.6, 0.19, 0.4], [2.2, 0.36, 0.15], [2.27, 0.93, 0.09], [1.72, 1.0, 0.4], [0.95, 1.4, 0.9], [-0.35, 1.46, 0.9], [-1.18, 0.98, 0.5], [-2.08, 0.74, 0.25], [-2.27, 0.46, 0.14]];
  const LORRY = [[-4.12, 0.42, 0.15], [4.2, 0.52, 0], [4.2, 3.5, 0], [-1.9, 3.5, 0], [-1.9, 2.62, 0.12], [-3.55, 2.62, 0.35], [-4.2, 1.5, 0.35], [-4.25, 0.62, 0.12]];
  const FAIRED = [...LORRY.slice(0, 3), [-1.7, 3.5, 0.9], [-3.0, 2.95, 1.2], [-3.75, 2.4, 0.5], [-4.2, 1.5, 0.35], [-4.25, 0.62, 0.12]];
  const VAN = [[-2.62, 0.3, 0.12], [2.72, 0.36, 0], [2.72, 2.5, 0], [-1.35, 2.5, 0.3], [-1.95, 1.42, 0.3], [-2.62, 1.15, 0.25], [-2.72, 0.5, 0.12]];
  const RACER = [[-1.55, 0.1, 0.06], [1.5, 0.1, 0.5], [2.1, 0.34, 0.07], [2.02, 0.52, 0.08], [0.95, 0.7, 0.8], [0.18, 1.0, 0.12], [-0.12, 1.0, 0.1], [-0.3, 0.64, 0.12], [-1.3, 0.54, 0.6], [-2.4, 0.36, 0.06], [-2.38, 0.25, 0.05]];
  const REAR = [2.1, ROAD + 0.95], LONG = 5.44, FRONT = -3.2;
  const GLASS = { car: [[[-0.98, 1.02], [-0.36, 1.36], [0.3, 1.35], [0.3, 1.02]], [[0.4, 1.02], [0.4, 1.34], [0.9, 1.28], [1.42, 1.04]]], lorry: [[[-3.98, 1.66], [-3.56, 2.4], [-2.9, 2.4], [-2.9, 1.66]]], van: [[[-1.84, 1.52], [-1.42, 2.22], [-0.8, 2.22], [-0.8, 1.52]]] };
  const panes = (name, shift = 0) => GLASS[name].map((list) => list.map(([x, y]) => [x + shift, y + ROAD]));
  const wheel = (x, r) => ({ x, y: ROAD + r, r });
  /* bodies(setting), wheels(setting), height for coefficients; key names the dial that changes the shape; hop is how far it moves on one mesh.
     Smooth shapes let the air slide along the skin against friction, as on the wing. Boxy ones hold it still there, which gets a square bar's drag right to 10%. */
  const VEHICLES = (Tunnel.VEHICLES = {
    car: { height: 1.46, start: 0, glass: () => panes('car'), bodies: () => [rounded(CAR)], wheels: () => [wheel(-1.38, 0.32), wheel(1.3, 0.32)] },
    lorry: { height: 3.5, boxy: true, key: 'fairing', start: 0, sudden: true, hop: 1, glass: () => panes('lorry'), bodies: (on) => [rounded(on ? FAIRED : LORRY)], wheels: () => [wheel(-3.05, 0.5), wheel(2.55, 0.5)] },
    racer: { height: 1.05, key: 'tilt', start: 12, hop: 4, least: 0, most: 24, pivot: REAR, bodies: (angle) => [rounded(RACER), section({ chord: 0.5, camber: 0.05, thick: 0.13, side: -1, at: [-2.62, ROAD + 0.17] }), tilt(section({ chord: 0.55, camber: 0.07, thick: 0.13, side: -1, at: REAR }), -angle)], wheels: () => [wheel(-1.75, 0.34), wheel(1.6, 0.34)] },
    convoy: { height: 2.5, boxy: true, key: 'gap', start: 1.5, unit: 40, hop: 0.5, least: 0.5, most: 8, glass: (gap) => [...panes('van', FRONT), ...panes('van', FRONT + LONG + gap)], bodies: (gap) => [rounded(VAN, FRONT), rounded(VAN, FRONT + LONG + gap)], wheels: (gap) => [FRONT, FRONT + LONG + gap].flatMap((x) => [wheel(x - 1.75, 0.35), wheel(x + 1.65, 0.35)]) },
  });
  function tilt({ points, corners }, degrees) { const turn = (p) => Tunnel.turn(p, degrees, REAR); return { points: points.map(turn), corners: corners.map(turn) }; }
  Tunnel.roadOptions = (name, speed) => ({ slip: !VEHICLES[name].boxy, viscosity: 1.5e-5 / (speed / 3.6) }); /* speed in km/h; the friction of air over speed times one metre */
  Tunnel.vehicle = (name, setting) => VEHICLES[name].bodies(setting ?? VEHICLES[name].start);

  /* Fine along the skin and under the car, medium behind it, coarse far away. */
  Tunnel.roadMesh = function (name, setting, detail = 1) {
    const vehicle = VEHICLES[name], bodies = vehicle.bodies(setting), all = bodies.flatMap((b) => b.points), left = Math.min(...all.map((p) => p[0])), right = Math.max(...all.map((p) => p[0])), tall = vehicle.height, small = name === 'racer', tails = small ? bodies.flatMap((b) => b.corners) : [];
    const bodySize = (x, y) => { let h = tall > 2 ? 0.075 : small ? 0.05 : 0.055; h = Math.min(h, Math.max(0.028, 0.3 * (y - ROAD))); for (const p of tails) h = Math.min(h, 0.014 + 0.12 * Math.hypot(p[0] - x, p[1] - y)); if (small && x < -2.3) h = Math.min(h, 0.03); return h / detail; };
    const fieldSize = (x, y, near) => { const up = y - ROAD, wake = x > left ? 0.1 + 0.02 * Math.max(0, x - right) + 0.14 * Math.max(0, up - 1.35 * tall - 0.05 * Math.max(0, x - right)) : Infinity; return Math.min(wake, 0.07 + 0.17 * near) / detail; };
    const mesh = Tunnel.mesh(bodies, BOX, { bodySize, fieldSize, largest: 1 / detail }); mesh.boxy = vehicle.boxy;
    if (vehicle.key && !vehicle.sudden) Object.assign(mesh, { flap: setting * (vehicle.unit || 1), mover: bodies.length - 1, pivot: vehicle.pivot, slide: vehicle.unit }); return mesh;
  };
  /* Flapping wing: a slim symmetric section turning about a point a third of the way along it. */
  const FIN = { chord: 2, thick: 0.12, pivot: 1 / 3 };
  Tunnel.fin = () => section(FIN);
  Tunnel.finMesh = function (detail = 1) {
    const body = section(FIN), [tail] = body.corners, bodySize = (x, y) => Math.min(0.045, 0.014 + 0.1 * Math.min(Math.hypot(x - tail[0], y), Math.hypot(x + FIN.chord * FIN.pivot, y))) / detail;
    const fieldSize = (x, y, near) => { const wake = x > 0 ? 0.09 + 0.014 * x + 0.12 * Math.max(0, Math.abs(y) - 1.5 - 0.04 * x) : Infinity; return Math.min(wake, 0.07 + 0.16 * near) / detail; };
    return Tunnel.mesh([body], BOX, { bodySize, fieldSize, largest: 0.9 / detail });
  };
});
