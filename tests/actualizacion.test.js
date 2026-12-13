// Actualización automática tras un despliegue (js/actualizacion.js), con un
// navegador falso: contenedor de service workers, documento y recarga.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RUTA_SW,
  hayTrabajoEnCurso,
  prepararActualizacion,
  registrarServiceWorker,
} from '../js/actualizacion.js';

class Emisor {
  #oyentes = new Map();
  addEventListener(tipo, oyente) {
    this.#oyentes.set(tipo, [...(this.#oyentes.get(tipo) ?? []), oyente]);
  }
  emitir(tipo) {
    for (const oyente of this.#oyentes.get(tipo) ?? []) {
      oyente({ type: tipo });
    }
  }
}

function crearDocumento({ foco = 'BUTTON', dialogoAbierto = false } = {}) {
  const documento = new Emisor();
  documento.activeElement = foco ? { tagName: foco } : null;
  documento.visibilityState = 'visible';
  documento.querySelector = (selector) => (selector === 'dialog[open]' && dialogoAbierto ? {} : null);
  return documento;
}

function crearEscenario({ controlador = {}, ...opcionesDocumento } = {}) {
  const contenedor = new Emisor();
  contenedor.controller = controlador;
  const documento = crearDocumento(opcionesDocumento);
  const recargas = [];
  const control = prepararActualizacion({ contenedor, documento, recargar: () => recargas.push(1) });
  return { contenedor, documento, recargas, control };
}

const esperarTurno = () => new Promise((resolver) => setTimeout(resolver, 5));

test('la ruta del service worker es relativa (raíz o subruta de GitHub Pages)', () => {
  assert.equal(RUTA_SW, './sw.js');
});

test('trabajo en curso: escribir en un campo o un diálogo abierto', () => {
  assert.equal(hayTrabajoEnCurso(crearDocumento({ foco: 'TEXTAREA' })), true);
  assert.equal(hayTrabajoEnCurso(crearDocumento({ foco: 'INPUT' })), true);
  assert.equal(hayTrabajoEnCurso(crearDocumento({ foco: 'SELECT' })), true);
  assert.equal(hayTrabajoEnCurso(crearDocumento({ dialogoAbierto: true })), true);
  assert.equal(hayTrabajoEnCurso(crearDocumento({ foco: 'BUTTON' })), false);
  assert.equal(hayTrabajoEnCurso(crearDocumento({ foco: null })), false);
});

test('un service worker nuevo toma el control: recarga una sola vez', () => {
  const { contenedor, recargas, control } = crearEscenario();
  contenedor.emitir('controllerchange');
  contenedor.emitir('controllerchange');
  assert.equal(recargas.length, 1);
  assert.equal(control.pendiente, true);
});

test('primera instalación (sin controlador al cargar): no recarga', () => {
  const { contenedor, recargas } = crearEscenario({ controlador: null });
  contenedor.emitir('controllerchange');
  assert.equal(recargas.length, 0);
  // Desde ahí sí hay controlador: el despliegue siguiente recarga.
  contenedor.emitir('controllerchange');
  assert.equal(recargas.length, 1);
});

test('sin actualización pendiente, nada recarga', async () => {
  const { documento, recargas, control } = crearEscenario();
  documento.visibilityState = 'hidden';
  documento.emitir('visibilitychange');
  documento.emitir('focusout');
  documento.emitir('close');
  await esperarTurno();
  assert.equal(recargas.length, 0);
  assert.equal(control.intentar(), false);
});

test('mientras se escribe, espera a que se deje el campo', async () => {
  const { contenedor, documento, recargas } = crearEscenario({ foco: 'TEXTAREA' });
  contenedor.emitir('controllerchange');
  assert.equal(recargas.length, 0);
  documento.activeElement = { tagName: 'BODY' };
  documento.emitir('focusout');
  await esperarTurno();
  assert.equal(recargas.length, 1);
});

test('con un diálogo abierto, espera a que se cierre', () => {
  const { contenedor, documento, recargas } = crearEscenario({ dialogoAbierto: true });
  contenedor.emitir('controllerchange');
  assert.equal(recargas.length, 0);
  documento.querySelector = () => null;
  documento.emitir('close');
  assert.equal(recargas.length, 1);
});

test('en segundo plano recarga aunque el campo tenga el foco', () => {
  const { contenedor, documento, recargas } = crearEscenario({ foco: 'TEXTAREA' });
  contenedor.emitir('controllerchange');
  documento.visibilityState = 'visible';
  documento.emitir('visibilitychange');
  assert.equal(recargas.length, 0);
  documento.visibilityState = 'hidden';
  documento.emitir('visibilitychange');
  assert.equal(recargas.length, 1);
});

function crearContenedor({ falla = false } = {}) {
  const contenedor = new Emisor();
  contenedor.controller = {};
  contenedor.registros = [];
  const registro = {
    busquedas: 0,
    update() {
      this.busquedas += 1;
      return falla ? Promise.reject(new Error('sin red')) : Promise.resolve();
    },
  };
  contenedor.register = (ruta, opciones) => {
    contenedor.registros.push({ ruta, opciones });
    return Promise.resolve(registro);
  };
  return { contenedor, registro };
}

test('registra ./sw.js sin caché HTTP y busca una versión nueva al cargar', async () => {
  const { contenedor, registro } = crearContenedor();
  const documento = crearDocumento();
  await registrarServiceWorker({ contenedor, documento, recargar: () => {} });
  assert.deepEqual(contenedor.registros, [{ ruta: './sw.js', opciones: { updateViaCache: 'none' } }]);
  assert.equal(registro.busquedas, 1);
});

test('vuelve a buscar al volver a la app, no al pasar a segundo plano', async () => {
  const { contenedor, registro } = crearContenedor();
  const documento = crearDocumento();
  await registrarServiceWorker({ contenedor, documento, recargar: () => {} });
  documento.visibilityState = 'hidden';
  documento.emitir('visibilitychange');
  assert.equal(registro.busquedas, 1);
  documento.visibilityState = 'visible';
  documento.emitir('visibilitychange');
  assert.equal(registro.busquedas, 2);
});

test('sin red, la búsqueda falla en silencio y la app sigue', async () => {
  const { contenedor, registro } = crearContenedor({ falla: true });
  const documento = crearDocumento();
  await assert.doesNotReject(registrarServiceWorker({ contenedor, documento, recargar: () => {} }));
  assert.equal(registro.busquedas, 1);
});
