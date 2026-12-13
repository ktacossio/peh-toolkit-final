// actualizacion.js — registro del service worker y actualización automática
// tras cada despliegue (GitHub Pages o Vercel).
//
// 1. Registra ./sw.js con `updateViaCache: 'none'`: el navegador pide sw.js
//    al servidor sin pasar por su caché HTTP (GitHub Pages la deja 10 min).
// 2. Llama a registration.update() al cargar y cada vez que la app vuelve a
//    primer plano (una PWA instalada puede quedar abierta días).
// 3. Cuando un sw.js nuevo toma el control (controllerchange), recarga una
//    sola vez para usar los archivos nuevos. No recarga:
//    - en la primera instalación (antes no había service worker: la página ya
//      es la última versión);
//    - mientras alguien escribe o hay un diálogo abierto; en ese caso espera
//      a que deje el campo o a que la app pase a segundo plano.
//    Las marcas y la respuesta se guardan al momento, y una sesión abierta se
//    retoma sola al recargar (RNF-08), así que no se pierde nada.
//
// Todo llega por parámetros para poder probarlo sin navegador.

export const RUTA_SW = './sw.js';

// ¿Hay algo a medio hacer que una recarga cortaría?
export function hayTrabajoEnCurso(documento) {
  const activo = documento.activeElement;
  const escribiendo = Boolean(activo) && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activo.tagName);
  return escribiendo || Boolean(documento.querySelector('dialog[open]'));
}

export function prepararActualizacion({ contenedor, documento, recargar }) {
  // Sin controlador al cargar = primera instalación: su controllerchange no
  // trae archivos nuevos y no debe recargar.
  let habiaControlador = Boolean(contenedor.controller);
  let pendiente = false;
  let recargando = false;

  const intentar = ({ aunqueOcupado = false } = {}) => {
    if (!pendiente || recargando) {
      return false;
    }
    if (!aunqueOcupado && hayTrabajoEnCurso(documento)) {
      return false;
    }
    recargando = true;
    recargar();
    return true;
  };

  contenedor.addEventListener('controllerchange', () => {
    if (!habiaControlador) {
      habiaControlador = true;
      return;
    }
    pendiente = true;
    intentar();
  });
  // Al dejar el campo (el blur ya guardó la respuesta) o cerrar el diálogo.
  documento.addEventListener('focusout', () => setTimeout(() => intentar(), 0));
  documento.addEventListener('close', () => intentar(), true);
  // En segundo plano nadie está mirando: se puede recargar aunque haya foco.
  documento.addEventListener('visibilitychange', () => {
    if (documento.visibilityState === 'hidden') {
      intentar({ aunqueOcupado: true });
    }
  });

  return { intentar, get pendiente() { return pendiente; } };
}

export async function registrarServiceWorker({ contenedor, documento, recargar }) {
  const control = prepararActualizacion({ contenedor, documento, recargar });
  const registro = await contenedor.register(RUTA_SW, { updateViaCache: 'none' });
  const buscar = () => registro.update().catch(() => {});
  await buscar();
  documento.addEventListener('visibilitychange', () => {
    if (documento.visibilityState === 'visible') {
      buscar();
    }
  });
  return { registro, control };
}
