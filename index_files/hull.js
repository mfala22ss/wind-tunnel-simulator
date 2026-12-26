/* A map of how far every nearby place is from the skin, so that arrows and smoke stay outside the vehicle or aeroplane.
   The solver's boxes are coarser than the drawn skin; without this the wind near it would carry arrows a little way in. */
(function () {
  const SLOT = 9, FAR = 9, SKIN = 0.02;
  const NONE = `float hull(vec3 p) { return ${FAR}.0; } vec3 outside(vec3 p, float floor_) { return p; } bool solid(vec3 p) { return false; } float covering(vec3 p, vec3 eye) { return 0.0; }`;
  const TEXT = `uniform highp sampler3D hullMap; uniform vec3 hullLow, hullHigh, hullSize; uniform vec2 hullTip; uniform float hullSkin;
    vec3 tipped(vec3 p) { return vec3(p.x * hullTip.x - p.z * hullTip.y, p.y, p.x * hullTip.y + p.z * hullTip.x); }
    float hull(vec3 level) { vec3 s = (tipped(level) - hullLow) / (hullHigh - hullLow); if (any(lessThan(s, vec3(0))) || any(greaterThan(s, vec3(1)))) return ${FAR}.0; return textureLod(hullMap, (s * (hullSize - 1.0) + 0.5) / hullSize, 0.0).r; }
    bool solid(vec3 p) { return hull(p) < 0.0; }
    /* Out by the shortest way, but never down into the road: beside a tyre that would only be lifted back inside, so there it slides out along the road. */
    vec3 outside(vec3 p, float floor_) { for (int i = 0; i < 3; i++) { float d = hull(p); if (d >= hullSkin) return p; const float e = 0.05; vec3 n = vec3(hull(p + vec3(e, 0, 0)) - hull(p - vec3(e, 0, 0)), hull(p + vec3(0, e, 0)) - hull(p - vec3(0, e, 0)), hull(p + vec3(0, 0, e)) - hull(p - vec3(0, 0, e))); if (p.z <= floor_ + 1e-3 && n.z < 0.0) n.z = 0.0; float l = length(n); if (l < 1e-4) return p; p += n / l * (hullSkin - d); p.z = max(p.z, floor_); } return p; }
    /* 1 for a place well clear of the skin that hides part of the body from the eye, 0 for one close to it or beside it. */
    float covering(vec3 p, vec3 eye) {
      vec3 a = tipped(p), way = normalize(a - tipped(eye)), one = (hullLow - a) / way, two = (hullHigh - a) / way, near = min(one, two), far = max(one, two); float t = max(0.0, max(near.x, max(near.y, near.z))), end = min(far.x, min(far.y, far.z)), own = hull(p); if (t >= end) return 0.0;
      for (int i = 0; i < 24 && t < end; i++) { vec3 s = (a + t * way - hullLow) / (hullHigh - hullLow); float d = textureLod(hullMap, (clamp(s, 0.0, 1.0) * (hullSize - 1.0) + 0.5) / hullSize, 0.0).r; if (d < hullSkin) return smoothstep(4.0, 14.0, own / hullSkin); t += max(d, 0.6 * hullSkin); }
      return 0.0;
    }`;
  Tunnel.Hull = class {
    constructor(gl) { this.gl = gl; this.text = TEXT; this.picture = gl.createTexture(); this.tip = [1, 0]; }
    /* field: { low, high, size, data }, as made by Tunnel.distanceField. skin: how close air may come. */
    take(field, skin = SKIN) {
      const { gl } = this; Object.assign(this, { field, skin }); gl.activeTexture(gl.TEXTURE0 + SLOT); gl.bindTexture(gl.TEXTURE_3D, this.picture); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage3D(gl.TEXTURE_3D, 0, gl.R16F, ...field.size, 0, gl.RED, gl.FLOAT, field.data);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE); gl.activeTexture(gl.TEXTURE0);
    }
    bind(set) { const { gl, field: f } = this; gl.activeTexture(gl.TEXTURE0 + SLOT); gl.bindTexture(gl.TEXTURE_3D, this.picture); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(set.hullMap, SLOT); gl.uniform3fv(set.hullLow, f.low); gl.uniform3fv(set.hullHigh, f.high); gl.uniform3fv(set.hullSize, f.size); gl.uniform2fv(set.hullTip, this.tip); gl.uniform1f(set.hullSkin, this.skin); }
    /* The same map read on the page, in the body's own axes. */
    at(p) { const { low, high, size: [X, Y, Z], data } = this.field, s = [X, Y, Z].map((n, d) => ((p[d] - low[d]) / (high[d] - low[d])) * (n - 1)); if (s[0] < 0 || s[1] < 0 || s[2] < 0 || s[0] > X - 1 || s[1] > Y - 1 || s[2] > Z - 1) return FAR; const i = Math.min(X - 2, Math.floor(s[0])), j = Math.min(Y - 2, Math.floor(s[1])), k = Math.min(Z - 2, Math.floor(s[2])), a = s[0] - i, b = s[1] - j, c = s[2] - k, o = i + X * (j + Y * k), row = (q) => data[q] * (1 - a) + data[q + 1] * a, sheet = (q) => row(q) * (1 - b) + row(q + X) * b; return sheet(o) * (1 - c) + sheet(o + X * Y) * c; }
    /* Moves a place that is inside out to the nearest skin. */
    keep(p) {
      const { skin } = this, e = 0.05; for (let i = 0; i < 3; i++) { const d = this.at(p); if (d >= skin) break; const n = [0, 1, 2].map((q) => { const a = [...p], b = [...p]; a[q] += e; b[q] -= e; return this.at(a) - this.at(b); }), l = Math.hypot(...n); if (l < 1e-4) break; for (let q = 0; q < 3; q++) p[q] += (n[q] / l) * (skin - d); }
      return p;
    }
  };
  Tunnel.Hull.NONE = NONE;
})();
