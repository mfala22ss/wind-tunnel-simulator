/* Things carried by the air: drifting arrows, streaklines, and fixed velocity arrows. */
(function () {
  const MOST = 9000, LINES = 41, LINE_GAP = 0.085, LINE_SPREAD = 1, LONG = 21, SHORT = 11, HEAD = 7; /* pixels: an arrow in air at wind speed; about the least for slow air, unless it is almost still; the arrowhead */
  const PIXELS_EACH = 1000, MARGIN = 0.7, FULL = 1.25; /* screen area per arrow; how far off screen they enter and leave; usual number against an even spread */
  const EXTRA = 3, BAND = 0.22; /* the stream that meets the body carries this many times more arrows, over this half-width */
  const EDGE = (Tunnel.EDGE = { left: -9.9, right: 29.9, bottom: -9.9, top: 9.9 });
  const bell = () => Math.sqrt(-Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()); /* spread as exp(-t^2) */
  const chance = (rate) => Math.floor(rate + Math.random());
  Tunnel.Tracers = class {
    constructor(view) {
      this.view = view; this.list = new Float32Array(5 * MOST);
      this.arrows = []; this.made = 0; this.field = null; this.clear(); this.limits = null; this.plenty = 1; /* times the usual number of arrows */
    }
    clear() { this.arrows = []; this.smoke = []; this.due = 0; this.field = null; }
    /* X, Y, U, V: node values at this moment, already blended between two solver steps. */
    use(locator, U, V) {
      this.U = U; this.V = V; if (this.locator === locator) return;
      this.locator = locator; for (const p of [...this.arrows, ...this.smoke]) p.e = locator.near(p.x, p.y);
    }
    speed(p) {
      const e = this.locator.find(p.x, p.y, p.e || 0); if (e < 0) return false;
      const [a, b, c, q, r, s] = this.locator.weights(e, p.x, p.y); p.e = e; p.u = q * this.U[a] + r * this.U[b] + s * this.U[c]; p.v = q * this.V[a] + r * this.V[b] + s * this.V[c]; return true;
    }
    /* Moves p with the air. A step that would enter the wing is not taken; if the wing itself moved over p, p goes to its surface. */
    drift(p, dt) {
      if (!this.speed(p) && !(this.locator.surface(p) && this.speed(p))) return false;
      const { x, y, u, v } = p; p.x += u * dt * 0.5; p.y += v * dt * 0.5; if (this.speed(p)) { p.x = x + p.u * dt; p.y = y + p.v * dt; const floor = this.limits?.floor; if (floor && p.y < floor) p.y = floor; if (this.speed(p)) return true; }
      p.x = x; p.y = y; p.u = u; p.v = v; const edge = this.limits || EDGE; return p.x > edge.left && p.x < edge.right && p.y > edge.bottom && p.y < edge.top;
    }
    bounds() { const { view } = this, [left, top] = view.toAir(0, 0), [right, bottom] = view.toAir(view.width, view.height); return this.clip({ left, right, top, bottom }); }
    clip(box) { const edge = this.limits || EDGE; return { left: Math.max(edge.left, box.left), right: Math.min(edge.right, box.right), top: Math.min(edge.top, box.top), bottom: Math.max(edge.bottom, box.bottom) }; }

    /* Arrows fill the view and a margin around it. After that they only come in where air flows in at the edge of the margin, and only end off screen. */
    add(x, y) { const p = { x, y, e: this.locator.near(x, y) }; if (this.arrows.length < MOST && this.speed(p)) { p.id = ++this.made; this.arrows.push(p); } }
    fill(field, old, each) {
      const step = Math.sqrt(each), { left, right, bottom, top } = field;
      for (let x = left; x < right; x += step) for (let y = bottom; y < top; y += step) {
        const px = x + Math.random() * step, py = y + Math.random() * step;
        if (px < right && py < top && !(old && px > old.left && px < old.right && py > old.bottom && py < old.top)) this.add(px, py);
      }
    }
    /* Height at which the stream that meets the wing comes in: follows the air backwards from the nose. */
    aim(left) {
      if (!this.nose) return null;
      const p = { x: this.nose[0], y: this.nose[1], e: this.locator.near(...this.nose) };
      for (let i = 0; i < 300; i++) { if (!this.speed(p)) return null; const fast = Math.hypot(p.u, p.v); if (fast < 1e-3) return null; p.x -= (0.05 * p.u) / fast; p.y -= (0.05 * p.v) / fast; if (p.x <= left) return p.y; }
      return null;
    }
    /* Each edge lets in as many as the air crossing it carries, at random, so the crowding stays the same everywhere. */
    enter({ left, right, bottom, top }, each, dt) {
      const PARTS = 24, spot = { e: 0 }, sides = [[left, bottom, 0, top - bottom, 1, 0], [right, bottom, 0, top - bottom, -1, 0], [left, bottom, right - left, 0, 0, 1], [left, top, right - left, 0, 0, -1]];
      if (this.limits?.floor) sides.splice(2, 1); /* nothing comes up through a road */
      sides.forEach(([x, y, w, h, inX, inY]) => {
        for (let k = 0; k < PARTS; k++) {
          spot.x = x + (w * (k + 0.5)) / PARTS; spot.y = y + (h * (k + 0.5)) / PARTS; spot.e = this.locator.near(spot.x, spot.y); if (!this.speed(spot)) continue;
          const speed = spot.u * inX + spot.v * inY; if (speed <= 0) continue;
          for (let due = chance((speed * dt * (w + h)) / PARTS / each); due > 0; due--) { const f = (k + Math.random()) / PARTS, back = Math.random() * speed * dt + 1e-6; this.add(x + w * f + inX * back, y + h * f + inY * back); }
        }
      });
      const y = this.aim(left); if (y === null) return;
      spot.x = left; spot.y = y; spot.e = this.locator.near(left, y); if (!this.speed(spot) || spot.u <= 0) return;
      for (let due = chance((EXTRA * BAND * Math.sqrt(Math.PI) * spot.u * dt) / each); due > 0; due--) this.add(left + Math.random() * spot.u * dt + 1e-6, y + BAND * bell());
    }
    /* Length of an arrow over the speed of its air: steady for fast air, stretched for slow air so it can still be read. */
    reach({ u, v }) { const fast = u * u + v * v, { zoom, scale } = this.view, long = (LONG * Math.sqrt(Math.max(1, zoom))) / Math.sqrt(1 + 0.12 * fast); return Math.sqrt(long * long + (SHORT * SHORT) / (fast + 0.004) / (1 + 8 * fast)) / scale; }
    lengths() { return this.arrows.map((p) => { const speed = Math.hypot(p.u, p.v); return { speed, pixels: speed * this.reach(p) * this.view.scale }; }); }
    driftArrows(dt) {
      const { list, view } = this, box = this.bounds(), each = PIXELS_EACH / this.plenty / view.scale ** 2, inside = (f, p) => p.x >= f.left && p.x <= f.right && p.y >= f.bottom && p.y <= f.top;
      const field = this.clip({ left: box.left - MARGIN, right: box.right + MARGIN, bottom: box.bottom - MARGIN, top: box.top + MARGIN }), old = this.field;
      this.arrows = this.arrows.filter((p) => inside(field, p) && this.drift(p, dt)); this.field = field;
      /* Zooming out squeezes the arrows together: thin them to the usual crowding, so there is room for the newly shown air. */
      if (old && each > this.each) { const area = (Math.min(old.right, field.right) - Math.max(old.left, field.left)) * (Math.min(old.top, field.top) - Math.max(old.bottom, field.bottom)), keep = (FULL * area) / each / this.arrows.length; if (keep < 1) this.arrows = this.arrows.filter(() => Math.random() < keep); }
      this.each = each;
      if (!old || ['left', 'right', 'bottom', 'top'].some((side) => old[side] !== field[side])) this.fill(field, old, each);
      if (!old && this.nose) for (let due = chance((EXTRA * BAND * Math.sqrt(Math.PI) * (field.right - field.left)) / each); due > 0; due--) this.add(field.left + Math.random() * (field.right - field.left), this.nose[1] + 1.6 * BAND * bell());
      if (dt) this.enter(field, each, dt);
      let n = 0; for (const p of this.arrows) { const long = this.reach(p); list.set([p.x - p.u * long, p.y - p.v * long, p.u * long, p.v * long, 0.92], 5 * n++); }
      view.drawArrows(list, n, { wide: 2.9, head: HEAD, tint: [0.07, 0.3, 0.22] });
    }
    driftSmoke(dt) {
      const box = this.bounds(), from = this.smokeFrom ?? Math.max((this.limits || EDGE).left + 0.05, box.left - 0.3); this.due -= dt;
      /* Each line has its own rhythm, so the dashes read as lines and not as rows. */
      const step = LINE_GAP / LINES;
      while (this.due <= 0) { this.due += step; this.turn = ((this.turn || 0) + 16) % LINES; const across = 0.62 * LINE_SPREAD * ((2 * this.turn) / (LINES - 1) - 1), x = this.smokeDown ? from + across : from, y = this.smokeDown ? box.top - 0.02 : (this.smokeAt || 0) + across; this.smoke.push({ x, y, e: this.locator.near(x, y) }); }
      let n = 0; const { list } = this;
      this.smoke = this.smoke.filter((p) => p.x < box.right + 0.3 && this.drift(p, dt)); if (this.smoke.length > MOST) this.smoke.splice(0, this.smoke.length - MOST);
      for (const p of this.smoke) list.set([p.x, p.y, p.u * LINE_GAP * 0.72, p.v * LINE_GAP * 0.72, 0.95], 5 * n++);
      this.view.drawArrows(list, n, { wide: 1.25, head: 0, tint: [0.12, 0.38, 0.3] });
    }
    /* Still arrows at evenly thinned mesh points, longer where the air is faster. */
    showVelocity(X, Y) {
      const { list, U, V } = this, box = this.bounds(), step = Math.max(0.12, 15 / this.view.scale), taken = new Set(); let n = 0;
      for (let i = 0; i < X.length && n < 8900; i++) {
        if (X[i] < box.left || X[i] > box.right || Y[i] < box.bottom || Y[i] > box.top) continue;
        const cell = Math.floor((X[i] + 10) / step) * 4096 + Math.floor((Y[i] + 10) / step); if (taken.has(cell)) continue; taken.add(cell);
        list.set([X[i], Y[i], U[i] * 0.3, V[i] * 0.3, 0.9], 5 * n++);
      }
      this.view.drawArrows(list, n, { wide: 2.8, head: 7, tint: [0.08, 0.15, 0.13] });
    }
  };
})();
