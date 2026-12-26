/* Turns the published figures of a real car, van, bus, lorry or race car into a solid for the air and the page. The worker uses this file too, so both have the same shape.
   From the catalogue: length, width, height, wheelbase, weight and body type. The outline is a typical one for the type and the years, stretched to those sizes. */
Tunnel.part(function (Tunnel) {
  const { min, max, abs, sqrt } = Math, { meet, join, curve, block, arch, saloon, lorry, racer, rearWing, aerofoil, VAN, LORRY_WHEELS, RACER_WHEELS } = Tunnel.FORMS, OWN = { ...Tunnel.SOLIDS };
  const FIELDS = ['name', 'maker', 'first', 'last', 'style', 'long', 'wide', 'high', 'base', 'weight', 'drag', 'flags', 'article', 'trace'], SAME = FIELDS.slice(0, 13);
  Tunnel.readRoad = (row) => Object.fromEntries(FIELDS.map((f, i) => [f, row[i]]));
  /* Straight pieces between matching points, both ways: from the drawing to the real vehicle and back. */
  const through = (a, b) => (v) => { let i = 0; while (i < a.length - 2 && v > a[i + 1]) i++; return b[i] + ((v - a[i]) * (b[i + 1] - b[i])) / (a[i + 1] - a[i]); };
  function fitting(drawn, real, ky, kz) { return { drawn, real, ky, kz, to: through(drawn, real), from: through(real, drawn), least: min(ky, kz, ...real.slice(1).map((v, i) => (v - real[i]) / (drawn[i + 1] - drawn[i]))) }; }
  const axles = (m, share, usual) => { const base = m.base || usual * m.long, front = -m.long / 2, a = front + (m.long - base) * share; return [front, a, a + base, m.long / 2]; };
  /* How the eye, the boxes, the smoke and the equation's spot follow the size. */
  function placed(it, m, real, { off, long, high, boxes }) {
    const k = max(m.long / long, (0.85 * m.high) / high), back = real.at(-1);
    return { ...it, start: it.start ?? 0, model: m, size: k, spot: [back + 0.55 * k, 0, 0.7 * m.high], frame: { off: off * k, target: [0.16 * m.long, 0, 0.44 * m.high] }, level: 0.45 * m.high, behind: back + 0.45 * k, smoke: { wide: 0.54 * m.wide, high: 1.22 * m.high }, layout: { h: boxes.h * k, gap: [boxes.gap[0], boxes.gap[1] * k], wake: boxes.wake * k, room: boxes.room.map((v) => v * k) } };
  }
  const CAR = { off: 13.2, long: 4.65, high: 1.43, boxes: { h: 0.09, gap: [0.5, 0.2], wake: 1.6, room: [-7, 14, 4.6, 4.4] } }, BIG = { off: 30, long: 9.6, high: 3.75, boxes: { h: 0.2, gap: [0.8, 0.5], wake: 3.5, room: [-14, 27, 9.5, 9.5] } }, RACER = { off: 12.8, long: 5.46, high: 1.1, boxes: { h: 0.08, gap: [0.35, 0.12], wake: 1, room: [-7, 13, 4.2, 3.8] } };
  const around = (m, more = 0) => [[-m.long / 2 - 0.07, 0, 0.02], [m.long / 2 + 0.08 + more, m.wide / 2 + 0.19, m.high + 0.05]];

  const kindOf = (m) => { if (/Beetle|2CV/.test(m.name) && m.first < 1950) return 'classic'; /* full-width bodies ahead of their time */ if (m.style === 'Sports racer') return 'prototype'; if (m.style === 'Rally or road-based') return m.high < 1.3 ? 'sports' : 'hatch'; if (m.first < 1946 && m.style !== 'Pickup' && !m.style.startsWith('Van')) return 'vintage'; return { Saloon: m.first < 1996 ? 'classic' : 'modern', Hatchback: 'hatch', Estate: 'estate', SUV: 'suv', Sports: 'sports', Pickup: 'pickup' }[m.style] || 'carrier'; };
  /* A wing (mudguard) over an open wheel. */
  const guard = (w, real) => (x, y, z) => { const d = sqrt((x - w.x) ** 2 + (z - w.r) ** 2); return max(abs(d - w.r - 0.09) - 0.035, 0.75 * w.r - z, abs(abs(y) - w.y) - w.half - 0.05, real[0] - x, x - real.at(-1)); };
  /* sRGB as seen in a photo to the linear colour the paint is mixed from. */
  const linear = (c) => c && c.map((v) => max(0.006, ((v / 255 + 0.055) / 1.055) ** 2.4));
  const SQUARE = { 0: {}, 1: { edge: 0.06, dome: 0.07 }, 2: { edge: 0.02, dome: 0.02, ends: 0.03 }, 3: { edge: 0.05, dome: 0.05, ends: 0.03 } }, BOX_PLAN = [[-2.33, 0.875], [-2.2, 0.905], [2.2, 0.905], [2.32, 0.885]]; // a body as wide at its nose as at its doors
  function car(m) {
    const kind = kindOf(m), S = Tunnel.STYLES[kind], face = Tunnel.faceOf(m, kind), T = m.trace && kind !== 'prototype' ? Tunnel.tracedShape(m, S, face.square) : null, real = T ? T.real : axles(m, { hatch: 0.53, vintage: 0.4, prototype: 0.5, carrier: 0.53 }[kind] || 0.5, kind === 'vintage' ? 0.63 : 0.58), fit = fitting([-2.33, -1.4, 1.42, 2.32], real, m.wide / 1.89, m.high / 1.425), { to, from, ky, kz } = fit;
    const usual = min((0.11 + 0.0505 * m.long) * ({ suv: 1.09, pickup: 1.08, vintage: 1.12 }[kind] || 1), 0.27 * m.high, 0.44), tyre = usual * (m.first < 1996 && kind !== 'vintage' ? 0.94 : 1), r = T ? max(0.9 * tyre, min(1.03 * tyre, T.radius)) : tyre, half = 0.118 * min(1.25, ky) * ({ vintage: 0.62, prototype: 1.25 }[kind] || 1), y = m.wide / 2 - half - 0.03, wheels = [real[1], real[2]].map((x) => ({ x, y, r, half })), side = (list, k) => list.map(([x, v]) => [to(x), v * k]);
    /* Places along the glasshouse of the drawing, moved to where the photo has them. */
    const glass = T ? T.glass.map(from) : S.glass, moved = (x) => (T && x < 5 ? through(S.glass[2] < 5 ? S.glass : [-0.98, -0.12, 1, 2], glass)(x) : x), belt = T ? T.belt / kz - 0.055 : S.belt, windows = S.side.map(moved).map((v, i) => (T?.sides && i < 2 ? from(T.sides[i]) : v)), seat = to(glass[0] + 0.28), round = face.guards ? { flare: 0.15 * ky, edge: 0.16 } : SQUARE[face.square];
    const plan = side(face.square === 3 ? BOX_PLAN : S.plan, face.guards ? 0.85 * ky : ky), body0 = T ? { ends: 0.05, ...round, fins: T.fins, top: T.top, roof: T.roof, bottom: S.open ? side(S.bottom, kz) : T.bottom, cabin: S.open ? T.cabin.map(([x, v]) => [x, 0.76 * v]) : T.cabin } : { ...round, top: side(S.top, kz), bottom: side(S.bottom, kz), roof: side(S.roof, kz), cabin: side(S.cabin, ky) };
    const shell = saloon({ front: real[0], back: real[3], wheels: S.open ? [] : wheels, belt: belt * kz, lean: (S.lean * ky) / kz, soft: S.soft, tall: kz, plan, ...body0, mirrors: m.first > 1965 && kind !== 'prototype' ? [seat, m.wide / 2 + 0.05, (belt + 0.08) * kz] : null });
    let body = shell; if (S.bed) { const [a, b, floor] = S.bed; body = (x, y, z) => meet(shell(x, y, z), -block(x, y, z, [T ? T.glass[3] + 0.08 : to(a), -0.8 * ky, floor * kz], [to(b), 0.8 * ky, 3], 0.05), 0.03); }
    if (S.open) { const [front, rear] = wheels.map((w) => guard(w, real)), step = [[real[1] + r, 0.55 * ky, 0.27], [real[2] - r, m.wide / 2 - 0.04, 0.31]]; body = (x, y, z) => min(shell(x, y, z), front(x, y, z), rear(x, y, z), block(x, abs(y), z, step[0], step[1], 0.015)); }
    const line = T ? (x) => T.read(to(x)) / kz : curve(S.top), roofs = Array.from({ length: 24 }, (_, i) => { const x = -2.4 + (i * 4.8) / 23, R = S.roof; return T ? (x < glass[0] || x > glass[3] ? 0 : line(x)) : x < R[0][0] || x > R.at(-1)[0] ? 0 : curve(R)(x); }), [lamp, grille, tail, rim] = face.codes;
    const paint = { ...fit, style: { classic: 1, vintage: 2, prototype: 3 }[kind] || 0, year: m.first, roof: roofs, glass, side: windows, belt, joint: T ? (T.belts[1] - T.belts[0]) / kz / 1.86 : 0.03, nose: [lamp, grille, line(-2.14), T ? 0.6 : 0], rear: [tail, line(2.16), rim, 0], rim, coat: face.coat || linear(m.trace?.coat) || face.spare }, plain = { body: () => body, wheels: () => wheels, box: () => around(m), look: 'model', h: 0.02 * max(0.75, m.long / 4.65), paint };
    if (kind !== 'prototype' || m.first < 1968) return placed(plain, m, real, CAR);
    /* The rear wing stands on its own so that the slider can tilt it. */
    const wing = (tilt) => (x, y, z) => min(aerofoil(x, y, z, { cx: real[3] - 0.2, cz: 0.93 * m.high, chord: 0.34, wide: 0.43 * m.wide, angle: tilt }), block(x, abs(y), z, [real[3] - 0.4, 0.43 * m.wide, 0.62 * m.high], [real[3], 0.43 * m.wide + 0.02, m.high], 0.008));
    return placed({ ...plain, key: 'tilt', start: 12, body: (t) => { const w = wing(t); return (x, y, z) => min(body(x, y, z), w(x, y, z)); }, box: () => around(m, 0.05), pieces: (t) => [{ key: 'shell', body, box: around(m) }, { key: `wing ${t}`, body: wing(t), box: [[real[3] - 0.5, 0, 0.55 * m.high], [real[3] + 0.1, 0.5 * m.wide, m.high + 0.08]] }], owner: () => (x, y, z) => (x > real[3] - 0.42 && z > 0.66 * m.high && !(body(x, y, z) < 0.03) ? 2 : 0) }, m, real, CAR);
  }
  function van(m) {
    const real = axles(m, 0.48, 0.6), fit = fitting([-2.72, -1.72, 1.62, 2.72], real, m.wide / 1.98, m.high / 2.4), { to, ky, kz } = fit, r = min(0.4, 0.15 * m.high), half = 0.12, wheels = [real[1], real[2]].map((x) => ({ x, y: m.wide / 2 - half - 0.02, r, half })), side = (list, k) => list.map(([x, v]) => [to(x), v * k]);
    const body = saloon({ ...VAN, front: real[0], back: real[3], wheels, belt: VAN.belt * kz, lean: (VAN.lean * ky) / kz, tall: kz, mirrors: [to(-1.42), m.wide / 2 + 0.09, 1.42 * kz], top: side(VAN.top, kz), bottom: side(VAN.bottom, kz), plan: side(VAN.plan, ky), roof: side(VAN.roof, kz), cabin: side(VAN.cabin, ky) });
    return placed({ body: () => body, wheels: () => wheels, box: () => around(m), look: 'van', h: 0.028, paint: fit, sticks: true }, m, real, CAR);
  }
  function bus(m) {
    const real = axles(m, 0.45, m.long > 13 ? 0.44 : 0.5), r = min(0.5, 0.17 * m.high), half = 0.16, w2 = m.wide / 2, set = [real[1], real[2]], bent = m.long > 15.5; if (bent) set.splice(0, 2, real[0] + 2.7, real[0] + 2.7 + 0.32 * m.long, real[3] - 3.2); else if (m.long > 12.9) set.push(real[2] + 1.35);
    const wheels = set.map((x) => ({ x, y: w2 - half - 0.03, r, half })), round = m.first < 1965 ? 0.32 : 0.14, joint = real[0] + 0.52 * m.long;
    const body = (x, y, z) => { let f = meet(meet(block(x, y, z, [real[0], -w2, 0.3], [real[3], w2, m.high], round), real[0] + 0.05 * max(0, z - 1) + 0.07 * y * y - x, 0.15), abs(y) - w2 + 0.02 * max(0, z - 1), 0.1); for (const w of wheels) f = meet(f, -arch(x, y, z, w, 0.07), 0.03); const mirror = block(x, abs(y), z, [real[0] + 0.06, w2 - 0.05, min(1.75, 0.6 * m.high)], [real[0] + 0.18, w2 + 0.18, min(2.25, 0.75 * m.high)], 0.04); return min(f, mirror); };
    return placed({ body: () => body, wheels: () => wheels, box: () => around(m, 0), look: 'bus', h: 0.04, sticks: true, paint: { ...fitting([real[0], real[3]], [real[0], real[3]], 1, 1), size: [real[0], real[3], w2, m.high], decks: m.high > 3.75 ? 2 : 1, joint: bent ? joint : 99 } }, m, real, BIG);
  }
  function truck(m) {
    const kz = m.high / 3.75, ky = m.wide / 2.54, front = -m.long / 2, cab = min(0.4 * m.long, 2.62 * sqrt(kz) * 1.02), axle = front + 0.485 * cab, real = [front, axle, front + cab, m.long / 2], fit = fitting([-4.72, -3.45, -2.1, 4.85], real, ky, kz), r = min(0.5, 0.155 * m.high), rear = min(real[3] - 0.9 * r, m.base ? axle + m.base : real[3] - 0.24 * m.long), wheels = [axle, rear, ...(m.long > 8.5 && rear + 1.25 < real[3] - r ? [rear + 1.2] : [])].map((x, i) => ({ x, y: m.wide / 2 - (i ? 0.25 : 0.2), r, half: i ? 0.22 : 0.16 }));
    const body = (on) => { const base = lorry(!!on, false); return (x, y, z) => { let f = fit.least * base(fit.from(x), y / ky, z / kz); for (const w of wheels) f = meet(f, -arch(x, y, z, w, 0.08), 0.04); return f; }; };
    return placed({ key: 'fairing', body, wheels: () => wheels, box: () => [[real[0] - 0.12, 0, 0.3], [real[3] + 0.1, m.wide / 2 + 0.3, m.high + 0.08]], look: 'lorry', h: 0.04, sticks: true, paint: fit }, m, real, BIG);
  }
  /* Single-seaters. Wings came to Formula One in 1968 and the halo in 2018; wide side pods in the 1970s. */
  function single(m) {
    const wings = m.first >= 1968, how = { halo: m.first >= 2018, wings, pods: m.first >= 1971 }, real = axles(m, 0.52, 0.62), fit = fitting([wings ? -2.86 : -2.75, -1.78, 1.6, wings ? 2.6 : 2.2], real, m.wide / 1.94, m.high / (wings ? 1.16 : 0.98)), { ky, kz, from, least } = fit;
    const slick = m.first < 1968 ? [0.09, 0.11] : m.first < 1993 ? [0.13, 0.21] : m.first < 1998 ? [0.14, 0.19] : [0.15, 0.19], wheels = RACER_WHEELS.map((w, i) => ({ x: real[1 + i], r: m.first >= 2022 ? 0.36 : 0.33, half: slick[i], y: m.wide / 2 - slick[i] })), warp = (f) => (x, y, z) => least * f(from(x), y / ky, z / kz);
    const whole = (t) => warp(racer(wings ? t : null, how)), box = around(m), base = { body: whole, wheels: () => wheels, box: () => box, look: 'racer', h: 0.018, paint: fit }; if (!wings) return placed({ ...base, start: 0 }, m, real, RACER);
    return placed({ ...base, key: 'tilt', start: 12, pieces: (t) => [{ key: 'racer', body: whole(null), box }, { key: `wing ${t}`, body: warp(rearWing(t)), box: [[fit.to(1.8), 0, 0.68 * kz], [real[3] + 0.08, 0.62 * ky, 1.27 * kz]] }], owner: () => (x, y, z) => { const X = from(x), Y = y / ky; return X < -2.15 ? 1 : X > 1.86 && Y < 0.58 && Y > -0.58 && z / kz > 0.42 ? 2 : Tunnel.wheelNear(wheels, x, y, z) ? 3 : 0; } }, m, real, RACER);
  }
  /* Puts a row of the catalogue in place of the scene's own vehicle, or null to put the page's own back. */
  Tunnel.fitRoad = function (scene, row) {
    if (!row) { if (OWN[scene]) Tunnel.SOLIDS[scene] = OWN[scene]; return Tunnel.SOLIDS[scene]; } const m = Tunnel.readRoad(row), now = Tunnel.SOLIDS[scene].model; if (now && SAME.every((f) => now[f] === m[f])) return Tunnel.SOLIDS[scene];
    const make = m.style === 'Bus' ? bus : m.style === 'Lorry' ? truck : m.style === 'Formula' ? single : m.style.startsWith('Van') && m.high > 1.88 && !m.trace ? van : car, it = make(m); it.winged = it.key === 'tilt'; it.id = [m.name, m.long, m.wide, m.high, m.base].join('/'); return (Tunnel.SOLIDS[scene] = it);
  };
});
