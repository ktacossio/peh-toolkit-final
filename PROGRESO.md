# Progreso del PEH Toolkit

Última actualización: 12 de diciembre de 2026.

## Hecho

- Estructura del repositorio según CLAUDE.md, con esqueletos comentados de cada módulo.
- `LICENSE` (MIT, 2026, equipo PEH Toolkit) y `README.md` con la atribución a Fabrizzio Fatoruzzo (RNF-05).
- Repositorio público en GitHub: <https://github.com/ktacossio/peh-toolkit-final>.
- `js/motor.js`: `calcularVeredicto` según el contrato (regla conjuntiva RN1, «sin evaluar» RN3, validación de valores).
- `tests/motor.test.js`: 10 pruebas que pasan (16 combinaciones de 1/0, casos con null/undefined, determinismo, valores inválidos). Correr con `node --test tests/motor.test.js`.
- `index.html` + `js/app.js`: pantalla «Crear sesión» (contexto + código del evaluado) funcionando en el navegador, verificada a 360–375 px.
- `js/almacen.js`: sesiones en `localStorage` (crear, marcar, cerrar, descartar), con 10 pruebas propias. Las sesiones cerradas son inmutables (RN4) y los datos corruptos no rompen la lectura.
- Pantalla de sesión (`js/pantallas/sesion.js`): marcas C1–C4 con botones 1/0 (corregibles, RF-05), estado por texto además de color (RNF-14), atajos de teclado 1–4, Shift+1–4 y C para cerrar, estado del veredicto («Falta: C4», RN3) y «Cerrar sesión» deshabilitado mientras falte un criterio. Cada marca se guarda al instante y sobrevive a recargar la página (RNF-08, verificado en el navegador).
- Cierre de sesión (CU-07): confirmación «no se podrá modificar», veredicto calculado con el motor, registro inmutable guardado.
- Pregunta sugerida en la sesión (RF-02, RF-03): preguntas del contexto desde `data/banco.json`, «‹ Anterior» y «Siguiente ›» recorren las vistas (antes «Otra»), «Editar» y «Agregar» usan la pregunta solo en esa sesión sin tocar el banco (RN7) ni las marcas (verificado: editar con C1 marcado conserva la marca).
- Micro-guías en la sesión (RF-06, CU-05): botón «?» en cada criterio que abre las condiciones de 1 y 0 dentro de la misma tarjeta, sin tapar los botones de marca; se puede marcar con el panel abierto (verificado en el navegador).
- Exportación (RF-11): `js/exportar.js` genera CSV (UTF-8 con BOM, separador «;», fechas ISO 8601, una fila por sesión con los campos de la tabla 1) y JSON con los mismos campos; 5 pruebas propias. Botones habilitados en la pantalla de resultado (verificado en el navegador con una sesión real).
- Historial (RF-10): pantalla con las sesiones cerradas (más recientes primero), filtros por rango de fechas de cierre, contexto y código (parcial, sin distinguir mayúsculas) y exportación de lo filtrado a CSV/JSON. El filtro es una función pura en `almacen.js` con 5 pruebas. Verificado en el navegador a 375 px, sin desplazamiento horizontal.
- Pantalla de resultado (`js/pantallas/resultado.js`): veredicto PEH, criterio(s) fallido(s) con su micro-guía cargada desde `data/microguias.json` (CU-09), las cuatro marcas y «Nueva sesión». Verificada en el navegador: cerrar con C3=0 muestra «Falló: C3» con la micro-guía, y al recargar la app vuelve a «Crear sesión» con el registro cerrado intacto.
- Pantalla «Acerca de» (RNF-05): qué es la app, autoría del protocolo (Fabrizzio Fatoruzzo), equipo, licencia MIT y enlace al código fuente. Contenido estático en `index.html`; `js/pantallas/acerca.js` solo conecta el botón de volver. Verificada en el navegador a 375 px, sin desplazamiento horizontal.
- `data/banco.json` con 12 preguntas de ejemplo y `data/microguias.json` con las micro-guías del Hito 1.
- GitHub Pages activado desde `main`: <https://ktacossio.github.io/peh-toolkit-final/>.
- Pausar y retomar (Could del plan, adelantado): «Pausar» en la pantalla de sesión guarda la sesión tal como va (sin confirmación, porque es reversible); la pantalla «Crear sesión» lista las sesiones en pausa con código, contexto, fecha de inicio y cuántos criterios llevan marcados, con «Retomar» y «Descartar» (este sí confirma). Al recargar, una sesión pausada no se retoma sola. El botón provisional «Descartar» de la pantalla de sesión se eliminó. En `almacen.js`: `pausarSesion` y `retomarSesion` con 5 pruebas nuevas (35 en total); las marcas solo se corrigen con la sesión abierta.
- PWA (RNF-06, RNF-08): `service-worker.js` implementado y registrado desde `app.js`. Estrategia «primero la red, si falla la caché»: con internet la app siempre está al día; sin internet funciona completa con la última versión descargada. Ícono en `iconos/icono.svg` y manifest con ícono para poder instalarla. Verificado en el navegador: con el servidor apagado la app carga entera y se puede crear una sesión.

- Tipo Lipman opcional al agregar una pregunta (CU-03, flujo 1a): selector con los cuatro tipos; al editar, la pregunta conserva su tipo. Verificado en el navegador.
- Almacenamiento lleno o bloqueado (CU-07, flujo 6a): `almacen.js` lanza `ErrorAlmacenamiento` y nunca deja una sesión a medias. Si el cierre no se puede guardar, la sesión sigue abierta y se ofrece descargar un respaldo JSON con las marcas y el veredicto. Crear, marcar, pausar, retomar y descartar avisan en vez de romperse. 4 pruebas nuevas con un almacenamiento que simula estar lleno.
- Advertencia de respaldo (ERS, sección 2.5): resultado e historial avisan que borrar los datos del navegador pierde las sesiones no exportadas.
- Importar banco de preguntas (RF-13, Could adelantado): pantalla «Banco de preguntas» con el banco en uso y su resumen por contexto y tipo, importar un JSON con el formato de `data/banco.json` (se revisa pregunta por pregunta y se explican los errores), descargar el banco en uso como plantilla y volver al incluido. El banco importado vive solo en el dispositivo. 10 pruebas nuevas en `tests/banco.test.js` (49 en total). Verificado en el navegador, incluido que el texto del archivo nunca se interpreta como HTML.
- El 18 de noviembre se probó un rediseño visual con vidrio translúcido. El 19 se deshizo con `git revert`: el equipo mantiene el diseño neumórfico del prototipo, y lo que se buscaba de Liquid Glass era el comportamiento táctil. Las funciones de esos días se mantienen, con reglas CSS del mismo estilo para sus elementos nuevos.
- «Acerca de» corregido: decía «Evaluación de Explicabilidad Humana»; ahora dice «PEH (Protocolo de Explicabilidad Humana)».
- README actualizado: funciones, cómo probar la app con `python -m http.server` y formato para importar el banco.
- Resorte amortiguado (`js/fisica.js`): función pura con la ecuación del oscilador amortiguado, rigidez 420 y amortiguación 25 (rebote de 7 % del recorrido, se asienta en 0,37 s). Guarda la velocidad, así que se puede interrumpir sin saltos. 7 pruebas en `tests/fisica.test.js` (56 en total).
- Respuesta táctil inspirada en Liquid Glass en «Nueva sesión» (`js/tactil.js`). Las tarjetas de contexto se comprimen a 0,975 con la sombra más cercana y rebotan al soltar. Un brillo especular sigue el dedo detrás del texto. Al elegir un contexto hay «gota» en el radio y brillo en el borde. El contorno de foco del campo de código se cierra con un resorte y el campo responde levemente al escribir. «Crear sesión» se presiona más hondo (0,96). Al entrar, la pantalla aparece escalonada (40 ms, 8 px). Hay vibración corta en Android.
- Verificado en el navegador:
  - En reposo, los 25 elementos de la pantalla tienen las mismas cajas y estilos calculados que antes.
  - Al terminar cada animación no queda ningún estilo en línea, y una interrupción rápida no produce saltos (máximo 0,004 entre cuadros).
  - Con «reducir movimiento» activado (el navegador integrado lo trae así) no se anima nada y todo sigue funcionando.
- Retroalimentación del cliente (24 de noviembre): se analizó punto por punto contra el código y la ERS. El plan quedó en `docs/tareas-retroalimentacion-cliente.md`: 12 tareas en orden, lo que ya estaba resuelto y las preguntas para el cliente. Nada de lo pedido condiciona el Hito 3.
- Tarea 1 (punto 2.2): la micro-guía de C3 ya no habla de «consenso de la disciplina» a secas. Muestra la pregunta guía y los dos regímenes del PEH: **contenido** (coincide con lo aceptado por la disciplina o el currículo) y **forma** (las premisas sostienen la conclusión y la postura resiste objeciones). Detalles:
  - «Versión ampliada» se abre con un toque, en la sesión y en el resultado. Usa `<details>`, que ya funciona con teclado y lector de pantalla. Su texto se armó con el documento del cliente y está pendiente de su validación.
  - `data/microguias.json` ahora guarda cada micro-guía como párrafos con etiqueta opcional, así el cliente puede cambiar su estructura sin tocar código. C1, C2 y C4 se ven igual que antes.
  - El texto se inserta con `textContent`, nunca como HTML.
  - 4 pruebas nuevas en `tests/banco.test.js` (60 en total).
  - Verificado en el navegador a 360 px: sin desplazamiento horizontal, la fila «Versión ampliada» mide 44 px de alto y no hay errores en la consola.
- Tarea 2 (punto 2.6 a): cierre a prueba de doble toque.
  - Antes del cambio se reprodujo el problema: un segundo toque en «Cerrar sesión» dejaba un error en la consola. Nunca creó un segundo registro, porque el cierre actualiza el mismo registro y el almacén rechaza cerrar dos veces.
  - Ahora `intentarCerrar` no hace nada si la sesión ya se cerró, y el botón se deshabilita apenas se confirma. Si el navegador no deja guardar, el botón se vuelve a habilitar para reintentar.
  - Prueba nueva en `tests/almacen.test.js`: un segundo cierre, con otros datos, se rechaza y deja un solo registro sin cambios (61 en total). Se comprobó que la prueba falla si se quita la guarda del almacén.
  - Verificado en el navegador: el doble toque no deja errores y queda un solo registro; una sesión nueva vuelve a habilitar el botón al marcar los cuatro criterios; con el almacenamiento lleno, la sesión sigue abierta y el botón habilitado.
- Tarea 3 (punto 2.6 b): fechas con la hora local y su desfase.
  - Las sesiones nuevas guardan sus fechas como `2026-11-25T17:24:03-03:00` (antes, `2026-11-25T20:24:03.000Z`). Es el mismo instante, pero el CSV y el JSON muestran la hora que vio quien evaluaba. Lo mismo para la fecha del banco importado y la del respaldo.
  - `js/fechas.js` (nuevo, funciones puras): `fechaHoraLocal`, `diaLocal` y `compararFechas`. El service worker lo guarda para funcionar sin internet (versión v3).
  - Error corregido: el nombre del archivo exportado tomaba el día en UTC, y una sesión cerrada desde las 21:00 salía con el día siguiente. Pasaba en el resultado y en el historial.
  - El historial ordena por instante y no por texto, porque conviven fechas viejas con «Z» y nuevas con desfase.
  - Las sesiones guardadas antes del cambio conservan su fecha con «Z»: se muestran, filtran y ordenan bien, y se exportan tal cual (es el mismo instante).
  - Una prueba fija el orden de las columnas de la tabla 1; las nuevas irán al final, como pidió el cliente.
  - 10 pruebas nuevas (71 en total). No dependen de la zona horaria del computador: pasan con la de Chile, UTC, India, Kiribati (UTC+14) y Samoa Americana (UTC−11). Se comprobó que detectan cuatro errores introducidos a propósito.
  - Verificado en el navegador: crear, cerrar y exportar guardan `-03:00`; la pantalla muestra la hora local; una sesión de las 22:30 se exporta con el día correcto; el historial ordena bien una mezcla de fechas viejas y nuevas, y el filtro por día las incluye; el respaldo con almacenamiento lleno también usa la hora local.
- Tarea 4 (puntos 2.4 y 2.5): código del evaluado generado solo.
  - Al elegir el contexto, el campo se llena con un código de 4 caracteres (por ejemplo, `T8SG`): crear una sesión toma dos toques. «Otro código» lo cambia y se puede seguir escribiendo uno a mano. Cambiar de contexto no pisa un código ya escrito o generado.
  - `js/codigo.js` (nuevo): `generarCodigo` usa un alfabeto de 30 símbolos sin I, L, O, U, 0 ni 1 (810.000 códigos) y `crypto.getRandomValues`, que funciona sin internet. Nunca repite un código guardado en el dispositivo: `codigosUsados` (en `js/almacen.js`) reúne los de las sesiones abiertas, pausadas y cerradas. El service worker lo guarda para funcionar sin internet (versión v4).
  - Un código escrito a mano que ya existe muestra un aviso, sin bloquear, porque la misma persona puede tener varias sesiones (figura 5 de la ERS). Es lo que propusimos; falta que el cliente lo confirme (pregunta 1 del plan).
  - En la sesión y en el resultado, el código va destacado en una tarjeta con «Copiar» y el recordatorio de anotarlo en la pauta, porque la app guarda solo el código, no a quién corresponde. Como la tarjeta ya lo muestra, el subtítulo no lo repite.
  - Corrección de paso: al cambiar de pantalla, la nueva empieza arriba (`js/app.js`). Antes heredaba el desplazamiento de la anterior y, al cerrar la sesión, la tarjeta del código quedaba fuera de la vista.
  - 9 pruebas nuevas (80 en total): 8 en `tests/codigo.test.js` y 1 en `tests/almacen.test.js`. Se comprobó que detectan siete errores introducidos a propósito, entre ellos no revisar los códigos usados y un índice corrido en uno.
  - Verificado en el navegador a 360 px: dos toques crean la sesión, «Otro código» cambia el código, el aviso aparece con un código repetido y desaparece con «Otro código», el resultado se abre arriba con la tarjeta a la vista, y no hay desplazamiento horizontal ni errores en la consola. El panel integrado bloquea el portapapeles: ahí «Copiar» muestra «No se pudo copiar», y el caso exitoso se probó con un portapapeles simulado.
- Tarea 5 (puntos 2.7, 2.3 y 2.6 c): textos, sin cambios en la lógica.
  - «Clasificación de los datos»: el texto del cliente va en el README y en «Acerca de», en cuatro párrafos y sin afirmar fechas de vigencia de la Ley 21.719. Se dejó fuera su frase sobre la etiqueta contextual, porque esa función todavía no existe; se agrega con la tarea 10.
  - README: la aclaración de RN7 («las preguntas no ponderan en el veredicto, pero condicionan la validez del juicio: una pregunta sin marco acotado no permite resolver C3»), con el ejemplo de Hegel del PEH.
  - README: diccionario de datos de la exportación (tabla 1) con el formato de cada campo. Destaca que el intervalo `fecha_inicio` → `fecha_cierre` incluye las pausas y no mide la duración de la evaluación. También explica las fechas viejas con «Z», que un código escrito a mano puede repetirse y que una sesión se identifica sin ambigüedad por `id_sesion`, también al juntar exportaciones de varios dispositivos.
  - Verificado en el navegador a 360 px: «Acerca de» sin desplazamiento horizontal ni errores en la consola.
- Tarea 6 (punto 2.1, paso 7): sesiones retomables que dicen qué les falta.
  - «Crear sesión» lista las «Sesiones sin cerrar», cada una con código, contexto, estado («En pausa» o «Abierta»), fecha de inicio y lo que le falta («Faltan: C3, C4», «Falta: C4» o «Lista para cerrar»). Antes decía «2 de 4 criterios marcados». Lo que falta sale del mismo cálculo del motor que usa la pantalla de sesión, así ambas dicen siempre lo mismo.
  - Resguardo: también aparecen las sesiones abiertas que no están en curso. Hoy solo quedan así si se crean dos sesiones desde pestañas distintas, y antes quedaban inaccesibles. `listarRetomables` (nueva, en `js/almacen.js`) las reúne, y `retomarSesion` ahora acepta una abierta además de una pausada; una cerrada sigue sin poder retomarse (RN4).
  - 2 pruebas nuevas en `tests/almacen.test.js` (82 en total) y 2 ajustadas al nuevo comportamiento de `retomarSesion`. Se comprobó que detectan cuatro errores introducidos a propósito.
  - Verificado en el navegador a 360 px: después de recargar, la lista muestra las pausadas y la abierta «olvidada» con lo que les falta; un toque en «Retomar» abre la sesión con sus marcas; «Descartar» la quita. Sin desplazamiento horizontal ni errores en la consola.
- Tarea 7 (punto 2.1, pasos 4 y 6): causa opcional al marcar 0.
  - Al marcar 0, aparece dentro de la tarjeta del criterio la lista «Causa del 0 (opcional)» con las causas de «incumplimiento demostrado» del cliente. Un toque elige una y deja visible solo esa, para no empujar los demás criterios (en C3, la lista pasa de 525 a 103 px de alto). Tocarla otra vez la quita y marcar 1 la borra. No es obligatoria: un 0 sin causa se cierra igual.
  - `data/justificaciones.json` (nuevo): el catálogo del cliente, con versión (1) y sus 33 opciones, cada una con un código estable (`C3-I01`). También trae la lista de «no evaluable», que usará la tarea 8. `js/banco.js` lo revisa al cargarlo (`validarJustificaciones`); si tiene errores, la app funciona igual, sin la lista. El service worker lo guarda para funcionar sin internet (versión v5).
  - `js/almacen.js`: `guardarJustificacion` guarda, cambia o quita la causa. Exige la sesión abierta, el criterio en 0 y un código de incumplimiento del mismo criterio; con la sesión cerrada, no se puede cambiar (RN4). Las sesiones guardadas antes de este cambio también la aceptan.
  - El resultado muestra la causa bajo el criterio fallido («Causa: Afirmó algo factualmente falso»). La exportación suma al final `justificaciones` (solo códigos, nunca texto) y `version_catalogo`.
  - En pantalla se dice «causa» y no «justificación», para no confundirla con el tipo Lipman «Justificación» de la pregunta.
  - 12 pruebas nuevas (94 en total) y 4 ajustadas a las columnas nuevas. Se comprobó que detectan trece errores introducidos a propósito.
  - Verificado en el navegador a 360 px: elegir, quitar y cambiar la causa; marcar 1 la borra; al recargar se ve la elegida; un 0 sin causa no impide cerrar; la causa aparece en el resultado y en la exportación CSV y JSON (con la descarga simulada); una sesión en pausa de la versión anterior también acepta causas; y sin el archivo del catálogo la sesión sigue funcionando, sin la lista. Sin desplazamiento horizontal, con botones de 44 px o más y sin errores en la consola, salvo el 404 esperado de esa última prueba.
- Tarea 8 (punto 2.1, pasos 1 a 3): «No evaluable».
  - Al final de la micro-guía de cada criterio («?») hay un botón «No evaluable» que abre la lista de «evidencia insuficiente» del catálogo. Va ahí para no cambiar la tarjeta en reposo, y una línea de ayuda bajo el veredicto dice dónde encontrarlo. Abrir la lista no cambia nada, y «Cancelar» la cierra.
  - Al elegir una causa, el criterio queda (o vuelve a quedar) sin evaluar y aparece el aviso del cliente: «Este criterio no queda registrado como incumplimiento…». El veredicto sigue pendiente («Falta: C3 (no evaluable)») y la sesión no se puede cerrar (RN3). Tocar la causa otra vez la quita.
  - Si después de reinterrogar se marca 1 o 0, esa marca reemplaza la causa. Por eso una sesión cerrada nunca lleva causas de «no evaluable» y la exportación no cambia. Si el cliente quiere conservar ese antecedente (pregunta 3), habría que agregar un campo.
  - «Sesiones sin cerrar» muestra la causa de cada criterio «no evaluable» («C3 no evaluable: El evaluador carece de competencia disciplinar para juzgar C3»), para saber al retomar si hay que reinterrogar o derivar.
  - `js/almacen.js`: `guardarNoEvaluable` y `causaNoEvaluable` (nuevas). La causa va en el mismo campo `justificaciones`: la letra del código dice si es de un 0 (`I`) o de «no evaluable» (`N`), y `guardarMarca` borra la que ya no corresponde a la marca. El motor no cambió.
  - Si el catálogo no carga, «No evaluable» no aparece y la lista de sesiones muestra el código en vez del texto. Marcar sigue funcionando.
  - 7 pruebas nuevas en `tests/almacen.test.js` (101 en total). Se comprobó que detectan trece errores introducidos a propósito.
  - Verificado en el navegador a 360 px:
    - abrir la lista, cancelar (el foco vuelve al «?»), elegir la causa y quitarla, con el aviso;
    - recargar, pausar y retomar sin perder la causa;
    - «No evaluable» sobre un 0 con su causa, y marcar 1 o 0 después;
    - el recorrido completo: «no evaluable», volver a preguntar, 0 con su causa de incumplimiento, cerrar, resultado y exportación;
    - sin el archivo del catálogo.
  - En reposo, la tarjeta de cada criterio no cambia, porque lo nuevo está oculto. Lo único nuevo a la vista es la línea de ayuda. No hay desplazamiento horizontal ni errores en la consola, salvo el 404 esperado de la prueba sin catálogo.
- Tarea 9 (punto 2.3): marco de la pregunta.
  - Cada pregunta del banco puede traer un `marco`: el autor, la disciplina, el currículo, la postura o el código al que se acota, escrito como se dice en voz alta («para Hegel»). Es opcional, pero sin él no se puede resolver C3.
  - En la sesión, el marco va destacado bajo la pregunta, con la etiqueta «Marco · dilo en voz alta». Si la pregunta no tiene marco, la tarjeta se ve como antes.
  - «Editar» trae el marco de la pregunta, para cambiarlo por el concreto, y «Agregar» empieza con el campo vacío. Bajo el campo va la ayuda con el ejemplo del PEH («¿Qué es la justicia?» no permite juzgar C3; «¿Qué es la justicia, para Hegel?» sí). Si el campo queda vacío, aparece el aviso «Sin marco no se puede resolver C3. Puedes usar la pregunta igual.», que no bloquea «Usar».
  - El importador ya no descarta el marco (antes lo borraba sin avisar). Un banco sin marco se importa igual, y el mensaje dice en una línea qué preguntas activas no lo tienen («Preguntas activas sin «marco» (2 de 3): …»); si ninguna lo tiene, lo dice sin listarlas todas. Un marco que no es texto o que pasa de 200 caracteres es un error, como en los demás campos.
  - `js/banco.js`: `marcoDe` (nueva) da el marco recortado o null, y `validarBanco` lo revisa y lo conserva. No se agregaron archivos, así que el service worker sigue en la versión v5.
  - `data/banco.json`: las 12 preguntas de ejemplo traen su marco. Como son genéricas, el marco dice qué nombrar («según el autor o la teoría en que se apoya tu trabajo»). Los escribimos nosotros: el banco definitivo debe traer los suyos, validados por Fabrizzio.
  - 6 pruebas nuevas en `tests/banco.test.js` (107 en total) y 2 ajustadas. Se comprobó que detectan trece errores introducidos a propósito.
  - Verificado en el navegador a 360 px:
    - el marco en la tarjeta, y «Otra» pasa al marco de la pregunta siguiente;
    - «Editar» con el marco ya escrito, borrarlo (aparece el aviso) y usar la pregunta sin marco;
    - «Agregar» con «para Hegel» (el aviso se va al escribir) y «Cancelar», que no cambia nada;
    - un dígito escrito en el marco no marca un criterio;
    - importar un banco con dos preguntas activas sin marco: el aviso las nombra, y en la sesión la pregunta sin marco se ve como antes.
  - Sin desplazamiento horizontal ni errores en la consola.
- Ícono para iPhone y README final (10-12, rama `icono-iphone`, encima de la tarea 9):
  - `iconos/apple-touch-icon.png` (180 × 180): Safari no usa el SVG del manifiesto, así que sin este PNG el iPhone no tenía un ícono propio para la app al agregarla a inicio. Es el mismo ícono, en cuadrado y sin transparencia, porque iOS redondea las esquinas solo y pinta de negro lo transparente. El texto quedó un poco más chico para que el redondeo no corte «C1» ni «C4». Se dibujó desde el SVG con Edge sin ventana (`--headless --screenshot`), sin agregar dependencias.
  - `index.html` enlaza el PNG (`apple-touch-icon`) y el SVG como ícono de la pestaña: así desaparece el error 404 de `favicon.ico` en la consola.
  - El service worker guarda el PNG para funcionar sin internet y pasa a la versión v6.
  - README: cómo instalar la app en Android y en iPhone, el aviso de que borrar los datos del navegador borra las sesiones (cerrar y exportar antes) y una sección «Qué no hace» con lo que queda fuera de alcance.
  - Verificado en el navegador: el PNG carga en 180 × 180, queda en la caché v6 y la consola no muestra errores. Falta verlo en un iPhone real.

- Entrega final (12-12, rama `entrega-final/v1.1.0`), a partir de la auditoría contra la ERS y la pauta del Hito 3:
  - Datos en IndexedDB, como pide la ERS (§3.3.2), con migración automática desde `localStorage` y respaldo si el navegador bloquea IndexedDB. Las pantallas no cambiaron de interfaz (patrón Adapter, conexión única con Singleton).
  - El almacén calcula el veredicto al cerrar y rechaza uno que no coincida con las marcas (RN1). Antes guardaba el que le pasaba la pantalla. Las pantallas cierran a través de `js/servicio-evaluacion.js` (Facade), que además espera la confirmación de IndexedDB.
  - Ciclo de vida de la sesión con el patrón State (`js/estados-sesion.js`); una pausada ya no se puede cerrar sin retomarla.
  - Formatos de exportación como Strategy: un formato nuevo es una entrada en `FORMATOS_EXPORTACION` y un botón con `data-exportar`.
  - RN5: un código escrito a mano que es un RUT válido, un teléfono o un correo bloquea «Crear sesión» con un aviso (`js/privacidad.js`).
  - `validarBanco` y `validarJustificaciones` refactorizadas: superaban la complejidad 10.
  - Dockerfile con Nginx Alpine sin root, compose, pipeline de CI (lint, cobertura ≥ 80 %, mutación ≥ 90 %, imagen y humo) y guía de despliegue en la UAH (`docs/despliegue-uah.md`).
  - 158 pruebas en verde (51 nuevas), cobertura del dominio de 96,5 % en líneas, 12 de 12 mutantes detectados. Verificado en Chromium: migración, historia completa en 0,3 s, PEH 1 y 0, recarga, RUT rechazado, CSV, sin internet y consola limpia.
  - Falta: construir la imagen una vez (el entorno donde se preparó no tenía acceso a Docker Hub), ver la primera corrida del pipeline y desplegar en el servidor de la UAH.

- **13-12-2026 · Respuesta del evaluado (RF-14), ampliación de alcance autorizada por el equipo.**
  - Sección «Respuesta del evaluado» en la sesión, con tres pestañas (Escrita, Foto / Escaneo y Oral / Voz) que alimentan un único texto editable, `respuesta_registrada`. Se guarda en IndexedDB, queda inmutable al cerrar (RN4), se muestra en el resultado y va como última columna del CSV y como campo del JSON.
  - Patrón Strategy: contrato `IProcesadorRespuesta` con `TextoStrategy`, `ImagenOcrStrategy` y `VozTranscripcionStrategy` (`js/respuesta/procesadores.js`). Las APIs del navegador están solo en `js/respuesta/navegador.js`.
  - RN5 ampliada: la respuesta no se guarda si parece tener un RUT, un correo o un teléfono, y la sesión no se pausa ni se cierra con ella a medias. El CSV neutraliza los textos que empiezan con `=`, `+`, `-` o `@` (inyección de fórmulas).
  - OCR con Tesseract.js servido solo desde `vendor/tesseract/` (no incluido todavía). Dictado con la Web Speech API en `es-CL`, sin grabar audio; en Chrome y Edge el audio va al servicio del fabricante, y la interfaz lo advierte.
  - CSP en `index.html` y en `deploy/nginx.conf`: `blob:` para la vista previa y el worker, `'wasm-unsafe-eval'` para el OCR, todo del propio sitio.
  - 186 pruebas en verde (28 nuevas), 16 de 16 mutantes, 28 de 28 comprobaciones en Chromium. Registro del cambio en `docs/cambio-alcance-rf14.md`.
  - Falta: aprobación formal del cliente (ERS 2.2), instalar Tesseract.js y probar foto y dictado en celulares reales.

- **13-12-2026 · Modo claro y modo oscuro.**
  - Interruptor «Modo oscuro» en una cabecera común (`aria-pressed`, al menos 44 px, primero en el orden del teclado). `js/tema.js` lo conecta; `js/tema-inicial.js`, script clásico en `<head>`, fija el tema antes de pintar para que no destelle. Ningún script en línea (CSP).
  - Por omisión sigue `prefers-color-scheme`, también en vivo; la elección del interruptor se guarda en `localStorage` (`pehToolkit:tema`, solo `light` o `dark`, fuera del prefijo `peh.` que se migra a IndexedDB) y gana al sistema.
  - Tema oscuro con fondo pizarra `#0F172A`, vidrio oscuro y colores semánticos aclarados: contraste AA medido en 17 pares. Colores fijos de las reglas pasados a variables (texto de acento, relleno de la marca 1, deshabilitado).
  - `package.json` sin dependencias: `npm test` y `npm run lint` (mismo ESLint 9 que el CI). Service worker v9 con los dos archivos nuevos.
  - 200 pruebas (14 nuevas, con DOM y `localStorage` falsos y el script inicial en un contexto `vm`), 17 de 17 mutantes, 31 de 31 comprobaciones en Chromium.

- **13-12-2026 · Tema oscuro grafito y botón con rótulo dinámico.**
  - El botón dice la acción: «Modo oscuro» con el tema claro y «Modo claro» con el oscuro; su `aria-label` es «Cambiar a modo …» (contiene el texto visible, WCAG 2.5.3). Se quitó `aria-pressed`: la guía de patrones de ARIA pide que un botón con `aria-pressed` no cambie su etiqueta.
  - Paleta oscura neutra: fondo `#121214`/`#161618`, tarjetas `#1E1E22`, bordes `#2E2E34`, texto `#F4F4F5` y `#A1A1AA`. Relieve con filo de luz arriba y sombras negras; las sombras del efecto táctil pasaron a variables. Bordes de campos a `#71717A` (3,5:1, WCAG 1.4.11).
  - 202 pruebas, 17 de 17 mutantes, 31 de 31 comprobaciones en Chromium. `npm run lint` necesita internet para bajar ESLint 9; con ESLint 10 local, sin errores.

- **13-12-2026 · OCR real en «Foto / Escaneo» (Tesseract.js v5, español).**
  - Cargador bajo demanda en `js/respuesta/procesadores.js` (`crearCargadorTesseract`): primero `vendor/tesseract/` si está instalado; si no, el CDN jsDelivr (GitHub Pages). Una sola carga y un solo worker reutilizado; límite de 90 s; si falla, se olvida la promesa y se puede reintentar. Progreso en pantalla («Descargando el idioma español (solo la primera vez)…», «Escaneando texto…»). El texto pasa por la normalización y RN5.
  - Solo `js/respuesta/navegador.js` toca el DOM y la red (insertar el `<script>` con `crossorigin` para que el service worker pueda guardarlo, y elegir la fuente).
  - CSP en `index.html` y Nginx: `cdn.jsdelivr.net` y `tessdata.projectnaptha.com`. Service worker v10.
  - 230 pruebas (12 nuevas con un Tesseract falso, sin internet), 19 de 19 mutantes, 32 de 32 comprobaciones en Chromium (CDN interceptado: caído y luego con un Tesseract falso con CORS).
  - Falta: probar una foto real en GitHub Pages; actualizar en `docs/arquitectura.md` la decisión «OCR desde `vendor/tesseract/`, CDN descartado».

- **13-12-2026 · Navegación de preguntas, diálogos propios y señales de la respuesta.**
  - «Otra» se reemplazó por «‹ Anterior» y «Siguiente ›» (orden: Anterior, Editar, Agregar, Siguiente), con historial de las preguntas vistas (`js/historial-preguntas.js`). «Anterior» se apaga en la primera; «Siguiente» avanza en el historial y al final trae una nueva. En 360 px van en 2 × 2.
  - Los `alert` y `confirm` nativos pasaron a diálogos de la app (`js/dialogo.js`): `<dialog>` modal con `role="dialog"` y `aria-modal`, promesas, cola, Escape cancela, foco en la opción segura y vuelta del foco al terminar. Usan las variables del tema.
  - «Señales de la respuesta» (`js/recomendacion-respuesta.js`, función pura sin internet): se pidió una «Recomendación» con 1 o 0 sugerido por criterio, pero la regla 1 dice que ninguna heurística decide C1 a C4. El equipo eligió mostrar solo señales observables, sin 1 ni 0. Una prueba revisa que nunca proponga valores y otra en Chromium que no cambie las marcas ni el veredicto.
  - Service worker v12. 255 pruebas, 26 de 26 mutantes, 41 de 41 comprobaciones en Chromium (con las cabeceras de Nginx) y ningún diálogo nativo.
  - Falta: que el cliente vea las señales y diga si las quiere; actualizar las diapositivas y el guion (aún dicen «Otra», 158 pruebas y «Confirmar»).

- **13-12-2026 · PWA instalable con actualización automática.**
  - `manifest.webmanifest` → `manifest.json` (nombre y nombre corto «PEH Toolkit», `start_url` y `scope` «./», standalone, fondo y tema `#161618`). `iconos/` → `icons/`: PNG de 192 y 512 «any maskable» (monograma PEH dentro de la zona segura), que también usa el iPhone; se quitó `apple-touch-icon.png`.
  - `index.html`: manifiesto, `theme-color`, `mobile-web-app-capable`, las tres etiquetas `apple-mobile-web-app-*`, `apple-touch-icon` y `viewport-fit=cover`; el `body` respeta las zonas seguras.
  - `service-worker.js` → `sw.js` (v13): primero la red, `skipWaiting`, `clients.claim` y limpieza de cachés viejas, como antes. `js/actualizacion.js` lo registra con `updateViaCache: 'none'`, llama a `update()` al cargar y al volver a la app, y recarga una vez con `controllerchange` (no en la primera instalación ni mientras alguien escribe o tiene un diálogo abierto).
  - Actualizados Dockerfile, Nginx, la guía de despliegue, `smoke.mjs` y las pruebas. `docs/arquitectura.md` no se tocó y todavía dice `service-worker.js`.
  - 274 pruebas, 31 de 31 mutantes, 41 de 41 comprobaciones en Chromium. En Chromium y bajo una subruta (`/peh-toolkit-final/`): instalable sin errores, una sola recarga tras un despliegue simulado, ninguna en la primera instalación y abre sin internet.
  - Falta: instalarla en un Android y un iPhone reales.

- Ajustes de la validación final con el cliente (rama `ajustes-validacion-final`): «Marco de referencia» en la tarjeta, el campo y los avisos; etiqueta del marco que sigue al modo de respuesta (enúncialo, léelo, muéstralo; «explícito al evaluado» al abrir); texto nuevo de los atajos; nota del dictado y la red (RNF-04) en «Acerca de» y el README; service worker `peh-toolkit-v14`. 281 pruebas, ESLint sin errores y 33 de 33 mutantes.

## Pendiente

- Tareas 10 y 11 de la retroalimentación del cliente (backlog sugerido en `docs/tareas-retroalimentacion-cliente.md`): solo si el cliente las aprueba, y la 10 necesita aprobar antes la RN8.
- Probar la respuesta táctil en celulares reales (Chrome en Android y Safari en iPhone): fluidez, vibración y sensación del rebote. En el navegador integrado se probó con un reloj simulado, porque con el panel oculto no corren las animaciones.
- Probar «Copiar» del código en un celular real y en Chrome: el navegador integrado bloquea el portapapeles, así que solo se probó con uno simulado.
- Si al equipo le gusta, llevar `superficieTactil` a otros botones (por ejemplo, 1 y 0 de la sesión); hoy está solo en la pantalla «Nueva sesión», como se pidió (ahí también la tiene «Otro código»).
- Banco definitivo de 36 preguntas, cada una con su marco (Katalina y Renzo; valida Fabrizzio). Se puede probar desde la app con «Importar banco» antes de reemplazar `data/banco.json`: el mensaje dice qué preguntas no tienen marco.
- Probar en un iPhone real que «Agregar a inicio» muestra el ícono nuevo.
- Fusionar los PR #1 a #4 y la rama `icono-iphone` en `main`: GitHub Pages publica desde `main`, así que la versión publicada todavía no tiene las tareas 1 a 9.

## Siguiente paso

Responder al cliente punto por punto y registrar los cambios aceptados en el control de cambios de la ERS (tarea 0). En la versión 2.2 de la ERS, quitar la fecha de vigencia de la Ley 21.719 (§2.4), como pide el cliente en 2.7. En esa respuesta, pedirle que valide la versión ampliada de C3 y los códigos del catálogo de justificaciones (antes de que haya registros reales, porque después no se pueden cambiar), y que confirme si un código repetido escrito a mano debe solo avisar o bloquear. También, si una causa de «no evaluable» se descarta al marcar 1 o 0, como hace hoy la app, o si debe quedar en el registro (pregunta 3), y si el marco, escrito como se dice en voz alta, es lo que esperaba (pregunta 7). Las tareas 1 a 8 están en tres PR encadenados que falta fusionar, en este orden: el #1 (tarea 1), el #2 (tareas 2 a 6) y el #3 (tareas 7 y 8). La tarea 9 es el PR #4, encima del #3, y el ícono para iPhone con el README final van en la rama `icono-iphone`, encima de la 9. Con la tarea 9 están hechas todas las tareas con código de la retroalimentación; la 10 y la 11 quedan como backlog hasta que el cliente responda. Avisar a Katalina y Renzo que cada pregunta del banco de 36 debe traer su `marco`, escrito como se dice en voz alta (formato en el README). Cuando el banco esté listo, importarlo desde la app para revisarlo (el mensaje dice qué preguntas no tienen marco) y, con el visto bueno de Fabrizzio, reemplazar `data/banco.json`.

Nota técnica: después de un cambio, el navegador puede seguir usando módulos JS viejos de su caché (sobre todo cuando el service worker se está actualizando, o con el servidor local de Python, que no indica cómo cachear), e incluso mostrar un error tipo «does not provide an export named …». Se resuelve recargando con Ctrl+Shift+R.
