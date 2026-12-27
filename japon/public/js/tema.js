// Theme before the first paint: the one chosen, or the system's
(function () {
  var system = matchMedia('(prefers-color-scheme: dark)');
  var KEY = 'vr.theme-choice';
  function paint() {
    var choice = null;
    try { choice = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
    var dark = choice ? choice === 'dark' : system.matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]').setAttribute('content', dark ? '#1b1b1e' : '#b5b8bc');
  }
  window.cambiarTema = function () {
    var next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch (e) { /* only for this visit */ }
    paint();
    document.documentElement.dataset.theme = next;
  };
  paint();
  system.addEventListener('change', paint);
  addEventListener('storage', paint);
})();
