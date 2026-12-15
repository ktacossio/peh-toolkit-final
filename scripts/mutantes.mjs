// Pruebas de mutación manuales, sin dependencias.
// Cada mutante es un error pequeño introducido a propósito en una regla de
// negocio. Si alguna prueba falla, el mutante «muere»; si todas pasan,
// «sobrevive» y señala algo que las pruebas no verifican. Responde lo que la
// cobertura no puede: una línea ejecutada no es una línea verificada.
// Uso: node scripts/mutantes.mjs   (deja los archivos tal como estaban)

import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const MUTANTES = [
  ['js/motor.js', 'peh: fallidos.length === 0 ? 1 : 0', 'peh: fallidos.length <= 1 ? 1 : 0', 'RN1: aprueba con un criterio en 0'],
  ['js/motor.js', 'if (faltan.length > 0) {', 'if (faltan.length > 1) {', 'RN3: da veredicto con un criterio sin evaluar'],
  [
    'js/estados-sesion.js',
    "marcar() {\n    throw new TransicionInvalida('La sesión está cerrada",
    "marcar() {\n    return 'cerrada';\n    throw new TransicionInvalida('La sesión está cerrada",
    'RN4: deja marcar una sesión cerrada',
  ],
  ['js/estados-sesion.js', "  retomar() {\n    return 'abierta';\n  }\n  descartar() {\n    return null;\n  }\n}\n\n// Estado final", "  retomar() {\n    return 'pausada';\n  }\n  descartar() {\n    return null;\n  }\n}\n\n// Estado final", 'State: retomar deja la sesión en pausa'],
  ['js/almacen.js', 'esperado.peh === calculado.peh &&', 'true &&', 'RN1: acepta un veredicto que no coincide con las marcas'],
  ['js/almacen.js', '/^[A-Za-z0-9]{3,12}$/', '/^[A-Za-z0-9]{3,13}$/', 'RN5: acepta códigos de 13 caracteres'],
  ['js/privacidad.js', 'factor = factor === 7 ? 2 : factor + 1;', 'factor = factor === 6 ? 2 : factor + 1;', 'RN5: dígito verificador del RUT mal calculado'],
  ['js/privacidad.js', '[29](?:[\\s-]?\\d){8}(?!\\d)', '[29](?:[\\s-]?\\d){8}', 'RN5: 10 dígitos pasan por teléfono'],
  ['js/almacenamiento/persistente.js', '        this.#error = error;\n        this.#deshacer(clave, turno);', '        this.#error = error;', 'CU-07 6a: no deshace lo que no se guardó'],
  ['js/almacenamiento/persistente.js', '        if (this.#error) {\n          this.#deshacer(clave, turno);\n          return;\n        }', '', 'CU-07 6a: guarda a medias tras una falla'],
  ['js/exportar.js', "COLUMNAS_CSV.map((columna) => escaparCsv(registro[columna])).join(';')", "COLUMNAS_CSV.map((columna) => escaparCsv(registro[columna])).join(',')", 'HU-05: separador incorrecto para Excel chileno'],
  ['js/exportar.js', 'return `﻿${', 'return `${', 'HU-05: CSV sin BOM (tildes rotas en Excel)'],
  ['js/exportar.js', '/^[=+\\-@\\t\\r]/', '/^[=+@]/', 'RF-14: exporta «-» y tabulación sin neutralizar (fórmulas en Excel)'],
  ['js/almacen.js', '  if (aviso) {\n    throw new Error(aviso);\n  }', '', 'RF-14 / RN5: guarda una respuesta con un RUT'],
  ['js/almacen.js', '  exigirAbierta(sesion);\n\n  sesion.respuestaRegistrada', '  sesion.respuestaRegistrada', 'RF-14 / RN4: cambia la respuesta de una sesión cerrada'],
  ['js/respuesta/procesadores.js', "  if (error && !FINALES_SIN_ERROR.has(error)) {", "  if (false) {", 'RF-14: un error de dictado se informa como éxito'],
  ['js/respuesta/procesadores.js', '    promesa ??= conLimite(crear(), limiteMs).catch((error) => {\n      promesa = null;', '    promesa ??= conLimite(crear(), limiteMs).catch((error) => {', 'RF-14: una carga fallida del OCR no se puede reintentar'],
  ['js/respuesta/procesadores.js', '    promesa ??= conLimite(', '    promesa = conLimite(', 'RF-14: el OCR se vuelve a cargar en cada toque (no reutiliza el worker)'],
  ['js/tema.js', "  return temaValido(guardado) ?? (prefiereOscuro ? 'dark' : 'light');", "  return prefiereOscuro ? 'dark' : 'light';", 'Tema: el sistema pisa la elección guardada'],
  ['js/historial-preguntas.js', '    return this.#posicion > 0;', '    return this.#posicion >= 0;', 'Navegación: «Anterior» habilitado en la primera pregunta'],
  ['js/historial-preguntas.js', '(this.#vistas[this.#posicion] + 1) % this.#total', 'this.#vistas[this.#posicion] + 1', 'Navegación: «Siguiente» se sale del banco en vez de volver al inicio'],
  ['js/dialogo.js', '        evento.preventDefault();\n        terminar(false);', '        evento.preventDefault();\n        terminar(true);', 'Diálogos: Escape confirma la acción'],
  ['js/dialogo.js', '      (conCancelar ? cancelar : aceptar).focus();', '      aceptar.focus();', 'Diálogos: el foco empieza en la opción que confirma'],
  ['js/recomendacion-respuesta.js', '  if (palabras(respuesta).length === 0) {\n    return null;\n  }', '', 'Señales: aparecen con la respuesta vacía'],
  ['js/recomendacion-respuesta.js', 'const COPIA_LITERAL = 5;', 'const COPIA_LITERAL = 4;', 'Señales: cuatro palabras de la pregunta cuentan como copia'],
  ['js/recomendacion-respuesta.js', 'partes.every((parte, j) => planas[k + j] === parte)', 'partes.every((parte, j) => planas[k + j]?.startsWith(parte))', 'Señales: «porquería» cuenta como el conector «porque»'],
  ['js/marco-referencia.js', 'Object.hasOwn(ETIQUETAS_MARCO, modo)', 'modo in ETIQUETAS_MARCO', 'Marco de referencia: un modo heredado («toString») da una etiqueta rota'],
  ['js/marco-referencia.js', "  escrita: 'Marco de referencia · léelo',", "  escrita: 'Marco de referencia · enúncialo',", 'Marco de referencia: el modo escrito pide enunciarlo'],
  ['js/actualizacion.js', '    if (!habiaControlador) {\n      habiaControlador = true;\n      return;\n    }', '', 'PWA: recarga en la primera instalación'],
  ['js/actualizacion.js', '    if (!pendiente || recargando) {', '    if (!pendiente) {', 'PWA: recarga en bucle con cada controllerchange'],
  ['js/actualizacion.js', '    if (!aunqueOcupado && hayTrabajoEnCurso(documento)) {', '    if (false) {', 'PWA: recarga mientras se escribe la respuesta'],
  ['js/actualizacion.js', "{ updateViaCache: 'none' }", '{}', 'PWA: sw.js pasa por la caché HTTP y la actualización se atrasa'],
  ['sw.js', '      .then(() => self.clients.claim()),', '', 'PWA: la versión nueva no toma el control de la página abierta'],
];

function correrPruebas() {
  return spawnSync(process.execPath, ['--test'], { encoding: 'utf8' }).status === 0;
}

if (!correrPruebas()) {
  console.error('Las pruebas fallan sin mutantes: corrígelas antes de medir.');
  process.exit(1);
}

let muertos = 0;
let aplicados = 0;
for (const [archivo, original, mutado, descripcion] of MUTANTES) {
  const codigo = await readFile(archivo, 'utf8');
  if (!codigo.includes(original)) {
    console.log(`?          ${archivo}: no se encontró el texto a mutar (${descripcion})`);
    continue;
  }
  aplicados += 1;
  await writeFile(archivo, codigo.replace(original, mutado));
  try {
    const sobrevive = correrPruebas();
    muertos += sobrevive ? 0 : 1;
    console.log(`${sobrevive ? 'SOBREVIVE' : 'muere    '}  ${archivo}  ${descripcion}`);
  } finally {
    await writeFile(archivo, codigo);
  }
}

const puntaje = aplicados ? ((muertos / aplicados) * 100).toFixed(1) : '0.0';
console.log(`\nPuntaje de mutación: ${muertos} de ${aplicados} (${puntaje} %). Umbral: 90 %.`);
process.exit(aplicados === MUTANTES.length && muertos / aplicados >= 0.9 ? 0 : 1);
