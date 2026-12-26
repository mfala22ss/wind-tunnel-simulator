/* The Navier-Stokes equation on screen: what each term is worth, right now, at the place marked by the ring.
   Every term is measured along the way the air is moving there. Right speeds the air up, left slows it down. */
(function () {
  const $ = (id) => document.getElementById(id), SETTLE = 5, NUDGE = 14, TERMS = ['change', 'carried', 'pressure', 'friction']; /* how quickly the numbers follow, per second; pixels for one arrow key */
  const number = (v, unit) => { const digits = unit ? (Math.abs(v) >= 100 ? 0 : 1) : 3, text = v.toFixed(digits); return (+text === 0 ? (0).toFixed(digits) : text).replace('-', '\u2212'); };
  Tunnel.Equation = class {
    /* moved(x, y) hears where on the screen the person wants the ring. */
    constructor(moved) {
      this.at = null; this.rows = TERMS.map((name) => { const row = $('equation').querySelector(`[data-term=${name}]`); return { value: row.querySelector('output'), bar: row.querySelector('i') }; });
      $('ring').addEventListener('keydown', (e) => { const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!step || !this.at) return; e.preventDefault(); moved(this.at[0] + NUDGE * step[0], this.at[1] + NUDGE * step[1]); });
    }
    /* unit: what one unit is worth in metres per second squared, or 0 to show plain numbers. */
    begin(scene) { this.scene = scene; this.clear(); $('equation-unit').textContent = scene.newtons ? ' Metres per second, each second.' : ''; }
    clear() { this.now = this.want = null; this.top = 0; this.writeAt = 0; }
    /* terms: change, carried, pressure, friction, left over. Null when the ring is not in moving air. */
    take(terms, thicker = 1, unit = 1) { if (!terms || terms.some((v) => !Number.isFinite(v))) { this.lost = !!this.want || this.lost; this.want = null; return; } this.lost = false; this.want = [...terms.map((v) => v * unit), thicker]; }
    frame(seconds, on, place, time) {
      this.at = place; $('equation').hidden = !on; $('ring').hidden = !on || !place; if (!on) return; if (place) $('ring').style.translate = `${place[0].toFixed(1)}px ${place[1].toFixed(1)}px`;
      $('equation').classList.toggle('lost', !this.want); if (!this.want) { this.now = null; if (time > this.writeAt) { this.writeAt = time + 160; this.say('The ring is not in moving air. Click the air to move it.'); } return; }
      const k = this.now ? 1 - Math.exp(-SETTLE * seconds) : 1; this.now = this.want.map((v, i) => (this.now ? this.now[i] + k * (v - this.now[i]) : v)); const biggest = Math.max(1e-9, ...this.now.slice(0, 4).map(Math.abs)); this.top = Math.max(biggest * 1.05, this.top + (biggest * 1.25 - this.top) * k * 0.3 || biggest * 1.25);
      this.rows.forEach(({ bar }, i) => { const share = this.now[i] / this.top; bar.style.transform = `scaleX(${share.toFixed(4)})`; });
      if (time < this.writeAt) return; this.writeAt = time + 160; this.rows.forEach(({ value }, i) => { const text = number(this.now[i], this.scene.newtons); if (value.textContent !== text) value.textContent = text; });
      const sizes = this.now.slice(0, 4).reduce((s, v) => s + Math.abs(v), 0), off = (100 * Math.abs(this.now[4])) / Math.max(sizes, 1e-12), eddies = this.now[5] > 1.5 ? ` Eddies too small to see make the air act ${this.now[5] >= 10 ? Math.round(this.now[5]).toLocaleString('en-AU') : this.now[5].toFixed(1)} times thicker here.` : '';
      this.say(sizes < 1e-6 ? 'Every push here is zero, or cancels out.' : `The two sides differ by ${off < 0.1 ? 'less than 0.1' : off.toFixed(1)}%${off > 8 ? ': the error of this method here' : ''}.${eddies}`);
    }
    say(text) { if ($('equation-note').textContent !== text) $('equation-note').textContent = text; }
    peek() { return { now: this.now, want: this.want, at: this.at, note: $('equation-note').textContent }; }
  };
  Tunnel.MATHS = `<h3>The equation at the bottom</h3><div class="maths"><math display="block"><mfrac><mrow><mo>∂</mo><mi>𝐮</mi></mrow><mrow><mo>∂</mo><mi>t</mi></mrow></mfrac><mo>+</mo><mo>(</mo><mi>𝐮</mi><mo>·</mo><mo>∇</mo><mo>)</mo><mi>𝐮</mi><mo>=</mo><mo>−</mo><mfrac><mn>1</mn><mi>ρ</mi></mfrac><mo>∇</mo><mi>p</mi><mo>+</mo><mi>ν</mi><msup><mo>∇</mo><mn>2</mn></msup><mi>𝐮</mi></math><math display="block"><mo>∇</mo><mo>·</mo><mi>𝐮</mi><mo>=</mo><mn>0</mn></math></div>
    <p>This is the Navier-Stokes equation: Newton's second law for air. The left side is how the air's speed changes, at a fixed spot and as it is carried along. The right side is what pushes it: a difference in pressure, and friction with the air next to it. <b>u</b> is the speed of the air, <i>p</i> its pressure, ρ its density and ν its viscosity. The second line says air is neither made nor lost.</p>
    <p>The ring marks the spot being measured. Click anywhere in the air to move it. Bars to the right speed the air up, bars to the left slow it down. The two sides should agree; the line underneath says how closely they do. In the solved flows they usually agree within 1%. Where every term is tiny or a layer is very thin, the method's own smoothing shows and the gap can pass 20%.</p>
    <h3>The viscosity layer</h3><p>Viscosity is how thick a fluid is, which decides how strongly it rubs. Green air is being dragged along by faster air beside it. Purple air is being held back by slower air or a wall.</p>`;
})();
