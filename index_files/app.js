/* Ties the solver, tracers, recorder and panel together and runs the clock. */
(function (root) {
  const { Solver, Tracers, Recorder, Panel, experiments, GRID, sampleField, geometry, calm, AVERAGE } = root.Tunnel;
  const $ = (id) => document.getElementById(id);
  const FINE = 1.5, STEPS_PER_SECOND = 1500, MOVE_CHUNK = 8, SLOW_FRAMES = 3.5, ARROW_PIXELS = 17, WAKE_TRIM = 48;
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const GLASS = "#0f2b2c", COOL = "#8fd0f0", WARM = "#ff8a5c", MID = "#2f8a78", FAST = "#f3e58f", IVORY = "#efe9cf";
  const MODES = {
    none: { mode: 0 },
    vorticity: { mode: 1, name: "Vorticity, plus is anticlockwise", signed: true, unit: (s, e) => (e.length * s.k) / s.solver.speed },
    pressure: { mode: 2, name: "Pressure coefficient", signed: true, unit: () => 1 },
    speed: { mode: 3, name: "Speed, times the wind", signed: false, unit: () => 1 },
  };

  const state = { k: 1, running: true, field: "vorticity", overlays: { arrows: true, smoke: true, tufts: false, grid: false }, maxSteps: 40, frame: 1000 / 60, owed: 0, field2d: null, last: 0, drag: null };
  const overlay = $("overlay"), air = $("air"), ctx = overlay.getContext("2d");
  let panel;

  const moving = () => state.experiment.dials.some((d) => d.rate && state.actual[d.id] !== state.target[d.id]);

  /** Pour a fresh, uniform flow round the current model. */
  function startFlow(resize) {
    const e = state.experiment, s = state.solver;
    const viscosity = (e.speed * e.length * state.k) / state.target.re;
    if (resize) s.configure({ width: GRID.width * state.k, height: GRID.height * state.k, speed: e.speed, viscosity, eddy: e.eddy });
    s.viscosity = viscosity;
    state.actual = { ...state.target };
    s.setModel(e.model(state.actual, zeroRates(), state.k));
    s.reset();
    s.speed = e.speed;
    state.field2d = null;
    if (!state.tracers || resize) state.tracers = new Tracers(s.width, s.height, e.speed); else state.tracers.clear();
    state.recorder.clear();
    state.seenSteps = 0;
  }

  const zeroRates = () => Object.fromEntries(state.experiment.dials.map((d) => [d.id, 0]));

  function choose(id) {
    state.experiment = experiments.find((x) => x.id === id) || experiments[0];
    state.target = Object.fromEntries(state.experiment.dials.map((d) => [d.id, d.start]));
    panel.show(state.experiment, state.target);
    history.replaceState(null, "", `#${state.experiment.id}`);
    startFlow(true);
    layout();
    showScale();
  }

  function setDial(id, value) {
    state.target[id] = value;
    if (id === "re") {
      const e = state.experiment;
      state.actual.re = value;
      state.solver.viscosity = (e.speed * e.length * state.k) / value;
    }
    state.recorder.changed();
  }

  function setField(id) { state.field = id; panel.fields[id].checked = true; showScale(); }

  function showScale() {
    const m = MODES[state.field], top = state.experiment.range[state.field];
    if (!m.mode) return panel.setScale(null);
    if (m.signed) panel.setScale(m.name, [top, top / 2, 0, -top / 2, -top], `linear-gradient(${WARM}, ${GLASS} 50%, ${COOL})`);
    else panel.setScale(m.name, [top, top / 2, 0], `linear-gradient(${FAST}, ${MID} 50%, ${GLASS})`);
  }

  /** Advance `steps`, moving the model a little every few steps while a control is catching up. */
  function simulate(steps) {
    const s = state.solver, e = state.experiment;
    for (let done = 0; done < steps;) {
      if (!moving()) {
        if (state.wasMoving) { s.setModel(e.model(state.actual, zeroRates(), state.k)); state.wasMoving = false; }
        return s.advance(steps - done);
      }
      const n = Math.min(MOVE_CHUNK, steps - done), rates = zeroRates();
      for (const d of e.dials) {
        if (!d.rate) continue;
        const limit = (d.rate / (STEPS_PER_SECOND * state.k)) * n, gap = state.target[d.id] - state.actual[d.id];
        const change = Math.max(-limit, Math.min(limit, gap));
        rates[d.id] = change / n;
        state.actual[d.id] = Math.abs(gap) <= limit ? state.target[d.id] : state.actual[d.id] + change;
      }
      s.setModel(e.model(state.actual, rates, state.k));
      s.advance(n);
      state.wasMoving = true;
      state.recorder.changed();
      done += n;
    }
  }

  function receive(result) {
    const e = state.experiment, length = e.length * state.k;
    if (!result.force.every(Number.isFinite)) return recover();
    state.field2d = result.field;
    const gained = result.steps - state.seenSteps;
    state.seenSteps = result.steps;
    if (gained <= 0) return undefined;
    const coefficients = Array.from(result.force, (f) => (2 * f) / (e.speed * e.speed * length));
    state.recorder.push((result.steps * e.speed) / length, e.pens.map((p) => p.of(coefficients)));
    return undefined;
  }

  /** The solver has gone unstable: say so and start the flow again. */
  function recover() {
    startFlow(false);
    $("probe").textContent = "The flow became too violent for this grid, so it was restarted.";
    state.noticeUntil = performance.now() + 6000;
  }

  function layout() {
    const box = $("window").getBoundingClientRect(), ratio = Math.min(devicePixelRatio || 1, 2);
    for (const c of [air, overlay]) { c.width = Math.max(1, Math.round(box.width * ratio)); c.height = Math.max(1, Math.round(box.height * ratio)); }
    const W = (GRID.width - WAKE_TRIM) * state.k, H = GRID.height * state.k;
    const cells = Math.min(W / box.width, H / box.height), [fx, fy] = state.experiment.focus;
    const width = cells * box.width, height = cells * box.height;
    const clamp = (v, max) => Math.max(0, Math.min(max, v));
    state.view = { x: clamp(fx * state.k - width / 2, W - width), y: clamp(fy * state.k - height / 2, H - height), width, height };
    state.px = 1 / cells;
    state.ratio = ratio;
    state.box = box;
    state.dirty = true;
  }

  const toX = (x) => (x - state.view.x + 0.5) * state.px;
  const toY = (y) => state.box.height - (y - state.view.y + 0.5) * state.px;
  const cellAt = (ev) => {
    const b = overlay.getBoundingClientRect();
    return [state.view.x + (ev.clientX - b.left) / state.px - 0.5, state.view.y + (b.height - ev.clientY + b.top) / state.px - 0.5];
  };

  function drawAir() {
    const m = MODES[state.field], e = state.experiment;
    state.solver.paint({
      view: state.view, mode: m.mode, scale: m.mode ? m.unit(state, e) / e.range[state.field] : 0,
      colours: { uBack: hex(GLASS), uLow: hex(COOL), uHigh: hex(m.mode === 3 ? FAST : WARM), uMid: hex(MID), uModel: hex(IVORY) },
    });
  }

  function drawOverlay() {
    ctx.setTransform(state.ratio, 0, 0, state.ratio, 0, 0);
    ctx.clearRect(0, 0, state.box.width, state.box.height);
    const { smoke, arrows, tufts, grid } = state.overlays;
    if (grid) drawGrid();
    if (state.field2d) {
      if (smoke) state.tracers.drawSmoke(ctx, toX, toY, Math.max(1.2, state.px * state.k * 0.9), arrows ? 0.38 : 0.75);
      if (arrows) state.tracers.drawArrows(ctx, state.field2d, toX, toY, ARROW_PIXELS);
      if (tufts) state.tracers.drawTufts(ctx, state.field2d, toX, toY, 24 * state.k);
    }
    if (state.experiment.pivot) drawProtractor();
  }

  function drawGrid() {
    ctx.strokeStyle = "rgba(143,208,240,.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    const { x, y, width, height } = state.view;
    for (let i = Math.ceil(x / 8) * 8; i < x + width; i += 8) { ctx.moveTo(toX(i), 0); ctx.lineTo(toX(i), state.box.height); }
    for (let j = Math.ceil(y / 8) * 8; j < y + height; j += 8) { ctx.moveTo(0, toY(j)); ctx.lineTo(state.box.width, toY(j)); }
    ctx.stroke();
  }

  /** Engraved arc ahead of the nose, with a pointer at the wing's true angle. */
  function drawProtractor() {
    const e = state.experiment, cx = toX(e.pivot[0] * state.k), cy = toY(e.pivot[1] * state.k), r = e.chord * 0.42 * state.k * state.px;
    const dial = e.dials[0], at = (deg, radius) => [cx - radius * Math.cos((deg * Math.PI) / 180), cy - radius * Math.sin((deg * Math.PI) / 180)];
    ctx.strokeStyle = ctx.fillStyle = "#ffc35c";
    ctx.font = "12px B612, Verdana, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let deg = dial.min; deg <= dial.max; deg += 5) {
      const long = deg % 10 === 0;
      ctx.moveTo(...at(deg, r));
      ctx.lineTo(...at(deg, r + (long ? 12 : 7)));
      if (long) ctx.fillText(String(deg).replace("-", "\u2212"), ...at(deg, r + 18));
    }
    ctx.stroke();
    const tip = at(state.actual.angle, r - 2), left = at(state.actual.angle - 2.2, r - 13), right = at(state.actual.angle + 2.2, r - 13);
    ctx.beginPath(); ctx.moveTo(...tip); ctx.lineTo(...left); ctx.lineTo(...right); ctx.fill();
  }

  /** What the pointer is over: wing, flap, rear cylinder or nothing. */
  function partAt([x, y]) {
    const e = state.experiment, k = state.k, reach = 14 / state.px;
    if (e.pivot) {
      const [px, py] = geometry.pitch([x, y], e.pivot.map((v) => v * k), -state.actual.angle);
      const along = (px - e.pivot[0] * k) / (e.chord * k) + 0.25, off = Math.abs(py - e.pivot[1] * k);
      if (along < -0.05 || along > 1.08 || off > (along > geometry.HINGE ? 0.25 : 0.12) * e.chord * k + reach) return null;
      return along > geometry.HINGE ? "flap" : "angle";
    }
    if (e.front) return Math.hypot(x - (e.front[0] + state.actual.gap * e.length) * k, y - e.front[1] * k) < e.radius * k + reach ? "gap" : null;
    return null;
  }

  function dragTo(point) {
    const e = state.experiment, d = state.drag, dial = e.dials.find((x) => x.id === d.part);
    let value;
    if (d.part === "gap") value = d.value + (point[0] - d.point[0]) / (e.length * state.k);
    else {
      const centre = d.part === "angle" ? e.pivot.map((v) => v * state.k) : e.model(state.actual, zeroRates(), state.k).hinge;
      const bearing = (p) => Math.atan2(p[1] - centre[1], p[0] - centre[0]);
      let turn = bearing(d.point) - bearing(point);
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      value = d.value + (turn * 180) / Math.PI;
    }
    setDial(d.part, Math.max(dial.min, Math.min(dial.max, Math.round(value / dial.step) * dial.step)));
  }

  function listen() {
    overlay.addEventListener("pointerdown", (ev) => {
      const point = cellAt(ev), part = partAt(point);
      state.pointer = point;
      if (!part) return;
      ev.preventDefault();
      overlay.setPointerCapture(ev.pointerId);
      state.drag = { part, point, value: state.target[part] };
      overlay.classList.add("grabbing");
    });
    overlay.addEventListener("pointermove", (ev) => {
      state.pointer = cellAt(ev);
      if (state.drag) dragTo(state.pointer);
      else overlay.classList.toggle("grab", Boolean(partAt(state.pointer)));
    });
    for (const type of ["pointerup", "pointercancel"]) overlay.addEventListener(type, () => { state.drag = null; overlay.classList.remove("grabbing"); });
    overlay.addEventListener("pointerleave", () => { state.pointer = null; });
    overlay.addEventListener("touchmove", (ev) => { if (state.drag) ev.preventDefault(); }, { passive: false });
    air.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
      state.dead = true;
      panel.fault("The graphics card stopped the tunnel. Reload the page to start it again.", "Reload", () => location.reload());
    });
    new ResizeObserver(layout).observe($("window"));
  }

  function probe(now) {
    if (now < (state.noticeUntil || 0)) return;
    const p = state.pointer, f = state.field2d;
    let text = "";
    if (p && f) {
      const v = sampleField(f, p[0], p[1], new Float32Array(4)), u = state.experiment.speed;
      if (v[3] > 0) text = `Here: ${(Math.hypot(v[1], v[2]) / u).toFixed(2)} times the wind, pressure ${((2 * v[0]) / (3 * u * u)).toFixed(2).replace("-", "\u2212")}`;
    }
    if ($("probe").textContent !== text) $("probe").textContent = text;
  }

  function tick(now) {
    if (state.dead) return;
    requestAnimationFrame(tick);
    const s = state.solver, elapsed = Math.min(now - state.last, 100), result = s.collect();
    state.last = now;
    state.frame += (elapsed - state.frame) * 0.1;
    if (result) {
      const late = (now - state.sent) / state.frame > SLOW_FRAMES;
      state.maxSteps = Math.max(2, Math.min(90, state.maxSteps * (late ? 0.93 : 1.01)));
      receive(result);
    }
    if (state.running) {
      /* the same number of steps every frame, so the air and everything it carries moves evenly */
      state.owed += Math.min(state.maxSteps, (state.frame / 1000) * STEPS_PER_SECOND * state.k);
      const steps = Math.floor(state.owed);
      state.owed -= steps;
      simulate(steps);
      if (state.field2d) state.tracers.advance(state.field2d, steps, state.overlays);
    }
    if (!s.pending && (state.running || state.dirty)) {
      state.sent = now;
      state.dirty = false;
      s.request();
    }
    drawAir();
    drawOverlay();
    panel.updateDials(state.target, state.actual);
    state.recorder.draw(panel.palette, state.experiment.lengthName);
    if (!state.readAt || now - state.readAt > 120) { state.readAt = now; panel.updateReadouts(state.recorder.summary(state.experiment.rhythmPen), state.experiment, AVERAGE); }
    probe(now);
  }

  function setRunning(on) { state.running = on; state.last = performance.now(); panel.setRunning(on); }

  function boot() {
    state.recorder = new Recorder($("chart"));
    panel = new Panel(experiments, {
      choose, dial: setDial, field: setField,
      overlay: (id, on) => { state.overlays[id] = on; },
      run: () => setRunning(!state.running),
      restart: () => { startFlow(false); setRunning(true); },
      fine: (on) => { state.k = on ? FINE : 1; startFlow(true); layout(); },
      trial: (trial) => { Object.entries(trial.set).forEach(([id, v]) => setDial(id, v)); if (trial.show) setField(trial.show); if (!state.running) setRunning(true); },
    });
    Object.entries(state.overlays).forEach(([id, on]) => { panel.overlays[id].checked = on; });
    state.experiment = experiments[0];
    try {
      state.solver = new Solver(air);
    } catch (error) {
      console.error(error);
      state.target = Object.fromEntries(experiments[0].dials.map((d) => [d.id, d.start]));
      panel.show(experiments[0], state.target);
      panel.fault("This browser or graphics card cannot run the tunnel. It needs WebGL 2 with floating point textures. Try a current version of Chrome, Edge, Firefox or Safari with hardware acceleration on.");
      return;
    }
    panel.fields[state.field].checked = true;
    choose(location.hash.slice(1));
    listen();
    setRunning(!calm.matches);
    requestAnimationFrame(tick);
  }

  root.Tunnel.state = state;
  boot();
})(window);
