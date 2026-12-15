# PEH Toolkit: instrucciones del proyecto

## Qué es
App web (MVP) que asiste a quien evalúa una defensa oral o una entrevista técnica. Sugiere preguntas de fricción cognitiva (metodología Lipman), registra los criterios C1 a C4 con 1 o 0 y calcula el veredicto `PEH = C1 ∧ C2 ∧ C3 ∧ C4`, mostrando qué criterio falló.

- Ramo: Ingeniería de Software, Universidad Alberto Hurtado, 2026.
- Cliente y autor del protocolo: Fabrizzio Fatoruzzo.
- Equipo: Vicente Álvarez, Katalina Cossio, Marving Ponce y Renzo Rodríguez.
- Fuente de verdad de los requisitos: `docs/Hito2_SRS_PEH_Toolkit_v2.1.pdf` (RF, RNF, RN, casos de uso, historias de usuario, modelo de datos y prototipo).
- Plan y fechas: `docs/Plan_de_trabajo_PEH_Toolkit.xlsx`. Entrega final: 10 de diciembre de 2026.

## Reglas que no se rompen
1. **Sin IA para juzgar.** Ningún modelo, API de IA ni heurística decide C1 a C4. Los valores los ingresa la persona que evalúa (RN2, RNF-04). Las «Señales de la respuesta» (`js/recomendacion-respuesta.js`) solo describen rasgos observables del texto: nunca proponen 1 o 0, no marcan los botones ni tocan el veredicto.
2. **Regla conjuntiva.** PEH vale 1 solo si los cuatro criterios valen 1. Sin promedios ni puntajes parciales (RN1).
3. **«Sin evaluar» no es 0.** Mientras un criterio no tenga valor, no se calcula el veredicto y «Cerrar sesión» queda deshabilitado, indicando cuál falta (RN3).
4. **Sesión cerrada, sesión inmutable.** Las marcas se corrigen solo mientras la sesión está abierta (RN4).
5. **Identificación mínima.** El evaluado se identifica solo con un código alfanumérico; nunca nombre, RUT ni contacto (RN5, RNF-11). Desde la 1.1.0 (ampliación de alcance, RF-14), la sesión puede guardar el texto de su respuesta: RN5 se aplica también a ese texto, que no se guarda si parece contener un RUT, un correo o un teléfono. Nunca se guardan la foto ni el audio.
6. **Todo local y sin internet.** Los datos viven en el navegador; ninguna llamada de red durante una sesión (RNF-04, RNF-08). Única excepción aprobada: el dictado de RF-14 usa la Web Speech API del navegador, que en Chrome y Edge transcribe en los servidores del fabricante; la interfaz lo advierte. Segunda excepción: el OCR de RF-14 (Tesseract.js v5, español) se carga bajo demanda, al primer «Extraer texto»: desde `vendor/tesseract/` si el servidor lo instaló y, si no, desde el CDN jsDelivr, con el modelo de español desde tessdata. Solo se descargan el programa y el modelo; la foto nunca sale del dispositivo. Sin conexión, avisa y se escribe a mano. Ningún otro recurso puede venir de un CDN.
7. **Licencia MIT con atribución.** Archivo `LICENSE` (MIT). El `README.md` y la pantalla «Acerca de» citan a Fabrizzio Fatoruzzo como autor del marco teórico y del protocolo original (RNF-05). Esto lo pidió el cliente como condición.
8. **Fuera de alcance:** detección de IA o plagio, cuentas y login, integración con LMS, guardar audio o video, biometría e Índice de Dependencia. La respuesta oral se transcribe a texto (RF-14), pero el audio no se graba ni se guarda.

## Tecnología
- Avisos y confirmaciones con los diálogos de la app (`js/dialogo.js`: `confirmarAccion` y `avisar`, con promesas). Nunca `window.alert` ni `window.confirm`.
- HTML, CSS y JavaScript con módulos ES. Sin framework ni paso de build.
- Datos en IndexedDB (respaldo: `localStorage`, luego memoria), siempre a través de `js/almacen.js`. La implementación la elige `js/almacenamiento/elegir.js` al abrir la app; `almacen.js` solo conoce la interfaz getItem/setItem/removeItem. Antes de mostrar algo como guardado de forma definitiva (el cierre), esperar `confirmarGuardado()`.
- Patrones con propósito, no decorativos: State (`estados-sesion.js`), Adapter y Singleton (`almacenamiento/`), Facade (`servicio-evaluacion.js`) y Strategy (`FORMATOS_EXPORTACION`). Las pantallas cierran y calculan el veredicto solo a través de la fachada.
- PWA instalable en Android e iOS: `manifest.json`, `icons/` (PNG de 192 y 512, «any maskable») y `sw.js` (primero la red, si falla la caché; `skipWaiting` y `clients.claim`). `js/actualizacion.js` registra `sw.js`, busca versiones nuevas al cargar y al volver a la app, y recarga cuando cambia el controlador. Todo con rutas relativas (`./`), para servir en la raíz o en una subruta. Cada archivo nuevo va a `ARCHIVOS` de `sw.js`, subiendo su `VERSION`.
- Pruebas con `node --test` (Node 18 o superior), sin dependencias. Por eso `js/motor.js` no toca el DOM.
- Publicación en GitHub Pages desde la rama `main`.

## Estructura
```
peh-toolkit/
├── index.html
├── css/estilos.css
├── js/
│   ├── app.js            navegación entre pantallas
│   ├── motor.js          cálculo del veredicto (función pura)
│   ├── almacen.js        guardar y leer sesiones
│   ├── almacenamiento/   IndexedDB (adaptador con caché, conexión única), memoria y elección
│   ├── estados-sesion.js ciclo de vida de la sesión (patrón State)
│   ├── servicio-evaluacion.js  veredicto y cierre para las pantallas (patrón Facade)
│   ├── privacidad.js     detecta RUT, teléfonos y correos (RN5)
│   ├── banco.js          cargar preguntas, micro-guías y catálogo de justificaciones
│   ├── exportar.js       CSV y JSON
│   ├── fechas.js         hora local con su desfase (función pura)
│   ├── codigo.js         código del evaluado al azar, sin repetir, y «Copiar»
│   ├── fisica.js         resorte amortiguado (función pura)
│   ├── tactil.js         respuesta táctil con resortes (Liquid Glass)
│   ├── historial-preguntas.js  «Anterior» y «Siguiente» de la pregunta sugerida
│   ├── dialogo.js        diálogos de la app (confirmarAccion y avisar)
│   ├── recomendacion-respuesta.js  señales observables de la respuesta (nunca 1 ni 0)
│   ├── actualizacion.js  registro de sw.js y recarga tras un despliegue
│   └── pantallas/        crear-sesion.js, sesion.js, resultado.js, historial.js, acerca.js, banco-preguntas.js
├── data/banco.json       preguntas por contexto y tipo Lipman
├── data/microguias.json  condiciones de 1 y 0 por criterio
├── data/justificaciones.json  causas de un 0 por criterio (catálogo con versión)
├── icons/                icon-192.png e icon-512.png (PWA e iPhone) e icono.svg (pestaña)
├── tests/                *.test.js (node --test), incluidos estados, almacenamiento y privacidad
├── scripts/              smoke.mjs, mutantes.mjs y verificar-navegador.py
├── deploy/nginx.conf     Nginx del contenedor (Dockerfile, compose.yaml)
├── manifest.json
├── sw.js
├── docs/                 ERS y plan (no se publican en la app)
├── PROGRESO.md           lo hecho, lo pendiente y el siguiente paso
├── LICENSE
└── README.md
```

## Contrato del motor
```js
// valores: { C1: 1 | 0 | null, C2: …, C3: …, C4: … }   null = sin evaluar
calcularVeredicto(valores)
// → { completo: boolean, faltan: string[], peh: 1 | 0 | null, fallidos: string[] }
```
- Si falta algún criterio: `completo = false`, `peh = null`, `fallidos = []` y `faltan` lista los criterios en null.
- Las pruebas cubren las 16 combinaciones de 1 y 0 y los casos con null.

## Datos
- **Sesión:** `{ id, codigoEvaluado, contexto: 'aula' | 'catedra' | 'rrhh', estado: 'abierta' | 'pausada' | 'cerrada', fechaInicio, fechaCierre, marcas: { C1, C2, C3, C4 }, peh, criteriosFallidos, justificaciones: { C1, C2, C3, C4 }, versionCatalogo }`
- **Justificación (en pantalla, «causa del 0»):** código de la lista `incumplimiento` de `data/justificaciones.json`, como `C3-I01` (punto 2.1, paso 4). Solo con el criterio en 0, es opcional, marcar 1 la borra y al cerrar queda fija (RN4). `versionCatalogo` es la versión del catálogo de donde viene, y queda vacía si no hay causas. Las sesiones guardadas antes no tienen estos dos campos.
- **No evaluable (punto 2.1, pasos 1 a 3):** el mismo campo `justificaciones` guarda un código de la lista `noEvaluable`, como `C3-N05`, con el criterio en `null`. No es un 0: el veredicto sigue pendiente (RN3) hasta reinterrogar o derivar. La letra del código dice cuál es: una causa `I` va solo con 0 y una `N` solo sin marca, y `guardarMarca` borra la que ya no corresponde. Por eso marcar 1 o 0 reemplaza la causa `N`, y una sesión cerrada nunca lleva códigos `N` (pregunta 3 al cliente, pendiente).
- **Catálogo de justificaciones:** `{ version, criterios: { C1: { incumplimiento: [{ codigo, texto, detalle? }], noEvaluable: [...] }, ... } }`. Los códigos son estables: nunca cambian de significado ni se reutilizan. La lista `incumplimiento` es la de un 0 y la `noEvaluable`, la de «No evaluable».
- **Plantilla de pregunta:** `{ id, contexto, tipo: 'proceso' | 'contrafactual' | 'justificacion' | 'clarificacion', texto, marco?, activa }`
- **Marco (punto 2.3):** el autor, la disciplina, el currículo, la postura o el código al que se acota la pregunta, escrito como se dice en voz alta («para Hegel»). Es opcional (hasta 200 caracteres), pero sin él no se puede resolver C3: la app avisa sin bloquear al importar, editar o agregar. `marcoDe` (en `js/banco.js`) lo da recortado o null, y `validarBanco` lo conserva y omite el campo si no hay marco.
- Una pregunta editada o agregada durante la sesión no se guarda en el banco (RN7).

## Exportación
- CSV en UTF-8 con BOM y separador `;` (abre directo en Excel con configuración chilena). Una fila por sesión: `id_sesion; codigo_evaluado; contexto; fecha_inicio; fecha_cierre; c1; c2; c3; c4; peh; criterios_fallidos; justificaciones; version_catalogo`. En `justificaciones` solo viajan códigos del catálogo, nunca texto libre (RNF-11).
- Fechas en ISO 8601 con la hora local y su desfase, por ejemplo `2026-12-01T10:15:30-03:00` (`js/fechas.js`). Las sesiones guardadas con versiones anteriores conservan su fecha en UTC («Z»). JSON con los mismos campos.
- El orden de las columnas es fijo: las columnas nuevas van al final.
- El diccionario de datos está en el `README.md`. El intervalo `fecha_inicio` → `fecha_cierre` incluye las pausas: no mide la duración de la evaluación (punto 2.6 c).

## Pantallas
Base visual: el prototipo de Claude Design del equipo, versión móvil (Neumorphism). No se cambia su aspecto en reposo (colores, tipografía, espaciados, bordes ni sombras).
Comportamiento: respuesta táctil inspirada en Liquid Glass (`js/tactil.js` con los resortes de `js/fisica.js`): compresión y rebote al tocar, brillo que sigue el dedo, «gota» al elegir y entrada escalonada. Solo actúa mientras algo se mueve y respeta «reducir movimiento». Hoy está en «Crear sesión»; para otro botón basta `superficieTactil(elemento)`.
1. **Crear sesión:** contexto (aula escolar, cátedra universitaria, entrevista técnica de RRHH) y código del evaluado. El código se genera solo al elegir el contexto: 4 caracteres de un alfabeto sin I, L, O, U, 0 ni 1, que nunca repiten uno guardado en el dispositivo (`js/codigo.js`, punto 2.4 del cliente). «Otro código» lo cambia y se puede escribir uno a mano. Si uno escrito a mano ya existe, se muestra un aviso sin bloquear (pendiente de confirmar con el cliente). También lista las sesiones sin cerrar (en pausa, o abiertas que no están en curso) con código, contexto, fecha, los criterios que faltan y la causa de cada criterio «no evaluable», para retomarlas con un toque (punto 2.1, pasos 3 y 7).
2. **Sesión:** el código destacado con «Copiar» y el recordatorio de anotarlo en la pauta; pregunta sugerida con su marco de referencia destacado debajo (etiqueta según el modo de respuesta: «Marco de referencia · enúncialo / léelo / muéstralo», o «· explícito al evaluado» al abrir; solo si tiene) y con «‹ Anterior», «Editar», «Agregar» y «Siguiente ›» (historial de las vistas; «Anterior» apagado en la primera) (con campo «Marco de referencia», ayuda con el ejemplo de Hegel y un aviso, que no bloquea, si queda vacío); C1 a C4 con botones 1 y 0 y un botón «?» para la micro-guía; al marcar 0, la lista opcional de causas dentro de la misma tarjeta (un toque elige una y deja visible solo esa; tocarla otra vez la quita); «No evaluable» al final de la micro-guía, para no cambiar la tarjeta en reposo: abre la lista de «evidencia insuficiente» y, al elegir una causa, el criterio queda sin evaluar con el aviso del cliente («Este criterio no queda registrado como incumplimiento…»); estado del veredicto («Veredicto pendiente. Falta: C3 (no evaluable).»); «Pausar» y «Cerrar sesión».
3. **Resultado:** el código destacado con «Copiar» (punto 2.5), veredicto, criterio o criterios fallidos con su causa (si se eligió) y su micro-guía, las cuatro marcas, «Exportar CSV», «Exportar JSON» y «Nueva sesión».
4. **Historial:** sesiones cerradas con filtros por fecha, contexto y código; exportar.
5. **Acerca de:** qué es la app, autor del protocolo (Fabrizzio Fatoruzzo), clasificación de los datos (texto del cliente, punto 2.7, también en el README), equipo, licencia MIT. Ningún texto afirma fechas de vigencia de la Ley 21.719.
6. **Banco de preguntas:** banco en uso con su resumen por contexto y tipo, importar un JSON con el formato de `data/banco.json` (avisa en una línea qué preguntas activas no tienen marco), descargar el banco en uso y volver al incluido (RF-13).

Nombres de los criterios: C1 Apropiación del Lenguaje · C2 Reconstrucción Lógica · C3 Adecuación Disciplinar · C4 Responsabilidad Agéntica.

## Micro-guías (en `data/microguias.json`; el cliente puede ajustarlas)
C1, C2 y C4 vienen de la presentación del Hito 1:

| Criterio | Vale 1 | Vale 0 |
|---|---|---|
| C1 | Traduce los conceptos a palabras propias. | Repite mecánicamente la formulación recibida. |
| C2 | Explica causalmente premisas y conclusiones. | Exhibe saltos lógicos ciegos entre ambas. |
| C4 | Defiende su producto y asume autoría y límites. | Evade la responsabilidad delegando en la IA. |

C3 la ajustó el cliente el 24-11-2026 (retroalimentación, punto 2.2), porque el PEH distingue dos regímenes (nota 4, p. 18). Muestra una pregunta guía («¿Lo evaluado es un hecho, procedimiento o concepto con respuesta aceptada, o una argumentación?») y dos condiciones:
- **Contenido:** se cumple si la explicación coincide, con otras palabras, con lo aceptado por la disciplina o el currículo enseñado.
- **Forma:** no se busca consenso sobre la opinión; se cumple si las premisas sostienen la conclusión y la postura resiste objeciones.

C3 tiene además una «Versión ampliada» que se abre con un toque. Se armó con el texto del mismo documento del cliente y está pendiente de su validación.

## Banco de preguntas
Katalina y Renzo redactan el banco (36 preguntas: 3 contextos × 4 tipos × 3), cada pregunta con su marco, y Fabrizzio lo valida. Mientras no esté listo, usa pocas preguntas marcadas como ejemplo en `data/banco.json`, con el mismo formato. Los marcos de esos ejemplos los escribió el equipo: son genéricos y dicen qué nombrar.

Aclaración de RN7 (cliente, punto 2.3): las preguntas no ponderan en el veredicto, pero condicionan la validez del juicio; una pregunta sin marco acotado no permite resolver C3.

## Calidad mínima
- Móvil primero desde 360 px de ancho, sin desplazamiento horizontal (RNF-10).
- Botones de al menos 44 × 44 px; los cuatro criterios se marcan con cuatro toques (RNF-13).
- Atajos de teclado para C1 a C4 y para cerrar; el estado no se indica solo con color (RNF-14).
- Veredicto en menos de 100 ms (RNF-01). Cada marca se guarda al instante y sobrevive a recargar la página (RNF-08).

## Orden de trabajo
1. **9 al 15 de noviembre:** estructura del repositorio y LICENSE, motor con pruebas, crear sesión, pantalla de sesión, guardado local.
2. **16 al 22 de noviembre:** preguntas sugeridas, editar y agregar, micro-guías, cerrar sesión, historial, exportar, PWA, «Acerca de» y beta publicada.
3. **23 al 29 de noviembre:** correcciones, pausar y retomar (si hay tiempo), importar banco (si hay tiempo), README final. Versión 1.0 congelada el 29.

## Cómo trabajar
- Avanza en pasos pequeños: una función a la vez, con su prueba, y espera el visto bueno antes de seguir.
- Después de cada paso explica en palabras simples qué hiciste y por qué. El equipo tiene que poder defender el código en la presentación final.
- No agregues dependencias ni funciones fuera de alcance sin preguntar.
- Código, comentarios y textos de la app en español.
- Al cerrar cada sesión de trabajo, actualiza `PROGRESO.md` con lo hecho, lo pendiente y el siguiente paso.
