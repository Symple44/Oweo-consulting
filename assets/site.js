/* Navigation and optional 3D: usable content never depends on JavaScript. */
(() => {
  const toggle = document.getElementById('nav-toggle');
  const overlay = document.getElementById('nav-overlay');
  if (toggle && overlay) {
    overlay.hidden = true;
    const setOpen = open => {
      overlay.hidden = !open;
      overlay.classList.toggle('is-open', open);
      overlay.setAttribute('aria-hidden', String(!open));
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
      document.body.classList.toggle('nav-open', open);
    };
    toggle.addEventListener('click', () => setOpen(overlay.hidden));
    overlay.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', event => {
      if (overlay.hidden) return;
      if (event.key === 'Escape') { setOpen(false); toggle.focus(); }
      if (event.key === 'Tab') {
        const links = [toggle, ...overlay.querySelectorAll('a')];
        const first = links[0], last = links[links.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    });
    matchMedia('(min-width:861px)').addEventListener('change', e => { if (e.matches) setOpen(false); });
  }
  const load = document.querySelector('.demo-load');
  load?.addEventListener('click', async () => {
    load.disabled = true;
    load.textContent = 'Chargement de la démonstration…';
    try {
      await import('./demo-3d.js');
      document.querySelector('.demo-fallback')?.remove();
      load.remove();
    } catch {
      load.textContent = 'Démonstration indisponible';
      load.setAttribute('role', 'status');
    }
  });
})();
