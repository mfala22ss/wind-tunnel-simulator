/* Draws the air (colour, mesh, arrows) with WebGL and the bodies on a second canvas above it. */
(function () {
  /* The still air behind everything, and the clear middle of the scales that fade into it. Must match --air in style.css. */
  const AIR = (Tunnel.AIR = [228, 234, 230]), CLEAR = [...AIR, 0];
  /* Violet turns clockwise, orange anticlockwise: two colours that also differ to colour-blind eyes, darker for faster spin. */
  const VORTICITY = [[-15, 38, 12, 84], [-7, 84, 39, 143], [-3, 122, 82, 184], [-1, 164, 134, 210], [-0.22, ...CLEAR], [0.22, ...CLEAR], [1, 240, 170, 84], [3, 224, 122, 24], [7, 176, 80, 6], [15, 104, 40, 4]];
  /* From low to high with no false edges: ink, blue-green, leaf, straw. */
  const RISING = [[24, 28, 78], [28, 74, 122], [22, 118, 132], [54, 158, 120], [138, 194, 92], [240, 222, 110]];
  const SCALES = {
    vorticity: { name: 'Vorticity', low: -15, high: 15, ticks: [15, 10, 5, 0, -5, -10, -15], stops: VORTICITY },
    pressure: { name: 'Pressure', low: -0.8, high: 0.5, ticks: [0.5, 0.25, 0, -0.25, -0.5, -0.8], stops: [[-0.8, 12, 44, 132], [-0.45, 40, 108, 196], [-0.18, 134, 184, 224], [0, 240, 242, 238], [0.12, 246, 184, 140], [0.3, 216, 88, 62], [0.5, 140, 14, 34]] },
  };
  /* Friction inside the air, measured along the way it moves. */
  SCALES.friction = { name: 'Viscosity', low: -1, high: 1, ticks: [1, 0.5, 0, -0.5, -1], stops: [[-1, 74, 16, 122], [-0.45, 134, 66, 198], [-0.18, 164, 112, 216], [-0.01, ...CLEAR], [0.01, ...CLEAR], [0.18, 88, 184, 114], [0.45, 24, 144, 74], [1, 0, 84, 44]] };
  /* Speed of the air over the speed of the open wind. */
  SCALES.speed = { name: 'Air speed', low: 0, high: 1.6, ticks: [1.6, 1.4, 1.2, 1, 0.8, 0.6, 0.4, 0.2, 0], stops: [[0, 36, 22, 110], [0.4, 28, 56, 190], [0.75, 14, 116, 214], [0.92, 30, 160, 200], [0.985, 88, 122, 124], [1.015, 96, 122, 116], [1.07, 226, 158, 20], [1.18, 236, 96, 16], [1.36, 212, 28, 28], [1.6, 140, 0, 52]] };
  /* On the aeroplane: pressure difference between the two sides, over the pressure of the wind. */
  SCALES.load = { name: 'Pressure', low: -1, high: 2, ticks: [2, 1.5, 1, 0.5, 0, -0.5, -1], stops: [[-1, 0, 70, 204], [-0.45, 96, 158, 236], [0, 246, 246, 244], [0.6, 255, 196, 92], [1.2, 240, 96, 40], [2, 176, 0, 24]] };
  /* Gases and Fluids. `slot` says which of the three numbers kept for each point is shown: 8 swirl, 12 pressure, 16 friction. */
  const even = (list, low, high) => list.map((c, i) => [low + ((high - low) * i) / (list.length - 1), ...c]), WARM = [[24, 60, 168], [70, 130, 214], [158, 196, 226], [232, 232, 228], [244, 190, 150], [226, 104, 66], [168, 22, 32]];
  SCALES.mach = { name: 'Mach number', slot: 8, low: 0, high: 2, ticks: [2, 1.5, 1, 0.5, 0], stops: [[0, 20, 40, 120], [0.5, 60, 130, 200], [0.9, 172, 210, 226], [1, 242, 242, 236], [1.1, 248, 208, 150], [1.5, 220, 104, 40], [2, 130, 20, 30]] };
  SCALES.press = { name: 'Pressure', slot: 12, low: 0, high: 1, ticks: [1, 0.75, 0.5, 0.25, 0], stops: even(RISING, 0, 1) };
  SCALES.shadow = { name: 'Shocks', slot: 16, low: 0, high: 1, ticks: [1, 0.75, 0.5, 0.25, 0], stops: [[0, ...AIR], [0.08, 200, 208, 204], [0.3, 120, 130, 135], [1, 16, 24, 27]] };
  SCALES.heat = { name: 'Warmth', slot: 16, low: -0.5, high: 0.5, ticks: [0.5, 0.25, 0, -0.25, -0.5], stops: even(WARM, -0.5, 0.5) };
  SCALES.dye = { name: 'Dye', slot: 16, low: -1, high: 1, ticks: [1, 0.5, 0, -0.5, -1], stops: even(WARM, -1, 1) };
  SCALES.pace = { name: 'Speed', slot: 16, low: 0, high: 1, ticks: [1, 0.75, 0.5, 0.25, 0], stops: even([[226, 238, 242], [150, 204, 222], [72, 156, 200], [28, 98, 168], [16, 44, 110]], 0, 1) };
  Tunnel.SCALES = SCALES;
  Tunnel.scaleGradient = ({ stops, low, high }) => `linear-gradient(to right, ${stops.map(([v, r, g, b]) => `rgb(${r} ${g} ${b}) ${((100 * (v - low)) / (high - low)).toFixed(1)}%`).join(', ')})`;

  const FIELD_VERTEX = `#version 300 es
    in vec2 pointA, pointB; in float valueA, valueB; uniform float blend; uniform vec4 view; out float value;
    void main() { value = mix(valueA, valueB, blend); gl_Position = vec4((mix(pointA, pointB, blend) - view.xy) * view.zw, 0, 1); }`;
  const FIELD_FRAGMENT = `#version 300 es
    precision highp float; in float value; uniform vec2 range; uniform sampler2D colours; uniform vec4 flat_; out vec4 colour;
    void main() { if (flat_.a > 0.0) { colour = flat_; return; } vec4 c = texture(colours, vec2(clamp((value - range.x) / (range.y - range.x), 0.002, 0.998), 0.5)); colour = vec4(c.rgb * c.a, c.a); }`;
  /* One instance per arrow: tail, reach (head minus tail), strength. Corner runs along and across the arrow. */
  const ARROW_VERTEX = `#version 300 es
    in vec2 corner, tail, reach; in float strength; uniform vec4 view; uniform vec2 pixels; uniform float wide; out vec2 at; out float shown, longPx;
    void main() {
      vec2 a = (tail - view.xy) * view.zw * pixels * 0.5, along = reach * view.zw * pixels * 0.5; float len = max(length(along), 0.001); vec2 d = along / len, side = vec2(-d.y, d.x);
      at = vec2(corner.x * (len + 2.0) - 1.0, corner.y * (wide + 1.0)); longPx = len; shown = strength;
      gl_Position = vec4((a + d * at.x + side * at.y) / (pixels * 0.5), 0, 1);
    }`;
  const ARROW_FRAGMENT = `#version 300 es
    precision highp float; in vec2 at; in float shown, longPx; uniform float wide, head; uniform vec3 tint; out vec4 colour;
    void main() {
      float s = clamp(at.x / longPx, 0.0, 1.0);
      float tip = min(head, longPx * 0.55), back = longPx - at.x;
      float half_ = head > 0.0 && back < tip ? wide * back / tip : wide * (head > 0.0 ? 0.27 : 0.5 + 0.5 * s);
      float ink = clamp(half_ + 0.5 - abs(at.y), 0.0, 1.0) * clamp(at.x + 1.0, 0.0, 1.0) * clamp(back + 0.5, 0.0, 1.0);
      float a = ink * shown * mix(head > 0.0 ? 0.4 : 0.12, 1.0, s); colour = vec4(mix(tint, tint * 0.15, s * s) * a, a);
    }`;

  Tunnel.View = class {
    constructor(air, outline) {
      const gl = (this.gl = air.getContext('webgl2', { alpha: false, antialias: true })); if (!gl) throw new Error('WebGL 2 is not available');
      this.air = air; this.outline = outline; this.pen = outline.getContext('2d'); this.home = { x: 1.745, y: 0, zoom: 1 }; this.centre = this.held = this.home; this.width = this.height = 0; this.scale = 1; this.zoom = 1; this.room = null; this.strength = { vorticity: 1, pressure: 1 };
      this.field = this.program(FIELD_VERTEX, FIELD_FRAGMENT); this.arrow = this.program(ARROW_VERTEX, ARROW_FRAGMENT);
      this.buffers = { indices: gl.createBuffer(), lines: gl.createBuffer(), corner: gl.createBuffer(), arrows: gl.createBuffer() };
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.corner); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
      this.textures = Object.fromEntries(Object.entries(SCALES).map(([key, scale]) => [key, this.texture(scale)]));
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    program(vertex, fragment) {
      const { gl } = this, p = gl.createProgram();
      for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const at = {}, set = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const { name } = gl.getActiveAttrib(p, i); at[name] = gl.getAttribLocation(p, name); }
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); set[name] = gl.getUniformLocation(p, name); }
      return { p, at, set };
    }
    texture({ stops, low, high }) {
      const { gl } = this, N = 1024, data = new Uint8Array(4 * N), t = gl.createTexture();
      for (let i = 0; i < N; i++) {
        const v = low + ((high - low) * i) / (N - 1); let k = 1; while (k < stops.length - 1 && stops[k][0] < v) k++;
        const a = stops[k - 1], b = stops[k], f = (v - a[0]) / (b[0] - a[0]); for (let c = 0; c < 4; c++) data[4 * i + c] = Math.round((a[c + 1] ?? 255) * (1 - f) + (b[c + 1] ?? 255) * f);
        /* let the pale end borrow the hue of its neighbour, so faint swirl fades instead of greying */
        if (data[4 * i + 3] < 255) { const hue = v < 0 ? stops.findLast((q) => q[0] < 0 && q.length < 5) : stops.find((q) => q[0] > 0 && q.length < 5); for (let c = 0; c < 3; c++) data[4 * i + c] = hue[c + 1]; }
      }
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    }
    resize() {
      const ratio = Math.min(2, window.devicePixelRatio || 1), w = this.air.clientWidth, h = this.air.clientHeight; if (!w || !h) return; /* hidden: it has no size to fit */
      if (this.width !== w || this.height !== h || this.ratio !== ratio) { Object.assign(this, { width: w, height: h, ratio }); for (const c of [this.air, this.outline]) { c.width = Math.round(w * ratio); c.height = Math.round(h * ratio); } }
      const { room } = this, usual = Math.min(Math.max(w / 12.8, h / 8), w / 6.2);
      /* The view never leaves the room the air was worked out in, so there is no empty space to see. */
      const least = room ? Math.max(w / (room.right - room.left), h / (room.top - room.bottom)) / usual : 0; this.zoom = Math.max(least, this.zoom); this.scale = usual * this.zoom; if (!room) return;
      const m = this.middle, wide = w / 2 / this.scale, tall = h / 2 / this.scale, hold = (v, low, high) => (low > high ? (low + high) / 2 : Math.max(low, Math.min(high, v)));
      this.held = { x: hold(m.x, room.left + wide, room.right - wide), y: hold(m.y, room.bottom + tall, room.top - tall) }; if (this.moved) this.centre = this.held;
    }
    get middle() { return this.moved ? this.centre : this.width < 760 && this.home.phone ? this.home.phone : this.home; }
    look() { this.moved = false; this.zoom = (this.width < 760 && this.home.phone?.zoom) || this.home.zoom; this.resize(); }
    toScreen([x, y]) { const m = this.held; return [this.width / 2 + (x - m.x) * this.scale, this.height / 2 - (y - m.y) * this.scale]; }
    toAir(px, py) { const m = this.held; return [m.x + (px - this.width / 2) / this.scale, m.y - (py - this.height / 2) / this.scale]; }

    useMesh(triangles) {
      const { gl } = this, seen = new Set(), lines = [];
      for (let k = 0; k < triangles.length; k++) { const a = triangles[k], b = triangles[k % 3 === 2 ? k - 2 : k + 1], key = Math.min(a, b) * 65536 + Math.max(a, b); if (!seen.has(key)) { seen.add(key); lines.push(a, b); } }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.indices); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.lines); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Int32Array.from(lines), gl.STATIC_DRAW);
      this.counts = { indices: triangles.length, lines: lines.length };
    }
    /* Each state keeps its own small buffer: x, y, swirl, pressure, friction per node. */
    upload(state) {
      const { gl } = this, n = state.x.length, data = new Float32Array(5 * n), f = state.f;
      for (let i = 0; i < n; i++) { data[5 * i] = state.x[i]; data[5 * i + 1] = state.y[i]; data[5 * i + 2] = state.swirl[i]; data[5 * i + 3] = state.p[i]; data[5 * i + 4] = f ? f[i] : 0; }
      state.buffer = this.spare?.pop() || gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, state.buffer); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    }
    release(state) { if (state.buffer) (this.spare ||= []).push(state.buffer); state.buffer = null; }
    frame() { const { scale, width, height } = this, m = this.held; return [m.x, m.y, (2 * scale) / width, (2 * scale) / height]; }

    clear() { const { gl } = this; gl.viewport(0, 0, this.air.width, this.air.height); gl.clearColor(...AIR.map((c) => c / 255), 1); gl.clear(gl.COLOR_BUFFER_BIT); }
    drawField(a, b, blend, { colour, mesh }) {
      const { gl, field: { p, at, set } } = this; if (!colour && !mesh) return;
      gl.useProgram(p); gl.uniform4fv(set.view, this.frame()); gl.uniform1f(set.blend, blend);
      const read = (name, buffer, size, offset) => { if (at[name] === undefined || at[name] < 0) return; gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.enableVertexAttribArray(at[name]); gl.vertexAttribPointer(at[name], size, gl.FLOAT, false, 20, offset); gl.vertexAttribDivisor(at[name], 0); };
      const offset = SCALES[colour]?.slot ?? { vorticity: 8, pressure: 12, friction: 16 }[colour] ?? 8;
      read('pointA', a.buffer, 2, 0); read('pointB', b.buffer, 2, 0); read('valueA', a.buffer, 1, offset); read('valueB', b.buffer, 1, offset);
      if (colour) { gl.uniform4f(set.flat_, 0, 0, 0, 0); gl.uniform2f(set.range, SCALES[colour].low * this.strength[colour], SCALES[colour].high * this.strength[colour]); gl.bindTexture(gl.TEXTURE_2D, this.textures[colour]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.indices); gl.drawElements(gl.TRIANGLES, this.counts.indices, gl.UNSIGNED_INT, 0); }
      if (mesh) { gl.uniform4f(set.flat_, 0.05, 0.12, 0.14, 0.42); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.buffers.lines); gl.drawElements(gl.LINES, this.counts.lines, gl.UNSIGNED_INT, 0); }
      for (const name of Object.values(at)) gl.disableVertexAttribArray(name);
    }
    /* list holds x, y, reach x, reach y, strength for each arrow. */
    drawArrows(list, count, { wide, head, tint }) {
      const { gl, ratio, arrow: { p, at, set } } = this; if (!count) return;
      gl.useProgram(p); gl.uniform4fv(set.view, this.frame()); gl.uniform2f(set.pixels, this.air.width, this.air.height); gl.uniform1f(set.wide, wide * ratio); gl.uniform1f(set.head, head * ratio); gl.uniform3fv(set.tint, tint);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.corner); gl.enableVertexAttribArray(at.corner); gl.vertexAttribPointer(at.corner, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(at.corner, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers.arrows); gl.bufferData(gl.ARRAY_BUFFER, list.subarray(0, 5 * count), gl.DYNAMIC_DRAW);
      for (const [name, size, offset] of [['tail', 2, 0], ['reach', 2, 8], ['strength', 1, 16]]) { gl.enableVertexAttribArray(at[name]); gl.vertexAttribPointer(at[name], size, gl.FLOAT, false, 20, offset); gl.vertexAttribDivisor(at[name], 1); }
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      for (const name of ['tail', 'reach', 'strength', 'corner']) { gl.vertexAttribDivisor(at[name], 0); gl.disableVertexAttribArray(at[name]); }
    }
    /* Solid shapes, each a list of points; marks are dots painted on them to show turning. */
    drawShapes(shapes, marks = [], { walls, fills } = {}) {
      const { pen, ratio } = this, trace = (points) => { pen.beginPath(); points.forEach((q, k) => { const [x, y] = this.toScreen(q); if (k) pen.lineTo(x, y); else pen.moveTo(x, y); }); }; pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, this.width, this.height); pen.fillStyle = walls ? '#c2c6c7' : '#fff'; pen.strokeStyle = '#10181b'; pen.lineWidth = 1; pen.lineJoin = 'round';
      for (const [k, points] of shapes.entries()) { if (fills) pen.fillStyle = fills[k]; trace(points); pen.closePath(); pen.fill(); pen.stroke(); }
      pen.fillStyle = '#10181b'; for (const q of marks) { pen.beginPath(); pen.arc(...this.toScreen(q), 0.035 * this.scale, 0, 7); pen.fill(); }
    }
  };
})();
