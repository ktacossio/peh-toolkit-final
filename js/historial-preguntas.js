// historial-preguntas.js — «Anterior» y «Siguiente» de la pregunta sugerida.
//
// Recuerda qué preguntas del banco se mostraron en esta sesión y en qué
// orden, para volver atrás y luego avanzar por el mismo camino. Al llegar al
// final, «Siguiente» trae una nueva: la que sigue en el banco del contexto,
// dando la vuelta al terminar. Guarda índices del banco, no las preguntas, y
// vive solo en memoria: la sesión no guarda qué se preguntó (RN7).
//
// Sin DOM: se prueba con node --test (tests/historial-preguntas.test.js).

export class HistorialPreguntas {
  #vistas = [];
  #posicion = -1;
  #total = 0;

  constructor(total = 0) {
    this.reiniciar(total);
  }

  // Nueva sesión o nuevo banco: empieza en la primera pregunta.
  reiniciar(total) {
    this.#total = Number.isInteger(total) && total > 0 ? total : 0;
    this.#vistas = this.#total > 0 ? [0] : [];
    this.#posicion = this.#total > 0 ? 0 : -1;
  }

  // Índice en el banco de la pregunta que está en pantalla, o null si no hay.
  get actual() {
    return this.#vistas[this.#posicion] ?? null;
  }

  // Cuántas preguntas se han mostrado en esta sesión (para probar y depurar).
  get mostradas() {
    return this.#vistas.length;
  }

  puedeRetroceder() {
    return this.#posicion > 0;
  }

  // Se puede avanzar si hay un paso guardado adelante, o si el banco tiene
  // más de una pregunta para traer una nueva.
  puedeAvanzar() {
    return this.#posicion < this.#vistas.length - 1 || this.#total > 1;
  }

  anterior() {
    if (this.puedeRetroceder()) {
      this.#posicion -= 1;
    }
    return this.actual;
  }

  siguiente() {
    if (!this.puedeAvanzar()) {
      return this.actual;
    }
    if (this.#posicion === this.#vistas.length - 1) {
      this.#vistas.push((this.#vistas[this.#posicion] + 1) % this.#total);
    }
    this.#posicion += 1;
    return this.actual;
  }
}
