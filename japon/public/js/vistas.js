// The two parts of the page, each with its own address: the savings, and the places at #lugares.
const $ = (id) => document.getElementById(id);
const TITULO = { ahorro: 'japón', lugares: 'lugares · japón' };

/** `alCambiar(vista)` runs once the other part is on screen. */
export function crearVistas({ quieto, alCambiar }) {
  const nav = $('vistas');
  const partes = { ahorro: $('arriba'), lugares: $('vista-lugares') };
  const alto = { ahorro: 0, lugares: 0 };   // how far down each one was left
  let vista = 'ahorro';
  let hay = false;

  // kept on the way, not on leaving: going back, some browsers have moved the page by then
  addEventListener('scroll', () => { alto[vista] = scrollY; }, { passive: true });

  const pedida = () => (hay && location.hash === '#lugares' ? 'lugares' : 'ahorro');

  function pon(nueva) {
    vista = nueva;
    document.body.dataset.vista = nueva;
    for (const [nombre, parte] of Object.entries(partes)) parte.hidden = nombre !== nueva;
    for (const link of nav.children) {
      if (link.dataset.vista === nueva) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    document.title = TITULO[nueva];
    const top = alto[nueva];
    scrollTo({ top, behavior: 'instant' });
    // and once more over the place the browser remembers for that address
    requestAnimationFrame(() => vista === nueva && Math.abs(scrollY - top) > 1 && scrollTo({ top, behavior: 'instant' }));
    alCambiar(nueva);
  }

  let sigue = vista;                        // where it is going: the change waits for the picture of what was there
  function va(nueva, suave = false) {
    if (nueva === sigue) return;
    sigue = nueva;
    if (!suave || quieto.matches || !document.startViewTransition) return pon(nueva);
    document.documentElement.dataset.hacia = nueva;
    // only what is on screen is animated, so the length of the page does not matter
    document.startViewTransition(() => sigue === nueva && vista !== nueva && pon(nueva)).ready.catch(() => { /* another one started, or the page was hidden */ });
  }

  // going back and forth has the animation of the browser, when there is one
  const segunDireccion = () => {
    if (location.hash === '#arriba') alto.ahorro = 0;
    va(pedida());
  };
  addEventListener('popstate', segunDireccion);
  addEventListener('hashchange', segunDireccion);

  nav.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    // the one already on screen goes to its top
    if (link.dataset.vista === sigue) return scrollTo({ top: 0 });
    history.pushState(null, '', link.hash);
    va(link.dataset.vista, true);
  });

  return {
    get vista() { return vista; },
    /** Whether there are places to show. Without them the page is only the savings, whatever the address says. */
    hay(si) {
      hay = si;
      nav.hidden = !si;
      va(pedida());
    },
  };
}
