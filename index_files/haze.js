/* Colour that hangs in the air: pressure, spin or friction seen through the whole depth of the scene, not on one flat sheet.
   For every point of the screen it walks from the eye into the solved air and adds up what it meets, stopping at the vehicle or the road.
   Its wisps are smoke: a grain that the solved wind carries along. They make the cloud denser here and thinner there, but never change its colour, which is the measured value. */
(function () {
  const GRAIN = 64, TILE = [5.2, 2.6, 2.6], SPACE = 9; /* points along each side of the grain, the size in metres after which it repeats, and its picture slot */
  const WIDEST = 1100, LEAST = 520, SLOW = 21, /* and the fewest pixels across; a frame longer than this many milliseconds makes the picture coarser */ STEPS = 84, NEAR = 0.5, END = 200; /* pixels across, stops along each line of sight, and the camera's nearest and farthest distance */
  const VERTEX = `#version 300 es
    out vec2 at; void main() { at = vec2(gl_VertexID % 2, gl_VertexID / 2) * 4.0 - 1.0; gl_Position = vec4(at, 0, 1); }`;
  const WALK = (air) => `#version 300 es
    precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2D; in vec2 at; out vec4 colour;
    ${air} uniform sampler2D depth, colours; uniform float base, usual; uniform vec3 eye, right, up, back, room; uniform vec2 slope, range; uniform float thick, calm; uniform int what; uniform sampler3D grain; uniform vec3 tile, slid; uniform vec2 turn; uniform float cycle;
    /* The grain carried by the wind v at this place. All of it slides at the usual speed, three quarters of the open wind; the rest of the local wind bends it, in two copies that take turns, so that neither is ever stretched too far. */
    float wisp(vec3 p, vec3 v) { vec3 bend = (v - vec3(usual, 0, 0)) * cycle, q = p - slid; float a = 1.0 - abs(2.0 * turn.x - 1.0), b = 1.0 - a, n = a * (textureLod(grain, (q - bend * (turn.x - 0.5)) / tile, 0.0).r - 0.5) + b * (textureLod(grain, (q - bend * (turn.y - 0.5)) / tile, 0.0).r - 0.5); return n / sqrt(a * a + b * b); }
    void main() {
      vec3 way = slope.x * at.x * right + slope.y * at.y * up - back; float z = texture(depth, at * 0.5 + 0.5).r * 2.0 - 1.0, wall = ${(2 * END * NEAR).toFixed(1)} / (${(END + NEAR).toFixed(1)} - z * ${(END - NEAR).toFixed(1)}); /* way reaches one metre deeper for each unit, so depth is distance along it */
      vec3 low = vec3(airLow.xy, base), a = (low - eye) / way, b = (airHigh - eye) / way, first = min(a, b), last = max(a, b); float s = max(max(first.x, first.y), max(first.z, 0.3)), e = min(min(last.x, last.y), min(last.z, wall)); colour = vec4(0); if (e <= s) return;
      float size = length(way), noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), span = e - s, bend = e == wall ? 1.8 : 1.0; /* closer looks near a surface, where the air changes quickest */ vec3 to = -way / size, sum = vec3(0); float clear = 1.0;
      for (int i = 0; i < ${STEPS}; i++) {
        float t = 1.0 - (float(i) + noise) / ${STEPS}.0, h = span * bend * pow(t, bend - 1.0) / ${STEPS}.0; vec3 p = eye + way * (s + span * (1.0 - pow(t, bend))), c = cell(p); float value;
        vec4 q = cloudAt(c, what); value = what == 1 ? spinOf(q, to) : q.w;
        float far = value / (value > 0.0 ? range.y : range.x), much = smoothstep(calm, 3.0 * calm + 0.02, far) * min(far, 1.0); if (much <= 0.0) continue; much *= clamp(1.0 + 5.0 * wisp(p, airAt(c).xyz), 0.03, 2.6);
        vec3 edge = smoothstep(vec3(0), room, vec3(min(p.xy - airLow.xy, airHigh.xy - p.xy), airHigh.z - p.z)); float solid = 1.0 - exp(-thick * much * edge.x * edge.y * edge.z * h * size);
        vec3 paint = texture(colours, vec2(clamp((value - range.x) / (range.y - range.x), 0.002, 0.998), 0.5)).rgb; sum += clear * solid * paint; clear *= 1.0 - solid; if (clear < 0.02) break;
      }
      colour = vec4(sum, 1.0 - clear);
    }`;
  const LAY = `#version 300 es
    precision highp float; in vec2 at; uniform sampler2D picture; uniform float share; out vec4 colour; void main() { colour = share * texture(picture, at * 0.5 + 0.5); }`;
  /* Soft blobs of three sizes added up. They fit together at the edges, so the grain can repeat without a seam. */
  function grainOf(N) {
    const out = new Float32Array(N ** 3), chance = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); }; let low = 9, high = -9;
    for (const [cells, share] of [[7, 0.55], [15, 0.3], [31, 0.15]]) {
      const dots = Float32Array.from({ length: cells ** 3 }, (_, i) => chance(i + cells * 1000)), at = Array.from({ length: N }, (_, i) => { const v = (i * cells) / N, n = Math.floor(v), f = v - n; return [n, (n + 1) % cells, f * f * (3 - 2 * f)]; });
      for (let k = 0, o = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++, o++) { const [x, X, a] = at[i], [y, Y, b] = at[j], [z, Z, c] = at[k], row = (r, s) => { const m = cells * (r + cells * s); return dots[m + x] * (1 - a) + dots[m + X] * a; }; out[o] += share * ((row(y, z) * (1 - b) + row(Y, z) * b) * (1 - c) + (row(y, Z) * (1 - b) + row(Y, Z) * b) * c); }
    }
    for (const v of out) { low = Math.min(low, v); high = Math.max(high, v); } const mean = out.reduce((a, b) => a + b, 0) / out.length, reach = 2 * Math.max(high - mean, mean - low); return Uint8Array.from(out, (v) => Math.round(255 * (0.5 + (v - mean) / reach)));
  }
  Tunnel.Haze = class {
    constructor(view, air) { const { gl } = view, program = Tunnel.View.prototype.program.bind(view); Object.assign(this, { view, gl, air, walk: program(VERTEX, WALK(air.text)), lay: program(VERTEX, LAY), wide: 0, tall: 0, empty: gl.createVertexArray() }); [this.shapes, this.cloud] = [0, 1].map(() => ({ frame: gl.createFramebuffer(), picture: gl.createTexture() })); this.depth = gl.createTexture(); this.slid = 0; this.turn = 0; this.cycle = 1; this.usual = 0.75; this.widest = WIDEST; this.lag = 16; this.last = 0;
      this.grain = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + SPACE); gl.bindTexture(gl.TEXTURE_3D, this.grain); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, GRAIN, GRAIN, GRAIN, 0, gl.RED, gl.UNSIGNED_BYTE, grainOf(GRAIN)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); gl.activeTexture(gl.TEXTURE0);
    }
    /* Carries the wisps along for this much travel of the open wind. size: how large they are drawn; cycle: how far they go before a fresh copy takes over; usual: the speed they all share. */
    blow(flow, size, cycle, usual = 0.75) { this.usual = usual; this.tile = TILE.map((v) => v * size); this.cycle = cycle; this.slid = (this.slid + usual * flow) % this.tile[0]; this.turn = (this.turn + flow / cycle) % 1; }
    fit(wide, tall) {
      if (this.wide === wide && this.tall === tall) return; const { gl } = this, set = (t, inside, format, type, soft) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inside, wide, tall, 0, format, type, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, soft], [gl.TEXTURE_MAG_FILTER, soft], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }; Object.assign(this, { wide, tall });
      set(this.depth, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST); for (const { frame, picture } of [this.shapes, this.cloud]) { set(picture, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shapes.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.depth, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    /* solids draws whatever hides the air. what: 0 pressure, 1 spin, 2 friction. thick: how fast full colour hides what is behind it, per metre. */
    /* On a slower graphics card the cloud gives up sharpness, so that the motion stays smooth. */
    ease() { const now = performance.now(), took = now - this.last; this.last = now; if (took > 100) return; this.lag += 0.03 * (took - this.lag); if (this.lag > SLOW && this.widest > LEAST) { this.widest = Math.max(LEAST, Math.round(this.widest * 0.8)); this.lag = 16; } }
    draw(solids, { what, scale, strength, colours, thick, calm, share = 1 }) {
      const { gl, view, air, walk: { set } } = this, { canvas } = view, wide = Math.min(this.widest, canvas.width >> 1), aspect = canvas.width / canvas.height; this.fit(wide, Math.round(wide / aspect)); const { tall } = this, slope = Math.tan(0.28), bindTo = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
      this.ease(); air.ready?.(what); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shapes.frame); gl.viewport(0, 0, wide, tall); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); solids();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.cloud.frame); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(this.walk.p); air.bind(set, what); bindTo(1, this.depth); gl.uniform1i(set.depth, 1); bindTo(0, colours); gl.uniform1i(set.colours, 0); for (const k of ['eye', 'right', 'up', 'back']) gl.uniform3fv(set[k], view[k]); gl.uniform2f(set.slope, slope * aspect, slope); gl.uniform2f(set.range, scale.low * strength, scale.high * strength); gl.uniform1f(set.thick, thick); gl.uniform1f(set.calm, calm); gl.uniform1i(set.what, what);
      gl.activeTexture(gl.TEXTURE0 + SPACE); gl.bindTexture(gl.TEXTURE_3D, this.grain); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(set.grain, SPACE); gl.uniform3fv(set.tile, this.tile); gl.uniform3f(set.slid, this.slid, 0, 0); gl.uniform2f(set.turn, this.turn, (this.turn + 0.5) % 1); gl.uniform1f(set.cycle, this.cycle); gl.uniform1f(set.usual, this.usual); gl.uniform1f(set.base, air.floor ?? air.low[2]);
      gl.uniform3fv(set.room, air.high.map((h, d) => (d === 2 ? 0.2 : air.whirl && d === 1 ? 0.04 : 0.12) * (h - air.low[d]))); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.enable(gl.BLEND); gl.useProgram(this.lay.p); bindTo(0, this.cloud.picture); gl.uniform1i(this.lay.set.picture, 0); gl.uniform1f(this.lay.set.share, share); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.enable(gl.DEPTH_TEST);
    }
  };
})();
