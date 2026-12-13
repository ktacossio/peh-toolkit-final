// app.js — punto de entrada: elige dónde guardar y maneja la navegación
// entre pantallas.

import { obtenerSesionActiva, usarAlmacenamiento } from './almacen.js';
import { registrarServiceWorker } from './actualizacion.js';
import { elegirAlmacenamiento } from './almacenamiento/elegir.js';
import { iniciarCrearSesion, abrirCrearSesion } from './pantallas/crear-sesion.js';
import { iniciarPantallaSesion, abrirSesion } from './pantallas/sesion.js';
import { iniciarPantallaResultado, mostrarResultado } from './pantallas/resultado.js';
import { iniciarPantallaHistorial, abrirHistorial } from './pantallas/historial.js';
import { iniciarPantallaAcerca } from './pantallas/acerca.js';
import { iniciarPantallaBanco, abrirBanco } from './pantallas/banco-preguntas.js';
import { iniciarInterruptorTema } from './tema.js';
import { avisar } from './dialogo.js';

// El interruptor de tema funciona desde el inicio, antes de abrir IndexedDB.
iniciarInterruptorTema({ boton: document.querySelector('#boton-tema') });

// Dónde guardar (DIP): este es el único lugar que conoce las implementaciones
// concretas. Se espera antes de pintar cualquier pantalla, porque todas leen
// del almacén. Con IndexedDB, si un cambio no se pudo guardar y nadie lo
// estaba esperando (por ejemplo, una marca), se avisa y se recarga: así la
// pantalla vuelve a mostrar exactamente lo que quedó guardado.
const { almacenamiento, tipo: tipoAlmacenamiento } = await elegirAlmacenamiento({
  alFallar: (error) => {
    console.error(error);
    avisar(
      'No se pudo guardar el último cambio en este dispositivo (almacenamiento lleno o bloqueado). ' +
        'La app se recargará con lo último que sí quedó guardado.',
      { titulo: 'No se pudo guardar', aceptar: 'Recargar' },
    ).then(() => window.location.reload());
  },
});
usarAlmacenamiento(almacenamiento);
document.documentElement.dataset.almacenamiento = tipoAlmacenamiento;
if (tipoAlmacenamiento === 'memoria') {
  avisar(
    'Este navegador no permite guardar datos (¿modo privado?). Puedes evaluar, ' +
      'pero si recargas la página se pierde lo que no hayas exportado.',
    { titulo: 'Sin almacenamiento' },
  );
}

const pantallas = {
  crear: document.querySelector('#pantalla-crear'),
  sesion: document.querySelector('#pantalla-sesion'),
  resultado: document.querySelector('#pantalla-resultado'),
  historial: document.querySelector('#pantalla-historial'),
  acerca: document.querySelector('#pantalla-acerca'),
  banco: document.querySelector('#pantalla-banco'),
};

// Cada pantalla empieza arriba. Antes heredaba el desplazamiento de la
// anterior y, al cerrar la sesión, el código destacado del resultado quedaba
// fuera de la vista (punto 2.5).
function navegar(nombre) {
  for (const [clave, seccion] of Object.entries(pantallas)) {
    seccion.classList.toggle('oculto', clave !== nombre);
  }
  window.scrollTo(0, 0);
}

// Volver a «Crear sesión» siempre pasa por aquí, para que la lista de
// sesiones sin cerrar se repinte al día.
function irACrear() {
  abrirCrearSesion();
  navegar('crear');
}

iniciarCrearSesion({
  alCrear(sesion) {
    abrirSesion(sesion);
    navegar('sesion');
  },
  alRetomar(sesion) {
    abrirSesion(sesion);
    navegar('sesion');
  },
});

iniciarPantallaSesion({
  alPausar() {
    irACrear();
  },
  alCerrar(sesionCerrada) {
    mostrarResultado(sesionCerrada);
    navegar('resultado');
  },
});

iniciarPantallaResultado({
  alNuevaSesion() {
    irACrear();
  },
});

iniciarPantallaHistorial({
  alVolver() {
    irACrear();
  },
});

iniciarPantallaAcerca({
  alVolver() {
    irACrear();
  },
});

iniciarPantallaBanco({
  alVolver() {
    irACrear();
  },
});

document.querySelector('#boton-ver-historial').addEventListener('click', () => {
  abrirHistorial();
  navegar('historial');
});

document.querySelector('#boton-ver-banco').addEventListener('click', () => {
  abrirBanco();
  navegar('banco');
});

document.querySelector('#boton-ver-acerca').addEventListener('click', () => {
  navegar('acerca');
});

// Si hay una sesión en curso, se retoma al abrir la app: así ninguna marca
// se pierde por recargar o cerrar el navegador sin querer (RNF-08).
const sesionActiva = obtenerSesionActiva();
if (sesionActiva) {
  abrirSesion(sesionActiva);
  navegar('sesion');
} else {
  irACrear();
}

// PWA: el service worker (sw.js) guarda una copia de la app para funcionar
// sin internet (RNF-06, RNF-08) y la actualiza tras cada despliegue
// (js/actualizacion.js). Si el navegador no lo soporta o el registro falla,
// la app sigue funcionando igual, solo que necesita conexión.
if ('serviceWorker' in navigator) {
  registrarServiceWorker({
    contenedor: navigator.serviceWorker,
    documento: document,
    recargar: () => window.location.reload(),
  }).catch(() => {});
}
