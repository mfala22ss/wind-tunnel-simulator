/* Turns the published figures of a real aeroplane into surfaces for the solver and a shape to draw.
   From the catalogue: span, length, wing area, sweep where given, weight, engines, where the wing and tail sit. Worked out from the type, because no open list gives them:
   how wide the body is, taper, dihedral, tail sizes, where the wing sits along the body. The drawing is about 11 units across whatever the real size; SCALE is metres per unit.
   Lift and drag coefficients do not depend on that scale, and forces use the real wing area. */
(function () {
  const RADIANS = Math.PI / 180, DRAWN = 11, LEVEL = { angle: 0, ailerons: 0, elevator: 0, rudder: 0 }, TRIMMED_AT = 3, MARGIN = 0.12;
  const OWN = { surfaces: Plane.surfaces, AREA: Plane.AREA, SPAN: Plane.SPAN, CHORD: Plane.CHORD, BALANCE: Plane.BALANCE, SPEED: Plane.SPEED, BODY: Plane.BODY, LOOK: Plane.LOOK, SCALE: 1, MASS: null, model: null }; Object.assign(Plane, OWN);
  const FIELDS = ['name', 'maker', 'first', 'last', 'kind', 'span', 'length', 'height', 'area', 'mass', 'cruise', 'stall', 'flags', 'engines', 'sweep', 'article'];
  Plane.read = (row) => { const m = Object.fromEntries(FIELDS.map((f, i) => [f, row[i]])), has = (c) => m.flags.slice(2).includes(c); return Object.assign(m, { count: +m.engines[0], jet: m.engines[1] === 'j', wing: m.flags[0], tail: m.flags[1], rear: has('r'), fixed: has('f'), nose: has('n'), wide: has('w'), guessed: has('e'), airliner: m.kind === 'Airliner' }); };

  /* Width of the body in metres, by type. */
  function width(m) {
    if (m.wide) return m.mass > 400000 ? 7 : 5.8;
    if (m.airliner) return m.jet ? (m.mass > 45000 ? 3.8 : 2.9) : m.mass > 30000 ? 3.5 : m.mass > 12000 ? 2.8 : m.mass > 6000 ? 2.1 : 1.6;
    if (m.kind === 'Business') return m.mass > 25000 ? 2.6 : m.mass > 7000 ? 2 : 1.6; return m.mass > 4000 ? 1.8 : m.mass > 1800 ? 1.4 : 1.12;
  }
  const mirrored = (s) => ({ ...s, side: -1, root: [s.tip[0], -s.tip[1], s.tip[2], s.tip[3]], tip: [s.root[0], -s.root[1], s.root[2], s.root[3]], from: 1 - s.to, to: 1 - s.from });
  const pair = (s) => [mirrored(s), { ...s, side: 1 }];
  /* One half of a surface with this whole span, area and taper, its quarter-chord line swept back by the angle and its quarter-chord at the middle of its area placed at x. */
  function half(name, { span, area, taper, sweep, x, z, rise = 0, ...rest }) {
    const root = (2 * area) / (span * (1 + taper)), tip = root * taper, h = span / 2, lean = Math.tan(sweep * RADIANS), centre = (h * (1 + 2 * taper)) / (3 * (1 + taper)), front = x - centre * lean - root / 4;
    return { name, root: [front, 0, z, root], tip: [front + root / 4 + h * lean - tip / 4, h, z + h * Math.tan(rise * RADIANS), tip], camber: 0, twist: 0, from: 0, to: 1, ...rest };
  }

  Plane.design = function (row) {
    if (!row) { Object.assign(Plane, OWN); return; }
    const m = Plane.read(row), k = DRAWN / Math.max(m.span, 0.9 * m.length), span = m.span * k, long = m.length * k, area = m.area * k * k, R = (width(m) * k) / 2, two = m.wing === 't', big = m.airliner && m.mass > 9000;
    const sweep = m.sweep ?? (m.jet ? (m.airliner ? (m.mass > 60000 ? 28 : 23) : m.kind === 'Business' ? (m.mass > 8000 ? 25 : 8) : 12) : 2), taper = m.jet ? 0.26 : big ? 0.42 : m.fixed ? 0.8 : 0.6, slim = area / span;
    const nose = -long * (m.rear ? 0.52 : m.jet || big ? 0.44 : 0.31), end = nose + long, up = { h: 0.86 * R, m: 0, l: -0.62 * R, t: -0.62 * R }[m.wing], rise = m.wing === 'h' ? (big ? 0 : 1) : m.wing === 'm' ? 2 : 5;
    const wing = { span, taper, sweep, x: 0.25 * slim, rise, chordwise: two ? 3 : 4, spanwise: two ? 11 : 16, camber: 0.02, twist: 1.5, moving: 'ailerons', from: big ? 0.68 : 0.55, to: 0.95, thick: m.jet ? 0.11 : 0.13 }, gap = 1.05 * (slim / 2) + 0.2 * R;
    const wings = two ? [half('wing', { ...wing, area: area / 2, z: up, x: wing.x + 0.12 * slim }), half('wing', { ...wing, area: area / 2, z: Math.max(up + gap, 1.25 * R), x: wing.x - 0.12 * slim })] : [half('wing', { ...wing, area, z: up })];
    /* Tail: sizes are shares of the wing's area usual for each kind. */
    const back = sweep + (m.jet ? 7 : 6), finArea = area * (m.jet ? 0.17 : 0.12), finTall = Math.sqrt(finArea * 1.45), finRoot = (2 * finArea) / (finTall * 1.5), finX = end - finRoot * 0.62 - finTall * Math.tan(back * RADIANS) * (m.tail === 't' ? 0.75 : 0.45), base = 0.42 * R;
    const fin = { name: 'fin', side: 1, upright: true, root: [finX - 0.25 * finRoot, 0, base, finRoot], tip: [finX + finTall * Math.tan(back * RADIANS) + 0.02 * finRoot, 0, base + finTall, finRoot * 0.5], chordwise: 3, spanwise: 7, camber: 0, twist: 0, moving: 'rudder', from: 0, to: 1, thick: 0.09 };
    const level = m.tail === 't' ? 1 : m.tail === 'c' ? 0.45 : 0.02, tailZ = level < 0.1 ? 0.2 * R : base + level * finTall, tailArea = area * (m.jet ? 0.25 : 0.2), tailX = level < 0.1 ? end - 0.055 * long - 0.25 * Math.sqrt(tailArea / 4.4) : fin.root[0] + level * (fin.tip[0] - fin.root[0]) + 0.5 * (fin.root[3] + level * (fin.tip[3] - fin.root[3]));
    const tail = half('tail', { span: Math.sqrt(tailArea * 4.4), area: tailArea, taper: m.jet ? 0.4 : 0.65, sweep: m.jet ? back - 3 : 6, x: tailX, z: tailZ, rise: level < 0.1 && m.jet ? 5 : 0, chordwise: 3, spanwise: 7, twist: 0, moving: 'elevator', thick: 0.09 });
    Object.assign(Plane, { surfaces: [...wings.flatMap(pair), ...pair(tail), fin], AREA: area, SPAN: span, CHORD: slim, BALANCE: [wing.x, 0, 0], SCALE: 1 / k, MASS: m.mass, model: m });
    Plane.SPEED = Math.round(Math.max(22, Math.min(100, m.cruise ? m.cruise / 3.6 : m.stall ? m.stall / 2 : 100)));
    trim(wings.length * 2);
    Plane.BODY = body(m, { nose, end, R, base }); Plane.LOOK = look(m, { k, R, nose, end, wings, fin, base, long, two, slim });
  };
  /* Puts the centre of gravity a little ahead of the point where extra lift acts, and sets the tail so that the aeroplane balances at 3 degrees. */
  function trim(wingHalves) {
    const lattice = new Plane.Lattice(Plane.panels()), at = (angle) => lattice.solve({ ...LEVEL, angle }), a = at(1), b = at(3); lattice.size.balance[0] -= ((b.pitch - a.pitch) / (b.lift - a.lift)) * Plane.CHORD + MARGIN * Plane.CHORD; Plane.BALANCE = lattice.size.balance;
    const before = at(TRIMMED_AT).pitch; for (const p of lattice.panels) if (p.which >= wingHalves && !p.upright) p.slope -= RADIANS; const change = at(TRIMMED_AT).pitch - before; /* one degree more on the tail */
    for (const s of Plane.surfaces) if (s.name === 'tail') s.twist = -before / change;
  }
  /* Rows of [x, half width, height of the middle, half height] along the body. */
  function body(m, { nose, end, R }) {
    const long = end - nose;
    if (!m.airliner && m.kind !== 'Business' || m.mass < 4500 && !m.jet) { const from = OWN.BODY, scale = R / 0.56, place = (x) => (x <= 0 ? (nose * x) / from[0][0] : (end * x) / 6); return from.map(([x, w, z, h]) => [place(x), w * scale, (z - 0.05) * scale, h * scale]); }
    const front = Math.min(long * 0.2, (m.jet ? 3.1 : 2.6) * R), rear = Math.min(long * 0.38, 6.2 * R), rows = [];
    for (const f of [0, 0.04, 0.12, 0.25, 0.42, 0.62, 0.82, 1]) { const r = R * Math.max(0.03, (1 - (1 - f) ** 2.1) ** 0.62); rows.push([nose + f * front, r, -0.16 * R * (1 - f) ** 1.6, r]); }
    const tube = end - rear - nose - front; for (const f of [0.03, 0.1, 0.3, 0.5, 0.7, 0.9, 0.97]) rows.push([nose + front + f * tube, R, 0, R]);
    for (const f of [0, 0.15, 0.3, 0.5, 0.7, 0.87, 0.97, 1]) { const r = R * Math.max(0.05, 1 - 0.93 * f ** 1.7); rows.push([end - rear + f * rear, r, 0.42 * R * f ** 1.7, r * (1 + 0.06 * f)]); } return rows;
  }
  /* Engines, propellers, wheels and struts; and what the paint needs to know: where the windows go. */
  function look(m, { k, R, nose, end, wings, fin, base, long, two, slim }) {
    const pods = [], props = [], struts = [], legs = [], wheels = [], each = m.mass / m.count, old = m.first < 1968, onWing = (f, w = wings[0]) => w.root.map((v, i) => v + f * (w.tip[i] - v));
    const wide = m.jet ? (0.35 + 0.0083 * Math.sqrt(each)) * k * (old ? 0.78 : 1) : Math.min(1.5, 0.45 + each / 14000) * k, blade = Math.min(4.2, 1.5 + each / 3800) * 0.5 * k;
    const wingPods = m.jet ? (m.rear ? 0 : m.count - (m.count % 2)) : m.count - (m.count % 2), side = (n) => { const out = wingPods === 4 ? [0.31, 0.6][n] : m.jet ? 0.33 : m.span * k * 0.5 * 0.3 > R + blade ? 0.3 : (R + 1.12 * blade) / (Plane.SPAN / 2); return out; };
    for (let n = 0; n < wingPods / 2; n++) for (const y of [-1, 1]) { const at = onWing(side(n)), half = wide / 2; if (m.jet) pods.push({ from: [at[0] - 1.35 * wide, y * at[1], at[2] - 0.72 * wide], long: 2.4 * wide, half, open: true, hang: [at[0] + 0.3 * at[3], y * at[1], at[2]] }); else { const x = at[0] - 1.25 * wide; pods.push({ from: [x, y * at[1], at[2] + 0.05 * wide], long: 1.25 * wide + 0.75 * at[3], half: 0.46 * wide }); props.push([x, y * at[1], at[2] + 0.05 * wide, blade]); } }
    if (m.jet && m.rear && m.count > 1) for (let n = 0; n < Math.floor(m.count / 2); n++) for (const y of [-1, 1]) pods.push({ from: [end - 0.3 * long, y * (R + (0.62 + 1.02 * n) * wide), base], long: 2.5 * wide, half: wide / 2, open: true, hang: [end - 0.3 * long + 1.2 * wide, y * 0.6 * R, base] });
    if (m.jet && m.count % 2 && m.count > 1) pods.push({ from: [fin.root[0] - 0.55 * wide, 0, base + (m.rear ? 0.55 : 0.75) * wide], long: 3 * wide, half: wide / 2, open: true });
    if (!m.jet && m.count % 2) props.push([nose + 0.01, 0, Plane.BODY[0][2], blade * (m.count > 1 ? 1 : 1.1)]);
    if (m.fixed || two) { const low = -R - Math.max(0.5 * R, m.mass < 4000 ? 0.75 * k : 1.1 * k), half = 0.95 * R + 0.35 * k, r = Math.min(0.55, 0.2 + m.mass / 30000) * k, x = m.nose ? 0.62 * slim : 0.02; for (const y of [-1, 1]) { legs.push([[x, 0.6 * R * y, -0.7 * R], [x + 0.03, half * y, low]]); wheels.push([x + 0.03, half * y, low, r, 0.35 * r]); } if (m.nose) { const f = nose * 0.72; legs.push([[f, 0, -0.5 * R], [f, 0, low]]); wheels.push([f, 0, low, 0.85 * r, 0.3 * r]); } else wheels.push([end - 0.06 * long, 0, -0.25 * R, 0.4 * r, 0.15 * r]); }
    if (two) for (const f of [0.3, 0.78]) for (const y of [-1, 1]) for (const c of [0.15, 0.7]) { const a = onWing(f, wings[0]), b = onWing(f, wings[1]); struts.push([[a[0] + c * a[3], y * a[1], a[2]], [b[0] + c * b[3], y * b[1], b[2]]]); }
    else if (m.wing === 'h' && m.fixed && m.mass < 6000) for (const y of [-1, 1]) { const a = onWing(0.48); struts.push([[a[0] + 0.3 * a[3], y * 0.9 * R, -0.62 * R], [a[0] + 0.38 * a[3], y * a[1], a[2]]]); }
    const cabin = m.airliner || m.kind === 'Business' && (m.mass > 4500 || m.jet), pitch = (m.airliner ? (m.first < 1955 ? 1.1 : 0.8) : 1) * k; return { pods, props, struts, legs, wheels, wide: 0.06 * k ** 0.5, cabin: cabin ? [nose + Math.min(0.2 * long, 3.6 * R), end - Math.min(0.32 * long, 5.2 * R), 0.24 * R, pitch] : null, map: [nose, end, R / 0.56, R], double: m.mass > 330000 && m.count === 4 && m.first > 1965 ? (m.name.includes('A380') ? 1 : 0.35) : 0 };
  }
})();
