/* The vehicles as solids in metres: x along the wind, y across, z up from the road. solid(x, y, z) is about the distance to the skin, negative inside.
   The same solid is drawn on the page and put in the air, so what you see is what the wind meets. */
Tunnel.part(function (Tunnel) {
  const { abs, max, min, sqrt, hypot } = Math;
  const join = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - (h * h * k) / 4; }, meet = (a, b, k) => -join(-a, -b, k);
  const bump = (v, at, wide) => { const t = (v - at) / wide; return t * t > 9 ? 0 : Math.exp(-t * t); };
  /* A smooth curve through points that never overshoots them (Fritsch and Carlson), kept as a table. */
  function curve(points) {
    const n = points.length, STEP = 0.004, from = points[0][0], count = Math.ceil((points[n - 1][0] - from) / STEP) + 1, value = new Float64Array(count + 1), slope = new Float64Array(count + 1);
    const s = points.slice(1).map((p, i) => (p[1] - points[i][1]) / (p[0] - points[i][0])), m = points.map((_, i) => (i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i])));
    for (let c = 0, i = 0; c <= count; c++) { const x = min(from + c * STEP, points[n - 1][0]); while (i < n - 2 && x > points[i + 1][0]) i++; const w = points[i + 1][0] - points[i][0], t = (x - points[i][0]) / w, u = 1 - t; value[c] = points[i][1] * (1 + 2 * t) * u * u + m[i] * w * t * u * u + points[i + 1][1] * t * t * (3 - 2 * t) - m[i + 1] * w * t * t * u; }
    for (let c = 0; c <= count; c++) slope[c] = sqrt(1 + min(9, ((value[min(count, c + 1)] - value[max(0, c - 1)]) / (2 * STEP)) ** 2));
    const place = (x) => max(0, min(count - 1e-6, (x - from) / STEP));
    const read = (x) => { const t = place(x), c = t | 0; return value[c] + (t - c) * (value[c + 1] - value[c]); }; read.steep = (x) => slope[place(x) | 0]; return read;
  }
  /* A box with rounded edges. */
  const block = (x, y, z, [ax, ay, az], [bx, by, bz], r) => { const p = abs(x - (ax + bx) / 2) - (bx - ax) / 2 + r, q = abs(y - (ay + by) / 2) - (by - ay) / 2 + r, s = abs(z - (az + bz) / 2) - (bz - az) / 2 + r; return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(0, max(p, q, s)) - r; };
  const egg = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = hypot(a, b, d); return (k - 1) * min(r[0], r[1], r[2]); };
  /* Wheels are { x, y, r, half }: centre along and across, radius, half their width. */
  const wheel = (x, y, z, w) => { const a = hypot(x - w.x, z - w.r) - w.r + 0.03, b = abs(abs(y) - w.y) - w.half + 0.03; return hypot(max(a, 0), max(b, 0)) + min(0, max(a, b)) - 0.03; };
  const arch = (x, y, z, w, room) => max(hypot(x - w.x, z - w.r) - w.r - room, w.y - w.half - 0.06 - abs(y));

  /* A saloon car drawn as a designer would: a side view, a plan view, and how the flanks curve in between. */
  function saloon({ top, bottom, plan, roof, cabin, belt, lean, front, back, wheels, tuck = 0.05, crown = 0.05, room = 0.045, soft = 0.055, mirrors, tall = 1, edge = 0.11, ends = 0.12, dome = 0.13, flare = 0.022, fins }) {
    const T = curve(top), B = curve(bottom), P = curve(plan), F = fins && curve(fins), R = roof && curve(roof), C = roof && curve(cabin);
    return (x, y, z) => {
      const Y = abs(y), t = T(x), b = B(x), up = (z - b) / max(0.1, t - b), side = P(x) - tuck * (1 - min(1, up * 2.2)) ** 2 - 0.07 * max(0, up - 0.55) ** 2 * 4;
      let flank = side - 0.02 * bump(z, 0.4 * tall, 0.13) * bump(x, 0, 0.75); for (const w of wheels) flank += flare * bump(x, w.x, 0.42) * bump(z, 0.68 * tall, 0.22);
      let f = meet(meet(Y - flank, (z - t + crown * y * y) / T.steep(x), edge), (b - z) / B.steep(x), 0.09); f = meet(f, max(front - x, x - back), ends);
      if (F && x > fins[0][0] - 0.1) f = join(f, max(meet((z - F(x)) / F.steep(x), abs(Y - flank + 0.075) - 0.055, 0.03), t - 0.2 - z, fins[0][0] - x, x - back), 0.05); // tail fins stand on the flanks, the deck between them is lower
      if (R) { const r = R(x), wide = C(x) - lean * max(0, z - belt); let c = meet((z - r + 0.09 * y * y) / R.steep(x), (Y - wide) / sqrt(1 + lean * lean), dome); c = max(c, belt - 0.2 - z, roof[0][0] - x, x - roof[roof.length - 1][0]); f = join(f, c, soft); }
      if (mirrors) f = join(f, min(egg(x, Y, z, mirrors, [0.075, 0.1, 0.07]), block(x, Y, z, [mirrors[0] - 0.02, mirrors[1] - 0.2, mirrors[2] - 0.07], [mirrors[0] + 0.05, mirrors[1], mirrors[2] - 0.045], 0.01)), 0.02);
      for (const w of wheels) f = meet(f, -arch(x, y, z, w, room), 0.03); return f;
    };
  }
  const CAR_WHEELS = [{ x: -1.4, y: 0.8, r: 0.345, half: 0.118 }, { x: 1.42, y: 0.8, r: 0.345, half: 0.118 }];
  const car = saloon({
    front: -2.33, back: 2.32, wheels: CAR_WHEELS, belt: 0.93, lean: 0.46, mirrors: [-0.72, 1.0, 1.0],
    top: [[-2.33, 0.6], [-2.22, 0.67], [-1.95, 0.75], [-1.5, 0.83], [-1.0, 0.905], [-0.5, 0.95], [0.4, 0.965], [1.3, 0.99], [1.9, 1.03], [2.24, 1.055], [2.32, 1.04]],
    bottom: [[-2.33, 0.3], [-2.2, 0.2], [-1.95, 0.165], [1.5, 0.165], [1.95, 0.24], [2.32, 0.38]],
    plan: [[-2.33, 0.66], [-2.25, 0.76], [-2.05, 0.86], [-1.7, 0.915], [-1.2, 0.93], [-0.4, 0.92], [0.6, 0.93], [1.5, 0.945], [1.95, 0.91], [2.2, 0.83], [2.32, 0.76]],
    roof: [[-1.12, 0.86], [-0.85, 1.01], [-0.45, 1.24], [-0.1, 1.375], [0.25, 1.425], [0.65, 1.41], [1.15, 1.31], [1.7, 1.145], [2.1, 1.03], [2.2, 0.98]], cabin: [[-1.12, 0.74], [-0.6, 0.83], [0.2, 0.855], [0.9, 0.83], [1.5, 0.75], [2.0, 0.63], [2.2, 0.55]],
  });
  const VAN_WHEELS = [{ x: -1.72, y: 0.86, r: 0.36, half: 0.12 }, { x: 1.62, y: 0.86, r: 0.36, half: 0.12 }];
  const VAN = {
    front: -2.72, back: 2.72, wheels: VAN_WHEELS, belt: 1.12, lean: 0.11, crown: 0.03, soft: 0.05, mirrors: [-1.42, 1.1, 1.42], tuck: 0.04,
    top: [[-2.72, 0.95], [-2.6, 1.08], [-2.3, 1.2], [-1.9, 1.3], [-1.4, 1.36], [2.72, 1.36]], bottom: [[-2.72, 0.36], [-2.55, 0.25], [-2.3, 0.22], [2.2, 0.24], [2.72, 0.36]],
    plan: [[-2.72, 0.78], [-2.6, 0.88], [-2.35, 0.96], [-1.9, 0.99], [2.5, 0.99], [2.72, 0.97]],
    roof: [[-2.12, 1.18], [-1.9, 1.42], [-1.55, 1.88], [-1.25, 2.18], [-0.95, 2.33], [-0.4, 2.4], [2.5, 2.4], [2.68, 2.36], [2.72, 2.3]], cabin: [[-2.12, 0.8], [-1.6, 0.91], [-1.1, 0.97], [2.6, 0.98], [2.72, 0.96]],
  }, van = saloon(VAN);
  const LORRY_WHEELS = [{ x: -3.45, y: 1.05, r: 0.5, half: 0.16 }, { x: 2.35, y: 1.02, r: 0.5, half: 0.22 }, { x: 3.45, y: 1.02, r: 0.5, half: 0.22 }];
  const DEFLECTOR = curve([[-3.75, 2.72], [-3.4, 2.96], [-3.0, 3.28], [-2.6, 3.58], [-2.2, 3.74], [-1.95, 3.76]]);
  const lorry = (fairing, open = true) => (x, y, z) => {
    const Y = abs(y), nose = -4.72 + 0.1 * max(0, z - 1.35) + 0.1 * y * y + 0.12 * max(0, 0.8 - z); let cab = meet(meet(nose - x, Y - 1.2 + 0.03 * max(0, z - 1.4), 0.3), meet(z - 2.92 + 0.03 * y * y, x + 2.45, 0.2), 0.2); cab = max(cab, 0.42 - z);
    if (fairing) { const f = meet((z - DEFLECTOR(x) + 0.05 * y * y) / DEFLECTOR.steep(x), Y - 1.14 - 0.12 * bump(x, -1.95, 0.8), 0.16); cab = join(cab, max(f, 2.7 - z, -3.75 - x, x + 1.95), 0.05); }
    const box = block(x, y, z, [-2.1, -1.27, 1.02], [4.85, 1.27, 3.75], 0.03), frame = block(x, y, z, [-3.9, -0.42, 0.58], [4.7, 0.42, 1.04], 0.04), skirt = block(x, Y, z, [-2.0, 1.1, 0.5], [1.35, 1.24, 1.04], 0.03), step = block(x, Y, z, [-3.0, 0.75, 0.42], [-2.2, 1.18, 0.95], 0.05), bar = block(x, y, z, [4.6, -1.1, 0.5], [4.72, 1.1, 0.62], 0.03);
    const mirror = block(x, Y, z, [-4.42, 1.24, 1.7], [-4.27, 1.5, 2.35], 0.05), stem = block(x, Y, z, [-4.37, 1.1, 2.26], [-4.31, 1.4, 2.32], 0.02); if (open) cab = meet(cab, -arch(x, y, z, LORRY_WHEELS[0], 0.09), 0.05); return min(cab, box, frame, skirt, step, bar, mirror, stem);
  };
  const RACER_WHEELS = [{ x: -1.78, y: 0.8, r: 0.35, half: 0.16 }, { x: 1.6, y: 0.77, r: 0.36, half: 0.2 }], WING = { x: 2.16, z: 0.93, chord: 0.5, wide: 0.54 };
  /* An upside-down wing section between two side plates. angle is nose-down tilt in degrees. */
  const aerofoil = (x, y, z, { cx, cz, chord, wide, angle, thick = 0.13, bend = 0.09 }) => { const a = (angle * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), p = (x - cx) * c + (z - cz) * s, q = -(x - cx) * s + (z - cz) * c, t = max(0, min(1, p / chord + 0.5)), half = chord * thick * (1.4845 * sqrt(t) - 0.63 * t - 1.758 * t * t + 1.4215 * t ** 3 - 0.5075 * t ** 4) + 0.006, mid = -4 * bend * chord * t * (1 - t); return max(abs(q - mid) - half, abs(p) - chord / 2, abs(y) - wide); };
  const rearWing = (tilt) => (x, y, z) => min(aerofoil(x, y, z, { cx: WING.x, cz: WING.z, chord: WING.chord, wide: WING.wide, angle: tilt }), aerofoil(x, y, z, { cx: 2.44, cz: 1.04, chord: 0.26, wide: WING.wide, angle: tilt + 24 }));
  /* The older cars leave parts out: pods, wings, the halo. */
  const racer = (tilt, { halo = true, wings = true, pods = true } = {}) => {
    const wing = tilt === null ? () => 9 : rearWing(tilt);
    const T = curve([[-2.75, 0.33], [-2.4, 0.4], [-1.7, 0.55], [-1.05, 0.64], [-0.5, 0.66], [0.3, 0.68], [1.2, 0.6], [2.0, 0.42], [2.2, 0.36]]), P = curve([[-2.75, 0.09], [-2.3, 0.13], [-1.6, 0.2], [-0.9, 0.3], [-0.2, 0.38], [0.6, 0.36], [1.4, 0.22], [2.2, 0.1]]), B = curve([[-2.75, 0.24], [-2.3, 0.22], [-1.6, 0.16], [-0.9, 0.09], [1.4, 0.09], [2.2, 0.26]]), POD = curve([[-0.75, 0.42], [-0.3, 0.5], [0.3, 0.47], [1.0, 0.32], [1.7, 0.2]]), OUT = curve([[-0.75, 0.74], [-0.2, 0.78], [0.5, 0.72], [1.2, 0.46], [1.7, 0.26]]), FLOOR = curve([[-1.1, 0.13], [-0.7, 0.085], [0.9, 0.09], [1.4, 0.15], [2.05, 0.34]]), COVER = curve([[0.16, 0.98], [0.45, 0.95], [1.0, 0.78], [1.6, 0.58], [2.0, 0.44]]);
    return (x, y, z) => {
      const Y = abs(y); let f = meet(meet(Y - P(x), (z - T(x) + 0.35 * y * y) / T.steep(x), 0.09), B(x) - z, 0.05); f = max(f, -2.75 - x, x - 2.2);
      const seat = max(egg(x, y, z, [-0.28, 0, 0.72], [0.42, 0.21, 0.24]), -0.1 - z); f = max(f, -seat);
      if (pods) f = join(f, max(meet(meet(Y - OUT(x), z - POD(x), 0.1), 0.07 - z, 0.05), -0.75 - x, x - 1.7), 0.05); f = join(f, max(meet(Y - 0.17 + 0.09 * max(0, z - 0.6), z - COVER(x), 0.08), 0.16 - x, x - 2.0), 0.06);
      f = min(f, egg(x, y, z, [-0.12, 0, 0.8], [0.145, 0.125, 0.14]), max(abs(z - FLOOR(x)) / FLOOR.steep(x) - 0.018, Y - 0.72, -1.1 - x, x - 2.05));
      /* halo: a hoop over the driver */ if (halo) { const hoop = hypot(hypot((x + 0.02) / 1.7, y) - 0.27, z - 0.88 + 0.1 * max(0, -x)) - 0.026; f = min(f, max(hoop, x - 0.22), max(hypot(x + 0.5, y) - 0.022, z - 0.87, 0.55 - z)); }
      const front = !wings ? 9 : min(aerofoil(x, y, z, { cx: -2.64, cz: 0.17, chord: 0.42, wide: 0.92, angle: 9 }), aerofoil(x, y, z, { cx: -2.31, cz: 0.29, chord: 0.3, wide: 0.92, angle: 30 }), block(x, Y, z, [-2.86, 0.905, 0.06], [-2.16, 0.93, 0.38], 0.01));
      const rear = !wings ? 9 : min(wing(x, y, z), block(x, Y, z, [1.88, WING.wide - 0.005, 0.36], [2.6, WING.wide + 0.02, 1.16], 0.01), block(x, y, z, [2.1, -0.015, 0.36], [2.24, 0.015, 0.93], 0.005));
      let arms = 9; for (const w of RACER_WHEELS) for (const [dx, dz, up] of [[-0.22, 0.1, 0.02], [0.2, 0.1, 0.02], [-0.16, -0.13, 0.0], [0.2, -0.13, 0.0]]) { const t = max(0, min(1, (Y - 0.12) / 0.55)), px = w.x + dx * (1 - t), pz = w.r + dz + up * t; arms = min(arms, max(hypot((x - px) * 0.45, z - pz) - 0.013, Y - 0.74)); }
      return min(f, front, rear, arms);
    };
  };

  Tunnel.FORMS = { join, meet, curve, block, arch, saloon, lorry, racer, rearWing, aerofoil, VAN, LORRY_WHEELS, RACER_WHEELS };

  const copies = (make, list) => (x, y, z) => { let f = 9; for (const at of list) f = min(f, make(x - at, y, z)); return f; }, rolled = (wheels, list) => list.flatMap((at) => wheels.map((w) => ({ ...w, x: w.x + at })));
  const VAN_FRONT = -3.4, vanAt = (gap) => [VAN_FRONT, VAN_FRONT + 5.44 + gap];
  /* key: the slider that changes the shape. around: the room worked out, fine: the box size close to the vehicle. area: frontal area for drag coefficients, measured from the solid. */
  Tunnel.SOLIDS = {
    car: { start: 0, body: () => car, wheels: () => CAR_WHEELS, box: () => [[-2.4, 0, 0.12], [2.4, 1.14, 1.46]], look: 'car', h: 0.02 },
    lorry: { key: 'fairing', start: 0, body: (on) => lorry(!!on), wheels: () => LORRY_WHEELS, box: () => [[-4.85, 0, 0.36], [4.95, 1.56, 3.82]], look: 'lorry', h: 0.04 },
    racer: { key: 'tilt', start: 12, body: racer, wheels: () => RACER_WHEELS, box: () => [[-2.88, 0, 0.03], [2.64, 0.97, 1.2]], look: 'racer', h: 0.018, pieces: (tilt) => [{ key: 'racer', body: racer(null), box: [[-2.9, 0, 0.03], [2.66, 0.97, 1.2]] }, { key: `wing ${tilt}`, body: rearWing(tilt), box: [[1.8, 0, 0.7], [2.66, 0.62, 1.26]] }], owner: () => (x, y, z) => (x < -2.15 ? 1 : x > 1.86 && y < 0.58 && y > -0.58 && z > 0.42 ? 2 : Tunnel.wheelNear(RACER_WHEELS, x, y, z) ? 3 : 0) },
    convoy: { key: 'gap', start: 1.5, body: (gap) => copies(van, vanAt(gap)), wheels: (gap) => rolled(VAN_WHEELS, vanAt(gap)), box: (gap) => [[VAN_FRONT - 2.8, 0, 0.16], [vanAt(gap)[1] + 2.8, 1.24, 2.45]], look: 'van', owner: (gap) => (x) => (x < (vanAt(gap)[0] + vanAt(gap)[1]) / 2 ? 0 : 1), parts: vanAt, h: 0.028, pieces: () => [{ key: 'van', body: van, box: [[-2.8, 0, 0.16], [2.8, 1.24, 2.45]] }] },
  };
  Tunnel.wheelNear = (wheels, x, y, z) => wheels.find((w) => wheel(x, y, z, w) < 0.04);
  /* Body and wheels together, as the air meets them. */
  Tunnel.solidOf = (name, setting) => { const it = Tunnel.SOLIDS[name], body = it.body(setting), wheels = it.wheels(setting); return { body, wheels, all: (x, y, z) => { let f = body(x, y, z); for (const w of wheels) f = min(f, wheel(x, y, z, w)); return f; }, wheelAt: (x, y, z) => Tunnel.wheelNear(wheels, x, y, z) }; };
});
