import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useLang } from '../../i18n';
import Scramble from '../ui/Scramble';
import PrintPlate from '../oficio/PrintPlate';
import './Experience.css';

// Orden del más reciente al más viejo; los textos viven en i18n. El que tiene
// `monkey` (su dibujo) y `sheet` (su texto) se abre: la placa lo imprime.
// `work` es su pieza en obras, si la tiene: sin pieza, la hoja no lleva link.
const ROLES = [
  { key: 'oclu', org: 'oclü', monkey: 'oclu', work: 'oclucrm' },
  { key: 'grip', org: 'grip studio®', monkey: 'grip', work: 'grip' },
  { key: 'taxes', org: 'taxes software', monkey: 'taxes' },
];

const EASE = [0.19, 1, 0.22, 1];

/**
 * Oficio: la trayectoria como un libro de registro, una línea por rol:
 * cuándo, dónde y qué. El detalle no está hasta que se pide: cada placa es
 * una impresora y lo saca en papel.
 */
export default function Experience() {
  const reduced = useReducedMotion();
  const { t } = useLang();
  const x = t.experience;
  const [open, setOpen] = useState(null); // un trabajo impreso a la vez

  // Cada pieza entra una sola vez al cruzar el cuadro
  const reveal = (i = 0) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 28 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, margin: '0px 0px -12% 0px' },
          transition: { duration: 0.8, ease: EASE, delay: i * 0.06 },
        };

  return (
    <section id="experience" className="xp">
      <motion.header className="xp__head" {...reveal()}>
        <span className="section-slash" aria-hidden="true">///</span>
        <Scramble as="h2" className="xp__title" text={x.title} />
        <p className="xp__lead">{x.lead}</p>
      </motion.header>

      <ol className="xp__list">
        {ROLES.map((role, i) => {
          const r = x.roles[role.key];
          const what = (
            <div className="xp__what">
              <p className="xp__role label">{r.role}</p>
              {r.note && <p className="xp__note">{r.note}</p>}
            </div>
          );
          if (role.monkey && r.sheet) {
            return (
              <motion.li key={role.key} className="xp__job" style={{ '--z': ROLES.length - i }} {...reveal(i)}>
                <PrintPlate
                  id={`xp-${role.key}`}
                  when={r.when}
                  org={role.org}
                  monkey={role.monkey}
                  work={role.work}
                  works={x.works}
                  sheet={r.sheet}
                  open={open === role.key}
                  onOpen={(on) => setOpen((now) => (on ? role.key : now === role.key ? null : now))}
                >
                  {what}
                </PrintPlate>
              </motion.li>
            );
          }
          return (
            <motion.li key={role.key} className="xp__row" {...reveal(i)}>
              <span className="xp__when label tnum">{r.when}</span>
              <h3 className="xp__org">{role.org}</h3>
              {what}
            </motion.li>
          );
        })}
      </ol>
    </section>
  );
}
