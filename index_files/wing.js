/* The wing: a NACA 4412 section of chord 5 cut into a main part and a flap with a slot between them.
   Every solver file registers itself in Tunnel.parts so the same code can also run in a background worker. */
var Tunnel = { parts: [] };
Tunnel.part = function (part) { Tunnel.parts.push(part); part(Tunnel); };

Tunnel.part(function (Tunnel) {
  const CHORD = 5, CAMBER = 0.04, CAMBER_AT = 0.4, THICKNESS = 0.12;
  const PIVOT = [1.25, -1];
  const LOWER_LIP = 0.92, UPPER_LIP = 1.44, FLAP_NOSE = [1.0, 0.055], FLAP_BLEND = 1.95;

  /* A point on the section: t is the fraction of chord, side is 1 for the top and -1 for the bottom. */
  function section(t, side) {
    const half = 5 * THICKNESS * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1036 * t ** 4);
    const front = t < CAMBER_AT, scale = CAMBER / (front ? CAMBER_AT ** 2 : (1 - CAMBER_AT) ** 2);
    const camber = scale * ((front ? 0 : 1 - 2 * CAMBER_AT) + 2 * CAMBER_AT * t - t * t);
    const slope = Math.atan(2 * scale * (CAMBER_AT - t));
    return [CHORD * (t - side * half * Math.sin(slope) - 0.5), CHORD * (camber + side * half * Math.cos(slope))];
  }
  /* Surface height at a given x, by bisection on t. */
  function surface(x, side) {
    let low = 0.02, high = 1;
    for (let i = 0; i < 40; i++) { const mid = (low + high) / 2; if (section(mid, side)[0] < x) low = mid; else high = mid; }
    return section(low, side)[1];
  }
  const bezier = (a, b, c, d, count) => Array.from({ length: count }, (_, i) => {
    const s = i / count, r = 1 - s;
    return [0, 1].map((k) => r ** 3 * a[k] + 3 * r * r * s * b[k] + 3 * r * s * s * c[k] + s ** 3 * d[k]);
  });

  /* Both outlines run anticlockwise. `corners` marks the sharp points. */
  function mainOutline() {
    const lowerLip = [LOWER_LIP, surface(LOWER_LIP, -1)], upperLip = [UPPER_LIP, surface(UPPER_LIP, 1)];
    const points = [], N = 400;
    for (let i = 0; i <= N; i++) { const p = section((1 - Math.cos((Math.PI * i) / N)) / 2, 1); if (p[0] < UPPER_LIP - 1e-3) points.unshift(p); }
    for (let i = 1; i <= N; i++) { const p = section((1 - Math.cos((Math.PI * i) / N)) / 2, -1); if (p[0] < LOWER_LIP - 1e-3) points.push(p); }
    const cove = bezier(lowerLip, [LOWER_LIP + 0.03, 0.2], [1.0, 0.252], upperLip, 80);
    return { points: points.concat(cove, [upperLip]), corners: [lowerLip, upperLip] };
  }
  function flapOutline() {
    const [noseX, noseY] = FLAP_NOSE, tail = [CHORD / 2, 0], blendY = surface(FLAP_BLEND, 1);
    const slope = (surface(FLAP_BLEND + 0.01, 1) - surface(FLAP_BLEND - 0.01, 1)) / 0.02;
    const top = [], bottomX = 1.3, bottomY = surface(bottomX, -1);
    for (let i = 0; i < 80; i++) { const x = tail[0] + (FLAP_BLEND - tail[0]) * (i / 80); top.push([x, i ? surface(x, 1) : 0]); }
    const crest = bezier([FLAP_BLEND, blendY], [FLAP_BLEND - 0.45, blendY - 0.45 * slope * 0.92], [noseX, noseY + 0.13], [noseX, noseY], 100);
    const belly = bezier([noseX, noseY], [noseX, noseY - 0.055], [noseX + 0.12, bottomY], [bottomX, bottomY], 60);
    const bottom = [];
    for (let i = 0; i < 80; i++) { const x = bottomX + (tail[0] - bottomX) * (i / 80); bottom.push([x, surface(x, -1)]); }
    return { points: top.concat(crest, belly, bottom), corners: [tail] };
  }
  /* Positive angles turn the nose up (clockwise with the wind blowing left to right). */
  Tunnel.turn = function (point, degrees, about = [0, 0]) {
    const a = (degrees * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), x = point[0] - about[0], y = point[1] - about[1];
    return [about[0] + c * x + s * y, about[1] - s * x + c * y];
  };
  Tunnel.CHORD = CHORD; Tunnel.PIVOT = PIVOT;
  Tunnel.wing = function (flapDegrees) {
    const flap = flapOutline(), move = (p) => Tunnel.turn(p, flapDegrees, PIVOT);
    return [mainOutline(), { points: flap.points.map(move), corners: flap.corners.map(move) }];
  };
});
