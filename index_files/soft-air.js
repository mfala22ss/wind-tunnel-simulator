/* Rounds off the solved air for drawing. The solver keeps one value per box; drawn straight, the boxes show as square patches.
   This works out a smooth curve through every box and its neighbours (a cubic B-spline) once per moment, at twice the detail. Only the coloured cloud uses it:
   arrows, streaklines, forces and every number on the page still read the solver's own values. */
(function () {
  const SLOT = 12, FINER = 2; /* picture slot used while working; points drawn for each box, along each side */
  const VERTEX = `#version 300 es
    void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4.0 - 1.0, 0, 1); }`;
  const FRAGMENT = `#version 300 es
    precision highp float; precision highp sampler3D; uniform sampler3D rough; uniform vec3 size; uniform float layer; out vec4 soft;
    void main() {
      vec3 p = (vec3(gl_FragCoord.xy, layer + 0.5) / ${FINER}.0) - 0.5, i = floor(p), f = p - i, g = 1.0 - f;
      vec3 a = g * g * g / 6.0, b = 2.0 / 3.0 - 0.5 * f * f * (2.0 - f), c = 2.0 / 3.0 - 0.5 * g * g * (2.0 - g), d = f * f * f / 6.0, one = a + b, two = c + d;
      vec3 low = (i - 0.5 + b / one) / size, high = (i + 1.5 + d / two) / size; /* two reads per side, each between two boxes, stand in for four */
      soft = vec4(0); for (int n = 0; n < 8; n++) { bvec3 far = bvec3(n & 1, n & 2, n & 4); vec3 share = mix(one, two, far); soft += share.x * share.y * share.z * textureLod(rough, mix(low, high, far), 0.0); }
    }`;
  Tunnel.SoftAir = class {
    constructor(gl) { this.gl = gl; this.able = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); if (!this.able) return; this.program = Tunnel.View.prototype.program.call({ gl }, VERTEX, FRAGMENT); this.frame = gl.createFramebuffer(); this.none = gl.createVertexArray(); this.spare = []; }
    /* Gives back a smooth picture of this one, or nothing where the graphics card cannot draw into such pictures. */
    make(rough, size) {
      const { gl, program, spare } = this; if (!this.able) return null; const [X, Y, Z] = size.map((n) => n * FINER), { set } = program; let soft = spare.pop(); gl.activeTexture(gl.TEXTURE0 + SLOT);
      if (!soft) { soft = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, soft); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA16F, X, Y, Z); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.CLAMP_TO_EDGE); }
      gl.bindTexture(gl.TEXTURE_3D, rough); gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.viewport(0, 0, X, Y); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(program.p); gl.uniform1i(set.rough, SLOT); gl.uniform3f(set.size, ...size); gl.bindVertexArray(this.none);
      for (let layer = 0; layer < Z; layer++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, soft, 0, layer); if (!layer && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { this.able = false; break; } gl.uniform1f(set.layer, layer); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); if (this.able) return soft; gl.deleteTexture(soft); return null;
    }
    keep(soft) { this.spare.push(soft); }
    forget() { for (const t of this.spare?.splice(0) || []) this.gl.deleteTexture(t); }
  };
})();
