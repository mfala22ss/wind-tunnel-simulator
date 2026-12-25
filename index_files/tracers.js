/* Smoke, drifting arrows and tufts. Everything here is carried by the velocity field read back from the solver. */
(function (root) {
  const LINES = 30, CAPACITY = 900, ARROWS = 560, STRETCH = 3, BUNCH = 1.2, MAX_HOP = 1.5, MAX_LINK = 16;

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
      this.lines = Array.from({ length: LINES }, (_, i) => ({ y: ((i + 0.5) / LINES) * this.height, points: [] }));
      this.arrows = [];
      const gap = Math.sqrt((this.width * this.height) / ARROWS);
      for (let y = gap / 2; y < this.height; y += gap) {
        for (let x = gap / 2; x < this.width; x += gap) this.arrows.push({ x: x + (Math.random() - 0.5) * gap, y: y + (Math.random() - 0.5) * gap });
      }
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

    advance(field, steps, { smoke, arrows }) {
      if (smoke) for (const line of this.lines) this.advanceLine(field, line, steps);
      if (!arrows) return;
      for (const p of this.arrows) {
        this.carry(field, p.x, p.y, steps);
        if (Number.isNaN(this.x)) { p.x = Math.random() * 3; p.y = Math.random() * this.height; } else { p.x = this.x; p.y = this.y; }
      }
    }

    /** Carry a filament, adding points where the air stretches it and dropping them where it bunches.
        points is a flat x, y list from newest to oldest; NaN marks a break. */
    advanceLine(field, line, steps) {
      const old = line.points, next = [1, line.y];
      let px = 1, py = line.y;
      for (let i = 0; i < old.length && next.length < CAPACITY * 2; i += 2) {
        if (Number.isNaN(old[i])) { if (!Number.isNaN(px)) next.push(NaN, NaN); px = NaN; continue; }
        this.carry(field, old[i], old[i + 1], steps);
        const x = this.x, y = this.y;
        if (Number.isNaN(x)) { if (!Number.isNaN(px)) next.push(NaN, NaN); px = NaN; continue; }
        const gap = Number.isNaN(px) ? 0 : Math.hypot(x - px, y - py);
        if (gap > MAX_LINK) next.push(NaN, NaN);
        else if (gap > STRETCH) {
          const pieces = Math.ceil(gap / STRETCH);
          for (let n = 1; n < pieces; n++) next.push(px + ((x - px) * n) / pieces, py + ((y - py) * n) / pieces);
        } else if (gap > 0 && gap < BUNCH && i + 2 < old.length) continue;
        next.push(x, y);
        px = x;
        py = y;
      }
      line.points = next;
    }

    /** Smooth curves through the midpoints of each filament. */
    drawSmoke(ctx, toX, toY, width, alpha) {
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.lineWidth = width;
      ctx.strokeStyle = `rgba(238,243,230,${alpha})`;
      ctx.beginPath();
      for (const { points: p } of this.lines) {
        let open = false;
        for (let i = 0; i + 3 < p.length; i += 2) {
          if (Number.isNaN(p[i]) || Number.isNaN(p[i + 2])) { open = false; continue; }
          const mx = toX((p[i] + p[i + 2]) / 2), my = toY((p[i + 1] + p[i + 3]) / 2);
          if (open) ctx.quadraticCurveTo(toX(p[i]), toY(p[i + 1]), mx, my); else ctx.moveTo(mx, my);
          open = true;
        }
      }
      ctx.stroke();
    }

    /** Arrows that drift with the air: direction and length are the local velocity. */
    drawArrows(ctx, field, toX, toY, size) {
      ctx.lineWidth = 1.5;
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.strokeStyle = "#fbfdf4";
      ctx.beginPath();
      for (const p of this.arrows) {
        const v = sample(field, p.x, p.y, this.a), speed = Math.hypot(v[1], v[2]);
        if (v[3] < 0.5 || speed < 1e-6) continue;
        const length = size * Math.min(speed / this.speed, 2), dx = v[1] / speed, dy = -v[2] / speed;
        const x = toX(p.x), y = toY(p.y), tipX = x + (dx * length) / 2, tipY = y + (dy * length) / 2;
        const barb = Math.min(5, length * 0.42);
        ctx.moveTo(x - (dx * length) / 2, y - (dy * length) / 2);
        ctx.lineTo(tipX, tipY);
        ctx.moveTo(tipX - barb * (dx * 0.87 - dy * 0.5), tipY - barb * (dy * 0.87 + dx * 0.5));
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(tipX - barb * (dx * 0.87 + dy * 0.5), tipY - barb * (dy * 0.87 - dx * 0.5));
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
