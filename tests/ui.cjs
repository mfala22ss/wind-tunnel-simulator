/* Opens the real page from disk, offline, and uses it. node tests/ui.cjs <part> [screenshot folder]
   Parts: motion, steady, steady-flows, full, layout, road, tabs, plane, use, small, blocked, equation, air, pace, span, span-flows, span-use. Two at a time is fine, but motion, air, pace and span-use measure time: run those alone. */
const { chromium } = require(process.env.PW), path = require('path'), assert = require('assert');
const [, , part, shots] = process.argv, page_ = 'file://' + path.join(__dirname, '..', 'index.html');
const peek = (p) => p.evaluate(() => Tunnel.peek()), say = (name, value) => console.log(`ok ${name}: ${value}`);
/* The flat drawing, where every arrow is moved by ordinary code and can be followed. */
const flat = async (p) => { await p.click('#deep-row'); assert(!(await p.isChecked('#deep'))); assert.equal((await peek(p)).span, undefined); await p.waitForFunction(() => Tunnel.peek().arrows.length > 300, null, { timeout: 15000 }); }; /* wait for the first filling */
const holdSpan = (p) => p.evaluate(() => { const { prototype } = Tunnel.SpanApp; prototype.held = prototype.frame; prototype.frame = function (o) { window.stage = this; if (this.stopped) return; this.last = o; this.held(o); }; });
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
    const p = await open(); await flat(p); await until(p, (s) => s.step > 60, 9000, 'first steps');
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
    const p = await open(); await flat(p); await until(p, (s) => s.step > 10, 9000, 'first steps');
    check(await follow(p, 480), 'level wing'); await p.locator('#angle').fill('25'); check(await follow(p, 300), 'turning to 25'); await p.locator('#flap').fill('40'); check(await follow(p, 300), 'lowering the flap'); check(await follow(p, 480), 'stalled wing');
    await p.locator('#angle').fill('-12'); await p.locator('#flap').fill('0'); check(await follow(p, 400), 'turning back');
    /* zooming in and out again must leave every part of the view about equally full */
    const wheel = async (times, by) => { await p.mouse.move(900, 300); for (let i = 0; i < times; i++) { await p.mouse.wheel(0, by); await p.waitForTimeout(40); } };
    await wheel(10, -90); await p.waitForTimeout(1500); await wheel(20, 90); await p.waitForTimeout(300); if (shots) await p.screenshot({ path: shots + '/out.png' });
    const { arrows, box } = await peek(p), thirds = [0, 0, 0]; for (const [, x, y] of arrows) if (x > box.left && x < box.right && y > box.bottom && y < box.top) thirds[Math.floor((3 * (x - box.left)) / (box.right - box.left))]++;
    assert(Math.min(...thirds) > 200 && Math.max(...thirds) < 2.2 * Math.min(...thirds), 'uneven after zooming: ' + thirds); say('zoomed in and out', `left, middle and right thirds hold ${thirds} arrows`);
  },
  /* However far the person zooms out or drags, the whole screen must show air that was worked out, with arrows in every part of it. */
  async full(open) {
    for (const [name, size] of [['wing', [1440, 900]], ['wing', [2200, 900]], ['cylinder', [390, 844]], ['shear', [1440, 900]], ['stagnation', [1440, 900]], ['vortex', [1440, 900]], ['vortices', [1920, 1080]], ['flapping', [1440, 900]]]) {
      const p = await open({ viewport: { width: size[0], height: size[1] } }, null, false, '#' + name); await flat(p); await until(p, (s) => s.scene === name && s.step > 5, 15000, name); const x = size[0] / 2, y = size[1] / 2; await p.mouse.move(x, y);
      const inside = async (when) => { const { seen, room } = await peek(p), slack = 1e-6; assert(seen[0] > room.left - slack && seen[1] > room.bottom - slack && seen[2] < room.right + slack && seen[3] < room.top + slack, `${name} ${when}: ${JSON.stringify({ seen, room })}`); };
      for (let i = 0; i < 15; i++) await p.mouse.wheel(0, 240); await p.waitForTimeout(500); await inside('zoomed out'); if (shots) await p.screenshot({ path: `${shots}/${name}-${size[0]}-out.png` });
      const s = await peek(p), air = s.box, cells = new Array(24).fill(0); for (const [, X, Y] of s.arrows) { const i = Math.floor((6 * (X - air.left)) / (air.right - air.left)), j = Math.floor((4 * (Y - air.bottom)) / (air.top - air.bottom)); if (i >= 0 && i < 6 && j >= 0 && j < 4) cells[6 * j + i]++; } assert(Math.min(...cells) > 0, `${name}: a bare patch ${cells}`);
      for (const [dx, dy] of [[-1, -1], [1, 1]]) { for (let i = 0; i < 3; i++) await p.mouse.wheel(0, -240); await p.mouse.down(); await p.mouse.move(x + dx * x * 0.9, y + dy * y * 0.9, { steps: 4 }); await p.mouse.move(x, y); await p.mouse.move(x + dx * x * 0.9, y + dy * y * 0.9); await p.mouse.up(); await p.mouse.move(x, y); await p.waitForTimeout(60); await inside('dragged'); } await p.context().close(); say('no empty space', `${name} at ${size.join(' by ')}`);
    }
  },
  async 'steady-flows'(open) {
    const p = await open({}, null, false, '#cylinder'); await flat(p); await until(p, (s) => s.step > 200, 12000, 'cylinder'); check(await follow(p, 300), 'cylinder');
    for (const flow of ['shear', 'channel', 'stagnation', 'vortex', 'vortices']) { await p.evaluate((f) => { location.hash = f; }, flow); await until(p, (s) => s.scene === flow && s.step > 10, 6000, flow); check(await follow(p, 200), flow, 300); }
    /* slow arrows stay long enough to see */
    await p.click('[data-key=wing]'); await until(p, (s) => s.scene === 'wing' && s.step > 250, 14000, 'wing wake');
    const sizes = await p.evaluate(() => Tunnel.peek().lengths.filter((a) => a.speed > 0.1).map((a) => a.pixels).sort((a, b) => a - b)); assert(sizes[Math.floor(sizes.length / 100)] > 9, 'arrows too short: ' + sizes.slice(0, 5)); say('slow arrows', `shortest ${sizes[0].toFixed(1)} px, usual ${sizes[sizes.length >> 1].toFixed(1)} px where the air moves faster than 0.1`);
  },
  /* Every tab must place its parts exactly where the Wing tab does. */
  async layout(open) {
    for (const [width, height] of [[1440, 900], [1280, 720], [1000, 800], [390, 844]]) {
      const p = await open({ viewport: { width, height } }); let first = null;
      for (const tab of ['wing', 'cylinder', 'vehicles', 'flapping', 'basic', 'aeroplane']) {
        await p.click(`#tabs [data-key=${tab}]`); await p.waitForTimeout(700); if (shots) { await p.waitForTimeout(2500); await p.screenshot({ path: `${shots}/${tab}-${width}.png` }); }
        const now = await p.evaluate(() => { const box = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(); }, low = (q) => document.querySelector(q).getBoundingClientRect(); return { places: { display: box('.display'), chart: box('#side-chart'), scale: box('#scale-bar'), run: box('.run'), learn: box('#learn'), dials: innerWidth > 760 ? box('#dials').split(',').slice(0, 3).join() : '', dial: innerWidth > 760 && innerHeight > 800 ? box('.dial').split(',')[3] : '', layers: [...document.querySelectorAll('#layers button')].map((b) => b.textContent.trim()).join() }, gap: low('.display').top - low('.controls').bottom, side: innerWidth <= 760 }; });
        first ||= now.places; assert.deepEqual(now.places, first, `${tab} at ${width} by ${height} is laid out differently: ${JSON.stringify([first, now.places])}`); assert(now.side || now.gap >= 0, `${tab} at ${width} by ${height}: settings run into Display by ${-now.gap} px`);
      }
      say('same layout', `six tabs at ${width} by ${height}: ${first.layers}`); await p.context().close();
    }
  },
  /* The vehicles and the flapping wing on the page: they keep moving, sliders arrive, the words appear, and the screen is filled from every side. */
  async road(open) {
    const p = await open({}, null, false, '#car'), pace = async (name, least) => { const a = await peek(p), t = Date.now(); await p.waitForTimeout(2500); const b = await peek(p), rate = (1000 * (b.step - a.step)) / (Date.now() - t); assert(rate > least, `${name} plays at ${rate}`); return `${rate.toFixed(1)} pictures of the air a second`; };
    /* every part of the screen must hold more than one flat colour, however far out and from any side */
    const filled = async (name) => { const flat = await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const c = document.createElement('canvas'); c.width = 720; c.height = 450; const pen = c.getContext('2d'); pen.drawImage(document.getElementById('solid'), 0, 0, 720, 450); const { data } = pen.getImageData(0, 0, 720, 450), low = new Array(24).fill(255), high = new Array(24).fill(0); let clear = 0; for (let i = 0; i < data.length; i += 4) { const n = i / 4, x = n % 720, y = (n - x) / 720, k = 6 * Math.floor((4 * y) / 450) + Math.floor((6 * x) / 720); low[k] = Math.min(low[k], data[i]); high[k] = Math.max(high[k], data[i]); if (!data[i + 3]) clear++; } done({ clear, least: Math.min(...high.map((h, k) => h - low[k])) }); }))); assert(!flat.clear && flat.least > 8, `${name}: bare patch ${JSON.stringify(flat)}`); };
    for (const [name, key, value] of [['car', 'speed', 150], ['lorry', 'fairing', 1], ['racer', 'tilt', 24], ['convoy', 'gap', 4]]) {
      if (name !== 'car') await p.click(`#picker [data-key=${name}]`); await until(p, (s) => s.scene === name && s.step > 25, 15000, name); await p.locator('#' + key).fill(String(value)); await until(p, (s) => s[key] === value, 12000, key); say(name, await pace(name, 9));
      const eye = (await peek(p)).eye; await p.mouse.move(700, 450); for (let i = 0; i < 15; i++) await p.mouse.wheel(0, 240); await p.waitForTimeout(400); if (shots) await p.screenshot({ path: `${shots}/${name}-out.png` }); await filled(name + ' zoomed out'); await p.mouse.down(); await p.mouse.move(1100, 480, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(400); await filled(name + ' from the other side'); assert.notDeepEqual((await peek(p)).eye, eye); await p.mouse.dblclick(700, 700); await p.waitForTimeout(600);
    }
    await p.waitForFunction(() => /rear van/.test(document.getElementById('rhythm').textContent), null, { timeout: 40000 }); const words = await p.locator('#rhythm').textContent(); assert(+words.match(/(\d+)%/)[1] < 105, words); say('words', words);
    /* thick, slow air is the hardest case for the solver: it must not blow up and start again */
    await p.click('#picker [data-key=car]'); await p.locator('#thick').fill('4'); await p.locator('#speed').fill('20'); const slow = await until(p, (s) => s.scene === 'car' && s.thick === 4 && s.speed === 20, 15000, 'thick slow air'); await until(p, (s) => s.step > slow.step + 40, 20000, 'thick slow air to go on'); say('thick slow air', 'keeps running'); await p.locator('#thick').fill('0'); await p.locator('#speed').fill('150');
    const { boxes } = await peek(p); await p.locator('#fine-row').click(); const fine = await until(p, (s) => s.boxes > 1.4 * boxes && s.step > 60, 25000, 'high resolution'); say('high resolution', `${boxes} then ${fine.boxes} boxes`); await p.locator('#fine-row').click();
    await p.click('#tabs [data-key=flapping]'); await until(p, (s) => s.scene === 'flapping' && s.step > 80, 12000, 'flapping'); await p.locator('#height').fill('1'); await until(p, (s) => s.height > 0.99, 9000, 'beat height'); say('flapping', await pace('flapping', 32)); await flat(p); check(await follow(p, 300), 'arrows round the flapping wing');
    await p.click('#tabs [data-key=vehicles]'); await until(p, (s) => s.scene === 'car' && s.step > 10, 12000, 'car again'); await p.click('#learn'); await p.click('[data-lesson="3"]'); await until(p, (s) => s.scene === 'convoy' && s.step > 10, 12000, 'lesson'); await p.click('[data-lesson="0"]'); await until(p, (s) => s.scene === 'car' && s.step > 10, 12000, 'lesson'); assert.equal(await p.locator('#speed').inputValue(), '150'); say('lesson', 'opens the car, speed remembered');
  },
  /* The Navier-Stokes strip in every tab: numbers that balance, words for where they are measured, nothing left behind by a click or a drag, and the viscosity layer. */
  async equation(open) {
    const p = await open(); 
    for (const hash of ['wing', 'cylinder', 'car', 'lorry', 'racer', 'convoy', 'flapping', 'shear', 'channel', 'stagnation', 'vortex', 'vortices', 'aeroplane']) {
      await p.evaluate((h) => { location.hash = h; }, hash); await until(p, (s) => (hash === 'aeroplane' ? s.plane?.left === 0 : s.scene === hash && s.step > 45), 20000, hash); await p.waitForTimeout(400); const { equation } = await peek(p); assert(equation.now && Object.values(equation.now).every((v) => Number.isFinite(v) || typeof v !== 'number'), hash); assert(await p.locator('#equation').isVisible()); assert.match(await p.locator('#equation-unit').textContent(), /Measured [a-z ]+/, hash);
      const note = await p.locator('#equation-note').textContent(), off = note.match(/differ by (?:about )?([\d.]+)%/), text = await p.locator('#equation').textContent(); assert(!/NaN|undefined|Infinity/.test(text), hash + text); if (off) assert(+off[1] < 25, `${hash}: ${note}`); if (shots) await p.screenshot({ path: `${shots}/equation-${hash}.png` });
      await p.click('[data-layer=viscosity]'); await p.waitForTimeout(500); assert.equal(await p.getAttribute('[data-layer=viscosity]', 'aria-pressed'), 'true'); assert.match(await p.locator('#scale-name').textContent(), /Viscosity/); await p.click('[data-layer=viscosity]'); say('equation, ' + hash, note);
    }
    for (const hash of ['cylinder', 'car', 'aeroplane']) {
      await p.evaluate((h) => { location.hash = h; }, hash); await until(p, (s) => (hash === 'aeroplane' ? s.plane?.left === 0 : s.scene === hash && s.step > 30), 20000, hash); const shown = () => p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.checkVisibility()).length), before = await shown(), where = await p.locator('#equation-unit').textContent();
      await p.mouse.click(1000, 420); await p.mouse.move(800, 300); await p.mouse.down(); await p.mouse.move(700, 330, { steps: 6 }); await p.waitForTimeout(200); const during = await shown(); await p.mouse.up(); await p.waitForTimeout(200); assert(during <= before && (await shown()) <= before, hash + ' left something behind'); assert.equal(await p.locator('#ring').count(), 0); assert.equal(await p.locator('#equation-unit').textContent(), where);
    } say('click and drag', 'leave no marker on the air');
  },
  /* The arrows that fill the air: moved by the graphics card, checked against the same sums done here in ordinary numbers. */
  async air(open) {
    const p = await open({}, null, false, '#car'); await until(p, (s) => s.step > 40, 15000, 'car'); const hold = () => p.evaluate(() => { for (const kind of ['RoadApp', 'PlaneApp']) { const { prototype } = Tunnel[kind]; if (prototype.held) continue; prototype.held = prototype.frame; prototype.frame = function (...a) { window.stage = this; return this.stopped ? null : this.held(...a); }; } }); await hold();
    for (const scene of ['car', 'aeroplane']) {
      if (scene !== 'car') { await p.click('#tabs [data-key=aeroplane]'); await p.waitForTimeout(1500); } await p.waitForTimeout(500);
      const moved = await p.evaluate(() => {
        const { stage } = window, { ribbons } = stage; stage.stopped = true; const tilt = stage.at ? (stage.at.angle * Math.PI) / 180 : 0, c = Math.cos(tilt), s = Math.sin(tilt); let wind = (q) => stage.air(...q, []);
        if (stage.lattice) wind = (q) => { const b = [q[0] * c - q[2] * s, q[1], q[0] * s + q[2] * c], v = stage.speed(b); return [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s]; };
        ribbons.owed = 0; const FLOW = 0.6 * ribbons.gap, { floats: F, list: a } = ribbons.read(); ribbons.pass(FLOW, true); const { list: b } = ribbons.read(); let worst = 0, sum = 0, count = 0, tail = 0, speed = 0;
        for (let i = 0; i < ribbons.count; i += stage.lattice ? 5 : 1) { const o = i * F; if (a[o + 5] !== b[o + 5]) continue; const q = [a[o], a[o + 1], a[o + 2]], v = wind(q), w = wind(q.map((x, d) => x + 0.5 * FLOW * v[d])), end = q.map((x, d) => x + FLOW * w[d]); end[2] = Math.max(end[2], ribbons.ground); const off = Math.hypot(...end.map((x, d) => x - b[o + d])) / FLOW; worst = Math.max(worst, off); sum += off; count++; for (let d = 0; d < 3; d++) { tail = Math.max(tail, Math.abs(b[o + 8 + d] - b[o + d]), Math.abs(b[o + 11 + d] - a[o + 8 + d])); } speed = Math.max(speed, Math.hypot(...w)); }
        return { worst, mean: sum / count, count, tail, speed, all: ribbons.count };
      });
      assert(moved.count > 1000 && moved.mean < 0.002 && moved.worst < 0.05, `${scene} ${JSON.stringify(moved)}`); assert.equal(moved.tail, 0); say(`${scene}: arrows move as the air does`, `${moved.count} checked, off by ${(100 * moved.mean).toFixed(3)}% of the wind on average, ${(100 * moved.worst).toFixed(1)}% at worst; tails are the places passed`);
      /* Left alone for a long time they must stay evenly spread, and only leave or arrive while too faint to see. */
      const kept = await p.evaluate(() => { const { stage } = window, { ribbons } = stage, F = 32, STEP = 0.03 * ribbons.reach, out = { reborn: 0, seen: 0, worst: 0, slices: [] }, r = (n, k) => (n * k) % 1; let { list: a } = ribbons.read();
        const block = (i) => { const z = i % 10 < 4 ? 0 : i % 10 < 7 ? 1 : 2, l = ribbons.low.slice(3 * z, 3 * z + 3), h = ribbons.high.slice(3 * z, 3 * z + 3), n = Math.floor(i / 10), span = h[0] - l[0]; return z === 2 ? [l[0], h[0]] : [l[0] + 0.25 * r(n, 0.8191725) * span, h[0] - 0.38 * r(n, 0.6710436) * span]; };
        for (let k = 0; k < 400; k++) ribbons.drift(10 * STEP); ({ list: a } = ribbons.read());
        for (let k = 0; k < 120; k++) { ribbons.drift(STEP); const { list: b } = ribbons.read(); for (let i = 0; i < ribbons.count; i++) { const o = i * F; if (a[o + 5] === b[o + 5]) continue; const [l, h] = block(i), clamp = (v) => Math.max(0, Math.min(1, v)), slow = clamp((a[o + 6] - 0.02) / 0.1), shown = clamp(Math.min((h - a[o]) / (0.12 * (h - l)), (a[o + 4] - a[o + 3]) / (1.2 * ribbons.reach))) * slow * slow * (3 - 2 * slow); out.reborn++; if (shown > 0.12) out.seen++; out.worst = Math.max(out.worst, shown); } a = b; }
        const share = new Array(10).fill(0); let n = 0; for (let i = 0; i < ribbons.count; i++) if (i % 10 > 6) { const o = i * F, x = (a[o] - ribbons.low[6]) / (ribbons.high[6] - ribbons.low[6]); share[Math.max(0, Math.min(9, Math.floor(10 * x)))]++; n++; } out.slices = share.map((c) => (10 * c) / n); stage.stopped = false; return out; });
      assert(kept.reborn > 50 && kept.seen === 0, `${scene} pops ${JSON.stringify(kept)}`); assert(Math.min(...kept.slices) > 0.7 && Math.max(...kept.slices) < 1.3, `${scene} uneven ${kept.slices}`); say(`${scene}: none pop`, `${kept.reborn} left and came back, the most visible at ${(100 * kept.worst).toFixed(0)}%; crowding stays within ${kept.slices.map((v) => v.toFixed(2)).sort().filter((_, i) => i % 9 === 0).join(' to ')} of even`);
    }
    for (const layer of [null, 'pressure', 'vorticity', 'viscosity']) { if (layer === null) await p.click('#tabs [data-key=vehicles]'); else await p.click(`[data-layer=${layer}]`); await p.waitForTimeout(1500); const times = await p.evaluate(() => new Promise((done) => { const t = []; let last = performance.now(); requestAnimationFrame(function tick() { const now = performance.now(); t.push(now - last); last = now; if (t.length < 200) requestAnimationFrame(tick); else done(t.sort((a, b) => a - b)); }); })); assert(times[100] < 20 && times[190] < 40, `${layer} slow frames ${times[100]} ${times[190]}`); say(`frame time, ${layer || 'air speed'}`, `median ${times[100].toFixed(1)} ms, 95% under ${times[190].toFixed(1)}`); }
  },
  /* The Speed slider must be seen: road, wheels, arrows and clouds move at a quarter of the real speed, and the wheels roll the way the road goes. */
  async pace(open) {
    const p = await open({}, null, false, '#car');
    for (const scene of ['car', 'lorry', 'racer', 'convoy']) {
      await p.evaluate((h) => { location.hash = h; }, scene); await until(p, (s) => s.scene === scene && s.step > 12, 15000, scene); const said = [];
      for (const speed of [20, 100, 200]) {
        await p.locator('#speed').fill(String(speed)); await until(p, (s) => s.speed === speed, 12000, 'speed'); const at = () => p.evaluate(() => { const s = Tunnel.peek(); return [s.travelled, performance.now()]; }), a = await at(); await p.waitForTimeout(1200); const b = await at(), shown = (1000 * (b[0] - a[0])) / (b[1] - a[1]), want = speed / 3.6 / 4;
        assert(Math.abs(shown / want - 1) < 0.08, `${scene} at ${speed} km/h moves ${shown} m/s on screen, not ${want}`); said.push(shown.toFixed(1));
      } say(scene, `${said.join(', ')} metres a second on screen at 20, 100, 200 km/h`);
    }
    /* The wheel is drawn from a shape of radius 1. Where it touches the road it must move with the road, towards the back; its top goes forward. */
    const spun = await p.evaluate(() => { const r = 0.32, step = 0.01, at = (moved, x, z) => { const [c, s] = Tunnel.rolled(moved, r); return [c * x + s * z, c * z - s * x]; }; return { low: at(step, 0, -1)[0], high: at(step, 0, 1)[0], step }; }); assert(Math.abs(spun.low - spun.step) < 1e-4 && Math.abs(spun.high + spun.step) < 1e-4, JSON.stringify(spun)); say('wheels', 'roll with the road, tops going forward');
    /* The clouds: with the solved air held still, the wisps in the wake must slide backwards by about as much as the wind blew, and stay put when it does not blow. */
    await p.evaluate(() => { const { prototype } = Tunnel.RoadApp; prototype.held = prototype.frame; prototype.frame = function (...a) { window.stage = this; return this.stopped ? null : this.held(...a); }; location.hash = 'car'; }); await until(p, (s) => s.scene === 'car' && s.step > 60, 20000, 'car'); await p.click('[data-layer=viscosity]'); await p.waitForTimeout(1500);
    const blown = await p.evaluate(() => {
      const { stage } = window, { haze, eye, view } = stage, { gl } = view; stage.stopped = true; stage.going = null; Object.assign(eye, { around: 0, above: 0.05 }); const [s] = stage.wait; let owed = 0; const blow = haze.blow; haze.blow = function (_, ...rest) { blow.call(this, owed, ...rest); };
      const picture = (flow) => { owed = flow; stage.held(0, false); const { wide, tall } = haze, out = new Uint8Array(4 * wide * tall); gl.bindFramebuffer(gl.FRAMEBUFFER, haze.cloud.frame); gl.readPixels(0, 0, wide, tall, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return { wide, tall, out }; };
      /* The cloud's outline stays where the solver put it, so look only at how far each spot is above or below its own average. */
      const WIND = 0.16, still = picture(0), again = picture(0), pairs = Array.from({ length: 8 }, () => { picture(0.61); return [picture(0), picture(WIND)]; }), { wide, tall } = still, N = wide * tall, mean = new Float32Array(N); for (const [a] of pairs) for (let i = 0; i < N; i++) mean[i] += a.out[4 * i + 3] / pairs.length;
      const metre = tall / (2 * Math.tan(0.28) * eye.far), from = Math.round(wide / 2 + (2.6 - eye.target[0]) * metre), to = Math.round(wide / 2 + (5.4 - eye.target[0]) * metre), odd = (a, i) => a.out[4 * i + 3] / mean[i] - 1, match = (d) => { let ab = 0, aa = 0, bb = 0; for (const [a, b] of pairs) for (let y = 0; y < tall; y++) for (let x = from; x < to; x++) { const i = y * wide + x; if (mean[i] < 25 || mean[i + d] < 25) continue; const p = odd(a, i), q = odd(b, i + d); ab += p * q; aa += p * p; bb += q * q; } return ab / Math.sqrt(aa * bb); };
      let best = 0, most = -1; for (let d = -14; d <= 16; d++) { const m = match(d); if (m > most) { most = m; best = d; } } haze.blow = blow; stage.stopped = false; return { still: still.out.reduce((n, v, i) => n + Math.abs(v - again.out[i]), 0), alike: most, stuck: match(0), moved: best / metre, wind: WIND };
    });
    assert(blown.still === 0 && blown.alike > 0.8 && blown.alike > blown.stuck && blown.moved > 0.4 * blown.wind && blown.moved < 1.3 * blown.wind, JSON.stringify(blown)); say('clouds', `the wake's wisps moved back ${blown.moved.toFixed(2)} m while the open wind blew ${blown.wind} m; in still air they do not change`);
    await p.click('#run'); const a = await peek(p); await p.waitForTimeout(300); assert.equal((await peek(p)).travelled, a.travelled); say('pause', 'the road stops');
  },
  /* The flat flows with their width shown: every arrow must blow as the solved slice says, whichever slice it is in, and none may drift sideways. */
  async spanned(open, scenes) {
    const p = await open(); await holdSpan(p);
    for (const scene of scenes) {
      await p.evaluate((h) => { location.hash = h; }, scene); await until(p, (s) => s.scene === scene && s.step > (scene === 'wing' ? 150 : 40), 20000, scene); await p.waitForTimeout(300);
      const moved = await p.evaluate(() => {
        const { stage } = window, { ribbons, last, view: { air } } = stage, { locator } = last.mesh, F = 32, [left, bottom, right, top] = air.box; stage.stopped = true; const m = { e: 0 }, wind = (x, z) => { m.x = x; m.y = z; m.e = locator.near(x, z); const u = Tunnel.Tracers.prototype.speed.call({ locator, U: last.U, V: last.V }, m); return u ? [m.u, m.v] : null; };
        ribbons.owed = 0; const FLOW = 0.6 * ribbons.gap, { list: a } = ribbons.read(); ribbons.pass(FLOW, true); const { list: b } = ribbons.read(), off = []; let side = 0, slices = 0;
        for (let i = 0; i < ribbons.count; i++) { const o = i * F, [x, y, z] = a.slice(o, o + 3); if (a[o + 5] !== b[o + 5]) continue; side = Math.max(side, Math.abs(b[o + 1] - y)); slices = Math.max(slices, Math.abs(y)); if (x < left + 1 || x > right - 1 || z < bottom + 0.3 || z > top - 0.3 || b[o + 2] <= ribbons.ground + 1e-4) continue; const v = wind(x, z), w = v && wind(x + 0.5 * FLOW * v[0], z + 0.5 * FLOW * v[1]); if (w) off.push(Math.hypot(x + FLOW * w[0] - b[o], z + FLOW * w[1] - b[o + 2]) / FLOW); }
        off.sort((p, q) => p - q); const n = off.length; return { n, mean: off.reduce((s, v) => s + v, 0) / n, most: off[Math.floor(0.99 * n)], worst: off[n - 1], side, slices };
      });
      assert(moved.n > 500 && moved.mean < 0.01 && moved.most < 0.05 && moved.side === 0 && moved.slices > 5, `${scene} ${JSON.stringify(moved)}`);
      const kept = await p.evaluate(() => { const { stage } = window, { ribbons } = stage, { entry } = ribbons, F = 32, STEP = 0.03 * ribbons.reach, out = { reborn: 0, worst: 0 }, r = (n, k) => (n * k) % 1, clamp = (v) => Math.max(0, Math.min(1, v));
        const block = (i) => { const z = i % 10 < 4 ? 0 : i % 10 < 7 ? 1 : 2, l = ribbons.low.slice(3 * z, 3 * z + 3), h = ribbons.high.slice(3 * z, 3 * z + 3), n = Math.floor(i / 10), span = h[0] - l[0]; return z === 2 ? [l[0], h[0], l[2], h[2]] : [l[0] + 0.25 * r(n, 0.8191725) * span, h[0] - 0.38 * r(n, 0.6710436) * span, l[2], h[2] - 0.35 * r(n, 0.8191725) * (h[2] - l[2])]; };
        for (let k = 0; k < 200; k++) ribbons.drift(10 * STEP); let { list: a } = ribbons.read();
        for (let k = 0; k < 80; k++) { ribbons.drift(STEP); const { list: b } = ribbons.read(); for (let i = 0; i < ribbons.count; i++) { const o = i * F; if (a[o + 5] === b[o + 5]) continue; const [l, h, low, high] = block(i), slow = clamp((a[o + 6] - 0.02) / 0.1); let ends = entry === 2 ? 1 : Math.min(a[o] - l, h - a[o]) / (0.12 * (h - l)); if (entry === 1) ends = Math.min(ends, (high - a[o + 2]) / (0.12 * (high - low))); out.reborn++; out.worst = Math.max(out.worst, clamp(Math.min(ends, (a[o + 4] - a[o + 3]) / (1.2 * ribbons.reach))) * slow * slow * (3 - 2 * slow)); } a = b; }
        stage.stopped = false; return out; });
      assert((scene.startsWith('vort') ? kept.reborn === 0 : kept.reborn > 20) && kept.worst < 0.12, `${scene} pops ${JSON.stringify(kept)}`);
      /* zoomed right out and from the other side no part of the screen may be bare */
      const bare = async (when) => { const least = await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const c = document.createElement('canvas'); c.width = 720; c.height = 450; const pen = c.getContext('2d'); pen.drawImage(document.getElementById('solid'), 0, 0, 720, 450); const { data } = pen.getImageData(0, 0, 720, 450), low = new Array(24).fill(255), high = new Array(24).fill(0); for (let i = 0; i < data.length; i += 4) { const n = i / 4, x = n % 720, y = (n - x) / 720, k = 6 * Math.floor((4 * y) / 450) + Math.floor((6 * x) / 720); low[k] = Math.min(low[k], data[i]); high[k] = Math.max(high[k], data[i]); } done(Math.min(...high.map((h, k) => h - low[k]))); }))); if (shots) await p.screenshot({ path: `${shots}/span-${scene}-${when.replace(/ /g, '-')}.png` }); assert(least > 8, `${scene} ${when}: bare patch ${least}`); };
      await bare('opening'); await p.mouse.move(700, 400); for (let i = 0; i < 15; i++) await p.mouse.wheel(0, 240); await p.waitForTimeout(300); await bare('zoomed out'); await p.mouse.down(); await p.mouse.move(1150, 420, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(300); await bare('other side'); await p.mouse.dblclick(640, 600);
      say(scene, `${moved.n} arrows checked, off by ${(100 * moved.mean).toFixed(2)}% of the wind on average, 99 in 100 within ${(100 * moved.most).toFixed(1)}%, worst ${(100 * moved.worst).toFixed(1)}%; sideways ${moved.side}; most visible one to leave ${(100 * kept.worst).toFixed(0)}%`);
    }
  },
  span: (open) => parts.spanned(open, ['wing', 'cylinder', 'flapping', 'shear']),
  'span-flows': (open) => parts.spanned(open, ['channel', 'stagnation', 'vortex', 'vortices']),
  async 'span-use'(open) {
    const p = await open(); await holdSpan(p);
    /* the colour of the spin must be the same whichever side it is seen from */
    await p.evaluate(() => { location.hash = 'cylinder'; }); await until(p, (s) => s.scene === 'cylinder' && s.step > 150, 20000, 'cylinder'); await p.waitForTimeout(400);
    const hues = await p.evaluate(() => { const { stage } = window, { haze, eye, view: { gl } } = stage; stage.stopped = true; stage.going = null; const count = (around) => { Object.assign(eye, { around, above: 0.9 }); stage.held({ ...stage.last, seconds: 0, flow: 0 }); const { wide, tall } = haze, out = new Uint8Array(4 * wide * tall); gl.bindFramebuffer(gl.FRAMEBUFFER, haze.cloud.frame); gl.readPixels(0, 0, wide, tall, gl.RGBA, gl.UNSIGNED_BYTE, out); gl.bindFramebuffer(gl.FRAMEBUFFER, null); let red = 0, blue = 0; for (let i = 0; i < out.length; i += 4) { if (out[i] > out[i + 2] + 20) red++; if (out[i + 2] > out[i] + 20) blue++; } return blue / (red + blue); }; const r = [count(0), count(Math.PI)]; stage.stopped = false; return r; });
    assert(hues[0] > 0.5 && Math.abs(hues[0] - hues[1]) < 0.12, 'colour turns over: ' + hues); say('colour of the spin', `blue share ${hues.map((h) => h.toFixed(2)).join(' and ')} seen from one side and the other`);
    for (const layer of [null, 'pressure', 'viscosity', 'smoke']) { if (layer) await p.click(`[data-layer=${layer}]`); await p.waitForTimeout(900); const t = await p.evaluate(() => new Promise((done) => { const t = []; let last = performance.now(); requestAnimationFrame(function tick() { const now = performance.now(); t.push(now - last); last = now; if (t.length < 200) requestAnimationFrame(tick); else done(t.sort((a, b) => a - b)); }); })); assert(t[100] < 20 && t[190] < 40, `${layer} slow frames ${t[100]} ${t[190]}`); say(`frame time, ${layer || 'vorticity'}`, `median ${t[100].toFixed(1)} ms, 95% under ${t[190].toFixed(1)}`); }
    await p.click('#run'); const a = await peek(p); await p.waitForTimeout(300); assert.equal((await peek(p)).span.travelled, a.span.travelled); await p.click('#run'); await p.click('[data-layer=arrows]'); await flat(p); await p.click('#deep-row'); await p.waitForTimeout(300); assert((await peek(p)).span); await p.click('#tabs [data-key=vehicles]'); await p.waitForTimeout(500); assert(await p.isDisabled('#deep')); say('switch', 'flat and back, off for tabs that are solved in 3D');
  },
  async tabs(open) {
    const p = await open(); await until(p, (s) => s.step > 20, 9000, 'wing'); const names = await p.$$eval('#tabs a', (a) => a.map((x) => x.textContent)); assert.deepEqual(names, ['Wing', 'Cylinder', 'Vehicles', 'Flapping', 'Basic flows', 'Aeroplane']);
    await p.locator('#tabs a').nth(1).focus(); await p.keyboard.press('Enter'); await until(p, (s) => s.scene === 'cylinder' && s.step > 5, 6000, 'cylinder by keyboard'); assert.equal(await p.locator('#tabs [aria-current]').textContent(), 'Cylinder'); say('tab by keyboard', 'cylinder');
    /* quick switching must not mix scenes */
    for (const key of ['wing', 'aeroplane', 'vehicles', 'basic', 'flapping', 'wing', 'cylinder', 'wing', 'cylinder']) await p.click(`#tabs [data-key=${key}]`); const s = await until(p, (q) => q.scene === 'cylinder' && q.step > 10, 9000, 'after quick switching'); assert(s.nodes > 5000 && s.reynolds === 100); say('quick switching', `${s.nodes} points`);
    const r = await until(p, (q) => q.rhythm, 45000, 'vortex rhythm'); assert(Math.abs(r.rhythm - 0.1643) < 0.012, 'rhythm ' + r.rhythm); say('vortex rhythm on the page', await p.locator('#rhythm').textContent());
    await p.locator('#spin').fill('-1.5'); const spun = await until(p, (q) => q.spin === -1.5 && q.lift > 1.5, 12000, 'lift from spin'); say('clockwise spin lifts', spun.lift.toFixed(2)); if (shots) await p.screenshot({ path: shots + '/spin.png' });
    await p.click('#tabs [data-key=basic]'); for (const flow of ['shear', 'channel', 'stagnation', 'vortex', 'vortices']) { await p.click(`#picker [data-key=${flow}]`); await until(p, (q) => q.scene === flow && q.step > 5, 5000, flow); assert.match(await p.locator('#lesson-formula .proof').textContent(), /_solves?$/); } say('basic flows', 'all five run');
    await p.click('#tabs [data-key=wing]'); await p.click('#tabs [data-key=basic]'); assert.equal((await peek(p)).scene, 'vortices'); await p.click('#tabs [data-key=cylinder]'); assert.equal(await p.locator('#spin').inputValue(), '-1.5'); say('choices', 'remembered when coming back');
  },
  async plane(open) {
    const p = await open({}, null, false, '#aeroplane'); await until(p, (s) => s.plane?.left === 0, 6000, 'traced air'); const set = async (o) => { for (const k in o) await p.locator('#' + k).fill(String(o[k])); return (await until(p, (s) => Object.keys(o).every((k) => s.plane.at[k] === o[k]) && s.plane.left === 0, 9000, JSON.stringify(o))).plane; };
    const level = await set({ angle: 3 }); assert.equal(level.said.roll, 'balanced'); const rolled = await set({ ailerons: 12 }); assert.match(rolled.said.roll, /rolls right$/); assert.match(rolled.said.yaw, /swings left$/); assert.match(await p.locator('#rhythm').textContent(), /^Holds up [\d,]+ kg, rolls right/); await set({ ailerons: 0 }); assert.match((await set({ elevator: -10 })).said.pitch, /nose rises$/); await set({ elevator: 0 }); assert.match((await set({ rudder: 15 })).said.yaw, /swings right$/); say('controls', 'roll right with nose lagging left, pitch up, yaw right');
    await p.mouse.move(700, 300); await p.mouse.down(); await p.mouse.move(850, 340, { steps: 5 }); await p.mouse.up(); const turned = (await peek(p)).plane.eye; assert(Math.abs(turned.around + 0.62) > 0.5); await p.mouse.wheel(0, -400); await p.waitForTimeout(100); assert((await peek(p)).plane.eye.far < 14); await p.click('#picker [data-key=Top]'); await p.waitForTimeout(1500); assert(Math.abs((await peek(p)).plane.eye.above - 1.5) < 0.05); assert.equal(await p.locator('#picker [aria-pressed=true]').textContent(), 'Top'); say('looking around', 'drag, wheel and view buttons');
    /* zoomed right out, arrows must reach every part of the screen */
    for (const view of ['Angle', 'Side', 'Front', 'Top']) { await p.click(`#picker [data-key=${view}]`); await p.waitForTimeout(1300); for (let i = 0; i < 15; i++) await p.mouse.wheel(0, 240); await p.waitForTimeout(250); const cells = await p.evaluate(() => { const gl = document.getElementById('solid'), c = document.createElement('canvas'); c.width = 720; c.height = 450; const pen = c.getContext('2d'); return new Promise((done) => requestAnimationFrame(() => { pen.drawImage(gl, 0, 0, 720, 450); const { data } = pen.getImageData(0, 0, 720, 450), cells = new Array(24).fill(0); for (let i = 0; i < data.length; i += 4) if (data[i] < 200) { /* the empty background is 218 */ const n = i / 4, x = n % 720, y = (n - x) / 720; cells[6 * Math.floor((4 * y) / 450) + Math.floor((6 * x) / 720)]++; } done(cells); })); }); if (shots) await p.screenshot({ path: `${shots}/plane-${view}.png` }); assert(Math.min(...cells) > 25, `${view}: a bare patch ${cells}`); say('no empty space', `${view} view, darkest and barest parts ${Math.max(...cells)} and ${Math.min(...cells)}`); }
    const before = (await peek(p)).plane.solves; await p.locator('#fine-row').click(); await p.waitForTimeout(300); const finer = (await peek(p)).plane; assert(finer.solves > before && Math.abs(finer.lift / level.lift - 1) < 0.05); say('high resolution', 'solved again with more panels'); await p.locator('#fine-row').click();
    const times = await p.evaluate(() => new Promise((done) => { const t = []; let last = performance.now(), n = 0; requestAnimationFrame(function tick() { const now = performance.now(); t.push(now - last); last = now; if (n === 20) { const a = document.getElementById('angle'); a.value = -4; a.dispatchEvent(new Event('input', { bubbles: true })); } if (++n < 200) requestAnimationFrame(tick); else done(t.sort((a, b) => a - b)); }); })); assert(times[190] < 25, 'slow frames ' + times[190]); say('frame time while a control moves', `median ${times[100].toFixed(1)} ms, 95% under ${times[190].toFixed(1)} ms`);
    await p.click('#run'); const a = await peek(p); await p.waitForTimeout(300); assert.equal((await peek(p)).plane.travelled, a.plane.travelled); say('pause', 'arrows stop');
  },
  async use(open) {
    const p = await open(); await until(p, (s) => s.step > 30, 9000, 'start');
    await p.locator('#angle').focus(); for (let i = 0; i < 12; i++) await p.keyboard.press('ArrowRight');
    const label = await p.locator('#angle-now').textContent(); assert.match(label, /^12( \([\d.]+\))?$/); say('angle by keyboard', label);
    const s = await until(p, (q) => q.step > 330, 14000, 'settled lift'); assert(Math.abs(s.lift - 3.32) < 0.5 && Math.abs(s.drag - 0.122) < 0.04); say('12 degrees on the page', `lift ${s.lift.toFixed(2)}, drag ${s.drag.toFixed(3)}`);
    const on = () => p.$$eval('#layers button', (b) => b.filter((x) => x.ariaPressed === 'true').map((x) => x.dataset.layer).join());
    assert.equal(await on(), 'vorticity,arrows,equation'); await p.click('[data-layer=pressure]'); await p.click('[data-layer=smoke]'); assert.equal(await on(), 'pressure,smoke,equation'); assert.equal(await p.locator('#scale-name').textContent(), 'Pressure'); await p.click('[data-layer=mesh]'); await p.click('[data-layer=velocity]'); await p.waitForTimeout(500); if (shots) await p.screenshot({ path: shots + '/all.png' }); say('layers', await on());
    for (const key of ['mesh', 'velocity', 'vorticity', 'arrows']) await p.click(`[data-layer=${key}]`);
    await p.click('#run'); const a = await peek(p); await p.waitForTimeout(400); const b = await peek(p); assert.equal(a.step + a.clock, b.step + b.clock); assert.equal(await p.getAttribute('#run', 'aria-label'), 'Start'); await p.click('#run'); await until(p, (q) => q.step > b.step + 5, 3000, 'resume'); say('pause and start', 'ok');
    await p.click('#learn'); await p.waitForTimeout(700); if (shots) await p.screenshot({ path: shots + '/learn.png' }); await p.click('[data-lesson="2"]'); await until(p, (q) => q.flap === 20 && q.angle === 0, 9000, 'lesson'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); assert(await p.locator('#lesson').isHidden()); say('lesson sets the wing', 'angle 0, flap 20');
    await p.mouse.move(700, 450); await p.mouse.wheel(0, -900); await p.waitForTimeout(300); if (shots) await p.screenshot({ path: shots + '/zoom.png' }); await p.mouse.dblclick(700, 700);
    await p.locator('#fine-row').click(); const fine = await until(p, (q) => q.nodes > 8000 && q.step > 40, 9000, 'high resolution'); say('high resolution', `${fine.nodes} points`);
    await p.click('#reset'); await until(p, (q) => q.step < 25, 3000, 'reset'); say('reset', 'ok');
  },
  async small(open) {
    const p = await open({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); await until(p, (s) => s.step > 90, 12000, 'phone start');
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390); const small = await p.$$eval('button', (b) => b.filter((x) => x.offsetParent && (x.offsetHeight < 43 || x.offsetWidth < 43)).map((x) => x.id || x.textContent)); assert.deepEqual(small, []); if (shots) await p.screenshot({ path: shots + '/phone.png' });
    for (const tab of ['cylinder', 'vehicles', 'flapping', 'basic', 'aeroplane']) { await p.click(`#tabs [data-key=${tab}]`); await p.waitForTimeout(2500); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390); const tiny = await p.$$eval('button, #tabs a', (b) => b.filter((x) => x.offsetParent && (x.offsetHeight < 43 || x.offsetWidth < 43)).map((x) => x.id || x.textContent)); assert.deepEqual(tiny, []); if (shots) await p.screenshot({ path: `${shots}/phone-${tab}.png` }); }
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
