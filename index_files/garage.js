/* The panel for choosing a real aeroplane, car, lorry, bus or race car: search, maker, year and type, then its published figures beside the ones worked out here. */
(function () {
  const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)'), MOST = 120, NOW = new Date().getFullYear();
  const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), safe = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), figure = (v, unit) => `${v.toLocaleString('en-AU')} ${unit}`;
  const years = ([, , first, last]) => (last === 'now' ? `${first} to now` : last && last !== first ? `${first} to ${last}` : `${first}`), ended = (row) => (row[3] === 'now' ? NOW : row[3] || (kind.season ? row[2] : NOW));
  let heavy = null; const goods = () => (heavy ||= [...Tunnel.MODELS.trucks, ...Tunnel.MODELS.cars.filter((r) => r[4] === 'Pickup' || (r[4].startsWith('Van') && r[7] > 1.88))]); /* lorries, buses, pickups and large vans */
  const SIZES = (long, wide, high, base) => [[5, 'Length', 'm', ...long], [6, 'Width', 'm', ...wide, 'e'], [7, 'Height', 'm', ...high, 'e'], [8, 'Wheelbase', 'm', ...base], [9, 'Weight', 'kg'], [10, 'Drag coefficient', '']], fits = (row) => (row[8] && row[8] > 0.86 * row[5] ? 'The wheelbase must be shorter than the length, with room for the wheels.' : null);
  const BUILT = 'The outline is a typical one for this kind of vehicle and its years, stretched to these sizes. It is a stand-in and not a likeness.', TRACED = 'The side outline comes from a photo, as the card above says. Its width from place to place, and the lamps, grille and wheels, are drawn from general knowledge of the maker and the years, not measured, and they change the drag.', HIGH = 'So do not use the solved drag to say which real model is better. Checked on 20 cars with published figures, it came out about a third too high and did not put them in the right order. What it does show is how size, speed and the kind of body change the flow. For real performance, use the published drag coefficient where there is one.';
  const chosen = {}, wanted = {}; let kind = null, scene = null, stage = null;

  /* fields: where in a row each published figure is, its unit, and between what limits it may be changed by hand. mark: a letter in the row that says the figure is an estimate. */
  const KINDS = (Tunnel.GARAGE = {
    aeroplane: {
      one: 'an aeroplane', many: 'aeroplanes', own: 'Light aeroplane drawn for this page', about: '8.4 m across, no real type', rows: () => Tunnel.MODELS.planes, flags: 12,
      fields: [[5, 'Wingspan', 'm', 5, 90], [6, 'Length', 'm', 4, 90], [7, 'Height', 'm'], [8, 'Wing area', 'm²', 6, 1000, 'e'], [9, 'Full weight', 'kg', 300, 640000], [10, 'Cruising speed', 'km/h'], [11, 'Stalling speed', 'km/h']], brief: (r) => figure(r[5], 'm across'),
      note: 'The wings, tail and body are built from these figures. Taper, tail sizes, the width of the body and where the wing sits are typical for the type, so this is a working stand-in and not a likeness. The air is treated as too slow to be squeezed, so fast jets fly here at no more than 100 m/s.',
    },
    car: { one: 'a car', many: 'cars', own: 'Car drawn for this page', about: 'A smooth saloon, no real model', rows: () => Tunnel.MODELS.cars, flags: 11, fields: SIZES([2, 6.6], [1.1, 2.4], [0.95, 2.7], [1.3, 4.6]), check: fits, brief: (r) => figure(r[5], 'm long'), note: `${TRACED} Open cars are shown with a roof. ${HIGH}` },
    lorry: { one: 'a lorry or bus', many: 'lorries, buses, pickups and vans', own: 'Lorry drawn for this page', about: '9.6 m long, no real model', rows: goods, flags: 11, fields: SIZES([3, 21], [1.4, 3.3], [1.4, 4.6], [1.7, 9]), check: fits, brief: (r) => figure(r[5], 'm long'), note: `${BUILT} Lorries are shown with a cab over the engine and a box body. Many modern lorries are missing because their sizes are not in Wikipedia; change the sizes of a similar one instead. ${HIGH}` },
    racer: { one: 'a race car', many: 'race cars', own: 'Race car drawn for this page', about: 'A modern single-seater, no real model', season: true, rows: () => Tunnel.MODELS.racers, flags: 11, fields: SIZES([3, 6], [1.2, 2.5], [0.7, 1.7], [1.9, 4]), check: fits, brief: (r) => figure(r[5], 'm long'), note: `${BUILT} Single-seaters get wings from 1968 and a halo from 2018, the years these came to Formula One. Real race cars press down far harder than this coarse air shows. ${HIGH}` },
  });
  const read = (row) => { const list = KINDS[scene].fields.filter(([at]) => row[at]).map(([at, name, unit, , , mark]) => [name + (mark && row[KINDS[scene].flags].includes(mark) ? ' (estimated)' : ''), figure(row[at], unit).trim()]); return [['Years', years(row)], ...list]; };
  const table = (list, title) => (list.length ? `<table><caption>${title}</caption><tbody>${list.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>` : '');

  function label() { const it = chosen[scene]; $('model').innerHTML = `<span>${it ? safe(it[0]) : `Choose ${kind.one}`}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>`; $('title').textContent = it ? `${it[0]} ${scene === "aeroplane" ? "in the wind" : "on the road"}` : Tunnel.SCENES[scene].title; }
  /* Where the shape of a car comes from, with the credit its photo asks for. */
  const DRAWN = 2;
  function origin(row) {
    const trace = scene === 'aeroplane' ? null : Tunnel.traced(row)[13]; if (scene === 'aeroplane') return ''; if (!trace) return '<p class="aside">Outline: a typical one for this kind and its years.</p>';
    const [title, by, licence, how] = trace.photo; if (how === DRAWN) return `<p class="aside" id="g-origin">${trace.own ? 'Outline drawn by hand for this page, because no usable side view was found.' : `No usable side view was found. It borrows the outline of the ${safe(trace.name)}, which was drawn by hand, stretched to its own sizes.`} It is a likeness and not a measurement. The paint is a usual colour of its years.</p>`;
    const link = `<a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title.replace(/ /g, '_'))}" target="_blank" rel="noopener">photo</a>`, credit = `${link} by ${safe(by)}, ${safe(licence)}`;
    return `<p class="aside" id="g-origin">${trace.own ? `Outline and paint measured in a ${how ? 'nearly side-on' : 'side-view'} ${credit}.` : `No usable side view of this car was found. It borrows the outline of the closest match, the ${safe(trace.name)}, stretched to its own sizes (${credit}). The paint is a usual colour of its years.`}</p>`;
  }
  function card() {
    const row = chosen[scene], sizes = kind.fields.filter((f) => f[4] !== undefined);
    $('g-card').innerHTML = `<h3>${row ? safe(row[0]) : kind.own}</h3>${row ? `<p class="aside">${row.changed ? 'Sizes changed by you' : `Figures from Wikipedia: ${safe(row[row.length - 1] || row[0])}`}</p>` : `<p class="aside">${kind.about}</p>`}${row ? origin(row) + table(read(row), 'Published') : ''}<div id="g-solved"></div>${row ? `<details id="g-sizes"><summary>Change its sizes</summary><p class="aside">For a model that is not listed, start from one like it.</p><div class="sizes">${sizes.map(([at, name, unit, low, high]) => `<label>${name}, ${unit}<input type="number" data-at="${at}" min="${low}" max="${high}" step="any" value="${row[at] ?? ''}"></label>`).join('')}</div><button type="button" id="g-change">Use these sizes</button><p id="g-wrong" role="alert"></p></details><button type="button" id="g-own">Back to ${kind.own.toLowerCase()}</button>` : ''}`;
    if (stage?.figure) Garage.figures(stage);
  }
  const matches = () => { const { words = '', maker = '', type = '', year = '' } = wanted[scene], parts = plain(words).split(/\s+/).filter(Boolean); return kind.rows().filter((r) => (!maker || r[1] === maker) && (!type || r[4] === type) && (!year || (r[2] <= +year && ended(r) >= +year)) && (!parts.length || ((text) => parts.every((p) => text.includes(p)))((r.text ||= plain(`${r[1]} ${r[0]}`))))); };
  function list() {
    const found = matches(), current = chosen[scene]?.[0];
    $('g-count').textContent = found.length ? `${found.length.toLocaleString('en-AU')} ${found.length === 1 ? 'model' : 'models'}${found.length > MOST ? `, first ${MOST} shown. Type a name to narrow them.` : ''}` : 'Nothing matches. Clear a box above, or change the sizes of a similar model.';
    $('g-list').innerHTML = found.slice(0, MOST).map((r) => `<li><button type="button" data-row="${kind.rows().indexOf(r)}"${r[0] === current ? ' aria-current="true"' : ''}><strong>${safe(r[0])}</strong><span>${r[4]}, ${years(r)}, ${kind.brief(r)}</span></button></li>`).join('');
  }
  function options(id, all, first, value) { $(id).innerHTML = `<option value="">${first}</option>` + all.map((v) => `<option${v === value ? ' selected' : ''}>${safe(v)}</option>`).join(''); }
  function fill() {
    const rows = kind.rows(), want = (wanted[scene] ||= {}), names = (at) => [...new Set(rows.map((r) => r[at]))].sort((a, b) => a.localeCompare(b));
    $('g-title').textContent = `Choose ${kind.one}`; $('g-words').value = want.words || ''; $('g-year').value = want.year || ''; options('g-maker', names(1), 'Any maker', want.maker); options('g-type', names(4), 'Any type', want.type); $('g-note').textContent = kind.note; card(); list();
  }
  function fit(row) {
    if (row) chosen[scene] = row; else delete chosen[scene]; label(); card(); for (const b of $('g-list').querySelectorAll('button')) if (b.querySelector('strong').textContent === row?.[0]) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    stage?.fit?.(row || null); if (row && innerWidth < 760) toggle(false);
  }
  /* Sizes typed in by hand, checked against the limits before anything is built. */
  function change() {
    const was = chosen[scene], row = Object.assign([...was], { changed: true, nth: was.nth ?? Tunnel.MODELS.cars.indexOf(was) }), wrong = [];
    for (const input of $('g-sizes').querySelectorAll('input')) { const f = kind.fields.find(([at]) => at === +input.dataset.at), v = parseFloat(input.value); if (!input.value && !row[f[0]]) continue; if (!(v >= f[3] && v <= f[4])) wrong.push(`${f[1]} must be from ${f[3]} to ${f[4]} ${f[2]}.`); else row[f[0]] = v; }
    const more = wrong.length ? null : kind.check?.(row); if (more) wrong.push(more); $('g-wrong').textContent = wrong.join(' '); if (wrong.length) return; if (!/, changed$/.test(row[0])) row[0] += ', changed'; fit(row); $('g-sizes').open = true; $('g-change').focus({ preventScroll: true });
  }
  async function toggle(on) {
    const box = $('garage'), slide = !still.matches && window.Motion; if (on === !box.hidden) return; $('model').setAttribute('aria-expanded', on);
    if (on) { if (!$('lesson').hidden) $('lesson-close').click(); Tunnel.tools?.toggle?.(false); fill(); box.hidden = false; box.scrollTop = 0; $(innerWidth < 760 ? 'g-close' : 'g-words').focus({ preventScroll: true }); if (slide) Motion.animate(box, { x: ['100%', '0%'] }, { type: 'spring', stiffness: 260, damping: 32 }); return; }
    if (document.activeElement === document.body || box.contains(document.activeElement)) $('model').focus({ preventScroll: true }); if (slide) await Motion.animate(box, { x: '100%' }, { duration: 0.22, ease: [0.4, 0, 1, 1] }); box.hidden = true;
  }

  const Garage = (Tunnel.garage = {
    /* Called when a scene opens: shows the button if there is anything to choose from. */
    use(name, onto) { if (name !== scene && !$('garage').hidden) { $('garage').hidden = true; $('model').setAttribute('aria-expanded', false); } scene = name; kind = KINDS[name] || null; stage = onto || null; $('model').hidden = !kind; if (kind) label(); },
    model: (name) => (chosen[name] ? Tunnel.traced(chosen[name]) : null),
    /* What was worked out here, from the stage that shows the model. */
    figures(from) { stage = from; const place = $('g-solved'); if (place && kind && from.figure) { const html = table(from.figure(chosen[scene] || null), 'Worked out here'); if (place.dataset.html !== html) { place.dataset.html = html; place.innerHTML = html; } } },
    toggle, matches: () => matches().length,
  });
  $('model').addEventListener('click', () => toggle($('garage').hidden)); $('g-close').addEventListener('click', () => toggle(false));
  for (const [id, key] of [['g-words', 'words'], ['g-year', 'year'], ['g-maker', 'maker'], ['g-type', 'type']]) $(id).addEventListener('input', (e) => { wanted[scene][key] = e.target.value; list(); });
  $('g-list').addEventListener('click', (e) => { const b = e.target.closest('[data-row]'); if (b) fit(kind.rows()[+b.dataset.row]); });
  $('g-card').addEventListener('click', (e) => { if (e.target.id === 'g-own') { fit(null); $('g-words').focus({ preventScroll: true }); } if (e.target.id === 'g-change') change(); });
  for (const id of ['learn', 'tools']) $(id).addEventListener('click', () => { if (!$('garage').hidden) { $('garage').hidden = true; $('model').setAttribute('aria-expanded', false); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('garage').hidden) toggle(false); });
})();
