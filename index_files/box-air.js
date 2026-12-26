/* The solved air around a vehicle, held on the graphics card so that shaders can ask for it anywhere. */
(function () {
  const STEPS = 1024, FIRST = 4; /* entries in the table from metres to boxes; first picture slot used */
  const TEXT = `uniform sampler3D airA, airB, swirlA, swirlB; uniform sampler2D airTable; uniform float airBlend; uniform vec3 airLow, airHigh;
    /* Boxes differ in size, so a table turns metres into boxes. Beyond the solved air its outermost boxes count. */
    vec3 cell(vec3 p) { vec3 s = clamp((p - airLow) / (airHigh - airLow), 0.0, 1.0) * ${STEPS - 1}.0; ivec3 i = min(ivec3(s), ivec3(${STEPS - 2})); vec3 f = s - vec3(i), a = vec3(texelFetch(airTable, ivec2(i.x, 0), 0).r, texelFetch(airTable, ivec2(i.y, 1), 0).r, texelFetch(airTable, ivec2(i.z, 2), 0).r), b = vec3(texelFetch(airTable, ivec2(i.x + 1, 0), 0).r, texelFetch(airTable, ivec2(i.y + 1, 1), 0).r, texelFetch(airTable, ivec2(i.z + 1, 2), 0).r); return mix(a, b, f); }
    vec4 airAt(vec3 c) { return mix(textureLod(airA, c, 0.0), textureLod(airB, c, 0.0), airBlend); }
    float spinOf(vec4 q, vec3 to) { return dot(q.xyz, to); } /* about the line of sight: anticlockwise as seen is positive */
    vec4 swirlAt(vec3 c) { return mix(textureLod(swirlA, c, 0.0), textureLod(swirlB, c, 0.0), airBlend); }
    vec4 cloudAt(vec3 c, int what) { return swirlAt(c); } /* bind() has put the smooth picture of the right values there */
    vec3 wind(vec3 p) { return airAt(cell(p)).xyz; }`;
  Tunnel.BoxAir = class {
    constructor(gl) { this.gl = gl; this.text = TEXT; this.floor = 0; this.table = gl.createTexture(); this.spare = []; this.held = new Map(); this.blend = 0; this.soft = new Tunnel.SoftAir(gl); } /* held: for each moment, a picture of its flow and, when it was worked out, of its spin and friction */
    /* mids: middles of the boxes along each axis. */
    lay(mids) {
      const { gl } = this, data = new Float32Array(3 * STEPS); this.size = mids.map((m) => m.length); this.low = mids.map((m) => m[0]); this.high = mids.map((m) => m.at(-1));
      mids.forEach((m, d) => { let i = 0; const n = m.length; for (let q = 0; q < STEPS; q++) { const v = m[0] + ((m[n - 1] - m[0]) * q) / (STEPS - 1); while (i < n - 2 && m[i + 1] < v) i++; data[d * STEPS + q] = (i + 0.5 + Math.min(1, (v - m[i]) / (m[i + 1] - m[i]))) / n; } });
      gl.activeTexture(gl.TEXTURE0 + FIRST + 2); gl.bindTexture(gl.TEXTURE_2D, this.table); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, STEPS, 3, 0, gl.RED, gl.FLOAT, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.activeTexture(gl.TEXTURE0);
      for (const t of [...[...this.held.values()].flatMap((h) => Object.values(h)), ...this.spare]) gl.deleteTexture(t); this.held.clear(); this.spare = []; this.soft.forget();
    }
    send(state, name) {
      const { gl, held, spare, size: [X, Y, Z] } = this; const has = held.get(state) || held.set(state, {}).get(state); if (has[name]) return has[name]; if (!state[name]) return null; const old = spare.pop(), t = old || gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + FIRST); gl.bindTexture(gl.TEXTURE_3D, t);
      if (!old) { gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, X, Y, Z); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE); }
      gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, X, Y, Z, gl.RGBA, gl.FLOAT, state[name]); gl.activeTexture(gl.TEXTURE0); return (has[name] = t);
    }
    /* The two moments being shown and how far between them we are. */
    show(before, after, blend) { for (const [s, has] of this.held) if (s !== before && s !== after) { this.held.delete(s); for (const name in has) if (name.startsWith('soft')) this.soft.keep(has[name]); else this.spare.push(has[name]); } this.pair = [before, after].map((s) => this.send(s, 'flow')); this.swirl = [before, after].map((s) => this.send(s, 'swirl')); this.blend = blend; this.shown = [before, after]; }
    /* The smooth pictures of one kind of value at both moments. */
    smooth(name) { return this.shown.map((s, i) => { const rough = (name === 'flow' ? this.pair : this.swirl)[i], has = this.held.get(s), key = 'soft-' + name; if (!rough) return this.pair[i]; if (!has[key]) { const made = this.soft.make(rough, this.size); if (!made) return rough; has[key] = made; } return has[key]; }); }
    ready(what) { this.smooth(what === 0 ? 'flow' : 'swirl'); } /* done ahead of drawing, because it draws too */
    /* what: the values a cloud is about to be drawn from, 0 for pressure. */
    bind(set, what) { const { gl } = this, cloud = what === undefined ? this.swirl : this.smooth(what === 0 ? 'flow' : 'swirl'); this.pair.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + FIRST + i); gl.bindTexture(gl.TEXTURE_3D, t); }); gl.activeTexture(gl.TEXTURE0 + FIRST + 2); gl.bindTexture(gl.TEXTURE_2D, this.table); gl.activeTexture(gl.TEXTURE0); if (set.swirlA) cloud.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + FIRST + 3 + i); gl.bindTexture(gl.TEXTURE_3D, t || this.pair[i]); gl.uniform1i(i ? set.swirlB : set.swirlA, FIRST + 3 + i); }); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(set.airA, FIRST); gl.uniform1i(set.airB, FIRST + 1); gl.uniform1i(set.airTable, FIRST + 2); gl.uniform1f(set.airBlend, this.blend); gl.uniform3fv(set.airLow, this.low); gl.uniform3fv(set.airHigh, this.high); }
  };
})();
