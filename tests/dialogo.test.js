// Diálogos propios de la app (js/dialogo.js), con elementos falsos: sin
// navegador. Comprueba promesas, Escape, foco, cola y que no queden oyentes.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearDialogos } from '../js/dialogo.js';

class ElementoFalso {
  constructor(documento) {
    this.documento = documento;
    this.textContent = '';
    this.hidden = false;
    this.dataset = {};
    this.isConnected = true;
    this.oyentes = new Map();
  }

  addEventListener(tipo, fn) {
    this.oyentes.set(tipo, [...(this.oyentes.get(tipo) ?? []), fn]);
  }

  removeEventListener(tipo, fn) {
    this.oyentes.set(tipo, (this.oyentes.get(tipo) ?? []).filter((f) => f !== fn));
  }

  emitir(tipo, evento = {}) {
    for (const fn of this.oyentes.get(tipo) ?? []) fn(evento);
  }

  click() {
    this.emitir('click');
  }

  focus() {
    this.documento.activeElement = this;
  }

  cuantosOyentes() {
    return [...this.oyentes.values()].reduce((suma, lista) => suma + lista.length, 0);
  }
}

class DialogoFalso extends ElementoFalso {
  open = false;
  aperturas = 0;

  showModal() {
    this.open = true;
    this.aperturas += 1;
  }

  close() {
    this.open = false;
  }

  // Escape: el navegador dispara «cancel», que se puede prevenir.
  escape() {
    const evento = { prevenido: false, preventDefault() { this.prevenido = true; } };
    this.emitir('cancel', evento);
    return evento;
  }
}

function montar() {
  const documento = { activeElement: null };
  const partes = {
    dialogo: new DialogoFalso(documento),
    titulo: new ElementoFalso(documento),
    mensaje: new ElementoFalso(documento),
    aceptar: new ElementoFalso(documento),
    cancelar: new ElementoFalso(documento),
  };
  const origen = new ElementoFalso(documento);
  origen.focus();
  return { ...partes, origen, documento, api: crearDialogos({ ...partes, documento }) };
}

test('confirmarAccion: muestra el mensaje y «Aceptar» resuelve true', async () => {
  const { api, dialogo, titulo, mensaje, aceptar, cancelar } = montar();
  const respuesta = api.confirmarAccion('¿Cerrar la sesión?', { titulo: 'Cerrar', aceptar: 'Cerrar sesión' });
  await Promise.resolve();
  assert.equal(dialogo.open, true);
  assert.equal(titulo.textContent, 'Cerrar');
  assert.equal(mensaje.textContent, '¿Cerrar la sesión?');
  assert.equal(aceptar.textContent, 'Cerrar sesión');
  assert.equal(cancelar.textContent, 'Cancelar');
  assert.equal(cancelar.hidden, false);
  aceptar.click();
  assert.equal(await respuesta, true);
  assert.equal(dialogo.open, false);
});

test('confirmarAccion: «Cancelar» resuelve false', async () => {
  const { api, cancelar } = montar();
  const respuesta = api.confirmarAccion('¿Descartar?');
  await Promise.resolve();
  cancelar.click();
  assert.equal(await respuesta, false);
});

test('confirmarAccion: Escape cancela (false) y la app cierra el diálogo, no el navegador', async () => {
  const { api, dialogo } = montar();
  const respuesta = api.confirmarAccion('¿Descartar?');
  await Promise.resolve();
  const evento = dialogo.escape();
  assert.equal(evento.prevenido, true);
  assert.equal(await respuesta, false);
  assert.equal(dialogo.open, false);
});

test('el foco va a la opción segura y vuelve a donde estaba al cerrar', async () => {
  const { api, cancelar, aceptar, origen, documento } = montar();
  const confirmacion = api.confirmarAccion('¿Seguro?');
  await Promise.resolve();
  assert.equal(documento.activeElement, cancelar);
  aceptar.click();
  await confirmacion;
  assert.equal(documento.activeElement, origen);

  const aviso = api.avisar('Listo');
  await Promise.resolve();
  assert.equal(documento.activeElement, aceptar);
  aceptar.click();
  await aviso;
  assert.equal(documento.activeElement, origen);
});

test('avisar: un solo botón («Entendido»), sin «Cancelar», y resuelve al cerrarse', async () => {
  const { api, aceptar, cancelar, dialogo } = montar();
  const aviso = api.avisar('No se pudo guardar.', { titulo: 'Aviso' });
  await Promise.resolve();
  assert.equal(aceptar.textContent, 'Entendido');
  assert.equal(cancelar.hidden, true);
  assert.equal(dialogo.dataset.tono, 'aviso');
  dialogo.escape();
  assert.equal(await aviso, undefined);
});

test('peligro marca el tono para pintar rojo la acción', async () => {
  const { api, dialogo, aceptar } = montar();
  const respuesta = api.confirmarAccion('¿Descartar?', { peligro: true });
  await Promise.resolve();
  assert.equal(dialogo.dataset.tono, 'peligro');
  aceptar.click();
  await respuesta;
});

test('dos diálogos seguidos esperan su turno (cola)', async () => {
  const { api, dialogo, mensaje, aceptar, cancelar } = montar();
  const primero = api.confirmarAccion('primero');
  const segundo = api.confirmarAccion('segundo');
  await Promise.resolve();
  assert.equal(mensaje.textContent, 'primero');
  assert.equal(dialogo.aperturas, 1);
  aceptar.click();
  assert.equal(await primero, true);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(mensaje.textContent, 'segundo');
  cancelar.click();
  assert.equal(await segundo, false);
  assert.equal(dialogo.aperturas, 2);
});

test('al cerrar no quedan oyentes: un clic tardío no afecta al siguiente diálogo', async () => {
  const { api, dialogo, aceptar, cancelar } = montar();
  const respuesta = api.confirmarAccion('¿Seguro?');
  await Promise.resolve();
  cancelar.click();
  await respuesta;
  assert.equal(aceptar.cuantosOyentes() + cancelar.cuantosOyentes() + dialogo.cuantosOyentes(), 0);
});
