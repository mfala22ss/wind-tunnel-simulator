/* How the vehicles look: paint, glass, lamps, wheels and road, as small programs for the graphics card. Colours only; shapes come from shape3.js. */
(function () {
  const { MODEL } = Tunnel.ROAD_MODELS;
  /* The studio: a pale room with long soft lamps overhead. Paint and glass mirror it. */
  const STUDIO = `
    float slab(vec2 p, vec2 c, vec2 h, float r) { vec2 q = abs(p - c) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    float soft(float d, float w) { return 1.0 - smoothstep(-w, w, d); }
    vec3 studio(vec3 r) {
      vec3 wall = mix(vec3(0.60, 0.63, 0.65), vec3(0.16, 0.18, 0.20), smoothstep(0.02, 0.75, r.z)), ground = mix(vec3(0.30), vec3(0.07, 0.075, 0.08), smoothstep(0.0, -0.35, r.z)), c = mix(ground, wall, smoothstep(-0.015, 0.02, r.z));
      if (r.z > 0.02) { vec2 q = r.xy / r.z; c += 2.4 * soft(slab(q, vec2(0.15, 0.0), vec2(2.6, 0.34), 0.1), 0.05); c += 1.5 * soft(slab(vec2(q.x, abs(q.y)), vec2(0.0, 2.1), vec2(4.2, 0.42), 0.1), 0.1); c += 0.8 * soft(slab(vec2(q.x, abs(q.y)), vec2(0.0, 6.0), vec2(9.0, 1.2), 0.3), 0.5); }
      return c;
    }
    vec3 develop(vec3 c) { c = c * (1.0 + c * 0.12) / (1.0 + c * 0.55); return pow(c, vec3(1.0 / 2.2)); }`;
  const VERTEX = `#version 300 es
    in vec3 place, facing; in float press; uniform mat4 camera; uniform vec3 shift; uniform vec4 roll; out vec3 at, n, world; out float load;
    void main() { at = place; n = facing; vec3 p = place; if (roll.w > 0.0) { p = vec3(roll.x * place.x + roll.y * place.z, place.y * roll.z, roll.x * place.z - roll.y * place.x); n = vec3(roll.x * facing.x + roll.y * facing.z, facing.y * roll.z, roll.x * facing.z - roll.y * facing.x); } load = press; world = p + shift; gl_Position = camera * vec4(world, 1); }`;
  /* Panels, windows and lamps are drawn by where a point lies on the body, so their edges stay sharp at any zoom. */
  const BODY = `#version 300 es
    precision highp float; precision highp int; in vec3 at, n, world; in float load; uniform int look; uniform vec3 coat, eye; uniform float showLoad; uniform vec2 range; uniform sampler2D colours; uniform vec4 arches[4]; out vec4 colour;
    uniform vec4 real, drawn, glass, windows, about, size, nose, rear; uniform vec2 squeeze; uniform float roofs[24]; /* for real models: how the drawing was stretched, where its windows are, and its age */
    ${STUDIO}
    float PX; /* size of one pixel on the body, in metres */
    struct Skin { vec3 base; float shine; float rough; vec3 glow; };
    float side(vec2 p, vec2 a, vec2 b) { vec2 d = normalize(b - a); return d.x * (p.y - a.y) - d.y * (p.x - a.x); } /* above the line from a to b */
    float stroke(vec2 p, vec2 a, vec2 b) { vec2 e = b - a, d = p - a; return length(d - e * clamp(dot(d, e) / dot(e, e), 0.0, 1.0)); }
    const Skin GLASS = Skin(vec3(0.012, 0.018, 0.022), 1.0, 0.0, vec3(0)), TRIM = Skin(vec3(0.018), 0.25, 0.6, vec3(0));
    void gap(inout Skin s, float d) { float w = PX, k = (1.0 - smoothstep(0.004 - w, 0.004 + w, d)) * min(1.0, 0.008 / w); s.base *= 1.0 - 0.88 * k; s.shine *= 1.0 - 0.8 * k; }
    void cover(inout Skin s, Skin t, float d) { float w = PX, k = 1.0 - smoothstep(-w, w, d); s.base = mix(s.base, t.base, k); s.shine = mix(s.shine, t.shine, k); s.rough = mix(s.rough, t.rough, k); s.glow = mix(s.glow, t.glow, k); }
    Skin car(vec3 p, vec3 f) {
      Skin s = Skin(coat, 1.0, 0.0, vec3(0)); float Y = abs(p.y); vec2 q = p.xz; bool flank = abs(f.y) > 0.45;
      if (flank) {
        float window = max(max(-side(q, vec2(-0.93, 0.985), vec2(1.68, 1.05)), side(q, vec2(-0.93, 0.985), vec2(-0.2, 1.31))), max(side(q, vec2(-0.2, 1.33), vec2(0.6, 1.355)), max(side(q, vec2(0.5, 1.365), vec2(1.25, 1.21)), side(q, vec2(1.25, 1.22), vec2(1.72, 1.05)))));
        cover(s, TRIM, window - 0.016); cover(s, GLASS, window); cover(s, TRIM, max(abs(q.x - 0.3 - 0.12 * (q.y - 1.0)) - 0.028, window)); cover(s, TRIM, max(abs(q.x - 1.2 + 0.5 * (q.y - 1.0)) - 0.012, window));
        float doors = min(min(stroke(q, vec2(-0.86, 0.42), vec2(-0.83, 0.98)), stroke(q, vec2(-0.86, 0.42), vec2(-0.74, 0.27))), min(stroke(q, vec2(0.3, 0.27), vec2(0.3, 1.0)), min(stroke(q, vec2(-0.74, 0.27), vec2(0.86, 0.27)), min(stroke(q, vec2(0.86, 0.27), vec2(1.0, 0.62)), stroke(q, vec2(1.0, 0.62), vec2(1.3, 1.03)))))); gap(s, doors);
        gap(s, min(abs(slab(q, vec2(0.13, 0.83), vec2(0.085, 0.014), 0.012)), abs(slab(q, vec2(1.0, 0.85), vec2(0.085, 0.014), 0.012))));
      } else {
        float screen = max(p.x + 0.19 - 0.07 * p.y * p.y, max(-1.02 + 0.22 * p.y * p.y - p.x, Y - 0.76 + 0.36 * (p.z - 0.93)));
        float rear = max(max(0.78 - 0.05 * p.y * p.y - p.x, p.x - 1.86 + 0.12 * p.y * p.y), Y - 0.70 + 0.10 * (p.x - 0.78)), top = max(max(-0.12 - p.x, p.x - 0.72), Y - 0.545);
        if (f.z > 0.12) { cover(s, TRIM, screen - 0.018); cover(s, GLASS, screen); cover(s, GLASS, top); cover(s, TRIM, rear - 0.016); cover(s, GLASS, rear); }
        if (p.x < -1.0 && f.z > 0.3) gap(s, min(abs(Y - 0.74 - 0.05 * (p.x + 1.6)) + step(p.x, -2.02) * 9.0, max(abs(p.x + 2.03 - 0.16 * p.y * p.y), Y - 0.72)));
        if (p.x > 1.9) gap(s, max(abs(p.z - 0.72), Y - 0.62)); if (p.x > 1.88 && f.z > 0.3) gap(s, max(abs(p.x - 1.92 + 0.1 * p.y * p.y), Y - 0.7));
      }
      if (p.x < -1.7) { /* face: slim lamps joined by a dark band, a low intake */
        cover(s, TRIM, slab(vec2(Y, p.z), vec2(0.0, 0.29), vec2(0.62, 0.062), 0.03)); if (abs(mod(p.z, 0.028) - 0.014) < 0.004 && slab(vec2(Y, p.z), vec2(0.0, 0.29), vec2(0.6, 0.05), 0.02) < 0.0) s.base = vec3(0.07);
        cover(s, TRIM, slab(vec2(Y, p.z), vec2(0.78, 0.36), vec2(0.06, 0.09), 0.03)); float lamp = slab(vec2(Y, p.z - 0.05 * (Y - 0.62)), vec2(0.68, 0.605), vec2(0.21, 0.034), 0.02); cover(s, GLASS, lamp - 0.012); cover(s, Skin(vec3(0.9), 0.6, 0.0, vec3(2.6, 2.8, 3.0)), max(lamp + 0.008, 0.594 + 0.05 * (Y - 0.62) - p.z)); cover(s, Skin(vec3(0.5), 1.0, 0.0, vec3(0.35, 0.37, 0.4)), slab(vec2(mod(Y, 0.085), p.z - 0.05 * (Y - 0.62)), vec2(0.042, 0.585), vec2(0.026, 0.009), 0.006) + step(Y, 0.52) * 9.0 + step(0.86, Y) * 9.0);
      }
      if (p.x > 2.0) { float bar = slab(vec2(p.y, p.z), vec2(0.0, 0.90 + 0.02 * p.y * p.y), vec2(0.80, 0.026), 0.02); cover(s, GLASS, bar - 0.02); cover(s, Skin(vec3(0.5, 0.0, 0.01), 0.8, 0.0, vec3(1.5, 0.02, 0.03)), bar); cover(s, TRIM, p.z - 0.44 + 0.05 * Y); cover(s, Skin(vec3(0.75), 0.3, 0.4, vec3(0)), slab(vec2(p.y, p.z), vec2(0.0, 0.62), vec2(0.21, 0.05), 0.012)); }
      cover(s, TRIM, p.z - 0.232); return s;
    }
    Skin van(vec3 p, vec3 f) {
      Skin s = Skin(coat, 0.8, 0.1, vec3(0)); float Y = abs(p.y); vec2 q = p.xz;
      if (abs(f.y) > 0.5) {
        float cab = max(max(-side(q, vec2(-1.93, 1.42), vec2(-0.6, 1.42)), side(q, vec2(-1.93, 1.42), vec2(-1.36, 2.06))), max(q.y - 2.08, q.x + 0.68)); cover(s, TRIM, cab - 0.02); cover(s, GLASS, cab); cover(s, TRIM, max(cab, abs(q.x + 1.5) - 0.02));
        gap(s, min(min(stroke(q, vec2(-1.36, 0.8), vec2(-1.36, 1.4)), stroke(q, vec2(-0.6, 0.4), vec2(-0.6, 2.25))), min(stroke(q, vec2(0.75, 0.4), vec2(0.75, 2.25)), min(stroke(q, vec2(-0.6, 2.25), vec2(0.75, 2.25)), stroke(q, vec2(-1.2, 0.4), vec2(0.75, 0.4)))))); gap(s, stroke(q, vec2(0.85, 1.35), vec2(2.45, 1.35))); cover(s, TRIM, slab(q, vec2(0.0, 0.62), vec2(2.8, 0.045), 0.02)); cover(s, TRIM, slab(q, vec2(-0.75, 1.25), vec2(0.07, 0.02), 0.01));
      } else if (p.x < 0.0) { float screen = max(max(p.z - 2.16, 1.40 + 0.05 * p.y * p.y - p.z), Y - 0.86 + 0.09 * (p.z - 1.4)); if (f.x < -0.3) { cover(s, TRIM, screen - 0.02); cover(s, GLASS, screen); } }
      if (p.x < -2.1) { cover(s, TRIM, slab(vec2(Y, p.z), vec2(0.0, 0.74), vec2(0.5, 0.1), 0.04)); if (abs(mod(p.z, 0.05) - 0.025) < 0.006 && Y < 0.46 && abs(p.z - 0.74) < 0.08) s.base = vec3(0.12); cover(s, TRIM, p.z - 0.5); cover(s, Skin(vec3(0.8), 1.0, 0.0, vec3(0.9, 0.95, 1.0)), slab(vec2(Y, p.z), vec2(0.72, 0.84), vec2(0.11, 0.09), 0.04)); }
      if (p.x > 2.6) { gap(s, abs(p.y)); cover(s, GLASS, slab(vec2(Y, p.z), vec2(0.46, 1.72), vec2(0.32, 0.27), 0.05)); cover(s, Skin(vec3(0.5, 0.0, 0.01), 0.8, 0.0, vec3(0.7, 0.01, 0.01)), slab(vec2(Y, p.z), vec2(0.9, 1.1), vec2(0.045, 0.22), 0.02)); cover(s, TRIM, p.z - 0.52); cover(s, Skin(vec3(0.75), 0.3, 0.4, vec3(0)), slab(vec2(p.y, p.z), vec2(-0.45, 0.95), vec2(0.22, 0.05), 0.01)); }
      cover(s, TRIM, p.z - 0.34); return s;
    }
    Skin lorry(vec3 p, vec3 f) {
      float Y = abs(p.y); vec2 q = p.xz; bool box = p.x > -2.13 && p.z > 1.0; if (!box && p.x > -2.42 && p.z < 1.1) { Skin t = TRIM; if (abs(f.y) > 0.5 && Y > 1.05 && p.z > 0.5) t = Skin(vec3(0.5, 0.52, 0.53), 0.4, 0.4, vec3(0)); return t; }
      if (box) { Skin s = Skin(vec3(0.83, 0.84, 0.83), 0.35, 0.35, vec3(0)); if (abs(f.y) > 0.5) { cover(s, Skin(coat, 0.35, 0.35, vec3(0)), max(abs(p.z - 1.62 - 0.12 * (p.x - 1.4)) - 0.2 + 0.03 * p.x, 0.0) - 0.001); gap(s, abs(mod(p.x + 0.1, 1.16) - 0.58)); } cover(s, Skin(vec3(0.42), 0.6, 0.3, vec3(0)), min(p.z - 1.12, 3.67 - p.z));
        if (p.x > 4.8) { gap(s, abs(p.y)); cover(s, Skin(vec3(0.3), 0.7, 0.3, vec3(0)), min(abs(Y - 0.42), abs(Y - 0.86)) - 0.018); cover(s, Skin(vec3(0.5, 0, 0.01), 0.7, 0.0, vec3(0.7, 0.01, 0.01)), slab(vec2(Y, p.z), vec2(1.1, 1.16), vec2(0.11, 0.045), 0.02)); } return s; }
      Skin s = Skin(coat, 0.95, 0.0, vec3(0)); 
      if (f.x < -0.35 && p.z < 2.95) { float screen = slab(vec2(p.y, p.z), vec2(0.0, 2.17), vec2(1.02, 0.46), 0.08); cover(s, TRIM, screen - 0.03); cover(s, GLASS, screen); cover(s, TRIM, slab(vec2(p.y, p.z), vec2(0.0, 1.27), vec2(0.86, 0.26), 0.05)); if (abs(mod(p.z, 0.09) - 0.045) < 0.012 && slab(vec2(p.y, p.z), vec2(0.0, 1.27), vec2(0.8, 0.22), 0.03) < 0.0) s = Skin(vec3(0.35), 0.7, 0.2, vec3(0)); cover(s, TRIM, p.z - 0.56); cover(s, Skin(vec3(0.8), 1.0, 0.0, vec3(1.2, 1.25, 1.3)), slab(vec2(Y, p.z), vec2(0.93, 0.74), vec2(0.17, 0.08), 0.04)); }
      if (abs(f.y) > 0.5) { float window = max(slab(q, vec2(-3.88, 2.12), vec2(0.5, 0.42), 0.07), side(q, vec2(-4.42, 1.75), vec2(-4.2, 2.6))); cover(s, TRIM, window - 0.02); cover(s, GLASS, window); gap(s, min(min(stroke(q, vec2(-4.46, 1.1), vec2(-4.4, 1.7)), stroke(q, vec2(-3.3, 1.2), vec2(-3.3, 2.7))), min(stroke(q, vec2(-4.3, 2.7), vec2(-3.3, 2.7)), stroke(q, vec2(-4.46, 1.1), vec2(-4.1, 1.05))))); cover(s, TRIM, slab(q, vec2(-3.45, 1.5), vec2(0.08, 0.02), 0.01)); cover(s, TRIM, p.z - 0.5); if (Y > 1.24) cover(s, TRIM, -1.0); }
      return s;
    }
    Skin racer(vec3 p, vec3 f) {
      const Skin CARBON = Skin(vec3(0.022, 0.024, 0.026), 0.55, 0.25, vec3(0)); Skin s = Skin(coat, 1.0, 0.0, vec3(0)); float Y = abs(p.y);
      if (p.x < -2.13 && (Y > 0.16 || p.z < 0.2)) { s = CARBON; cover(s, Skin(coat, 1.0, 0.0, vec3(0)), 0.895 - Y); return s; } if (p.x > 1.84 && (p.z > 0.6 || Y > 0.4)) { s = CARBON; if (Y > 0.55) cover(s, Skin(coat, 1.0, 0.0, vec3(0)), 0.72 - p.z); else if (p.x > 2.3 && f.z > 0.0) s = Skin(coat, 1.0, 0.0, vec3(0)); if (p.z < 0.62 && Y < 0.05) cover(s, Skin(vec3(0.5, 0, 0), 0.8, 0.0, vec3(2.0, 0.02, 0.02)), slab(vec2(p.y, p.z), vec2(0.0, 0.46), vec2(0.04, 0.05), 0.01)); return s; }
      if (p.z < 0.14 || (p.x > 1.2 && p.z < 0.36)) return CARBON; if (abs(abs(p.x + 0.09) - 1.69) < 0.45 && Y > 0.36) return CARBON;
      if (p.x > -0.28 && p.x < 0.03 && Y < 0.13 && p.z > 0.66 && length(vec2(p.x + 0.12, p.z - 0.8)) < 0.155) { s = Skin(vec3(0.86), 1.0, 0.0, vec3(0)); cover(s, Skin(vec3(0.75, 0.04, 0.03), 1.0, 0.0, vec3(0)), abs(p.y) - 0.03); if (p.x < -0.13) cover(s, GLASS, abs(p.z - 0.81) - 0.032); return s; }
      if (p.z > 0.76 && p.x < 0.2) return CARBON; if (abs(p.x + 0.28) < 0.42 && Y < 0.21 && p.z < 0.66 && f.z > 0.0 && length(vec3((p.x + 0.28) / 0.42, Y / 0.21, (p.z - 0.72) / 0.24)) < 1.03) return Skin(vec3(0.02), 0.1, 0.9, vec3(0));
      if (Y > 0.4) cover(s, CARBON, 0.05 + 0.25 * (p.x + 0.7) - (p.z - 0.18)); else cover(s, CARBON, p.z - 0.37 - 0.05 * p.x); if (p.x < -0.5) cover(s, Skin(vec3(0.03, 0.05, 0.06), 1.0, 0.0, vec3(0)), abs(Y - 0.07) - 0.012); if (p.x > -0.78 && p.x < -0.6 && Y > 0.42) s = CARBON; return s;
    }
${MODEL}
    void main() {
      PX = 0.55 * length(fwidth(at)) + 0.0003; float X = at.x < real.y ? drawn.x + (at.x - real.x) * (drawn.y - drawn.x) / (real.y - real.x) : at.x < real.z ? drawn.y + (at.x - real.y) * (drawn.z - drawn.y) / (real.z - real.y) : drawn.z + (at.x - real.z) * (drawn.w - drawn.z) / (real.w - real.z); vec3 p = vec3(X, at.yz / squeeze); vec3 f = normalize(n), v = normalize(eye - world); if (dot(f, v) < 0.0) f = -f; vec3 g = normalize(n); Skin s; if (look == 0) s = car(p, g); else if (look == 1) s = lorry(p, g); else if (look == 2) s = racer(p, g); else if (look == 3) s = van(p, g); else if (look == 4) s = model(p, g); else s = bus(at, g);
      float hollow = 0.0; for (int i = 0; i < 4; i++) if (arches[i].w > 0.0 && abs(at.y) > arches[i].y) hollow = max(hollow, 1.0 - smoothstep(0.012, 0.03, length(at.xz - vec2(arches[i].x, arches[i].z)) - arches[i].w)); if (look != 2) { s.base = mix(s.base, vec3(0.012), hollow); s.shine *= 1.0 - 0.9 * hollow; }
      vec3 r = reflect(-v, f); float face = max(dot(f, v), 0.0), rim = pow(1.0 - face, 5.0), open = smoothstep(0.0, 0.5, at.z), lit = 0.34 + 0.5 * smoothstep(-0.6, 1.0, f.z) + 0.32 * max(dot(f, normalize(vec3(-0.35, sign(eye.y) * 0.45, 0.8))), 0.0);
      if (showLoad > 0.0 && (look == 2 || max(s.base.r, max(s.base.g, s.base.b)) > 0.03)) { vec3 c = texture(colours, vec2(clamp((load - range.x) / (range.y - range.x), 0.002, 0.998), 0.5)).rgb; s.base = pow(c, vec3(2.2)); s.shine *= 0.25; s.glow = vec3(0); }
      vec3 mirror = studio(r); float mirrored = s.shine * mix(0.06, 1.0, rim) * (1.0 - 0.7 * s.rough); vec3 c = s.base * lit * mix(0.45, 1.0, open) + mirror * mirrored * mix(0.35, 1.0, open) + s.base * mirror * 0.16 * s.shine + s.glow; colour = vec4(develop(c), 1);
    }`;
  /* A wheel lies in its own plane: x and z across it, y outwards. Tyre, rim, spokes, brake disc. */
  const WHEEL = `#version 300 es
    precision highp float; precision highp int; in vec3 at, n, world; in float load; uniform int look; uniform vec3 coat, eye, shift; uniform vec3 size; uniform float swept; out vec4 colour;
    ${STUDIO}
    /* What is seen at this distance from the middle, at this angle round the wheel; the last number is how much it shines, or -1 to leave that alone. */
    vec4 pattern(float r, float a, float w) {
      float glint = -1.0;
      vec3 metal = vec3(0.62, 0.64, 0.66), dark = vec3(0.02);
      if (look == 1 || look == 3) { float holes = length(vec2(r - 0.42, (mod(a, 0.6283) - 0.314) * 0.42)) - 0.055, nuts = length(vec2(r - 0.2, (mod(a, 0.6283) - 0.314) * 0.2)) - 0.02; metal = look == 3 ? vec3(0.25, 0.26, 0.27) : vec3(0.55); metal = mix(dark, metal, smoothstep(-w, w, holes)); metal = mix(vec3(0.8), metal, smoothstep(-w, w, nuts)); metal *= 0.75 + 0.4 * smoothstep(0.3, 0.6, r); }
      else if (look == 2) { metal = mix(vec3(0.02), vec3(0.05), smoothstep(0.0, w * 2.0, abs(mod(a, 0.5236) - 0.2618) * r - 0.012)); metal = mix(coat, metal, smoothstep(-w, w, abs(r - 0.6) - 0.02)); metal = mix(vec3(0.6), metal, smoothstep(-w, w, r - 0.09)); }
      else if (look == 6) { metal = mix(vec3(0.78), coat, smoothstep(-w, w, abs(r - 0.55) - 0.045)); metal = mix(vec3(0.74, 0.76, 0.77), metal, smoothstep(-w, w, r - 0.4)); metal *= 0.62 + 0.38 * smoothstep(0.0, 0.12, abs(r - 0.3)); glint = r < 0.4 ? 1.0 : 0.6; } /* a chrome cap on a painted steel wheel */
      else if (look == 7) { float slots = length(vec2(r - 0.45, (mod(a, 0.5236) - 0.2618) * 0.45)) - 0.052; metal = mix(dark, vec3(0.45, 0.46, 0.47), smoothstep(-w, w, slots)); metal = mix(vec3(0.6), metal, smoothstep(-w, w, r - 0.16)); metal *= 0.7 + 0.4 * smoothstep(0.25, 0.62, r); glint = 0.4; }
      else { float turn = 6.28318 / 5.0, s = abs(mod(a, turn) - 0.5 * turn), arm = abs(s * r - 0.055 - 0.05 * r) - 0.028 - 0.012 * r, gapD = max(arm, r - 0.69); float disc = abs(r - 0.36) - 0.15; vec3 back = mix(vec3(0.33, 0.33, 0.34) * (0.75 + 0.25 * sin(r * 300.0)), dark, smoothstep(-w, w, disc)); float held = atan(world.z - shift.z, world.x - shift.x); /* the brake caliper stays put while the wheel turns */ back = mix(back, vec3(0.5, 0.05, 0.03), smoothstep(0.5, 0.46, abs(held - 0.5)) * smoothstep(0.33, 0.35, r) * smoothstep(0.6, 0.58, r));
        float spoke = min(gapD, min(r - 0.13, abs(r - 0.69) - 0.028)); metal = mix(metal, back * 0.55, smoothstep(-w, w, spoke)); glint = mix(0.9, 0.1, smoothstep(-w, w, spoke)); }
      return vec4(metal, glint);
    }
    void main() {
      vec3 f = normalize(n), v = normalize(eye - world); float r = length(at.xz) / size.x, a = atan(at.z, at.x); vec3 base = vec3(0.028); float shine = 0.12, rim = look == 2 ? 0.66 : look == 1 ? 0.6 : look == 6 || look == 7 ? 0.65 : 0.735;
      float w = fwidth(r) + 0.001; if (r < rim + 0.5 && at.y > 0.0 && abs(f.y) > 0.25) {
        float k = 1.0 - smoothstep(rim - w, rim + w, r); int times = swept > 0.01 ? 9 : 1; vec4 seen = vec4(0); for (int i = 0; i < times; i++) seen += pattern(r, a + swept * (float(i) + 0.5 - 0.5 * float(times)) / float(times), w); seen /= float(times); vec3 metal = seen.rgb; if (seen.a >= 0.0) shine = mix(shine, seen.a, k);
        base = mix(base, metal, k);
      } else if (r > 0.97) base *= mix(0.75 + 0.25 * step(0.35, abs(fract(a * 14.0) - 0.5) * 2.0), 0.91, min(1.0, 14.0 * swept));
      if (look == 2 && r > 0.8 && r < 0.84) base = vec3(0.7, 0.55, 0.02);
      vec3 m = studio(reflect(-v, f)); float edge = pow(1.0 - max(dot(f, v), 0.0), 5.0), lit = 0.42 + 0.4 * smoothstep(-0.7, 1.0, f.z) + 0.25 * abs(f.y); colour = vec4(develop(base * lit * mix(0.55, 1.0, smoothstep(0.0, 0.6, world.z)) + m * shine * mix(0.1, 0.8, edge) + base * m * shine * 0.6), 1);
    }`;
  /* The road slides by under the vehicle and fades into the pale room. */
  const ROAD_VERTEX = `#version 300 es
    in vec2 corner; uniform mat4 camera; uniform vec4 plot; out vec2 at; void main() { at = mix(plot.xy, plot.zw, corner); gl_Position = camera * vec4(at, 0, 1); }`;
  const ROAD = `#version 300 es
    precision highp float; in vec2 at; uniform float moved, scale; uniform vec4 shadeBox; uniform vec3 lanes; uniform sampler2D shade; out vec4 colour;
    float grain(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + 1.0, vec2(127.1, 311.7)))) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
    void main() {
      float x = mod(at.x - moved, 720.0); vec2 w = fwidth(at) + 1e-4; float fine = exp(-6.0 * max(w.x, w.y)); vec3 c = vec3(0.735, 0.745, 0.75) + 0.04 * (grain(vec2(x, at.y) * vec2(38.0, 60.0)) - 0.5) * fine + 0.02 * (grain(vec2(x, at.y) * vec2(0.7, 2.6)) - 0.5);
      float Y = abs(at.y), dash = max(abs(Y - lanes.x) - 0.06 * lanes.z, abs(mod(x, 9.0 * lanes.z) - 4.5 * lanes.z) - 1.5 * lanes.z), edge = abs(Y - lanes.y) - 0.07 * lanes.z, line = min(dash, edge), k = max(w.y, line == dash ? min(w.x, 0.3) : 0.0); c = mix(vec3(0.97), c, smoothstep(-k, k, line));
      vec2 s = (at - shadeBox.xy) / (shadeBox.zw - shadeBox.xy); if (all(greaterThan(s, vec2(0))) && all(lessThan(s, vec2(1)))) c *= 1.0 - 0.86 * texture(shade, s).r;
      float far = smoothstep(2.4, 6.5, length(at * vec2(0.8, 1.25)) / scale); colour = vec4(mix(c, vec3(${Tunnel.AIR.map((c) => (c / 255).toFixed(4)).join(', ')}), far), 1);
    }`;
  /* Lines of the solver's boxes on one slice. They stop at the body and fade towards the borders. */
  const SHEET_VERTEX = `#version 300 es
    in vec3 place; in float away; uniform mat4 camera; out vec3 at; out float off; void main() { off = away; at = place; gl_Position = camera * vec4(place, 1); }`;
  const SHEET = `#version 300 es
    precision highp float; in vec3 at; in float off; uniform vec3 low, high, soft; uniform float ink; out vec4 colour;
    void main() { if (off < 0.0) discard; vec3 edge = smoothstep(vec3(0), soft, min(at - low, high - at)); colour = vec4(0.05, 0.12, 0.14, 1) * ink * edge.x * edge.y * edge.z; }`;
  Tunnel.ROAD_PAINT = { VERTEX, BODY, WHEEL, ROAD_VERTEX, ROAD, SHEET_VERTEX, SHEET };
  Tunnel.COATS = { car: [[0.006, 0.105, 0.125]], lorry: [[0.008, 0.13, 0.15]], racer: [[0.86, 0.5, 0.012]], van: [[0.74, 0.75, 0.74], [0.6, 0.27, 0.03]], model: [[0.006, 0.105, 0.125]], bus: [[0.52, 0.03, 0.02]] };
})();
