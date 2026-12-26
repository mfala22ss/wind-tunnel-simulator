/* The textbook laws of fast gas: what the shock solver is checked against, and what the calculators use. G is the ratio of specific heats, 1.4 for air. */
Tunnel.part(function (Tunnel) {
  const G = 1.4, RAD = Math.PI / 180;
  /* The place in [a, b] where f changes sign. */
  const solve = (f, a, b) => { const up = f(b) > 0; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (f(m) > 0 === up) b = m; else a = m; } return (a + b) / 2; };
  const heat = (M, g = G) => 1 + ((g - 1) / 2) * M * M; /* stagnation temperature over temperature */
  const Laws = (Tunnel.Laws = {
    G, solve, heat,
    /* Still-gas values over moving-gas values, for smooth flow. */
    smooth: (M, g = G) => ({ T: heat(M, g), p: heat(M, g) ** (g / (g - 1)), rho: heat(M, g) ** (1 / (g - 1)) }),
    /* Across a shock met square on, at Mach M. */
    shock(M, g = G) {
      const q = M * M, p = 1 + ((2 * g) / (g + 1)) * (q - 1), rho = ((g + 1) * q) / ((g - 1) * q + 2);
      return { p, rho, T: p / rho, M: Math.sqrt(((g - 1) * q + 2) / (2 * g * q - (g - 1))), p0: rho ** (g / (g - 1)) * ((g + 1) / (2 * g * q - (g - 1))) ** (1 / (g - 1)) };
    },
    /* A shock at angle beta turns the gas by this much. Radians. */
    turn: (M, beta, g = G) => { const s = Math.sin(beta) ** 2 * M * M; return Math.atan((2 / Math.tan(beta)) * ((s - 1) / (M * M * (g + Math.cos(2 * beta)) + 2))); },
    /* The weak shock that turns gas by theta, or null when no straight shock can and it stands off the nose. */
    slanted(M, theta, g = G) {
      if (M <= 1) return null; const low = Math.asin(1 / M), f = (b) => Laws.turn(M, b, g); if (theta <= 0) return { beta: low, p: 1, rho: 1, T: 1, M, p0: 1 }; let a = low, b = Math.PI / 2; for (let i = 0; i < 80; i++) { const p = a + (b - a) / 3, q = b - (b - a) / 3; if (f(p) < f(q)) a = p; else b = q; }
      const most = (a + b) / 2; if (theta > f(most)) return null; const beta = solve((v) => f(v) - theta, low, most), n = Laws.shock(M * Math.sin(beta), g); return { ...n, beta, M: n.M / Math.sin(beta - theta) };
    },
    /* The sharpest turn a straight shock can make at this Mach number. */
    sharpest(M, g = G) { let a = Math.asin(1 / M), b = Math.PI / 2; for (let i = 0; i < 80; i++) { const p = a + (b - a) / 3, q = b - (b - a) / 3; if (Laws.turn(M, p, g) < Laws.turn(M, q, g)) a = p; else b = q; } return Laws.turn(M, (a + b) / 2, g); },
    /* Prandtl-Meyer: how far gas has turned to spread out from Mach 1 to M. */
    fan: (M, g = G) => { const k = Math.sqrt((g + 1) / (g - 1)), r = Math.sqrt(M * M - 1); return k * Math.atan(r / k) - Math.atan(r); },
    spread: (M, theta, g = G) => { const want = Laws.fan(M, g) + theta; return solve((v) => Laws.fan(v, g) - want, 1, 60); },
    /* Area of a duct over the area of its throat. */
    area: (M, g = G) => ((2 / (g + 1)) * heat(M, g)) ** ((g + 1) / (2 * (g - 1))) / M,
    fromArea: (ratio, fast, g = G) => (ratio <= 1 ? 1 : fast ? solve((M) => Laws.area(M, g) - ratio, 1, 50) : solve((M) => ratio - Laws.area(M, g), 1e-6, 1)),
    /* Pressure where the gas stops on a blunt nose, over the pressure far ahead (Rayleigh). */
    nose: (M, g = G) => (M <= 1 ? heat(M, g) ** (g / (g - 1)) : Laws.shock(M, g).p * heat(Laws.shock(M, g).M, g) ** (g / (g - 1))),
    /* Billig's fit to experiments: gap between a round (cylinder) nose of radius 1 and its shock. */
    gap: (M) => 0.386 * Math.exp(4.67 / (M * M)),
    /* A diamond section at zero angle: pressures on its front and back faces, over the pressure far ahead, and the drag coefficient on its length. */
    diamond(M, degrees, g = G) {
      const t = degrees * RAD, front = Laws.slanted(M, t, g); if (!front || front.M <= 1) return null; const M3 = Laws.spread(front.M, 2 * t, g), back = (front.p * heat(front.M, g) ** (g / (g - 1))) / heat(M3, g) ** (g / (g - 1));
      return { front, back, M3, drag: (2 * (front.p - back) * Math.tan(t)) / (g * M * M) };
    },
    /* Nozzle with exit area `exit` times its throat, back pressure `back` over the reservoir's. Which kind of flow, and where the shock stands (as an area ratio). */
    nozzle(back, exit, g = G) {
      const slow = Laws.fromArea(exit, false, g), fast = Laws.fromArea(exit, true, g), still = (M) => heat(M, g) ** (-g / (g - 1)); if (back >= still(slow)) { const M = Math.sqrt((2 / (g - 1)) * (back ** (-(g - 1) / g) - 1)); return { kind: 'slow', exit: M, throat: Laws.fromArea(Math.max(1, Laws.area(Math.max(M, 1e-3), g) / exit), false, g) }; }
      const after = (A) => { const s = Laws.shock(Laws.fromArea(A, true, g), g); return still(Laws.fromArea(exit * s.p0, false, g)) * s.p0; }; if (back <= after(exit)) return { kind: back > still(fast) ? 'squeezed' : 'full', exit: fast, throat: 1 };
      const at = solve((A) => back - after(A), 1.0000001, exit), M1 = Laws.fromArea(at, true, g); return { kind: 'shock', at, M1, throat: 1, exit: Laws.fromArea(exit * Laws.shock(M1, g).p0, false, g) };
    },
    /* The gas at one place in that nozzle, where the duct is `ratio` times the throat: Mach number and pressure over the reservoir's. */
    along({ kind, exit, at }, ratio, past, whole, g = G) {
      const still = (M) => heat(M, g) ** (-g / (g - 1)); if (kind === 'slow') { const M = Laws.fromArea(Math.max(1, (ratio * Laws.area(Math.max(exit, 1e-3), g)) / whole), false, g); return { M, p: still(M) }; }
      if (!past) { const M = Laws.fromArea(ratio, false, g); return { M, p: still(M) }; } if (kind !== 'shock' || ratio <= at) { const M = Laws.fromArea(ratio, true, g); return { M, p: still(M) }; }
      const kept = Laws.shock(Laws.fromArea(at, true, g), g).p0, M = Laws.fromArea(Math.max(1, ratio * kept), false, g); return { M, p: still(M) * kept };
    },
    /* Exact answer for gas at rest on both sides of a burst membrane, the left side `ratio` times the pressure and density of the right. Speeds are in units of the sound speed c. */
    tube(ratio, c = 1, g = G) {
      const pR = 1, rR = g / (c * c), pL = ratio, rL = rR * ratio, side = (p) => { const s = p / pR, A = 2 / ((g + 1) * rR), B = ((g - 1) / (g + 1)) * pR; return s > 1 ? (p - pR) * Math.sqrt(A / (p + B)) : ((2 * c) / (g - 1)) * (s ** ((g - 1) / (2 * g)) - 1); };
      const p = ratio === 1 ? 1 : solve((v) => side(v) - ((2 * c) / (g - 1)) * (1 - (v / pL) ** ((g - 1) / (2 * g))), 1, ratio), u = side(p), shock = c * Math.sqrt(((g + 1) / (2 * g)) * (p / pR) + (g - 1) / (2 * g)), q = p / pR, k = (g - 1) / (g + 1);
      const r2 = (rR * (q + k)) / (k * q + 1), r3 = rL * (p / pL) ** (1 / g), c3 = Math.sqrt((g * p) / r3);
      return { p, u, shock, M: shock / c, r2, r3, c3, at(s) { /* s = x / t */
        if (s > shock) return { p: pR, u: 0, rho: rR }; if (s > u) return { p, u, rho: r2 }; if (s > u - c3) return { p, u, rho: r3 }; if (s < -c) return { p: pL, u: 0, rho: rL };
        const v = (2 / (g + 1)) * (c + s), a = c - ((g - 1) / 2) * v; return { u: v, rho: rL * (a / c) ** (2 / (g - 1)), p: pL * (a / c) ** ((2 * g) / (g - 1)) }; } };
    },
  });
});
