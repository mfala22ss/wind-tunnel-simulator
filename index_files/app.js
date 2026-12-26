/* Ties it together: the engine computes steps ahead of time, the page plays them back evenly at the screen's own rate. */
(function () {
  const START_UP = 120, SETTLING = 60, LEAST = 100, RECENT = 360, TOLD = ['wing', 'vehicles', 'aeroplane']; /* steps left out of averages while the wind builds up, and after a slider moves; fewest and most averaged */
  const STEPS_PER_SECOND = 36, AHEAD = 7, FINE = 1.35;
  const ROOM = { left: -9.9, right: 29.2, bottom: -9.7, top: 9.7 }; /* the view stays in here: just inside the tunnel, so arrows come and go off screen */
  const $ = (id) => document.getElementById(id), wait = [], meshes = new Map();
  let view, tracers, asked = 0, clock = 0, last = 0, running = !matchMedia('(prefers-reduced-motion: reduce)').matches, spokenAt = 0, factsAt = 0, steadyFrom = START_UP, idle = 0, blend = {}, shownMesh = null;
  const SOLID = { vehicles: 'RoadApp', aeroplane: 'PlaneApp' }, stages = {};
  let scene, name, detail = 1, stage = null, spot = null, awaiting = false, deep = false, span = null; /* deep: flows solved in two dimensions are shown with their width; awaiting: ignore steps of the scene just left */

  try { view = new Tunnel.View($('air'), $('wing')); } catch (error) { console.error(error); $('notice').hidden = false; $('notice').textContent = 'This page needs WebGL 2, which this browser has switched off or does not support.'; return; }
  tracers = new Tunnel.Tracers(view);
  const chart = new Tunnel.Chart($('chart')), controls = new Tunnel.Controls(change, go, deep), rhythm = new Tunnel.Rhythm($('rhythm')), send = Tunnel.connect(receive), equation = new Tunnel.Equation();

  function receive(message) {
    if (message.grid || ['grid', 'skin', 'dressed'].includes(message.type)) { stages.vehicles?.receive(message); if (message.type === 'state') { awaiting = false; if (message.step === 0 && !$('notice').hidden) controls.notice(''); } return; }
    if (message.type === 'mesh') meshes.set(message.id, { triangles: message.triangles });
    if (message.type === 'trouble') controls.notice('The flow became unstable and was started again.'), setTimeout(() => controls.notice(''), 4000);
    if (message.type !== 'state' || message.scene !== name || (awaiting && message.step > 0)) return;
    awaiting = false;
    if (message.step === 0) { wait.splice(0).forEach((s) => view.release(s)); clock = 0; asked = 0; chart.clear(); steadyFrom = START_UP; for (const id of meshes.keys()) if (id < message.mesh) meshes.delete(id); }
    else asked--;
    view.upload(message); wait.push(message);
  }
  function restart() { send({ type: 'start', scene: name, model: Tunnel.garage.model(name), values: { ...controls.values, ...wants() }, detail }); asked = 0; }
  /* What the solver has to work out besides the flow itself. */
  const wants = () => ({ wantFriction: !!controls.layers.viscosity, wantSwirl: !!controls.layers.vorticity, spot: controls.layers.equation ? spot : null });
  /* Opens a scene: the page is laid out at once and the solver starts from still air. */
  function go(next) {
    if (!Tunnel.SCENES[next] || next === name) return;
    name = next; scene = Tunnel.SCENES[name]; controls.use(name); try { history.replaceState(null, '', '#' + name); } catch { /* not allowed in some frames */ }
    wait.splice(0).forEach((s) => view.release(s)); clock = 0; chart.clear(); chart.draw(); rhythm.clear(); controls.notice(''); $('spoken').textContent = '';
    $('air').setAttribute('aria-label', `${scene.title}, with air shown as moving arrows`);
    look(); view.clear(); widen(); view.drawShapes(scene.solid || span ? [] : scene.shapes(controls.values));
    equation.begin(scene); stage = null; spot = scene.spot; Tunnel.garage.use(name);
    if (scene.solid) {
      awaiting = true; try { stage = stages[scene.tab] ||= new Tunnel[SOLID[scene.tab]]($('solid'), controls, chart, equation, send); Tunnel.garage.use(name, stage); stage.refine?.(detail > 1); stage.enter(name, scene); } catch (error) { console.error(error); controls.notice('This tab could not be drawn in this browser.'); return; }
      if (stage.receive) { stage.restart = restart; spot = null; controls.notice('Building the vehicle and the air around it'); restart(); } return;
    }
    view.strength = Object.fromEntries(Object.keys(Tunnel.SCALES).map((k) => [k, scene[k] || 1])); tracers.clear(); tracers.limits = scene.limits || null; Object.assign(tracers, { smokeAt: scene.smokeAt, smokeFrom: scene.smokeFrom, smokeDown: scene.smokeDown, nose: null }); awaiting = true; restart();
  }
  /* Chooses between the flat drawing and the one with width. A graphics card that cannot do the second keeps the first. */
  function widen() {
    span = null; if (deep && !scene.solid && !scene.flat) try { span = stages.span ||= new Tunnel.SpanApp($('solid'), controls); span.enter(name, scene); } catch (error) { console.error(error); span = null; deep = controls.deep = false; $('deep').checked = false; controls.scale(); controls.notice('This browser can only show these flows flat.'); setTimeout(() => controls.notice(''), 5000); }
    const other = !!scene.solid || !!span; $('solid').hidden = !other; $('air').hidden = other; if (other) view.drawShapes([]); shownMesh = null;
  }
  const look = () => { view.home = scene.home || { x: 1.745, y: 0, zoom: 1, phone: { x: 0.15, y: -0.3, zoom: 1 } }; view.room = scene.solid ? null : scene.room || ROOM; view.look(); };
  function change(what) {
    if (what.view) { stage?.look(what.view); return; }
    if (what.deep !== undefined) { deep = controls.deep = what.deep; controls.scale(); tracers.clear(); widen(); look(); return; }
    if (what.fine !== undefined) { detail = what.fine ? FINE : 1; if (stage?.refine) stage.refine(what.fine); else restart(); return; }
    if (what.layers) { const { wantFriction, wantSwirl } = wants(); if (!stage) send({ type: 'set', values: wants() }); else if (stage.receive) { send({ type: 'set', values: { wantFriction, wantSwirl } }); if (what.layers.equation) stage.probe(stage.spot); else send({ type: 'set', values: { spot: null } }); } return; }
    if (what.values) { rhythm.clear(); steadyFrom = Math.max(steadyFrom, chart.lift.length + SETTLING); stage?.settle?.(); if (!stage || stage.receive) send({ type: 'set', values: what.values }); }
    if (!running) play(true);
  }
  /* The line of words on the chart. Averages run over the last few seconds, because wakes swing. */
  const recent = (list) => { const last = list.slice(Math.max(steadyFrom, list.length - RECENT)); return last.reduce((a, b) => a + b, 0) / last.length; }, say = (text) => { const place = $('rhythm'), sky = TOLD.includes(scene.tab) && text ? Tunnel.weather.words(Tunnel.sky) : ''; if (scene.rhythm) return; if (sky) text += `. ${sky[0].toUpperCase()}${sky.slice(1)}`; place.hidden = !text; if (text && place.textContent !== text) place.textContent = text; };
  function play(on) { running = on; controls.running(on); }

  /* Node values between two steps, so every frame moves by the same amount. */
  function mixed(a, b, f) {
    const n = a.x.length; if (!blend.X || blend.X.length !== n) blend = { X: new Float32Array(n), Y: new Float32Array(n), U: new Float32Array(n), V: new Float32Array(n) };
    const { X, Y, U, V } = blend; for (let i = 0; i < n; i++) { X[i] = a.x[i] + f * (b.x[i] - a.x[i]); Y[i] = a.y[i] + f * (b.y[i] - a.y[i]); U[i] = a.u[i] + f * (b.u[i] - a.u[i]); V[i] = a.v[i] + f * (b.v[i] - a.v[i]); }
    return blend;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const seconds = Math.min(0.05, (now - last) / 1000); last = now; if (scene.solid) { if (!stage) return; stage.frame(seconds, Tunnel.pace.take(seconds, running)); equation.frame(seconds, controls.layers.equation, now); chart.draw(); say(stage.told); if (now - spokenAt > 6000) { spokenAt = now; $('spoken').textContent = stage.words(); } Tunnel.tools?.frame(now); return; }
    view.resize();
    if (!wait.length) return;
    const { air, on } = Tunnel.pace.take(seconds, running); let passed = 0;
    if (on && wait.length > 1) { const before = clock; clock = Math.min(clock + air * STEPS_PER_SECOND, wait.length - 1); passed = clock - before; }
    while (clock >= 1 && wait.length > 1) { clock -= 1; view.release(wait.shift()); const { step, lift, drag, terms, thicker } = wait[0]; if (controls.layers.equation) equation.take(terms, thicker, scene.unit); if (step) { chart.add(lift, drag); if (scene.rhythm) rhythm.add(step, lift, wait[0].now); } }
    if (on || wait.length < 2) while (wait.length + asked < AHEAD) { asked++; send({ type: 'steps', count: 1 }); }
    if (running && now > idle && wait.length > AHEAD - 2) { idle = now + 700; send({ type: 'ahead' }); }

    const a = wait[0], next = wait[1] || a, same = next.mesh === a.mesh, b = same ? next : a, f = same ? clock : 0;
    if (a.mesh !== shownMesh) {
      shownMesh = a.mesh; const mesh = meshes.get(a.mesh); view.useMesh(mesh.triangles); mesh.locator = new Tunnel.Locator(mesh.triangles, a.x.length); for (const id of meshes.keys()) if (id < a.mesh) meshes.delete(id);
    }
    const { X, Y, U, V } = mixed(a, b, f), locator = meshes.get(a.mesh).locator; locator.move(X, Y); tracers.use(locator, U, V);
    const { layers } = controls, flow = passed * Tunnel.STEP;
    const values = {}; for (const key in a.now) values[key] = a.now[key] + clock * (next.now[key] - a.now[key]);
    if (span) { span.frame({ seconds, flow, a, b, f, mesh: meshes.get(a.mesh), U, V, values }); finish(values, a, now, seconds); return; }
    view.clear(); view.drawField(a, b, f, { colour: controls.colour, mesh: layers.mesh });
    if (layers.velocity) tracers.showVelocity(X, Y);
    if (layers.smoke) tracers.driftSmoke(flow); else tracers.smoke.length = 0;
    tracers.nose = scene.nose?.(values); if (layers.arrows) tracers.driftArrows(flow);
    view.drawShapes(scene.shapes(values), scene.marks?.(values), scene.extras?.(values)); finish(values, a, now, seconds);
  }
  /* What both drawings share: slider labels, the equation, the chart and the words. */
  function finish(values, a, now, seconds) {
    for (const { key } of scene.dials) controls.paint(key, values[key]);
    equation.frame(seconds, controls.layers.equation, now); chart.draw(); if (scene.facts && now > factsAt) { factsAt = now + 400; say(chart.lift.length > steadyFrom + LEAST ? scene.facts(values, { lift: recent(chart.lift), drag: recent(chart.drag) }) : ''); }
    if (now - spokenAt > 6000 && a.step) { spokenAt = now; $('spoken').textContent = `${scene.lines[0]} ${Tunnel.format(a.lift)}, ${scene.lines[1].toLowerCase()} ${Tunnel.format(a.drag)}`; }
    Tunnel.tools?.frame(now);
  }

  Tunnel.pace.begin(play, () => running); $('run').addEventListener('click', () => play(!running)); $('reset').addEventListener('click', () => { (stage || span)?.look(); if (!stage || stage.receive) { send({ type: 'reset' }); asked = 0; rhythm.clear(); } play(true); });
  /* Drag to look around, wheel or pinch to zoom, double-click to go back. */
  const surface = $('wing'), fingers = new Map(), STILL = 6; let spread = 0, press = null; /* a press that moves less than this many pixels is not a drag */
  const zoomAt = (px, py, factor) => { if (scene.solid || span) { (stage || span)?.zoom(factor); return; } const [x, y] = view.toAir(px, py); view.centre = { ...view.held }; view.moved = true; view.zoom = Math.min(12, view.zoom * factor); view.resize(); const [x2, y2] = view.toAir(px, py); view.centre = { x: view.held.x + x - x2, y: view.held.y + y - y2 }; view.resize(); };
  surface.addEventListener('pointerdown', (e) => { surface.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); surface.classList.add('dragging'); spread = 0; press = fingers.size === 1 ? [e.clientX, e.clientY] : null; });
  surface.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId); if (!was) return; if (press) { if (Math.hypot(e.clientX - press[0], e.clientY - press[1]) < STILL) return; press = null; } fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 1 && (scene.solid || span)) { (stage || span)?.orbit(e.clientX - was[0], e.clientY - was[1]); return; }
    if (fingers.size === 1) { view.centre = { x: view.held.x - (e.clientX - was[0]) / view.scale, y: view.held.y + (e.clientY - was[1]) / view.scale }; view.moved = true; return; }
    const [p, q] = [...fingers.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (spread) zoomAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, d / spread); spread = d;
  });
  for (const type of ['pointerup', 'pointercancel']) surface.addEventListener(type, (e) => { if (press && type === 'pointerup' && Tunnel.tools?.picking && !scene.solid && !span) Tunnel.tools.pick(view.toAir(e.clientX, e.clientY)); press = null; fingers.delete(e.pointerId); spread = 0; if (!fingers.size) surface.classList.remove('dragging'); });
  surface.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  surface.addEventListener('dblclick', () => { if (scene.solid || span) (stage || span)?.look(); else look(); });
  addEventListener('hashchange', () => go(location.hash.slice(1)));

  /* What the Tools panel may look at, and the one thing it may ask for: other weather. */
  Tunnel.now = () => ({ name, scene, view, tracers, chart, stage, span, detail, controls, equation, a: wait[0], triangles: meshes.get(wait[0]?.mesh)?.triangles, locator: meshes.get(wait[0]?.mesh)?.locator, room: view.room, settled: stage?.settled ?? steadyFrom, average: stage?.mean, nodes: scene.tab === 'vehicles' ? stage?.peek().boxes : wait[0]?.x.length, air: (sky) => { send({ type: 'set', values: { sky } }); steadyFrom = Math.max(steadyFrom, chart.lift.length + SETTLING); stage?.weather?.(); stage?.show?.(); stage?.learn && scene.tab === 'aeroplane' && stage.learn(); if (!running) play(true); } });
  Tunnel.peek = () => ({ waiting: wait.length, asked, clock, step: wait[0]?.step, lift: wait[0]?.lift, drag: wait[0]?.drag, scene: name, ...wait[0]?.now, plane: scene.tab === 'aeroplane' ? stage?.peek() : undefined, equation: equation.peek(), rhythm: rhythm.value, nodes: wait[0]?.x.length, arrows: tracers.arrows.map((p) => [p.id, p.x, p.y]), get lengths() { return tracers.lengths(); }, box: scene.solid ? null : tracers.bounds(), span: span?.peek(), room: view.room, seen: scene.solid ? null : [...view.toAir(0, view.height), ...view.toAir(view.width, 0)], running, ...(scene.tab === 'vehicles' ? stage?.peek() : {}) });
  Tunnel.tools?.begin(); controls.running(running); go(Tunnel.SCENES[location.hash.slice(1)] ? location.hash.slice(1) : 'wing'); requestAnimationFrame(frame);
})();
