import { useEffect, useState } from 'react';
import { motion, useScroll, useSpring } from 'motion/react';
import { jumpTo } from '../../hooks/useSmoothScroll';
import { asciiCut } from './AsciiCut';
import { useLang, rememberLang, EMAIL } from '../../i18n';
import { LANGS, pathOf } from '../../seo';
import { useTheme } from '../../theme';
import MonkeyMark from '../ui/MonkeyMark';
import './Hud.css';

const SECTION_IDS = ['hero', 'skills', 'projects', 'experience', 'contact'];

// Secciones cuyo contenido emerge con el scrub: aterrizar en el inicio
// exacto las muestra vacías o en ruido, así que el nav apunta más adentro
const LANDING_FRACTION = { contact: 0.55 };

/**
 * Marco: arriba la marca (símbolo y nombre), el idioma, el tema y el mail;
 * abajo la navegación en palabras y el playhead.
 */
export default function Hud({ live }) {
  const [active, setActive] = useState(0);
  const { lang, setLang, t } = useLang();
  const { theme, setTheme } = useTheme();

  const { scrollYProgress } = useScroll();
  const playhead = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 });

  // Sección activa: la última cuyo inicio pasó la mitad del encuadre
  useEffect(() => {
    let raf = null;

    const measure = () => {
      raf = null;
      const half = window.innerHeight * 0.5;
      let idx = 0;
      SECTION_IDS.forEach((id, i) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= half) {
          idx = i;
        }
      });
      setActive((prev) => (prev === idx ? prev : idx));
    };

    const onScroll = () => {
      if (raf == null) raf = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf != null) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // El centro del botón tocado: de ahí sale la ola del corte
  const originOf = (e) => {
    const r = e?.currentTarget?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined;
  };

  // Navegar es un corte de montaje: la ola ASCII tapa, salta y destapa
  const goTo = (id, e) => {
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const inset = (LANDING_FRACTION[id] ?? 0) * el.offsetHeight;
    asciiCut(() => jumpTo(top + inset + 2), originOf(e));
  };

  // en la misma pestaña cambia sin recargar; en otra, que abra ese idioma
  const pickLang = (next, e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      rememberLang(next);
      return;
    }
    e.preventDefault();
    setLang(next);
  };

  return (
    <>
      <header className={`hud hud--top ${live ? 'is-live' : ''}`}>
        <button type="button" className="hud__brand" onClick={(e) => asciiCut(() => jumpTo(0), originOf(e))} aria-label="volver arriba">
          <MonkeyMark size={34} compact className="hud__brand-mark" />
          <span className="hud__brand-name">{t.intro.sign}</span>
        </button>

        <div className="hud__right">
          <div className="hud__lang" role="group" aria-label="idioma / language">
            {/* enlaces de verdad, para que un buscador llegue al otro idioma */}
            {LANGS.map((l) => (
              <a
                key={l}
                className={`hud__lang-opt ${lang === l ? 'is-active' : ''}`}
                style={{ textAlign: 'center' }}
                href={pathOf(l)}
                hrefLang={l}
                aria-current={lang === l ? 'true' : undefined}
                onClick={(e) => pickLang(l, e)}
              >
                {l}
              </a>
            ))}
          </div>

          <button
            type="button"
            className="hud__theme"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-pressed={theme === 'dark'}
            aria-label={t.theme.dark}
          >
            <span className="hud__theme-dot" aria-hidden="true" />
          </button>

          <a className="hud__mail" href={`mailto:${EMAIL}`}>
            {t.projects.write}
          </a>
        </div>
      </header>

      <nav className={`hud hud--bottom ${live ? 'is-live' : ''}`} aria-label={lang === 'es' ? 'secciones' : 'sections'}>
        <ul className="hud__nav">
          {SECTION_IDS.map((id, i) => (
            <li key={id}>
              <button
                type="button"
                className={`hud__link label ${i === active ? 'is-active' : ''}`}
                onClick={(e) => goTo(id, e)}
                aria-current={i === active ? 'true' : undefined}
              >
                {t.nav[id]}
              </button>
            </li>
          ))}
        </ul>

        <div className="hud__timeline" aria-hidden="true">
          <motion.div className="hud__playhead" style={{ scaleX: playhead }} />
        </div>
      </nav>
    </>
  );
}
