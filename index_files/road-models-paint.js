/* Paint for real models: windows follow the roof line of the body type, lamps and grille follow the years. Used inside the body program of road-paint.js. */
Tunnel.ROAD_MODELS = { MODEL: `
    float roofAt(float x) { float t = clamp((x + 2.4) / 4.8 * 23.0, 0.0, 22.999); int i = int(t); return mix(roofs[i], roofs[i + 1], fract(t)); }
    const Skin CHROME = Skin(vec3(0.55, 0.57, 0.58), 1.0, 0.05, vec3(0)), LAMP = Skin(vec3(0.8), 1.0, 0.0, vec3(0.42, 0.46, 0.5)), REAR = Skin(vec3(0.5, 0.0, 0.01), 0.8, 0.0, vec3(0.9, 0.015, 0.02));
    Skin metal(bool bright) { if (bright) return CHROME; return TRIM; }
    /* nose: kind of lamps, kind of grille, height of the bonnet's edge. rear: kind of tail lamps, height of the boot's edge. The kinds are listed in road-faces.js. */
    void light(inout Skin s, float d, bool ring) { cover(s, metal(ring), d - (ring ? 0.018 : 0.01)); cover(s, Skin(vec3(0.2, 0.22, 0.23), 1.0, 0.0, vec3(0.03)), d); cover(s, LAMP, d + 0.03); }
    void nosePaint(inout Skin s, vec3 p, bool old, bool proto) {
      float Y = abs(p.y), year = about.y, L = clamp(nose.z - 0.13, 0.5, 0.86); vec2 q = vec2(Y, p.z); int lamp = int(nose.x + 0.5), grille = int(nose.y + 0.5); bool chrome = year < 1980.0; Skin plate = Skin(vec3(0.75), 0.3, 0.4, vec3(0));
      if (old) { cover(s, CHROME, slab(q, vec2(0.0, 0.66), vec2(0.27, 0.26), 0.08)); if (abs(mod(p.y, 0.034) - 0.017) < 0.009 && slab(q, vec2(0.0, 0.66), vec2(0.24, 0.23), 0.06) < 0.0) s = TRIM; return; }
      if (year >= 1990.0 && !proto) cover(s, TRIM, slab(q, vec2(0.0, 0.3), vec2(0.56, 0.045), 0.03)); /* the lower intake of modern bumpers */
      if (year < 1974.0) cover(s, CHROME, abs(p.z - 0.42) - 0.04); else if (year < 1992.0) cover(s, TRIM, abs(p.z - 0.42) - 0.055);
      float g = 9.0, bars = 9.0; bool shiny = chrome;
      if (grille == 1) g = slab(q, vec2(0.0, 0.33), vec2(0.5, 0.06), 0.05); else if (grille == 2) { if (year < 1998.0) cover(s, TRIM, slab(q, vec2(0.0, L), vec2(0.76, 0.08), 0.02)); float tall = year > 2019.0 ? 0.15 : year < 1962.0 ? 0.17 : 0.075, wide = year > 1996.0 ? 0.12 : 0.062; g = slab(q, vec2(wide + 0.012, L - 0.4 * (tall - 0.075)), vec2(wide, tall), 0.035); bars = abs(mod(p.y, 0.03) - 0.015) - 0.004; shiny = true; }
      else if (grille == 3) { g = slab(q, vec2(0.0, L - 0.05), vec2(0.23, 0.17), 0.015); bars = abs(mod(p.y, 0.034) - 0.017) - 0.008; shiny = true; } else if (grille == 4) g = max(slab(vec2(mod(Y + 0.045, 0.09) - 0.045, p.z), vec2(0.0, L - 0.02), vec2(0.024, 0.11), 0.02), Y - 0.315);
      else if (grille == 5) { g = slab(q, vec2(0.0, L), vec2(0.8, 0.085), 0.02); bars = abs(mod(p.z, 0.03) - 0.015) - 0.004; } else if (grille == 6) { g = slab(q, vec2(0.0, 0.5), vec2(0.32 + 0.35 * (p.z - 0.5), 0.17), 0.05); bars = abs(mod(p.z, 0.036) - 0.018) - 0.004; }
      else if (grille == 7) { g = slab(q, vec2(0.0, L), vec2(0.74, 0.07), 0.02); bars = abs(mod(p.z, 0.026) - 0.013) - 0.002; } else if (grille == 8) { g = (length(vec2(Y / 0.42, (p.z - 0.53) / 0.12)) - 1.0) * 0.12; bars = min(abs(mod(p.y, 0.05) - 0.025), abs(mod(p.z, 0.05) - 0.025)) - 0.003; }
      else if (grille == 9) { g = max(Y - 0.03 - 0.36 * (p.z - 0.34), max(p.z - L - 0.06, 0.36 - p.z)); g = min(g, slab(q, vec2(0.34, 0.44), vec2(0.15, 0.03), 0.02)); shiny = true; } else if (grille == 10) { g = slab(q, vec2(0.0, L - 0.02), vec2(0.36, 0.1), 0.02); bars = abs(mod(p.z, 0.04) - 0.02) - 0.004; shiny = true; }
      if (g < 8.0) { if (shiny) cover(s, CHROME, g - 0.016); cover(s, TRIM, g); if (g < -0.004) { if (shiny || chrome) cover(s, CHROME, bars); else cover(s, Skin(vec3(0.06), 0.5, 0.4, vec3(0)), bars); } }
      bool ring = chrome; float d = 9.0;
      if (lamp == 0) d = length(q - vec2(0.62, L)) - 0.09; else if (lamp == 1) d = min(length(q - vec2(0.68, L)), length(q - vec2(0.5, L))) - 0.068; else if (lamp == 2) d = slab(q, vec2(0.63, L), vec2(0.14, 0.062), 0.012);
      else if (lamp == 3) d = slab(vec2(Y, p.z - 0.16 * (Y - 0.62)), vec2(0.64, L), vec2(0.17, 0.058), 0.045); else if (lamp == 4) d = slab(vec2(Y, p.z - 0.1 * (Y - 0.62)), vec2(0.66, L + 0.01), vec2(0.19, 0.034), 0.02); else if (lamp == 5) d = slab(q, vec2(0.0, L + 0.06), vec2(0.86, 0.013), 0.005);
      else if (lamp == 6) d = (length(vec2((Y - 0.66) / 0.1, (p.z - L - 0.01) / 0.125)) - 1.0) * 0.1; else if (lamp == 8) d = slab(q, vec2(0.69, L - 0.03), vec2(0.075, 0.13), 0.06);
      if (lamp == 7) { gap(s, abs(slab(q, vec2(0.6, L + 0.03), vec2(0.14, 0.05), 0.015))); cover(s, Skin(vec3(0.7, 0.3, 0.02), 0.8, 0.0, vec3(0.1, 0.04, 0.0)), slab(q, vec2(0.62, 0.5), vec2(0.11, 0.022), 0.01)); } else if (lamp == 5) cover(s, LAMP, d); else light(s, d, ring);
      if (proto) return; cover(s, plate, slab(vec2(p.y, p.z), vec2(0.0, 0.4), vec2(0.21, 0.045), 0.01));
    }
    void tailPaint(inout Skin s, vec3 p) {
      float Y = abs(p.y), year = about.y, D = clamp(rear.y - 0.15, 0.62, 0.98), d = 9.0; vec2 q = vec2(Y, p.z); int kind = int(rear.x + 0.5); bool ring = year < 1980.0;
      if (kind == 0) d = slab(q, vec2(0.7, D), vec2(0.13, 0.07), 0.035); else if (kind == 1) d = slab(q, vec2(0.79, D - 0.03), vec2(0.055, 0.15), 0.025); else if (kind == 2) d = slab(q, vec2(0.0, D + 0.03), vec2(0.82, 0.024), 0.015); else if (kind == 3) d = length(q - vec2(0.68, D - 0.04)) - 0.062;
      else if (kind == 4) d = min(length(q - vec2(0.7, D)), length(q - vec2(0.51, D))) - 0.075; else if (kind == 5) d = slab(q, vec2(0.6, D), vec2(0.21, 0.062), 0.015); else d = slab(q, vec2(0.62, D + 0.01), vec2(0.2, 0.026), 0.02);
      cover(s, metal(ring), d - 0.012); cover(s, REAR, d); if (kind == 5 || kind == 1) cover(s, Skin(vec3(0.75, 0.3, 0.02), 0.8, 0.0, vec3(0.2, 0.08, 0.0)), max(d + 0.008, kind == 5 ? 0.72 - Y : D + 0.05 - p.z));
      if (year < 1974.0) cover(s, CHROME, abs(p.z - 0.44) - 0.04); else if (year < 1992.0) cover(s, TRIM, abs(p.z - 0.44) - 0.055); cover(s, Skin(vec3(0.75), 0.3, 0.4, vec3(0)), slab(vec2(p.y, p.z), vec2(0.0, 0.6), vec2(0.21, 0.05), 0.012));
    }
    Skin model(vec3 p, vec3 f) {
      Skin s = Skin(coat, 1.0, 0.0, vec3(0)); float Y = abs(p.y), belt = about.z + 0.055, year = about.y; int kind = int(about.x + 0.5); vec2 q = p.xz; bool old = kind == 2, proto = kind == 3; float edge = year < 1980.0 ? 0.022 : 0.0;
      if (proto && p.x > 1.95 && p.z > 1.03) return Skin(vec3(0.022, 0.024, 0.026), 0.55, 0.25, vec3(0));
      if (old && p.z < 0.93 && (Y > 0.74 || p.z < 0.33)) { Skin t = Skin(vec3(0.012), 0.9, 0.1, vec3(0)); return t; } /* mudguards and steps */
      if (abs(f.y) > 0.45) {
        float roof = roofAt(q.x), window = max(max(belt + about.w * q.x - q.y, q.y - roof + 0.085), max(windows.x - q.x, q.x - windows.y)); cover(s, metal(year < 1985.0), window - 0.014 - 0.5 * edge); cover(s, GLASS, window);
        cover(s, TRIM, max(abs(q.x - windows.z - 0.1 * (q.y - 1.0)) - 0.026, window)); cover(s, TRIM, max(abs(q.x - windows.w + 0.3 * (q.y - 1.0)) - 0.013, window));
        float low = old ? 0.36 : 0.27, B = windows.z, A = max(windows.x, -0.95); if (!proto || q.x < 0.6) { gap(s, min(min(stroke(q, vec2(A, low + 0.08), vec2(A + 0.03, belt)), stroke(q, vec2(B, low), vec2(B, belt))), stroke(q, vec2(A + 0.05, low), vec2(B, low)))); if (windows.w < 5.0) gap(s, min(stroke(q, vec2(B, low), vec2(0.86, low)), min(stroke(q, vec2(0.86, low), vec2(1.0, 0.62)), stroke(q, vec2(1.0, 0.62), vec2(windows.w, belt))))); gap(s, abs(slab(q, vec2(B - 0.17, belt - 0.13), vec2(0.08, 0.013), 0.012))); if (windows.w < 5.0) gap(s, abs(slab(q, vec2(windows.w - 0.22, belt - 0.12), vec2(0.08, 0.013), 0.012))); }
        if (kind == 1 && year < 1975.0) cover(s, CHROME, max(abs(p.z - 0.62) - 0.012, abs(p.x) - 1.95));
      } else if (p.z > belt - 0.06) {
        float narrow = 0.76 - 0.36 * max(0.0, p.z - 0.93); if (old) narrow = 0.55;
        float screen = max(max(glass.x + 0.03 * p.y * p.y - p.x, p.x - glass.y + 0.06 * p.y * p.y), Y - narrow), rear = max(max(glass.z - p.x, p.x - glass.w), max(Y - narrow + 0.04, belt + 0.04 - p.z));
        if (f.x < 0.2) { cover(s, TRIM, screen - 0.018); cover(s, GLASS, screen); } if (f.x > -0.2) { cover(s, TRIM, rear - 0.016); cover(s, GLASS, rear); }
        if (p.x < glass.x - 0.1 && f.z > 0.3) gap(s, old ? Y : abs(Y - 0.72));
      } else { if (p.x < glass.x - 0.1 && f.z > 0.3 && !proto) gap(s, old ? Y : abs(Y - 0.74)); if (p.x > 2.0 && f.z > 0.3) gap(s, max(abs(p.x - 2.1), Y - 0.7)); }
      if (p.x < -1.75 && f.x < -0.15) nosePaint(s, p, old, proto); if (p.x > 1.9 && f.x > 0.2 && !old) tailPaint(s, p);
      cover(s, TRIM, p.z - (old ? 0.32 : 0.232)); return s;
    }
    /* size: front, back, half width, height, in metres. */
    Skin bus(vec3 p, vec3 f) {
      Skin s = Skin(coat, 0.85, 0.05, vec3(0)); float H = size.w, W = size.z, Y = abs(p.y), one = about.x > 1.5 ? 0.5 * H : H; bool modern = about.y >= 1990.0; float foot = min(1.35, 0.42 * one), head = one - (about.x > 1.5 ? 0.42 : 0.4);
      if (p.z > H - 0.02 || (f.z > 0.75 && p.z > 0.8 * H)) return Skin(vec3(0.72, 0.73, 0.72), 0.3, 0.4, vec3(0));
      if (abs(f.y) > 0.6) {
        for (int d = 0; d < 2; d++) { if (d == 1 && about.x < 1.5) break; float up = d == 0 ? 0.0 : 0.5 * H - 0.12, band = max(max(foot + up - p.z, p.z - head - up), max(size.x + 0.35 - p.x, p.x - size.y + 0.45)); cover(s, TRIM, band - 0.03); float bar = abs(mod(p.x - size.x, 1.42) - 0.71) - (modern ? 0.018 : 0.05); if (modern) { cover(s, GLASS, band); gap(s, max(abs(mod(p.x - size.x, 1.42) - 0.71), band)); } else cover(s, GLASS, max(band, -bar)); }
        float door = slab(p.xz, vec2(size.x + 0.95, 0.5 * (0.36 + head)), vec2(0.52, 0.5 * (head - 0.36)), 0.05); if (p.y < 0.0) { cover(s, TRIM, door - 0.03); cover(s, GLASS, door); gap(s, max(abs(p.x - size.x - 0.95), door)); }
        cover(s, Skin(vec3(0.8, 0.79, 0.74), 0.8, 0.05, vec3(0)), abs(p.z - foot + 0.17) - 0.045);
      } else if (p.x > size.x + 0.7 && p.x < size.y - 0.7) { s = TRIM; } else if (f.x < 0.0) { float screen = slab(vec2(p.y, p.z), vec2(0.0, 0.5 * (foot + head) - 0.06), vec2(W - 0.13, 0.5 * (head - foot) + 0.1), 0.12); cover(s, TRIM, screen - 0.03); cover(s, GLASS, screen); if (!modern) cover(s, TRIM, max(Y - 0.02, screen)); if (about.x > 1.5) { float upper = slab(vec2(p.y, p.z), vec2(0.0, 0.5 * (foot + head) + 0.5 * H - 0.12), vec2(W - 0.15, 0.5 * (head - foot)), 0.1); cover(s, TRIM, upper - 0.03); cover(s, GLASS, upper); }
        cover(s, Skin(vec3(0.02), 0.4, 0.4, vec3(1.5, 0.75, 0.05) * step(0.5, fract(p.y * 9.0)) * step(abs(p.z - head - 0.18), 0.05) * step(Y, 0.6)), slab(vec2(p.y, p.z), vec2(0.0, head + 0.18), vec2(0.72, 0.1), 0.03)); cover(s, LAMP, modern ? slab(vec2(Y, p.z), vec2(W - 0.3, 0.72), vec2(0.17, 0.07), 0.04) : length(vec2(Y - W + 0.32, p.z - 0.75)) - 0.1);
      } else { float back = slab(vec2(p.y, p.z), vec2(0.0, 0.5 * (foot + head) + 0.12), vec2(W - 0.3, 0.5 * (head - foot) - 0.1), 0.1); cover(s, TRIM, back - 0.03); cover(s, GLASS, back); cover(s, REAR, slab(vec2(Y, p.z), vec2(W - 0.16, 0.95), vec2(0.06, 0.2), 0.03)); if (abs(mod(p.z, 0.07) - 0.035) < 0.012 && Y < 0.6 && p.z > 0.55 && p.z < foot - 0.2) s = TRIM; }
      if (abs(p.x - about.w) < 0.5) { s = Skin(vec3(0.03), 0.1, 0.9, vec3(0)); s.base *= 0.6 + 0.8 * step(0.5, fract(p.x * 9.0)); } cover(s, TRIM, p.z - 0.42); return s;
    }` };
