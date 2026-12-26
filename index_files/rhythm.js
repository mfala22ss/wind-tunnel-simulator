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
