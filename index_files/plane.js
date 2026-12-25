/* The aeroplane's shape in metres: x towards the tail, y towards the right wingtip, z up. An original light high-wing design. */
var Plane = {};
(function () {
  const RADIANS = Math.PI / 180;
  /* Lifting surfaces. root and tip give [x of the front edge, y, z, chord]; the last row of panels is the moving part. */
  const HALVES = [
    { name: 'wing', root: [0, 0, 0.78, 1.65], tip: [0.18, 5.5, 0.94, 1.2], chordwise: 4, spanwise: 16, camber: 0.02, twist: 1.5, moving: 'ailerons', from: 0.5, to: 0.94, thick: 0.12 },
    { name: 'tail', root: [5.0, 0, 0.12, 1.05], tip: [5.25, 1.75, 0.12, 0.72], chordwise: 3, spanwise: 7, camber: 0, twist: -1.5, moving: 'elevator', from: 0, to: 1, thick: 0.09 },
  ];
  const FIN = { name: 'fin', root: [4.55, 0, 0.3, 1.5], tip: [5.45, 0, 1.95, 0.75], chordwise: 3, spanwise: 7, camber: 0, twist: 0, moving: 'rudder', from: 0, to: 1, thick: 0.09, upright: true };
  const mirror = (s) => ({ ...s, side: -1, root: [s.tip[0], -s.tip[1], s.tip[2], s.tip[3]], tip: [s.root[0], -s.root[1], s.root[2], s.root[3]], from: 1 - s.to, to: 1 - s.from });
  Plane.surfaces = [...HALVES.flatMap((s) => [mirror(s), { ...s, side: 1 }]), { ...FIN, side: 1 }];
  Plane.AREA = 2 * 5.5 * ((1.65 + 1.2) / 2); Plane.SPAN = 11; Plane.CHORD = Plane.AREA / Plane.SPAN;
  Plane.BALANCE = [0.52, 0, 0.35]; // centre of gravity, a little ahead of where the whole aeroplane's lift grows
  Plane.SPEED = 50; Plane.DENSITY = 1.225;

  const mix = (a, b, f) => a.map((v, i) => v + f * (b[i] - v));
  /* Spanwise stations bunched towards the wingtips, where the lift falls off fastest. */
  const stations = (s) => Array.from({ length: s.spanwise + 1 }, (_, j) => { const f = j / s.spanwise; return s.upright ? f : s.side > 0 ? Math.sin((f * Math.PI) / 2) * 0.6 + f * 0.4 : 1 - (Math.sin(((1 - f) * Math.PI) / 2) * 0.6 + (1 - f) * 0.4); });
  /* Flat panels. The curve and twist of the section enter only as the direction each panel faces. */
  Plane.panels = function (surfaces = Plane.surfaces) {
    const panels = [];
    surfaces.forEach((s, which) => {
      const cuts = s.even ? Array.from({ length: s.spanwise + 1 }, (_, j) => j / s.spanwise) : stations(s), n = s.chordwise;
      for (let j = 0; j < s.spanwise; j++) {
        const [a, b, m] = [cuts[j], cuts[j + 1], (cuts[j] + cuts[j + 1]) / 2].map((f) => mix(s.root, s.tip, f)), at = (p, f) => [p[0] + f * p[3], p[1], p[2]];
        for (let i = 0; i < n; i++) {
          const middle = (i + 0.75) / n, slope = 4 * s.camber * (1 - 2 * middle) - s.twist * RADIANS; // rise of the surface towards the tail
          panels.push({ which, i, j, left: at(a, (i + 0.25) / n), right: at(b, (i + 0.25) / n), control: at(m, middle), corners: [at(a, i / n), at(b, i / n), at(b, (i + 1) / n), at(a, (i + 1) / n)], slope, last: i === n - 1, moving: i === n - 1 && m && (cuts[j] + cuts[j + 1]) / 2 > s.from && (cuts[j] + cuts[j + 1]) / 2 < s.to ? s.moving : null, side: s.side, upright: !!s.upright, tilt: Math.atan2(s.tip[2] - s.root[2], s.tip[1] - s.root[1]) });
        }
      }
    });
    return panels;
  };
  /* Trailing edge down is positive for the elevator; right aileron down is negative, so positive ailerons roll right; positive rudder swings the nose right. */
  Plane.deflection = (panel, controls) => (panel.moving === 'elevator' ? controls.elevator : panel.moving === 'ailerons' ? -panel.side * controls.ailerons : panel.moving === 'rudder' ? controls.rudder : 0) * RADIANS;
  /* The direction a panel faces: square to its slope, less any deflection. */
  Plane.facing = function (panel, controls) {
    const turn = (panel.upright ? 0 : panel.slope) - Plane.deflection(panel, controls), s = Math.sin(turn), c = Math.cos(turn);
    if (panel.upright) return [-s, -c, 0]; // the fin's panels run upwards, so they face left
    return [-s, -Math.sin(panel.tilt) * c, Math.cos(panel.tilt) * c];
  };

  /* Body: [x, half width, height of the middle, half height]. */
  Plane.BODY = [[-2.35, 0.02, 0.0, 0.02], [-2.28, 0.2, 0.0, 0.2], [-2.0, 0.36, 0.0, 0.36], [-1.4, 0.48, 0.0, 0.46], [-0.7, 0.54, 0.0, 0.52], [-0.2, 0.56, 0.1, 0.62], [0.2, 0.56, 0.16, 0.68], [1.0, 0.56, 0.16, 0.68], [1.7, 0.5, 0.15, 0.62], [2.5, 0.38, 0.14, 0.46], [3.6, 0.25, 0.13, 0.3], [4.8, 0.15, 0.12, 0.2], [5.9, 0.05, 0.12, 0.1], [6.0, 0.01, 0.12, 0.02]];
  Plane.bodyAt = function (x) { const b = Plane.BODY; if (x < b[0][0] || x > b.at(-1)[0]) return null; let k = 1; while (b[k][0] < x) k++; return mix(b[k - 1], b[k], (x - b[k - 1][0]) / (b[k][0] - b[k - 1][0])); };
})();
