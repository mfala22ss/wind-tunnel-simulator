/* Where the aeroplane is solid, and what its engines do to the air. Places are in the aeroplane's own axes, speeds in units of the open wind. */
(function () {
  const RADIANS = Math.PI / 180, MOST_ENGINES = 6, ROUGH = { light: 0.03, jet: 0.02 }; /* drag of skin, body and wheels as a share of wing area: typical values, not solved here */
  const thickness = (x, t) => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4), held = (v) => Math.max(0, Math.min(1, v));

  /* Distance to the skin of one wing, tailplane or fin; negative inside. */
  function toSurface({ root, tip, upright, camber, twist, thick }, p) {
    const across = upright ? 2 : 1, up = upright ? 1 : 2, f = (p[across] - root[across]) / (tip[across] - root[across]), g = held(f), front = root[0] + g * (tip[0] - root[0]), chord = root[3] + g * (tip[3] - root[3]), level = root[up] + g * (tip[up] - root[up]), u = (p[0] - front) / chord, w = held(u);
    const line = upright ? 0 : (4 * camber * w * (1 - w) - Math.tan(twist * RADIANS) * w) * chord, rise = Math.abs(p[up] - level - line) - thickness(w, thick) * chord, past = Math.hypot((u - w) * chord, (f - g) * (tip[across] - root[across])); return past > 0 ? Math.hypot(Math.max(0, rise), past) : rise;
  }
  /* Distance to a round body given by rows of [x, half width, middle, half height]. */
  function toBody(p) {
    const b = Plane.BODY, x = Math.max(b[0][0], Math.min(b.at(-1)[0], p[0])), [, wide, middle, high] = Plane.bodyAt(x), y = p[1], z = p[2] - middle, ring = (Math.hypot(y / wide, z / high) - 1) * Math.min(wide, high), past = p[0] - x; return past ? Math.hypot(Math.max(0, ring), past) : ring;
  }
  /* Engine housings behind a propeller. Jet engines are left open: air really does go in at the front and out at the back. */
  const toPod = ({ from: [x, y, z], long, half }, p) => { const s = p[0] - x, u = held(s / long), ring = Math.hypot(p[1] - y, p[2] - z) - 0.95 * half * Math.sqrt(Math.max(0.05, 4 * u * (1 - u))) , past = s - u * long; return past ? Math.hypot(Math.max(0, ring), past) : ring; };
  Plane.distance = (p) => { let d = toBody(p); for (const s of Plane.surfaces) d = Math.min(d, toSurface(s, p)); for (const pod of Plane.LOOK?.pods || []) if (!pod.open) d = Math.min(d, toPod(pod, p)); return d; };

  /* Where the engines push: [x, y, z, radius] of each propeller, or of each jet's nozzle. */
  Plane.engines = () => { const look = Plane.LOOK; if (!look) return [[-2.36, 0, 0, 0.92]]; return [...look.props.map(([x, y, z, blade]) => [x, y, z, blade]), ...look.pods.filter((q) => q.open).map(({ from: [x, y, z], long, half }) => [x + long, y, z, 0.62 * half])].slice(0, MOST_ENGINES); };
  Plane.roughDrag = () => (Plane.model?.jet ? ROUGH.jet : ROUGH.light);
  /* Froude's law of the actuator disc. A disc that pushes with this much thrust leaves air moving sqrt(1 + c) times as fast as the wind far behind it, c being the thrust over the disc's area and the wind's pressure; half of the gain has already happened at the disc. */
  Plane.jets = function (drag, times) { const list = Plane.engines(), all = times * (drag + Plane.roughDrag()) * Plane.AREA; return list.map(([x, y, z, r]) => ({ at: [x, y, z], r, gain: Math.sqrt(1 + all / list.length / (Math.PI * r * r)) - 1 })); };
  /* Adds the engines' push to a speed. The stream narrows as it speeds up, and air is drawn in from the sides to feed it, so none is made or lost. */
  Plane.blow = function (v, p, jets) {
    for (const { at, r, gain } of jets) {
      const s = p[0] - at[0], y = p[1] - at[1], z = p[2] - at[2], l = Math.hypot(s, r), u = 0.5 * gain * (1 + s / l), grow = (0.5 * gain * r * r) / l ** 3, edge = r * Math.sqrt((1 + 0.5 * gain) / (1 + u)), out = Math.hypot(y, z), t = held((out / edge - 0.85) / 0.3), inside = 1 - t * t * (3 - 2 * t), pull = -0.5 * grow * Math.min(1, (edge * edge) / Math.max(1e-9, out * out));
      v[0] += u * inside; v[1] += pull * y; v[2] += pull * z;
    }
    return v;
  };
  const list = (n) => Array.from({ length: MOST_ENGINES }, (_, i) => n(i));
  /* The same sum for shaders. */
  Plane.BLOW = `uniform vec4 jets[${MOST_ENGINES}]; uniform float gains[${MOST_ENGINES}];
    vec3 blown(vec3 p) { vec3 v = vec3(0); for (int i = 0; i < ${MOST_ENGINES}; i++) { if (gains[i] <= 0.0) continue; vec3 d = p - jets[i].xyz; float r = jets[i].w, l = length(vec2(d.x, r)), g = 0.5 * gains[i], u = g * (1.0 + d.x / l), grow = g * r * r / (l * l * l), edge = r * sqrt((1.0 + g) / (1.0 + u)), far = length(d.yz), pull = -0.5 * grow * min(1.0, edge * edge / max(1e-9, far * far)); v += vec3(u * (1.0 - smoothstep(0.85, 1.15, far / edge)), pull * d.y, pull * d.z); } return v; }`;
  Plane.sendJets = (gl, set, jets) => { gl.uniform4fv(set.jets, list((i) => (jets[i] ? [...jets[i].at, jets[i].r] : [0, 0, 0, 1])).flat()); gl.uniform1fv(set.gains, list((i) => jets[i]?.gain || 0)); };
})();
