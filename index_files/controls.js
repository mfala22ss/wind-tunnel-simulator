/* Tabs, sliders, layer buttons, colour scale and the lesson panel, laid out from the scene's description in scenes.js. */
(function () {
  const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)');
  /* One small picture for each thing that can be drawn in the air. */
  const SIGNS = {
    mesh: 'M3 20L12 4l9 16zM7.5 12h9L12 20z', velocity: 'M3 6h11m-4-3l4 3-4 3M3 17h17m-4-3l4 3-4 3', pressure: 'M12 3v7m-3-3l3 3 3-3M12 21v-7m-3 3l3-3 3 3M4 12h16',
    vorticity: 'M12 12a2 2 0 1 1 2 2 4.5 4.5 0 1 1 3-6 7.5 7.5 0 1 1-7-4', viscosity: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z', arrows: 'M3 9l6-2-3 5zM12 18l6-2-3 5zM15 5l6-2-3 5z',
    smoke: 'M2 7c4-4 7 4 11 0s6-2 9 0M2 13c4-4 7 4 11 0s6-2 9 0M2 19c4-4 7 4 11 0s6-2 9 0', equation: 'M4 9h16M4 15h16',
  };
  const sign = (key) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SIGNS[key]}"/></svg>`;
  Tunnel.signed = (v) => String(v).replace('-', '\u2212');

  Tunnel.Controls = class {
    /* tell(changes) hears about every change the person makes; go(name) asks for another scene. */
    constructor(tell, go, deep) {
      this.tell = tell; this.deep = deep; this.kept = new Map(); this.now = {};
      const pressed = (id, act) => $(id).addEventListener('click', (e) => { const target = e.target.closest('[data-key]'); if (target) act(target.dataset.key, e); });
      $('tabs').innerHTML = Tunnel.TABS.map(([tab, name, family]) => `<a href="#${Object.keys(family)[0]}" data-key="${tab}" data-name="${name}">${name}</a>`).join('');
      pressed('tabs', (tab, e) => { e.preventDefault(); go(this.last?.[tab] || Object.keys(Tunnel.TABS.find(([t]) => t === tab)[2])[0]); });
      pressed('picker', go); pressed('views', (key) => tell({ view: key }));
      $('dials').addEventListener('input', (e) => { const key = e.target.id; this.paint(key); this.values[key] = +e.target.value; tell({ values: { [key]: +e.target.value } }); });
      $('thrust').addEventListener('change', (e) => this.set({ thrust: +e.target.value }));
      $('fine').addEventListener('change', (e) => tell({ fine: e.target.checked }));
      $('deep').addEventListener('change', (e) => tell({ deep: e.target.checked }));
      pressed('layers', (key) => this.toggle(key));
      pressed('lessons', (key) => { const [values] = this.scene.lessons[key]; if (values.scene) go(values.scene); else this.set(values); if (innerWidth < 760) this.lesson(false); });
      $('learn').addEventListener('click', () => this.lesson($('lesson').hidden)); $('lesson-close').addEventListener('click', () => this.lesson(false));
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('lesson').hidden) this.lesson(false); });
    }
    /* Lays out the page for a scene. Slider positions and layers are remembered when the person comes back. */
    use(name) {
      const scene = (this.scene = Tunnel.SCENES[name]); (this.last ||= {})[scene.group] = name;
      if (!this.kept.has(name)) this.kept.set(name, { values: Object.fromEntries([...scene.dials, ...(scene.menu ? [scene.menu] : [])].map((d) => [d.key, d.value])), layers: Object.fromEntries(scene.layers.map(([key]) => [key, !!scene.on[key] && !(key === 'equation' && innerWidth <= 760)])) });
      Object.assign(this, this.kept.get(name)); this.now = {};
      for (const a of $('tabs').children) if (a.dataset.key === scene.group) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      { const row = $('tabs'), on = row.querySelector('[aria-current]'); if (row.scrollWidth > row.clientWidth) row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: still.matches ? 'auto' : 'smooth' }); } /* on phones the tabs are a row that slides */
      const choices = (list, on) => list.map(([key, label]) => `<button type="button" data-key="${key}" aria-pressed="${key === on}">${label}</button>`).join('');
      $('picker').hidden = false; $('picker').innerHTML = choices(Object.entries(Tunnel.TABS.find(([t]) => t === scene.group)[2]), name); this.reveal($('picker')); $('looks').hidden = !scene.views; $('views').innerHTML = choices((scene.views || []).map((v) => [v, v]), 'Angle'); $('title').textContent = scene.title;
      $('dials').className = scene.dials.length > 2 ? 'many' : '';
      $('dials').innerHTML = scene.dials.map(({ key, label, min, max, step, says, ends = says }) => `<div class="dial"><label for="${key}">${label}</label><output id="${key}-now" for="${key}"></output><i class="track" aria-hidden="true"></i>
        <input type="range" id="${key}" min="${min}" max="${max}" step="${step}" value="${this.values[key]}"><span class="ends" aria-hidden="true"><span>${ends ? ends[0] : Tunnel.signed(min)}</span><span>${ends ? ends[1] : max}</span></span></div>`).join('');
      for (const { key } of scene.dials) this.paint(key);
      $('layers').innerHTML = scene.layers.map(([key, label, tip]) => `<button type="button" data-key="${key}" data-layer="${key}" aria-pressed="${this.layers[key]}" title="${tip}">${sign(key)}<span>${label}</span></button>`).join('');
      $('line-a').textContent = scene.lines[0]; $('line-b').textContent = scene.lines[1]; $('chart').setAttribute('aria-label', `${scene.lines.join(' and ')} over the last 800 steps`); $('rhythm').hidden = true;
      $('lesson-formula').hidden = !scene.formula; if (scene.formula) $('lesson-formula').innerHTML = `<h3>${scene.name}: the formula</h3><div class="maths">${scene.formula}</div><p>${scene.symbols.replace('ν', '<i>ν</i>')}</p><p>${scene.text}</p><p class="proof">Proved in Lean to solve the flow equations: <code>${scene.theorem}</code></p>`;
      $('lesson-title').textContent = scene.heading; $('lesson-intro').textContent = scene.intro; $('lesson-more').innerHTML = scene.more;
      $('lessons').innerHTML = scene.lessons.map(([, title, text], i) => `<button type="button" data-key="${i}" data-lesson="${i}"><strong>${title}</strong>${text}</button>`).join('');
      const only = !!(scene.solid || scene.flat); $('deep-row').classList.toggle('unused', only); $('deep').disabled = only; $('deep-row').hidden = !!scene.menu; $('thrust-row').hidden = !scene.menu; if (scene.menu) $('thrust').value = this.values.thrust; this.scale();
    }
    /* A row too long for the screen slides until the chosen button shows. */
    reveal(row) { const on = row.querySelector('[aria-pressed=true]'), long = row.scrollWidth > row.clientWidth + 1; row.classList.toggle('slides', long); if (on && long) row.scrollTo({ left: on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2 }); }
    viewing(name) { for (const b of $('views').children) b.setAttribute('aria-pressed', b.dataset.key === name); }
    set(values) { Object.assign(this.values, values); for (const key in values) { $(key).value = values[key]; this.paint(key); } this.tell({ values }); }
    paint(key, now) {
      const input = $(key); if (input.tagName === 'SELECT') return; const want = +input.value; input.parentElement.style.setProperty('--fill', `${(100 * (want - input.min)) / (input.max - input.min)}%`);
      if (now !== undefined) this.now[key] = now;
      const at = this.now[key], moving = at !== undefined && Math.abs(at - want) > (input.max - input.min) / 1800, says = this.scene.dials.find((d) => d.key === key)?.says, text = typeof says === 'function' ? says(want) : says ? says[want] : Tunnel.signed(want) + (moving ? ` (${Tunnel.signed(+at.toPrecision(3))})` : '');
      if ($(key + '-now').textContent !== text) $(key + '-now').textContent = text;
    }
    toggle(key) {
      this.layers[key] = !this.layers[key]; if (this.layers[key]) for (const rival of this.scene.rivals[key] || []) this.layers[rival] = false;
      for (const button of $('layers').children) button.setAttribute('aria-pressed', this.layers[button.dataset.layer]);
      const icon = $('layers').querySelector(`[data-layer=${key}] svg`); if (!still.matches && window.Motion) Motion.animate(icon, { scale: [0.7, 1] }, { type: 'spring', stiffness: 520, damping: 14 });
      this.scale(); this.tell({ layers: this.layers });
    }
    get wide() { return this.deep && !this.scene.flat; }
    get colour() { const { layers, scene } = this; if (scene.paints) { const on = ['viscosity', 'pressure', 'vorticity'].find((k) => layers[k]); return on ? scene.paints[on] || on : null; } return layers.viscosity ? 'friction' : layers.pressure ? (scene.frictionless ? 'load' : 'pressure') : layers.vorticity && !scene.frictionless ? 'vorticity' : (scene.solid || this.deep) && layers.arrows && !layers.vorticity ? 'speed' : null; }
    scale() {
      const scale = Tunnel.SCALES[this.colour], by = this.scene[this.colour] || 1; $('scale').hidden = !scale; if (!scale) return;
      $('scale-name').textContent = scale.name; $('scale-bar').style.background = Tunnel.scaleGradient(scale);
      $('scale-ticks').innerHTML = scale.ticks.map((v) => `<li style="left:${(100 * (v - scale.low)) / (scale.high - scale.low)}%">${Tunnel.signed(+(v * by).toPrecision(2))}</li>`).join('');
    }
    async lesson(open) {
      const panel = $('lesson'), slide = !still.matches && window.Motion; $('learn').setAttribute('aria-expanded', open);
      if (open) { panel.hidden = false; $('lesson-close').focus(); if (slide) Motion.animate(panel, { x: ['100%', '0%'] }, { type: 'spring', stiffness: 260, damping: 32 }); return; }
      $('learn').focus(); if (slide) await Motion.animate(panel, { x: '100%' }, { duration: 0.22, ease: [0.4, 0, 1, 1] }); panel.hidden = true;
    }
    running(on) { const b = $('run'); b.classList.toggle('paused', !on); b.title = on ? 'Pause' : 'Start'; $('run-word').textContent = b.title; b.setAttribute('aria-label', b.title); }
    notice(text) { $('notice').textContent = text || ''; $('notice').hidden = !text; }
  };
})();
