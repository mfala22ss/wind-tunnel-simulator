/* Air that fills the whole scene: thousands of arrows, each bent along the path its bit of air really took.
   The graphics card moves them. Where the wind blows comes from outside, as a piece of shader text that defines  vec3 wind(vec3 place). */
(function () {
  const PAST = 8, FLOATS = 8 + 3 * PAST, PIECES = 9, ZONES = 3; /* places remembered per arrow, numbers per arrow, bends per arrow */
  const past = Array.from({ length: PAST }, (_, i) => 'p' + i), NAMES = ['head', 'info', ...past], LAYOUT = NAMES.map((name, i) => [name, i < 2 ? 4 : 3, i < 2 ? 16 * i : 32 + 12 * (i - 2)]);
  const HEADER = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler3D; precision highp sampler2D;\n', INPUTS = `in vec4 head, info; in vec3 ${past.join(', ')};`;
  /* The block of air an arrow lives in. Each has its own, a little shorter and narrower than its zone's, so that crowding thins out gradually instead of stopping at a wall. */
  /* Nearly every arrow leaves by the back long before its life is over; only those caught in still air age quickly. Dying anywhere else would leave the crowd uneven. */
  const BLOCK = `uniform vec3 low[${ZONES}], high[${ZONES}];
    void block(int id, out vec3 from, out vec3 to) { int zone = id % 10; zone = zone < 4 ? 0 : zone < 7 ? 1 : 2; from = low[zone]; to = high[zone]; if (zone == 2) return; vec3 r = fract(vec3(id / 10) * vec3(0.8191725, 0.6710436, 0.5497005)), span = to - from; float mid = 0.5 * (from.y + to.y); from.x += 0.25 * r.x * span.x; to.x -= 0.38 * r.y * span.x; from.y = mix(from.y, mid, 0.4 * r.z); to.y = mix(to.y, mid, 0.4 * r.z); to.z -= 0.35 * r.x * span.z; }`;
  /* head: place and age. info: length of life, how many lives so far, speed, and how far the speed is from the open wind's. */
  const MOVE = (wind, hull) => `${HEADER}${INPUTS} ${BLOCK} uniform vec3 open; uniform vec2 life; uniform float flow, start, ground; uniform bool record; uniform int entry;
    out vec4 head_, info_; out vec3 ${past.map((p) => p + '_').join(', ')};
    ${wind}
    ${hull}
    /* An even spread that never clumps, however many lives an arrow has had. */
    vec3 spread(uint n) { return vec3(uvec3(n * 3518319155u, n * 2882110345u, n * 2360945575u) >> 8u) / 16777216.0; }
    void main() {
      vec3 from, to, at = head.xyz; block(gl_VertexID, from, to); float turn = info.y;
      if (start < 0.5) { vec3 half_ = at + 0.5 * flow * wind(at), v = wind(half_); at += flow * v; at.z = max(at.z, ground); at = outside(at, ground); float speed = length(v), age = head.w + flow * (entry == 2 ? 0.0 : speed < 0.08 ? 8.0 : 1.0), k = 1.0 - exp(-9.0 * flow);
        head_ = vec4(at, age); info_ = vec4(info.x, turn, mix(info.z, speed, k), mix(info.w, length(v - open), k)); ${past.map((p, i) => `${p}_ = record ? ${i ? past[i - 1] : 'at'} : ${p};`).join(' ')}
        if ((entry == 2 || at.x < to.x) && (entry != 1 || at.x > from.x) && age < info.x) return; }
      /* A new life. Air that blew out at the back comes in again at the front; an arrow that is only old starts afresh anywhere, so the spread stays even. */
      vec3 seed = spread(uint(gl_VertexID + 1) + uint(turn + 1.0) * 40503u); bool blown = start < 0.5 && (at.x >= to.x || (entry == 1 && at.x <= from.x)); at = from + (to - from) * (!blown ? seed : entry == 1 ? vec3(seed.xy, 1) : vec3(0, seed.yz)); vec3 v = wind(at);
      info_ = vec4(mix(life.x, life.y, fract(seed.x * 7.0 + seed.y)), turn + 1.0, length(v), length(v - open)); if (solid(at)) info_.x = 0.0; /* no air here: unseen, and tries another place at once */ head_ = vec4(at, start > 0.5 ? info_.x * fract(seed.z * 5.0 + seed.y) : 0.0); ${past.map((p) => p + '_ = at;').join(' ')}
    }`;
  const DRAW = (hull) => `${HEADER}${INPUTS} ${hull} uniform vec3 eye; uniform mat4 camera; uniform vec2 pixels; uniform int entry; uniform float owed, gap, reach, wide, lens, off, faint, side, share; ${BLOCK} out float across, half_, along; out vec4 shade; uniform bool tinted; uniform vec2 range; uniform vec3 ink; uniform sampler2D colours;
    /* Where this bit of air was some time ago. */
    vec3 before(float s) { vec3 list[${PAST}] = vec3[](${past.join(', ')}); if (s < owed) return mix(head.xyz, p0, s / max(owed, 1e-6)); float k = min((s - owed) / gap, ${PAST - 1}.0 - 1e-4); int i = int(k); return mix(list[i], list[i + 1], k - float(i)); }
    vec2 flat_(vec4 c) { return c.xy / c.w * pixels * 0.5; }
    void main() {
      int pair = gl_VertexID / 2; float edge = gl_VertexID % 2 == 0 ? -1.0 : 1.0; vec4 tip = camera * vec4(head.xyz, 1), tail = camera * vec4(before(reach), 1); gl_Position = vec4(2, 2, 2, 1); if (tip.w < 0.6 || tail.w < 0.6) return;
      float long_ = 0.0; vec2 a = flat_(tip); for (int i = 1; i <= 5; i++) { vec2 b = flat_(camera * vec4(before(reach * float(i) / 5.0), 1)); long_ += distance(a, b); a = b; }
      float w = clamp(wide * lens * pixels.y * 0.5 / tip.w, 0.75 * side, 4.2 * side), point = min(6.8 * w, 0.6 * long_), neck = reach * point / max(long_, 1e-3); /* the solid head covers this share of the path */
      float s = pair <= ${PIECES} ? mix(reach, neck, float(pair) / ${PIECES}.0) : pair == ${PIECES + 1} ? neck : 0.0, d = 0.04 * reach; vec4 c = camera * vec4(before(s), 1); vec2 to = flat_(camera * vec4(before(max(0.0, s - d)), 1)), way = to - flat_(camera * vec4(before(min(reach, s + d)), 1)); if (pair > ${PIECES}) way = flat_(tip) - flat_(camera * vec4(before(neck), 1));
      float l = length(way); way = l > 1e-4 ? way / l : vec2(1, 0); along = 1.0 - s / reach; half_ = pair <= ${PIECES} ? 0.5 * w * (0.35 + 0.65 * along) : pair == ${PIECES + 1} ? min(1.75 * w, 0.42 * point) : 0.0;
      across = edge * (half_ + 1.0); c.xy += vec2(-way.y, way.x) * across * 2.0 / pixels * c.w; gl_Position = c;
      vec3 front, rear; block(gl_InstanceID, front, rear); float ends = entry == 2 ? 1.0 : min(head.x - front.x, rear.x - head.x) / (0.12 * (rear.x - front.x)); if (entry == 1) ends = min(ends, (rear.z - head.z) / (0.12 * (rear.z - front.z))); float hidden = covering(before(0.5 * reach), eye), born = min(head.w, info.x - head.w) / (1.2 * reach);
      float shown = clamp(min(ends, born), 0.0, 1.0) * smoothstep(0.02, 0.12, info.z) * mix(faint, 1.0, smoothstep(0.01, 0.14, info.w)) * smoothstep(0.6, 1.6, tip.w), far = smoothstep(1.0 * off, 3.4 * off, tip.w);
      vec3 hue = tinted ? texture(colours, vec2(clamp((info.z - range.x) / (range.y - range.x), 0.002, 0.998), 0.5)).rgb : ink; shade = vec4(mix(hue, vec3(0.81, 0.835, 0.82), 0.72 * far), share * shown * (1.0 - 0.55 * far) * (1.0 - 0.86 * hidden));
    }`;
  const FILL = `#version 300 es
    precision highp float; in float across, half_, along; in vec4 shade; out vec4 colour;
    void main() { float a = clamp(half_ + 0.5 - abs(across), 0.0, 1.0) * shade.a * smoothstep(0.0, 0.75, along), lit = 1.08 - 0.3 * abs(across) / max(half_, 0.8); colour = vec4(shade.rgb * lit * a, a); }`;

  /* The eye is the one place that this view sends to nowhere: three planes meet there. */
  function eyeOf(m) {
    const [a, b, c] = [0, 1, 3].map((r) => [m[r], m[4 + r], m[8 + r], -m[12 + r]]), det = (p, q, r) => p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0]), whole = det(a, b, c);
    return [0, 1, 2].map((d) => { const put = (row) => row.slice(0, 3).map((v, i) => (i === d ? row[3] : v)); return det(put(a), put(b), put(c)) / whole; });
  }

  Tunnel.Ribbons = class {
    /* air: { text, bind(program) } says where the wind blows. hull: the same for where the body is, or nothing. */
    constructor(gl, count, air, hull) {
      const body = hull ? hull.text : Tunnel.Hull.NONE; Object.assign(this, { gl, count, air, hull, owed: 0, gap: 0.1, turn: 0, fresh: true }); this.move = this.link(MOVE(air.text, body), `${HEADER}void main() {}`, NAMES.map((n) => n + '_')); this.paint = this.link(DRAW(body), FILL);
      this.stores = [0, 1].map(() => { const store = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, store); gl.bufferData(gl.ARRAY_BUFFER, 4 * FLOATS * count, gl.DYNAMIC_COPY); return { store, moving: this.wire(store, this.move, 0), drawn: this.wire(store, this.paint, 1) }; }); this.feedback = gl.createTransformFeedback();
    }
    link(vertex, fragment, kept) {
      const { gl } = this, p = gl.createProgram(); for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
      if (kept) gl.transformFeedbackVaryings(p, kept, gl.INTERLEAVED_ATTRIBS); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const set = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); set[name.replace('[0]', '')] = gl.getUniformLocation(p, name); } return { p, set };
    }
    wire(store, { p }, each) { const { gl } = this, list = gl.createVertexArray(); gl.bindVertexArray(list); gl.bindBuffer(gl.ARRAY_BUFFER, store); for (const [name, size, offset] of LAYOUT) { const at = gl.getAttribLocation(p, name); if (at < 0) continue; gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, size, gl.FLOAT, false, 4 * FLOATS, offset); gl.vertexAttribDivisor(at, each); } gl.bindVertexArray(null); return list; }
    /* Three boxes of air, from the closest to the widest, that share the arrows 4 : 3 : 3. reach: how much travel of the open wind an arrow's length stands for. entry: 0 the air comes in at the front, 1 it comes down from above and leaves at both ends, 2 it goes round and round and nothing ever leaves. */
    fill({ low, high, reach, life, ground = -1e6, open = [1, 0, 0], entry = 0 }) { Object.assign(this, { low: low.flat(), high: high.flat(), reach, life, ground, open, entry, gap: (1.02 * reach) / (PAST - 1), owed: 0, fresh: true }); }
    pass(flow, record, start) {
      const { gl, move: { p, set }, air, stores, feedback } = this, from = stores[this.turn], to = stores[1 - this.turn]; gl.useProgram(p); air.bind(set); this.hull?.bind(set); gl.uniform3fv(set.low, this.low); gl.uniform3fv(set.high, this.high); gl.uniform3fv(set.open, this.open); gl.uniform2fv(set.life, this.life); gl.uniform1f(set.ground, this.ground); gl.uniform1f(set.flow, flow); gl.uniform1f(set.start, start ? 1 : 0); gl.uniform1i(set.record, record ? 1 : 0); gl.uniform1i(set.entry, this.entry);
      gl.bindBuffer(gl.ARRAY_BUFFER, null); gl.bindVertexArray(from.moving); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, to.store); gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, this.count); gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); gl.bindVertexArray(null); this.turn = 1 - this.turn;
    }
    /* Carries every arrow along for this much travel, stopping exactly where a place has to be remembered. */
    drift(flow) {
      if (this.fresh) { this.fresh = false; this.pass(0, false, true); for (let i = 0; i < PAST; i++) this.pass(this.gap, true); }
      while (flow > 1e-7) { const left = this.gap - this.owed, step = Math.min(flow, left), record = step >= left - 1e-7; this.pass(step, record); this.owed = record ? 0 : this.owed + step; flow -= step; }
    }
    draw({ camera, canvas, ratio }, { wide, off, faint = 0.42, ink = [0, 0.3, 0.33], share = 1, scale, colours }) {
      const { gl, paint: { p, set } } = this; gl.useProgram(p); gl.uniformMatrix4fv(set.camera, false, camera); if (this.hull) { this.hull.bind(set); gl.uniform3fv(set.eye, eyeOf(camera)); } gl.uniform2f(set.pixels, canvas.width, canvas.height); gl.uniform1f(set.owed, this.owed); gl.uniform1i(set.entry, this.entry); gl.uniform1f(set.gap, this.gap); gl.uniform1f(set.reach, this.reach); gl.uniform1f(set.wide, wide); gl.uniform1f(set.lens, 1 / Math.tan(0.28)); gl.uniform1f(set.off, off); gl.uniform1f(set.faint, faint); gl.uniform1f(set.side, ratio); gl.uniform1f(set.share, share); gl.uniform3fv(set.low, this.low); gl.uniform3fv(set.high, this.high); gl.uniform3fv(set.ink, ink);
      gl.uniform1i(set.tinted, scale ? 1 : 0); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(set.colours, 0); if (scale) { gl.uniform2f(set.range, scale.low, scale.high); gl.bindTexture(gl.TEXTURE_2D, colours); } gl.enable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.bindVertexArray(this.stores[this.turn].drawn); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (PIECES + 3), this.count); gl.bindVertexArray(null); gl.depthMask(true);
    }
    /* All the numbers back from the graphics card. For tests: it makes the card wait. */
    read() { const { gl } = this, out = new Float32Array(FLOATS * this.count); gl.bindBuffer(gl.ARRAY_BUFFER, this.stores[this.turn].store); gl.getBufferSubData(gl.ARRAY_BUFFER, 0, out); return { floats: FLOATS, list: out }; }
  };
})();
