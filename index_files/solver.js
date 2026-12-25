/* Runs the lattice Boltzmann shaders and hands forces and the velocity field back to the page. */
(function (root) {
  const S = root.Tunnel.shaders;
  const MAX_POINTS = 64;

  function compile(gl, fragment) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, S.VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("Shader: " + gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Program: " + gl.getProgramInfoLog(program));
    const at = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const name = gl.getActiveUniform(program, i).name.replace("[0]", "");
      at[name] = gl.getUniformLocation(program, name);
    }
    return { program, at };
  }

  class Solver {
    constructor(canvas) {
      const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
      if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw new Error("WebGL 2 with float render targets is not available");
      this.gl = gl;
      this.passes = {};
      for (const name of ["GEOMETRY", "STEP", "FORCE", "REDUCE", "FIELD", "DISPLAY"]) this.passes[name] = compile(gl, S[name]);
      gl.bindVertexArray(gl.createVertexArray());
      this.owned = [];
      this.pending = null;
      this.generation = 0;
    }

    target(width, height, layers = 1) {
      const gl = this.gl, textures = [], frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      for (let i = 0; i < layers; i++) {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, width, height);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
        textures.push(texture);
      }
      gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      const made = { frame, textures, width, height };
      this.owned.push(made);
      return made;
    }

    /** Allocate the grid and start from uniform flow. channel=true gives no-slip walls and a parabolic inlet. */
    configure({ width, height, speed, viscosity, eddy = 0, channel = false }) {
      const gl = this.gl;
      for (const t of this.owned) { gl.deleteFramebuffer(t.frame); t.textures.forEach((x) => gl.deleteTexture(x)); }
      this.owned = [];
      this.dropPending();
      Object.assign(this, { width, height, speed, viscosity, eddy, channel, steps: 0 });
      this.state = [this.target(width, height, 3), this.target(width, height, 3)];
      this.geo = this.target(width, height);
      this.field = this.target(width / 2, height / 2);
      this.sums = [this.target(width, height)];
      while (this.sums.at(-1).width > 1 || this.sums.at(-1).height > 1) {
        const last = this.sums.at(-1);
        this.sums.push(this.target(Math.ceil(last.width / 4), Math.ceil(last.height / 4)));
      }
      (this.buffers || []).forEach((b) => gl.deleteBuffer(b));
      this.buffers = [16, width * height * 4].map((bytes) => {
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
        gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes, gl.STREAM_COPY);
        return buffer;
      });
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    }

    dropPending() {
      if (this.pending) this.gl.deleteSync(this.pending.sync);
      this.pending = null;
      this.generation++;
    }

    use(name, target, textures) {
      const gl = this.gl, { program, at } = this.passes[name];
      gl.useProgram(program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.frame : null);
      gl.viewport(0, 0, target ? target.width : gl.canvas.width, target ? target.height : gl.canvas.height);
      Object.entries(textures).forEach(([uniform, texture], unit) => {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(at[uniform], unit);
      });
      if (at.uSize) gl.uniform2i(at.uSize, this.width, this.height);
      if (at.uU) gl.uniform1f(at.uU, this.speed);
      if (at.uChannel) gl.uniform1i(at.uChannel, this.channel ? 1 : 0);
      return at;
    }

    draw() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }

    setModel(model) {
      const gl = this.gl, at = this.use("GEOMETRY", this.geo, {});
      const points = new Float32Array(MAX_POINTS * 4), counts = [0, 0];
      const spin = new Float32Array(12), spin2 = new Float32Array(12), body = new Float32Array(4), circle = new Float32Array(6);
      const describe = (part, slot) => { spin.set(part.spin, slot * 3); spin2.set(part.spin2, slot * 3); body[slot] = part.body; };
      model.polygons.forEach((part, k) => {
        if (part.points.length > MAX_POINTS) throw new Error(`Outline has ${part.points.length} points, limit is ${MAX_POINTS}`);
        points.set(part.points.flat(), k * MAX_POINTS * 2);
        counts[k] = part.points.length;
        describe(part, k);
      });
      model.circles.forEach((part, k) => { circle.set([...part.centre, part.radius], k * 3); describe(part, 2 + k); });
      gl.uniform2fv(at.uPoly, points);
      gl.uniform1iv(at.uCount, counts);
      gl.uniform3fv(at.uCircle, circle);
      gl.uniform1i(at.uCircles, model.circles.length);
      gl.uniform3fv(at.uSpin, spin);
      gl.uniform3fv(at.uSpin2, spin2);
      gl.uniform1fv(at.uBody, body);
      this.draw();
    }

    sources(withGeo = true) {
      const [t0, t1, t2] = this.state[0].textures;
      return withGeo ? { t0, t1, t2, uGeo: this.geo.textures[0] } : { t0, t1, t2 };
    }

    advance(count, reset = false) {
      const gl = this.gl;
      for (let i = 0; i < count; i++) {
        const at = this.use("STEP", this.state[1], this.sources());
        gl.uniform1f(at.uNu, this.viscosity);
        gl.uniform1f(at.uEddy, this.eddy);
        gl.uniform1i(at.uReset, reset ? 1 : 0);
        this.draw();
        this.state.reverse();
      }
      this.steps = reset ? 0 : this.steps + count;
    }

    reset() { this.dropPending(); this.advance(1, true); }

    /** Queue a readback of forces and field. Returns false while the previous one is still on the GPU. */
    request() {
      if (this.pending) return false;
      const gl = this.gl;
      this.use("FORCE", this.sums[0], this.sources());
      this.draw();
      for (let i = 1; i < this.sums.length; i++) {
        this.use("REDUCE", this.sums[i], { uSrc: this.sums[i - 1].textures[0] });
        this.draw();
      }
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffers[0]);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffers[1]);
      this.use("FIELD", this.field, { t2: this.state[0].textures[2], uGeo: this.geo.textures[0] });
      this.draw();
      gl.readPixels(0, 0, this.field.width, this.field.height, gl.RGBA, gl.FLOAT, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      this.pending = { sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), steps: this.steps };
      gl.flush();
      return true;
    }

    /** Collect a finished readback, or null if it is not ready. */
    collect() {
      const gl = this.gl;
      if (!this.pending) return null;
      const status = gl.clientWaitSync(this.pending.sync, 0, 0);
      if (status === gl.TIMEOUT_EXPIRED) return null;
      const { steps } = this.pending;
      gl.deleteSync(this.pending.sync);
      this.pending = null;
      const size = this.field.width * this.field.height * 4;
      if (!this.data || this.data.length !== size) this.data = new Float32Array(size);
      const force = new Float32Array(4);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffers[0]);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, force);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.buffers[1]);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.data);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      return { steps, force, field: { data: this.data, width: this.field.width, height: this.field.height } };
    }

    /** Paint the chosen quantity. mode: 0 none, 1 vorticity, 2 pressure, 3 speed. */
    paint({ view, mode, scale, colours }) {
      const gl = this.gl, at = this.use("DISPLAY", null, { t2: this.state[0].textures[2], uGeo: this.geo.textures[0] });
      gl.uniform4f(at.uView, view.x, view.y, view.width, view.height);
      gl.uniform2f(at.uPixels, gl.canvas.width, gl.canvas.height);
      gl.uniform1i(at.uMode, mode);
      gl.uniform1f(at.uScale, scale);
      for (const [name, rgb] of Object.entries(colours)) gl.uniform3fv(at[name], rgb);
      this.draw();
    }
  }

  root.Tunnel.Solver = Solver;
})(window);
