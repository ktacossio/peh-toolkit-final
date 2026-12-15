// pantallas/sesion.js — pantalla de sesión: marcas C1-C4 con botones 1 y 0,
// corrección mientras la sesión está abierta, estado del veredicto (RF-04,
// RF-05, RN3) y cierre con confirmación (CU-07). Cada marca se guarda al
// instante (RNF-08). Incluye la pregunta sugerida con «Anterior», «Siguiente», «Editar» y
// «Agregar» (RF-02, RF-03): ediciones solo para la sesión, sin tocar el
// banco (RN7), las micro-guías con el botón «?» (RF-06), «Pausar» para
// retomar la sesión más tarde desde la pantalla «Crear sesión» y el código
// del evaluado con «Copiar», para anotarlo en la pauta (punto 2.5).
// Al marcar 0 aparece la lista opcional de causas del catálogo (punto 2.1).
// En pantalla se llaman «causas» y no «justificaciones», para no
// confundirlas con el tipo Lipman «Justificación» de la pregunta.
// «No evaluable» (punto 2.1, pasos 1 a 3) es una acción secundaria al final
// de la micro-guía: así la tarjeta en reposo no cambia y queda a un toque de
// los botones 1 y 0. Su causa deja el criterio sin evaluar.
// La pregunta muestra su marco (punto 2.3) bajo el texto, para decirlo en
// voz alta. «Editar» y «Agregar» tienen un campo «Marco» que avisa, sin
// bloquear, si queda vacío: sin marco no se puede resolver C3.
// La sección «Respuesta del evaluado» (RF-14) vive en pantallas/respuesta.js;
// aquí solo se abre con la sesión y se guarda antes de pausar o cerrar.

import { CRITERIOS } from '../motor.js';
import {
  guardarMarca,
  guardarJustificacion,
  guardarNoEvaluable,
  causaNoEvaluable,
  pausarSesion,
  ErrorAlmacenamiento,
} from '../almacen.js';
import {
  veredictoProvisional,
  cerrarEvaluacion,
  respaldoDeCierre,
} from '../servicio-evaluacion.js';
import {
  cargarPreguntas,
  cargarMicroguias,
  cargarJustificaciones,
  marcoDe,
  TIPOS_LIPMAN,
} from '../banco.js';
import { generarJson, descargarArchivo } from '../exportar.js';
import { activarCopiar } from '../codigo.js';
import { NOMBRES_CONTEXTO } from './crear-sesion.js';
import {
  iniciarRespuesta,
  abrirRespuesta,
  guardarAhora,
  soltarRespuesta,
  fijarPreguntaActiva,
} from './respuesta.js';
import { HistorialPreguntas } from '../historial-preguntas.js';
import { confirmarAccion, avisar } from '../dialogo.js';

export const NOMBRES_CRITERIOS = {
  C1: 'Apropiación del Lenguaje',
  C2: 'Reconstrucción Lógica',
  C3: 'Adecuación Disciplinar',
  C4: 'Responsabilidad Agéntica',
};

let sesion = null;
let avisarPausa = () => {};
let avisarCierre = () => {};

// Estado de la pregunta sugerida. Vive solo en memoria: la sesión no guarda
// qué se preguntó (requisito futuro) y las ediciones no tocan el banco (RN7).
let preguntas = [];
// Preguntas del banco ya mostradas en esta sesión, para «Anterior» y «Siguiente».
const historial = new HistorialPreguntas();
let textoPersonalizado = null;
let tipoPersonalizado = null; // tipo Lipman de la pregunta editada o agregada
let marcoPersonalizado = null; // marco de la pregunta editada o agregada, si tiene
let preguntaAgregada = false;
let modoEditor = null; // 'editar' | 'agregar' | null
let microguias = null; // micro-guías de los criterios (RF-06)
let catalogo = null; // catálogo de causas: de un 0 y de «no evaluable» (punto 2.1)
// Criterios con la lista de «no evaluable» abierta para elegir la causa. Vive
// solo en memoria: hasta que se elige una, nada cambia en la sesión.
const eligiendoNoEvaluable = new Set();

export function iniciarPantallaSesion({ alPausar, alCerrar }) {
  avisarPausa = alPausar;
  avisarCierre = alCerrar;
  construirCriterios();
  iniciarRespuesta({
    alCambiar: (actualizada) => {
      sesion = actualizada;
    },
  });

  // Opciones del tipo Lipman para «Agregar», tomadas de banco.js para no
  // repetir la lista en el HTML.
  document.querySelector('#pregunta-tipo-campo').insertAdjacentHTML(
    'beforeend',
    Object.entries(TIPOS_LIPMAN)
      .map(([clave, nombre]) => `<option value="${clave}">${nombre}</option>`)
      .join(''),
  );

  document.querySelector('#lista-criterios').addEventListener('click', (evento) => {
    if (!sesion) {
      return;
    }
    const criterio = evento.target.closest('.criterio')?.dataset.criterio;
    const botonGuia = evento.target.closest('.boton-guia');
    if (botonGuia) {
      alternarGuia(criterio, botonGuia);
      return;
    }
    const botonMarca = evento.target.closest('.boton-marca');
    if (botonMarca) {
      marcar(criterio, Number(botonMarca.dataset.valor));
      return;
    }
    const botonCausa = evento.target.closest('.boton-causa');
    if (botonCausa) {
      if (botonCausa.closest('[data-familia]').dataset.familia === 'noEvaluable') {
        elegirNoEvaluable(criterio, botonCausa.dataset.codigo);
      } else {
        elegirCausa(criterio, botonCausa.dataset.codigo);
      }
      return;
    }
    if (evento.target.closest('.boton-no-evaluable')) {
      alternarNoEvaluable(criterio);
      return;
    }
    if (evento.target.closest('[data-cancelar-no-evaluable]')) {
      cancelarNoEvaluable(criterio);
    }
  });

  // Las micro-guías se cargan una vez al entrar a la pantalla (RF-06).
  cargarMicroguias()
    .then((guias) => {
      microguias = guias;
    })
    .catch((error) => console.warn(error));

  // El catálogo de causas, también una vez (punto 2.1). Si no carga o tiene
  // errores, marcar 1 y 0 funciona igual, solo que sin las listas de causas
  // ni «No evaluable», que sin ellas no tendría causa que anotar.
  cargarJustificaciones()
    .then((cargado) => {
      catalogo = cargado;
      llenarCausas();
      if (sesion) {
        pintar();
      }
    })
    .catch((error) => console.warn(error));

  // Atajos de teclado (RNF-14): 1-4 marcan «cumple», Shift+1-4 «no cumple»
  // y C intenta cerrar la sesión.
  document.addEventListener('keydown', (evento) => {
    if (!sesion || pantallaOculta() || evento.target.matches('input, textarea, select')) {
      return;
    }
    if (evento.code === 'KeyC') {
      evento.preventDefault();
      intentarCerrar();
      return;
    }
    const digito = /^(?:Digit|Numpad)([1-4])$/.exec(evento.code);
    if (!digito) {
      return;
    }
    evento.preventDefault();
    marcar(`C${digito[1]}`, evento.shiftKey ? 0 : 1);
  });

  document.querySelector('#boton-cerrar').addEventListener('click', intentarCerrar);

  activarCopiar(document.querySelector('#boton-copiar-sesion'), () => sesion?.codigoEvaluado);

  // Pregunta sugerida (RF-02, RF-03).
  // «Anterior» y «Siguiente» descartan una pregunta editada o agregada, como
  // hacía «Otra»: la edición vale solo para la pregunta en pantalla.
  document.querySelector('#boton-anterior').addEventListener('click', () => {
    historial.anterior();
    volverAlBanco();
  });
  document.querySelector('#boton-siguiente').addEventListener('click', () => {
    historial.siguiente();
    volverAlBanco();
  });

  // Al editar, el campo «Marco» trae el de la pregunta, para cambiarlo por el
  // concreto («para Hegel»); al agregar, empieza vacío.
  document.querySelector('#boton-editar').addEventListener('click', () => {
    abrirEditor('editar', document.querySelector('#pregunta-texto').textContent, marcoMostrado());
  });

  document.querySelector('#boton-agregar').addEventListener('click', () => {
    abrirEditor('agregar', '', '');
  });

  document.querySelector('#pregunta-marco-campo').addEventListener('input', pintarAvisoMarco);

  // Un marco vacío no impide usar la pregunta: solo se avisa (punto 2.3).
  document.querySelector('#boton-usar').addEventListener('click', () => {
    const texto = document.querySelector('#pregunta-campo').value.trim();
    if (!texto) {
      return;
    }
    // Al agregar, el tipo es el que se eligió (o ninguno); al editar, la
    // pregunta conserva el tipo que tenía.
    tipoPersonalizado =
      modoEditor === 'agregar'
        ? document.querySelector('#pregunta-tipo-campo').value || null
        : tipoMostrado();
    textoPersonalizado = texto;
    marcoPersonalizado = marcoDe({ marco: document.querySelector('#pregunta-marco-campo').value });
    preguntaAgregada = modoEditor === 'agregar';
    cerrarEditor();
    mostrarPregunta();
  });

  document.querySelector('#boton-cancelar-edicion').addEventListener('click', cerrarEditor);

  // Pausar guarda la sesión tal como va para retomarla después. Es
  // reversible, así que no pide confirmación.
  document.querySelector('#boton-pausar').addEventListener('click', () => {
    if (!sesion) {
      return;
    }
    if (!guardarAhora()) {
      avisar(
        'La respuesta del evaluado no está guardada: corrige lo que indica el aviso o bórrala antes de pausar.',
        { titulo: 'No se puede pausar' },
      );
      return;
    }
    try {
      pausarSesion(sesion.id);
    } catch (error) {
      avisarSiNoSeGuardo(error, 'La sesión sigue abierta.');
      return;
    }
    sesion = null;
    soltarRespuesta();
    avisarPausa();
  });
}

// Si el navegador no deja guardar, lo avisa sin perder nada de lo que ya
// estaba guardado (CU-07, flujo 6a). Cualquier otro error se deja pasar.
function avisarSiNoSeGuardo(error, consecuencia) {
  if (!(error instanceof ErrorAlmacenamiento)) {
    throw error;
  }
  avisar(`${error.message} ${consecuencia}`, { titulo: 'No se pudo guardar' });
}

export function abrirSesion(nueva) {
  sesion = nueva;
  eligiendoNoEvaluable.clear();
  pintar();
  abrirRespuesta(nueva);
  prepararPreguntas();
}

function volverAlBanco() {
  textoPersonalizado = null;
  tipoPersonalizado = null;
  marcoPersonalizado = null;
  preguntaAgregada = false;
  cerrarEditor();
  mostrarPregunta();
}

async function prepararPreguntas() {
  preguntas = [];
  historial.reiniciar(0);
  textoPersonalizado = null;
  tipoPersonalizado = null;
  marcoPersonalizado = null;
  preguntaAgregada = false;
  cerrarEditor();
  try {
    preguntas = await cargarPreguntas(sesion.contexto);
  } catch (error) {
    console.warn(error);
  }
  historial.reiniciar(preguntas.length);
  mostrarPregunta();
}

function mostrarPregunta() {
  const tipo = document.querySelector('#pregunta-tipo');
  const texto = document.querySelector('#pregunta-texto');

  if (textoPersonalizado) {
    const origen = preguntaAgregada ? 'Pregunta propia' : 'Pregunta editada';
    const nombreTipo = tipoPersonalizado ? ` · ${TIPOS_LIPMAN[tipoPersonalizado]}` : '';
    tipo.textContent = `${origen}${nombreTipo} · solo esta sesión`;
    texto.textContent = textoPersonalizado;
  } else if (historial.actual !== null) {
    const pregunta = preguntas[historial.actual];
    tipo.textContent = `Pregunta sugerida · ${TIPOS_LIPMAN[pregunta.tipo]}`;
    texto.textContent = pregunta.texto;
  } else {
    tipo.textContent = 'Banco de preguntas';
    texto.textContent =
      'No hay preguntas para este contexto. Puedes agregar una con «Agregar».';
  }

  // «Anterior» se apaga en la primera pregunta; «Siguiente», si no hay otra.
  document.querySelector('#boton-anterior').disabled = !historial.puedeRetroceder();
  document.querySelector('#boton-siguiente').disabled = !historial.puedeAvanzar();

  // El marco va solo si la pregunta tiene uno; si no, la tarjeta queda como antes.
  const marco = marcoMostrado();
  document.querySelector('#pregunta-marco').classList.toggle('oculto', marco === null);
  document.querySelector('#pregunta-marco-texto').textContent = marco ?? '';

  // Las señales de la respuesta se comparan con la pregunta en pantalla.
  fijarPreguntaActiva({ texto: texto.textContent, marco });
}

// Tipo Lipman de la pregunta que está en pantalla, o null si no tiene.
function tipoMostrado() {
  if (textoPersonalizado) {
    return tipoPersonalizado;
  }
  return preguntas[historial.actual]?.tipo ?? null;
}

// Marco de la pregunta que está en pantalla (punto 2.3), o null si no tiene.
function marcoMostrado() {
  if (textoPersonalizado) {
    return marcoPersonalizado;
  }
  return marcoDe(preguntas[historial.actual]);
}

function abrirEditor(modo, textoInicial, marcoInicial) {
  modoEditor = modo;
  const campo = document.querySelector('#pregunta-campo');
  campo.value = textoInicial;
  document.querySelector('#pregunta-marco-campo').value = marcoInicial ?? '';
  pintarAvisoMarco();
  // El selector de tipo aparece solo al agregar (CU-03, flujo 1a).
  document.querySelector('#pregunta-tipo-elegir').classList.toggle('oculto', modo !== 'agregar');
  document.querySelector('#pregunta-tipo-campo').value = '';
  document.querySelector('#pregunta-editor').classList.remove('oculto');
  document.querySelector('#pregunta-acciones').classList.add('oculto');
  campo.focus();
}

// Con el campo «Marco» vacío aparece el aviso (punto 2.3). El texto se pone y
// se quita, en vez de solo mostrarlo, para que el lector de pantalla lo lea.
function pintarAvisoMarco() {
  const vacio = document.querySelector('#pregunta-marco-campo').value.trim() === '';
  const aviso = document.querySelector('#pregunta-marco-aviso');
  aviso.textContent = vacio
    ? 'Sin marco de referencia no se puede resolver C3. Puedes usar la pregunta igual.'
    : '';
  aviso.classList.toggle('oculto', !vacio);
}

function cerrarEditor() {
  modoEditor = null;
  document.querySelector('#pregunta-editor').classList.add('oculto');
  document.querySelector('#pregunta-acciones').classList.remove('oculto');
}

function pantallaOculta() {
  return document.querySelector('#pantalla-sesion').classList.contains('oculto');
}

// Marcar 1 o 0 también cierra la lista de «no evaluable», si estaba abierta,
// y reemplaza su causa si ya se había elegido una (punto 2.1).
function marcar(criterio, valor) {
  try {
    sesion = guardarMarca(sesion.id, criterio, valor);
  } catch (error) {
    avisarSiNoSeGuardo(error, `La marca de ${criterio} no se guardó.`);
    return;
  }
  eligiendoNoEvaluable.delete(criterio);
  pintar();
}

// Un toque elige la causa del 0; tocar la elegida la quita, porque es
// opcional (punto 2.1, paso 4). Nunca cambia la marca ni el veredicto.
function elegirCausa(criterio, codigo) {
  const nueva = sesion.justificaciones?.[criterio] === codigo ? null : codigo;
  try {
    sesion = guardarJustificacion(sesion.id, criterio, nueva, catalogo.version);
  } catch (error) {
    avisarSiNoSeGuardo(error, `La causa de ${criterio} no se guardó.`);
    return;
  }
  pintar();
}

// «No evaluable» (punto 2.1, pasos 1 a 3): un toque elige la causa y el
// criterio queda sin evaluar, con el veredicto pendiente (RN3). Tocar la
// elegida la quita y la lista sigue abierta, para elegir otra o cancelar.
function elegirNoEvaluable(criterio, codigo) {
  const nueva = causaNoEvaluable(sesion, criterio) === codigo ? null : codigo;
  try {
    sesion = guardarNoEvaluable(sesion.id, criterio, nueva, catalogo.version);
  } catch (error) {
    avisarSiNoSeGuardo(error, `La causa de ${criterio} no se guardó.`);
    return;
  }
  if (nueva === null) {
    eligiendoNoEvaluable.add(criterio);
  } else {
    eligiendoNoEvaluable.delete(criterio);
  }
  pintar();
}

// El botón «No evaluable» de la micro-guía abre o cierra la lista de causas.
// Abrirla no cambia nada: el criterio conserva su marca hasta elegir una.
function alternarNoEvaluable(criterio) {
  if (eligiendoNoEvaluable.has(criterio)) {
    eligiendoNoEvaluable.delete(criterio);
  } else {
    eligiendoNoEvaluable.add(criterio);
  }
  pintar();
}

// «Cancelar» cierra la lista sin elegir. El foco vuelve al botón que la abrió
// o, si la micro-guía ya se cerró, al «?», para no perderlo con el teclado.
function cancelarNoEvaluable(criterio) {
  eligiendoNoEvaluable.delete(criterio);
  pintar();
  const fila = document.querySelector(`.criterio[data-criterio="${criterio}"]`);
  const abrioLaLista = fila.querySelector('.boton-no-evaluable');
  (abrioLaLista.offsetParent ? abrioLaLista : fila.querySelector('.boton-guia')).focus();
}

// CU-07: pide confirmar y cierra con la fachada de evaluación, que calcula
// el veredicto, guarda la sesión como registro inmutable y espera a que
// IndexedDB confirme. Solo procede con los cuatro criterios marcados (RN3):
// antes de eso el botón está deshabilitado.
// A prueba de doble toque (punto 2.6 a del cliente): mientras se cierra, o si
// la sesión ya se cerró, no hace nada, y el botón se deshabilita apenas se
// confirma. Además, el estado «cerrada» rechaza un segundo cierre (RN4).
let cerrando = false;

async function intentarCerrar() {
  if (!sesion || cerrando) {
    return;
  }
  if (!veredictoProvisional(sesion).completo) {
    return;
  }
  // La respuesta del evaluado se cierra con la sesión (RN4): no se cierra si
  // quedó sin guardar, por ejemplo porque tiene un RUT (RN5).
  if (!guardarAhora()) {
    avisar(
      'La respuesta del evaluado no está guardada: corrige lo que indica el aviso o bórrala antes de cerrar.',
      { titulo: 'No se puede cerrar' },
    );
    return;
  }
  // «cerrando» se marca antes de preguntar: un segundo toque mientras el
  // diálogo está abierto no abre otro ni cierra dos veces.
  cerrando = true;
  const seguro = await confirmarAccion(
    'Se calculará el veredicto y el registro no se podrá modificar. ¿Cerrar la sesión?',
    { titulo: 'Cerrar la sesión', aceptar: 'Cerrar sesión' },
  );
  if (!seguro || !sesion) {
    cerrando = false;
    return;
  }
  const botonCerrar = document.querySelector('#boton-cerrar');
  botonCerrar.disabled = true;
  let cerrada;
  try {
    cerrada = await cerrarEvaluacion(sesion.id);
  } catch (error) {
    if (!(error instanceof ErrorAlmacenamiento)) {
      throw error;
    }
    // No se pudo guardar: la sesión sigue abierta y se puede volver a intentar.
    botonCerrar.disabled = false;
    ofrecerRespaldo(error);
    return;
  } finally {
    cerrando = false;
  }
  sesion = null;
  soltarRespuesta();
  avisarCierre(cerrada);
}

// CU-07, flujo 6a: si el cierre no se pudo guardar, la sesión sigue abierta
// y editable, y se ofrece descargar un respaldo JSON con las marcas y el
// veredicto para no perder la evaluación.
async function ofrecerRespaldo(error) {
  const respaldar = await confirmarAccion(
    `${error.message} La sesión sigue abierta y no se descartó.\n\n` +
      '¿Descargar ahora un respaldo JSON con las marcas y el veredicto?',
    { titulo: 'No se pudo cerrar', aceptar: 'Descargar respaldo', cancelar: 'Ahora no' },
  );
  if (!respaldar || !sesion) {
    return;
  }
  const respaldo = respaldoDeCierre(sesion);
  descargarArchivo(
    `peh-respaldo-${sesion.codigoEvaluado}.json`,
    generarJson([respaldo]),
    'application/json;charset=utf-8',
  );
}

function construirCriterios() {
  const contenedor = document.querySelector('#lista-criterios');
  contenedor.innerHTML = CRITERIOS.map(
    (criterio) => `
    <div class="tarjeta criterio" data-criterio="${criterio}">
      <div class="criterio-fila">
        <div class="criterio-info">
          <span class="criterio-codigo">${criterio}</span>
          <span class="criterio-nombre">${NOMBRES_CRITERIOS[criterio]}</span>
          <span class="criterio-estado" data-estado>sin evaluar</span>
        </div>
        <div class="botones-marca" role="group" aria-label="Marca de ${criterio}">
          <button type="button" class="boton-guia boton-suave" aria-expanded="false"
            aria-controls="guia-${criterio}"
            aria-label="Micro-guía de ${criterio} y «No evaluable»">?</button>
          <button type="button" class="boton-marca" data-valor="1"
            aria-pressed="false" aria-label="${criterio} cumple">1</button>
          <button type="button" class="boton-marca" data-valor="0"
            aria-pressed="false" aria-label="${criterio} no cumple">0</button>
        </div>
      </div>
      <div class="microguia-panel oculto" id="guia-${criterio}">
        <div data-guia-texto></div>
        <button type="button" class="boton-suave boton-no-evaluable oculto"
          aria-expanded="false" aria-controls="no-evaluable-${criterio}">No evaluable</button>
      </div>
      <div class="causas-panel oculto" id="no-evaluable-${criterio}" data-familia="noEvaluable"
        role="group" aria-label="No evaluable en ${criterio}">
        <p class="causas-titulo" data-titulo-no-evaluable>No evaluable: elige la causa</p>
        <div class="causas-opciones"></div>
        <p class="aviso-no-evaluable oculto" data-aviso-no-evaluable>
          Este criterio no queda registrado como incumplimiento. Puede reinterrogar con otro
          formato presencial acorde a la disciplina, o pausar la sesión y derivar este
          criterio a quien tenga la competencia.
        </p>
        <p class="ayuda oculto" data-ayuda-causa>
          Tócala otra vez para quitarla o elegir otra. Si después marcas 1 o 0, esa marca
          la reemplaza.
        </p>
        <button type="button" class="boton-enlace enlace-en-tarjeta"
          data-cancelar-no-evaluable>Cancelar</button>
      </div>
      <div class="causas-panel oculto" data-familia="incumplimiento" role="group"
        aria-label="Causa del 0 en ${criterio}, opcional">
        <p class="causas-titulo">Causa del 0 (opcional)</p>
        <div class="causas-opciones"></div>
        <p class="ayuda oculto" data-ayuda-causa>Tócala otra vez para quitarla o elegir otra.</p>
      </div>
    </div>`,
  ).join('');
}

// Llena las dos listas de causas de cada criterio con el catálogo (punto
// 2.1): «incumplimiento demostrado», para un 0, y «evidencia insuficiente»,
// para «No evaluable».
function llenarCausas() {
  for (const criterio of CRITERIOS) {
    const fila = document.querySelector(`.criterio[data-criterio="${criterio}"]`);
    for (const familia of ['incumplimiento', 'noEvaluable']) {
      fila
        .querySelector(`[data-familia="${familia}"] .causas-opciones`)
        .replaceChildren(...catalogo.criterios[criterio][familia].map(crearOpcionCausa));
    }
  }
}

// Una causa: botón que se activa y desactiva con un toque, con su detalle
// opcional en letra más chica. Se arma con textContent, así el texto del
// JSON nunca se interpreta como HTML.
function crearOpcionCausa({ codigo, texto, detalle }) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'boton-causa';
  boton.dataset.codigo = codigo;
  boton.setAttribute('aria-pressed', 'false');
  boton.append(texto);
  if (detalle) {
    const aclaracion = document.createElement('span');
    aclaracion.className = 'causa-detalle';
    aclaracion.textContent = detalle;
    boton.append(aclaracion);
  }
  return boton;
}

// Lista de causas de un 0: se ve solo con el criterio en 0 y el catálogo
// cargado.
function pintarCausas(fila, valor, elegida) {
  const panel = fila.querySelector('[data-familia="incumplimiento"]');
  panel.classList.toggle('oculto', valor !== 0 || !catalogo);
  marcarElegida(panel, elegida);
}

// Lista de «No evaluable»: se ve mientras se elige la causa o si ya hay una.
// Con la causa elegida aparece el aviso del cliente (punto 2.1, paso 2) y ya
// no hace falta «Cancelar» ni el botón de la micro-guía.
function pintarNoEvaluable(fila, criterio, causa) {
  const eligiendo = eligiendoNoEvaluable.has(criterio);
  const panel = fila.querySelector('[data-familia="noEvaluable"]');
  panel.classList.toggle('oculto', !catalogo || !(causa || eligiendo));
  marcarElegida(panel, causa);
  panel.querySelector('[data-titulo-no-evaluable]').textContent = causa
    ? 'No evaluable'
    : 'No evaluable: elige la causa';
  panel.querySelector('[data-aviso-no-evaluable]').classList.toggle('oculto', !causa);
  panel.querySelector('[data-cancelar-no-evaluable]').classList.toggle('oculto', Boolean(causa));

  const boton = fila.querySelector('.boton-no-evaluable');
  boton.classList.toggle('oculto', !catalogo || Boolean(causa));
  boton.setAttribute('aria-expanded', String(eligiendo));
}

// Marca la causa elegida de una lista. Con una elegida, se ve solo esa, para
// no alargar la pantalla; tocarla de nuevo la quita y vuelven todas. Si la
// causa guardada ya no está en el catálogo, se muestran todas.
function marcarElegida(panel, elegida) {
  const botones = [...panel.querySelectorAll('.boton-causa')];
  const hayElegida = botones.some((boton) => boton.dataset.codigo === elegida);
  for (const boton of botones) {
    const esLaElegida = boton.dataset.codigo === elegida;
    boton.setAttribute('aria-pressed', String(esLaElegida));
    boton.classList.toggle('oculto', hayElegida && !esLaElegida);
  }
  panel.querySelector('[data-ayuda-causa]').classList.toggle('oculto', !hayElegida);
}

// Muestra u oculta la micro-guía del criterio sin tapar los botones de
// marca (CU-05): el panel se abre dentro de la misma tarjeta. Su texto se
// arma la primera vez; el botón «No evaluable» ya está al final del panel.
function alternarGuia(criterio, boton) {
  const panel = document.querySelector(`#guia-${criterio}`);
  const texto = panel.querySelector('[data-guia-texto]');
  const abrir = panel.classList.contains('oculto');
  if (abrir && texto.childElementCount === 0) {
    const guia = microguias?.[criterio];
    if (guia) {
      texto.append(...guia.parrafos.map(crearParrafo));
      if (guia.ampliada) {
        texto.append(crearVersionAmpliada(guia));
      }
    } else {
      texto.append(crearParrafo({ texto: 'Micro-guía no disponible.' }));
    }
  }
  panel.classList.toggle('oculto', !abrir);
  boton.setAttribute('aria-expanded', String(abrir));
}

// Un párrafo de micro-guía: «Etiqueta: texto», con la etiqueta en negrita.
// Se arma con textContent, así el texto del JSON nunca se interpreta como HTML.
function crearParrafo({ etiqueta, texto }) {
  const parrafo = document.createElement('p');
  if (etiqueta) {
    const negrita = document.createElement('strong');
    negrita.textContent = `${etiqueta}:`;
    parrafo.append(negrita, ' ');
  }
  parrafo.append(texto);
  return parrafo;
}

// «Versión ampliada» de una micro-guía (hoy solo C3, punto 2.2 del cliente).
// Se abre con un toque. <details> funciona solo, sin JavaScript extra, y ya
// sirve con teclado (Enter o Espacio) y con lector de pantalla.
export function crearVersionAmpliada(guia) {
  const detalles = document.createElement('details');
  detalles.className = 'microguia-ampliada';
  const resumen = document.createElement('summary');
  resumen.textContent = 'Versión ampliada';
  detalles.append(resumen, ...guia.ampliada.map(crearParrafo));
  return detalles;
}

function pintar() {
  // El código va destacado en su tarjeta, así que no se repite en el subtítulo.
  document.querySelector('#sesion-info').textContent =
    `${NOMBRES_CONTEXTO[sesion.contexto]} · En curso`;
  document.querySelector('#sesion-codigo').textContent = sesion.codigoEvaluado;

  for (const criterio of CRITERIOS) {
    const valor = sesion.marcas[criterio];
    const fila = document.querySelector(`.criterio[data-criterio="${criterio}"]`);
    const causaN = causaNoEvaluable(sesion, criterio);

    // El estado se indica con texto además del color (RNF-14).
    fila.querySelector('[data-estado]').textContent =
      valor === 1
        ? 'cumple (1)'
        : valor === 0
          ? 'no cumple (0)'
          : causaN
            ? 'no evaluable'
            : 'sin evaluar';

    for (const boton of fila.querySelectorAll('.boton-marca')) {
      boton.setAttribute('aria-pressed', String(Number(boton.dataset.valor) === valor));
    }

    // Las sesiones guardadas antes de las causas no tienen el campo.
    pintarCausas(fila, valor, sesion.justificaciones?.[criterio] ?? null);
    pintarNoEvaluable(fila, criterio, causaN);
  }

  const resultado = veredictoProvisional(sesion);
  const estado = document.querySelector('#estado-veredicto');
  if (resultado.completo) {
    estado.textContent = 'Los cuatro criterios tienen valor. Puedes cerrar la sesión.';
  } else {
    // Un criterio «no evaluable» también falta: no es un 0 (RN3, punto 2.1).
    const faltan = resultado.faltan.map((criterio) =>
      causaNoEvaluable(sesion, criterio) ? `${criterio} (no evaluable)` : criterio,
    );
    const plural = faltan.length > 1 ? 'Faltan' : 'Falta';
    estado.textContent = `Veredicto pendiente. ${plural}: ${faltan.join(', ')}.`;
  }

  // «Cerrar sesión» se habilita solo con los cuatro criterios marcados (RN3).
  document.querySelector('#boton-cerrar').disabled = !resultado.completo;
}
