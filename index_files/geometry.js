/* Model geometry in lattice cells. x runs downstream, y runs up. Angles in degrees at the API. */
(function (root) {
  const RAD = Math.PI / 180;
  const HINGE = 0.7;
  const POINTS = 28;
  const TRAILING_HALF_THICKNESS = 0.0035;

  /** Upper and lower surface of a NACA 4-digit section at chord fraction x. */
  function nacaSurface(x, spec) {
    const { camber: m, camberAt: p, thickness: t } = spec;
    const half = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4)
      + TRAILING_HALF_THICKNESS * x;
    const front = x < p;
    const yc = m === 0 ? 0 : front ? (m / p ** 2) * (2 * p * x - x * x) : (m / (1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x);
    const slope = m === 0 ? 0 : front ? (2 * m / p ** 2) * (p - x) : (2 * m / (1 - p) ** 2) * (p - x);
    const th = Math.atan(slope);
    return {
      upper: [x - half * Math.sin(th), yc + half * Math.cos(th)],
      lower: [x + half * Math.sin(th), yc - half * Math.cos(th)],
      yc, half,
    };
  }

  /** Closed outline of the section between two chord fractions, unit chord, anticlockwise from the rear top. */
  function sectionOutline(from, to, spec) {
    const upper = [], lower = [];
    for (let i = 0; i <= POINTS; i++) {
      const s = i / POINTS;
      const x = from + (to - from) * (from === 0 ? 1 - Math.cos((s * Math.PI) / 2) : s);
      const surface = nacaSurface(x, spec);
      upper.push(surface.upper);
      lower.push(surface.lower);
    }
    return upper.reverse().concat(from === 0 ? lower.slice(1) : lower);
  }

  /** Rotate clockwise (nose up for flow from the left) by deg about a pivot. */
  function pitch(point, pivot, deg) {
    const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
    const dx = point[0] - pivot[0], dy = point[1] - pivot[1];
    return [pivot[0] + c * dx + s * dy, pivot[1] - s * dx + c * dy];
  }

  const NACA4412 = { camber: 0.04, camberAt: 0.4, thickness: 0.12 };

  /** Wing with a plain flap hinged at 70% chord. Pivot is the quarter chord. */
  function wing({ pivot, chord, angle, flap, angleRate = 0, flapRate = 0 }) {
    const place = ([x, y]) => [pivot[0] + (x - 0.25) * chord, pivot[1] + y * chord];
    const h = nacaSurface(HINGE, NACA4412);
    const hinge0 = place([HINGE, h.yc]);
    const main = sectionOutline(0, HINGE, NACA4412).map((q) => pitch(place(q), pivot, angle));
    const tail = sectionOutline(HINGE, 1, NACA4412).map((q) => pitch(pitch(place(q), hinge0, flap), pivot, angle));
    const hinge = pitch(hinge0, pivot, angle);
    const pitching = [pivot[0], pivot[1], -angleRate * RAD];
    const flapping = [hinge[0], hinge[1], -flapRate * RAD];
    const still = [0, 0, 0];
    return {
      polygons: [
        { points: main, spin: pitching, spin2: still, body: 0 },
        { points: tail, spin: pitching, spin2: flapping, body: 0 },
      ],
      circles: [{ centre: hinge, radius: h.half * chord, spin: pitching, spin2: flapping, body: 0 }],
      hinge,
    };
  }

  /** One or more round cylinders. surfaceSpeed is in lattice units, positive anticlockwise. */
  function cylinders(list) {
    return {
      polygons: [],
      circles: list.map((c, i) => ({
        centre: c.centre, radius: c.radius, body: i,
        spin: [c.centre[0], c.centre[1], (c.surfaceSpeed || 0) / c.radius], spin2: [0, 0, 0],
      })),
    };
  }

  root.Tunnel = root.Tunnel || {};
  root.Tunnel.geometry = { nacaSurface, sectionOutline, pitch, wing, cylinders, NACA4412, HINGE };
})(typeof window === "undefined" ? globalThis : window);
