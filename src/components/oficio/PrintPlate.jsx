import { useCallback, useEffect, useRef, useState } from 'react';
import { getScrollVelocity } from '../../hooks/useSmoothScroll';
import { asciiCut } from '../cinema/AsciiCut';
import { jumpToWork } from '../sections/Projects';
import { glide } from './glide';
import './PrintPlate.css';

// three y el papel viajan en su propio chunk: se piden al acercar el mouse
// (o al tocar), nunca al cargar la página
const loadStage = () => import('./stage.js');
const prefersReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SLOT_Y = 60; // aire del canvas por encima de la ranura
const BELOW = 64; // y entre el papel y la placa de abajo
const LIP = 24; // el papel que asoma en reposo (igual que en el CSS)
const PEEK = 18; // lo que se deja ver entre el HUD y la placa al acompañar el papel

/** La misma hoja sin 3D: con movimiento reducido o sin WebGL. */
function FlatSheet({ monkey, sheet, children }) {
  const [art, setArt] = useState('');
  useEffect(() => {
    let alive = true;
    import('./monkeys.js').then((m) => alive && setArt(m.monkeyLines(monkey).join('\n')));
    return () => {
      alive = false;
    };
  }, [monkey]);
  return (
    <div className="flat">
      <pre className="flat__monkey" aria-hidden="true">{art}</pre>
      <div className="flat__text">
        <p className="flat__title">{sheet.title}</p>
        <ul>
          {sheet.lines.map((line) => <li key={line}>{line}</li>)}
        </ul>
        {children}
      </div>
    </div>
  );
}

/**
 * La placa de un trabajo, que es una impresora: el clic saca papel continuo
 * por abajo con lo que hubo en ese trabajo; otro clic, Escape o un tirón lo
 * arrancan. El contenido está siempre en el DOM; el canvas es solo la vista.
 *
 * fases: idle → loading → printing → open → falling → idle (o flat)
 */
export default function PrintPlate({ id, when, org, monkey, work, works, sheet, open, onOpen, children }) {
  const jobRef = useRef(null);
  const plateRef = useRef(null);
  const roomRef = useRef(null);
  const stageRef = useRef(null); // { stage, canvas }
  const turn = useRef(0); // cada apertura invalida a la anterior
  const [phase, setPhase] = useState('idle');
  const [link, setLink] = useState(null); // dónde quedó impreso “verlo en obras”
  const phaseRef = useRef('idle');
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  const go = useCallback((next) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const setRoom = (px) => {
    if (roomRef.current) roomRef.current.style.height = `${px}px`;
  };

  const drop = useCallback(() => {
    const now = stageRef.current;
    stageRef.current = null;
    if (!now) return;
    now.stage?.dispose();
    now.canvas.remove();
  }, []);

  // arma el escenario sobre la placa; `still`: ya impreso
  const mount = useCallback(async (lib, { still = false } = {}) => {
    const job = jobRef.current;
    const plate = plateRef.current;
    const rect = plate.getBoundingClientRect();
    // sin pieza en obras no se imprime “verlo en obras”
    const layout = lib.layoutSheet(plate.offsetWidth, { monkey, works: work ? works : null, ...sheet });
    setLink(layout.link && { ...layout.link, left: (plate.offsetWidth - layout.w) / 2 + layout.link.x });
    const width = document.documentElement.clientWidth;
    const height = Math.max(window.innerHeight, SLOT_Y + layout.l + 140);
    const canvas = document.createElement('canvas');
    canvas.className = 'xp__paper';
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {
      left: `${-rect.left}px`,
      top: `${plate.offsetHeight - SLOT_Y}px`,
      width: `${width}px`,
      height: `${height}px`,
    });
    job.append(canvas);
    const entry = { canvas, stage: null };
    stageRef.current = entry;
    const mine = () => stageRef.current === entry;
    try {
      entry.stage = lib.createStage(canvas, {
        width,
        height,
        slot: { x: rect.left + rect.width / 2, y: SLOT_Y },
        sheet: layout,
        small: width < 760,
        lip: LIP,
        velocity: getScrollVelocity,
        on: {
          feed: (px) => mine() && setRoom(px + BELOW),
          open: () => mine() && go('open'),
          // se arrancó, por un tirón o porque se cerró
          tear: () => {
            if (!mine()) return;
            go('falling');
            // ya, sin esperar a React: si no, el hueco se cierra de golpe y la
            // placa que se tocó más abajo salta
            jobRef.current.dataset.phase = 'falling';
            setRoom(0);
            onOpenRef.current(false);
          },
          gone: () => {
            if (!mine()) return;
            drop();
            go('idle');
          },
        },
      });
    } catch (error) {
      canvas.remove();
      stageRef.current = null;
      throw error;
    }
    if (still) {
      entry.stage.hang();
      entry.stage.start();
      setRoom(layout.l + BELOW);
      go('open');
      return;
    }
    await entry.stage.ready().catch(() => {}); // si no, compila al dibujar
    if (!mine()) return;
    entry.stage.start();
    go('printing');
    // acompañar el papel: si no entra, la página sube hasta que entre (sin
    // esconder la placa detrás del HUD)
    const hud = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-h')) || 52;
    const now = plate.getBoundingClientRect();
    const over = now.bottom + layout.l + 34 - (window.innerHeight - hud);
    const spare = now.top - hud - PEEK;
    const move = Math.min(over, spare);
    glide(plate, now.top - Math.max(0, move));
  }, [drop, go, monkey, sheet, work, works]);

  const start = useCallback(async () => {
    const mine = ++turn.current;
    drop();
    // si otra placa se está cerrando más arriba, esta no se mueve del lugar
    glide(plateRef.current, plateRef.current.getBoundingClientRect().top);
    if (prefersReduced()) {
      go('flat');
      return;
    }
    go('loading');
    try {
      const lib = await loadStage();
      if (turn.current !== mine) return;
      await mount(lib);
    } catch {
      if (turn.current === mine) go('flat');
    }
  }, [drop, go, mount]);

  const stop = useCallback(() => {
    turn.current++;
    const now = phaseRef.current;
    if (now === 'printing' || now === 'open') stageRef.current?.stage.tear();
    else if (now === 'loading' || now === 'flat') go('idle');
  }, [go]);

  // manda `open`: el clic, Escape u otra placa que se abrió
  const was = useRef(false);
  useEffect(() => {
    if (open === was.current) return;
    was.current = open;
    if (open) start();
    else stop();
  }, [open, start, stop]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onOpenRef.current(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // otro idioma u otro ancho con el papel afuera: la hoja nueva, ya colgada
  const again = useRef(null);
  again.current = () => {
    const now = phaseRef.current;
    if (now === 'falling') {
      drop();
      go('idle');
    }
    if (now !== 'printing' && now !== 'open') return;
    const mine = ++turn.current;
    loadStage().then((lib) => {
      if (turn.current !== mine) return;
      drop();
      mount(lib, { still: true });
    });
  };
  const shown = useRef(sheet);
  useEffect(() => {
    if (shown.current === sheet) return;
    shown.current = sheet;
    again.current();
  }, [sheet]);
  useEffect(() => {
    let w = document.documentElement.clientWidth;
    let timer = 0;
    const onResize = () => {
      const next = document.documentElement.clientWidth;
      if (next === w) return; // en el teléfono, la barra que se esconde
      w = next;
      clearTimeout(timer);
      timer = setTimeout(() => again.current(), 160);
    };
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => () => {
    turn.current++;
    drop();
    // si el componente vuelve (el refresco en caliente), vuelve cerrado
    phaseRef.current = 'idle';
    was.current = false;
    onOpenRef.current(false);
    setPhase('idle');
  }, [drop]);

  // el hueco vuelve a cero cuando no hay papel
  useEffect(() => {
    const room = roomRef.current;
    if (phase === 'idle') room.style.height = '';
    if (phase === 'flat') room.style.height = 'auto';
  }, [phase]);

  const preload = () => {
    if (!prefersReduced()) loadStage().catch(() => {});
  };
  const onLean = (e) => {
    const r = plateRef.current.getBoundingClientRect();
    plateRef.current.style.setProperty('--lean', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
  };

  // el papel se toca: el mouse lo empuja y, si tira, lo arranca
  const paper = () => stageRef.current?.stage;
  const paperEvents = {
    onPointerMove: (e) => e.pointerType === 'mouse' && paper()?.move(e),
    onPointerLeave: () => paper()?.leave(),
    onPointerDown: (e) => {
      if (e.target.closest('button')) return;
      if (e.pointerType !== 'mouse' || e.button !== 0 || !paper()?.grab(e)) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.preventDefault();
    },
    onPointerUp: () => paper()?.release(),
    onPointerCancel: () => paper()?.release(),
  };

  const toWorks = (e) => asciiCut(() => jumpToWork(work), { x: e.clientX || undefined, y: e.clientY || undefined });

  return (
    <div ref={jobRef} className="xp__print" data-phase={phase}>
      <div ref={plateRef} className="xp__row xp__row--print" onPointerEnter={preload} onPointerMove={onLean}>
        <span className="xp__when label tnum">{when}</span>
        <h3 className="xp__org">
          <button
            type="button"
            className="xp__button"
            aria-expanded={open}
            aria-controls={id}
            onFocus={preload}
            onClick={() => onOpen(!open)}
          >
            {org}
          </button>
        </h3>
        {children}
        <span className="xp__slot" aria-hidden="true">
          <i className="xp__tongue">
            <i className="xp__lip" />
          </i>
          <i className="xp__lamp" />
        </span>
      </div>
      <div ref={roomRef} id={id} className="xp__room" {...paperEvents}>
        {phase === 'flat' ? (
          <FlatSheet monkey={monkey} sheet={sheet}>
            {work && <button type="button" className="flat__works" onClick={toWorks}>{works}</button>}
          </FlatSheet>
        ) : (
          <div className={open ? 'sr-only' : ''} hidden={!open}>
            <p>{sheet.title}</p>
            <ul>
              {sheet.lines.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </div>
        )}
        {phase === 'open' && link && (
          // impreso al pie de la hoja; esto es lo que se toca
          <button
            type="button"
            className="xp__works"
            style={{ left: link.left, top: link.y, width: link.w, height: link.h }}
            onClick={toWorks}
          >
            {works}
          </button>
        )}
      </div>
    </div>
  );
}
