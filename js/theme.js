// Tema chiaro o scuro. Caricato in <head> e non come modulo, cosi' la pagina non lampeggia di bianco prima di diventare scura.
// Il chiaro e' il tema iniziale; la scelta vale per landing, hub e guide. La sala operatoria ha i suoi colori e non cambia.
(() => {
  const KEY = 'opusmed-theme', root = document.documentElement;
  const saved = () => { try { return localStorage.getItem(KEY) === 'dark'; } catch { return false; } };
  const SUN = '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>';
  const MOON = '<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/>';
  function apply(dark) {
    root.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111111' : '#ffffff');
    for (const b of document.querySelectorAll('[data-theme-toggle]')) {
      b.setAttribute('aria-pressed', String(dark)); b.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dark ? SUN : MOON}</svg>`;
    }
  }
  apply(saved());
  document.addEventListener('DOMContentLoaded', () => apply(root.classList.contains('dark')));
  document.addEventListener('click', e => {
    if (!e.target.closest?.('[data-theme-toggle]')) return;
    const dark = !root.classList.contains('dark');
    try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch { /* noop */ }
    apply(dark);
  });
  addEventListener('storage', e => { if (e.key === KEY) apply(saved()); });     // altre schede aperte
  addEventListener('pageshow', e => { if (e.persisted) apply(saved()); });      // ritorno con il tasto indietro
})();
