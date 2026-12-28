import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIN, FUEGOS, OLA, SUELTA, alcanza, siguiente } from '../public/js/festejo.js';

/** Runs events one after the other and gives back where it ends and every action asked for. */
function corre(...eventos) {
  let estado = 'gris';
  const acciones = [];
  for (const evento of eventos) {
    const paso = siguiente(estado, evento);
    estado = paso.estado;
    if (paso.accion) acciones.push(paso.accion);
  }
  return [estado, ...acciones];
}
const falta = { tipo: 'datos', listo: false, visto: false };
const llegan = { tipo: 'datos', listo: true, visto: false };
const yaVisto = { tipo: 'datos', listo: true, visto: true };
const espia = { tipo: 'pide', listo: false };
const otraVez = { tipo: 'pide', listo: true };
const fin = { tipo: 'fin' };

test('nothing happens until the goal is reached', () => {
  assert.deepEqual(corre(falta, falta), ['gris']);
});
test('reaching it plays the show once and stays in colour', () => {
  assert.deepEqual(corre(falta, llegan, yaVisto, fin, yaVisto), ['color', 'empieza']);
});
test('a reload with the goal reached goes straight to colour', () => {
  assert.deepEqual(corre(yaVisto, yaVisto), ['color', 'pon']);
});
test('watching it again replays it and stays in colour', () => {
  assert.deepEqual(corre(yaVisto, otraVez, fin), ['color', 'pon', 'empieza']);
});
test('a peek plays it and goes back to grey', () => {
  assert.deepEqual(corre(falta, espia, fin), ['gris', 'empieza', 'vuelve']);
});
test('new data during a peek does not touch it', () => {
  assert.deepEqual(corre(falta, espia, falta, falta, fin), ['gris', 'empieza', 'vuelve']);
});
test('reaching the goal during a peek keeps the colour, without starting over', () => {
  assert.deepEqual(corre(falta, espia, llegan, fin), ['color', 'empieza']);
});
test('asking twice does not start it twice', () => {
  assert.deepEqual(corre(falta, espia, espia, fin), ['gris', 'empieza', 'vuelve']);
});
test('undoing goes back to grey, during the show or after it', () => {
  assert.deepEqual(corre(llegan, falta), ['gris', 'empieza', 'vuelve']);
  assert.deepEqual(corre(llegan, fin, falta), ['gris', 'empieza', 'vuelve']);
});
test('a late end after an undo does nothing', () => {
  assert.deepEqual(corre(llegan, falta, fin), ['gris', 'empieza', 'vuelve']);
});
test('signing out cuts it at once, and does nothing in grey', () => {
  const sale = { tipo: 'sale' };
  assert.deepEqual(corre(espia, sale), ['gris', 'empieza', 'corta']);
  assert.deepEqual(corre(yaVisto, sale), ['gris', 'pon', 'corta']);
  assert.deepEqual(corre(sale), ['gris']);
});

test('the show lasts 10 to 14 seconds and has a calm end', () => {
  assert.ok(FIN >= 10 && FIN <= 14);
  assert.ok(SUELTA < FIN);
  assert.ok(Math.max(...FUEGOS.map((x) => x.t)) < FIN - 2.5);
  assert.ok(Math.min(...FUEGOS.map((x) => x.t)) > OLA[1]);
});
test('never more than 3 bursts in any second', () => {
  for (const { t } of FUEGOS) assert.ok(FUEGOS.filter((x) => x.t >= t && x.t < t + 1).length <= 3, `at ${t}`);
});
test('the wave of colour only grows, from nothing to everything', () => {
  assert.equal(alcanza(0), 0);
  assert.equal(alcanza(OLA[0]), 0);
  assert.equal(alcanza(OLA[1]), 1);
  assert.equal(alcanza(FIN), 1);
  for (let t = 0; t < FIN; t += 0.05) assert.ok(alcanza(t + 0.05) >= alcanza(t));
});
