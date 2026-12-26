/* Lift and drag against step number, drawn like a strip chart. */
(function () {
  const RED = '#e00000', BLUE = '#0050e0', SHOWN = 800, START_UP = 90; /* the jolt while the wind builds up may run off the top once there is more to show */
  const nice = (span) => { const base = 10 ** Math.floor(Math.log10(span)); return [1, 2, 2.5, 5, 10].find((k) => k * base >= span) * base; };
  Tunnel.format = (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-AU') : Math.abs(v) >= 10 ? v.toFixed(1) : Math.abs(v) >= 0.0995 ? v.toPrecision(3) : v.toFixed(4)).replace('-', '\u2212');
  Tunnel.Chart = class {
    constructor(canvas) { this.canvas = canvas; this.pen = canvas.getContext('2d'); this.clear(); }
    clear() { this.lift = []; this.drag = []; this.top = 1; }
    add(lift, drag) { this.lift.push(lift); this.drag.push(drag); }
    draw() {
      const { canvas, pen } = this, ratio = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight, total = this.lift.length;
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
      pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, w, h);
      const from = Math.max(0, total - SHOWN), span = SHOWN, plot = w - 22, X = (i) => ((i - from) / (span * 1.02)) * plot;
      let peak = 0.05; for (let i = total > 2 * START_UP ? Math.max(from, START_UP) : from; i < total; i++) peak = Math.max(peak, Math.abs(this.lift[i]), Math.abs(this.drag[i]));
      const words = document.getElementById('rhythm'), roof = words && !words.hidden ? words.offsetHeight : 0, over = roof ? Math.min(0.6, (roof + 30) / (h / 2)) : 0; /* the line of words covers the top: keep the peak below it */
      this.top += (peak * Math.max(1.18, 1 / (1 - over)) - this.top) * 0.12; const Y = (v) => h / 2 - (v / this.top) * (h / 2);
      /* The two live values, kept clear of each other and of the axis numbers. */
      const now = (total ? [[this.lift[total - 1], RED], [this.drag[total - 1], BLUE]] : []).map(([v, colour]) => ({ v, colour, y: Math.max(9, Math.min(h - 9, Y(v))) }));
      const gap = 18, [a, b] = now; if (total) { a.text = a.y - 6; b.text = b.y - 6; if (Math.abs(a.text - b.text) < gap) { const upper = a.y <= b.y ? a : b; (upper === a ? b : a).text = Math.max(upper.text + gap, 34); } }
      pen.font = '11px Roboto, "Helvetica Neue", Arial, sans-serif'; pen.lineWidth = 1; pen.strokeStyle = 'rgb(16 24 27 / .5)'; pen.fillStyle = '#3d484c'; pen.beginPath();
      const every = nice(this.top / 2.6), steps = 100, line = (a, b, c, d) => { pen.moveTo(a, b); pen.lineTo(c, d); };
      for (let v = -Math.floor(this.top / every) * every; v <= this.top; v += every) { line(0, Math.round(Y(v)) + 0.5, w, Math.round(Y(v)) + 0.5); }
      for (let i = Math.ceil(from / steps) * steps; i < from + span * 1.02; i += steps) line(Math.round(X(i)) + 0.5, 0, Math.round(X(i)) + 0.5, h);
      pen.stroke(); pen.textAlign = 'right';
      for (let v = -Math.floor(this.top / every) * every; v <= this.top; v += every) if (Math.abs(v) > every / 2 && h > 150 && now.every((q) => Math.abs(Y(v) + 9 - Math.max(roof + 16, Math.min(h - 6, q.text)) + 5) > 13)) pen.fillText((+v.toFixed(3)).toLocaleString('en-AU').replace('-', '\u2212'), w - 6, Y(v) + 13);
      for (let i = Math.ceil(from / steps) * steps; i < from + span * 1.02; i += steps) if (i > from && X(i) < plot - 4) pen.fillText(String(i), X(i) - 4, h - 7);
      pen.lineWidth = 2; pen.strokeStyle = '#10181b'; pen.beginPath(); line(0, h / 2, w, h / 2); pen.stroke(); if (!total) return;
      pen.save(); pen.beginPath(); pen.rect(0, 0, plot, h); pen.clip();
      for (const [list, colour, fill] of [[this.lift, RED, 'rgb(224 0 0 / .3)'], [this.drag, BLUE, 'rgb(0 80 224 / .3)']]) {
        pen.beginPath(); for (let i = from; i < total; i++) pen.lineTo(X(i), Y(list[i])); pen.strokeStyle = colour; pen.lineWidth = 2; pen.stroke();
        pen.lineTo(X(total - 1), h / 2); pen.lineTo(X(from), h / 2); pen.fillStyle = fill; pen.fill();
      }
      pen.restore();
      for (const { v, colour, y, text } of now) {
        pen.fillStyle = colour; pen.beginPath(); pen.moveTo(w - 10, y); pen.lineTo(w, y - 8); pen.lineTo(w, y + 8); pen.fill(); pen.beginPath(); pen.arc(X(total - 1), y, 3, 0, 7); pen.fill();
        pen.font = '500 16px Roboto, "Helvetica Neue", Arial, sans-serif'; const at = Math.max(roof + 16, Math.min(h - 6, text)); pen.lineWidth = 4; pen.strokeStyle = 'rgb(228 228 228 / .85)'; pen.strokeText(Tunnel.format(v), w - 14, at); pen.fillText(Tunnel.format(v), w - 14, at);
      }
    }
  };
})();
/* How often the vortices peel off, measured from the lift while it plays, against Williamson's published formula. */
(function () {
  const NEED = 4, KEEP = 6, LEAST = 0.01; /* swings needed, swings averaged, smallest swing counted */
  Tunnel.published = (re) => 0.1816 - 3.3265 / re + 1.6e-4 * re; /* Williamson: vortex street behind a cylinder, Reynolds number about 49 to 178 */
  Tunnel.Rhythm = class {
    constructor(place) { this.place = place; this.clear(); }
    clear() { this.ups = []; this.last = null; this.low = this.high = 0; this.value = null; this.place.hidden = true; }
    add(step, lift, { reynolds, spin }) {
      this.middle = this.last === null ? lift : this.middle; this.low = Math.min(this.low, lift); this.high = Math.max(this.high, lift);
      if (this.last !== null && this.last < this.middle && lift >= this.middle) {
        this.ups.push(step - 1 + (this.middle - this.last) / (lift - this.last)); if (this.ups.length > KEEP) this.ups.shift();
        const swing = this.high - this.low; this.middle = (this.high + this.low) / 2; this.low = this.high = lift; const n = this.ups.length, gaps = this.ups.slice(1).map((t, i) => t - this.ups[i]), even = Math.max(...gaps) < 1.05 * Math.min(...gaps);
        this.value = n >= NEED && even && swing > LEAST ? (n - 1) / ((this.ups[n - 1] - this.ups[0]) * Tunnel.STEP) : null;
        this.place.hidden = !this.value; if (this.value) this.place.textContent = `Vortex rhythm ${this.value.toFixed(3)}` + (Math.abs(spin) < 1e-6 && reynolds >= 50 && reynolds <= 180 ? `, published ${Tunnel.published(reynolds).toFixed(3)}` : '');
      }
      this.last = lift;
    }
  };
})();
