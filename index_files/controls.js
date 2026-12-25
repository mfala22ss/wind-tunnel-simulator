/* Sliders, layer buttons, colour bar and the lesson panel. */
(function () {
  const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)');
  const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3.2"/></svg>';
  const LAYERS = [
    ['mesh', 'Mesh', 'The triangles the equations are solved on.'],
    ['velocity', 'Velocity', 'Arrows at fixed points. Longer means faster.'],
    ['pressure', 'Pressure', 'Red air pushes, blue air pulls.'],
    ['vorticity', 'Vorticity', 'How fast the air spins, and which way.'],
    ['arrows', 'Particles', 'Small arrows carried along by the air.'],
    ['smoke', 'Streaklines', 'Smoke released in a row ahead of the wing.'],
  ];
  const RIVALS = { pressure: 'vorticity', vorticity: 'pressure', arrows: 'smoke', smoke: 'arrows' };
  const LESSONS = [
    [0, 0, 'Cruise', 'Level wing, flap in. Thin layers, a clean wake, very little drag.'],
    [12, 0, 'Climb', 'Tilt up to 12 degrees. Lift grows more than fourfold while the air still follows the wing.'],
    [0, 20, 'Landing flap', 'Level wing, flap down 20. Watch air squeeze through the slot and lift jump as much as tilting did.'],
    [25, 0, 'Stall', 'At 25 degrees the air lets go of the top. Vortices roll off and drag climbs steeply.'],
    [-12, 0, 'Upside down', 'Tilt the nose below the wind. This wing was shaped to work the other way up.'],
  ];
  Tunnel.signed = (v) => String(v).replace('-', '\u2212');

  Tunnel.Controls = class {
    /* tell(changes) hears about every change the person makes. */
    constructor(tell) {
      this.tell = tell; this.layers = { mesh: false, velocity: false, pressure: false, vorticity: true, arrows: true, smoke: false };
      for (const key of ['angle', 'flap']) { const input = $(key); input.addEventListener('input', () => { this.paint(key); tell({ [key]: +input.value }); }); this.paint(key); }
      $('fine').addEventListener('change', (e) => tell({ fine: e.target.checked }));
      $('layers').innerHTML = LAYERS.map(([key, name, tip]) => `<button type="button" data-layer="${key}" aria-pressed="${this.layers[key]}" title="${tip}">${EYE}<span>${name}</span></button>`).join('');
      $('layers').addEventListener('click', (e) => { const button = e.target.closest('button'); if (button) this.toggle(button.dataset.layer); });
      $('lessons').innerHTML = LESSONS.map(([, , name, text], i) => `<button type="button" data-lesson="${i}"><strong>${name}</strong>${text}</button>`).join('');
      $('lessons').addEventListener('click', (e) => { const button = e.target.closest('button'); if (!button) return; const [angle, flap] = LESSONS[button.dataset.lesson]; this.set(angle, flap); if (innerWidth < 760) this.lesson(false); });
      $('learn').addEventListener('click', () => this.lesson($('lesson').hidden)); $('lesson-close').addEventListener('click', () => this.lesson(false));
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('lesson').hidden) this.lesson(false); });
      this.scale();
    }
    set(angle, flap) { $('angle').value = angle; $('flap').value = flap; this.paint('angle'); this.paint('flap'); this.tell({ angle, flap }); }
    paint(key, now) {
      const input = $(key), want = +input.value; input.parentElement.style.setProperty('--fill', `${(100 * (want - input.min)) / (input.max - input.min)}%`);
      if (now !== undefined) this[key + 'Now'] = now;
      const moving = this[key + 'Now'] !== undefined && Math.abs(this[key + 'Now'] - want) > 0.05, text = Tunnel.signed(want) + (moving ? ` (${Tunnel.signed(+this[key + 'Now'].toPrecision(3))})` : '');
      if ($(key + '-now').textContent !== text) $(key + '-now').textContent = text;
    }
    toggle(key) {
      this.layers[key] = !this.layers[key]; if (this.layers[key] && RIVALS[key]) this.layers[RIVALS[key]] = false;
      for (const button of $('layers').children) button.setAttribute('aria-pressed', this.layers[button.dataset.layer]);
      const icon = $('layers').querySelector(`[data-layer=${key}] svg`); if (!still.matches && window.Motion) Motion.animate(icon, { scale: [0.7, 1] }, { type: 'spring', stiffness: 520, damping: 14 });
      this.scale(); this.tell({ layers: this.layers });
    }
    get colour() { return this.layers.pressure ? 'pressure' : this.layers.vorticity ? 'vorticity' : null; }
    scale() {
      const scale = Tunnel.SCALES[this.colour]; document.querySelector('main').classList.toggle('busy', this.layers.pressure); $('scale').hidden = !scale; if (!scale) return;
      $('scale-name').textContent = scale.name; $('scale-bar').style.background = Tunnel.scaleGradient(scale);
      $('scale-ticks').innerHTML = scale.ticks.map((v) => `<li style="bottom:${(100 * (v - scale.low)) / (scale.high - scale.low)}%">${Tunnel.signed(v)}</li>`).join('');
    }
    async lesson(open) {
      const panel = $('lesson'), slide = !still.matches && window.Motion; $('learn').setAttribute('aria-expanded', open);
      if (open) { panel.hidden = false; $('lesson-close').focus(); if (slide) Motion.animate(panel, { x: ['100%', '0%'] }, { type: 'spring', stiffness: 260, damping: 32 }); return; }
      $('learn').focus(); if (slide) await Motion.animate(panel, { x: '100%' }, { duration: 0.22, ease: [0.4, 0, 1, 1] }); panel.hidden = true;
    }
    running(on) { const b = $('run'); b.classList.toggle('paused', !on); b.title = on ? 'Pause' : 'Start'; b.setAttribute('aria-label', b.title); }
    notice(text) { $('notice').textContent = text || ''; $('notice').hidden = !text; }
  };
})();
