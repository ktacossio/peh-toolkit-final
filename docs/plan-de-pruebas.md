# Plan de pruebas del PEH Toolkit

Versión 1.1.0. Este plan sigue el formato del taller de la sesión 14:

- niveles y técnicas de prueba;
- criterios de entrada y de salida;
- casos de prueba (CP-01 a CP-29);
- métricas con umbral, y cómo interpretarlas.

Cada caso apunta a la prueba automática que lo verifica. Así, «pasa» o «falla» no depende de quien lo mire.

## 1. Niveles, técnicas y herramientas

| Nivel | Qué verifica | Herramienta | Dónde |
|---|---|---|---|
| **Unitario** | Cada módulo de lógica por separado: motor, estados, almacén, privacidad, exportación, banco, fechas, código, resorte y las estrategias de respuesta (con dobles de OCR y de reconocimiento de voz) | `node --test`, sin dependencias | `tests/*.test.js` |
| **Integración** | Los módulos reales juntos, en el orden en que los usan las pantallas: almacén sobre el adaptador de IndexedDB, estados, fachada con el motor, catálogo real y exportación | `node --test` | `tests/integracion.test.js`, `tests/servicio-evaluacion.test.js` |
| **Sistema** | La app completa en un navegador real: IndexedDB, migración, cierre, exportación, modo sin internet, tiempos y consola sin errores | Playwright con Chromium | `scripts/verificar-navegador.py` |
| **Humo** | La imagen Docker publicada responde: `/health`, la página, los módulos y la versión | Node | `scripts/smoke.mjs` (en el CI) |
| **Aceptación** | Que la app sirve para evaluar defensas reales | Revisión con el cliente | Retroalimentación del 24-11-2026 y acta de aceptación |

**Técnicas de diseño de casos**

- **Particiones de equivalencia:** códigos válidos e inválidos (corto, largo, con símbolos, RUT, teléfono, correo) y valores de una marca (1, 0, `null`, inválido).
- **Valores límite:** el código de 2, 3, 12 y 13 caracteres; el marco de 200 caracteres; los teléfonos de 8, 9 y 10 dígitos.
- **Tabla de decisión:** las 16 combinaciones de 1 y 0 de la regla conjuntiva (RN1), más los casos con criterios sin evaluar (RN3).
- **Transición de estados:** la tabla completa de 3 estados × 5 operaciones (`tests/estados-sesion.test.js`).
- **Casos de uso:** flujo principal y alternativos de CU-07 (cerrar), incluido el almacenamiento lleno (6a).
- **Dobles de prueba:** las estrategias de RF-14 reciben el OCR y la clase de reconocimiento de voz por el constructor; las pruebas les pasan dobles, así que corren en Node sin cámara, micrófono ni internet.
- **Mutación:** 16 errores introducidos a propósito en las reglas de negocio (`scripts/mutantes.mjs`).

## 2. Criterios de entrada y de salida

### Entrada (cuándo se puede empezar a probar un cambio)

- Hay una rama propia y un pull request hacia `main`: nadie prueba sobre `main` directamente.
- El cambio dice qué requisito, regla o tarea del cliente atiende (RF, RN o punto de la retroalimentación).
- Si el cambio agrega una regla, trae su prueba en el mismo PR.
- El código pasa el lint (`npm run lint`) antes de pedir revisión.
- Si se agregó un archivo que la app sirve, está en `ARCHIVOS` de `service-worker.js` (lo revisa `tests/sin-internet.test.js`).

### Salida (cuándo un cambio se puede integrar en `main`)

- Las **204 pruebas** pasan (`npm test`), sin pruebas omitidas.
- Se cumplen las **3 métricas** de la sección 4, y el pipeline queda en verde.
- La mutación no deja vivo ningún error de las reglas RN1, RN3, RN4 ni RN5.
- Si el cambio se ve en la app, se revisó a 360 px sin desplazamiento horizontal ni errores en la consola, y también **sin internet**.
- Otra persona del equipo aprobó el pull request.

### Suspensión

Si falla una prueba de las reglas que no se rompen (RN1 a RN5) o el modo sin internet, el cambio no se integra hasta corregirlo. No se ajusta la prueba para que pase, salvo que la prueba misma esté mal, y eso se explica en el PR.

## 3. Casos de prueba

| ID | Requisito | Nivel | Técnica | Entrada | Resultado esperado | Prueba automática |
|---|---|---|---|---|---|---|
| CP-01 | RN1, RF-07 | Unitario | Tabla de decisión | Las 16 combinaciones de 1 y 0 en C1 a C4 | PEH = 1 solo con los cuatro en 1; si no, 0 | `motor` › «las 16 combinaciones de 1 y 0…» |
| CP-02 | RN1, RF-08 | Unitario | Partición | C1 = 1, C2 = 1, C3 = 0, C4 = 1 | PEH = 0, fallidos = [C3] | `motor` › «un solo criterio en 0 reprueba…» |
| CP-03 | RN3, RF-05 | Unitario | Partición | C3 = `null`, los demás con valor | Sin veredicto (`peh = null`), falta = [C3] | `motor` › «un criterio en null deja el veredicto sin calcular» |
| CP-04 | RN3 | Unitario | Partición | C1 = `null` y C2 = 0 | Sin veredicto: «sin evaluar» no es 0 | `motor` › «sin evaluar no es 0…» |
| CP-05 | RNF-07 | Unitario | Determinismo | Las mismas marcas, dos veces | El mismo resultado | `motor` › «el mismo resultado ante las mismas entradas» |
| CP-06 | RN5 | Unitario | Valor límite | Código de 2 y de 3 caracteres | 2: rechazado; 3: aceptado | `privacidad` › «código: 2 caracteres se rechaza y 3 se acepta» |
| CP-07 | RN5 | Unitario | Valor límite | Código de 12 y de 13 caracteres | 12: aceptado; 13: rechazado | `privacidad` › «código: 12 caracteres se acepta y 13 se rechaza» |
| CP-08 | RN5, RNF-11 | Unitario | Partición | `123456785` (RUT sin puntos) y `912345678` (celular) | Rechazado: «parece un RUT» o «un teléfono» | `privacidad` › «crearSesion rechaza un código que es un RUT o un teléfono» |
| CP-09 | RN5 | Unitario | Partición | 2.000 códigos generados | Ninguno se confunde con un dato personal | `privacidad` › «ningún código generado… parece un dato personal» |
| CP-10 | RN4 | Unitario | Transición de estados | Marcar, pausar, retomar y descartar una sesión cerrada | Todas se rechazan y nada cambia | `estados-sesion` (tabla 3 × 5) y `almacen` › «una sesión cerrada es inmutable» |
| CP-11 | RN1 | Unitario | Partición | Cerrar informando PEH = 1 con C3 en 0 | Se rechaza y no se guarda | `estados-sesion` › «se rechaza un PEH equivocado…» |
| CP-12 | Punto 2.6 a | Unitario | Caso de uso | Dos toques seguidos en «Cerrar sesión» | Un solo registro, sin cambios | `almacen` › «un doble toque al cerrar deja un solo registro» |
| CP-13 | RNF-08 | Unitario | Caso de uso | Marcar y recargar | La marca sigue ahí | `almacenamiento` › «al abrir lee lo que ya estaba guardado» |
| CP-14 | CU-07, 6a | Unitario | Caso de uso (alternativo) | Disco lleno al cerrar | Avisa; la sesión sigue abierta con sus marcas | `almacenamiento` › «cierre que no se puede guardar…» |
| CP-15 | ERS §3.3.2 | Integración | Caso de uso | Sesiones de la 1.0 en `localStorage` y primera apertura de la 1.1 | Se copian a IndexedDB y se exportan igual | `integracion` › «actualizar de la 1.0 a la 1.1…» |
| CP-16 | HU-04, HU-05 | Integración | Caso de uso (principal) | Cátedra; C3 = 0 con la causa C3-I01; recargar; cerrar; filtrar; exportar | PEH = 0, «Falló: C3», fila CSV con la causa y la versión del catálogo | `integracion` › «HU-04 y HU-05…» |
| CP-17 | RN3, punto 2.1 | Integración | Caso de uso (error) | C3 «no evaluable» e intentar cerrar | Rechazado; la sesión sigue abierta con su causa; al marcar C3 se cierra | `integracion` › «flujo de error (RN3)…» |
| CP-18 | RN4 | Integración | Caso de uso (error) | Marcar o cerrar otra vez una sesión cerrada | Rechazado; lo guardado no cambia | `integracion` › «flujo de error (RN4)…» |
| CP-19 | RF-11 | Unitario | Partición | Exportar a CSV | BOM UTF-8, separador «;», columnas en el orden de la tabla 1 | `exportar` › «el CSV empieza con BOM…» y «…campos en orden» |
| CP-20 | RF-11, OCP | Unitario | Contrato | Cada botón `data-exportar` de `index.html` | Su formato está registrado; `toString` no pasa por formato | `exportar` › «cada botón data-exportar…» y «un nombre heredado…» |
| CP-21 | RNF-06, HU-06 | Unitario | Contrato | Los archivos de `css`, `js`, `data` e `iconos` | Todos están en la caché del service worker | `sin-internet` › «cada archivo que la app sirve está en la caché…» |
| CP-22 | RNF-06, HU-06 | Sistema | Caso de uso | Sin internet: recargar, evaluar y cerrar | La app carga desde la caché y cierra con su veredicto | `verificar-navegador.py` › «sin internet: carga, evalúa y cierra» |
| CP-23 | RNF-01 | Sistema | Rendimiento | 1.000 cálculos del veredicto en Chromium | Menos de 100 ms cada uno | `verificar-navegador.py` › «calcularVeredicto < 100 ms» |
| CP-24 | RF-13 | Unitario | Partición | Banco importado sin `marco` o con un marco de más de 200 caracteres | Sin marco: se importa con aviso; más de 200: se rechaza | `banco` › «avisa (sin rechazar)…» y «rechaza un marco que… supera el largo máximo» |
| CP-25 | RF-14, RN5 | Unitario | Partición | Respuesta con un RUT, un correo o un teléfono; y con números comunes | Con dato personal: no se guarda y se conserva la anterior; números comunes: sin aviso | `respuesta` › «Almacén: no guarda una respuesta con datos personales…» y «Escrita: un texto con números comunes no da aviso» |
| CP-26 | RF-14, RN4 | Unitario | Transición de estados | Cambiar la respuesta de una sesión cerrada | Rechazado; la respuesta queda como se cerró | `respuesta` › «Almacén: solo con la sesión abierta; cerrada es inmutable (RN4)» |
| CP-27 | RF-14, RN1 | Unitario | Partición | Las mismas marcas con y sin respuesta | El veredicto no cambia: la respuesta nunca entra en el cálculo | `respuesta` › «Almacén: la respuesta nunca cambia el veredicto (RN1)» |
| CP-28 | RF-11, RF-14 | Unitario | Partición | Respuesta que empieza con `=`, `+`, `-`, `@` o tabulación | Sale en el CSV con un apóstrofo delante (inyección de fórmulas) | `respuesta` › «CSV: neutraliza textos que Excel ejecutaría como fórmula» |
| CP-29 | RF-14, RNF-04 | Unitario | Caso de uso (error) | Foto sin OCR instalado; dictado sin permiso de micrófono o sin red | Avisa para escribir a mano y el campo no se pierde | `respuesta` › «Foto: sin OCR instalado…» y «Voz: sin permiso de micrófono o sin red…» |

## 4. Métricas con umbral

Las tres las revisa el pipeline (`.github/workflows/ci.yml`) en cada pull request. Si una no se cumple, el PR queda en rojo.

| Métrica | Qué mide | Umbral | Valor en la 1.1.0 | Comando |
|---|---|---|---|---|
| **Complejidad ciclomática** | Caminos independientes de cada función | 10 o menos por función (además: anidamiento de 3 o menos y 4 parámetros o menos) | Ninguna función la supera | `npm run lint` |
| **Cobertura del dominio** | Líneas, ramas y funciones de los módulos de lógica que ejecutan las pruebas | 80 % o más en las tres | 97,0 % de líneas, 97,4 % de ramas y 97,1 % de funciones | `npm run cobertura` |
| **Puntaje de mutación** | Errores introducidos a propósito que las pruebas detectan | 90 % o más | 100 % (16 de 16) | `npm run mutantes` |

### Interpretación

- **La complejidad mide qué tan difícil es entender y probar una función.** Con 10 o menos, cada función se explica en voz alta y se cubre con pocos casos. Cuando `validarBanco` llegó a 20, se dividió en funciones más chicas que se prueban por separado, sin cambiar sus mensajes. Su límite: una función simple puede estar mal, y una de complejidad 11 puede ser clara. Por eso se usa como alarma, no como nota.
- **La cobertura dice qué se ejecutó, no qué se verificó.** Una prueba sin aserciones también cubre líneas. Además, no mide las pantallas (`js/pantallas/`), porque Node no tiene DOM; esas se verifican en Chromium (CP-22 y CP-23) y a mano a 360 px. El 80 % es un piso: el valor real está muy por encima, y bajar de ahí indica que se agregó lógica sin pruebas.
- **La mutación responde lo que la cobertura no puede: si las pruebas notan un error.** Las primeras corridas dejaron vivos dos errores con la cobertura alta. Uno era aceptar PEH = 1 con un criterio fallido, que la prueba no revisaba. Se agregaron las pruebas que faltaban. Su límite: solo prueba los 16 errores elegidos, que cubren las reglas que no se rompen.

**En conjunto:** la complejidad mantiene el código fácil de probar, la cobertura muestra que se ejecutó, y la mutación, que se verificó. Ninguna sola basta.

## 5. Cómo correr todo

```bash
npm test                 # 204 pruebas (unitarias, integración y contrato)
npm run cobertura        # cobertura con umbral del 80 %
npm run mutantes         # 26 errores a propósito; umbral del 90 %
npm run lint             # complejidad ≤ 10 (descarga ESLint con npx; no queda como dependencia)
python3 scripts/verificar-navegador.py   # sistema en Chromium (requiere Playwright)
```

### Demostración en vivo: introducir un error

1. En `js/motor.js`, cambiar `fallidos.length === 0 ? 1 : 0` por `fallidos.length <= 1 ? 1 : 0`, como si un solo 0 aprobara.
2. Correr `npm test`: fallan **10 pruebas**, entre ellas CP-01, CP-02, CP-11 y CP-16. Como el almacén y la fachada también calculan el veredicto con el motor, el error se nota en varios niveles.
3. Deshacer el cambio con `git checkout -- js/motor.js`.
