# Arquitectura y diseño del PEH Toolkit

Versión 1.1.0. Este documento describe el sistema con el modelo de vistas 4+1:

- **escenarios (+1):** qué casos de uso e historias cubre, y cómo se trazan;
- **vista lógica:** clases, estados y patrones;
- **vista de desarrollo:** cómo está organizado el código;
- **vista de procesos:** qué pasa en tiempo de ejecución;
- **vista física:** dónde corre.

Después vienen los patrones de diseño con su principio SOLID, dónde el código todavía no los cumple, las decisiones con su alternativa descartada y qué cambió respecto de la ERS 2.1. Las pruebas y las métricas están en [plan-de-pruebas.md](plan-de-pruebas.md).

Los diagramas están en Mermaid y GitHub los dibuja al abrir este archivo. El archivo editable de cada uno está en [docs/diagramas/](diagramas/), y `tests/documentacion.test.js` revisa que las copias de aquí sean idénticas.

**En una frase:** es una aplicación web estática (HTML, CSS y JavaScript con módulos ES), sin backend ni base de datos en un servidor. Se publica con Docker en el servidor de la UAH, y con GitHub Pages como respaldo. Corre entera en el navegador del evaluador, guarda en IndexedDB y funciona sin internet. Los datos nunca salen del dispositivo, salvo en los archivos que el evaluador exporta.

---

## 1. Escenarios (+1)

### Casos de uso

<!-- diagrama: casos-de-uso (copia de docs/diagramas/casos-de-uso.mmd) -->

```mermaid
flowchart LR
  E(["👤 Evaluador<br/>docente o RRHH"])
  A(["👤 Administrador<br/>del banco"])
  CU01(["CU-01 Crear sesión"])
  CU02(["CU-02 Ver pregunta sugerida"])
  CU03(["CU-03 Editar o agregar pregunta"])
  CU04(["CU-04 Marcar criterio C1–C4"])
  CU05(["CU-05 Ver micro-guía"])
  CU06(["CU-06 Pausar y retomar"])
  CU07(["CU-07 Cerrar sesión"])
  CU08(["CU-08 Calcular veredicto"])
  CU09(["CU-09 Diagnosticar criterio fallido"])
  CU10(["CU-10 Consultar historial"])
  CU11(["CU-11 Exportar CSV o JSON"])
  CU12(["CU-12 Administrar banco"])
  CU13(["CU-13 Registrar respuesta<br/>escrita · foto · voz"])
  E --- CU01
  E --- CU02
  E --- CU04
  E --- CU06
  E ---- CU07
  E ---- CU10
  E ---- CU11
  E --- CU13
  A ---- CU12
  CU03 -. «extend» .-> CU02
  CU05 -. «extend» .-> CU04
  CU07 -. «include» .-> CU08
  CU09 -. «extend» si PEH = 0 .-> CU08
```

### Trazabilidad: historia de usuario → requisitos → objetivo → código → prueba

| Historia | Requisitos | Objetivo | Dónde está en el código | Casos de prueba |
|---|---|---|---|---|
| HU-01 Marcar cada criterio con un toque | RF-04, RNF-13, RNF-14 | OE2 | `pantallas/sesion.js` (botones 1 y 0, atajos 1–4), `guardarMarca` en `almacen.js` | CP-13, revisión a 360 px |
| HU-02 «Sin evaluar» no es 0 | RF-05, RN3 | OE3 | `calcularVeredicto` en `motor.js`; `cerrarSesion` en `almacen.js` | CP-03, CP-04, CP-17 |
| HU-03 Editar o agregar una pregunta | RF-03, RN7 | OE1 | Editor de `pantallas/sesion.js`; `banco.js` | CP-24 |
| HU-04 Ver qué criterio falló | RF-08, RF-06 | OE3 | `fallidos` del motor; `pantallas/resultado.js` | CP-02, CP-16 |
| HU-05 Exportar a CSV | RF-11, RF-10, RNF-11 | OE3 | `exportar.js` (Strategy), `pantallas/historial.js` | CP-16, CP-19, CP-20 |
| HU-06 Celular y sin internet | RNF-06, RNF-08, RNF-10 | OE2 | `service-worker.js`, `almacenamiento/` (IndexedDB), `css/estilos.css` | CP-13, CP-21, CP-22 |
| RF-14 Registrar la respuesta del evaluado (ampliación de alcance, sin HU en la ERS 2.1) | RF-14, RN1, RN4, RN5 | OE3 | `respuesta/procesadores.js` (Strategy), `respuesta/navegador.js`, `pantallas/respuesta.js`, `guardarRespuesta` en `almacen.js` | CP-25 a CP-29 |

OE4 (validar con el cliente) se cumple fuera del código: retroalimentación del 24-11-2026, tareas 1 a 9 y acta de aceptación.

### Escenario de la demostración

Se hace sobre la versión publicada.

- **Flujo principal (HU-04 y HU-05):**
  1. Elegir Cátedra; el código se genera solo.
  2. Marcar C1 = 1, C2 = 1, C3 = 0 con su causa, C4 = 1.
  3. Cerrar sesión.
  4. La app muestra «Falló: C3», con la causa y la micro-guía.
  5. Exportar CSV y abrirlo en Excel.
- **Flujo de error 1 (RN3):** dejar C3 «No evaluable». «Cerrar sesión» queda deshabilitado y el estado dice «Veredicto pendiente. Falta: C3 (no evaluable).». Al marcar C3, ya se puede cerrar.
- **Flujo de error 2 (RN5):** escribir el código `123456785`, un RUT sin puntos. La app avisa «parece un RUT» y no deja crear la sesión.
- **Sin internet:** con la app abierta una vez, activar el modo avión y recargar. La app carga y se puede evaluar igual.

---

## 2. Vista lógica

Tres capas: presentación (pantallas), dominio (reglas sin DOM, que se prueban con Node) y persistencia. Las pantallas dependen del dominio, y el dominio nunca depende de las pantallas.

### Diagrama de clases

Los módulos de JavaScript se muestran como clases: sus funciones exportadas son los métodos.

<!-- diagrama: clases (copia de docs/diagramas/clases.mmd) -->

```mermaid
classDiagram
  direction LR
  class PantallaSesion {
    <<pantallas/sesion.js>>
    +marcar(criterio, valor)
    +intentarCerrar()
  }
  class ServicioEvaluacion {
    <<Facade · servicio-evaluacion.js>>
    +veredictoProvisional(sesion) Veredicto
    +cerrarEvaluacion(id) Sesion
    +respaldoDeCierre(sesion) Sesion
  }
  class Motor {
    <<motor.js · función pura>>
    +calcularVeredicto(marcas) Veredicto
  }
  class Almacen {
    <<almacen.js>>
    +crearSesion(datos) Sesion
    +guardarMarca(id, c, v) Sesion
    +guardarRespuesta(id, texto) Sesion
    +cerrarSesion(id, esperado?) Sesion
    +confirmarGuardado() Promise
    +usarAlmacenamiento(a)
  }
  class EstadoSesion {
    <<State · estados-sesion.js>>
    Abierta · Pausada · Cerrada
    +marcar() +pausar() +retomar()
    +cerrar() +descartar()
  }
  class AlmacenClaveValor {
    <<interface · también localStorage y memoria>>
    +getItem(clave) string
    +setItem(clave, valor)
    +removeItem(clave)
  }
  class AlmacenamientoPersistente {
    <<Adapter · persistente.js>>
    -cache: Map
    +confirmarEscrituras() Promise
  }
  class FondoIndexedDB {
    <<indexeddb.js>>
    +leerTodo() +escribir() +borrar()
  }
  class ConexionIndexedDB {
    <<Singleton>>
    +abrirBaseDeDatos() Promise
  }
  class FormatoExportacion {
    <<Strategy · exportar.js · csv, json>>
    +extension
    +tipoMime
    +generar(sesiones) string
  }
  class PantallaRespuesta {
    <<pantallas/respuesta.js>>
    +guardarAhora() bool
  }
  class IProcesadorRespuesta {
    <<interface · Strategy · procesadores.js>>
    +modo
    +disponible() bool
    +procesar(entrada, op) Promise
  }
  class TextoStrategy
  class ImagenOcrStrategy {
    -cargarReconocedor
  }
  class VozTranscripcionStrategy {
    -ClaseReconocimiento
  }
  class Privacidad {
    <<privacidad.js>>
    +detectarDatoPersonal(texto)
  }
  PantallaSesion ..> ServicioEvaluacion
  ServicioEvaluacion ..> Motor
  ServicioEvaluacion ..> Almacen
  Almacen ..> Motor : RN1
  Almacen ..> EstadoSesion : RN4
  Almacen ..> Privacidad : RN5
  Almacen --> AlmacenClaveValor
  AlmacenClaveValor <|.. AlmacenamientoPersistente
  AlmacenamientoPersistente --> FondoIndexedDB
  FondoIndexedDB ..> ConexionIndexedDB
  PantallaSesion ..> PantallaRespuesta
  PantallaRespuesta ..> IProcesadorRespuesta
  PantallaRespuesta ..> Almacen : RF-14
  IProcesadorRespuesta <|.. TextoStrategy
  IProcesadorRespuesta <|.. ImagenOcrStrategy
  IProcesadorRespuesta <|.. VozTranscripcionStrategy
  IProcesadorRespuesta ..> Privacidad : RN5
```

### Estados de una sesión (patrón State)

<!-- diagrama: estados-sesion (copia de docs/diagramas/estados-sesion.mmd) -->

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Abierta : crearSesion
  Abierta --> Abierta : marcar / justificar / no evaluable
  Abierta --> Pausada : pausar
  Pausada --> Abierta : retomar
  Abierta --> Cerrada : cerrar [C1–C4 con valor]
  Abierta --> [*] : descartar
  Pausada --> [*] : descartar
  Cerrada --> Cerrada : marcar, pausar, retomar, cerrar o descartar → rechazado (RN4)
  note right of Cerrada
    Estado final: registro inmutable
    con peh y criteriosFallidos
  end note
```

---

## 3. Vista de desarrollo

```text
index.html                  las seis pantallas (secciones que se muestran u ocultan)
css/estilos.css             diseño neumórfico con los tintes del rediseño del equipo, móvil primero
js/app.js                   punto de entrada: elige el almacenamiento y navega entre pantallas
js/motor.js                 veredicto PEH (función pura)
js/estados-sesion.js        State: qué se puede hacer en cada estado
js/servicio-evaluacion.js   Facade: veredicto y cierre
js/almacen.js               repositorio de sesiones (reglas RN1, RN3, RN4 y RN5)
js/privacidad.js            detecta RUT, teléfono y correo
js/exportar.js              Strategy: CSV y JSON (y neutraliza fórmulas de Excel)
js/respuesta/               procesadores.js (Strategy: escrita, foto, voz) · navegador.js (Tesseract.js y Web Speech API)
js/banco.js, fechas.js, codigo.js, fisica.js, tactil.js
js/almacenamiento/          elegir.js · persistente.js (Adapter) · indexeddb.js (Singleton) · memoria.js
js/pantallas/*.js           una pantalla por archivo (usa el DOM)
data/*.json                 banco de preguntas, micro-guías y catálogo de justificaciones
service-worker.js           caché para funcionar sin internet
vendor/tesseract/           OCR local (se instala aparte; LEEME.md)
tests/*.test.js             unitarias, integración y contrato (node --test)
scripts/                    mutación, prueba de humo y verificación en Chromium
Dockerfile, compose.yaml, deploy/nginx.conf, .env.example
.github/workflows/ci.yml    integración continua
```

- **Reglas de dependencia:**
  - Las pantallas importan el dominio, nunca al revés.
  - Todo acceso a los datos pasa por `almacen.js`.
  - `almacenamiento/elegir.js` es el único lugar que conoce las implementaciones concretas (IndexedDB, `localStorage` o memoria). `app.js` le entrega la elegida al almacén con `usarAlmacenamiento()`: es la raíz de composición (DIP).
- **Sin paso de build:** los archivos que se editan son los que se publican.
- **Trabajo en equipo:** una rama por tarea, pull request revisado por otra persona y el CI en verde. `main` está protegida contra el *force push* y el borrado. Versiones con SemVer y etiquetas (`CHANGELOG.md`).

---

## 4. Vista de procesos

Todo corre en el hilo principal del navegador. Cada marca responde al instante desde la caché del adaptador, y se guarda en IndexedDB en segundo plano y en orden. Al cerrar, la fachada espera a que IndexedDB confirme. El service worker corre en su propio hilo e intercepta las descargas de archivos.

### Evaluar y cerrar (CU-04 y CU-07)

<!-- diagrama: secuencia-evaluacion (copia de docs/diagramas/secuencia-evaluacion.mmd) -->

```mermaid
sequenceDiagram
  autonumber
  actor E as Evaluador
  participant P as PantallaSesion
  participant F as ServicioEvaluacion (Facade)
  participant A as almacen.js
  participant S as EstadoSesion (State)
  participant M as motor.js
  participant D as IndexedDB (Adapter)
  Note over E,D: Objetivo: crear, marcar C1–C4 y cerrar en menos de 10 s de interacción (RNF-02)
  E->>P: elige contexto (código generado solo)
  P->>A: crearSesion()
  loop 4 toques: C1, C2, C3, C4
    E->>P: toca 1 o 0
    P->>A: guardarMarca() → caché al instante
    A--)D: escritura en segundo plano
  end
  E->>P: Cerrar sesión y confirmar
  P->>P: deshabilita el botón y marca «cerrando»
  E-xP: segundo toque (doble toque): se ignora
  P->>F: cerrarEvaluacion(id)
  F->>A: cerrarSesion(id)
  A->>S: estadoDe(sesion).cerrar()
  S-->>A: «cerrada» (si ya estaba cerrada: error RN4)
  A->>M: calcularVeredicto(marcas)
  M-->>A: peh, fallidos (RN1, RN3)
  A--)D: guarda la sesión cerrada
  F->>A: confirmarGuardado()
  alt IndexedDB confirmó
    D-->>F: ok
    F-->>P: sesión cerrada e inmutable
    P-->>E: Veredicto PEH = 0 · Falló C3 + micro-guía (menos de 100 ms)
  else disco lleno (CU-07, 6a)
    D-->>F: ErrorAlmacenamiento (la caché se deshace)
    F-->>P: error: la sesión sigue abierta
    P-->>E: aviso + descarga de respaldo JSON
  end
```

### Cargar la app sin internet (service worker, primero la red)

```mermaid
sequenceDiagram
  participant N as Navegador
  participant SW as service-worker.js
  participant Red as Servidor (UAH o Pages)
  participant C as Caché peh-toolkit-v7
  N->>SW: GET js/motor.js
  SW->>Red: fetch (no-cache)
  alt hay internet
    Red-->>SW: 200
    SW->>C: guarda una copia
    SW-->>N: respuesta de la red
  else sin internet
    SW->>C: match
    C-->>SW: copia guardada
    SW-->>N: respuesta de la caché
  end
```

Al instalarse, el service worker guarda los archivos de la lista `ARCHIVOS`. `tests/sin-internet.test.js` revisa que esa lista tenga cada archivo de la app y cada módulo importado: si falta uno, la app abriría con internet pero fallaría sin él.

---

## 5. Vista física (despliegue)

<!-- diagrama: despliegue (copia de docs/diagramas/despliegue.mmd) -->

```mermaid
flowchart LR
  subgraph GH["GitHub"]
    direction TB
    R["Repositorio<br/>ramas · Pull Requests · etiquetas"]
    CI["GitHub Actions en cada PR<br/>lint · pruebas · cobertura<br/>mutación · imagen · humo"]
    R --> CI
  end
  subgraph UAH["«servidor» UAH"]
    direction TB
    PX["Proxy HTTPS<br/>Nginx o Apache con certificado"]
    subgraph C["«contenedor» peh-toolkit:1.1.0"]
      NG["Nginx Alpine sin root<br/>:8080 · /health<br/>archivos estáticos"]
    end
    PX -->|127.0.0.1:8080| NG
  end
  subgraph DEV["«dispositivo» del evaluador"]
    direction TB
    NAV["Navegador"]
    SW["Service worker<br/>caché sin conexión"]
    IDB[("IndexedDB<br/>sesiones")]
    NAV --- SW
    NAV --- IDB
  end
  XL["CSV o JSON<br/>Excel · Google Sheets"]
  CI -->|"v1.1.0<br/>docker compose up"| PX
  PX -->|"HTTPS<br/>primera carga"| NAV
  IDB -->|exporta| XL
```

- **Producción:** un contenedor `peh-toolkit:1.1.0` con Nginx Alpine sin root, detrás del proxy HTTPS de la UAH. Se despliega siempre desde una etiqueta (`docs/despliegue-uah.md`). No hay secretos: `.env.example` solo trae la versión, el puerto y la IP.
- **Respaldo:** GitHub Pages publica `main`, en <https://ktacossio.github.io/peh-toolkit-final/>.
- **En local:** `python -m http.server 8000`, o `docker compose up -d --build --wait`.
- **Sin internet:** después de la primera visita, el service worker sirve la app desde su caché (RNF-06, RNF-08).

---

## 6. Patrones de diseño y principios SOLID

| Patrón | Categoría (GoF) | Dónde | Problema que resuelve | Principio |
|---|---|---|---|---|
| **State** | Comportamiento | `js/estados-sesion.js:32-127` | Las reglas de cada estado (RN4) estaban repetidas en seis funciones del almacén | SRP, OCP |
| **Adapter** | Estructural | `js/almacenamiento/persistente.js` | IndexedDB es asíncrono; el almacén y las pantallas usan la interfaz síncrona de `localStorage` | DIP, LSP |
| **Singleton** | Creacional | `abrirBaseDeDatos()` en `js/almacenamiento/indexeddb.js:16-19` | Una sola conexión a IndexedDB: dos abiertas bloquean las actualizaciones del esquema | — |
| **Facade** | Estructural | `js/servicio-evaluacion.js` | Cerrar (CU-07) usa motor, estados, almacén y la confirmación del guardado; antes, la pantalla calculaba el veredicto por su cuenta | SRP, DIP |
| **Strategy** | Comportamiento | `FORMATOS_EXPORTACION` en `js/exportar.js` | Cada formato estaba repetido en dos pantallas | OCP |
| **Strategy** | Comportamiento | `IProcesadorRespuesta` en `js/respuesta/procesadores.js`: `TextoStrategy`, `ImagenOcrStrategy` y `VozTranscripcionStrategy` | Tres formas de obtener la respuesta (RF-14), dos con APIs del navegador que Node no tiene | OCP, DIP |
| **Mediador** | Comportamiento | `js/app.js` | Seis pantallas que navegan sin importarse entre sí | SRP |
| **Proxy** | Estructural | `service-worker.js` | Funcionar sin internet sin tocar el código de la app | OCP |

### 6.1 State: el ciclo de vida de la sesión

- **Problema:** antes, `guardarMarca`, `pausarSesion`, `retomarSesion`, `cerrarSesion`, `descartarSesion` y `guardarJustificacion` preguntaban cada una `if (sesion.estado === 'cerrada') …`. Una regla nueva obligaba a revisar las seis. De hecho, una pausada podía cerrarse sin retomarla.
- **Solución:** cada estado es una clase (`Abierta`, `Pausada` y `Cerrada`, todas de `EstadoSesion`) con las cinco operaciones. Cada operación devuelve el estado siguiente o lanza `TransicionInvalida`. El almacén solo pregunta `estadoDe(sesion).cerrar()`.
- **OCP:** un estado nuevo (por ejemplo, «derivada a otro evaluador») es una clase más en `ESTADOS`, sin tocar el almacén.

### 6.2 Adapter y Singleton: IndexedDB con la interfaz de `localStorage`

- **Problema:** la ERS (§3.3.2) pide IndexedDB, que es asíncrono, y todo el código usaba `getItem` y `setItem` síncronos. Reescribirlo como `async` habría tocado las seis pantallas a días de la entrega.
- **Solución:** `AlmacenamientoPersistente` responde al instante desde una caché en memoria y guarda en IndexedDB en orden. `confirmarEscrituras()` espera el guardado y, si falló, deshace la caché, así la pantalla nunca muestra como guardado algo que no lo está (CU-07, 6a). `abrirBaseDeDatos()` guarda la primera promesa de conexión y se la entrega a todos (Singleton).
- **DIP y LSP:** el almacén depende de la interfaz `getItem/setItem/removeItem`, no de IndexedDB. El adaptador, `localStorage` y el almacenamiento en memoria se intercambian sin que el almacén lo note. Las pruebas usan el de memoria.

### 6.3 Facade: cerrar una evaluación

- **Problema:** la pantalla calculaba el veredicto y se lo entregaba al almacén. Si una pantalla se equivocaba, podía guardar PEH = 1 con un criterio en 0.
- **Solución:** las pantallas llaman a `veredictoProvisional`, `cerrarEvaluacion` y `respaldoDeCierre`, y no conocen el orden ni las piezas de abajo. El almacén calcula el veredicto al cerrar (RN1).

### 6.4 Strategy: formatos de exportación

- **Antes, sin el patrón** (versión 1.0.0, `js/pantallas/resultado.js`, y lo mismo en historial):

  ```js
  document.querySelector('#boton-exportar-csv').addEventListener('click', () => {
    descargarArchivo(nombreArchivo('csv'), generarCsv([sesionMostrada]), 'text/csv;charset=utf-8');
  });
  document.querySelector('#boton-exportar-json').addEventListener('click', () => {
    descargarArchivo(nombreArchivo('json'), generarJson([sesionMostrada]), 'application/json;charset=utf-8');
  });
  ```

- **Ahora:** cada formato es `{ extension, tipoMime, generar }` en `FORMATOS_EXPORTACION`. Las pantallas llaman a `activarBotonesExportar(contenedor, obtener)`, y cada botón dice su formato con `data-exportar`.
- **Agregar una variante sin modificar las pantallas (OCP).** Para agregar TSV basta con dos cambios:

  ```js
  // js/exportar.js: una entrada más
  tsv: { extension: 'tsv', tipoMime: 'text/tab-separated-values;charset=utf-8', generar: generarTsv },
  ```

  ```html
  <!-- index.html: el botón dice su formato -->
  <button type="button" data-exportar="tsv">Exportar TSV</button>
  ```

  `resultado.js` e `historial.js` no cambian. `tests/exportar.test.js` revisa que cada `data-exportar` de `index.html` esté registrado.

### 6.5 Strategy: la respuesta del evaluado (RF-14)

- **Problema:** la respuesta llega escrita, desde una foto o dictada. Dos de esas formas usan APIs del navegador (Tesseract.js y la Web Speech API) que no existen en Node, así que la pantalla no se podría probar si las llamara directamente.
- **Solución:** las tres estrategias cumplen el mismo contrato (`modo`, `disponible()`, `procesar()`) y entregan texto. El OCR y la clase de reconocimiento de voz llegan por el constructor: solo `js/respuesta/navegador.js` toca las APIs reales, y las pruebas pasan dobles (DIP).
- **OCP:** una modalidad nueva es una clase más en `crearProcesadores`; `pantallas/respuesta.js` elige por `modo` y no cambia.
- **Lo que no hace:** el texto nunca entra en el motor (RN1, RN2). Antes de guardarse pasa por el detector de RUT, correo y teléfono (RN5), y al cerrar queda fijo con las marcas (RN4).

### 6.6 Mediador y Proxy

- **Mediador (`app.js`):** cada pantalla recibe funciones al iniciarse (`alCrear`, `alCerrar`, `alVolver`…) y avisa por ellas. Solo `app.js` decide qué pantalla mostrar, así que las pantallas no se importan entre sí para navegar.
- **Proxy (`service-worker.js`):** se interpone entre la app y la red en cada `GET`. Ningún módulo sabe si la respuesta vino de la red o de la caché.

---

## 7. Dónde el código todavía no cumple algún principio

- **SRP en `js/pantallas/sesion.js`:** tiene unas 680 líneas y maneja la pregunta sugerida, el editor, las marcas, las micro-guías, las causas, «No evaluable», el cierre y el respaldo. Lo correcto sería un módulo por tarjeta. Quedó así por el plazo.
- **SRP en `js/almacen.js`:** guarda las sesiones y también el banco importado.
- **RNF-04 con una excepción:** el dictado de RF-14 usa la Web Speech API, que en Chrome y Edge transcribe en los servidores del fabricante. La pestaña lo advierte y las otras dos no usan la red, pero es la única parte de la app que sale del dispositivo. Pendiente de aprobación del cliente (`docs/cambio-alcance-rf14.md`).
- **DIP parcial:** las pantallas importan `almacen.js` directamente, que es un módulo concreto. La inyección existe en el almacenamiento de más abajo, pero no en el repositorio.
- **Estado global:** `almacen.js` guarda el almacenamiento elegido en una variable del módulo, y `usarAlmacenamiento` la cambia para toda la app. Por eso las pruebas la reinician en cada caso.
- **Constantes entre pantallas:** `NOMBRES_CONTEXTO` vive en `crear-sesion.js` y lo importan otras pantallas. Debería estar en un módulo común.
- **DOM dentro de módulos de lógica:** `descargarArchivo` y `activarBotonesExportar` (`exportar.js`) y `activarCopiar` (`codigo.js`). Por eso la cobertura no las cuenta como probadas.
- **Adaptador con caché:** si alguien recarga la página en el mismo milisegundo en que marca, esa última marca puede no alcanzar a guardarse en IndexedDB. Al cerrar no pasa, porque la fachada espera la confirmación.

---

## 8. Decisiones de diseño y alternativas descartadas

| Decisión | Alternativa descartada | Por qué |
|---|---|---|
| HTML, CSS y JS con módulos ES, sin framework ni build | React o Vue con Vite | Funciona sin internet y se publica tal cual, con menos piezas que mantener y defender. Costo: el DOM se maneja a mano en las pantallas. |
| IndexedDB detrás de un adaptador síncrono | Reescribir todo como `async` | Cumple la ERS (§3.3.2) sin tocar las seis pantallas. Costo: el caso de borde de la sección 7. |
| Veredicto calculado por el almacén al cerrar | Confiar en el que entrega la pantalla | La regla RN1 vive en un solo lugar y ninguna pantalla puede guardar un veredicto equivocado. |
| Service worker «primero la red» | «Primero la caché» | Con internet siempre se ve la última versión. Costo: con red lenta carga un poco más lento. |
| Docker con Nginx sin root y el contenedor solo en `127.0.0.1` | Copiar los archivos a mano en el servidor | Se reproduce con un comando, corre las pruebas al construir y no expone el puerto. Sigue documentada la copia manual como alternativa. |
| Detectar RUT con su dígito verificador | Rechazar cualquier código con 8 o 9 dígitos | No rechaza códigos que solo se parecen a un RUT. |
| «No evaluable» en el mismo campo `justificaciones` (letra `I` o `N`) | Un campo nuevo | No cambia la exportación ni el motor. |
| OCR con Tesseract.js servido desde `vendor/tesseract/` | Un CDN o un servicio de OCR en la nube | La foto no sale del dispositivo y funciona sin internet. Costo: unos 15 MB que el equipo instala aparte. |
| Diseño neumórfico con los tintes del rediseño del equipo | Adoptar el rediseño translúcido completo, o quedarse con el neumórfico sin cambios | Conserva el prototipo aprobado y suma lo que informa: el color de cada estado y de cada contexto, siempre acompañado de texto (RNF-14). |

---

## 9. Qué cambió respecto del diseño original (ERS 2.1)

- **Modelo de datos (figura 5):**
  - No hay tablas EVALUADOR ni EVALUADO. Hay un evaluador por dispositivo (RN6), y el evaluado es solo su código.
  - Las marcas viven dentro de la sesión (`marcas: { C1…C4 }`), no como filas MARCA_CRITERIO.
  - Se agregaron `justificaciones` y `versionCatalogo` (punto 2.1 del cliente), y `marco` en las preguntas (punto 2.3).
  - Se agregó `respuestaRegistrada` (RF-14, ampliación de alcance pendiente de aprobación del cliente).
- **Persistencia:** la 1.0 usaba `localStorage`. La 1.1 usa IndexedDB, como pedía la ERS, y migra sola las sesiones anteriores.
- **Despliegue:** se agregó el contenedor para el servidor de la UAH. GitHub Pages queda como respaldo.
- **Diseño visual:** se probó un rediseño inspirado en Liquid Glass y se volvió al neumórfico del prototipo; de ahí quedó el comportamiento táctil (`tactil.js` y `fisica.js`). En la 1.1.0, el neumórfico tomó del rediseño del equipo los tintes por estado (cumple, no cumple, no evaluable) y por contexto, el código en cápsula y las pestañas de RF-14.
- **Fechas:** pasaron de UTC («Z») a la hora local con su desfase (punto 2.6 b).
- **Código del evaluado:** lo genera la app (punto 2.4) y rechaza RUT, teléfonos y correos (RN5).
- **Exportación:** tres columnas nuevas al final (`justificaciones`, `version_catalogo` y `respuesta_registrada`), sin mover las de la tabla 1. Los textos que Excel tomaría como fórmula salen con un apóstrofo delante.
- **Requisitos:** RF-14 y CU-13 nuevos, registrados en `docs/cambio-alcance-rf14.md` para la ERS 2.2.

---

## 10. Pruebas y calidad

Las 204 pruebas, los casos CP-01 a CP-29, los criterios de entrada y salida y las tres métricas con umbral (complejidad, cobertura y mutación) están en [plan-de-pruebas.md](plan-de-pruebas.md).
