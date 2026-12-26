/* Clears the screen for a full view of the air: every part can be hidden by itself, or all of them at once. */
(function () {
  const $ = (id) => document.getElementById(id), main = document.querySelector('main'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const PARTS = [['tabs', 'Tabs'], ['title', 'Name and choices'], ['settings', 'Settings'], ['display', 'What to draw'], ['scale', 'Colour scale'], ['equation', 'Equation'], ['run', 'Start and pause'], ['chart', 'Tubes']];
  const off = new Set(); let bare = false;
  function show() {
    main.dataset.off = (bare ? ['all', 'buttons', ...PARTS.map(([key]) => key)] : [...off]).join(' ');
    $('hide').textContent = bare ? 'Show' : 'Hide'; $('hide').title = bare ? 'Bring everything back (H)' : 'Choose what to hide (H hides everything)';
    for (const box of $('hide-parts').querySelectorAll('input')) box.checked = !off.has(box.dataset.part);
  }
  function menu(open) {
    if (open === !$('hide-menu').hidden) return; $('hide-menu').hidden = !open; $('hide').setAttribute('aria-expanded', open);
    if (open) { $('hide-all').focus({ preventScroll: true }); if (!still.matches && window.Motion) Motion.animate($('hide-menu'), { y: [-10, 0], scale: [0.97, 1] }, { type: 'spring', stiffness: 480, damping: 30 }); }
  }
  function clear(on) { bare = on; menu(false); show(); $('hide').focus({ preventScroll: true }); }
  $('hide-parts').innerHTML = PARTS.map(([key, label]) => `<label class="switch"><span>${label}</span><input type="checkbox" role="switch" data-part="${key}" checked><i aria-hidden="true"></i></label>`).join('');
  $('hide').addEventListener('click', () => (bare ? clear(false) : menu($('hide-menu').hidden)));
  $('hide-all').addEventListener('click', () => clear(true));
  $('hide-parts').addEventListener('change', (e) => { const { part } = e.target.dataset; if (e.target.checked) off.delete(part); else off.add(part); show(); });
  if (document.fullscreenEnabled) { $('hide-full').hidden = false; $('hide-full').addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { $('hide-full').textContent = 'Full screen is not allowed here'; }); }); document.addEventListener('fullscreenchange', () => { $('hide-full').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; }); }
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#hide-menu, #hide')) menu(false); });
  document.addEventListener('keydown', (e) => {
    const typing = e.target.matches?.('input:not([type=range], [type=checkbox]), select, textarea');
    if (e.key === 'Escape') { if (!$('hide-menu').hidden) { menu(false); $('hide').focus(); } else if (bare) clear(false); }
    if ((e.key === 'h' || e.key === 'H') && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) clear(!bare);
  });
  Tunnel.hidden = () => ({ bare, off: [...off] }); show();
})();
