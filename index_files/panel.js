/* Builds the controls, readouts and lesson. Springs move controls and panels only, never the numbers. */
(function (root) {
  const motion = root.Motion;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (id) => document.getElementById(id);

  function spring(node, frames, options) {
    if (!motion || calm.matches) return null;
    return motion.animate(node, frames, { type: "spring", stiffness: 420, damping: 30, ...options });
  }

  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  }

  const FIELDS = [["none", "Nothing"], ["vorticity", "Vorticity"], ["pressure", "Pressure"], ["speed", "Speed"]];
  const OVERLAYS = [["arrows", "Arrows"], ["smoke", "Smoke"], ["tufts", "Yarn tufts"], ["grid", "Solver grid"]];

  function formatDial(dial, value) {
    const digits = dial.step < 1 ? 1 : 0;
    const text = value.toFixed(digits).replace("-", "\u2212");
    return dial.unit.startsWith("×") ? `${text} ${dial.unit}` : text + dial.unit;
  }

  class Panel {
    /** handlers: choose, dial, field, overlay, run, restart, fine, trial, resize */
    constructor(experiments, handlers) {
      this.experiments = experiments;
      this.handlers = handlers;
      this.buildTabs();
      this.buildSwitches();
      $("run").onclick = () => handlers.run();
      $("restart").onclick = () => handlers.restart();
      $("fine").onchange = (e) => handlers.fine(e.target.checked);
      $("lesson-toggle").onclick = () => this.toggleLesson();
      $("lights").onclick = () => this.setLights(document.documentElement.dataset.lights !== "down");
      const given = document.documentElement.dataset.theme;
      this.setLights(given ? given === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
      document.querySelectorAll(".push").forEach((b) => {
        b.addEventListener("pointerdown", () => spring(b, { y: 3, scale: 0.98 }, { stiffness: 900 }));
        for (const type of ["pointerup", "pointerleave"]) b.addEventListener(type, () => spring(b, { y: 0, scale: 1 }, { damping: 14 }));
      });
      addEventListener("resize", () => this.movePlate(false));
      document.fonts.ready.then(() => this.movePlate(false));
    }

    buildTabs() {
      this.tabs = this.experiments.map((x) => el("button", { type: "button", textContent: x.name, onclick: () => this.handlers.choose(x.id) }));
      document.querySelector(".models").append(...this.tabs);
    }

    buildSwitches() {
      this.fields = {};
      this.overlays = {};
      for (const [id, name] of FIELDS) {
        this.fields[id] = el("input", { type: "radio", name: "field", value: id, onchange: () => this.handlers.field(id) });
        $("fields").append(el("label", { className: "switch" }, this.fields[id], el("span", { className: "lever lever-round" }), name));
      }
      for (const [id, name] of OVERLAYS) {
        this.overlays[id] = el("input", { type: "checkbox", onchange: (e) => this.handlers.overlay(id, e.target.checked) });
        $("overlays").append(el("label", { className: "switch" }, this.overlays[id], el("span", { className: "lever" }), name));
      }
    }

    movePlate(animated = true) {
      const tab = this.tabs[this.current], plate = document.querySelector(".models-plate");
      if (!tab) return;
      const place = { x: tab.offsetLeft, width: tab.offsetWidth };
      if (animated && spring(plate, { x: place.x, width: `${place.width}px` })) return;
      if (motion) motion.animate(plate, { x: place.x, width: `${place.width}px` }, { duration: 0 });
      else Object.assign(plate.style, { transform: `translateX(${place.x}px)`, width: `${place.width}px` });
    }

    show(experiment, targets) {
      const first = this.current === undefined;
      this.current = this.experiments.indexOf(experiment);
      this.tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", i === this.current));
      this.movePlate(!first);
      this.dials = {};
      const nodes = experiment.dials.map((dial) => {
        const input = el("input", { type: "range", id: `dial-${dial.id}`, min: dial.min, max: dial.max, step: dial.step, value: targets[dial.id] });
        const output = el("output");
        output.htmlFor = input.id;
        input.oninput = () => this.handlers.dial(dial.id, Number(input.value));
        this.dials[dial.id] = { dial, input, output };
        const label = el("label", { textContent: dial.name });
        label.htmlFor = input.id;
        return el("div", { className: "dial" }, el("div", { className: "dial-head" }, label, output), input, ...(dial.note ? [el("p", { textContent: dial.note })] : []));
      });
      $("dials").replaceChildren(...nodes);
      if (!first) nodes.forEach((node, i) => spring(node, { x: [-14, 0] }, { delay: i * 0.05 }));
      $("hint").textContent = experiment.hint;
      this.buildReadouts(experiment);
      this.buildLesson(experiment);
    }

    updateDials(targets, actual) {
      for (const [id, { dial, input, output }] of Object.entries(this.dials)) {
        if (Number(input.value) !== targets[id]) input.value = targets[id];
        input.style.setProperty("--at", `${((targets[id] - dial.min) / (dial.max - dial.min)) * 100}%`);
        const moving = Math.abs(targets[id] - actual[id]) > dial.step / 2;
        const text = formatDial(dial, targets[id]);
        input.setAttribute("aria-valuetext", text);
        const html = moving ? `${text} <small>now ${formatDial(dial, actual[id])}</small>` : text;
        if (output.dataset.html !== html) { output.dataset.html = html; output.innerHTML = html; }
      }
    }

    buildReadouts(experiment) {
      this.pens = experiment.pens.map((pen, k) => {
        const now = el("span", { className: "pen-now", textContent: "0.00" }), mean = el("small");
        const node = el("div", { className: "pen" }, el("span", { className: "pen-name", textContent: pen.name }), now, mean);
        node.style.setProperty("--pen", k ? "var(--drag)" : "var(--lift)");
        return { node, now, mean };
      });
      this.rhythm = el("p", { className: "rhythm" });
      $("readouts").replaceChildren(...this.pens.map((p) => p.node), this.rhythm);
    }

    updateReadouts(summary, experiment, average) {
      const number = (v) => v.toFixed(2).replace("-", "\u2212");
      this.pens.forEach((pen, k) => {
        if (summary.now[k] === undefined) return;
        pen.now.textContent = number(summary.now[k]);
        pen.mean.textContent = summary.mean[k] === null
          ? `Average in ${Math.ceil(summary.wait)} more ${experiment.lengthName}`
          : `Average ${number(summary.mean[k])} over the last ${average} ${experiment.lengthName}`;
      });
      this.rhythm.textContent = summary.beat ? `Swirl rhythm: Strouhal number ${summary.beat.toFixed(3)}` : "";
    }

    buildLesson(experiment) {
      const { title, body, trials } = experiment.lesson;
      $("lesson-page").replaceChildren(
        el("h2", { textContent: title }), ...body.map((t) => el("p", { textContent: t })),
        el("h3", { textContent: "Try this" }),
        ...trials.map((trial) => el("div", { className: "trial" }, el("p", { textContent: trial.text }), el("button", { type: "button", textContent: trial.label, onclick: () => this.handlers.trial(trial) }))),
        el("h3", { textContent: "How far to trust it" }),
        el("p", { textContent: "This solves the real equations of a slow, sticky, flat flow, live on your graphics card. Against a published cylinder benchmark the swirl rhythm falls inside the accepted range, peak lift sits just at its lower edge, and peak drag reads about 1% high. Two cylinders set 2 diameters apart also match published drag figures closely." }),
        el("p", { textContent: "It is still a small tunnel. The floor and ceiling squeeze the air, so forces read higher than in open sky. It is two dimensional, and its Reynolds numbers suit insects rather than aircraft. Use it to see how air behaves, not to design something that flies." }));
    }

    toggleLesson() {
      const lesson = $("lesson"), open = lesson.hidden;
      $("lesson-toggle").setAttribute("aria-expanded", open);
      const wide = matchMedia("(min-width: 901px)").matches;
      if (open) {
        lesson.hidden = false;
        if (wide) spring(lesson, { width: [0, lesson.offsetWidth] }, { stiffness: 260, damping: 32 })?.then(() => { lesson.style.width = ""; });
        else lesson.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
        return;
      }
      const closing = wide && spring(lesson, { width: 0 }, { stiffness: 320, damping: 36 });
      const done = () => { lesson.hidden = true; lesson.style.width = ""; };
      if (closing) closing.then(done); else done();
    }

    setLights(down) {
      document.documentElement.dataset.lights = down ? "down" : "up";
      $("lights").textContent = down ? "Lights up" : "Lights down";
      $("lights").removeAttribute("aria-pressed");
      const css = getComputedStyle(document.documentElement), get = (n) => css.getPropertyValue(n).trim();
      this.palette = { line: get("--paper-line"), heavy: get("--paper-heavy"), soft: get("--ink-soft"), pens: [get("--lift"), get("--drag")] };
    }

    setRunning(running) { $("run").textContent = running ? "Pause" : "Run"; }

    setScale(name, ticks, gradient) {
      $("scale").hidden = !name;
      if (!name) return;
      $("scale-name").textContent = name;
      $("scale-bar").style.background = gradient;
      $("scale-ticks").replaceChildren(...ticks.map((t) => el("li", { textContent: String(t).replace("-", "\u2212") })));
    }

    fault(message, action, onclick) {
      $("fault").hidden = false;
      $("fault").replaceChildren(el("p", { textContent: message }), ...(action ? [el("button", { type: "button", className: "push", textContent: action, onclick })] : []));
    }
  }

  root.Tunnel.Panel = Panel;
  root.Tunnel.calm = calm;
})(window);
