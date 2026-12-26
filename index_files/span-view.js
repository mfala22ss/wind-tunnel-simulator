/* Draws a length cut from a body that goes on for ever across the wind, the walls of a channel, and the solver's mesh on one slice. */
(function () {
  const BODY_VERTEX = `#version 300 es
    in vec3 place, facing; uniform mat4 camera; uniform vec2 pixels; uniform float edge; out vec3 at, n;
    void main() { at = place; n = facing; gl_Position = camera * vec4(place, 1); if (edge > 0.0) { vec4 ahead = camera * vec4(place + facing * 0.01, 1); vec2 d = (ahead.xy / ahead.w - gl_Position.xy / gl_Position.w) * pixels; float l = length(d); if (l > 1e-5) gl_Position.xy += d / l * edge * 2.0 / pixels * gl_Position.w; } }`;
  /* White, like the flat drawing, with a faint ring every unit of width. */
  const BODY = (air) => `#version 300 es
    precision highp float; precision highp sampler2D; in vec3 at, n; uniform float edge, showLoad; uniform vec2 range; uniform vec3 light; uniform sampler2D colours; out vec4 colour; ${air}
    void main() {
      if (edge > 0.0) { colour = vec4(0.06, 0.09, 0.1, 1); return; }
      vec3 f = normalize(n), base = vec3(0.985); bool cut = abs(f.y) > 0.5; if (showLoad > 0.0 && !cut) base = texture(colours, vec2(clamp((airAt(cell(at + 0.05 * f)).w - range.x) / (range.y - range.x), 0.002, 0.998), 0.5)).rgb;
      float w = fwidth(at.y) + 1e-4, ring = abs(fract(at.y + 0.5) - 0.5); if (!cut) base *= 1.0 - 0.13 * (1.0 - smoothstep(0.004, 0.004 + 1.5 * w, ring)) * min(1.0, 0.02 / w);
      float lit = 0.74 + 0.22 * max(dot(f, light), 0.0) + 0.08 * f.z; colour = vec4(base * (cut ? 1.0 : min(lit, 1.03)), 1);
    }`;
  const WALL_VERTEX = `#version 300 es
    in vec2 corner; uniform mat4 camera; uniform vec3 middle; uniform float wide; out vec2 at; void main() { at = middle.xy + (corner * 2.0 - 1.0) * wide; gl_Position = camera * vec4(at, middle.z, 1); }`;
  const WALL = `#version 300 es
    precision highp float; in vec2 at; uniform vec3 middle; uniform float wide, moved, share; out vec4 colour;
    void main() { float x = at.x - moved, w = fwidth(at.x) + 1e-4, v = fwidth(at.y) + 1e-4, across = abs(fract(x / 2.0 + 0.5) - 0.5) * 2.0, along = abs(fract(at.y / 2.0 + 0.5) - 0.5) * 2.0, line = max((1.0 - smoothstep(0.012, 0.012 + 1.5 * w, across)) * min(1.0, 0.05 / w), 0.45 * (1.0 - smoothstep(0.008, 0.008 + 1.5 * v, along)) * min(1.0, 0.05 / v)), far = smoothstep(0.35, 1.0, length(at - middle.xy) / wide), a = share * (1.0 - far); colour = vec4(mix(vec3(0.735, 0.75, 0.755), vec3(0.3, 0.38, 0.4), 0.6 * line), 1) * mix(a, min(1.0, 2.2 * a), line); }`;
  const MESH_VERTEX = `#version 300 es
    in vec4 moveA, moveB; uniform float blend; uniform mat4 camera; uniform vec3 middle; uniform float wide; out float ink; void main() { vec2 p = mix(moveA.xy, moveB.xy, blend); ink = 0.5 * (1.0 - smoothstep(0.5, 1.0, distance(p, middle.xz) / wide)); gl_Position = camera * vec4(p.x, 0, p.y, 1); }`;
  const MESH = `#version 300 es
    precision highp float; in float ink; out vec4 colour; void main() { colour = vec4(0.05, 0.12, 0.14, 1) * ink; }`;
  const SHARP = 0.6; /* neighbouring faces that turn less than this keep a rounded look */
  /* Fills a closed outline with triangles by cutting off one corner after another. order: the points anticlockwise. */
  function filled(points, order) {
    const left = [...order], out = [], cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let tries = 0;
    for (let i = 0; left.length > 3 && tries < left.length; ) {
      const n = left.length, [a, b, c] = [left[(i + n - 1) % n], left[i % n], left[(i + 1) % n]], [A, B, D] = [a, b, c].map((k) => points[k]), good = cross(A, B, D) > 0 && !left.some((k) => { if (k === a || k === b || k === c) return false; const q = points[k]; return cross(A, B, q) > 0 && cross(B, D, q) > 0 && cross(D, A, q) > 0; });
      if (good || Math.abs(cross(A, B, D)) < 1e-12) { out.push(a, b, c); left.splice(i % n, 1); tries = 0; i = (i + 1) % left.length; } else { i = (i + 1) % n; tries++; } /* jumping one corner on keeps the triangles from all meeting at one point */
    }
    out.push(...left.slice(0, 3)); return out;
  }
  /* A shape drawn out along y, with both ends closed. shapes: closed outlines, each a list of points. */
  function drawnOut(shapes, half) {
    const out = []; for (const points of shapes) {
      const n = points.length, area = points.reduce((s, [x, y], i) => { const [X, Y] = points[(i + 1) % n]; return s + x * Y - X * y; }, 0), turn = area > 0 ? 1 : -1, face = points.map(([x, y], i) => { const [X, Y] = points[(i + 1) % n], l = Math.hypot(X - x, Y - y) || 1; return [(turn * (Y - y)) / l, (-turn * (X - x)) / l]; }), soft = (a, b) => { const m = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...m); return a[0] * b[0] + a[1] * b[1] > SHARP ? [m[0] / l, m[1] / l] : a; };
      for (let i = 0; i < n; i++) { const p = points[i], q = points[(i + 1) % n], f = face[i], a = soft(f, face[(i + n - 1) % n]), b = soft(f, face[(i + 1) % n]), c = [[p, -half, a], [q, -half, b], [q, half, b], [p, half, a]]; for (const k of turn > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { const [[x, z], y, [nx, nz]] = c[k]; out.push(x, y, z, nx, 0, nz); } }
      const order = points.map((_, i) => i); if (turn < 0) order.reverse(); const lid = filled(points, order); for (const end of [-1, 1]) for (let i = 0; i < lid.length; i += 3) for (const k of end < 0 ? [0, 1, 2] : [0, 2, 1]) { const [x, z] = points[lid[i + k]]; out.push(x, end * half, z, 0, end, 0); }
    } return new Float32Array(out);
  }
  Tunnel.SpanView = class extends Tunnel.PlaneView {
    constructor(canvas) {
      super(canvas); const { gl } = this, program = Tunnel.View.prototype.program.bind(this); this.air = new Tunnel.SpanAir(gl); this.body = program(BODY_VERTEX, BODY(this.air.text)); this.wall = program(WALL_VERTEX, WALL); this.net = program(MESH_VERTEX, MESH); this.textures = Object.fromEntries(['vorticity', 'pressure', 'friction', 'speed'].map((k) => [k, Tunnel.View.prototype.texture.call(this, Tunnel.SCALES[k])]));
      this.sides = gl.createBuffer(); this.count_ = 0; this.square = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.square); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    }
    shapes(list, half) { const told = JSON.stringify([list, half]); if (told === this.told) return; this.told = told; const { gl } = this, data = drawnOut(list, half); this.count_ = data.length / 6; gl.bindBuffer(gl.ARRAY_BUFFER, this.sides); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); }
    /* plain: without the ink outline, for measuring depth. */
    drawBody(range, plain) {
      if (!this.count_) return; const { gl, body: { p, at, set } } = this; gl.useProgram(p); this.air.bind(set); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.uniformMatrix4fv(set.camera, false, this.camera); gl.uniform2f(set.pixels, this.canvas.width, this.canvas.height); gl.uniform3fv(set.light, this.light); gl.uniform1f(set.showLoad, range ? 1 : 0); gl.uniform2fv(set.range, range || [0, 1]); gl.bindTexture(gl.TEXTURE_2D, this.textures.pressure);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sides); for (const [name, offset] of [['place', 0], ['facing', 12]]) { gl.enableVertexAttribArray(at[name]); gl.vertexAttribPointer(at[name], 3, gl.FLOAT, false, 24, offset); gl.vertexAttribDivisor(at[name], 0); }
      for (const edge of plain ? [0] : [1.1 * this.ratio, 0]) { gl.uniform1f(set.edge, edge); gl.cullFace(edge ? gl.FRONT : gl.BACK); gl.drawArrays(gl.TRIANGLES, 0, this.count_); } for (const i of Object.values(at)) gl.disableVertexAttribArray(i); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND);
    }
    /* A flat wall at this height, with lines every two units that travel with it. share below 1 lets the air show through. */
    drawWall(middle, wide, moved, share) { const { gl, wall: { p, at, set } } = this; gl.useProgram(p); gl.enable(gl.BLEND); gl.depthMask(share >= 1); gl.uniformMatrix4fv(set.camera, false, this.camera); gl.uniform3fv(set.middle, middle); gl.uniform1f(set.wide, wide); gl.uniform1f(set.moved, moved % 2); gl.uniform1f(set.share, share); gl.bindBuffer(gl.ARRAY_BUFFER, this.square); gl.enableVertexAttribArray(at.corner); gl.vertexAttribPointer(at.corner, 2, gl.FLOAT, false, 8, 0); gl.vertexAttribDivisor(at.corner, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disableVertexAttribArray(at.corner); gl.depthMask(true); }
    drawMesh(middle, wide) { const { gl, air, net: { p, at, set } } = this; gl.useProgram(p); gl.enable(gl.BLEND); gl.depthMask(false); gl.uniformMatrix4fv(set.camera, false, this.camera); gl.uniform1f(set.blend, air.blend); gl.uniform3fv(set.middle, middle); gl.uniform1f(set.wide, wide); air.wire(at, ['moveA'], air.pair[0]); air.wire(at, ['moveB'], air.pair[1]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, air.lines); gl.drawElements(gl.LINES, air.lineCount, gl.UNSIGNED_INT, 0); for (const i of Object.values(at)) gl.disableVertexAttribArray(i); gl.depthMask(true); }
  };
})();
