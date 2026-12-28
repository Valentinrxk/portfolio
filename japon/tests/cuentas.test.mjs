import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearCuentas, enCompras, leerNumero, mesesEntre, sumarInicial, sumarMes } from '../public/js/cuentas.js';
import { cuando } from '../public/js/formato.js';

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

const VIAJE = { inicio: '2030-01', viaje: '2030-06', limite: '2030-05', modo: 'sep', pasaje: 600, resto: 400, dolar: 10 };
const usd = (...values) => Object.fromEntries(values.map((v, i) => [sumarMes('2030-01', i), typeof v === 'object' ? v : { v, c: 'USD' }]));
const armar = ({ viaje = {}, a = {}, b = {}, planA = {}, planB = {}, aportes = [], hoy = '2030-01' } = {}) =>
  crearCuentas({ viaje: { ...VIAJE, ...viaje }, personas: { a: { inicial: 0, compras: 0, ...a }, b: { inicial: 0, compras: 0, ...b } }, plan: { a: planA, b: planB }, aportes: { ...aportes } }, hoy);
const frases = (grupos) => grupos.map((g) => `${g.varia ? `${g.min} a ${g.max}` : g.v} ${cuando(g, grupos)}`);

test('equal months in a row are told together', () => {
  assert.deepEqual(frases(armar({ planA: usd(100, 60, 60, 200, 200, 200) }).porMes('a')), ['100 en enero', '60 en febrero y marzo', '200 por mes desde abril']);
  assert.deepEqual(frases(armar({ planA: usd(50, 50, 50, 50, 50, 50) }).porMes('a')), ['50 por mes'], 'always the same');
  assert.deepEqual(frases(armar({ planA: usd(50, 50, 50, 50, 50, 9) }).porMes('a')), ['50 por mes de enero a mayo', '9 en junio']);
  assert.deepEqual(frases(armar({ planA: usd(50, 50) }).porMes('a')), ['50 en enero y febrero', '0 por mes desde marzo'], 'a month without a plan is a zero');
});

test('only the months still to come and with nothing logged are told', () => {
  const cuentas = armar({ planA: usd(10, 20, 30, 30, 30, 30), aportes: [{ quien: 'a', mes: '2030-02', usd: 5 }], hoy: '2030-02' });
  assert.deepEqual(frases(cuentas.porMes('a')), ['30 por mes']);
  assert.deepEqual(armar({ hoy: '2031-01' }).porMes('a'), []);
});

test('pesos keep their amount and bring their dollars; the extra goes in each currency', () => {
  const cuentas = armar({ planA: usd({ v: 300, c: 'ARS' }, { v: 30, c: 'USD' }) });
  assert.deepEqual(cuentas.porMes('a').slice(0, 2).map(({ v, c, usd: u }) => [v, c, u]), [[300, 'ARS', 30], [30, 'USD', 30]], 'same dollars, different currency: apart');
  assert.deepEqual(cuentas.porMes('a', 5).slice(0, 2).map(({ v, c, usd: u }) => [v, c, u]), [[350, 'ARS', 35], [35, 'USD', 35]]);
});

test('a plan that changes all the time is summed up after the first two', () => {
  const grupos = armar({ planA: usd(10, 20, 30, 50, 40, 60) }).porMes('a');
  assert.deepEqual(frases(grupos), ['10 en enero', '20 en febrero', '30 a 60 por mes desde marzo']);
  const mezcla = armar({ planA: usd(10, 20, { v: 300, c: 'ARS' }, 50, 40, 60) }).porMes('a').at(-1);
  assert.deepEqual([mezcla.c, mezcla.min, mezcla.max], ['USD', 30, 60], 'with both currencies, in dollars');
});

test('the year shows up only when it changes', () => {
  const plan = Object.fromEntries(['2030-11', '2030-12', '2031-01', '2031-02', '2031-03'].map((mes, i) => [mes, { v: i < 1 ? 10 : 20, c: 'USD' }]));
  const viaje = { inicio: '2030-11', viaje: '2031-03' };
  assert.deepEqual(frases(armar({ viaje, planA: plan, hoy: '2030-11' }).porMes('a')), ['10 en noviembre', '20 por mes desde diciembre']);
  plan['2031-01'].v = 30;
  plan['2031-02'].v = plan['2031-03'].v = 5;
  plan['2030-12'].v = 10;
  assert.deepEqual(frases(armar({ viaje, planA: plan, hoy: '2030-11' }).porMes('a')), ['10 en noviembre y diciembre', '30 en enero de 2031', '5 en febrero y marzo de 2031']);
});

test('the sum: what they get to the trip with, less the trip, is what is left', () => {
  const justo = armar({ a: { inicial: 200 }, planA: usd(200, 200, 200, 200, 200, 200) }).reparto('a');
  assert.deepEqual(justo, { fin: 1400, ya: 200, pone: 1200, costo: 1000, queda: 400, compras: 400, aduana: 0, partes: { a: 400 }, apartado: 0, faltaApartado: 0, falta: 0, alcanza: null });
  const pasado = armar({ a: { inicial: 600 }, planA: usd(200, 200, 200, 200, 200, 200) }).reparto('a');
  assert.deepEqual([pasado.queda, pasado.compras, pasado.aduana], [800, 700, 100], 'half of what goes over 500');
  const extra = armar({ a: { inicial: 600 }, planA: usd(200, 200, 200, 200, 200, 200) }).reparto('a', 50);
  assert.deepEqual([extra.fin, extra.pone, extra.queda, extra.compras, extra.aduana], [2100, 1500, 1100, 900, 200]);
});

test('the figures on screen always add up, whatever the cents', () => {
  for (let i = 0; i < 400; i++) {
    const cuentas = armar({ a: { inicial: i * 7.37 }, b: { inicial: i * 3.91, compras: i % 3 ? 0 : i }, planA: usd(33.33, 10.5), planB: usd({ v: 777, c: 'ARS' }) });
    for (const r of [cuentas.reparto('a'), cuentas.reparto('b', 10), cuentas.reparto(['a', 'b'], { a: 20, b: 0 })]) {
      assert.equal(r.fin - r.costo, r.queda);
      assert.equal(r.ya + r.pone, r.fin);
      if (r.queda >= 0) assert.equal(r.compras + r.aduana, r.queda);
      if (r.compras < 500) assert.equal(r.aduana, 0);
    }
  }
});

test('with money missing it says how much, and the extra that closes it', () => {
  const r = armar({ planA: usd(100, 100, 100, 100, 100, 100) }).reparto('a');
  assert.deepEqual([r.queda, r.falta, r.compras, r.aduana, r.alcanza], [-400, 400, 0, 0, 70], '400 in 6 months, in steps of 10');
  assert.equal(armar({ planA: usd(100, 100, 100, 100, 100, 100) }).reparto('a', 70).falta, 0);
  assert.equal(armar({ planA: usd(100, 100, 100, 100, 100, 100) }).reparto('a', 30).alcanza, 70, 'counted from today, as the slider shows it');
  assert.equal(armar({ hoy: '2031-01' }).reparto('a').alcanza, null, 'no months left to put more in');
});

test('shopping already set aside is part of what is left, not on top', () => {
  const con = (inicial) => armar({ a: { inicial, compras: 700 } }).reparto('a');
  assert.deepEqual([con(1800).queda, con(1800).compras, con(1800).aduana, con(1800).apartado, con(1800).faltaApartado], [800, 700, 100, 700, 0]);
  assert.deepEqual([con(1500).compras, con(1500).faltaApartado, con(1500).falta], [500, 300, 0], 'the trip is paid, the shopping is not');
  assert.equal(con(900).falta, 100);
  assert.equal(con(900).faltaApartado, 800);
});

test('a common fund is one sum for the two, with the shopping of each', () => {
  const r = armar({ viaje: { modo: 'com' }, a: { inicial: 2900 }, b: { inicial: 300 } }).reparto(['a', 'b']);
  assert.deepEqual([r.fin, r.costo, r.queda, r.compras, r.aduana, r.partes], [3200, 2000, 1200, 1133, 67, { a: 567, b: 567 }]);
  const apartado = armar({ viaje: { modo: 'com' }, a: { inicial: 3250, compras: 1000 } }).reparto(['a', 'b']);
  assert.deepEqual([apartado.compras, apartado.aduana, apartado.partes, apartado.faltaApartado], [1000, 250, { a: 1000, b: 0 }, 0], 'what each set aside comes first');
  const falta = armar({ viaje: { modo: 'com' }, planA: usd(100, 100, 100, 100, 100, 100) }).reparto(['a', 'b']);
  assert.deepEqual([falta.falta, falta.alcanza], [1400, 120], 'each of the two');
});

test('a contribution way over its month may be savings from before', () => {
  const cuentas = armar({ planA: usd(100, 0) });
  const parece = (mes, dolares) => cuentas.pareceDeAntes({ quien: 'a', mes, usd: dolares });
  assert.equal(parece('2030-01', 201), true);
  assert.equal(parece('2030-01', 200), false);
  assert.equal(parece('2030-02', 900), false, 'nothing planned, nothing to compare with');
});
