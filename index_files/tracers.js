/* Smoke, dust and tufts. Everything here is carried by the velocity field read back from the solver. */
(function (root) {
  const LINES = 30, CAPACITY = 460, DUST = 800, EMIT_EVERY = 2, MAX_HOP = 1.5, MAX_LINK = 9;

  /** Bilinear sample of the half-resolution field at full-grid coordinates: [density - 1, ux, uy, distance]. */
  function sample(field, x, y, out) {
    const { data, width, height } = field;
    const gx = Math.min(Math.max((x - 0.5) / 2, 0), width - 1.001), gy = Math.min(Math.max((y - 0.5) / 2, 0), height - 1.001);
    const i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j;
    const a = (j * width + i) * 4, b = a + width * 4;
    for (let c = 0; c < 4; c++) {
      out[c] = (data[a + c] * (1 - fx) + data[a + 4 + c] * fx) * (1 - fy) + (data[b + c] * (1 - fx) + data[b + 4 + c] * fx) * fy;
    }
    return out;
  }

  class Tracers {
    constructor(width, height, speed) {
      Object.assign(this, { width, height, speed });
      this.a = new Float32Array(4);
      this.b = new Float32Array(4);
      this.clear();
    }

    clear() {
      this.lines = Array.from({ length: LINES }, (_, i) => ({ y: ((i + 0.5) / LINES) * this.height, xs: new Float32Array(CAPACITY), ys: new Float32Array(CAPACITY), count: 0 }));
      this.owed = 0;
      this.dust = Array.from({ length: DUST }, () => ({ x: Math.random() * this.width, y: Math.random() * this.height }));
    }

    /** Move one point through `steps` solver steps with midpoint integration. Returns NaN x when it is gone. */
    carry(field, x, y, steps) {
      const hops = Math.max(1, Math.ceil((steps * this.speed) / MAX_HOP)), h = steps / hops;
      for (let i = 0; i < hops; i++) {
        const u = sample(field, x, y, this.a);
        const v = sample(field, x + u[1] * h * 0.5, y + u[2] * h * 0.5, this.b);
        x += v[1] * h;
        y += v[2] * h;
      }
      const gone = x > this.width - 2 || x < 0 || y < 0 || y > this.height || sample(field, x, y, this.a)[3] < -0.6;
      this.x = gone ? NaN : x;
      this.y = y;
    }

    advance(field, steps) {
      this.owed += (steps * this.speed) / EMIT_EVERY;
      const fresh = Math.min(Math.floor(this.owed), 20);
      this.owed -= Math.floor(this.owed);
      for (const line of this.lines) {
        for (let i = 0; i < line.count; i++) {
          if (Number.isNaN(line.xs[i])) continue;
          this.carry(field, line.xs[i], line.ys[i], steps);
          line.xs[i] = this.x;
          line.ys[i] = this.y;
        }
        line.xs.copyWithin(fresh, 0, CAPACITY - fresh);
        line.ys.copyWithin(fresh, 0, CAPACITY - fresh);
        for (let i = 0; i < fresh; i++) { line.xs[i] = 1 + (i + this.owed) * EMIT_EVERY; line.ys[i] = line.y; }
        line.count = Math.min(line.count + fresh, CAPACITY);
      }
      for (const p of this.dust) {
        this.carry(field, p.x, p.y, steps);
        if (Number.isNaN(this.x)) { p.x = Math.random() * 8; p.y = Math.random() * this.height; } else { p.x = this.x; p.y = this.y; }
      }
    }

    drawSmoke(ctx, toX, toY, width) {
      ctx.lineJoin = "round";
      ctx.lineWidth = width;
      ctx.strokeStyle = "rgba(238,243,230,.72)";
      ctx.beginPath();
      for (const { xs, ys, count } of this.lines) {
        let open = false;
        for (let i = 0; i < count; i++) {
          if (Number.isNaN(xs[i])) { open = false; continue; }
          const joined = open && Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]) < MAX_LINK;
          if (joined) ctx.lineTo(toX(xs[i]), toY(ys[i])); else ctx.moveTo(toX(xs[i]), toY(ys[i]));
          open = true;
        }
      }
      ctx.stroke();
    }

    drawDust(ctx, field, toX, toY) {
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(238,243,230,.85)";
      ctx.beginPath();
      for (const p of this.dust) {
        const v = sample(field, p.x, p.y, this.a);
        if (v[3] < 0) continue;
        ctx.moveTo(toX(p.x), toY(p.y));
        ctx.lineTo(toX(p.x - (v[1] / this.speed) * 5), toY(p.y - (v[2] / this.speed) * 5));
      }
      ctx.stroke();
    }

    /** Yarn tufts on a regular grid: direction is the local flow, length is its speed. */
    drawTufts(ctx, field, toX, toY, spacing) {
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.strokeStyle = ctx.fillStyle = "#ffc35c";
      const dots = [];
      ctx.beginPath();
      for (let y = spacing / 2; y < this.height; y += spacing) {
        for (let x = spacing / 2; x < this.width; x += spacing) {
          const v = sample(field, x, y, this.a);
          if (v[3] < 1) continue;
          dots.push([toX(x), toY(y)]);
          ctx.moveTo(toX(x), toY(y));
          ctx.lineTo(toX(x + (v[1] / this.speed) * spacing * 0.55), toY(y + (v[2] / this.speed) * spacing * 0.55));
        }
      }
      ctx.stroke();
      for (const [x, y] of dots) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill(); }
    }
  }

  root.Tunnel.Tracers = Tracers;
  root.Tunnel.sampleField = sample;
})(typeof window === "undefined" ? globalThis : window);
