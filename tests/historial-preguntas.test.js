// «Anterior» y «Siguiente» de la pregunta sugerida (js/historial-preguntas.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HistorialPreguntas } from '../js/historial-preguntas.js';

test('empieza en la primera pregunta, sin poder retroceder', () => {
  const historial = new HistorialPreguntas(3);
  assert.equal(historial.actual, 0);
  assert.equal(historial.puedeRetroceder(), false);
  assert.equal(historial.puedeAvanzar(), true);
});

test('«Siguiente» al final trae una nueva, en orden y dando la vuelta', () => {
  const historial = new HistorialPreguntas(3);
  assert.deepEqual([historial.siguiente(), historial.siguiente(), historial.siguiente()], [1, 2, 0]);
  assert.equal(historial.mostradas, 4);
});

test('«Anterior» vuelve por las ya mostradas y se detiene en la primera', () => {
  const historial = new HistorialPreguntas(5);
  historial.siguiente();
  historial.siguiente();
  assert.equal(historial.anterior(), 1);
  assert.equal(historial.anterior(), 0);
  assert.equal(historial.puedeRetroceder(), false);
  assert.equal(historial.anterior(), 0);
});

test('después de retroceder, «Siguiente» recorre el mismo camino sin agregar nuevas', () => {
  const historial = new HistorialPreguntas(5);
  historial.siguiente();
  historial.siguiente();
  historial.anterior();
  historial.anterior();
  assert.equal(historial.siguiente(), 1);
  assert.equal(historial.siguiente(), 2);
  assert.equal(historial.mostradas, 3);
  assert.equal(historial.siguiente(), 3);
  assert.equal(historial.mostradas, 4);
});

test('con una sola pregunta no hay a dónde avanzar', () => {
  const historial = new HistorialPreguntas(1);
  assert.equal(historial.puedeAvanzar(), false);
  assert.equal(historial.siguiente(), 0);
  assert.equal(historial.mostradas, 1);
});

test('sin preguntas en el banco no hay pregunta actual ni navegación', () => {
  for (const total of [0, -2, 2.5, undefined, null]) {
    const historial = new HistorialPreguntas(total);
    assert.equal(historial.actual, null, String(total));
    assert.equal(historial.puedeRetroceder(), false);
    assert.equal(historial.puedeAvanzar(), false);
    assert.equal(historial.siguiente(), null);
    assert.equal(historial.anterior(), null);
  }
});

test('reiniciar (nueva sesión o banco cargado) vuelve a la primera y olvida el camino', () => {
  const historial = new HistorialPreguntas(4);
  historial.siguiente();
  historial.siguiente();
  historial.reiniciar(6);
  assert.equal(historial.actual, 0);
  assert.equal(historial.mostradas, 1);
  assert.equal(historial.puedeRetroceder(), false);
});
