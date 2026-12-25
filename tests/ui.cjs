/* Opens the real page from disk, offline, and uses it. node tests/ui.cjs <part> [screenshot folder]
   Parts: motion, steady, steady-flows, tabs, plane, use, small, blocked. Run one at a time: they share one graphics card. */
const { chromium } = require(process.env.PW), path = require('path'), assert = require('assert');
const [, , part, shots] = process.argv, page_ = 'file://' + path.join(__dirname, '..', 'index.html');
const peek = (p) => p.evaluate(() => Tunnel.peek()), say = (name, value) => console.log(`ok ${name}: ${value}`);
const until = async (p, test, limit, what) => { const end = Date.now() + limit; let s; do { s = await peek(p); if (test(s)) return s; await p.waitForTimeout(60); } while (Date.now() < end); throw new Error('waited too long for ' + what + ' ' + JSON.stringify({ ...s, arrows: 0 })); };
/* Follows every arrow for some frames and notes any that appears, vanishes or jumps inside the view. */
const follow = (p, frames) => p.evaluate((frames) => new Promise((done) => {
      const bad = { appeared: 0, vanished: 0, jumped: 0 }, where = [], counts = []; let before = Tunnel.peek(), n = 0;
      requestAnimationFrame(function tick() {
        const now = Tunnel.peek(), { box } = now, inside = ([, x, y]) => x > box.left && x < box.right && y > box.bottom && y < box.top, note = (kind, a) => { bad[kind]++; if (where.length < 6) where.push([kind, now.step, a[1].toFixed(2), a[2].toFixed(2)].join(' ')); };
        const old = new Map(before.arrows.map((a) => [a[0], a]));
        for (const a of now.arrows) { const b = old.get(a[0]); old.delete(a[0]); if (!b) { if (inside(a)) note('appeared', a); } else if (Math.hypot(a[1] - b[1], a[2] - b[2]) > 0.5) note('jumped', a); }
        for (const a of old.values()) if (inside(a)) note('vanished', a);
        counts.push(now.arrows.filter(inside).length); before = now; if (++n < frames) requestAnimationFrame(tick); else done({ bad, where, counts });
      }); }), frames);
const check = ({ bad, where, counts }, name, least = 400) => { assert.deepEqual(bad, { appeared: 0, vanished: 0, jumped: 0 }, `${name}: ${JSON.stringify(bad)} ${where.join('; ')}`); const low = Math.min(...counts), high = Math.max(...counts); assert(low > least && high / low < 1.3, `${name}: uneven number of arrows, ${low} to ${high}`); say(name, `${counts.length} frames, none appeared, vanished or jumped in view, ${low} to ${high} arrows`); };
const parts = {
  async motion(open) {
    const p = await open(); await until(p, (s) => s.step > 60, 9000, 'first steps');
    const run = () => p.evaluate(() => new Promise((done) => { /* how far the same arrows move in each frame, against the time the frame took */
      const rates = [], times = []; let before = Tunnel.peek(), t0 = performance.now(), n = 0, matched = Infinity;
      requestAnimationFrame(function tick() { const now = Tunnel.peek(), t = performance.now(); let sum = 0, count = 0;
        const old = new Map(before.arrows.map((a) => [a[0], a])); now.arrows.forEach((a) => { const b = old.get(a[0]); if (b && a[1] < -2) { sum += a[1] - b[1]; count++; } }); matched = Math.min(matched, count);
        const steps = now.step + now.clock - before.step - before.clock; rates.push(count ? sum / count : 0); times.push([t - t0, steps]); before = now; t0 = t; if (++n < 240) requestAnimationFrame(tick); else done({ rates: rates.slice(5), times: times.slice(5), matched }); }); }));
    const { rates, times, matched } = await run(), frozen = rates.filter((r) => r < 1e-4).length, ms = times.map((t) => t[0]).sort((a, b) => a - b), steps = times.reduce((s, t) => s + t[1], 0), wall = times.reduce((s, t) => s + t[0], 0) / 1000;
    assert(matched > 50, 'only ' + matched + ' arrows followed'); assert.equal(frozen, 0, frozen + ' frozen frames'); say('arrows move in every frame', `${rates.length} frames, 0 frozen, at least ${matched} arrows followed`);
    assert(ms[Math.floor(ms.length * 0.95)] < 22, 'slow frames'); say('frame time', `median ${ms[ms.length >> 1].toFixed(1)} ms, 95% under ${ms[Math.floor(ms.length * 0.95)].toFixed(1)} ms`);
    assert(steps / wall > 34, 'plays at ' + steps / wall); say('playback', `${(steps / wall).toFixed(1)} steps per second`);
    /* while the wing turns and the flap moves the picture must keep going */
    await p.locator('#angle').fill('18'); await p.locator('#flap').fill('20'); const busy = await run(), stuck = busy.times.filter((t) => t[1] < 1e-6).length; assert(stuck < 24, stuck + ' stuck frames while turning'); say('while turning and lowering the flap', `${stuck} of ${busy.times.length} frames waited for the solver`);
    const s = await until(p, (q) => q.angle === 18 && q.flap === 20, 9000, 'the wing to arrive'); say('arrives', `angle ${s.angle}, flap ${s.flap}`);
  },
  /* Every arrow must come in at an edge, stay, and leave at an edge: none may appear, vanish or jump in view. */
  async steady(open) {
    const p = await open(); await until(p, (s) => s.step > 10, 9000, 'first steps');
    check(await follow(p, 480), 'level wing'); await p.locator('#angle').fill('25'); check(await follow(p, 300), 'turning to 25'); await p.locator('#flap').fill('40'); check(await follow(p, 300), 'lowering the flap'); check(await follow(p, 480), 'stalled wing');
    await p.locator('#angle').fill('-12'); await p.locator('#flap').fill('0'); check(await follow(p, 400), 'turning back');
    /* zooming in and out again must leave every part of the view about equally full */
    const wheel = async (times, by) => { await p.mouse.move(900, 300); for (let i = 0; i < times; i++) { await p.mouse.wheel(0, by); await p.waitForTimeout(40); } };
    await wheel(10, -90); await p.waitForTimeout(1500); await wheel(20, 90); await p.waitForTimeout(300); if (shots) await p.screenshot({ path: shots + '/out.png' });
    const { arrows, box } = await peek(p), thirds = [0, 0, 0]; for (const [, x, y] of arrows) if (x > box.left && x < box.right && y > box.bottom && y < box.top) thirds[Math.floor((3 * (x - box.left)) / (box.right - box.left))]++;
    assert(Math.min(...thirds) > 200 && Math.max(...thirds) < 2.2 * Math.min(...thirds), 'uneven after zooming: ' + thirds); say('zoomed in and out', `left, middle and right thirds hold ${thirds} arrows`);
  },
  async 'steady-flows'(open) {
    const p = await open({}, null, false, '#cylinder'); await until(p, (s) => s.step > 200, 12000, 'cylinder'); check(await follow(p, 300), 'cylinder');
    for (const flow of ['shear', 'channel', 'stagnation', 'vortex', 'vortices']) { await p.evaluate((f) => { location.hash = f; }, flow); await until(p, (s) => s.scene === flow && s.step > 10, 6000, flow); check(await follow(p, 200), flow, 300); }
    /* slow arrows stay long enough to see */
    await p.click('[data-key=wing]'); await until(p, (s) => s.scene === 'wing' && s.step > 250, 14000, 'wing wake');
    const sizes = await p.evaluate(() => Tunnel.peek().lengths.filter((a) => a.speed > 0.1).map((a) => a.pixels).sort((a, b) => a - b)); assert(sizes[Math.floor(sizes.length / 100)] > 5, 'arrows too short: ' + sizes.slice(0, 5)); say('slow arrows', `shortest ${sizes[0].toFixed(1)} px, usual ${sizes[sizes.length >> 1].toFixed(1)} px where the air moves faster than 0.1`);
  },
  async tabs(open) {
    const p = await open(); await until(p, (s) => s.step > 20, 9000, 'wing'); const names = await p.$$eval('#tabs a', (a) => a.map((x) => x.textContent)); assert.deepEqual(names, ['Wing', 'Cylinder', 'Basic flows', 'Aeroplane']);
    await p.locator('#tabs a').nth(1).focus(); await p.keyboard.press('Enter'); await until(p, (s) => s.scene === 'cylinder' && s.step > 5, 6000, 'cylinder by keyboard'); assert.equal(await p.locator('#tabs [aria-current]').textContent(), 'Cylinder'); say('tab by keyboard', 'cylinder');
    /* quick switching must not mix scenes */
    for (const key of ['wing', 'aeroplane', 'basic', 'wing', 'cylinder', 'wing', 'cylinder']) await p.click(`#tabs [data-key=${key}]`); const s = await until(p, (q) => q.scene === 'cylinder' && q.step > 10, 9000, 'after quick switching'); assert(s.nodes > 5000 && s.reynolds === 100); say('quick switching', `${s.nodes} points`);
    const r = await until(p, (q) => q.rhythm, 45000, 'vortex rhythm'); assert(Math.abs(r.rhythm - 0.1643) < 0.012, 'rhythm ' + r.rhythm); say('vortex rhythm on the page', await p.locator('#rhythm').textContent());
    await p.locator('#spin').fill('-1.5'); const spun = await until(p, (q) => q.spin === -1.5 && q.lift > 1.5, 12000, 'lift from spin'); say('clockwise spin lifts', spun.lift.toFixed(2)); if (shots) await p.screenshot({ path: shots + '/spin.png' });
    await p.click('#tabs [data-key=basic]'); for (const flow of ['shear', 'channel', 'stagnation', 'vortex', 'vortices']) { await p.click(`#picker [data-key=${flow}]`); await until(p, (q) => q.scene === flow && q.step > 5, 5000, flow); assert.match(await p.locator('#side-formula .proof').textContent(), /_solves?$/); } say('basic flows', 'all five run');
    await p.click('#tabs [data-key=wing]'); await p.click('#tabs [data-key=basic]'); assert.equal((await peek(p)).scene, 'vortices'); await p.click('#tabs [data-key=cylinder]'); assert.equal(await p.locator('#spin').inputValue(), '-1.5'); say('choices', 'remembered when coming back');
  },
  async plane(open) {
    const p = await open({}, null, false, '#aeroplane'); await until(p, (s) => s.plane?.left === 0, 6000, 'traced air'); const set = async (o) => { for (const k in o) await p.locator('#' + k).fill(String(o[k])); return (await until(p, (s) => Object.keys(o).every((k) => s.plane.at[k] === o[k]) && s.plane.left === 0, 9000, JSON.stringify(o))).plane; };
    const level = await set({ angle: 3 }); assert.equal(level.said.roll, 'balanced'); const rolled = await set({ ailerons: 12 }); assert.match(rolled.said.roll, / right$/); assert.match(rolled.said.yaw, /nose left$/); await set({ ailerons: 0 }); assert.match((await set({ elevator: -10 })).said.pitch, /nose up$/); await set({ elevator: 0 }); assert.match((await set({ rudder: 15 })).said.yaw, /nose right$/); say('controls', 'roll right with nose lagging left, pitch up, yaw right');
    await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(850, 340, { steps: 5 }); await p.mouse.up(); const turned = (await peek(p)).plane.eye; assert(Math.abs(turned.around + 0.62) > 0.5); await p.mouse.wheel(0, -400); await p.waitForTimeout(100); assert((await peek(p)).plane.eye.far < 14); await p.click('[data-view=Top]'); await p.waitForTimeout(1500); assert(Math.abs((await peek(p)).plane.eye.above - 1.5) < 0.05); say('looking around', 'drag, wheel and view buttons');
    const times = await p.evaluate(() => new Promise((done) => { const t = []; let last = performance.now(), n = 0; requestAnimationFrame(function tick() { const now = performance.now(); t.push(now - last); last = now; if (n === 20) { const a = document.getElementById('angle'); a.value = -4; a.dispatchEvent(new Event('input', { bubbles: true })); } if (++n < 200) requestAnimationFrame(tick); else done(t.sort((a, b) => a - b)); }); })); assert(times[190] < 25, 'slow frames ' + times[190]); say('frame time while a control moves', `median ${times[100].toFixed(1)} ms, 95% under ${times[190].toFixed(1)} ms`);
    await p.click('#run'); const a = await peek(p); await p.waitForTimeout(300); assert.equal((await peek(p)).plane.travelled, a.plane.travelled); say('pause', 'arrows stop');
  },
  async use(open) {
    const p = await open(); await until(p, (s) => s.step > 30, 9000, 'start');
    await p.locator('#angle').focus(); for (let i = 0; i < 12; i++) await p.keyboard.press('ArrowRight');
    const label = await p.locator('#angle-now').textContent(); assert.match(label, /^12( \([\d.]+\))?$/); say('angle by keyboard', label);
    const s = await until(p, (q) => q.step > 330, 14000, 'settled lift'); assert(Math.abs(s.lift - 3.32) < 0.5 && Math.abs(s.drag - 0.122) < 0.04); say('12 degrees on the page', `lift ${s.lift.toFixed(2)}, drag ${s.drag.toFixed(3)}`);
    const on = () => p.$$eval('#layers button', (b) => b.filter((x) => x.ariaPressed === 'true').map((x) => x.dataset.layer).join());
    assert.equal(await on(), 'vorticity,arrows'); await p.click('[data-layer=pressure]'); await p.click('[data-layer=smoke]'); assert.equal(await on(), 'pressure,smoke'); assert.equal(await p.locator('#scale-name').textContent(), 'Pressure'); await p.click('[data-layer=mesh]'); await p.click('[data-layer=velocity]'); await p.waitForTimeout(500); if (shots) await p.screenshot({ path: shots + '/all.png' }); say('layers', await on());
    for (const key of ['mesh', 'velocity', 'vorticity', 'arrows']) await p.click(`[data-layer=${key}]`);
    await p.click('#run'); const a = await peek(p); await p.waitForTimeout(400); const b = await peek(p); assert.equal(a.step + a.clock, b.step + b.clock); assert.equal(await p.getAttribute('#run', 'aria-label'), 'Start'); await p.click('#run'); await until(p, (q) => q.step > b.step + 5, 3000, 'resume'); say('pause and start', 'ok');
    await p.click('#learn'); await p.waitForTimeout(700); if (shots) await p.screenshot({ path: shots + '/learn.png' }); await p.click('[data-lesson="2"]'); await until(p, (q) => q.flap === 20 && q.angle === 0, 9000, 'lesson'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); assert(await p.locator('#lesson').isHidden()); say('lesson sets the wing', 'angle 0, flap 20');
    await p.mouse.move(700, 450); await p.mouse.wheel(0, -900); await p.waitForTimeout(300); if (shots) await p.screenshot({ path: shots + '/zoom.png' }); await p.mouse.dblclick(700, 700);
    await p.locator('.switch').click(); const fine = await until(p, (q) => q.nodes > 8000 && q.step > 40, 9000, 'high resolution'); say('high resolution', `${fine.nodes} points`);
    await p.click('#reset'); await until(p, (q) => q.step < 25, 3000, 'reset'); say('reset', 'ok');
  },
  async small(open) {
    const p = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); await until(p, (s) => s.step > 90, 12000, 'phone start');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390); const small = await p.$$eval('button', (b) => b.filter((x) => x.offsetParent && (x.offsetHeight < 43 || x.offsetWidth < 43)).map((x) => x.id || x.textContent)); assert.deepEqual(small, []); if (shots) await p.screenshot({ path: shots + '/phone.png' });
    for (const tab of ['cylinder', 'basic', 'aeroplane']) { await p.click(`#tabs [data-key=${tab}]`); await p.waitForTimeout(2500); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390); const tiny = await p.$$eval('button, #tabs a', (b) => b.filter((x) => x.offsetParent && (x.offsetHeight < 43 || x.offsetWidth < 43)).map((x) => x.id || x.textContent)); assert.deepEqual(tiny, []); if (shots) await p.screenshot({ path: `${shots}/phone-${tab}.png` }); }
    say('phone', 'fits, all buttons at least 43 px');
    const q = await open({ reducedMotion: 'reduce', viewport: { width: 1280, height: 720 } }); await until(q, (s) => s.waiting > 2, 9000, 'still page'); const s = await peek(q); assert.equal(s.running, false); if (shots) await q.screenshot({ path: shots + '/still.png' }); await q.click('#run'); await until(q, (t) => t.step > 10, 4000, 'start on request'); say('reduced motion', 'waits for Start');
  },
  async blocked(open) {
    const p = await open({}, () => { window.Worker = function () { throw new Error('blocked'); }; }); const s = await until(p, (q) => q.step > 60, 15000, 'page without workers'); say('workers blocked', `still runs, step ${s.step}`);
    const q = await open({}, () => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return t === 'webgl2' ? null : get.call(this, t, ...r); }; }, true); await q.waitForTimeout(300); assert.match(await q.locator('#notice').textContent(), /WebGL 2/); say('no WebGL', 'says so');
  },
};
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] }), faults = [];
  const open = async (options = {}, before, expected, hash = '') => { const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, offline: true, ...options }), p = await c.newPage(); if (before) await p.addInitScript(before); if (!expected) { p.on('console', (m) => ['error', 'warning'].includes(m.type()) && faults.push(m.text())); p.on('pageerror', (e) => faults.push(e.message)); } await p.goto(page_ + hash); return p; };
  try { await parts[part](open); assert.deepEqual(faults, []); console.log(part + ' ok'); } catch (e) { console.log('FAIL', part, e.message, faults.slice(0, 3)); process.exitCode = 1; } finally { await browser.close(); }
})();
