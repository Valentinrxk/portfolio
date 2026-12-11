// La hoja impresa: papel continuo con sus agujeros, sus dobleces, el mono y el
// texto, dibujados en un canvas que el escenario usa de textura.
import { MONKEYS, monkeyLines } from './monkeys.js';
import { LINE } from './paper.js';

export const PAPER = '#e3e4e8';
const BAND = '#dadbe1';
const PERF = 'rgba(35, 35, 39, 0.2)';
const INK = '#232327';
const INK_SOFT = '#4c4d55';
const RED = '#e10600';
const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, 'Cascadia Mono', Consolas, 'Courier New', monospace";
const CELL = 0.96; // alto de celda sobre tamaño de letra: apretado, así la tinta tapa
const WIDE = 760; // ancho de placa desde el que el dibujo va al costado del texto

const bench = () => document.createElement('canvas').getContext('2d');

function setFont(ctx, weight, size, family, track = 0) {
  ctx.font = `${weight} ${size}px ${family}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${size * track}px`;
}

// parte el texto en renglones de a lo sumo `max` px
function wrap(ctx, text, max) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > max) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  lines.push(line);
  return lines;
}

/**
 * layoutSheet(plateW, { monkey, title, lines, works }) → la hoja para una placa de
 * ese ancho: { w, l, folds, link, frames, loop, draw(canvas, scale, frame) },
 * en px de página; `link` es el lugar de “verlo en obras”, o null si `works`
 * viene vacío (la hoja sin pieza en obras: sin link ni su renglón).
 */
export function layoutSheet(plateW, { monkey, title, lines, works }) {
  const ctx = bench();
  const wide = plateW >= WIDE;
  const w = Math.round(wide ? Math.min(plateW * 0.84, 1120) : plateW * 0.94);
  const k = wide ? w / 1115 : 1;
  const strip = wide ? 34 * k : 20; // la tira de los agujeros
  const pad = wide ? 34 * k : 14;
  const left = strip + pad;
  const inner = w - left * 2;

  const { art, top, frames, loop } = MONKEYS[monkey];
  const cols = Math.max(...art.map((s) => s.length));
  setFont(ctx, 700, 100, MONO);
  const advance = ctx.measureText('M').width / 100;
  const artW = wide ? inner * 0.6 : inner;
  const size = artW / (cols * advance);
  const artH = art.length * size * CELL;

  const textX = wide ? left + artW + inner * 0.045 : left;
  const textW = wide ? w - left - textX : inner;
  const titleSize = wide ? 50 * k : 30;
  const bodySize = wide ? Math.max(15, 21 * k) : 16;
  const gap = bodySize * 0.85;
  setFont(ctx, 700, titleSize, SANS, -0.035);
  const titleLines = wrap(ctx, title, textW);
  setFont(ctx, 400, bodySize, SANS);
  const bodyLines = lines.map((s) => wrap(ctx, s, textW));
  const titleH = titleLines.length * titleSize * 1.02;
  const bodyH = bodyLines.reduce((sum, b) => sum + b.length * bodySize * 1.42 + gap * 2, 0);
  const textH = titleH + gap + bodyH;
  const linkSize = wide ? Math.max(14, 17 * k) : 16;
  setFont(ctx, 700, linkSize, SANS);
  const linkW = works ? ctx.measureText(works).width : 0;

  const margin = wide ? 52 * k : 30;
  const above = top ? 0 : margin; // al que cuelga del borde no le va margen
  // en angosto el link va en su propio renglón, debajo del texto
  const content = wide ? Math.max(artH - (margin - above), textH) : artH + 26 + textH + (works ? 44 : 0);
  // el largo, en renglones enteros: los agujeros caen parejos
  const l = Math.ceil((content + margin + (wide ? margin : above)) / LINE) * LINE;
  const folds = Math.max(wide ? 3 : 2, Math.round(l / 210));
  const artY = wide && !top ? (l - artH) / 2 : above;
  const textY = wide ? (l - textH) / 2 : above + artH + 26;

  // al pie, en el margen
  const linkY = wide ? l - margin * 0.55 - linkSize : l - margin - linkSize - 6;
  const link = works ? { x: textX - 10, y: linkY - 12, w: linkW + 20, h: linkSize + 26 } : null;

  const draw = (canvas, scale, frame = 0) => {
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(l * scale);
    const c = canvas.getContext('2d');
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.fillStyle = PAPER;
    c.fillRect(0, 0, w, l);
    // el pijama: bandas de dos renglones, apenas
    c.fillStyle = BAND;
    for (let y = LINE; y < l; y += LINE * 4) c.fillRect(strip, y, w - strip * 2, LINE * 2);

    // los troqueles: las tiras del costado y los dobleces
    c.strokeStyle = PERF;
    c.lineWidth = 1;
    c.setLineDash([2, 3]);
    c.beginPath();
    for (const x of [strip, w - strip]) {
      c.moveTo(x, 0);
      c.lineTo(x, l);
    }
    c.stroke();
    c.setLineDash([6, 4]);
    c.beginPath();
    for (let n = 1; n < folds; n++) {
      c.moveTo(0, (l * n) / folds);
      c.lineTo(w, (l * n) / folds);
    }
    c.stroke();
    c.setLineDash([]);

    // el mono
    const { red } = MONKEYS[monkey];
    c.textBaseline = 'top';
    c.textAlign = 'left';
    // la cinta bien entintada: cada carácter, más grande y más grueso que su
    // celda; donde golpea seguido se tocan y la masa queda maciza
    const big = size * 1.16;
    const shift = (size - big) / 2;
    setFont(c, 700, big, MONO);
    c.lineWidth = size * 0.085;
    c.lineJoin = 'round';
    monkeyLines(monkey, frame).forEach((line, r) => {
      const y = artY + r * size * CELL;
      for (let x = 0; x < line.length; x++) {
        if (line[x] === ' ') continue;
        const color = red.some(([row, a, b]) => row === r && x >= a && x <= b) ? RED : INK;
        c.fillStyle = color;
        c.strokeStyle = color;
        const px = left + x * size * advance + shift * advance;
        c.fillText(line[x], px, y + shift);
        c.strokeText(line[x], px, y + shift);
      }
    });

    // el texto
    let y = textY;
    c.fillStyle = INK;
    setFont(c, 700, titleSize, SANS, -0.035);
    for (const s of titleLines) {
      c.fillText(s, textX, y);
      y += titleSize * 1.02;
    }
    y += gap;
    setFont(c, 400, bodySize, SANS);
    for (const block of bodyLines) {
      c.fillStyle = PERF;
      c.fillRect(textX, y, textW, 1);
      y += gap;
      c.fillStyle = INK_SOFT;
      for (const s of block) {
        c.fillText(s, textX, y);
        y += bodySize * 1.42;
      }
      y += gap;
    }

    if (works) {
      c.fillStyle = INK;
      setFont(c, 700, linkSize, SANS);
      c.fillText(works, textX, linkY);
      c.fillRect(textX, linkY + linkSize * 1.18, linkW, 1.5);
    }

    // los agujeros de arrastre: agujeros de verdad
    c.globalCompositeOperation = 'destination-out';
    const r = wide ? 5.5 * k : 3.6;
    for (let hy = LINE / 2; hy < l; hy += LINE) {
      for (const x of [strip / 2, w - strip / 2]) {
        c.beginPath();
        c.arc(x, hy, r, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalCompositeOperation = 'source-over';
    return canvas;
  };

  return { w, l, folds, link, frames: frames.length, loop, draw };
}
