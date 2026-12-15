// sw.js — caché de la aplicación para funcionar sin internet (RNF-06,
// RNF-08). Estrategia: primero la red y, si falla, la copia en caché. Así,
// con internet la app siempre está al día (cada despliegue se ve al
// recargar), y sin internet sigue funcionando completa con la última versión
// descargada.
//
// Ciclo de vida: skipWaiting() al instalar y clients.claim() al activar, para
// que la versión nueva tome el control sin esperar a cerrar todas las
// pestañas; js/actualizacion.js recarga la página en ese momento.

const VERSION = 'peh-toolkit-v14';

// Todo lo que la app necesita para funcionar sin conexión.
// Rutas relativas para que sirvan igual en local y en GitHub Pages.
const ARCHIVOS = [
  './',
  './index.html',
  './css/estilos.css',
  './js/app.js',
  './js/motor.js',
  './js/fisica.js',
  './js/tactil.js',
  './js/almacen.js',
  './js/banco.js',
  './js/exportar.js',
  './js/fechas.js',
  './js/codigo.js',
  './js/privacidad.js',
  './js/estados-sesion.js',
  './js/servicio-evaluacion.js',
  './js/respuesta/procesadores.js',
  './js/respuesta/navegador.js',
  './js/pantallas/respuesta.js',
  './js/tema.js',
  './js/historial-preguntas.js',
  './js/dialogo.js',
  './js/recomendacion-respuesta.js',
  './js/marco-referencia.js',
  './js/actualizacion.js',
  './js/tema-inicial.js',
  './vendor/tesseract/disponible.json',
  './js/almacenamiento/elegir.js',
  './js/almacenamiento/persistente.js',
  './js/almacenamiento/indexeddb.js',
  './js/almacenamiento/memoria.js',
  './js/pantallas/crear-sesion.js',
  './js/pantallas/sesion.js',
  './js/pantallas/resultado.js',
  './js/pantallas/historial.js',
  './js/pantallas/acerca.js',
  './js/pantallas/banco-preguntas.js',
  './data/banco.json',
  './data/microguias.json',
  './data/justificaciones.json',
  './manifest.json',
  './icons/icono.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

// Al instalarse, guarda una copia de todos los archivos de la app.
self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(ARCHIVOS))
      .then(() => self.skipWaiting()),
  );
});

// Al activarse, borra las cachés de versiones anteriores.
self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(claves.filter((clave) => clave !== VERSION).map((clave) => caches.delete(clave))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  if (evento.request.method !== 'GET') {
    return;
  }

  evento.respondWith(
    // «no-cache» obliga a revalidar con el servidor: evita que el navegador
    // sirva módulos JS viejos de su caché HTTP (el problema anotado en PROGRESO.md).
    fetch(evento.request, { cache: 'no-cache' })
      .then((respuesta) => {
        if (respuesta.ok) {
          const copia = respuesta.clone();
          caches.open(VERSION).then((cache) => cache.put(evento.request, copia));
        }
        return respuesta;
      })
      .catch(() => caches.match(evento.request, { ignoreSearch: true })),
  );
});
