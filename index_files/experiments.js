/* The three models: what can be changed, how it becomes geometry, and what to try. Lengths are in base-grid cells. */
(function (root) {
  const G = root.Tunnel.geometry;
  const TRANSLATE_RADIUS = 1e4;
  const GRID = { width: 768, height: 384 };
  const speedDial = (min, max, step, start, note) => ({ id: "re", name: "Reynolds number", min, max, step, start, unit: "", note });

  /** A straight-line velocity along x written as a slow turn about a very distant centre. */
  const sliding = (centre, speed) => [centre[0], centre[1] - TRANSLATE_RADIUS, -speed / TRANSLATE_RADIUS];

  const cylinder = {
    id: "cylinder", name: "Cylinder", length: 48, lengthName: "diameters", speed: 0.1, eddy: 0, focus: [300, 192],
    hint: "",
    range: { vorticity: 6, pressure: 2, speed: 2 },
    dials: [
      speedDial(20, 300, 5, 150, "Low is syrupy, high is lively"),
      { id: "spin", name: "Spin", min: -2, max: 2, step: 0.1, start: 0, unit: "× wind", rate: 0.4, note: "Speed of the surface. Positive is backspin" },
    ],
    pens: [{ name: "Lift", of: (f) => f[1] }, { name: "Drag", of: (f) => f[0] }],
    rhythmPen: 0,
    model: (v, rate, k) => G.cylinders([{ centre: [230 * k, 192.5 * k], radius: 24 * k, surfaceSpeed: -v.spin * 0.1 }]),
    lesson: {
      title: "Why wires sing in the wind",
      body: ["Air cannot turn the corner behind a round object fast enough, so it comes loose. It rolls up on one side, then the other, and leaves a trail of alternating swirls called a vortex street.",
        "Each swirl that leaves tugs the cylinder sideways. Watch the lift pen: it swings at exactly the rhythm of the swirls. A power line that sings in the wind is doing the same thing."],
      trials: [
        { text: "Thicken the air. At a low Reynolds number the wake closes into two still bubbles and the lift pen flattens. Give it time to calm down.", label: "Set Reynolds number to 30", set: { re: 30, spin: 0 } },
        { text: "Bring the swirls back. A higher Reynolds number means the air's momentum beats its stickiness.", label: "Set Reynolds number to 200", set: { re: 200, spin: 0 } },
        { text: "Spin it. The surface drags air over the top, the pressure there falls, and the cylinder is pulled upwards. This is why a sliced ball curves.", label: "Spin at 1.5 times the wind", set: { re: 150, spin: 1.5 }, show: "pressure" },
      ],
    },
  };

  const wing = {
    id: "wing", name: "Wing and flap", length: 180, lengthName: "chords", speed: 0.08, eddy: 0.01, focus: [330, 192],
    hint: "Drag the wing to pitch it. Drag the flap to bend it.",
    range: { vorticity: 24, pressure: 2.5, speed: 2 },
    dials: [
      { id: "angle", name: "Angle of attack", min: -20, max: 25, step: 1, start: 6, unit: "°", rate: 12, note: "" },
      { id: "flap", name: "Flap angle", min: 0, max: 40, step: 1, start: 0, unit: "°", rate: 25, note: "" },
      speedDial(200, 1000, 50, 800, "Real aircraft fly in the millions"),
    ],
    pens: [{ name: "Lift", of: (f) => f[1] }, { name: "Drag", of: (f) => f[0] }],
    pivot: [230, 200], chord: 180,
    model: (v, rate, k) => G.wing({ pivot: [230 * k, 200 * k], chord: 180 * k, angle: v.angle, flap: v.flap, angleRate: rate.angle, flapRate: rate.flap }),
    lesson: {
      title: "Bending a wing to borrow lift",
      body: ["A wing makes lift by turning air downwards. The air passing over the top speeds up and its pressure falls, so the wing is drawn up as well as pushed.",
        "Tilting the wing turns more air. So does lowering the flap, because it makes the whole wing more curved. Both cost drag, and both stop paying when the air can no longer follow the surface and peels away."],
      trials: [
        { text: "Start level. This section is curved along its top, so see whether it lifts even when it is not tilted.", label: "Set level, flap up", set: { angle: 0, flap: 0 }, show: "pressure" },
        { text: "Lower the flap without tilting. Compare the lift average before and after, then look at what happened to drag.", label: "Lower the flap to 30°", set: { angle: 0, flap: 30 }, show: "pressure" },
        { text: "Ask for too much. The smoke leaves the top of the wing, large swirls roll off it and both pens start to swing. That is a stall.", label: "Pitch up to 22°", set: { angle: 22, flap: 0 }, show: "vorticity" },
      ],
    },
  };

  const tandem = {
    id: "tandem", name: "Drafting pair", length: 40, lengthName: "diameters", speed: 0.1, eddy: 0, focus: [330, 192],
    hint: "Drag the rear cylinder to change the gap.",
    range: { vorticity: 6, pressure: 2, speed: 2 },
    dials: [
      { id: "gap", name: "Spacing", min: 1.5, max: 6, step: 0.1, start: 2, unit: " diameters", rate: 0.9, note: "Measured between the two centres" },
      speedDial(60, 300, 10, 200, "Low is syrupy, high is lively"),
    ],
    pens: [{ name: "Front drag", of: (f) => f[0] }, { name: "Rear drag", of: (f) => f[2] }],
    front: [180, 192.5], radius: 20,
    model(v, rate, k) {
      const pair = G.cylinders([{ centre: [180 * k, 192.5 * k], radius: 20 * k }, { centre: [(180 + v.gap * 40) * k, 192.5 * k], radius: 20 * k }]);
      pair.circles[1].spin2 = sliding(pair.circles[1].centre, rate.gap * 40 * k);
      return pair;
    },
    lesson: {
      title: "The free ride behind",
      body: ["The front cylinder punches a hole in the wind. Anything sitting close behind it is in slow, low pressure air, so it feels far less drag. Cyclists and geese use the same trick.",
        "The pens show the drag on each cylinder separately. When the rear pen drops below zero, the rear cylinder is being sucked forwards."],
      trials: [
        { text: "Tuck in close. The air bridges the gap and treats the two as one long body.", label: "Set spacing to 2 diameters", set: { gap: 2, re: 200 }, show: "pressure" },
        { text: "Drop back. Once there is room for swirls to form in the gap, the shelter collapses and the rear cylinder is hit by each one.", label: "Set spacing to 5.5 diameters", set: { gap: 5.5, re: 200 }, show: "vorticity" },
      ],
    },
  };

  root.Tunnel.experiments = [wing, cylinder, tandem];
  root.Tunnel.GRID = GRID;
})(typeof window === "undefined" ? globalThis : window);
