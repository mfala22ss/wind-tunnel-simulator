/* Draws the aeroplane and the lines and arrows around it with WebGL 2. */
(function () {
  const SOLID_VERTEX = `#version 300 es
    in vec3 place, facing; in float load, kind; uniform mat4 camera; uniform vec2 pixels; uniform float edge; out vec3 at, n; out float value, what;
    void main() { at = place; n = facing; value = load; what = kind; gl_Position = camera * vec4(place, 1);
      if (edge > 0.0) { vec4 ahead = camera * vec4(place + facing * 0.01, 1); vec2 d = (ahead.xy / ahead.w - gl_Position.xy / gl_Position.w) * pixels; float l = length(d); if (l > 1e-5) gl_Position.xy += d / l * edge * 2.0 / pixels * gl_Position.w; } }`;
  const SOLID_FRAGMENT = `#version 300 es
    precision highp float; in vec3 at, n; in float value, what; uniform float edge, showLoad; uniform vec2 range; uniform vec3 light; uniform vec4 cabin, fit; uniform float twoDecks; uniform sampler2D colours; out vec4 colour;
    float pane(vec2 p, vec2 low, vec2 high) { vec2 q = abs(p - 0.5 * (low + high)) - 0.5 * (high - low) + 0.06; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06; }
    void main() {
      if (edge > 0.0) { colour = vec4(0.06, 0.09, 0.1, 1); return; }
      vec3 base = vec3(0.985); vec3 f = normalize(n);
      if (what > 2.5) base = vec3(0.93, 0.945, 0.95);
      else if (what > 1.5) base = vec3(0.16, 0.19, 0.2);
      else if (what > 0.5 && cabin.w > 0.0) { /* an airliner or business jet: a row of windows, a windscreen and a stripe. fit: nose, tail end, body scale, body radius */
        float R = fit.w, gap = mod(at.x - cabin.x, cabin.w) - 0.5 * cabin.w, rows = abs(at.z - cabin.z), pane = max(abs(gap) - 0.21 * cabin.w, rows - 0.34 * min(cabin.w, 0.42 * R)); if (twoDecks > 0.0 && at.x < mix(cabin.x, cabin.y, twoDecks)) pane = min(pane, max(abs(gap) - 0.21 * cabin.w, abs(at.z - cabin.z - 0.42 * R) - 0.3 * min(cabin.w, 0.3 * R)));
        if (at.x < cabin.x || at.x > cabin.y || abs(f.y) < 0.4) pane = 1.0; float screen = max(max(fit.x + 0.52 * R - at.x, at.x - fit.x - 1.25 * R + 0.5 * (at.z - 0.2 * R)), max(0.12 * R - at.z, at.z - 0.58 * R)); screen = max(screen, 0.02 * R - abs(mod(abs(at.y) + 0.14 * R, 0.42 * R) - 0.28 * R));
        float soft = 0.02 * R; base = mix(vec3(0.13, 0.3, 0.35), base, smoothstep(0.0, soft, min(pane, screen))); if (abs(at.z + 0.2 * R - 0.12 * max(at.x - cabin.y, 0.0)) < 0.07 * R && at.x > fit.x + 0.9 * R) base = vec3(0.11, 0.36, 0.28);
      } else if (what > 0.5) {
        vec3 at = fit.w > 0.0 ? vec3(at.x <= 0.0 ? at.x * -2.35 / fit.x : at.x * 6.0 / fit.y, at.y / fit.z, at.z / fit.z + 0.05) : at; /* a real light type is painted like the page's own light aeroplane, stretched to fit */
        vec2 side = vec2(at.x - 0.35 * (at.z - 0.36), at.z); float glass = min(min(pane(side, vec2(-0.42, 0.24), vec2(0.12, 0.6)), pane(side, vec2(0.2, 0.24), vec2(0.86, 0.6))), pane(side, vec2(0.94, 0.26), vec2(1.45, 0.58)));
        if (abs(f.y) < 0.55) glass = 1.0; float front = max(max(at.x + 0.14, -0.66 - at.x), max(0.36 - at.z, abs(at.y) - 0.4)); glass = min(glass, f.z > 0.2 ? front : 1.0);
        base = mix(vec3(0.13, 0.3, 0.35), base, smoothstep(0.0, 0.012, glass)); if (abs(at.z - 0.02 - 0.03 * at.x) < 0.045 && at.x > -1.9) base = vec3(0.11, 0.36, 0.28);
      } else if (showLoad > 0.0) base = texture(colours, vec2(clamp((value - range.x) / (range.y - range.x), 0.002, 0.998), 0.5)).rgb;
      float lit = 0.62 + 0.3 * max(dot(f, light), 0.0) + 0.1 * f.z; colour = vec4(base * min(lit, 1.04), 1);
    }`;
  /* A streak between two points, kept the same width on screen however far away it is. */
  const STREAK_VERTEX = `#version 300 es
    in vec2 corner; in vec3 tail, head; in vec4 tint; uniform mat4 camera; uniform vec2 pixels; uniform float wide, dart; out vec2 at; out vec4 shade; out float longPx;
    void main() {
      vec4 a = camera * vec4(tail, 1), b = camera * vec4(head, 1); if (a.w < 0.1 || b.w < 0.1) { gl_Position = vec4(2, 2, 2, 1); return; }
      vec2 p = a.xy / a.w * pixels * 0.5, q = b.xy / b.w * pixels * 0.5; float len = max(length(q - p), 0.001); vec2 d = (q - p) / len; if (dart > 0.0 && len > 13.0 * wide) { len = 13.0 * wide; p = q - d * len; } /* arrows close to the eye would grow very long */
      vec2 side = vec2(-d.y, d.x);
      at = vec2(corner.x * (len + 2.0) - 1.0, corner.y * (wide * 1.5 + 1.0)); longPx = len; shade = tint; vec4 end = mix(a, b, corner.x); gl_Position = vec4((p + d * at.x + side * at.y) / (pixels * 0.5), end.z / end.w, 1);
    }`;
  const STREAK_FRAGMENT = `#version 300 es
    precision highp float; in vec2 at; in vec4 shade; in float longPx; uniform highp float wide, dart; out vec4 colour;
    void main() {
      if (dart > 0.0) { /* an arrow: a thin shaft and a solid head at the front */
        float head = min(longPx, 3.3 * wide), left = longPx - at.x, tip = left < head ? 1.4 * wide * left / (3.3 * wide) : 0.36 * wide, a = clamp(tip + 0.5 - abs(at.y), 0.0, 1.0) * clamp(at.x + 1.0, 0.0, 1.0) * clamp(left + 0.5, 0.0, 1.0) * shade.a;
        a *= left < head ? 1.0 : 0.45 + 0.55 * at.x / longPx; colour = vec4(shade.rgb * 0.8 * a, a); return;
      }
      float a = clamp(wide * 0.5 + 0.5 - abs(at.y), 0.0, 1.0) * clamp(at.x + 1.5, 0.0, 1.0) * clamp(longPx - at.x + 1.5, 0.0, 1.0) * shade.a; colour = vec4(shade.rgb * a, a);
    }`;
  const FLOATS = 10, MOST = 24000;
  const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[4 * c + r] += a[4 * k + r] * b[4 * c + k]; return o; };

  Tunnel.PlaneView = class {
    constructor(canvas) {
      const gl = (this.gl = canvas.getContext('webgl2', { alpha: false, antialias: true })); if (!gl) throw new Error('WebGL 2 is not available'); this.canvas = canvas;
      const program = Tunnel.View.prototype.program.bind(this); this.solid = program(SOLID_VERTEX, SOLID_FRAGMENT); this.streak = program(STREAK_VERTEX, STREAK_FRAGMENT); this.colours = Tunnel.View.prototype.texture.call(this, Tunnel.SCALES.load); this.speeds = Tunnel.View.prototype.texture.call(this, Tunnel.SCALES.speed);
      this.parts = {}; this.corner = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.corner); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
      this.streaks = gl.createBuffer(); this.list = new Float32Array(FLOATS * MOST); this.count = 0; gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    shape(name, data) { const { gl } = this, part = (this.parts[name] ||= { buffer: gl.createBuffer() }); gl.bindBuffer(gl.ARRAY_BUFFER, part.buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); part.count = data.length / 8; }
    /* around, above: where the eye is, in radians; tilt: nose-up angle, so that the wind always runs level across the screen. */
    begin({ around, above, far, target }, tilt) {
      const { gl, canvas } = this, ratio = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
      this.ratio = ratio; const ca = Math.cos(around), sa = Math.sin(around), cb = Math.cos(above), sb = Math.sin(above), ct = Math.cos(tilt), st = Math.sin(tilt);
      /* right, up and back directions of the eye in level axes */
      const right = [ca, sa, 0], back = [sa * cb, -ca * cb, sb], up = [-sa * sb, ca * sb, cb], turn = ([x, y, z]) => [x * ct - z * st, y, x * st + z * ct]; /* level to aeroplane axes */
      const rows = [right, up, back].map(turn), mid = target, view = new Float32Array(16); rows.forEach((r, i) => { for (let c = 0; c < 3; c++) view[4 * c + i] = r[c]; view[12 + i] = -(r[0] * mid[0] + r[1] * mid[1] + r[2] * mid[2]) - (i === 2 ? far : 0); }); view[15] = 1;
      const lens = 1 / Math.tan(0.28), near = 0.5, end = 200, aspect = w / h, project = new Float32Array(16); project[0] = lens / aspect; project[5] = lens; project[10] = (end + near) / (near - end); project[11] = -1; project[14] = (2 * end * near) / (near - end);
      this.camera = times(project, view); this.level = times(this.camera, new Float32Array([ct, 0, st, 0, 0, 1, 0, 0, -st, 0, ct, 0, 0, 0, 0, 1])); /* the same view for places level with the wind */ this.light = turn([-0.45 * ca + 0.35 * sa, -0.45 * sa - 0.35 * ca, 0.8]).map((v) => v / Math.hypot(0.45, 0.35, 0.8)); this.count = 0;
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...Tunnel.AIR.map((c) => c / 255), 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    }
    look(eye) { this.begin(eye, 0); const { around, above, far, target } = eye, back = [Math.sin(around) * Math.cos(above), -Math.cos(around) * Math.cos(above), Math.sin(above)]; this.eye = target.map((v, i) => v + far * back[i]); this.back = back; this.right = [Math.cos(around), Math.sin(around), 0]; this.up = [-Math.sin(around) * Math.sin(above), Math.cos(around) * Math.sin(above), Math.cos(above)]; }
    /* First the shape, then again slightly swollen and inside out in black, which leaves an ink outline. */
    drawSolid(showLoad) {
      const { gl, solid: { p, at, set } } = this, { low, high } = Tunnel.SCALES.load; gl.useProgram(p); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE); gl.uniformMatrix4fv(set.camera, false, this.camera); gl.uniform2f(set.pixels, this.canvas.width, this.canvas.height); gl.uniform2f(set.range, low, high); gl.uniform3fv(set.light, this.light); gl.uniform1f(set.showLoad, showLoad ? 1 : 0); const looks = Plane.LOOK; gl.uniform4fv(set.cabin, looks?.cabin || [0, 0, 0, 0]); gl.uniform4fv(set.fit, looks?.map || [0, 0, 0, 0]); gl.uniform1f(set.twoDecks, looks?.double || 0); gl.bindTexture(gl.TEXTURE_2D, this.colours);
      for (const edge of [0, 1.1 * this.ratio]) { gl.uniform1f(set.edge, edge); gl.cullFace(edge ? gl.FRONT : gl.BACK); for (const { buffer, count } of Object.values(this.parts)) { gl.bindBuffer(gl.ARRAY_BUFFER, buffer); for (const [name, size, offset] of [['place', 3, 0], ['facing', 3, 12], ['load', 1, 24], ['kind', 1, 28]]) { gl.enableVertexAttribArray(at[name]); gl.vertexAttribPointer(at[name], size, gl.FLOAT, false, 32, offset); gl.vertexAttribDivisor(at[name], 0); } gl.drawArrays(gl.TRIANGLES, 0, count); } }
      for (const i of Object.values(at)) gl.disableVertexAttribArray(i); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND);
    }
    add(ax, ay, az, bx, by, bz, r, g, b, a) { if (this.count >= MOST) return; const o = FLOATS * this.count++, l = this.list; l[o] = ax; l[o + 1] = ay; l[o + 2] = az; l[o + 3] = bx; l[o + 4] = by; l[o + 5] = bz; l[o + 6] = r; l[o + 7] = g; l[o + 8] = b; l[o + 9] = a; }
    /* Draws everything added since the last call, once or, given a list, moved sideways by each of these distances. */
    drawStreaks(wide, dart, slices = [0]) {
      const { gl, streak: { p, at, set }, count } = this; this.count = 0; if (!count) return; gl.useProgram(p); gl.depthMask(false); gl.uniform2f(set.pixels, this.canvas.width, this.canvas.height); gl.uniform1f(set.wide, wide * this.ratio); gl.uniform1f(set.dart, dart ? 1 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.corner); gl.enableVertexAttribArray(at.corner); gl.vertexAttribPointer(at.corner, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(at.corner, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.streaks); gl.bufferData(gl.ARRAY_BUFFER, this.list.subarray(0, FLOATS * count), gl.DYNAMIC_DRAW); for (const [name, size, offset] of [['tail', 3, 0], ['head', 3, 12], ['tint', 4, 24]]) { gl.enableVertexAttribArray(at[name]); gl.vertexAttribPointer(at[name], size, gl.FLOAT, false, 4 * FLOATS, offset); gl.vertexAttribDivisor(at[name], 1); }
      for (const y of slices) { gl.uniformMatrix4fv(set.camera, false, y ? times(this.camera, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, y, 0, 1])) : this.camera); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); } for (const i of Object.values(at)) { gl.vertexAttribDivisor(i, 0); gl.disableVertexAttribArray(i); } gl.depthMask(true);
    }
  };
})();
