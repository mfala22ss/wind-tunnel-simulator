/* Slow motion and moving on a little at a time. Run through ui.cjs: slow, slow-3d. Both measure time, so nothing else heavy should be running. */
const assert = require('assert');
module.exports = ({ peek, until, say, shots }) => {
  /* How far the air gets in this many milliseconds: solver steps on flat scenes, metres on the others. */
  const far = (p, solid) => p.evaluate((solid) => { const s = solid === 'plane' ? Tunnel.peek().plane : Tunnel.peek(); return solid ? s.travelled : s.step + s.clock; }, solid);
  const rate = async (p, solid, ms) => { const [a, t] = await p.evaluate(() => [0, performance.now()]); const from = await far(p, solid) - a; await p.waitForTimeout(ms); const to = await far(p, solid), end = await p.evaluate(() => performance.now()); return (1000 * (to - from)) / (end - t); };
  async function paced(open, name, solid) {
    const p = await open({}, null, false, '#' + name); await until(p, (s) => (solid === 'plane' ? s.plane?.travelled > 2 : s.step > 10), 20000, name); await p.locator('#outline').focus().catch(() => {});
    const got = [await rate(p, solid, 2200)]; for (const want of ['1/2', '1/4', '1/10']) { await p.click('#pace'); assert.equal(await p.textContent('#pace-now'), want); await p.waitForTimeout(250); got.push(await rate(p, solid, 2200)); }
    [1, 1 / 2, 1 / 4, 1 / 10].forEach((want, i) => assert(Math.abs(got[i] / got[0] - want) < 0.12 * want + 0.012, `${name}: ${got.map((g) => g.toFixed(3))}`)); say(`${name} slows down`, got.map((g) => (g / got[0]).toFixed(3)).join(', '));
    if (shots) await p.screenshot({ path: `${shots}/slow-${name}.png` });
    /* the camera keeps its own pace, S goes on to the next speed, and a step forward moves on a little and stops */
    await p.keyboard.press('s'); assert.equal(await p.textContent('#pace-now'), '1×'); await p.click('#step'); assert.equal((await peek(p)).running, false); await p.waitForTimeout(700);
    const stop = await far(p, solid); await p.waitForTimeout(300); assert.equal(await far(p, solid), stop, 'stays where it stopped'); await p.keyboard.press('.'); await p.waitForTimeout(700); const next = await far(p, solid); await p.waitForTimeout(300); assert.equal(await far(p, solid), next);
    const moved = (next - stop) / got[0]; assert(Math.abs(moved - 3 / 36) < 0.012, 'moved on by ' + moved); say(`${name} moves on a little`, `${moved.toFixed(3)} s of normal play, then still`);
    await p.click('#run'); await p.waitForTimeout(300); assert((await far(p, solid)) > next); await p.close();
  }
  return {
    async slow(open) { await paced(open, 'flapping', ''); await paced(open, 'nose', ''); },
    async 'slow-3d'(open) { await paced(open, 'car', 'road'); await paced(open, 'aeroplane', 'plane'); },
  };
};
