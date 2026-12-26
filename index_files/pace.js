/* Slow motion. Everything the air does on screen is played through here: it can run slower, or move on a little at a time while paused.
   Only the playing slows down. The steps are solved exactly as before, so no value depends on the pace. */
(function () {
  const RATES = [[1, '1×', 'normal speed'], [1 / 2, '1/2', 'half speed'], [1 / 4, '1/4', 'a quarter of the speed'], [1 / 10, '1/10', 'a tenth of the speed']];
  const NUDGE = 3 / 36, SHOWN = 1 / 3; /* a step forward: this many seconds of normal play, shown at this share of the speed so the eye can follow it */
  const $ = (id) => document.getElementById(id); let at = 0, owed = 0;
  const Pace = (Tunnel.pace = {
    get rate() { return RATES[at][0]; },
    /* Turns a frame's seconds into seconds for the air. on: whether the air moves during this frame. */
    take(seconds, running) {
      if (running) { owed = 0; return { air: seconds * RATES[at][0], on: true }; } if (owed <= 0) return { air: 0, on: false };
      const air = Math.min(owed, seconds * SHOWN); owed -= air; if (owed < 1e-9) owed = 0; return { air, on: true };
    },
    set(n) { at = (n + RATES.length) % RATES.length; const [, short, long] = RATES[at]; $('pace-now').textContent = short; $('pace').setAttribute('aria-label', `Playing at ${long}. Change it`); $('pace').title = `Slow motion: ${long} (S)`; $('pace').classList.toggle('slow', at > 0); },
    /* begin: pause gives back whether it is paused after the call. */
    begin(play, isRunning) {
      const step = () => { if (isRunning()) play(false); owed += NUDGE; };
      $('pace').addEventListener('click', () => Pace.set(at + 1)); $('step').addEventListener('click', step); Pace.set(0);
      document.addEventListener('keydown', (e) => {
        if (e.metaKey || e.ctrlKey || e.altKey || e.target.matches?.('input:not([type=range], [type=checkbox]), select, textarea')) return;
        if (e.key === 's' || e.key === 'S') Pace.set(at + 1); else if (e.key === '.') step(); else if (e.key === ' ' && !e.target.closest?.('button, a, input')) { e.preventDefault(); play(!isRunning()); }
      });
    },
  });
})();
