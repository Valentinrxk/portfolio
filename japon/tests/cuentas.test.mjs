import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearCuentas, enCompras, leerNumero, mesesEntre, sumarInicial, sumarMes } from '../public/js/cuentas.js';

// The old page's formulas, as they were: S trip, G people, PL plan, AP contributions.
function viejas({ S, G, PL, AP }, hoy) {
  const mesesL = () => { const r = []; for (let m = S.inicio; m <= S.viaje && r.length < 60; m = sumarMes(m, 1)) r.push(m); return r; };
  const usd = (e) => (e ? (e.c === 'ARS' ? e.v / (S.dolar || 1) : e.v) : 0);
  const prev = (q, m) => usd(PL[q]?.m?.[m]);
  const real = (q, m) => AP.filter((x) => x.quien === q && x.mes === m).reduce((s, x) => s + x.usd, 0);
  const meta = (q) => { const c = G[q]?.compras || 0; return S.pasaje + S.resto + c + Math.max(0, (c - 500) * 0.5); };
  const abierto = (m) => m >= hoy;
  return (q, x = 0) => {
    let t = G[q]?.inicial || 0, dif = 0, pas = t >= S.pasaje ? S.inicio : null;
    const ya = t + AP.filter((z) => z.quien === q).reduce((s, z) => s + z.usd, 0), ac = {};
    for (const m of mesesL()) {
      const r = real(q, m), p = prev(q, m);
      if (!abierto(m)) dif += r - p; else if (r) dif += Math.max(0, r - p);
      t += abierto(m) ? Math.max(r, p + (r ? 0 : x)) : r; ac[m] = t; if (!pas && t >= S.pasaje) pas = m;
    }
    return { ya, fin: t, dif, pas, ac, meta: meta(q), sobra: t - meta(q) };
  };
}

test('every figure matches the old page, on made-up plans', () => {
  let seed = 7;
  const azar = (n) => { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (let i = 0; i < 300; i++) {
    const viaje = { inicio: '2030-01', viaje: sumarMes('2030-02', azar(30)), limite: '2030-09', modo: 'sep', pasaje: 100 + azar(900), resto: azar(900), dolar: 1 + azar(2000) };
    const personas = {}, plan = {}, aportes = {};
    for (const q of ['a', 'b']) {
      personas[q] = { nombre: q, inicial: azar(3) ? azar(400) : 1200, compras: azar(1500) };
      plan[q] = {};
      for (const m of mesesEntre(viaje.inicio, viaje.viaje)) if (azar(5)) plan[q][m] = azar(2) ? { v: azar(200), c: 'USD' } : { v: azar(90000), c: 'ARS' };
      for (let k = azar(9); k--;) aportes[`${q}${k}`] = { quien: q, mes: sumarMes('2030-01', azar(10)), usd: azar(300) };
    }
    const hoy = sumarMes('2029-12', azar(14)), extra = azar(3) * 50;
    const nuevas = crearCuentas({ viaje, personas, plan, aportes }, hoy);
    const viejo = viejas({ S: viaje, G: personas, PL: { a: { m: plan.a }, b: { m: plan.b } }, AP: Object.values(aportes) }, hoy);
    for (const q of ['a', 'b']) assert.deepEqual(nuevas.persona(q, extra), viejo(q, extra));
  }
});

test('customs take half of what goes over 500, both ways', () => {
  assert.equal(enCompras(-3), 0);
  assert.equal(enCompras(500), 500);
  assert.equal(enCompras(800), 700);
  const viaje = { inicio: '2030-01', viaje: '2030-03', pasaje: 10, resto: 5, dolar: 1 };
  const meta = (compras) => crearCuentas({ viaje, personas: { a: { inicial: 0, compras }, b: {} }, plan: { a: {}, b: {} }, aportes: {} }, '2030-01').persona('a').meta;
  assert.equal(meta(500), 515);
  assert.equal(meta(700), 815);
});

test('numbers are read as people write them here', () => {
  for (const [text, value] of [['300.000', 300000], ['1.234,56', 1234.56], ['1234,56', 1234.56], ['12.5', 12.5], ['$ 1.000', 1000], ['50', 50]]) assert.equal(leerNumero(text), value, text);
  assert.ok(Number.isNaN(leerNumero('')));
  assert.ok(Number.isNaN(leerNumero('hola')));
});

test('months cross the year', () => {
  assert.equal(sumarMes('2030-12', 1), '2031-01');
  assert.equal(sumarMes('2030-01', -1), '2029-12');
  assert.deepEqual(mesesEntre('2030-11', '2031-01'), ['2030-11', '2030-12', '2031-01'], 'the month of the trip counts');
});

test('the form offers the first open month that person has not logged', () => {
  const viaje = { inicio: '2030-01', viaje: '2030-04', pasaje: 10, resto: 5, dolar: 1 };
  const personas = { a: { inicial: 0, compras: 0 }, b: { inicial: 0, compras: 0 } };
  const de = (quien, ...meses) => meses.map((mes) => ({ quien, mes, usd: 5 }));
  const sugerido = (aportes, hoy, quien = 'a') => crearCuentas({ viaje, personas, plan: { a: {}, b: {} }, aportes: { ...aportes } }, hoy).sugerido(quien);
  assert.equal(sugerido([], '2029-11'), '2030-01', 'before the plan starts');
  assert.equal(sugerido([], '2030-02'), '2030-02', 'past months are not offered');
  assert.equal(sugerido(de('a', '2030-01', '2030-03'), '2030-01'), '2030-02');
  assert.equal(sugerido(de('a', '2030-01'), '2030-01', 'b'), '2030-01', 'each person has their own');
  assert.equal(sugerido(de('a', '2030-03', '2030-04'), '2030-03'), '2030-03', 'all logged: the current one');
  assert.equal(sugerido([], '2031-01'), '2030-04', 'the plan is over: the last one');
});

test('savings they already had add up in dollars, to the cent', () => {
  assert.equal(sumarInicial(100, { monto: 50, moneda: 'USD' }), 150);
  assert.equal(sumarInicial(100, { monto: 50, moneda: 'USD', dolar: 1000 }), 150, 'the rate is only for pesos');
  assert.equal(sumarInicial(0.1, { monto: 0.2, moneda: 'USD' }), 0.3);
  assert.equal(sumarInicial(10, { monto: 1000, moneda: 'ARS', dolar: 300 }), 13.33);
  assert.equal(sumarInicial(13.33, { monto: -3.33, moneda: 'USD' }), 10, 'undo takes it back');
  assert.equal(sumarInicial(2, { monto: -5, moneda: 'USD' }), 0, 'never below zero');
});
