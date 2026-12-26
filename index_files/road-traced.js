/* Cars whose outline was measured in a side-view photo (catalogue/outlines.py). The trace gives the height of the outline along the car, both ends of the underside,
   the wheels, the foot of the windscreen and of the rear glass, and the line under the windows. How wide the car is at each place still comes from the kind of body.
   The worker uses this file too. */
Tunnel.part(function (Tunnel) {
  const { min, max } = Math, DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_', FINE = 4095;
  /* Two letters hold a share from 0 to 1. */
  const share = (text) => Array.from({ length: text.length / 2 }, (_, i) => (64 * DIGITS.indexOf(text[2 * i]) + DIGITS.indexOf(text[2 * i + 1])) / FINE);
  /* Keeps only the points that shape a line (Douglas and Peucker): what is left out lies within NEAR metres of it, which takes the grain of the photo off the panels. */
  const NEAR = 0.011;
  function plain(points) {
    if (points.length < 3) return points; const [ax, az] = points[0], [bx, bz] = points.at(-1), l = Math.hypot(bx - ax, bz - az); let far = 0, at = 0;
    points.forEach(([x, z], i) => { const d = Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l; if (d > far) { far = d; at = i; } }); return far < NEAR ? [points[0], points.at(-1)] : [...plain(points.slice(0, at + 1)).slice(0, -1), ...plain(points.slice(at))];
  }
  /* A row of the catalogue with its outline, if one was measured: the car's own, or that of the most alike car that has one. */
  Tunnel.traced = function (row) {
    const book = Tunnel.OUTLINES, at = book && row && book.of[row.nth ?? Tunnel.MODELS.cars.indexOf(row)]; if (!at) return row;
    const out = { from: book.list[Math.abs(at) - 1], own: at > 0 }; return [...row.slice(0, 13), { name: out.from[0], own: out.own, data: out.from[1], marks: out.from[2], coat: out.own ? out.from[3] : null, photo: out.from.slice(4) }];
  };
  /* Everything saloon() needs, in metres. */
  const FLAT = 2; // flat panels from nose to tail: everything above the shoulder leans in, the bonnet and the lid as well as the cabin
  Tunnel.tracedShape = function (m, S, square) {
    const { data, marks } = m.trace, all = share(data), n = all.length - 12, up = all.slice(0, n), chin = all.slice(n, n + 6), heelUnder = all.slice(n + 6), [a, b, tyre, screen, head, end, glassEnd, belt0, belt1, side0, side1] = share(marks), [foot, heel] = square === FLAT ? [0.1, 0.97] : [screen, glassEnd], at = (i) => i / (n - 1), X = (s) => m.long * (s - 0.5), Z = (v) => v * m.high;
    const base = m.base || (b - a) * m.long, middle = X(0.5 * (a + b)), real = [-m.long / 2, max(-0.48 * m.long, middle - base / 2), min(0.48 * m.long, middle + base / 2), m.long / 2], read = (s) => { const t = min(n - 1.001, max(0, s * (n - 1))), i = t | 0; return up[i] + (t - i) * (up[i + 1] - up[i]); };
    const front = read(foot), back = read(heel), top = [], roof = [[X(foot) - 0.05, Z(front) - 0.1]], ride = min(0.2, max(0.11, 0.115 * m.high));
    up.forEach((v, i) => { const s = at(i); if (s < foot - 0.006 || s > heel + 0.006) top.push([X(s), Z(v)]); }); const cut = top.findIndex(([x]) => x > X(foot)), flat = back > belt1 + 0.07 ? [[X(heel) - 0.06, Z(belt1)]] : [], mids = [[X(foot), Z(front)], ...flat, [X(heel), Z(back)]]; // an upright tail: the body stays under the windows until it gets there
    if (cut < 0) top.push(...mids); else top.splice(cut, 0, ...mids);
    up.forEach((v, i) => { const s = at(i); if (s > foot + 0.004 && s < heel - 0.004) roof.push([X(s), Z(v)]); }); roof.push([X(heel), Z(back)], [min(m.long / 2 - 0.005, X(heel) + 0.05), Z(back) - 0.1]);
    const under = [...chin.map((v, i) => [real[0] + (i / 5) * max(0.1, real[1] - real[0] - 1.2 * tyre * m.long), Z(v)]), [real[1], ride], [real[2], ride], ...heelUnder.map((v, i) => { const from = min(real[3] - 0.1, real[2] + 1.2 * tyre * m.long); return [from + (i / 5) * (real[3] - from), Z(v)]; })].map(([x, z]) => [x, max(ride, z)]);
    /* From the tailfin years, an outline that climbs again behind the cabin is a fin on each side, and not the lid of the boot. */
    let fins = null; if (m.first > 1947 && m.first < 1967) { const rear = top.filter(([x]) => x > X(heel) - 0.001), low = rear.length && min(...rear.slice(0, -2).map((p) => p[1])), at = rear.findIndex((p) => p[1] === low), climb = max(...rear.slice(at).map((p) => p[1])) - low; if (at >= 0 && climb > 0.035) { fins = plain(rear.slice(at)); const start = top.length - rear.length + at; for (let i = start; i < top.length; i++) top[i] = [top[i][0], min(top[i][1], low - (0.35 * climb * (i - start)) / (top.length - start))]; } }
    const wide = 0.5 * m.wide, taper = square ? 0.86 : S.glass[2] < 1.4 ? 0.66 : 0.82, cabin = [[0, square ? 0.87 : 0.78], [0.3, 0.9], [0.55, 0.905], [0.8, 0.5 * (0.9 + taper) + 0.02], [1, taper]].map(([t, v]) => [X(foot) - 0.06 + t * (X(heel) - X(foot) + 0.12), v * wide]);
    return { real, fins, top: plain(top), roof: plain(roof), sides: side1 ? [X(side0), X(side1)] : null, bottom: under, cabin, belt: Z(0.5 * (belt0 + belt1)), belts: [Z(belt0), Z(belt1)], glass: [screen, head, end, glassEnd].map(X), read: (x) => Z(read(x / m.long + 0.5)), radius: tyre * m.long };
  };
});
