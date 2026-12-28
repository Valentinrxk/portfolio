// What the trip is made of for each one, and how far some money goes in it. No page in it, and nothing imported:
// the server uses it as well, so the goal of a newcomer is worked out in one place.

const TODO = 'alojamiento, trenes, comida y entradas';
const CASI_NADA = 0.02;                // of the goal: less than this left over is not "for shopping"
const CENTAVO = 0.005;

/**
 * The goal of someone, taken apart: the ticket, the parts of the rest, and what is left of it for the unexpected.
 * `resto` is the one of the group as it is now. `abrigo`: they have the warm clothes already, so that part is out.
 */
export function desglose({ viaje, resto = viaje.resto, abrigo = false }) {
  const { pasaje } = viaje;
  const suma = viaje.partes?.reduce((sum, p) => sum + p.usd, 0) ?? resto;
  // parts that add up to more than the total never make the goal bigger
  const escala = suma > resto ? resto / suma : 1;
  const partes = (viaje.partes ?? [{ nombre: TODO, usd: resto }])
    .map((p) => ({ ...p, usd: p.usd * escala, ...(p.abrigo && abrigo && { tengo: true }) }));
  const menos = partes.reduce((sum, p) => sum + (p.tengo ? p.usd : 0), 0);
  const meta = pasaje + resto - menos;
  const imprevistos = escala < 1 ? 0 : resto - suma;
  return { pasaje, partes, imprevistos, cuesta: meta - imprevistos, meta, menos };
}

/**
 * How far `fin` dollars go: ticket, parts, the unexpected and shopping, in that order. `compras`: what they set aside for it.
 * `nivel`: 'falta' (not the whole trip), 'viaje', 'imprevistos' (that too, and nearly nothing left) or 'compras'.
 */
export function alcance(d, fin, compras = 0) {
  let queda = fin;
  const cubre = (usd) => {
    const tiene = Math.min(usd, Math.max(0, queda));
    const falta = usd - tiene;
    queda -= usd;
    const estado = falta < CENTAVO ? 'todo' : tiene < CENTAVO ? 'nada' : 'parte';
    return { usd, tiene, falta: estado === 'todo' ? 0 : falta, estado };
  };
  const pasaje = cubre(d.pasaje);
  const partes = d.partes.map((p) => (p.tengo ? { ...p, tiene: 0, falta: 0, estado: 'tengo' } : { ...p, ...cubre(p.usd) }));
  const imprevistos = d.imprevistos ? cubre(d.imprevistos) : null;
  const sobra = Math.max(0, fin - d.meta);
  const falta = pasaje.falta + partes.reduce((sum, p) => sum + p.falta, 0);
  const nivel = falta ? 'falta' : imprevistos?.falta ? 'viaje' : sobra >= d.meta * CASI_NADA ? 'compras' : imprevistos ? 'imprevistos' : 'viaje';
  return { nivel, fin, cuesta: d.cuesta, pasaje, partes, imprevistos, falta, sobra, compras: cubre(compras) };
}
