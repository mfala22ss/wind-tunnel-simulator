/* Ties it together: the engine computes steps ahead of time, the page plays them back evenly at the screen's own rate. */
(function () {
  const STEPS_PER_SECOND = 36, AHEAD = 7, FINE = 1.35;
  const $ = (id) => document.getElementById(id), wait = [], meshes = new Map();
  let view, tracers, asked = 0, clock = 0, last = 0, running = !matchMedia('(prefers-reduced-motion: reduce)').matches, spokenAt = 0, idle = 0, blend = {}, shownMesh = null;
  let scene, name, detail = 1, plane = null, awaiting = false; /* awaiting: ignore steps of the scene just left */

  try { view = new Tunnel.View($('air'), $('wing')); } catch (error) { console.error(error); $('notice').hidden = false; $('notice').textContent = 'This page needs WebGL 2, which this browser has switched off or does not support.'; return; }
  tracers = new Tunnel.Tracers(view);
  const chart = new Tunnel.Chart($('chart')), controls = new Tunnel.Controls(change, go), rhythm = new Tunnel.Rhythm($('rhythm')), send = Tunnel.connect(receive);

  function receive(message) {
    if (message.type === 'mesh') meshes.set(message.id, { triangles: message.triangles });
    if (message.type === 'trouble') controls.notice('The flow became unstable and was started again.'), setTimeout(() => controls.notice(''), 4000);
    if (message.type !== 'state' || message.scene !== name || (awaiting && message.step > 0)) return;
    awaiting = false;
    if (message.step === 0) { wait.splice(0).forEach((s) => view.release(s)); clock = 0; asked = 0; chart.clear(); for (const id of meshes.keys()) if (id < message.mesh) meshes.delete(id); }
    else asked--;
    view.upload(message); wait.push(message);
  }
  function restart() { send({ type: 'start', scene: name, values: { ...controls.values }, detail }); asked = 0; }
  /* Opens a scene: the page is laid out at once and the solver starts from still air. */
  function go(next) {
    if (!Tunnel.SCENES[next] || next === name) return;
    name = next; scene = Tunnel.SCENES[name]; controls.use(name); try { history.replaceState(null, '', '#' + name); } catch { /* not allowed in some frames */ }
    wait.splice(0).forEach((s) => view.release(s)); clock = 0; chart.clear(); chart.draw(); rhythm.clear(); controls.notice(''); $('spoken').textContent = '';
    $('solid').hidden = !scene.solid; $('air').hidden = !!scene.solid; $('air').setAttribute('aria-label', `${scene.title}, with air shown as moving arrows`);
    look(); view.resize(); view.clear(); view.drawShapes(scene.solid ? [] : scene.shapes(controls.values));
    if (scene.solid) { awaiting = true; try { plane ||= new Tunnel.PlaneApp($('solid'), controls); plane.enter(); } catch (error) { console.error(error); controls.notice('The aeroplane could not be drawn in this browser.'); } return; }
    view.strength = { vorticity: scene.vorticity, pressure: scene.pressure }; tracers.clear(); tracers.limits = scene.limits || null; tracers.smokeAt = scene.smokeAt; awaiting = true; restart();
  }
  const look = () => { view.zoom = 1; view.moved = false; view.centre = { x: 1.745, y: 0 }; };
  function change(what) {
    if (what.fine !== undefined) { detail = what.fine ? FINE : 1; restart(); return; }
    if (what.values) { rhythm.clear(); if (!scene.solid) send({ type: 'set', values: what.values }); }
    if (!what.layers && !running) play(true);
  }
  function play(on) { running = on; controls.running(on); }

  /* Node values between two steps, so every frame moves by the same amount. */
  function mixed(a, b, f) {
    const n = a.x.length; if (!blend.X || blend.X.length !== n) blend = { X: new Float32Array(n), Y: new Float32Array(n), U: new Float32Array(n), V: new Float32Array(n) };
    const { X, Y, U, V } = blend; for (let i = 0; i < n; i++) { X[i] = a.x[i] + f * (b.x[i] - a.x[i]); Y[i] = a.y[i] + f * (b.y[i] - a.y[i]); U[i] = a.u[i] + f * (b.u[i] - a.u[i]); V[i] = a.v[i] + f * (b.v[i] - a.v[i]); }
    return blend;
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const seconds = Math.min(0.05, (now - last) / 1000); last = now; if (scene.solid) { plane?.frame(seconds, running); if (plane && now - spokenAt > 6000) { spokenAt = now; $('spoken').textContent = plane.words(); } return; }
    view.resize();
    if (!wait.length) return;
    let passed = 0;
    if (running && wait.length > 1) { const before = clock; clock = Math.min(clock + seconds * STEPS_PER_SECOND, wait.length - 1); passed = clock - before; }
    while (clock >= 1 && wait.length > 1) { clock -= 1; view.release(wait.shift()); const { step, lift, drag } = wait[0]; if (step) { chart.add(lift, drag); if (scene.rhythm) rhythm.add(step, lift, wait[0].now); } }
    if (running || wait.length < 2) while (wait.length + asked < AHEAD) { asked++; send({ type: 'steps', count: 1 }); }
    if (running && now > idle && wait.length > AHEAD - 2) { idle = now + 700; send({ type: 'ahead' }); }

    const a = wait[0], next = wait[1] || a, same = next.mesh === a.mesh, b = same ? next : a, f = same ? clock : 0;
    if (a.mesh !== shownMesh) {
      shownMesh = a.mesh; const mesh = meshes.get(a.mesh); view.useMesh(mesh.triangles); mesh.locator = new Tunnel.Locator(mesh.triangles, a.x.length); for (const id of meshes.keys()) if (id < a.mesh) meshes.delete(id);
    }
    const { X, Y, U, V } = mixed(a, b, f), locator = meshes.get(a.mesh).locator; locator.move(X, Y); tracers.use(locator, U, V);
    const { layers } = controls, flow = passed * Tunnel.STEP;
    view.clear(); view.drawField(a, b, f, { colour: controls.colour, mesh: layers.mesh });
    if (layers.velocity) tracers.showVelocity(X, Y);
    if (layers.smoke) tracers.driftSmoke(flow); else tracers.smoke.length = 0;
    const values = {}; for (const key in a.now) values[key] = a.now[key] + clock * (next.now[key] - a.now[key]);
    tracers.nose = scene.nose?.(values); if (layers.arrows) tracers.driftArrows(flow);
    view.drawShapes(scene.shapes(values), scene.marks?.(values)); for (const { key } of scene.dials) controls.paint(key, values[key]);
    if (scene.side === 'chart') chart.draw();
    if (scene.side === 'chart' && now - spokenAt > 6000 && a.step) { spokenAt = now; $('spoken').textContent = `Lift ${Tunnel.format(a.lift)}, drag ${Tunnel.format(a.drag)}`; }
  }

  $('run').addEventListener('click', () => play(!running)); $('reset').addEventListener('click', () => { if (scene.solid) plane?.look(); else { send({ type: 'reset' }); asked = 0; rhythm.clear(); } play(true); });
  /* Drag to look around, wheel or pinch to zoom, double-click to go back. */
  const surface = $('wing'), fingers = new Map(); let spread = 0;
  const zoomAt = (px, py, factor) => { if (scene.solid) { plane?.zoom(factor); return; } const [x, y] = view.toAir(px, py); view.centre = { ...view.middle }; view.moved = true; view.zoom = Math.max(0.35, Math.min(12, view.zoom * factor)); view.resize(); const [x2, y2] = view.toAir(px, py); view.centre.x += x - x2; view.centre.y += y - y2; };
  surface.addEventListener('pointerdown', (e) => { surface.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); surface.classList.add('dragging'); spread = 0; });
  surface.addEventListener('pointermove', (e) => {
    const was = fingers.get(e.pointerId); if (!was) return; fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size === 1 && scene.solid) { plane?.orbit(e.clientX - was[0], e.clientY - was[1]); return; }
    if (fingers.size === 1) { view.centre = { x: view.middle.x - (e.clientX - was[0]) / view.scale, y: view.middle.y + (e.clientY - was[1]) / view.scale }; view.moved = true; return; }
    const [p, q] = [...fingers.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (spread) zoomAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, d / spread); spread = d;
  });
  for (const type of ['pointerup', 'pointercancel']) surface.addEventListener(type, (e) => { fingers.delete(e.pointerId); spread = 0; if (!fingers.size) surface.classList.remove('dragging'); });
  surface.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
  surface.addEventListener('dblclick', () => { if (scene.solid) plane?.look(); else look(); });
  addEventListener('hashchange', () => go(location.hash.slice(1)));

  Tunnel.peek = () => ({ waiting: wait.length, asked, clock, step: wait[0]?.step, lift: wait[0]?.lift, drag: wait[0]?.drag, scene: name, ...wait[0]?.now, plane: scene.solid ? plane?.peek() : undefined, rhythm: rhythm.value, nodes: wait[0]?.x.length, arrows: tracers.arrows.map((p) => [p.id, p.x, p.y]), get lengths() { return tracers.lengths(); }, box: scene.solid ? null : tracers.bounds(), running });
  controls.running(running); go(Tunnel.SCENES[location.hash.slice(1)] ? location.hash.slice(1) : 'wing'); requestAnimationFrame(frame);
})();
