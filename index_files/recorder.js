/* Force history, averages, shedding rhythm and the two-pen strip chart. Time is in body lengths of travel. */
(function (root) {
  const SPAN = 40, AVERAGE = 10, SKIP_START = 3, MIN_CROSSINGS = 4, MIN_SWING = 0.05, MAX_JITTER = 0.15;

  /** Strouhal number (cycles per body length of travel) from upward crossings of the mean, or null if not periodic. */
  function rhythm(times, values) {
    if (values.length < 8) return null;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const swing = Math.max(...values) - Math.min(...values);
    if (swing < MIN_SWING) return null;
    const ups = [];
    for (let i = 1; i < values.length; i++) {
      if (values[i - 1] < mean && values[i] >= mean) ups.push(times[i - 1] + ((mean - values[i - 1]) / (values[i] - values[i - 1])) * (times[i] - times[i - 1]));
    }
    if (ups.length < MIN_CROSSINGS) return null;
    const period = (ups.at(-1) - ups[0]) / (ups.length - 1);
    const regular = ups.slice(1).every((t, i) => Math.abs(t - ups[i] - period) < MAX_JITTER * period);
    return regular ? 1 / period : null;
  }

  function niceStep(range) {
    const raw = range / 4, power = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 5, 10].find((m) => m * power >= raw) * power;
  }

  class Recorder {
    constructor(canvas) { this.canvas = canvas; this.clear(); }

    clear() { this.t = []; this.v = [[], []]; this.low = -0.5; this.high = 1; this.changedAt = 0; }

    /** Note that a control moved, so averages wait for fresh data. */
    changed() { this.changedAt = this.t.at(-1) || 0; }

    push(time, pair) {
      this.t.push(time);
      this.v[0].push(pair[0]);
      this.v[1].push(pair[1]);
      while (this.t[0] < time - SPAN) { this.t.shift(); this.v[0].shift(); this.v[1].shift(); }
    }

    /** Averages over the last AVERAGE lengths, or null until that much has passed since the last change. */
    summary(rhythmPen) {
      const now = this.t.at(-1) || 0;
      const settled = now - Math.max(this.changedAt, SKIP_START) >= AVERAGE;
      const from = this.t.findIndex((t) => t >= now - AVERAGE);
      const mean = this.v.map((list) => settled ? list.slice(from).reduce((a, b) => a + b, 0) / (list.length - from) : null);
      const start = this.t.findIndex((t) => t >= Math.max(now - 30, this.changedAt + 5, SKIP_START));
      const beat = settled && rhythmPen !== undefined && start >= 0 ? rhythm(this.t.slice(start), this.v[rhythmPen].slice(start)) : null;
      return { now: this.v.map((list) => list.at(-1)), mean, beat, wait: Math.max(0, AVERAGE - (now - Math.max(this.changedAt, SKIP_START))) };
    }

    draw(palette, lengthName) {
      const canvas = this.canvas, ratio = Math.min(devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const now = Math.max(this.t.at(-1) || 0, SPAN), left = 44, right = w - 14, foot = h - 20;
      let low = 0, high = 0.2;
      this.t.forEach((t, i) => { if (t > SKIP_START) for (const list of this.v) { low = Math.min(low, list[i]); high = Math.max(high, list[i]); } });
      const step = niceStep(high - low);
      low = Math.floor(low / step - 0.1) * step;
      high = Math.ceil(high / step + 0.1) * step;
      this.low += (low - this.low) * 0.12;
      this.high += (high - this.high) * 0.12;
      const X = (t) => left + ((t - now + SPAN) / SPAN) * (right - left), Y = (v) => 6 + ((this.high - v) / (this.high - this.low)) * (foot - 6);
      ctx.font = "11px B612, Verdana, sans-serif";
      ctx.fillStyle = palette.soft;
      ctx.textBaseline = "middle";
      ctx.textAlign = "right";
      for (let v = low; v <= high + step / 2; v += step) {
        const y = Y(v), zero = Math.abs(v) < step / 2;
        if (y < 4 || y > foot + 1) continue;
        ctx.strokeStyle = zero ? palette.heavy : palette.line;
        ctx.lineWidth = zero ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
        ctx.fillText((zero ? 0 : v).toFixed(step < 0.1 ? 2 : 1).replace("-", "\u2212"), left - 6, y);
      }
      ctx.textAlign = "center";
      ctx.lineWidth = 1;
      ctx.strokeStyle = palette.line;
      for (let t = Math.ceil((now - SPAN) / 5) * 5; t <= now; t += 5) {
        ctx.beginPath(); ctx.moveTo(X(t), 0); ctx.lineTo(X(t), foot); ctx.stroke();
        if (t % 10 === 0 && X(t) < right - 170) ctx.fillText(String(t), X(t), h - 9);
      }
      ctx.textAlign = "right";
      ctx.fillText(`${lengthName} of air gone by`, right, h - 9);
      ctx.save();
      ctx.beginPath(); ctx.rect(left, 0, w - left, foot); ctx.clip();
      this.v.forEach((list, k) => {
        ctx.strokeStyle = ctx.fillStyle = palette.pens[k];
        ctx.lineWidth = 2;
        ctx.beginPath();
        list.forEach((v, i) => (i ? ctx.lineTo(X(this.t[i]), Y(v)) : ctx.moveTo(X(this.t[i]), Y(v))));
        ctx.stroke();
        if (list.length) { ctx.beginPath(); ctx.arc(X(this.t.at(-1)), Y(list.at(-1)), 4, 0, 7); ctx.fill(); }
      });
      ctx.restore();
    }
  }

  root.Tunnel.Recorder = Recorder;
  root.Tunnel.rhythm = rhythm;
  root.Tunnel.AVERAGE = AVERAGE;
})(typeof window === "undefined" ? globalThis : window);
