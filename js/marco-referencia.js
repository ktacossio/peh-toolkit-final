// marco-referencia.js — etiqueta del marco de referencia de la pregunta.
//
// La tarjeta de la pregunta sugerida muestra su marco de referencia (punto
// 2.3) con una etiqueta que le recuerda al evaluador cómo hacérselo
// explícito al evaluado, según el modo en que este responderá (RF-14).
// La etiqueta es solo una ayuda: no toca las marcas ni el veredicto.
//
// El texto va en minúsculas: la hoja de estilos lo muestra en mayúsculas
// («MARCO DE REFERENCIA · ENÚNCIALO»), y así los lectores de pantalla lo leen
// como frase y no letra por letra.

export const ETIQUETA_MARCO_GENERICA = 'Marco de referencia · explícito al evaluado';

export const ETIQUETAS_MARCO = Object.freeze({
  voz: 'Marco de referencia · enúncialo',
  escrita: 'Marco de referencia · léelo',
  foto: 'Marco de referencia · muéstralo',
});

// Etiqueta para un modo de respuesta; la genérica si no hay modo elegido o el
// modo no existe.
export function etiquetaMarco(modo) {
  return Object.hasOwn(ETIQUETAS_MARCO, modo) ? ETIQUETAS_MARCO[modo] : ETIQUETA_MARCO_GENERICA;
}
