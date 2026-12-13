// dialogo.js — confirmaciones y avisos propios de la app, en lugar de
// window.confirm() y window.alert().
//
// Usa un único <dialog id="dialogo-app"> de index.html, abierto con
// showModal(): el navegador deja inerte el resto de la página, atrapa el foco
// dentro del diálogo y, con Escape, dispara «cancel», que aquí equivale a
// «Cancelar». Toma los colores de css/estilos.css, así que sigue el modo claro
// y el oscuro como el resto de la interfaz.
//
// Cada llamada devuelve una promesa: confirmarAccion() se resuelve en true
// (Aceptar) o false (Cancelar o Escape), y avisar() cuando se cierra. Si se
// pide un diálogo mientras otro está abierto, espera su turno (cola). Al
// abrir, el foco va a la opción segura (Cancelar en una confirmación); al
// cerrar, vuelve a donde estaba.
//
// crearDialogos() recibe los elementos, así se prueba en Node con dobles
// (tests/dialogo.test.js); la app usa confirmarAccion() y avisar().

export function crearDialogos({ dialogo, titulo, mensaje, aceptar, cancelar, documento }) {
  let cola = Promise.resolve();

  function mostrar({ texto, tituloTexto, textoAceptar, textoCancelar, conCancelar, tono }) {
    return new Promise((resolver) => {
      const previo = documento?.activeElement ?? null;
      titulo.textContent = tituloTexto;
      mensaje.textContent = texto;
      aceptar.textContent = textoAceptar;
      cancelar.textContent = textoCancelar;
      cancelar.hidden = !conCancelar;
      dialogo.dataset.tono = tono;

      const terminar = (valor) => {
        aceptar.removeEventListener('click', alAceptar);
        cancelar.removeEventListener('click', alCancelar);
        dialogo.removeEventListener('cancel', alEscape);
        if (dialogo.open) {
          dialogo.close();
        }
        if (previo?.isConnected) {
          previo.focus();
        }
        resolver(valor);
      };
      const alAceptar = () => terminar(true);
      const alCancelar = () => terminar(false);
      // Escape: se cierra aquí (no el navegador) para resolver la promesa.
      const alEscape = (evento) => {
        evento.preventDefault();
        terminar(false);
      };

      aceptar.addEventListener('click', alAceptar);
      cancelar.addEventListener('click', alCancelar);
      dialogo.addEventListener('cancel', alEscape);
      dialogo.showModal();
      (conCancelar ? cancelar : aceptar).focus();
    });
  }

  function enCola(opciones) {
    const turno = cola.then(() => mostrar(opciones));
    cola = turno.catch(() => {});
    return turno;
  }

  return {
    confirmarAccion(
      texto,
      { titulo: tituloTexto = 'Confirmar', aceptar: textoAceptar = 'Aceptar', cancelar: textoCancelar = 'Cancelar', peligro = false } = {},
    ) {
      return enCola({
        texto,
        tituloTexto,
        textoAceptar,
        textoCancelar,
        conCancelar: true,
        tono: peligro ? 'peligro' : 'normal',
      });
    },

    avisar(texto, { titulo: tituloTexto = 'Aviso', aceptar: textoAceptar = 'Entendido' } = {}) {
      return enCola({
        texto,
        tituloTexto,
        textoAceptar,
        textoCancelar: '',
        conCancelar: false,
        tono: 'aviso',
      }).then(() => undefined);
    },
  };
}

// La instancia de la app se arma en el primer uso, cuando el DOM ya existe.
let dialogos = null;

function dialogosDeLaApp() {
  dialogos ??= crearDialogos({
    dialogo: document.querySelector('#dialogo-app'),
    titulo: document.querySelector('#dialogo-titulo'),
    mensaje: document.querySelector('#dialogo-mensaje'),
    aceptar: document.querySelector('#dialogo-aceptar'),
    cancelar: document.querySelector('#dialogo-cancelar'),
    documento: document,
  });
  return dialogos;
}

export function confirmarAccion(texto, opciones) {
  return dialogosDeLaApp().confirmarAccion(texto, opciones);
}

export function avisar(texto, opciones) {
  return dialogosDeLaApp().avisar(texto, opciones);
}
