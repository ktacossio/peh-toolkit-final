// Señales de la respuesta: describen el texto y nunca deciden C1 a C4
// (regla 1 de CLAUDE.md, RN2).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  analizarRespuesta,
  copiaMasLarga,
  normalizar,
  palabras,
} from '../js/recomendacion-respuesta.js';

const PREGUNTA = 'Define con tus palabras el concepto central de tu marco teórico.';
const MARCO = 'para Hegel y su dialéctica';

function observacionesDe(analisis, criterio) {
  return analisis.criterios.find((c) => c.criterio === criterio).observaciones.join(' ');
}

test('sin respuesta no hay señales', () => {
  assert.equal(analizarRespuesta({ respuesta: '', pregunta: PREGUNTA }), null);
  assert.equal(analizarRespuesta({ respuesta: '   \n ', pregunta: PREGUNTA }), null);
  assert.equal(analizarRespuesta({ respuesta: '¿?¡!', pregunta: PREGUNTA }), null);
  assert.equal(analizarRespuesta(), null);
});

test('nunca propone 1, 0 ni un veredicto (regla 1)', () => {
  const textos = [
    'Sí.',
    'Porque yo decidí usar la dialéctica de Hegel, por lo tanto la tesis se niega y se supera.',
    'Define con tus palabras el concepto central de tu marco teórico. Lo generó la IA.',
  ];
  for (const respuesta of textos) {
    const analisis = analizarRespuesta({ respuesta, pregunta: PREGUNTA, marco: MARCO });
    assert.deepEqual(Object.keys(analisis).sort(), ['criterios', 'generales']);
    assert.deepEqual(analisis.criterios.map((c) => c.criterio), ['C1', 'C2', 'C3', 'C4']);
    for (const senal of analisis.criterios) {
      assert.deepEqual(Object.keys(senal).sort(), ['criterio', 'nombre', 'observaciones']);
      for (const texto of senal.observaciones) {
        assert.equal(typeof texto, 'string');
        assert.doesNotMatch(texto, /\b(cumple|vale [01]|veredicto|aprob|reprob)/i);
      }
    }
    assert.doesNotMatch(JSON.stringify(analisis), /"valor"|"marca"|"peh"/i);
  }
});

test('el módulo no importa nada ni usa el DOM, la red o el almacén', () => {
  const fuente = readFileSync(new URL('../js/recomendacion-respuesta.js', import.meta.url), 'utf8');
  const codigo = fuente.replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(codigo, /\bimport\b/);
  assert.doesNotMatch(codigo, /\b(document|window|fetch|localStorage|indexedDB|XMLHttpRequest)\b/);
});

test('normaliza tildes y mayúsculas', () => {
  assert.equal(normalizar('Decidí ÉSTO'), 'decidi esto');
  assert.deepEqual(palabras('¿Qué es, para Hegel?'), ['que', 'es', 'para', 'hegel']);
  assert.deepEqual(palabras(null), []);
});

test('C1: detecta la copia literal de la pregunta', () => {
  assert.equal(copiaMasLarga('el concepto central de tu marco', PREGUNTA), 6);
  assert.equal(copiaMasLarga('nada que ver', PREGUNTA), 0);
  assert.equal(copiaMasLarga('', PREGUNTA), 0);

  const copiada = analizarRespuesta({ respuesta: PREGUNTA, pregunta: PREGUNTA });
  assert.match(observacionesDe(copiada, 'C1'), /Repite 11 palabras seguidas/);
  assert.match(observacionesDe(copiada, 'C1'), /Usa 0 términos propios/);

  const propia = analizarRespuesta({
    respuesta: 'La idea principal es que la historia avanza por contradicciones.',
    pregunta: PREGUNTA,
  });
  assert.match(observacionesDe(propia, 'C1'), /No repite tramos largos/);
  assert.match(observacionesDe(propia, 'C1'), /términos propios/);
});

test('C1: cuatro palabras seguidas no son copia; cinco sí', () => {
  const cuatro = analizarRespuesta({ respuesta: 'concepto central de tu', pregunta: PREGUNTA });
  assert.match(observacionesDe(cuatro, 'C1'), /No repite tramos largos/);
  const cinco = analizarRespuesta({ respuesta: 'el concepto central de tu', pregunta: PREGUNTA });
  assert.match(observacionesDe(cinco, 'C1'), /Repite 5 palabras seguidas/);
  const uno = analizarRespuesta({ respuesta: 'Dialéctica', pregunta: PREGUNTA });
  assert.match(observacionesDe(uno, 'C1'), /Usa 1 término propio que no está en/);
});

test('C2: lista los conectores que aparecen', () => {
  const con = analizarRespuesta({
    respuesta: 'Ya que la tesis choca con la antítesis, por lo tanto surge la síntesis.',
  });
  assert.match(observacionesDe(con, 'C2'), /«Ya que», «por lo tanto»/);
  const sin = analizarRespuesta({ respuesta: 'La tesis. La antítesis. La síntesis.' });
  assert.match(observacionesDe(sin, 'C2'), /No aparecen conectores/);
  // «porquería» no es «porque»: solo cuentan palabras completas.
  const parecida = analizarRespuesta({ respuesta: 'Eso es una porquería' });
  assert.match(observacionesDe(parecida, 'C2'), /No aparecen conectores/);
});

test('C3: sin marco lo dice; con marco cuenta sus términos', () => {
  const sinMarco = analizarRespuesta({ respuesta: 'Una respuesta cualquiera.', marco: null });
  assert.match(observacionesDe(sinMarco, 'C3'), /no tiene marco de referencia/);

  const nombra = analizarRespuesta({
    respuesta: 'Para hegel la DIALECTICA es el motor.',
    marco: MARCO,
  });
  assert.match(observacionesDe(nombra, 'C3'), /Nombra 2 de 2 términos del marco de referencia: «hegel», «DIALECTICA»/);

  const noNombra = analizarRespuesta({ respuesta: 'La historia cambia.', marco: MARCO });
  assert.match(observacionesDe(noNombra, 'C3'), /No nombra términos del marco de referencia/);
});

test('C4: autoría propia y menciones de delegación', () => {
  const propia = analizarRespuesta({ respuesta: 'Yo decidí este enfoque; es mi trabajo.' });
  assert.match(observacionesDe(propia, 'C4'), /«Yo», «decidí», «mi trabajo»/);
  assert.doesNotMatch(observacionesDe(propia, 'C4'), /otros como fuente/);

  const delegada = analizarRespuesta({ respuesta: 'Eso lo generó ChatGPT.' });
  assert.match(observacionesDe(delegada, 'C4'), /No aparecen marcas de autoría/);
  assert.match(observacionesDe(delegada, 'C4'), /Menciona a otros como fuente: «ChatGPT», «lo generó»/);
});

test('generales: extensión, brevedad y oraciones largas', () => {
  const breve = analizarRespuesta({ respuesta: 'Sí.' });
  assert.deepEqual(breve.generales, [
    '1 palabra en 1 oración.',
    'Es una respuesta breve: quizá convenga reinterrogar.',
  ]);

  const veinticinco = Array.from({ length: 25 }, () => 'idea').join(' ');
  const justa = analizarRespuesta({ respuesta: veinticinco });
  assert.deepEqual(justa.generales, ['25 palabras en 1 oración.']);

  const cuarentaUna = Array.from({ length: 41 }, () => 'idea').join(' ');
  const larga = analizarRespuesta({ respuesta: cuarentaUna });
  assert.match(larga.generales.at(-1), /Oraciones largas \(unas 41 palabras cada una\)/);

  const cuarenta = Array.from({ length: 40 }, () => 'idea').join(' ');
  assert.equal(analizarRespuesta({ respuesta: cuarenta }).generales.length, 1);

  const dos = analizarRespuesta({ respuesta: 'Primera idea. Segunda idea' });
  assert.equal(dos.generales[0], '4 palabras en 2 oraciones.');
});
