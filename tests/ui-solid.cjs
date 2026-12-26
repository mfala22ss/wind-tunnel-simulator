/* Nothing blows through a body, and engines really push air. Run through ui.cjs: solid, solid-planes, engines. */
const assert = require('assert');
module.exports = ({ peek, until, say, shots }) => {
  /* Counts arrows and the places they passed that lie under the true skin, not the map of it that keeps them out. */
  const inside = (p, deep) => p.evaluate((deep) => {
    const { stage } = Tunnel.now(), { list, floats: F } = stage.ribbons.read(), tilt = stage.at ? (stage.at.angle * Math.PI) / 180 : 0, c = Math.cos(tilt), s = Math.sin(tilt), far = stage.at ? (q) => Plane.distance([q[0] * c - q[2] * s, q[1], q[0] * s + q[2] * c]) : (q) => stage.view.wearing.solid(...q); let near = 0, heads = 0, tails = 0;
    for (let o = 0; o < list.length; o += F) { if (!list[o + 4]) continue; /* waiting for a free place, unseen */ const d = far([...list.slice(o, o + 3)]); if (d < 0.5) near++; if (d < -deep) heads++; for (let k = 0; k < 8; k++) if (far([...list.slice(o + 8 + 3 * k, o + 11 + 3 * k)]) < -deep) { tails++; break; } } return { near, heads, tails };
  }, deep);
  /* One look can miss arrows that slip in beside a tyre, so vehicles are looked at many times. */
  const often = async (p, deep) => { const sum = { near: 0, heads: 0, tails: 0 }; for (let i = 0; i < 15; i++) { const r = await inside(p, deep); for (const k in sum) sum[k] += r[k]; await p.waitForTimeout(250); } return sum; };
  const check = (name, r, share = 0.01) => { assert(r.near > 60, `${name}: ${JSON.stringify(r)}`); assert(r.heads + r.tails <= share * r.near, `${name}: arrows inside ${JSON.stringify(r)}`); say(name, `${r.near} arrows close by, ${r.heads} inside`); };
  return {
    async solid(open) {
      const p = await open({}, null, false, '#car'); for (const name of ['car', 'lorry', 'racer', 'convoy']) { if (name !== 'car') await p.click(`#picker [data-key=${name}]`); await until(p, (s) => s.scene === name && s.step > 60, 25000, name); check(name, await often(p, 0.03), 0.0005); if (shots) await p.screenshot({ path: `${shots}/solid-${name}.png` }); }
    },
    async 'solid-planes'(open) {
      const p = await open({}, null, false, '#aeroplane'); await until(p, (s) => s.plane?.left === 0, 9000, 'aeroplane');
      for (const name of [null, 'Boeing 747-400', 'Cessna 172R', 'Airbus A380-841']) { const took = await p.evaluate((n) => { const t = performance.now(); Tunnel.now().stage.fit(n && Tunnel.MODELS.planes.find((r) => r[0] === n)); return performance.now() - t; }, name); await p.waitForTimeout(5000); check(name || 'own aeroplane', await inside(p, 0.03)); say('built in', took.toFixed(0) + ' ms'); if (shots) await p.screenshot({ path: `${shots}/solid-${(name || 'own').replace(/\W/g, '')}.png` }); }
    },
    async engines(open) {
      const p = await open({}, null, false, '#aeroplane'), set = async (v) => { await p.selectOption('#thrust', String(v)); return (await until(p, (s) => s.plane?.at.thrust === v && s.plane.left === 0, 9000, 'thrust')).plane; }, words = () => p.locator('#rhythm').textContent();
      const one = await set(1); assert(Math.abs(one.pull.thrust / one.pull.drag - 1) < 1e-9); await p.waitForTimeout(700); assert((await peek(p)).plane.turned > one.turned + 1, 'the propeller must turn'); assert.match(await words(), /steady$/);
      const full = await set(3); await p.waitForTimeout(600); assert.match(await words(), /speeding up$/); assert(full.jets[0].gain > one.jets[0].gain); if (shots) await p.screenshot({ path: shots + '/engine-full.png' });
      const behind = () => p.evaluate(() => { const { stage } = Tunnel.now(); return [stage.speed([-2, 0.75, 0])[0] - stage.calm([-2, 0.75, 0])[0], stage.lattice.solve(stage.at).lift]; }), [push, lift] = await behind(); assert(push > 0.5 * full.jets[0].gain, 'stream behind the propeller ' + push);
      const off = await set(0); await p.waitForTimeout(500); assert.match(await words(), /slowing down$/); const at = (await peek(p)).plane.turned; await p.waitForTimeout(500); assert.equal((await peek(p)).plane.turned, at); const [none, same] = await behind(); assert.equal(none, 0); assert.equal(same, lift); say('propeller', `turns, and its stream runs ${(1 + full.jets[0].gain).toFixed(2)} times the wind at full power; stops when off`);
    },
  };
};
