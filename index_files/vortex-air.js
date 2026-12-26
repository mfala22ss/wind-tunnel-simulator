/* The air around the aeroplane for shaders: the same sums as Lattice.air and the body's sources, worked out afresh at every point asked for, with no grid in between.
   Places and speeds here are level with the wind; the aeroplane's own axes are tipped by its angle. */
(function () {
  const WIDE = 512, SLOT = 4, CORE = 0.14;
  const SUMS = `${Plane.BLOW} uniform sampler2D vortices; uniform ivec3 many; uniform vec2 tip;
    vec3 leg(vec3 p, vec4 a) { vec3 d = p - a.xyz; float q = d.y * d.y + d.z * d.z + ${CORE * CORE}, k = a.w / (12.566370614 * q) * (1.0 + d.x / length(d)); return vec3(0, -k * d.z, k * d.y); }
    vec3 piece(vec3 p, vec4 a, vec3 b) { vec3 u = p - a.xyz, v = p - b, l = b - a.xyz, c = cross(u, v); float across = dot(c, c) + ${CORE * CORE} * dot(l, l), lu = length(u), lv = length(v); if (lu < 1e-5 || lv < 1e-5) return vec3(0); return a.w / (12.566370614 * across) * (dot(l, u) / lu - dot(l, v) / lv) * c; }
    vec3 vortexWind(vec3 level) {
      vec3 p = vec3(level.x * tip.x - level.z * tip.y, level.y, level.x * tip.y + level.z * tip.x), v = vec3(tip.x, 0, tip.y);
      for (int i = 0; i < many.x; i++) v += piece(p, texelFetch(vortices, ivec2(i, 0), 0), texelFetch(vortices, ivec2(i, 1), 0).xyz);
      for (int i = 0; i < many.y; i++) v += leg(p, texelFetch(vortices, ivec2(i, 2), 0));
      for (int i = 0; i < many.z; i++) { vec4 s = texelFetch(vortices, ivec2(i, 3), 0); vec3 d = p - s.xyz; float q = dot(d, d) + 0.02; v += s.w / (q * sqrt(q)) * d; }
      v += blown(p); return vec3(v.x * tip.x + v.z * tip.y, v.y, v.z * tip.x - v.x * tip.y);
    }`;
  Tunnel.VortexAir = class {
    /* sources: [along, strength, height] for each slice of the body. */
    constructor(gl, sources) { this.gl = gl; this.text = `${SUMS}\nvec3 wind(vec3 p) { return vortexWind(p); }`; this.sums = SUMS; this.sources = sources; this.picture = gl.createTexture(); this.data = new Float32Array(4 * 4 * WIDE); }
    take(lattice, tilt) {
      const { gl, data, sources } = this, put = (row, i, p, w) => { data.set(p, 4 * (row * WIDE + i)); data[4 * (row * WIDE + i) + 3] = w; }; if (2 * lattice.strips.length > WIDE || lattice.panels.length > WIDE) throw new Error('too many vortices for the picture');
      lattice.panels.forEach((q, i) => { put(0, i, q.left, lattice.strength[i]); put(1, i, q.right, 0); }); lattice.strips.forEach((s, i) => { put(2, 2 * i, s.left, -s.g); put(2, 2 * i + 1, s.right, s.g); }); sources.forEach(([x, s, z], i) => put(3, i, [x, 0, z], s));
      this.many = [lattice.panels.length, 2 * lattice.strips.length, sources.length]; this.tip = [Math.cos(tilt), Math.sin(tilt)]; gl.activeTexture(gl.TEXTURE0 + SLOT); gl.bindTexture(gl.TEXTURE_2D, this.picture); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, WIDE, 4, 0, gl.RGBA, gl.FLOAT, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); gl.activeTexture(gl.TEXTURE0);
    }
    bind(set) { const { gl } = this; gl.activeTexture(gl.TEXTURE0 + SLOT); gl.bindTexture(gl.TEXTURE_2D, this.picture); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(set.vortices, SLOT); gl.uniform3iv(set.many, this.many); gl.uniform2fv(set.tip, this.tip); Plane.sendJets(gl, set, this.jets || []); }
  };
})();
