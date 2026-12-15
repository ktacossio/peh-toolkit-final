# Registro de cambios

Las versiones siguen [SemVer](https://semver.org/lang/es/) (MAYOR.MENOR.PARCHE):

- **MAYOR:** cambia algo que rompe lo anterior. Por ejemplo, una columna de la exportación que se mueve o desaparece, o sesiones guardadas que dejan de leerse.
- **MENOR:** agrega una función sin romper nada.
- **PARCHE:** corrige algo sin cambiar lo que la app hace.

La versión vive en `package.json`. La misma aparece en «Acerca de», en `.env.example` (`APP_VERSION`) y como primera entrada de este archivo; `tests/version.test.js` revisa que coincidan. Cada versión publicada lleva su etiqueta en Git (`v1.0.0`, `v1.1.0`), y el servidor de la UAH se despliega siempre desde una etiqueta (`docs/despliegue-uah.md`).

## [1.1.0] - 2026-12-13

Entrega final del Hito 3. Las sesiones de la 1.0 siguen funcionando: al abrir la 1.1 por primera vez se copian solas a IndexedDB, y la exportación mantiene sus columnas (las nuevas van al final).

### Agregado

- Datos en **IndexedDB**, como pide la ERS (§3.3.2), con migración automática desde `localStorage` y respaldo a `localStorage` o a memoria si el navegador bloquea IndexedDB.
- Detección de RUT, teléfono y correo en el código del evaluado (RN5).
- **Respuesta del evaluado (RF-14), ampliación de alcance pendiente de aprobación del cliente** (`docs/cambio-alcance-rf14.md`):
  - pestañas Escrita, Foto / Escaneo (OCR en español con Tesseract.js v5, cargado al primer uso desde `vendor/tesseract/` o, si no está, desde el CDN jsDelivr; la foto no sale del dispositivo) y Oral / Voz (Web Speech API, que en Chrome y Edge usa internet y lo advierte), con un único texto editable;
  - no se guarda si tiene un RUT, un correo o un teléfono (RN5), queda fija al cerrar (RN4) y nunca entra en el veredicto (RN1);
  - columna `respuesta_registrada` al final de la exportación;
  - patrón Strategy (`IProcesadorRespuesta`), con dobles de prueba para el OCR y la voz;
  - «Señales de la respuesta» (`js/recomendacion-respuesta.js`, sin internet): bajo el texto, una tarjeta neutra describe lo observable frente a la pregunta y su marco (palabras copiadas de la pregunta, conectores, términos del marco, marcas de autoría, extensión y largo de oraciones). No propone 1 ni 0, no marca C1 a C4 y no toca el veredicto (regla 1, RN2); se oculta si no hay respuesta.
- **PWA instalable** en Android e iOS, sin dependencias ni build: `manifest.json` (standalone, `#161618`, `start_url` y `scope` relativos), íconos PNG de 192 y 512 «any maskable» en `icons/`, etiquetas de iOS (pantalla completa, barra translúcida, título e ícono) y márgenes para la muesca. `sw.js` (antes `service-worker.js`) y `js/actualizacion.js` actualizan la app sola tras cada despliegue en GitHub Pages o Vercel: busca un `sw.js` nuevo al abrirla y al volver a ella y recarga una vez, sin cortar a quien escribe.
- Navegación «‹ Anterior» y «Siguiente ›» en la pregunta sugerida, con historial de las preguntas vistas (`js/historial-preguntas.js`); en 360 px los cuatro botones quedan en 2 × 2.
- Diálogos propios de la app (`js/dialogo.js`, `<dialog>` modal con `aria-modal`, Escape cancela y el foco empieza en la opción segura) en lugar de `window.alert` y `window.confirm`; respetan el tema claro y el oscuro.
- Política de seguridad de contenido (CSP) en `index.html` y en `deploy/nginx.conf`: todo del propio sitio, salvo el OCR (`cdn.jsdelivr.net` y `tessdata.projectnaptha.com`).
- Patrones de diseño (`docs/arquitectura.md`):
  - State, para el ciclo de vida de la sesión;
  - Adapter, para IndexedDB detrás de la interfaz de `localStorage`;
  - Singleton, para una sola conexión a IndexedDB;
  - Facade, para el cierre;
  - Strategy, para los formatos de exportación.
- Pipeline de integración continua (`.github/workflows/ci.yml`):
  - lint con complejidad ciclomática de 10 o menos;
  - pruebas con cobertura de 80 % o más;
  - mutación de 90 % o más;
  - imagen Docker con prueba de humo.
- Despliegue reproducible: `Dockerfile` (Nginx Alpine sin root), `compose.yaml`, `.env.example` y la guía para el servidor de la UAH.
- Pruebas:
  - de integración (`tests/integracion.test.js`): la historia completa, la migración de la 1.0 y los flujos de error RN3 y RN4;
  - de modo sin internet (`tests/sin-internet.test.js`): cada archivo de la app está en la caché del service worker;
  - de mutación (`scripts/mutantes.mjs`);
  - en Chromium (`scripts/verificar-navegador.py`).
- Documentación:
  - diagramas UML en `docs/diagramas/`;
  - arquitectura 4+1 en `docs/arquitectura.md`;
  - plan de pruebas con casos, métricas y criterios de entrada y salida en `docs/plan-de-pruebas.md`;
  - uso de IA en `docs/uso-de-ia.md`.
- La versión, visible en «Acerca de».
- `package.json` sin dependencias, con atajos para las pruebas, la cobertura, la mutación y el lint.

### Cambiado

- El veredicto lo calcula siempre el almacén al cerrar (RN1). La pantalla ya no lo entrega.
- `validarBanco` y `validarJustificaciones` divididas en funciones más chicas (complejidad de 10 o menos), sin cambiar sus mensajes.
- Diseño: el neumórfico del prototipo se combina con el rediseño del equipo. Toma sus tintes por estado (la tarjeta de cada criterio se tiñe de verde, rojo o ámbar según su marca) y por contexto (aula, cátedra y RRHH), el código del evaluado en cápsula, el marco como etiqueta y los avisos en ámbar. Conserva el fondo, el relieve, la tipografía y los botones.

### Corregido

- Un código escrito a mano que era un RUT o un celular sin puntos pasaba la validación de «letras y números».
- Un formato de exportación con un nombre heredado de JavaScript (`toString`) daba un error confuso. Ahora dice «formato desconocido».
- Inyección de fórmulas: un texto exportado que empieza con `=`, `+`, `-`, `@`, tabulación o retorno de carro sale con un apóstrofo delante, para que Excel no lo ejecute.

### Ajustes de la validación final con el cliente (2026-12-14)

Ajustes menores de usabilidad y documentación pedidos en la validación final con el cliente. No cambian las reglas de negocio (RN1–RN5), el veredicto ni la exportación; son parte de la 1.1.0, que aún no se etiqueta.

#### Cambiado
- «Marco» pasa a llamarse «Marco de referencia» en la tarjeta de la pregunta, en el campo de «Editar» y «Agregar» y en los avisos.
- La etiqueta del marco de referencia ya no es fija («Marco · dilo en voz alta»): sigue al modo de respuesta que elige el evaluador. «Oral / Voz»: «MARCO DE REFERENCIA · ENÚNCIALO»; «Escrita»: «… · LÉELO»; «Foto / Escaneo»: «… · MUÉSTRALO»; al abrir la sesión: «… · EXPLÍCITO AL EVALUADO» (`js/marco-referencia.js`).
- Texto de los atajos: «Atajos: teclas 1–4 marcan C1–C4 como cumple; 'Shift' + 1–4 marcan no cumple.».
- El service worker pasa a `peh-toolkit-v14` y guarda el módulo nuevo para el uso sin internet.

#### Documentación
- «Acerca de» y el README explican la excepción de red del dictado (RNF-04): «El dictado por voz usa la API de reconocimiento del navegador y requiere conexión; sin internet, la app ofrece escritura manual.».

#### Pruebas
- `tests/marco-referencia.test.js` (7 pruebas) y dos mutantes nuevos: 281 pruebas y 33 de 33 mutantes eliminados.

## [1.0.0] - 2026-12-10

Entrega final del MVP, publicada en GitHub Pages.

### Agregado

- **MVP:**
  - crear sesión por contexto con el código del evaluado;
  - preguntas sugeridas por tipo Lipman, con «Otra», «Editar» y «Agregar»;
  - marcas C1 a C4 con atajos de teclado, micro-guías y veredicto con la regla conjuntiva;
  - criterio fallido;
  - cierre inmutable;
  - historial con filtros;
  - exportación a CSV y JSON;
  - pausar y retomar;
  - importar un banco de preguntas;
  - PWA sin internet;
  - «Acerca de» con la atribución a Fabrizzio Fatoruzzo.
- **Retroalimentación del cliente del 24-11-2026 (tareas 1 a 9):**
  - micro-guía de C3 con los regímenes de contenido y forma;
  - cierre a prueba de doble toque;
  - fechas con la hora local y su desfase;
  - código del evaluado generado solo, con «Copiar»;
  - textos de clasificación de datos, RN7 y pausas;
  - sesiones sin cerrar con lo que les falta;
  - causa opcional del 0;
  - «No evaluable»;
  - marco de la pregunta.
- Respuesta táctil con resortes (Liquid Glass) sin cambiar el diseño neumórfico.
- Ícono para iPhone.

Las versiones de prueba anteriores (beta del 22-11-2026 y versión congelada del 29-11-2026) no llevaban número.

[1.1.0]: https://github.com/ktacossio/peh-toolkit-final/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/ktacossio/peh-toolkit-final/releases/tag/v1.0.0
