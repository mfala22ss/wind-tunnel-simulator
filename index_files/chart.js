/* Lift and drag over the last steps, shown as two banks of liquid tubes like a manometer board.
   Each tube is the average of the steps it covers, and each bank has its own scale, printed beside it. */
(function () {
  const COLOURS = ['#ffc04d', '#8fd3f4'], SHOWN = 800, TUBE = 16, START_UP = 90; /* steps shown, steps in one tube; the jolt while the wind builds up may run off the top once there is more to show */
  const GUTTER = 42, PAD = 9, EASE = 0.12, SMALL = 0.02;
  const $ = (id) => document.getElementById(id);
  const write = (id, text) => { if ($(id).textContent !== text) $(id).textContent = text; };
  Tunnel.format = (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-AU') : Math.abs(v) >= 10 ? v.toFixed(1) : Math.abs(v) >= 0.0995 ? v.toPrecision(3) : v.toFixed(4)).replace('-', '\u2212');
  /* A round number no larger than v, for the scale. */
  const round = (v) => { const base = 10 ** Math.floor(Math.log10(v)); return [5, 2.5, 2, 1].find((k) => k * base <= v) * base; };
  Tunnel.Chart = class {
    constructor(canvas) { this.canvas = canvas; this.pen = canvas.getContext('2d'); this.clear(); }
    clear() { this.lift = []; this.drag = []; this.ends = [null, null]; }
    add(lift, drag) { this.lift.push(lift); this.drag.push(drag); }
    draw() {
      const { canvas, pen } = this, ratio = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight, total = this.lift.length;
      write('now-a', total ? Tunnel.format(this.lift[total - 1]) : ''); write('now-b', total ? Tunnel.format(this.drag[total - 1]) : ''); if (!w || !h) return;
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
      pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, w, h);
      this.bank(this.lift, 0, { x: 0, y: 0, w, h: h / 2 }); this.bank(this.drag, 1, { x: 0, y: h / 2, w, h: h / 2 });
    }
    /* The averages of whole tubes, from the oldest shown to the one filling now. */
    tubes(list) {
      const from = Math.max(0, list.length - SHOWN), out = [];
      for (let first = Math.floor(from / TUBE) * TUBE; first < list.length; first += TUBE) { const end = Math.min(list.length, first + TUBE); let sum = 0; for (let i = first; i < end; i++) sum += list[i]; out.push([first - from, sum / (end - first), first]); }
      return out;
    }
    bank(list, which, { y, w, h }) {
      const { pen } = this, tubes = this.tubes(list), settled = list.length > 2 * START_UP ? tubes.filter(([, , first]) => first >= START_UP) : tubes;
      const high = Math.max(SMALL, ...settled.map((t) => t[1])), low = Math.min(0, ...settled.map((t) => t[1])), was = this.ends[which] || [low, high], ends = (this.ends[which] = [was[0] + EASE * (low - was[0]), was[1] + EASE * (high - was[1])]);
      const span = ends[1] - ends[0], plot = w - GUTTER, pitch = (plot * TUBE) / SHOWN, wide = pitch * 0.66, top = y + PAD, tall = h - 2 * PAD, Y = (v) => top + ((ends[1] - v) / span) * tall, zero = Y(0);
      pen.fillStyle = 'rgb(21 48 42 / .75)'; for (let i = 0; i * pitch < plot - 1; i++) { pen.beginPath(); pen.roundRect(i * pitch, top - 4, wide, tall + 8, wide / 2); pen.fill(); }
      pen.save(); pen.beginPath(); pen.rect(0, y + PAD - 4, plot, h - 2 * PAD + 8); pen.clip(); pen.fillStyle = COLOURS[which];
      for (const [at, v] of tubes) { const a = Y(v), x = (at / SHOWN) * plot; pen.beginPath(); pen.roundRect(x, Math.min(a, zero), wide, Math.max(1, Math.abs(a - zero)), v >= 0 ? [wide / 2, wide / 2, 0, 0] : [0, 0, wide / 2, wide / 2]); pen.fill(); }
      pen.restore(); pen.fillStyle = '#f0f5f1'; pen.fillRect(0, Math.round(zero) - 0.5, plot + 4, 1);
      pen.font = "500 12px 'Barlow Desk', 'DIN Alternate', Bahnschrift, sans-serif"; pen.textBaseline = 'middle'; const marks = [0]; if (ends[1] > SMALL / 2) marks.push(round(ends[1])); if (-ends[0] > SMALL / 2) marks.push(-round(-ends[0]));
      const taken = []; for (const v of marks) { const at = Y(v); if (taken.some((t) => Math.abs(t - at) < 12)) continue; taken.push(at); pen.fillRect(plot, Math.round(at) - 0.5, 4, 1); pen.fillText((+v.toPrecision(2)).toLocaleString('en-AU', { maximumFractionDigits: 3 }).replace('-', '\u2212'), plot + 8, at + 1); }
    }
  };
})();
