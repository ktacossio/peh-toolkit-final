# PEH Toolkit

Aplicación web (MVP) que asiste a quien evalúa una defensa oral o una entrevista técnica aplicando el **Protocolo de Explicabilidad Humana (PEH)**: sugiere preguntas de fricción cognitiva (metodología Lipman), registra los criterios C1 a C4 con 1 o 0 y calcula el veredicto con la regla conjuntiva `PEH = C1 ∧ C2 ∧ C3 ∧ C4`, indicando qué criterio falló.

La decisión siempre es humana: el software **no usa inteligencia artificial** para juzgar; solo registra y calcula (principio *Human-in-the-Loop*).

## Atribución

El **marco teórico del PEH, los criterios C1–C4 y el protocolo original son autoría de Fabrizzio Fatoruzzo** (Investigador en Filosofía de la Tecnología, Universidad Alberto Hurtado), cliente de este proyecto.

## Criterios del protocolo

| Criterio | Nombre |
|---|---|
| C1 | Apropiación del Lenguaje |
| C2 | Reconstrucción Lógica |
| C3 | Adecuación Disciplinar |
| C4 | Responsabilidad Agéntica |

El veredicto vale 1 solo si los cuatro criterios valen 1. Un criterio «sin evaluar» no equivale a 0: el veredicto no se calcula hasta que los cuatro tengan valor.

Las preguntas no ponderan en el veredicto, pero condicionan la validez del juicio: una pregunta sin marco acotado no permite resolver C3 (aclaración de RN7). Por ejemplo, «¿qué es la justicia?» no deja visible con qué criterio se responde, mientras que «¿qué es la justicia, para Hegel?» sí.

## Características

- Funciona en el navegador, sin internet y sin servidores: los datos viven solo en el dispositivo del evaluador. Se puede instalar como app (PWA).
- El evaluado se identifica únicamente con un código alfanumérico (sin nombre, RUT ni contacto). La app lo genera al elegir el contexto, sin repetir los guardados en el dispositivo, y lo muestra con «Copiar» para anotarlo en la pauta.
- Preguntas sugeridas por contexto y tipo Lipman, que se pueden editar o agregar durante la sesión sin tocar el banco. Cada pregunta muestra destacado su marco de referencia (el autor, la disciplina, el currículo, la postura o el código al que se acota), para decirlo en voz alta. Si una pregunta no tiene marco, la app avisa sin bloquear al editarla, agregarla o importarla.
- Micro-guía de cada criterio, pausar y retomar sesiones (la pantalla de inicio lista las que siguen sin cerrar y qué criterios les faltan), y cierre con confirmación.
- Al marcar 0, la causa se puede elegir con un toque de un catálogo del cliente («Afirmó algo factualmente falso», por ejemplo). Es opcional y no bloquea el cierre; el resultado la muestra y la exportación lleva su código.
- Si un criterio no se pudo evaluar (no se alcanzó a preguntar, la pregunta no lo permitía o quien evalúa no tiene la competencia para juzgar C3), «No evaluable» lo deja sin evaluar con su causa, en vez de registrar un 0 que no se demostró. La sesión queda pendiente hasta reinterrogar o derivar ese criterio, y la pantalla de inicio muestra la causa al retomarla.
- Respuesta del evaluado (RF-14): la sesión tiene una sección con tres pestañas, **Escrita**, **Foto / Escaneo** y **Oral / Voz**, que alimentan un único texto editable. La foto se ve en pantalla y su texto se extrae con OCR en español, si el servidor tiene Tesseract.js instalado (ver más abajo). La voz se dicta y se transcribe en español de Chile con la Web Speech API del navegador. No se guarda la foto ni el audio, solo el texto revisado, que no se guarda si parece contener un RUT, un correo o un teléfono. La respuesta nunca influye en el veredicto.
- Sesiones cerradas inmutables, historial con filtros y exportación a CSV (compatible con Excel) y JSON.
- Modo claro y modo oscuro (grafito neutro): sigue la preferencia del sistema hasta que se usa el botón de la cabecera, que dice la acción («Modo oscuro» o «Modo claro»), y desde ahí recuerda la elección (solo `light` o `dark`, en `localStorage`). Ambos temas cumplen contraste WCAG AA.
- Importación de un banco de preguntas propio desde un archivo JSON.
- Si el navegador no deja guardar, la app avisa y ofrece un respaldo: nunca pierde la sesión.
- Móvil primero (desde 360 px), botones grandes y atajos de teclado.
- Respuesta táctil inspirada en Liquid Glass de Apple: las tarjetas y botones se comprimen y rebotan con resortes físicos, y un brillo sigue el dedo. El diseño no cambia en reposo, y con «reducir movimiento» activado no hay animaciones.

## Clasificación de los datos

En esta versión, los registros son anónimos por diseño: el sistema no contiene tabla de mapeo, cuentas ni servidores, y no almacena la clave que permitiría reidentificar a la persona evaluada. Esa clave (la relación entre código y persona) vive fuera del sistema, en la pauta del evaluador.

Las medidas de protección son la minimización de campos, el almacenamiento exclusivamente local y la custodia externa de la clave. No difunda juntos la exportación y la pauta: su combinación permite reidentificar.

**Respuesta del evaluado (desde la versión 1.1.0, por ampliación de alcance).** El campo `respuesta_registrada` es texto libre de la persona evaluada. La app no lo guarda si detecta un RUT, un correo o un teléfono (RN5 ampliada), pero su contenido o su estilo pueden bastar para reconocer a alguien, sobre todo en «aula escolar», con posibles menores de edad. Trate como dato personal toda exportación que lleve respuestas, y no la difunda junto con la pauta. El dictado usa el reconocimiento de voz del navegador: en Chrome y Edge, el audio viaja al servicio de reconocimiento del fabricante para transcribirse (es la única función que usa la red durante una sesión), y la app no graba ni guarda el audio. Para que no salga nada del dispositivo, use las pestañas «Escrita» o «Foto / Escaneo»: el OCR corre localmente.

Si el proyecto incorpora cuentas, servidores o sincronización (ERS §2.6), los registros pasarán a ser seudonimizados, porque la clave residirá en la institución o en la nube. En ese caso corresponderá cifrado en reposo, gestión de claves, control de acceso y consentimiento.

El marco normativo de referencia es el citado en la ERS (referencia [8]). La clasificación formal en cada institución debe revisarla quien tenga ese rol.

## Diccionario de datos de la exportación

Cada sesión cerrada se exporta como una fila del CSV o un objeto del JSON, con estos campos (tabla 1 de la ERS):

| Campo | Qué contiene | Formato |
|---|---|---|
| `id_sesion` | Identificador único de la sesión, generado por la app. | UUID, por ejemplo `3f2b8c1e-5d4a-4c1b-9f0e-7a6d2c8b1e4f` |
| `codigo_evaluado` | Código del evaluado. Lo genera la app (4 caracteres, sin I, L, O, U, 0 ni 1) o lo escribe el evaluador. Nunca nombre, RUT ni contacto. | 3 a 12 letras y números, en mayúsculas, por ejemplo `T8SG` |
| `contexto` | Contexto de la evaluación. | `aula`, `catedra` o `rrhh` |
| `fecha_inicio` | Cuándo se creó la sesión. | ISO 8601 con la hora local y su desfase, por ejemplo `2026-12-01T10:02:00-03:00` |
| `fecha_cierre` | Cuándo se cerró la sesión. | Igual que `fecha_inicio` |
| `c1`, `c2`, `c3`, `c4` | Marca de cada criterio: 1 cumple, 0 no cumple. En una sesión cerrada nunca están vacías. | `1` o `0` |
| `peh` | Veredicto: 1 solo si los cuatro criterios valen 1. | `1` o `0` |
| `criterios_fallidos` | Criterios marcados con 0. Vacío si el veredicto es 1. | En el CSV, `C3,C4`; en el JSON, la lista `["C3", "C4"]` |
| `justificaciones` | Causas elegidas para los criterios marcados con 0, en orden de criterio. Son opcionales: un 0 puede no tener causa. Solo viajan los códigos del catálogo, nunca texto libre. | En el CSV, `C1-I02,C3-I01`; en el JSON, la lista `["C1-I02", "C3-I01"]` |
| `version_catalogo` | Versión del catálogo de justificaciones de donde vienen esos códigos, para saber qué texto tenían. Vacío si no hay justificaciones. | Número entero, por ejemplo `1` |
| `respuesta_registrada` | Respuesta del evaluado (RF-14): escrita, extraída de una foto o dictada, tal como la revisó el evaluador. Texto libre, opcional, de hasta 10 000 caracteres. Vacío si no se registró o si la sesión es anterior a RF-14. | Texto. En el CSV va entre comillas si tiene `;`, comillas o saltos de línea, y con un apóstrofo delante si empieza con `=`, `+`, `-` o `@`, para que Excel no lo ejecute como fórmula |

- **El intervalo entre `fecha_inicio` y `fecha_cierre` incluye el tiempo en pausa: no mide la duración de la evaluación.**
- `justificaciones` y `version_catalogo` se agregaron después (punto 2.1 del cliente), y `respuesta_registrada`, en la versión 1.1.0 (RF-14). En las sesiones sin causas, y en las guardadas con versiones anteriores de la app, van vacías.
- Las causas de «no evaluable» nunca llegan a la exportación: para cerrar la sesión hay que marcar 1 o 0 en ese criterio, y esa marca reemplaza la causa.
- Las sesiones guardadas con versiones anteriores de la app tienen sus fechas en UTC, con «Z» (por ejemplo, `2026-11-24T23:00:00.000Z`). Es el mismo instante, escrito de otra forma.
- Los códigos que genera la app no se repiten dentro de un dispositivo, pero uno escrito a mano puede repetirse (por ejemplo, al volver a evaluar a la misma persona). Para identificar una sesión sin ambigüedad, también al juntar exportaciones de varios dispositivos, se usa `id_sesion`.
- El CSV va en UTF-8 con BOM y separador `;`, para abrirlo directo en Excel con configuración chilena.
- El orden de las columnas es fijo: las columnas nuevas se agregan al final.

## Tecnología

HTML, CSS y JavaScript con módulos ES, sin frameworks ni paso de build. Datos en **IndexedDB** (ERS §3.3.2), con respaldo automático a `localStorage` si el navegador bloquea IndexedDB. PWA para uso sin conexión. El dictado por voz usa la API de reconocimiento del navegador y requiere conexión; sin internet, la app ofrece escritura manual. Versión actual: **1.1.0** ([versionado semántico](https://semver.org/lang/es/)).

Al abrir la versión 1.1.0 por primera vez, las sesiones guardadas por la 1.0 en `localStorage` se copian solas a IndexedDB. La copia original no se borra.

### Arquitectura, patrones y SOLID

| Patrón (categoría) | Dónde | Problema que resuelve | Principio |
|---|---|---|---|
| **State** (comportamiento) | `js/estados-sesion.js` | Las reglas de cada estado (abierta, pausada, cerrada; RN4) estaban repetidas en seis funciones | SRP, OCP |
| **Adapter** (estructural) | `js/almacenamiento/persistente.js` | IndexedDB es asíncrono; el almacén y las pantallas usan la interfaz síncrona de `localStorage` | DIP, LSP |
| **Singleton** (creacional) | `abrirBaseDeDatos()` en `js/almacenamiento/indexeddb.js` | Una sola conexión a IndexedDB: dos abiertas bloquean las actualizaciones del esquema | — |
| **Facade** (estructural) | `js/servicio-evaluacion.js` | Cerrar (CU-07) usa motor, estados, almacén y confirmación del guardado; la pantalla calculaba el veredicto por su cuenta | SRP, DIP |
| **Strategy** (comportamiento) | `FORMATOS_EXPORTACION` en `js/exportar.js` | Cada formato estaba repetido en dos pantallas; agregar uno obligaba a modificarlas | OCP |
| **Strategy** (comportamiento) | `IProcesadorRespuesta` en `js/respuesta/procesadores.js`: `TextoStrategy`, `ImagenOcrStrategy` y `VozTranscripcionStrategy` | Tres formas de obtener la respuesta, dos de ellas con APIs del navegador (OCR, voz) que Node no tiene | SRP, OCP, DIP |

Las estrategias de respuesta reciben por el constructor el OCR y la clase de reconocimiento de voz; solo `js/respuesta/navegador.js` toca Tesseract.js y la Web Speech API. Por eso se prueban en Node con dobles, sin cámara ni micrófono, y una modalidad nueva es una clase más con el mismo contrato.

`js/almacenamiento/elegir.js` es el único lugar que conoce las implementaciones concretas (IndexedDB, `localStorage`, memoria). `app.js` le entrega la elegida a `almacen.js` con `usarAlmacenamiento()`: es la raíz de composición (DIP).

Dónde el código aún no cumple: las pantallas (`js/pantallas/*.js`) mezclan presentación con algo de flujo (por ejemplo, `sesion.js` tiene más de 600 líneas), y `almacen.js` todavía guarda sesiones y banco importado en el mismo módulo (SRP).

## Probar la app

- Versión publicada en el servidor de la UAH: _(pendiente: agregar la URL al desplegar)_
- Respaldo en GitHub Pages: <https://ktacossio.github.io/peh-toolkit-final/>
- En tu computador, desde la carpeta del proyecto, levanta un servidor estático y abre <http://localhost:8000>:

```bash
python -m http.server 8000
```

Si después de un cambio el navegador muestra una versión vieja, recarga con Ctrl+Shift+R (no debería pasar: `sw.js` pide siempre la red primero).

### Instalarla en el celular

Abre la versión publicada una vez con internet; desde ahí funciona sin conexión.

- **Android (Chrome):** menú ⋮ → «Instalar app» o «Agregar a la pantalla principal».
- **iPhone (Safari):** botón Compartir → «Agregar a inicio». Se abre a pantalla completa, sin la barra de Safari; el ícono es `icons/icon-192.png`.

Tras cada despliegue (GitHub Pages o Vercel) la app instalada se actualiza sola: al abrirla o volver a ella busca un `sw.js` nuevo y, si lo hay, recarga en cuanto nadie esté escribiendo. La sesión en curso se retoma sola.

Las sesiones viven solo en ese navegador: si se borran sus datos (o se desinstala la app), se borran también. Antes de hacerlo, cierra las sesiones pendientes y exporta el historial (solo lleva las cerradas).

## Qué no hace

Queda fuera de alcance, por decisión del proyecto: detectar IA o plagio, cuentas y login, integración con plataformas de aprendizaje (LMS), guardar audio o video, biometría y el Índice de Dependencia. La respuesta oral se transcribe a texto (RF-14), pero el audio no se graba ni se guarda. Tampoco sincroniza entre dispositivos: para juntar resultados se usan las exportaciones.

## Pruebas y calidad

```bash
npm test                             # = node --test: 200 pruebas, sin dependencias (Node 18+)
npm run lint                         # = npx --yes eslint@9 . (igual que el CI; necesita internet la primera vez)
node scripts/mutantes.mjs            # ¿las pruebas detectan errores? (umbral 90 %)
python3 scripts/verificar-navegador.py   # en Chromium: 31 comprobaciones (IndexedDB, sin internet, respuesta, tema, tiempos)
```

Cubren el motor (las 16 combinaciones y los casos «sin evaluar»), la tabla completa de transiciones de estado, el almacenamiento (incluido el disco lleno al cerrar), la detección de RUT, teléfonos y correos, los valores límite del código, la exportación (incluida la protección contra fórmulas), las tres estrategias de respuesta con dobles de OCR y de reconocimiento de voz, la validación del banco y del catálogo de justificaciones, el resorte de las animaciones, las fechas con su desfase y el generador de códigos.

Métricas con umbral, revisadas por el pipeline (`.github/workflows/ci.yml`) en cada Pull Request:

| Métrica | Umbral | Valor actual |
|---|---|---|
| Complejidad ciclomática por función (`eslint.config.js`) | ≤ 10 | Ninguna función la supera |
| Cobertura del dominio (líneas y ramas) | ≥ 80 % | 97,0 % y 97,1 % |
| Puntaje de mutación (17 errores introducidos en las reglas) | ≥ 90 % | 100 % |

La cobertura dice qué líneas se ejecutaron, no si se verificó su resultado. Por eso se miden también las mutaciones: las dos primeras corridas dejaron vivos dos errores que la cobertura no mostraba, y se agregaron las pruebas que los detectan.

## Despliegue

```bash
cp .env.example .env
docker compose up -d --build --wait     # Nginx Alpine sin root; corre las pruebas al construir
node scripts/smoke.mjs                  # prueba de humo
```

La guía paso a paso para el servidor de la UAH (con Docker o copiando archivos, HTTPS y checklist) está en [docs/despliegue-uah.md](docs/despliegue-uah.md). No hay secretos: `.env.example` solo trae versión y puerto.

**OCR de «Foto / Escaneo».** Tesseract.js v5 (español) se carga bajo demanda, al primer «Extraer texto»: desde `vendor/tesseract/` si el servidor lo instaló ([vendor/tesseract/LEEME.md](vendor/tesseract/LEEME.md)) y, si no, desde el CDN jsDelivr, que es lo que usa GitHub Pages. La primera vez descarga el modelo de español (unos 10 MB, desde tessdata) y lo muestra en pantalla; después queda en el navegador. La foto nunca sale del dispositivo. Sin conexión (y sin el OCR ya descargado), avisa y se escribe a mano; con red, se puede reintentar. La CSP (en `index.html` y en `deploy/nginx.conf`) admite el propio sitio más `cdn.jsdelivr.net` (script, worker y núcleo WebAssembly) y `tessdata.projectnaptha.com` (modelo), `blob:` para la vista previa y el worker, y `'wasm-unsafe-eval'`.

## Banco de preguntas

El banco incluido está en `data/banco.json`. Para probar otro banco sin tocar el código, en la app entra a **Banco de preguntas → Importar banco (JSON)**. El archivo debe tener este formato:

```json
{
  "preguntas": [
    {
      "id": "catedra-contrafactual-1",
      "contexto": "catedra",
      "tipo": "contrafactual",
      "texto": "¿Qué cambiaría en tu solución si el supuesto principal fuera falso?",
      "marco": "según el modelo o la teoría que usaste",
      "activa": true
    }
  ]
}
```

- `contexto`: `aula`, `catedra` o `rrhh`.
- `tipo`: `proceso`, `contrafactual`, `justificacion` o `clarificacion`.
- `marco` (punto 2.3 del cliente): el autor, la disciplina, el currículo, la postura o el código al que se acota la pregunta, escrito como se dice en voz alta, por ejemplo «para Hegel». La sesión lo muestra destacado bajo la pregunta. Si la pregunta es genérica, el marco dice qué nombrar («según el autor o la teoría que citas»), y con «Editar» se cambia por el concreto. Es opcional y tiene hasta 200 caracteres, pero sin él no se puede resolver C3: un banco sin marco se importa igual y la app avisa qué preguntas activas no lo tienen.
- `id` único; `activa` en `false` oculta la pregunta sin borrarla.

La app revisa el archivo antes de aceptarlo y explica qué corregir. El banco importado queda solo en ese dispositivo. **Descargar banco en uso** entrega una plantilla con el formato correcto.

## Catálogo de justificaciones

Las causas que la app ofrece al marcar 0 vienen de la retroalimentación del cliente (punto 2.1) y están en `data/justificaciones.json`. Se ajustan editando ese archivo, sin tocar el código:

- Cada criterio tiene dos listas: `incumplimiento` (incumplimiento demostrado, la que aparece al marcar 0) y `noEvaluable` (evidencia insuficiente, la que aparece con «No evaluable», al final de la micro-guía).
- Cada opción tiene `codigo`, `texto` y, si hace falta, `detalle`: una aclaración en letra más chica bajo el texto.
- El código lleva el criterio, `I` o `N` según la lista, y dos dígitos: `C3-I01`. Nunca cambia de significado ni se reutiliza, porque queda guardado en sesiones cerradas.
- Al cambiar textos u opciones, se sube `version`: cada sesión exporta la versión de donde vienen sus códigos.
- La app revisa el archivo al cargarlo. Si tiene errores, funciona igual, pero sin la lista de causas, y la consola del navegador explica qué corregir. `node --test` también lo revisa.

## Equipo

Vicente Álvarez, Katalina Cossio, Marving Ponce y Renzo Rodríguez.
Proyecto del ramo Ingeniería de Software, Universidad Alberto Hurtado, 2026.

## Cómo colaborar (equipo)

1. Clonar el repositorio: `git clone https://github.com/ktacossio/peh-toolkit-final.git`
2. Crear una rama por tarea: `git checkout -b nombre-de-la-tarea`
3. Hacer commits pequeños y abrir un *pull request* hacia `main` para que otra persona lo revise.
4. Antes de subir, correr las pruebas: `node --test`
5. El estado del proyecto (lo hecho, lo pendiente y el siguiente paso) está en [PROGRESO.md](PROGRESO.md).

Los requisitos viven en `docs/Hito2_SRS_PEH_Toolkit_v2.1.pdf` y las reglas de trabajo en [CLAUDE.md](CLAUDE.md).

## Licencia

[MIT](LICENSE) © 2026 Equipo PEH Toolkit, con atribución a Fabrizzio Fatoruzzo como autor del marco teórico y del protocolo original.
