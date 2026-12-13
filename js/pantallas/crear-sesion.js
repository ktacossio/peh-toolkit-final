// pantallas/crear-sesion.js — pantalla «Crear sesión»: elegir contexto y el
// código del evaluado (RF-01). El código se genera solo al elegir el
// contexto, «Otro código» lo cambia y también se puede escribir uno a mano
// (punto 2.4 del cliente). También lista las sesiones sin cerrar, con lo que
// les falta y la causa de cada criterio «no evaluable», «Retomar» y
// «Descartar» (punto 2.1, pasos 3 y 7), y tiene respuesta táctil inspirada
// en Liquid Glass (js/tactil.js) sin cambiar el diseño en reposo.

import { CRITERIOS } from '../motor.js';
import { veredictoProvisional } from '../servicio-evaluacion.js';
import {
  crearSesion,
  listarRetomables,
  retomarSesion,
  descartarSesion,
  codigosUsados,
  causaNoEvaluable,
  PATRON_CODIGO,
  ErrorAlmacenamiento,
} from '../almacen.js';
import { cargarJustificaciones, textoJustificacion } from '../banco.js';
import { generarCodigo } from '../codigo.js';
import { detectarDatoPersonal } from '../privacidad.js';
import { confirmarAccion, avisar } from '../dialogo.js';
import {
  superficieTactil,
  campoVivo,
  gota,
  halo,
  entradaEscalonada,
  RESORTE_BOTON,
} from '../tactil.js';

export const NOMBRES_CONTEXTO = {
  aula: 'Aula escolar',
  catedra: 'Cátedra universitaria',
  rrhh: 'Entrevista técnica de RRHH',
};

let avisarRetomar = () => {};
let catalogo = null; // para el texto de las causas de «no evaluable»

export function iniciarCrearSesion({ alCrear, alRetomar }) {
  avisarRetomar = alRetomar;

  // Mientras el catálogo no carga, una causa se muestra con su código; al
  // cargar, se cambia por su texto. Si no carga, queda el código.
  cargarJustificaciones()
    .then((cargado) => {
      catalogo = cargado;
      actualizarTextosNoEvaluable();
    })
    .catch((error) => console.warn(error));

  const formulario = document.querySelector('#form-crear-sesion');
  const campoCodigo = document.querySelector('#codigo-evaluado');
  const botonOtroCodigo = document.querySelector('#boton-otro-codigo');
  const avisoRepetido = document.querySelector('#aviso-codigo-repetido');
  const avisoDatoPersonal = document.querySelector('#aviso-dato-personal');
  const botonCrear = document.querySelector('#boton-crear');

  function leerContexto() {
    const marcado = formulario.querySelector('input[name="contexto"]:checked');
    return marcado ? marcado.value : null;
  }

  // Habilita «Crear sesión» y avisa si el código ya está en una sesión de
  // este dispositivo. El aviso no bloquea, porque la misma persona puede
  // tener varias sesiones (figura 5 de la ERS); falta que el cliente lo
  // confirme. Un código generado nunca lo activa: no repite ninguno.
  // Un código que parece un RUT, un teléfono o un correo bloquea «Crear
  // sesión» y dice por qué (RN5): la app nunca guarda datos personales.
  function actualizarEstado() {
    const codigo = campoCodigo.value.trim().toUpperCase();
    const datoPersonal = detectarDatoPersonal(codigo);
    const codigoOk = PATRON_CODIGO.test(codigo) && !datoPersonal;
    botonCrear.disabled = !(leerContexto() && codigoOk);
    avisoDatoPersonal.textContent = datoPersonal
      ? `Ese código parece ${datoPersonal}. Usa un código anónimo: toca «Otro código».`
      : '';
    avisoDatoPersonal.classList.toggle('oculto', !datoPersonal);
    avisoRepetido.classList.toggle('oculto', !(codigoOk && codigosUsados().has(codigo)));
  }

  // Pone en el campo un código nuevo, distinto de los guardados y también
  // del que ya estaba en el campo, para que «Otro código» siempre lo cambie.
  function ponerCodigoNuevo() {
    const usados = codigosUsados();
    usados.add(campoCodigo.value.trim().toUpperCase());
    campoCodigo.value = generarCodigo(usados);
    actualizarEstado();
  }

  formulario.addEventListener('input', actualizarEstado);
  botonOtroCodigo.addEventListener('click', ponerCodigoNuevo);

  // Respuesta táctil: las tarjetas de contexto y los botones se comprimen al
  // presionar y rebotan al soltar (los botones, más profundo); el campo de
  // código responde al enfocar y al escribir.
  for (const opcion of formulario.querySelectorAll('.opcion')) {
    superficieTactil(opcion);
  }
  for (const boton of [botonOtroCodigo, botonCrear]) {
    superficieTactil(boton, { compresion: 0.96, profundidad: 0.25, resorte: RESORTE_BOTON });
  }
  campoVivo(campoCodigo);

  // Al elegir un contexto: «gota» en el botón de radio y brillo en el borde.
  // Si el campo está vacío, el código se llena solo: crear una sesión toma
  // dos toques, el contexto y «Crear sesión» (punto 2.4). Cambiar de contexto
  // no pisa un código que ya esté escrito o generado.
  formulario.addEventListener('change', (evento) => {
    if (evento.target.name === 'contexto') {
      gota(evento.target);
      halo(evento.target.closest('.opcion'));
      if (campoCodigo.value.trim() === '') {
        ponerCodigoNuevo();
      }
    }
  });

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    let sesion;
    try {
      sesion = crearSesion({
        contexto: leerContexto(),
        codigoEvaluado: campoCodigo.value,
      });
    } catch (error) {
      avisarSiNoSeGuardo(error, 'No se creó la sesión.');
      return;
    }
    formulario.reset();
    actualizarEstado();
    alCrear(sesion);
  });

  // «Retomar» y «Descartar» de las sesiones sin cerrar, por delegación.
  document.querySelector('#lista-retomables').addEventListener('click', async (evento) => {
    const boton = evento.target.closest('button[data-accion]');
    if (!boton) {
      return;
    }
    const id = boton.closest('[data-id]').dataset.id;
    if (boton.dataset.accion === 'retomar') {
      let retomada;
      try {
        retomada = retomarSesion(id);
      } catch (error) {
        avisarSiNoSeGuardo(error, 'La sesión quedó como estaba.');
        return;
      }
      avisarRetomar(retomada);
      return;
    }
    const seguro = await confirmarAccion('¿Descartar esta sesión sin cerrar y todas sus marcas?', {
      titulo: 'Descartar la sesión',
      aceptar: 'Descartar',
      peligro: true,
    });
    if (seguro) {
      try {
        descartarSesion(id);
      } catch (error) {
        avisarSiNoSeGuardo(error, 'La sesión quedó como estaba.');
      }
      pintarRetomables();
    }
  });

  actualizarEstado();
}

// Si el navegador no deja guardar, lo avisa sin perder nada de lo que ya
// estaba guardado (CU-07, flujo 6a). Cualquier otro error se deja pasar.
function avisarSiNoSeGuardo(error, consecuencia) {
  if (!(error instanceof ErrorAlmacenamiento)) {
    throw error;
  }
  avisar(`${error.message} ${consecuencia}`, { titulo: 'No se pudo guardar' });
}

// Se llama cada vez que se vuelve a esta pantalla, para que la lista de
// sesiones sin cerrar esté siempre al día. Sus elementos entran escalonados.
export function abrirCrearSesion() {
  pintarRetomables();
  entradaEscalonada(elementosDeEntrada());
}

// Elementos que aparecen uno tras otro al mostrar la pantalla, de arriba abajo.
function elementosDeEntrada() {
  const pantalla = document.querySelector('#pantalla-crear');
  return [
    ...pantalla.querySelectorAll(':scope > h1, :scope > .subtitulo'),
    pantalla.querySelector('legend'),
    ...pantalla.querySelectorAll('.opcion'),
    document.querySelector('#codigo-evaluado').closest('.campo'),
    document.querySelector('#boton-crear'),
    ...document.querySelectorAll('#lista-retomables > *'),
    ...pantalla.querySelectorAll(':scope > .boton-enlace'),
  ].filter(Boolean);
}

// Lo que le falta a una sesión para cerrarse: «Faltan: C3, C4», «Falta: C4»
// o «Lista para cerrar». Usa la misma fachada que la pantalla de sesión,
// así ambas dicen siempre lo mismo.
function textoPendiente(marcas) {
  const { faltan } = veredictoProvisional({ marcas });
  if (faltan.length === 0) {
    return 'Lista para cerrar';
  }
  return `${faltan.length > 1 ? 'Faltan' : 'Falta'}: ${faltan.join(', ')}`;
}

// Sesiones sin cerrar, para abrirlas con un toque (punto 2.1, paso 7): cada
// una con su código, contexto, estado, fecha de inicio y lo que le falta.
function pintarRetomables() {
  const retomables = listarRetomables();
  const contenedor = document.querySelector('#lista-retomables');

  if (retomables.length === 0) {
    contenedor.innerHTML = '';
    return;
  }

  const items = retomables
    .map((sesion) => {
      const inicio = new Date(sesion.fechaInicio).toLocaleString('es-CL', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
      const estado = sesion.estado === 'pausada' ? 'En pausa' : 'Abierta';
      return `
      <div class="tarjeta sesion-item" data-id="${sesion.id}">
        <div class="sesion-item-info">
          <strong>${sesion.codigoEvaluado}</strong> · ${NOMBRES_CONTEXTO[sesion.contexto]}
          <span class="sesion-item-detalle">${estado} · iniciada ${inicio}</span>
          <span class="sesion-item-detalle">${textoPendiente(sesion.marcas)}</span>
        </div>
        <div class="pausada-acciones">
          <button type="button" data-accion="retomar">Retomar</button>
          <button type="button" data-accion="descartar" class="boton-enlace enlace-en-tarjeta">
            Descartar
          </button>
        </div>
      </div>`;
    })
    .join('');

  contenedor.innerHTML = `<h2 class="titulo-pausadas">Sesiones sin cerrar</h2>${items}`;

  // Debajo de lo que falta, la causa de cada criterio «no evaluable», para
  // saber al retomar si hay que reinterrogar o derivar (punto 2.1, paso 3).
  const fichas = contenedor.querySelectorAll('.sesion-item-info');
  retomables.forEach((sesion, indice) => {
    fichas[indice].append(...lineasNoEvaluable(sesion));
  });
}

// Una línea por criterio «no evaluable»: «C3 no evaluable: El evaluador
// carece de competencia disciplinar para juzgar C3». Se arma con textContent:
// el texto viene del catálogo y el código del almacenamiento, y ninguno se
// interpreta como HTML.
function lineasNoEvaluable(sesion) {
  return CRITERIOS.filter((criterio) => causaNoEvaluable(sesion, criterio)).map((criterio) => {
    const linea = document.createElement('span');
    linea.className = 'sesion-item-detalle';
    linea.dataset.criterio = criterio;
    linea.dataset.causa = causaNoEvaluable(sesion, criterio);
    linea.textContent = textoNoEvaluable(criterio, linea.dataset.causa);
    return linea;
  });
}

function textoNoEvaluable(criterio, codigo) {
  return `${criterio} no evaluable: ${textoJustificacion(catalogo, codigo)}`;
}

// Cuando el catálogo termina de cargar, cambia los códigos por sus textos sin
// volver a armar la lista.
function actualizarTextosNoEvaluable() {
  for (const linea of document.querySelectorAll('#lista-retomables [data-causa]')) {
    linea.textContent = textoNoEvaluable(linea.dataset.criterio, linea.dataset.causa);
  }
}
