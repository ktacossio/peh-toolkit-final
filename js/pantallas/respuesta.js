// pantallas/respuesta.js — sección «Respuesta del evaluado» de la sesión
// (RF-14): tres pestañas (Escrita, Foto / Escaneo y Oral / Voz) que alimentan
// un único campo editable, `respuesta_registrada`.
//
// Las pestañas siguen el patrón de pestañas de ARIA: flechas izquierda y
// derecha, Inicio y Fin para moverse, y solo la pestaña activa en el orden de
// tabulación. Cómo se obtiene el texto lo decide la estrategia de cada modo
// (respuesta/procesadores.js); esta pantalla no conoce Tesseract ni la Web
// Speech API.
//
// Guardado: cada cambio se guarda poco después de dejar de escribir y al
// salir del campo. Si el texto parece tener un RUT, un correo o un teléfono,
// no se guarda, se avisa y «Cerrar sesión» lo recuerda (RN5 ampliada).

import { guardarRespuesta } from '../almacen.js';
import { crearProcesadores, ProcesamientoNoDisponible } from '../respuesta/procesadores.js';
import { claseReconocimientoVoz } from '../respuesta/navegador.js';
import { analizarRespuesta } from '../recomendacion-respuesta.js';
import { etiquetaMarco } from '../marco-referencia.js';

const ESPERA_GUARDADO_MS = 400;

let procesadores = null;
let sesion = null;
let alCambiarSesion = () => {};
let temporizador = null;
let dictado = null; // AbortController del dictado en curso
let imagenElegida = null;
let urlVistaPrevia = null;
let ocupado = false;
let preguntaActiva = { texto: '', marco: null };

const $ = (selector) => document.querySelector(selector);

export function iniciarRespuesta({ alCambiar }) {
  alCambiarSesion = alCambiar;
  // El OCR usa el cargador por omisión: Tesseract.js bajo demanda.
  procesadores = crearProcesadores({ ClaseReconocimiento: claseReconocimientoVoz() });

  const pestanas = $('#pestanas-respuesta');
  pestanas.addEventListener('click', (evento) => {
    const pestana = evento.target.closest('[role="tab"]');
    if (pestana) {
      elegirPestana(pestana.dataset.modo, { porUsuario: true });
    }
  });
  pestanas.addEventListener('keydown', moverEntrePestanas);

  const campo = $('#respuesta-registrada');
  campo.addEventListener('input', () => {
    pintarEstado('Sin guardar…');
    pintarSenales();
    clearTimeout(temporizador);
    temporizador = setTimeout(guardarAhora, ESPERA_GUARDADO_MS);
  });
  campo.addEventListener('blur', guardarAhora);

  $('#respuesta-imagen').addEventListener('change', mostrarVistaPrevia);
  $('#boton-extraer-texto').addEventListener('click', extraerTexto);
  $('#boton-dictar').addEventListener('click', alternarDictado);

  if (!procesadores.voz.disponible()) {
    $('#boton-dictar').disabled = true;
    $('#aviso-voz-no-disponible').classList.remove('oculto');
  }
}

// Al abrir o retomar una sesión: muestra su respuesta y vuelve a «Escrita».
export function abrirRespuesta(nueva) {
  detenerDictado();
  clearTimeout(temporizador);
  sesion = nueva;
  $('#respuesta-registrada').value = nueva.respuestaRegistrada ?? '';
  limpiarImagen();
  pintarAviso(null);
  pintarProceso('');
  pintarEstado(nueva.respuestaRegistrada ? 'Guardada.' : '');
  elegirPestana('escrita');
  pintarEtiquetaMarco(null);
  pintarSenales();
}

// La sesión avisa qué pregunta está en pantalla, para comparar con ella.
export function fijarPreguntaActiva({ texto = '', marco = null } = {}) {
  preguntaActiva = { texto, marco };
  pintarSenales();
}

// Guarda lo que haya en el campo. Devuelve true si quedó guardado (o no
// había nada que guardar) y false si no se pudo, para que «Cerrar sesión»
// no cierre con la respuesta a medias.
export function guardarAhora() {
  clearTimeout(temporizador);
  if (!sesion) {
    return true;
  }
  const texto = $('#respuesta-registrada').value;
  if (texto.trim() === (sesion.respuestaRegistrada ?? '')) {
    pintarAviso(null);
    pintarEstado(sesion.respuestaRegistrada ? 'Guardada.' : '');
    return true;
  }
  try {
    sesion = guardarRespuesta(sesion.id, texto);
  } catch (error) {
    pintarAviso(error.message);
    pintarEstado('Sin guardar.');
    return false;
  }
  pintarAviso(null);
  pintarEstado(sesion.respuestaRegistrada ? 'Guardada.' : '');
  alCambiarSesion(sesion);
  return true;
}

// Al dejar la pantalla (cerrar o pausar): corta el dictado y olvida la sesión.
export function soltarRespuesta() {
  detenerDictado();
  clearTimeout(temporizador);
  limpiarImagen();
  sesion = null;
  $('#respuesta-registrada').value = '';
  pintarEtiquetaMarco(null);
  pintarSenales();
}

function pintarEtiquetaMarco(modo) {
  $('#pregunta-marco-etiqueta').textContent = etiquetaMarco(modo);
}

// Pestañas

// La etiqueta del marco de referencia sigue al modo que elige el evaluador;
// al abrir o soltar una sesión vuelve a la genérica.
function elegirPestana(modo, { porUsuario = false } = {}) {
  if (porUsuario) {
    pintarEtiquetaMarco(modo);
  }
  for (const pestana of document.querySelectorAll('#pestanas-respuesta [role="tab"]')) {
    const activa = pestana.dataset.modo === modo;
    pestana.setAttribute('aria-selected', String(activa));
    pestana.tabIndex = activa ? 0 : -1;
    $(`#${pestana.getAttribute('aria-controls')}`).classList.toggle('oculto', !activa);
  }
  if (modo !== 'voz') {
    detenerDictado();
  }
  // El mensaje de un modo no se queda pegado en otro.
  if (!ocupado && !dictado) {
    pintarProceso('');
  }
}

const TECLAS_PESTANA = { ArrowRight: 1, ArrowLeft: -1 };

function moverEntrePestanas(evento) {
  const pestanas = [...document.querySelectorAll('#pestanas-respuesta [role="tab"]')];
  const actual = pestanas.indexOf(evento.target);
  if (actual === -1) {
    return;
  }
  let destino = null;
  if (evento.key in TECLAS_PESTANA) {
    destino = (actual + TECLAS_PESTANA[evento.key] + pestanas.length) % pestanas.length;
  } else if (evento.key === 'Home' || evento.key === 'End') {
    destino = evento.key === 'Home' ? 0 : pestanas.length - 1;
  }
  if (destino === null) {
    return;
  }
  evento.preventDefault();
  pestanas[destino].focus();
  elegirPestana(pestanas[destino].dataset.modo, { porUsuario: true });
}

// Foto / Escaneo

function mostrarVistaPrevia(evento) {
  // Primero se lee el archivo: limpiarImagen() vacía el campo de archivo.
  const [archivo] = evento.target.files;
  limpiarImagen();
  if (!archivo) {
    return;
  }
  imagenElegida = archivo;
  // La imagen vive solo en memoria mientras se ve: nunca va a IndexedDB.
  urlVistaPrevia = URL.createObjectURL(archivo);
  const vista = $('#respuesta-vista-previa');
  vista.src = urlVistaPrevia;
  vista.classList.remove('oculto');
  $('#boton-extraer-texto').disabled = false;
}

function limpiarImagen() {
  if (urlVistaPrevia) {
    URL.revokeObjectURL(urlVistaPrevia);
  }
  urlVistaPrevia = null;
  imagenElegida = null;
  const vista = $('#respuesta-vista-previa');
  vista.removeAttribute('src');
  vista.classList.add('oculto');
  $('#respuesta-imagen').value = '';
  $('#boton-extraer-texto').disabled = true;
}

async function extraerTexto() {
  if (!imagenElegida || ocupado) {
    return;
  }
  ocupado = true;
  $('#boton-extraer-texto').disabled = true;
  pintarProceso('Preparando el escaneo de texto…');
  try {
    const { texto } = await procesadores.foto.procesar(imagenElegida, {
      alProgreso: (avance, etapa) => pintarProceso(textoDeProgreso(avance, etapa)),
    });
    agregarAlCampo(texto);
    pintarProceso(texto ? 'Texto extraído: revísalo y corrígelo si hace falta.' : 'No se encontró texto en la imagen.');
  } catch (error) {
    pintarProceso(mensajeDe(error));
  } finally {
    ocupado = false;
    $('#boton-extraer-texto').disabled = !imagenElegida;
  }
}

// Oral / Voz

async function alternarDictado() {
  if (dictado) {
    detenerDictado();
    return;
  }
  dictado = new AbortController();
  const boton = $('#boton-dictar');
  boton.setAttribute('aria-pressed', 'true');
  boton.textContent = 'Detener dictado';
  const previo = $('#respuesta-registrada').value.trim();
  pintarEstado('Sin guardar…');
  pintarProceso('Transcribiendo… habla cerca del micrófono.');
  try {
    const { texto } = await procesadores.voz.procesar(null, {
      senal: dictado.signal,
      alParcial: (parcial) => {
        $('#respuesta-registrada').value = unir(previo, parcial);
        pintarSenales();
      },
    });
    $('#respuesta-registrada').value = unir(previo, texto);
    pintarSenales();
    pintarProceso(texto ? 'Dictado terminado: revisa el texto.' : 'No se escuchó nada.');
  } catch (error) {
    $('#respuesta-registrada').value = previo;
    pintarSenales();
    pintarProceso(mensajeDe(error));
  } finally {
    dictado = null;
    boton.setAttribute('aria-pressed', 'false');
    boton.textContent = 'Dictar';
    guardarAhora();
  }
}

function detenerDictado() {
  dictado?.abort();
}

// Ayudas

function unir(previo, nuevo) {
  return [previo, nuevo].filter(Boolean).join('\n\n');
}

function agregarAlCampo(texto) {
  if (!texto) {
    return;
  }
  const campo = $('#respuesta-registrada');
  campo.value = unir(campo.value.trim(), texto);
  pintarSenales();
  guardarAhora();
}

// La primera vez se descarga el idioma español (unos 10 MB): se dice, para
// que no parezca colgado.
const ETAPAS_EN_PANTALLA = {
  descargando: 'Descargando el idioma español (solo la primera vez)…',
  preparando: 'Preparando el escaneo de texto…',
  reconociendo: 'Escaneando texto…',
};

function textoDeProgreso(avance, etapa = 'reconociendo') {
  const titulo = ETAPAS_EN_PANTALLA[etapa] ?? ETAPAS_EN_PANTALLA.reconociendo;
  return `${titulo} ${Math.round(avance * 100)} %`;
}

function mensajeDe(error) {
  if (error instanceof ProcesamientoNoDisponible || error instanceof TypeError) {
    return error.message;
  }
  return 'No se pudo procesar. Escribe la respuesta a mano.';
}

function pintarAviso(mensaje) {
  const aviso = $('#aviso-respuesta-pii');
  aviso.textContent = mensaje ?? '';
  aviso.classList.toggle('oculto', !mensaje);
  $('#respuesta-registrada').setAttribute('aria-invalid', String(Boolean(mensaje)));
}

function pintarProceso(texto) {
  $('#estado-respuesta-proceso').textContent = texto;
}

function pintarEstado(texto) {
  $('#estado-respuesta-guardado').textContent = texto;
}

// Señales de la respuesta: solo texto (nunca innerHTML) y nunca tocan los
// botones 1 y 0 de C1 a C4 ni el veredicto (regla 1).
function pintarSenales() {
  const tarjeta = $('#senales-respuesta');
  const analisis = analizarRespuesta({
    respuesta: $('#respuesta-registrada').value,
    pregunta: preguntaActiva.texto,
    marco: preguntaActiva.marco,
  });
  tarjeta.classList.toggle('oculto', analisis === null);
  const generales = $('#senales-generales');
  const criterios = $('#senales-criterios');
  generales.replaceChildren();
  criterios.replaceChildren();
  if (!analisis) {
    return;
  }
  for (const texto of analisis.generales) {
    const item = document.createElement('li');
    item.textContent = texto;
    generales.append(item);
  }
  for (const { criterio, nombre, observaciones } of analisis.criterios) {
    const termino = document.createElement('dt');
    termino.textContent = `${criterio} · ${nombre}`;
    const detalle = document.createElement('dd');
    detalle.textContent = observaciones.join(' ');
    criterios.append(termino, detalle);
  }
}
