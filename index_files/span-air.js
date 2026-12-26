/* A flow solved in two dimensions, made endlessly wide: the graphics card draws the triangles' values into a picture, and every slice across the width reads that same picture.
   Scene axes: x runs with the wind, z is up (the flow's own y), and y runs along the width, where nothing changes. */
(function () {
  const WIDE = 2048, TALL = 1024, FIRST = 4; /* points of the picture; first picture slot used */
  const TEXT = `uniform sampler2D spanFlow, spanSwirl; uniform vec4 spanBox; uniform vec3 whirl, airLow, airHigh;
    vec3 cell(vec3 p) { return vec3((p.xz - spanBox.xy) / (spanBox.zw - spanBox.xy), 0.0); }
    /* Speeds, then pressure. Beyond the solved air its edge counts, except round the single vortex, where the formula goes on for ever. */
    vec4 airAt(vec3 c) { vec4 q = textureLod(spanFlow, c.xy, 0.0); if (whirl.z > 0.0 && any(greaterThan(abs(c.xy - 0.5), vec2(0.5)))) { vec2 r = spanBox.xy + c.xy * (spanBox.zw - spanBox.xy) - whirl.xy; float k = 1.0 / dot(r, r); q = vec4(-r.y * k, r.x * k, -0.5 * k, 0); } return vec4(q.x, 0.0, q.y, q.z); }
    vec4 swirlAt(vec3 c) { vec4 q = textureLod(spanSwirl, c.xy, 0.0); return vec4(0.0, -q.x, 0.0, q.y); }
    vec4 cloudAt(vec3 c, int what) { return what == 0 ? airAt(c) : swirlAt(c); }
    float spinOf(vec4 q, vec3 to) { return -q.y; } /* the whole spin: it only ever turns about the width, so its size does not depend on where you stand */
    vec3 wind(vec3 p) { return airAt(cell(p)).xyz; }`;
  const VERTEX = `#version 300 es
    in vec4 moveA, moveB; in vec3 restA, restB; uniform float blend; uniform vec4 box; out vec2 speed; out vec3 rest;
    void main() { vec4 m = mix(moveA, moveB, blend); speed = m.zw; rest = mix(restA, restB, blend); gl_Position = vec4((m.xy - box.xy) / (box.zw - box.xy) * 2.0 - 1.0, 0, 1); }`;
  const FRAGMENT = `#version 300 es
    precision highp float; in vec2 speed; in vec3 rest; layout(location = 0) out vec4 flow; layout(location = 1) out vec4 swirl; void main() { flow = vec4(speed, rest.x, 1); swirl = vec4(rest.yz, 0, 1); }`;
  Tunnel.SpanAir = class {
    constructor(gl) {
      if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This graphics card cannot draw into pictures of fractions');
      Object.assign(this, { gl, text: TEXT, low: [0, 0, 0], high: [1, 1, 1], box: [0, 0, 1, 1], whirl: [0, 0, 0], held: new Map(), spare: [], index: gl.createBuffer(), lines: gl.createBuffer(), count: 0, frame: gl.createFramebuffer() }); this.draw = Tunnel.View.prototype.program.call(this, VERTEX, FRAGMENT);
      const small = Math.min(innerWidth, innerHeight) < 500 ? 2 : 1; this.size = [WIDE / small, TALL / small]; gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
      this.pictures = [0, 1].map((i) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, ...this.size); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); return t; });
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); const fine = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!fine) throw new Error('This graphics card cannot draw into pictures of fractions');
    }
    useMesh(triangles, state) {
      const { gl } = this, seen = new Set(), lines = []; for (let k = 0; k < triangles.length; k++) { const a = triangles[k], b = triangles[k % 3 === 2 ? k - 2 : k + 1], key = Math.min(a, b) * 65536 + Math.max(a, b); if (!seen.has(key)) { seen.add(key); lines.push(a, b); } }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.index); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.lines); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Int32Array.from(lines), gl.STATIC_DRAW); Object.assign(this, { count: triangles.length, lineCount: lines.length });
      /* A hair inside the solved air, so that no point of the picture's rim is left empty. */
      const reach = (list) => list.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [Infinity, -Infinity]), [l, r] = reach(state.x), [b, t] = reach(state.y), [ex, ey] = [(r - l) / this.size[0], (t - b) / this.size[1]]; this.box = [l + ex, b + ey, r - ex, t - ey];
    }
    /* One buffer for each moment: place, speeds, pressure, spin, friction. */
    buffer(state) {
      const { gl, held } = this; if (held.has(state)) return held.get(state); const n = state.x.length, d = new Float32Array(7 * n), f = state.f; for (let i = 0, o = 0; i < n; i++, o += 7) { d[o] = state.x[i]; d[o + 1] = state.y[i]; d[o + 2] = state.u[i]; d[o + 3] = state.v[i]; d[o + 4] = state.p[i]; d[o + 5] = state.swirl[i]; d[o + 6] = f ? f[i] : 0; }
      const b = this.spare.pop() || gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); held.set(state, b); return b;
    }
    wire(at, names, buffer) { const { gl } = this; gl.bindBuffer(gl.ARRAY_BUFFER, buffer); names.forEach((name, i) => { if (!(at[name] >= 0)) return; gl.enableVertexAttribArray(at[name]); gl.vertexAttribPointer(at[name], i ? 3 : 4, gl.FLOAT, false, 28, i ? 16 : 0); gl.vertexAttribDivisor(at[name], 0); }); }
    /* The moment to show: between two steps of the solver. */
    show(before, after, blend) {
      const { gl, held, draw: { p, at, set }, size } = this; for (const [s, b] of held) if (s !== before && s !== after) { held.delete(s); this.spare.push(b); } this.pair = [before, after].map((s) => this.buffer(s)); this.blend = blend;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.viewport(0, 0, ...size); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(p); gl.uniform1f(set.blend, blend); gl.uniform4fv(set.box, this.box); this.wire(at, ['moveA', 'restA'], this.pair[0]); this.wire(at, ['moveB', 'restB'], this.pair[1]);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.index); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0); for (const i of Object.values(at)) gl.disableVertexAttribArray(i); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    bind(set) { const { gl } = this; this.pictures.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + FIRST + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(set.spanFlow, FIRST); if (set.spanSwirl) gl.uniform1i(set.spanSwirl, FIRST + 1); gl.uniform4fv(set.spanBox, this.box); if (set.whirl) gl.uniform3fv(set.whirl, this.whirl); if (set.airLow) gl.uniform3fv(set.airLow, this.low); if (set.airHigh) gl.uniform3fv(set.airHigh, this.high); }
  };
})();
