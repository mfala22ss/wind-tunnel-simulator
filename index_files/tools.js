/* The Tools panel: weather, live numbers and measuring at a point. The calculators, downloads and questions add their own sections from their own files. */
(function () {
  const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)'), S = Tunnel.STEP, KEEP = 3000;
  const now = () => Tunnel.now(), show = (v, unit = '') => (v === undefined || !Number.isFinite(v) ? 'none' : Tunnel.format(v) + unit), row = (cells) => `<tr><th scope="row">${cells[0]}</th>${cells.slice(1).map((c) => `<td>${c}</td>`).join('')}</tr>`, put = (place, html) => { if (place.dataset.was !== html) { place.dataset.was = html; place.innerHTML = html; } };
  const Tools = (Tunnel.tools = { sections: [], hooks: [], picking: false, probe: null, record: [], put, row, show, open: () => !$('toolbox').hidden });
  Tools.add = (key, name, html, start) => Tools.sections.push({ key, name, html, start });

  Tools.add('weather', 'Weather', () => `<div class="presets" id="t-presets">${Object.entries(DAYS).map(([name]) => `<button type="button" data-day="${name}">${name}</button>`).join('')}</div><table class="figures" id="t-sky-live"></table><p id="t-sky-says"></p>
    ${[['warm', 'Temperature (\u00b0C)', -30, 45, 1], ['high', 'Height above the sea (m)', 0, 6000, 100], ['damp', 'Humidity (%)', 0, 100, 5], ['gusts', 'Gusts (% of the wind)', 0, 30, 5]].map(([k, name, a, b, s]) => `<label class="slide">${name}<output id="t-${k}-now"></output><input type="range" id="t-${k}" min="${a}" max="${b}" step="${s}"></label>`).join('')}
    <table class="figures" id="t-sky"></table>
    <p class="aside">Rain is not worked out here. NASA wind tunnel tests found that very heavy rain cost a wing up to 27% of its lift and added up to 39% to its drag near the point of greatest lift (<a href="https://ntrs.nasa.gov/api/citations/19890016580/downloads/19890016580.pdf" target="_blank" rel="noopener">NASA TP-2932</a>).</p>`, weather);
  const DAYS = { 'Standard day': { warm: 15, high: 0, damp: 0, gusts: 0 }, 'Frosty morning': { warm: -20, high: 0, damp: 80, gusts: 0 }, 'Desert noon': { warm: 44, high: 600, damp: 5, gusts: 10 }, 'Humid tropics': { warm: 32, high: 0, damp: 95, gusts: 5 }, 'High mountain': { warm: -11, high: 4000, damp: 40, gusts: 15 }, 'Gusty storm': { warm: 12, high: 0, damp: 90, gusts: 30 } };
  /* What the weather does on each tab, in plain words. */
  const DOES = { wing: 'Lift and drag follow the density of the air. Thicker or thinner air also changes the friction on the skin, which does very little here. In a gust the pattern of the flow stays, and the push follows the square of the wind.', cylinder: 'The same wind and cylinder have a different Reynolds number in this air, shown in brackets beside the slider. It is kept between 20 and 180. Gusts shake the wind.', vehicles: 'Lift and drag follow the density of the air straight away. The pattern of the flow hardly changes, in real life too, so watch the numbers. Gusts speed up and slow down the wind while the road keeps its own speed. They come and go faster here than real ones, so you need not wait.', flapping: 'Friction changes, which does very little here. Lift and thrust are shown as coefficients, so density cancels out. Gusts shake the wind.', basic: 'Nothing. These flows have exact formulas with their own friction setting.', gases: 'The Mach numbers and pictures stay the same, but the real speed behind each Mach number changes with temperature.', fluids: 'Nothing. These fluids are held in their own tank.', aeroplane: 'The weight the wing holds up follows the density of the air. Gusts blow along the flight path: they move the lines on the chart and speed the arrows up and down. Up and down gusts are not worked out.' };
  let sky = { ...Tunnel.weather.STANDARD };
  function weather() {
    for (const k of Object.keys(sky)) $('t-' + k).addEventListener('input', (e) => turn({ [k]: k === 'gusts' ? +e.target.value / 100 : +e.target.value }));
    $('t-presets').addEventListener('click', (e) => { const day = DAYS[e.target.dataset.day]; if (day) turn({ ...day, gusts: day.gusts / 100 }); }); tell();
    Tools.hooks.push(() => { put($('t-sky-says'), `<b>On this tab:</b> ${DOES[now().scene.tab]}`); const table = live(); $('t-sky-live').hidden = !table; put($('t-sky-live'), table); });
  }
  /* What this weather does to the numbers of this tab. Where they follow the density alone, a standard day stands beside them. */
  function live() {
    const { chart, scene, settled, average, stage } = now(), { tab } = scene, { density } = Tunnel.sky.times; if (['basic', 'gases', 'fluids'].includes(tab)) return '';
    const pair = (rows) => `<thead><tr><td></td><th scope="col">In this air</th><th scope="col">Standard day</th></tr></thead><tbody>${rows.map(row).join('')}</tbody>`;
    if (tab === 'aeroplane') return pair(stage.inAir());
    const at = scene.lines.map((n) => `${n}, average`);
    if (tab === 'vehicles') { const wait = `settling ${stage.progress}%`; return pair(at.map((n, i) => { const v = average && [average.lift, average.drag][i]; return [n, ...(average ? [show(v, ' N'), show(v / density, ' N')] : [wait, wait])]; })); }
    /* A gust swings too slowly to average out in the time shown, so give how far it pushes the numbers. */
    if (Tunnel.sky.gusts) { const ends = [chart.lift, chart.drag].map((l) => l.slice(Math.max(settled, l.length - WINDOW))), end = (l, pick) => (l.length < FEWEST ? 'settling' : show(pick(...l))); return `<thead><tr><td></td><th scope="col">Lowest</th><th scope="col">Highest</th></tr></thead><tbody>${scene.lines.map((n, i) => row([n, end(ends[i], Math.min), end(ends[i], Math.max)])).join('')}</tbody>`; }
    const a = means(chart, settled), cells = (m, by) => (m ? show(m.mean / by) : 'settling'); if (tab === 'wing') return pair(at.map((n, i) => [n, cells(a[i], 1), cells(a[i], density)])); return at.map((n, i) => row([n, cells(a[i], 1)])).join('');
  }
  function turn(change) { sky = { ...sky, ...change }; Tunnel.sky = Tunnel.weather(sky); tell(); now().air(sky); }
  function tell() {
    const w = Tunnel.sky, more = (k) => { const d = 100 * (w.times[k] - 1); return Math.abs(d) < 0.05 ? 'standard' : `${Tunnel.signed((d > 0 ? '+' : '') + d.toFixed(1))}%`; };
    for (const k of Object.keys(sky)) { const v = k === 'gusts' ? Math.round(sky[k] * 100) : sky[k]; $('t-' + k).value = v; $(`t-${k}-now`).textContent = Tunnel.signed(v.toLocaleString('en-AU')); }
    for (const b of $('t-presets').children) b.setAttribute('aria-pressed', Object.entries(DAYS[b.dataset.day]).every(([k, v]) => Math.abs((k === 'gusts' ? 100 * sky[k] : sky[k]) - v) < 1e-9));
    put($('t-sky'), [['Density', `${w.density.toFixed(3)} kg/m\u00b3`, more('density')], ['Viscosity', `${(w.sticky * 1e6).toFixed(2)} \u00b5Pa s`, `${(w.thin * 1e6).toFixed(1)} mm\u00b2/s`], ['Speed of sound', `${w.sound.toFixed(1)} m/s`, more('sound')], ['Air pressure', `${(w.pressure / 100).toFixed(0)} hPa`, '']].map(row).join(''));
  }

  /* Average, least, most, swing and rhythm of the two lines on the chart, over the last few seconds of settled flow. */
  const FEWEST = 40, WINDOW = 720, CALM = 0.05; /* steps needed at least, steps looked back over, and a swing small enough to count as steady */
  const swingOf = (list) => { const mean = list.reduce((a, b) => a + b, 0) / list.length; return { mean, swing: Math.sqrt(list.reduce((a, b) => a + (b - mean) ** 2, 0) / list.length) }; };
  /* Something that beats is averaged over whole beats only: half a beat of a flapping wing looks like lift when there is none. */
  const about = (all) => {
    if (all.length < FEWEST) return null; const first = swingOf(all), ups = []; let low = false; all.forEach((v, i) => { if (v < first.mean - 0.4 * first.swing) low = true; else if (low && v > first.mean + 0.4 * first.swing) { ups.push(i); low = false; } });
    const beats = ups.length > 1; if (!beats && first.swing > CALM * Math.abs(first.mean) + 1e-6 && all.length < WINDOW) return null;
    const list = beats ? all.slice(ups[0], ups.at(-1)) : all, { mean, swing } = swingOf(list); return { mean, swing, least: Math.min(...list), most: Math.max(...list), beat: ups.length > 3 && swing > 1e-3 * Math.abs(mean) + 1e-6 ? (ups.length - 1) / (ups.at(-1) - ups[0]) : 0 };
  };
  const means = (Tools.means = (chart, from) => [chart.lift, chart.drag].map((l) => about(l.slice(Math.max(from, l.length - WINDOW)))));
  Tools.add('numbers', 'Numbers', () => `<table class="figures wide" id="t-numbers"></table><h3>Behind the picture</h3><table class="figures" id="t-behind"></table>
    <h3>Particles</h3><div class="choice" id="t-plenty" role="group" aria-label="How many arrows"><button type="button" data-v="0.5">Few</button><button type="button" data-v="1" aria-pressed="true">Usual</button><button type="button" data-v="2.2">Many</button></div><p class="aside">Changes the flat view. The 3D views fill themselves.</p>`, () => {
    $('t-plenty').addEventListener('click', (e) => { const v = +e.target.dataset.v; if (!v) return; const { tracers } = now(); tracers.plenty = v; tracers.clear(); for (const b of e.currentTarget.children) b.setAttribute('aria-pressed', b === e.target); });
    Tools.hooks.push(() => {
      const { chart, scene, settled, a, detail, nodes } = now(), both = means(chart, settled), last = [chart.lift.at(-1), chart.drag.at(-1)], cell = (k) => both.map((m) => (m ? show(m[k]) : 'settling'));
      put($('t-numbers'), `<thead><tr><td></td>${scene.lines.map((n) => `<th scope="col">${n}</th>`).join('')}</tr></thead><tbody>${row(['Now', ...last.map((v) => show(v))])}${row(['Average', ...cell('mean')])}${row(['Least', ...cell('least')])}${row(['Most', ...cell('most')])}${row(['Swing (rms)', ...cell('swing')])}${scene.solid ? '' : row(['Beats per unit of time', ...both.map((m) => (m ? (m.beat ? (m.beat / S).toFixed(3) : 'steady') : 'settling'))])}</tbody>`);
      put($('t-behind'), [['Points worked out', nodes ? nodes.toLocaleString('en-AU') : 'a lattice of vortices'], ['Resolution', detail > 1 ? 'High' : 'Usual'], ...(scene.solid ? [] : [['Time per step', S], ['Time so far', a ? (a.step * S).toFixed(1) : '0']]), ['Steps on the chart', chart.lift.length.toLocaleString('en-AU')]].map(row).join(''));
    });
  });

  /* Measuring at a point. The ring is drawn only while a point is chosen here. */
  const flatOnly = () => { const { scene, span } = now(); return !!(scene.solid || span); };
  Tools.add('measure', 'Measure', () => `<p>Choose a point in the picture to read the flow there. A ring marks it until you clear it.</p><div class="presets"><button type="button" id="t-pick" aria-pressed="false">Choose a point</button><button type="button" id="t-clear">Clear</button></div><p id="t-where" role="status"></p><table class="figures wide" id="t-point"></table>
    <h3>Speed up and down through the point</h3><svg id="t-profile" viewBox="0 0 380 230" role="img" aria-label="Speed along the wind at each height"></svg>`, () => {
    $('t-pick').addEventListener('click', () => { Tools.picking = !Tools.picking; mark(); if (Tools.picking && innerWidth < 760) Tools.toggle(false); }); $('t-clear').addEventListener('click', () => { Tools.probe = null; Tools.picking = false; Tools.record = []; mark(); });
    Tools.hooks.push(() => {
      if (flatOnly()) { put($('t-where'), 'This works on the flat pictures: turn 3D off, or open another tab.'); put($('t-point'), ''); put($('t-profile'), ''); return; } const { probe, record } = Tools; put($('t-where'), probe ? `At ${probe.map((v) => Tunnel.signed(v.toFixed(2))).join(', ')}` : Tools.picking ? 'Now press anywhere in the picture.' : 'No point chosen.'); if (!probe) { put($('t-point'), ''); put($('t-profile'), ''); return; }
      const names = Tools.names(), last = record.at(-1); if (!last) { put($('t-point'), row(['Inside the body', 'nothing to measure'])); return; } const recent = record.slice(-360), mean = (i) => recent.reduce((s, r) => s + r[i], 0) / recent.length;
      put($('t-point'), `<thead><tr><td></td><th scope="col">Now</th><th scope="col">Average</th></tr></thead><tbody>${names.map((n, i) => row([n, show(last[i + 1]), show(mean(i + 1))])).join('')}</tbody>`); profile();
    });
  });
  const mark = () => { $('t-pick').setAttribute('aria-pressed', Tools.picking); $('wing').classList.toggle('picking', Tools.picking); };
  Tools.pick = (at) => { Tools.picking = false; Tools.record = []; Tools.probe = at; mark(); };
  /* The numbers kept at every point of a flat picture, by the names this tab uses. */
  Tools.names = () => { const { scene } = now(), name = (layer) => { const paint = scene.paints?.[layer]; return paint ? Tunnel.SCALES[paint].name : { pressure: 'Pressure', vorticity: 'Vorticity', viscosity: 'Viscosity push' }[layer]; }; return ['Speed', 'Speed along', 'Speed upward', name('pressure'), name('vorticity'), name('viscosity')]; };
  Tools.read = (x, y, near) => { const { locator, a } = now(); if (!locator || !a) return null; const e = locator.find(x, y, near ?? locator.near(x, y)); if (e < 0) return null; const [i, j, k, p, q, r] = locator.weights(e, x, y), at = (l) => p * l[i] + q * l[j] + r * l[k], u = at(a.u), v = at(a.v); return [Math.hypot(u, v), u, v, at(a.p), at(a.swirl), a.f ? at(a.f) : 0]; };
  function profile() {
    const { room, view } = now(), [x] = Tools.probe, low = Math.max(room.bottom, view.toAir(0, view.height)[1]), high = Math.min(room.top, view.toAir(0, 0)[1]), N = 90, list = Array.from({ length: N + 1 }, (_, i) => { const y = low + ((high - low) * i) / N, r = Tools.read(x, y); return [y, r && r[1]]; }), us = list.map((l) => l[1]).filter((v) => v !== null); if (!us.length) return;
    const a = Math.min(0, ...us), b = Math.max(0.1, ...us), X = (u) => 50 + (310 * (u - a)) / (b - a), Y = (y) => 196 - (180 * (y - low)) / (high - low); let path = '', pen = false; for (const [y, u] of list) { if (u === null) { pen = false; continue; } path += `${pen ? 'L' : 'M'}${X(u).toFixed(1)} ${Y(y).toFixed(1)}`; pen = true; } const text = (px, py, t, anchor) => `<text x="${px}" y="${py}" text-anchor="${anchor}">${t}</text>`;
    put($('t-profile'), `<path class="axis" d="M${X(0)} 12V196M50 196H360"/><path class="line" d="${path}"/><circle class="line" cx="${X(Tools.record.at(-1)[2])}" cy="${Y(Tools.probe[1])}" r="4"/>${text(44, 200, Tunnel.format(low), 'end')}${text(44, 22, Tunnel.format(high), 'end')}${text(X(0), 212, '0', 'middle')}${text(360, 212, Tunnel.format(b), 'end')}${text(205, 226, 'speed along the wind', 'middle')}`);
  }

  /* After every picture: keep the record at the chosen point, draw its ring, and refresh the panel a few times a second. */
  let next = 0, seen = -1, opened = 'weather', scene = null;
  Tools.frame = (time) => {
    const { a, view, name } = now(); if (scene !== name) { scene = name; Tools.probe = null; Tools.record = []; if (Tools.picking) { Tools.picking = false; mark(); } }
    if (Tools.probe && !flatOnly() && a) { if (a.step !== seen) { seen = a.step; const r = Tools.read(...Tools.probe); if (r) { Tools.record.push([a.step * S, ...r]); if (Tools.record.length > KEEP) Tools.record.shift(); } } const { pen } = view, [x, y] = view.toScreen(Tools.probe); for (const [w, c] of [[5, 'rgb(255 255 255 / .9)'], [2, '#10181b']]) { pen.lineWidth = w; pen.strokeStyle = c; pen.beginPath(); pen.arc(x, y, 9, 0, 7); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { pen.moveTo(x + 9 * i, y + 9 * j); pen.lineTo(x + 15 * i, y + 15 * j); } pen.stroke(); } }
    Tools.after?.(); if (time < next || $('toolbox').hidden) return; next = time + 250; for (const act of Tools.hooks) act();
  };
  Tools.toggle = async (on) => {
    const box = $('toolbox'), slide = !still.matches && window.Motion; if (on === !box.hidden) return; $('tools').setAttribute('aria-expanded', on);
    if (on) { if (!$('lesson').hidden) $('lesson-close').click(); box.hidden = false; next = 0; $('t-close').focus(); if (slide) Motion.animate(box, { x: ['100%', '0%'] }, { type: 'spring', stiffness: 260, damping: 32 }); return; }
    $('tools').focus(); if (slide) await Motion.animate(box, { x: '100%' }, { duration: 0.22, ease: [0.4, 0, 1, 1] }); box.hidden = true;
  };
  function choose(key) { opened = key; next = 0; for (const b of $('t-tabs').children) { const on = b.dataset.key === key; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('t-' + b.dataset.key + '-part').hidden = !on; } }
  Tools.begin = () => {
    $('t-tabs').innerHTML = Tools.sections.map(({ key, name }) => `<button type="button" role="tab" id="t-tab-${key}" data-key="${key}" aria-controls="t-${key}-part">${name}</button>`).join('');
    $('t-body').innerHTML = Tools.sections.map(({ key, html }) => `<section role="tabpanel" id="t-${key}-part" aria-labelledby="t-tab-${key}" hidden>${html()}</section>`).join(''); for (const { start } of Tools.sections) start?.(); choose(opened);
    $('t-tabs').addEventListener('click', (e) => { if (e.target.dataset.key) choose(e.target.dataset.key); });
    $('t-tabs').addEventListener('keydown', (e) => { const list = [...$('t-tabs').children], step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!step) return; const to = list[(list.indexOf(document.activeElement) + step + list.length) % list.length]; to.focus(); choose(to.dataset.key); });
    $('tools').addEventListener('click', () => Tools.toggle($('toolbox').hidden)); $('t-close').addEventListener('click', () => Tools.toggle(false)); $('learn').addEventListener('click', () => { if (!$('toolbox').hidden) $('toolbox').hidden = true, $('tools').setAttribute('aria-expanded', false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('toolbox').hidden) Tools.toggle(false); });
  };
})();
