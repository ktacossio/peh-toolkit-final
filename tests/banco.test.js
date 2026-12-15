// Pruebas del banco de preguntas: validación al importar (RF-13), marco de
// cada pregunta (punto 2.3), resumen por contexto y tipo, elección del banco
// en uso, micro-guías y catálogo de justificaciones (node --test).

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  validarBanco,
  marcoDe,
  resumirBanco,
  obtenerBancoEnUso,
  cargarPreguntas,
  cargarMicroguias,
  microguiaEnLinea,
  cargarJustificaciones,
  validarJustificaciones,
  textoJustificacion,
  LARGO_MAXIMO_TEXTO,
  LARGO_MAXIMO_MARCO,
} from '../js/banco.js';
import {
  usarAlmacenamiento,
  guardarBancoImportado,
  leerBancoImportado,
  borrarBancoImportado,
} from '../js/almacen.js';
import { CRITERIOS } from '../js/motor.js';

const BANCO_INCLUIDO = JSON.parse(
  readFileSync(new URL('../data/banco.json', import.meta.url), 'utf8'),
);
const MICROGUIAS = JSON.parse(
  readFileSync(new URL('../data/microguias.json', import.meta.url), 'utf8'),
);
const JUSTIFICACIONES = JSON.parse(
  readFileSync(new URL('../data/justificaciones.json', import.meta.url), 'utf8'),
);

class AlmacenamientoFalso {
  constructor() {
    this.datos = new Map();
  }
  getItem(clave) {
    return this.datos.has(clave) ? this.datos.get(clave) : null;
  }
  setItem(clave, valor) {
    this.datos.set(clave, String(valor));
  }
  removeItem(clave) {
    this.datos.delete(clave);
  }
}

// Node no puede pedir los archivos de data/ por red: se sirven los reales.
const ARCHIVOS_DATA = {
  'data/banco.json': BANCO_INCLUIDO,
  'data/microguias.json': MICROGUIAS,
  'data/justificaciones.json': JUSTIFICACIONES,
};
globalThis.fetch = async (url) => ({
  ok: true,
  json: async () => structuredClone(ARCHIVOS_DATA[String(url)]),
});

beforeEach(() => {
  usarAlmacenamiento(new AlmacenamientoFalso());
});

function pregunta(cambios = {}) {
  return {
    id: 'p1',
    contexto: 'aula',
    tipo: 'proceso',
    texto: '¿Cómo lo hiciste?',
    marco: 'según lo visto en clase',
    activa: true,
    ...cambios,
  };
}

test('el banco incluido en la app pasa la validación, sin avisos', () => {
  const revision = validarBanco(BANCO_INCLUIDO);
  assert.equal(revision.ok, true);
  assert.deepEqual(revision.errores, []);
  assert.equal(revision.preguntas.length, BANCO_INCLUIDO.preguntas.length);
  // Sin avisos: hay preguntas en los tres contextos y todas traen su marco.
  assert.deepEqual(revision.avisos, []);
});

test('rechaza un archivo sin la lista «preguntas» o con la lista vacía', () => {
  assert.equal(validarBanco([pregunta()]).ok, false);
  assert.equal(validarBanco({ otra: [] }).ok, false);
  assert.equal(validarBanco(null).ok, false);
  assert.deepEqual(validarBanco({ preguntas: [] }).errores, ['El banco no tiene preguntas.']);
});

test('informa cada problema indicando el número de la pregunta', () => {
  const revision = validarBanco({
    preguntas: [
      pregunta({ id: 'a' }),
      pregunta({ id: 'b', contexto: 'oficina' }),
      pregunta({ id: 'c', tipo: 'opinion' }),
      pregunta({ id: 'd', texto: '   ' }),
      pregunta({ id: 'a' }),
      pregunta({ id: 'e', activa: 'si' }),
      'no soy un objeto',
      pregunta({ id: 'f', texto: 'x'.repeat(LARGO_MAXIMO_TEXTO + 1) }),
    ],
  });

  assert.equal(revision.ok, false);
  assert.deepEqual(revision.preguntas, []);
  assert.equal(revision.errores.length, 7);
  assert.match(revision.errores[0], /^Pregunta 2: contexto «oficina» no válido/);
  assert.match(revision.errores[1], /^Pregunta 3: tipo «opinion» no válido/);
  assert.match(revision.errores[2], /^Pregunta 4: falta el «texto»/);
  assert.match(revision.errores[3], /^Pregunta 5: el id «a» está repetido/);
  assert.match(revision.errores[4], /^Pregunta 6: «activa» debe ser true o false/);
  assert.match(revision.errores[5], /^Pregunta 7: debe ser un objeto/);
  assert.match(revision.errores[6], /^Pregunta 8: el texto supera/);
});

test('normaliza las preguntas: recorta texto y marco, activa por defecto y sin campos extra', () => {
  const sinActiva = pregunta({ texto: '  ¿Por qué?  ', marco: '  para Hegel ', extra: 'se descarta' });
  delete sinActiva.activa;

  const revision = validarBanco({ preguntas: [sinActiva] });

  assert.equal(revision.ok, true);
  assert.deepEqual(revision.preguntas, [
    {
      id: 'p1',
      contexto: 'aula',
      tipo: 'proceso',
      texto: '¿Por qué?',
      marco: 'para Hegel',
      activa: true,
    },
  ]);
});

test('avisa (sin rechazar) los contextos que quedan sin preguntas activas', () => {
  const revision = validarBanco({
    preguntas: [
      pregunta({ id: 'a', contexto: 'aula' }),
      pregunta({ id: 'b', contexto: 'catedra', activa: false }),
    ],
  });

  assert.equal(revision.ok, true);
  assert.equal(revision.avisos.length, 2);
  assert.match(revision.avisos[0], /«catedra»/);
  assert.match(revision.avisos[1], /«rrhh»/);
});

// Marco de la pregunta (punto 2.3)

test('marcoDe devuelve el marco recortado, o null si falta o está en blanco', () => {
  assert.equal(marcoDe({ marco: '  para Hegel  ' }), 'para Hegel');
  assert.equal(marcoDe({ marco: '   ' }), null);
  assert.equal(marcoDe({ marco: null }), null);
  assert.equal(marcoDe({ marco: 7 }), null);
  assert.equal(marcoDe({}), null);
  assert.equal(marcoDe(null), null);
});

test('una pregunta sin marco se importa igual, sin el campo «marco»', () => {
  const sinCampo = pregunta();
  delete sinCampo.marco;

  const revision = validarBanco({
    preguntas: [sinCampo, pregunta({ id: 'p2', marco: null }), pregunta({ id: 'p3', marco: '  ' })],
  });

  assert.equal(revision.ok, true);
  assert.deepEqual(revision.errores, []);
  assert.deepEqual(
    revision.preguntas.map((p) => Object.hasOwn(p, 'marco')),
    [false, false, false],
  );
});

test('avisa (sin rechazar) qué preguntas activas no tienen marco', () => {
  const revision = validarBanco({
    preguntas: [
      pregunta({ id: 'con-marco', contexto: 'aula' }),
      pregunta({ id: 'sin-marco', contexto: 'catedra', marco: undefined }),
      pregunta({ id: 'en-blanco', contexto: 'rrhh', marco: ' ' }),
      // Una inactiva no aparece en las sesiones: no se avisa.
      pregunta({ id: 'inactiva', contexto: 'rrhh', marco: undefined, activa: false }),
    ],
  });

  assert.equal(revision.ok, true);
  assert.deepEqual(revision.avisos, [
    'Preguntas activas sin «marco» (2 de 3): sin-marco, en-blanco. ' +
      'Sin marco de referencia no se puede resolver C3: hazlo explícito al preguntar.',
  ]);
});

test('si ninguna pregunta activa tiene marco, lo dice sin listarlas todas', () => {
  const revision = validarBanco({
    preguntas: ['aula', 'catedra', 'rrhh'].map((contexto) =>
      pregunta({ id: contexto, contexto, marco: null }),
    ),
  });

  assert.equal(revision.ok, true);
  assert.deepEqual(revision.avisos, [
    'Ninguna pregunta activa tiene «marco». ' +
      'Sin marco de referencia no se puede resolver C3: hazlo explícito al preguntar.',
  ]);
});

test('rechaza un marco que no es texto o que supera el largo máximo', () => {
  const revision = validarBanco({
    preguntas: [
      pregunta({ id: 'a', marco: 7 }),
      pregunta({ id: 'b', marco: ['Hegel'] }),
      pregunta({ id: 'c', marco: 'x'.repeat(LARGO_MAXIMO_MARCO + 1) }),
      // Justo en el límite una vez recortado: se acepta.
      pregunta({ id: 'd', marco: `  ${'x'.repeat(LARGO_MAXIMO_MARCO)}  ` }),
    ],
  });

  assert.equal(revision.ok, false);
  assert.deepEqual(revision.errores, [
    'Pregunta 1: «marco» debe ser un texto.',
    'Pregunta 2: «marco» debe ser un texto.',
    `Pregunta 3: el marco supera los ${LARGO_MAXIMO_MARCO} caracteres.`,
  ]);
});

test('el marco de un banco importado llega a las preguntas de la sesión', async () => {
  const revision = validarBanco({
    preguntas: [pregunta({ id: 'hegel', contexto: 'catedra', marco: 'para Hegel' })],
  });
  guardarBancoImportado({ preguntas: revision.preguntas, nombreArchivo: 'banco.json' });

  const [primera] = await cargarPreguntas('catedra');
  assert.equal(primera.marco, 'para Hegel');
});

test('resumirBanco cuenta solo las preguntas activas, por contexto y tipo', () => {
  const resumen = resumirBanco([
    pregunta({ id: 'a', contexto: 'aula', tipo: 'proceso' }),
    pregunta({ id: 'b', contexto: 'aula', tipo: 'proceso' }),
    pregunta({ id: 'c', contexto: 'aula', tipo: 'contrafactual', activa: false }),
    pregunta({ id: 'd', contexto: 'rrhh', tipo: 'clarificacion' }),
  ]);

  assert.equal(resumen.aula.total, 2);
  assert.equal(resumen.aula.porTipo.proceso, 2);
  assert.equal(resumen.aula.porTipo.contrafactual, 0);
  assert.equal(resumen.catedra.total, 0);
  assert.equal(resumen.rrhh.porTipo.clarificacion, 1);
});

test('sin banco importado se usa el banco incluido en la app', async () => {
  const banco = await obtenerBancoEnUso();
  assert.equal(banco.origen, 'incluido');
  assert.equal(banco.preguntas.length, BANCO_INCLUIDO.preguntas.length);
});

test('con un banco importado, las sesiones toman sus preguntas', async () => {
  guardarBancoImportado({
    preguntas: [pregunta({ id: 'nueva', contexto: 'rrhh', texto: 'Pregunta importada' })],
    nombreArchivo: 'banco-final.json',
  });

  const banco = await obtenerBancoEnUso();
  assert.equal(banco.origen, 'importado');
  assert.equal(banco.nombreArchivo, 'banco-final.json');
  assert.deepEqual(
    (await cargarPreguntas('rrhh')).map((p) => p.texto),
    ['Pregunta importada'],
  );
  assert.deepEqual(await cargarPreguntas('aula'), []);
});

test('volver al banco incluido borra el importado de este dispositivo', async () => {
  guardarBancoImportado({ preguntas: [pregunta()], nombreArchivo: 'x.json' });
  borrarBancoImportado();

  assert.equal(leerBancoImportado(), null);
  assert.equal((await obtenerBancoEnUso()).origen, 'incluido');
});

test('un banco importado dañado en el almacenamiento no rompe la app', async () => {
  const falso = new AlmacenamientoFalso();
  falso.setItem('peh.bancoImportado', JSON.stringify({ preguntas: [{ id: 1 }] }));
  usarAlmacenamiento(falso);

  assert.equal((await obtenerBancoEnUso()).origen, 'incluido');
});

// Micro-guías (RF-06)

test('microguiaEnLinea junta los párrafos tal como los muestra el resultado', () => {
  assert.equal(
    microguiaEnLinea([
      { etiqueta: 'Vale 1', texto: 'Traduce.' },
      { etiqueta: 'Vale 0', texto: 'Repite.' },
    ]),
    'Vale 1: Traduce. Vale 0: Repite.',
  );
  // Un párrafo sin etiqueta, como la pregunta guía de C3, va tal cual.
  assert.equal(
    microguiaEnLinea([{ texto: '¿Hecho o argumento?' }, { etiqueta: 'Forma', texto: 'razona.' }]),
    '¿Hecho o argumento? Forma: razona.',
  );
});

// Cada párrafo necesita texto; la etiqueta es opcional, pero si está no va vacía.
function revisarParrafos(parrafos, donde) {
  assert.ok(Array.isArray(parrafos) && parrafos.length > 0, `${donde}: sin párrafos`);
  for (const { etiqueta, texto } of parrafos) {
    assert.ok(typeof texto === 'string' && texto.trim() !== '', `${donde}: párrafo sin texto`);
    if (etiqueta !== undefined) {
      assert.ok(typeof etiqueta === 'string' && etiqueta.trim() !== '', `${donde}: etiqueta vacía`);
    }
  }
}

test('las micro-guías incluidas cubren C1 a C4 y cada párrafo tiene texto', async () => {
  const guias = await cargarMicroguias();
  for (const criterio of CRITERIOS) {
    revisarParrafos(guias[criterio]?.parrafos, criterio);
    if (guias[criterio].ampliada !== undefined) {
      revisarParrafos(guias[criterio].ampliada, `${criterio} (ampliada)`);
    }
  }
});

test('C1, C2 y C4 siguen con «Vale 1» y «Vale 0»', async () => {
  const guias = await cargarMicroguias();
  for (const criterio of ['C1', 'C2', 'C4']) {
    const etiquetas = guias[criterio].parrafos.map((p) => p.etiqueta);
    assert.deepEqual(etiquetas, ['Vale 1', 'Vale 0'], criterio);
  }
});

test('C3 distingue contenido y forma y tiene versión ampliada (punto 2.2 del cliente)', async () => {
  const { C3 } = await cargarMicroguias();
  const [pregunta, ...regimenes] = C3.parrafos;

  // Primero, la pregunta guía para elegir el régimen.
  assert.equal(pregunta.etiqueta, undefined);
  assert.match(pregunta.texto, /^¿.*\?$/);
  // Luego, los dos regímenes, y en el de forma no se busca consenso.
  assert.deepEqual(regimenes.map((p) => p.etiqueta), ['Contenido', 'Forma']);
  assert.match(regimenes[1].texto, /no se busca consenso/);
  assert.ok(C3.ampliada.length > 0);
});

// Catálogo de justificaciones (punto 2.1 del cliente)

test('el catálogo de justificaciones incluido pasa la revisión y se carga', async () => {
  const revision = validarJustificaciones(JUSTIFICACIONES);
  assert.equal(revision.ok, true);
  assert.deepEqual(revision.errores, []);

  const catalogo = await cargarJustificaciones();
  assert.equal(catalogo.version, JUSTIFICACIONES.version);
});

test('el catálogo trae las opciones del cliente con sus códigos estables', () => {
  const cantidades = CRITERIOS.map((criterio) => {
    const { incumplimiento, noEvaluable } = JUSTIFICACIONES.criterios[criterio];
    return [criterio, incumplimiento.length, noEvaluable.length];
  });
  assert.deepEqual(cantidades, [
    ['C1', 4, 3],
    ['C2', 4, 3],
    ['C3', 7, 5],
    ['C4', 4, 3],
  ]);
  // Un código nunca cambia de significado: los ejemplos del cliente quedan fijos.
  assert.equal(textoJustificacion(JUSTIFICACIONES, 'C3-I01'), 'Afirmó algo factualmente falso');
  assert.equal(
    textoJustificacion(JUSTIFICACIONES, 'C3-N05'),
    'El evaluador carece de competencia disciplinar para juzgar C3',
  );
});

test('validarJustificaciones explica cada error del catálogo', () => {
  const catalogo = structuredClone(JUSTIFICACIONES);
  catalogo.version = 'uno';
  delete catalogo.criterios.C2.noEvaluable;
  const c3 = catalogo.criterios.C3.incumplimiento;
  c3[1].codigo = 'C3-I01'; // repetido
  c3[2].codigo = 'C3-N09'; // letra de la otra familia
  c3[3].codigo = 'C2-I04'; // de otro criterio
  c3[4].texto = '  ';
  c3[5].detalle = '';

  const revision = validarJustificaciones(catalogo);

  assert.equal(revision.ok, false);
  assert.equal(revision.catalogo, null);
  assert.deepEqual(revision.errores, [
    '«version» debe ser un número entero mayor que 0.',
    'C2: falta la lista «noEvaluable» o está vacía.',
    'C3, incumplimiento, opción 2: el código C3-I01 está repetido.',
    'C3, incumplimiento, opción 3: el código debe tener la forma C3-I01.',
    'C3, incumplimiento, opción 4: el código debe tener la forma C3-I01.',
    'C3, incumplimiento, opción 5: falta el «texto».',
    'C3, incumplimiento, opción 6: «detalle» es opcional, pero si está debe tener texto.',
  ]);
  assert.equal(validarJustificaciones(null).ok, false);
});

test('textoJustificacion devuelve el código si el catálogo no lo tiene o no cargó', () => {
  assert.equal(textoJustificacion(JUSTIFICACIONES, 'C3-I99'), 'C3-I99');
  assert.equal(textoJustificacion(null, 'C3-I01'), 'C3-I01');
});
