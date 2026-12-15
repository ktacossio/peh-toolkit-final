// Etiqueta del marco de referencia: cambia según el modo de respuesta del
// evaluado (validación final con el cliente).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ETIQUETA_MARCO_GENERICA, ETIQUETAS_MARCO, etiquetaMarco } from '../js/marco-referencia.js';

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), 'utf8');

test('cada modo de respuesta tiene su etiqueta', () => {
  assert.equal(etiquetaMarco('voz'), 'Marco de referencia · enúncialo');
  assert.equal(etiquetaMarco('escrita'), 'Marco de referencia · léelo');
  assert.equal(etiquetaMarco('foto'), 'Marco de referencia · muéstralo');
});

test('sin modo, o con uno desconocido, la etiqueta es la genérica', () => {
  assert.equal(ETIQUETA_MARCO_GENERICA, 'Marco de referencia · explícito al evaluado');
  for (const modo of [null, undefined, '', 'video', 'toString', '__proto__']) {
    assert.equal(etiquetaMarco(modo), ETIQUETA_MARCO_GENERICA, String(modo));
  }
});

test('las etiquetas cubren exactamente los modos de las pestañas de respuesta', () => {
  const html = leer('index.html');
  const modos = [...html.matchAll(/role="tab"[^>]*data-modo="([^"]+)"/g)].map(([, modo]) => modo).sort();
  assert.deepEqual(modos, Object.keys(ETIQUETAS_MARCO).sort());
  assert.ok(Object.isFrozen(ETIQUETAS_MARCO));
});

test('se muestran en mayúsculas (como pidió el cliente) por la hoja de estilos', () => {
  const css = leer('css/estilos.css');
  assert.match(css, /\.pregunta-tipo,[\s\S]*?text-transform:\s*uppercase/);
  assert.equal(etiquetaMarco('voz').toLocaleUpperCase('es'), 'MARCO DE REFERENCIA · ENÚNCIALO');
});

test('index.html: etiqueta inicial genérica, campo y atajos con la redacción nueva', () => {
  const html = leer('index.html');
  assert.match(html, /id="pregunta-marco-etiqueta">Marco de referencia · explícito al evaluado</);
  assert.match(html, /<label for="pregunta-marco-campo">Marco de referencia<\/label>/);
  assert.ok(html.includes("Atajos: teclas 1–4 marcan C1–C4 como cumple; 'Shift' + 1–4 marcan no cumple."));
  assert.ok(!html.includes('Marco · dilo en voz alta'));
  assert.ok(!html.includes('con Shift marcan «no cumple»'));
});

test('la excepción de red del dictado está en «Acerca de» y en el README (RNF-04)', () => {
  const nota = 'El dictado por voz usa la API de reconocimiento del navegador y requiere conexión; sin internet, la app ofrece escritura manual.';
  const plano = (texto) => texto.replace(/\s+/g, ' ');
  assert.ok(plano(leer('index.html')).includes(nota));
  assert.ok(plano(leer('README.md')).includes(nota));
});

test('la pantalla de respuesta cambia la etiqueta solo cuando el evaluador elige un modo', () => {
  const fuente = leer('js/pantallas/respuesta.js');
  assert.match(fuente, /elegirPestana\(pestana\.dataset\.modo, \{ porUsuario: true \}\)/);
  assert.match(fuente, /elegirPestana\(pestanas\[destino\]\.dataset\.modo, \{ porUsuario: true \}\)/);
  assert.match(fuente, /textContent = etiquetaMarco\(modo\)/);
});
