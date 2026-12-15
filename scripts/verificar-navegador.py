"""Verificación del PEH Toolkit en un navegador real (Chromium, con Playwright).

Cubre lo que `node --test` no puede probar, porque Node no tiene IndexedDB,
service worker ni pantalla:
  1. Migración: los datos de la versión anterior (localStorage) pasan a IndexedDB.
  2. Historia completa, cronometrada: crear, marcar C1-C4 y cerrar en < 10 s.
  3. Caso aprobado (PEH = 1) y caso fallido (PEH = 0, con su micro-guía).
  4. Persistencia: tras recargar, todo sigue ahí (lectura desde IndexedDB).
  5. Flujo de error: un código que es un RUT bloquea «Crear sesión» (RN5).
  6. Exportación CSV: UTF-8 con BOM y separador «;».
  7. Sin internet: con la red cortada, la app carga y evalúa.
  8. Latencia de las operaciones del dominio (< 100 ms).
  9. Sin errores en la consola.
 11. Modo oscuro: sigue al sistema por omisión, el interruptor alterna y
     guarda solo 'light' o 'dark', y la elección gana al sistema al recargar.
 10. Respuesta del evaluado (RF-14): las tres pestañas, el guardado en
     IndexedDB, el aviso anti-PII que impide guardar y cerrar, la respuesta
     en el resultado y como última columna del CSV. La voz usa un
     reconocimiento falso inyectado en la página (sin micrófono). La foto usa
     una imagen generada y el CDN de Tesseract.js interceptado: primero
     caído (debe ofrecer escribir a mano) y luego con un Tesseract falso con
     CORS (debe cargarlo con la CSP real, extraer el texto y sumarlo).

Uso (con la app servida en BASE_URL, por defecto http://127.0.0.1:8765):
    python3 -m http.server 8765 &
    python3 scripts/verificar-navegador.py
Requiere: pip install playwright && playwright install chromium
"""

import base64
import json
import os

# El service worker vuelve a pedir lo que pide la página; para interceptar
# también esas peticiones (el CDN de Tesseract), Chromium necesita esta opción.
os.environ.setdefault("PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS", "1")
import sys
import time

from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8765").rstrip("/") + "/"
resultados = []

# Reconocimiento de voz falso: «oye» una frase y termina al detenerlo.
VOZ_FALSA = """
window.SpeechRecognition = class {
  start() {
    setTimeout(() => this.onresult?.({ resultIndex: 0, results: [
      Object.assign([{ transcript: 'dictado de prueba' }], { isFinal: true }) ] }), 100);
  }
  stop() { setTimeout(() => this.onend?.(), 10); }
};
"""

CDN_TESSERACT = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js"

# Tesseract.js falso que sirve el CDN interceptado: crea un worker en español,
# informa progreso como el real y devuelve un texto fijo.
TESSERACT_FALSO = """
window.Tesseract = {
  createWorker: async (idioma, oem, opciones) => {
    window.__ocrIdioma = idioma;
    opciones.logger({ status: 'loading language traineddata', progress: 1 });
    return {
      recognize: async () => {
        opciones.logger({ status: 'recognizing text', progress: 1 });
        return { data: { text: '  texto escaneado de prueba \\n' } };
      },
    };
  },
};
"""

# PNG de 1×1 píxel para la pestaña «Foto / Escaneo».
PNG = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
)


def comprobar(nombre, condicion, detalle=""):
    resultados.append((nombre, bool(condicion), detalle))
    print(f"{'ok   ' if condicion else 'FALLA'} {nombre}{' · ' + detalle if detalle else ''}")


def leer_indexeddb(pagina):
    return pagina.evaluate(
        """() => new Promise((ok, mal) => {
            const pedido = indexedDB.open('peh-toolkit');
            pedido.onerror = () => mal(pedido.error);
            pedido.onsuccess = () => {
                const base = pedido.result;
                const datos = {};
                const t = base.transaction('claves', 'readonly');
                const c = t.objectStore('claves').openCursor();
                c.onsuccess = () => { const r = c.result; if (r) { datos[r.key] = r.value; r.continue(); } };
                t.oncomplete = () => { base.close(); ok(datos); };
            };
        })"""
    )


def evaluar(pagina, marcas, codigo=None):
    """Crea una sesión en «Cátedra», marca C1-C4 y la cierra. Devuelve segundos."""
    inicio = time.perf_counter()
    pagina.locator('input[name="contexto"][value="catedra"]').check(force=True)
    if codigo:
        pagina.fill("#codigo-evaluado", codigo)
    pagina.click("#boton-crear")
    pagina.wait_for_selector("#pantalla-sesion:not(.oculto)")
    for criterio, valor in marcas.items():
        pagina.click(f'.criterio[data-criterio="{criterio}"] .boton-marca[data-valor="{valor}"]')
    pagina.click("#boton-cerrar")
    aceptar_dialogo(pagina)
    pagina.wait_for_selector("#pantalla-resultado:not(.oculto)")
    return time.perf_counter() - inicio


def esperar(condicion, segundos=10):
    """Espera sin evaluar texto como JavaScript: la CSP de la página lo prohíbe."""
    limite = time.perf_counter() + segundos
    while not condicion():
        if time.perf_counter() > limite:
            raise TimeoutError("la condición no se cumplió a tiempo")
        time.sleep(0.05)


def respuesta_guardada(pagina):
    sesiones = json.loads(leer_indexeddb(pagina).get("peh.sesiones", "[]"))
    abiertas = [s for s in sesiones if s["estado"] == "abierta"]
    return abiertas[-1].get("respuestaRegistrada") if abiertas else None


def etiqueta_marco(pagina):
    # Como la ve la persona: la hoja de estilos la pasa a mayúsculas.
    return pagina.inner_text("#pregunta-marco-etiqueta").strip()


def verificar_etiqueta_marco(pagina):
    comprobar(
        "marco de referencia: etiqueta genérica al abrir",
        etiqueta_marco(pagina) == "MARCO DE REFERENCIA · EXPLÍCITO AL EVALUADO",
        etiqueta_marco(pagina),
    )
    esperado = {
        "#pestana-voz": "MARCO DE REFERENCIA · ENÚNCIALO",
        "#pestana-foto": "MARCO DE REFERENCIA · MUÉSTRALO",
        "#pestana-escrita": "MARCO DE REFERENCIA · LÉELO",
    }
    for pestana, texto in esperado.items():
        pagina.click(pestana)
        comprobar(f"marco de referencia: {pestana} cambia la etiqueta", etiqueta_marco(pagina) == texto, etiqueta_marco(pagina))
    pagina.focus("#pestana-escrita")
    pagina.keyboard.press("ArrowLeft")
    comprobar(
        "marco de referencia: con flechas también cambia (← abre «Oral / Voz»)",
        etiqueta_marco(pagina) == "MARCO DE REFERENCIA · ENÚNCIALO",
        etiqueta_marco(pagina),
    )
    pagina.click("#pestana-escrita")


def verificar_respuesta(pagina):
    pagina.click("#boton-crear")
    pagina.wait_for_selector("#pantalla-sesion:not(.oculto)")
    comprobar(
        "respuesta: pestaña «Escrita» activa al abrir",
        pagina.get_attribute("#pestana-escrita", "aria-selected") == "true",
    )
    verificar_etiqueta_marco(pagina)

    pagina.fill("#respuesta-registrada", "Explicó la premisa y su conclusión")
    pagina.wait_for_timeout(700)
    comprobar("respuesta escrita guardada en IndexedDB", respuesta_guardada(pagina) == "Explicó la premisa y su conclusión")

    verificar_senales(pagina)

    pagina.focus("#pestana-escrita")
    pagina.keyboard.press("ArrowRight")
    comprobar(
        "pestañas con flechas: → abre «Foto / Escaneo»",
        pagina.get_attribute("#pestana-foto", "aria-selected") == "true" and pagina.is_visible("#panel-foto"),
    )
    pagina.set_input_files("#respuesta-imagen", {"name": "respuesta.png", "mimeType": "image/png", "buffer": PNG})
    comprobar("foto: muestra la vista previa", pagina.is_visible("#respuesta-vista-previa"))
    # CDN caído (como sin conexión): avisa y deja escribir a mano.
    pagina.context.route(CDN_TESSERACT, lambda ruta: ruta.abort())
    pagina.click("#boton-extraer-texto")
    esperar(lambda: "a mano" in pagina.text_content("#estado-respuesta-proceso"))
    comprobar(
        "foto sin conexión al CDN: avisa revisar la conexión y deja escribir a mano",
        pagina.input_value("#respuesta-registrada") == "Explicó la premisa y su conclusión"
        and "conexión" in pagina.text_content("#estado-respuesta-proceso"),
        pagina.text_content("#estado-respuesta-proceso"),
    )

    # El CDN vuelve: el reintento carga Tesseract (con CORS, bajo la CSP real).
    pagina.context.unroute(CDN_TESSERACT)
    pagina.context.route(
        CDN_TESSERACT,
        lambda ruta: ruta.fulfill(
            status=200,
            content_type="application/javascript",
            headers={"Access-Control-Allow-Origin": "*"},
            body=TESSERACT_FALSO,
        ),
    )
    pagina.click("#boton-extraer-texto")
    esperar(lambda: "Texto extraído" in pagina.text_content("#estado-respuesta-proceso"))
    detalle = pagina.evaluate(
        """() => ({
            idioma: window.__ocrIdioma,
            crossorigin: document.querySelector('script[src*="tesseract"]')?.crossOrigin,
        })"""
    )
    comprobar(
        "foto: reintento con red carga Tesseract.js del CDN y suma el texto en español",
        pagina.input_value("#respuesta-registrada")
        == "Explicó la premisa y su conclusión\n\ntexto escaneado de prueba"
        and detalle == {"idioma": "spa", "crossorigin": "anonymous"},
        str(detalle),
    )
    pagina.context.unroute(CDN_TESSERACT)
    pagina.fill("#respuesta-registrada", "Explicó la premisa y su conclusión")
    pagina.wait_for_timeout(700)

    pagina.click("#pestana-voz")
    pagina.click("#boton-dictar")
    comprobar("voz: el botón pasa a «Detener dictado»", pagina.text_content("#boton-dictar") == "Detener dictado")
    pagina.wait_for_timeout(300)
    pagina.click("#boton-dictar")
    esperar(lambda: pagina.text_content("#boton-dictar") == "Dictar")
    comprobar(
        "voz: la transcripción se suma al campo y se guarda",
        respuesta_guardada(pagina) == "Explicó la premisa y su conclusión\n\ndictado de prueba",
        repr(respuesta_guardada(pagina)),
    )

    pagina.click("#pestana-escrita")
    pagina.fill("#respuesta-registrada", "Su RUT es 12.345.678-5")
    pagina.wait_for_timeout(700)
    comprobar(
        "respuesta con RUT: aviso visible y no se guarda (RN5)",
        "RUT" in pagina.text_content("#aviso-respuesta-pii") and "dictado de prueba" in (respuesta_guardada(pagina) or ""),
    )
    for criterio in ("C1", "C2", "C3", "C4"):
        pagina.click(f'.criterio[data-criterio="{criterio}"] .boton-marca[data-valor="1"]')
    pagina.click("#boton-cerrar")
    aviso = aceptar_dialogo(pagina)
    comprobar(
        "respuesta con RUT: no deja cerrar la sesión (aviso en el diálogo de la app)",
        pagina.is_visible("#pantalla-sesion") and "no está guardada" in aviso,
        aviso[:80],
    )

    pagina.fill("#respuesta-registrada", "=SUMA(A1) respuesta final")
    pagina.click("#boton-cerrar")
    pagina.wait_for_selector("#dialogo-app[open]")
    atributos = pagina.evaluate(
        """() => { const d = document.querySelector('#dialogo-app');
            return { rol: d.getAttribute('role'), modal: d.getAttribute('aria-modal'),
                     foco: document.activeElement.id }; }"""
    )
    pagina.keyboard.press("Escape")
    pagina.wait_for_selector("#dialogo-app:not([open])", state="attached")
    comprobar(
        "diálogo: role=dialog, aria-modal, foco en «Cancelar»; Escape cancela y la sesión sigue abierta",
        atributos == {"rol": "dialog", "modal": "true", "foco": "dialogo-cancelar"}
        and pagina.is_visible("#pantalla-sesion"),
        str(atributos),
    )
    pagina.click("#boton-cerrar")
    aceptar_dialogo(pagina)
    pagina.wait_for_selector("#pantalla-resultado:not(.oculto)")
    comprobar(
        "resultado: muestra la respuesta registrada",
        pagina.text_content("#resultado-respuesta-texto") == "=SUMA(A1) respuesta final",
    )
    with pagina.expect_download() as descarga:
        pagina.click("#boton-exportar-csv")
    lineas = open(descarga.value.path(), encoding="utf-8-sig", newline="").read().split("\r\n")
    comprobar(
        "CSV: respuesta en la última columna, neutralizada contra fórmulas",
        lineas[0].endswith(";respuesta_registrada") and lineas[-1].endswith(";'=SUMA(A1) respuesta final"),
        lineas[-1][-40:],
    )
    pagina.click("#boton-nueva-sesion")
    pagina.wait_for_selector("#pantalla-crear:not(.oculto)")


# Ningún diálogo nativo (alert, confirm): todos son el diálogo de la app.
DIALOGOS_NATIVOS = []


def verificar_senales(pagina):
    """Señales de la respuesta: neutras, ocultas sin texto y sin tocar C1 a C4."""
    marcas_antes = pagina.eval_on_selector_all(
        ".boton-marca", "bs => bs.map(b => b.getAttribute('aria-pressed'))"
    )
    veredicto_antes = pagina.text_content("#estado-veredicto")
    comprobar(
        "señales: visibles con respuesta y con C1 a C4",
        pagina.is_visible("#senales-respuesta")
        and pagina.locator("#senales-criterios dt").count() == 4,
    )
    texto = pagina.text_content("#senales-respuesta")
    comprobar(
        "señales: título orientativo y sin proponer 1 o 0",
        "la evaluación oficial la realiza la persona" in texto
        and "Vale 1" not in texto and "Vale 0" not in texto
        and "cumple" not in texto.replace("no deciden", ""),
        texto[:200],
    )
    pagina.fill("#respuesta-registrada", "Yo decidí esto porque la premisa sostiene la conclusión.")
    comprobar(
        "señales: se actualizan al escribir (conector «porque»)",
        "«porque»" in pagina.text_content("#senales-criterios"),
    )
    marcas_despues = pagina.eval_on_selector_all(
        ".boton-marca", "bs => bs.map(b => b.getAttribute('aria-pressed'))"
    )
    comprobar(
        "señales: no marcan C1 a C4 ni cambian el veredicto (regla 1)",
        marcas_antes == marcas_despues and pagina.text_content("#estado-veredicto") == veredicto_antes,
    )
    pagina.fill("#respuesta-registrada", "")
    comprobar("señales: se ocultan con la respuesta vacía", not pagina.is_visible("#senales-respuesta"))
    pagina.fill("#respuesta-registrada", "Explicó la premisa y su conclusión")
    pagina.wait_for_timeout(700)


def aceptar_dialogo(pagina):
    """Espera el diálogo de la app, devuelve su mensaje y pulsa «Aceptar»."""
    pagina.wait_for_selector("#dialogo-app[open]")
    mensaje = pagina.text_content("#dialogo-mensaje")
    pagina.click("#dialogo-aceptar")
    pagina.wait_for_selector("#dialogo-app:not([open])", state="attached")
    return mensaje


def verificar_navegacion(pagina):
    """«Anterior» y «Siguiente» de la pregunta sugerida, a 360 px."""
    pagina.locator('input[name="contexto"][value="catedra"]').check(force=True)
    pagina.click("#boton-crear")
    pagina.wait_for_selector("#pantalla-sesion:not(.oculto)")
    pagina.wait_for_timeout(300)
    primera = pagina.text_content("#pregunta-texto")
    al_inicio = pagina.is_disabled("#boton-anterior")
    pagina.click("#boton-siguiente")
    segunda = pagina.text_content("#pregunta-texto")
    pagina.click("#boton-anterior")
    de_vuelta = pagina.text_content("#pregunta-texto")
    pagina.click("#boton-siguiente")
    otra_vez = pagina.text_content("#pregunta-texto")
    comprobar(
        "pregunta: «Anterior» apagado al inicio; «Siguiente» y «Anterior» recorren el mismo camino",
        al_inicio and segunda != primera and de_vuelta == primera and otra_vez == segunda,
    )
    medidas = pagina.evaluate(
        """() => [...document.querySelectorAll('#pregunta-acciones button')].map((b) => ({
            texto: b.textContent.trim(), cortado: b.scrollWidth > b.clientWidth,
            izq: Math.round(b.getBoundingClientRect().left), arriba: Math.round(b.getBoundingClientRect().top) }))"""
    )
    orden = [m["texto"] for m in medidas]
    comprobar(
        "pregunta a 360 px: Anterior | Editar | Agregar | Siguiente en 2 × 2, sin cortar texto ni desbordar",
        orden == ["‹ Anterior", "Editar", "Agregar", "Siguiente ›"]
        and not any(m["cortado"] for m in medidas)
        and medidas[0]["arriba"] == medidas[1]["arriba"] < medidas[2]["arriba"] == medidas[3]["arriba"]
        and medidas[0]["izq"] == medidas[2]["izq"]
        and not pagina.evaluate("document.documentElement.scrollWidth > innerWidth"),
        str(medidas),
    )
    pagina.click("#boton-pausar")
    pagina.wait_for_selector("#pantalla-crear:not(.oculto)")
    # Lo que sigue crea otra sesión: se vuelve a elegir el contexto.
    pagina.locator('input[name="contexto"][value="catedra"]').check(force=True)


def tema_actual(pagina):
    return pagina.evaluate(
        """() => ({
            tema: document.documentElement.dataset.theme,
            texto: document.querySelector('#boton-tema .texto-tema').textContent,
            etiqueta: document.querySelector('#boton-tema').getAttribute('aria-label'),
            pulsado: document.querySelector('#boton-tema').getAttribute('aria-pressed'),
            fondo: getComputedStyle(document.documentElement).backgroundColor,
            guardado: localStorage.getItem('pehToolkit:tema'),
        })"""
    )


def verificar_tema(pagina):
    pagina.emulate_media(color_scheme="dark")
    pagina.evaluate("() => localStorage.removeItem('pehToolkit:tema')")
    pagina.reload()
    pagina.wait_for_selector("#pantalla-crear:not(.oculto)")
    estado = tema_actual(pagina)
    comprobar(
        "tema: sin elección, sigue al sistema (oscuro grafito, botón «Modo claro»)",
        estado["tema"] == "dark"
        and estado["texto"] == "Modo claro"
        and estado["etiqueta"] == "Cambiar a modo claro"
        and estado["pulsado"] is None
        and estado["fondo"] == "rgb(22, 22, 24)",
        str(estado),
    )
    pagina.click("#boton-tema")
    estado = tema_actual(pagina)
    comprobar(
        "tema: el botón pasa a claro, dice «Modo oscuro» y guarda solo «light»",
        estado["tema"] == "light"
        and estado["texto"] == "Modo oscuro"
        and estado["etiqueta"] == "Cambiar a modo oscuro"
        and estado["guardado"] == "light",
        str(estado),
    )
    pagina.reload()
    pagina.wait_for_selector("#pantalla-crear:not(.oculto)")
    comprobar("tema: la elección guardada gana al sistema al recargar", tema_actual(pagina)["tema"] == "light")
    pagina.evaluate("() => localStorage.removeItem('pehToolkit:tema')")
    pagina.emulate_media(color_scheme="light")


def main():
    with sync_playwright() as p:
        navegador = p.chromium.launch()
        contexto = navegador.new_context(viewport={"width": 360, "height": 780}, accept_downloads=True)
        contexto.add_init_script(VOZ_FALSA)
        pagina = contexto.new_page()
        errores = []
        # El CDN de Tesseract caído a propósito (paso 10) deja un error de red
        # esperado en la consola: no cuenta.
        pagina.on(
            "console",
            lambda m: errores.append(m.text)
            if m.type == "error" and not (m.location or {}).get("url", "").startswith("https://cdn.jsdelivr.net/")
            else None,
        )
        pagina.on("pageerror", lambda e: errores.append(str(e)))
        pagina.on("dialog", lambda d: (DIALOGOS_NATIVOS.append(d.message), d.dismiss()))

        # 1. Migración desde la versión anterior (v6 guardaba en localStorage).
        pagina.goto(BASE + "manifest.json")
        anterior = {
            "id": "sesion-v6",
            "codigoEvaluado": "OLD1",
            "contexto": "aula",
            "estado": "pausada",
            "fechaInicio": "2026-12-01T10:00:00-03:00",
            "fechaCierre": None,
            "marcas": {"C1": 1, "C2": None, "C3": None, "C4": None},
            "peh": None,
            "criteriosFallidos": [],
        }
        pagina.evaluate("s => localStorage.setItem('peh.sesiones', JSON.stringify([s]))", anterior)
        pagina.goto(BASE)
        pagina.wait_for_selector("#pantalla-crear:not(.oculto)")
        tipo = pagina.evaluate("document.documentElement.dataset.almacenamiento")
        comprobar("almacenamiento elegido: IndexedDB", tipo == "indexeddb", tipo)
        datos = leer_indexeddb(pagina)
        comprobar("la sesión de la versión anterior se copió a IndexedDB", "OLD1" in datos.get("peh.sesiones", ""))
        comprobar("y aparece en «Sesiones sin cerrar»", pagina.locator("text=OLD1").count() > 0)

        # 2 y 3. Historia completa cronometrada, caso aprobado.
        segundos = evaluar(pagina, {"C1": 1, "C2": 1, "C3": 1, "C4": 1})
        veredicto = pagina.text_content(".veredicto-titulo")
        comprobar("caso aprobado: Veredicto PEH = 1", veredicto.strip() == "Veredicto PEH = 1", veredicto)
        comprobar("crear, marcar 4 y cerrar toma menos de 10 s (automatizado)", segundos < 10, f"{segundos:.2f} s")

        # Exportación CSV desde el resultado.
        with pagina.expect_download() as descarga:
            pagina.click("#boton-exportar-csv")
        ruta = descarga.value.path()
        crudo = open(ruta, "rb").read()
        comprobar("CSV con BOM UTF-8", crudo.startswith(b"\xef\xbb\xbf"))
        texto = crudo.decode("utf-8-sig")
        comprobar("CSV con separador «;» y el veredicto", ";catedra;" in texto and texto.count(";") > 10)

        # Caso fallido, con diagnóstico.
        pagina.click("#boton-nueva-sesion")
        pagina.wait_for_selector("#pantalla-crear:not(.oculto)")
        evaluar(pagina, {"C1": 1, "C2": 1, "C3": 0, "C4": 1})
        veredicto = pagina.text_content(".veredicto-titulo")
        comprobar("caso fallido: Veredicto PEH = 0", veredicto.strip() == "Veredicto PEH = 0", veredicto)
        comprobar("diagnóstico: «Falló: C3» con micro-guía", pagina.locator("text=Falló: C3").count() == 1)

        # 4. Persistencia tras recargar.
        pagina.reload()
        pagina.wait_for_selector("#pantalla-crear:not(.oculto)")
        datos = leer_indexeddb(pagina)
        sesiones = json.loads(datos["peh.sesiones"])
        cerradas = [s for s in sesiones if s["estado"] == "cerrada"]
        comprobar("tras recargar, IndexedDB tiene las 2 sesiones cerradas", len(cerradas) == 2)
        comprobar(
            "el veredicto guardado lo calculó el almacén (RN1)",
            sorted(s["peh"] for s in cerradas) == [0, 1],
        )

        # 5. Flujo de error: código con un RUT.
        pagina.locator('input[name="contexto"][value="aula"]').check(force=True)
        pagina.fill("#codigo-evaluado", "12345678-5")
        pagina.fill("#codigo-evaluado", "123456785")
        aviso = pagina.text_content("#aviso-dato-personal")
        comprobar("código con RUT: «Crear sesión» deshabilitado", pagina.is_disabled("#boton-crear"))
        comprobar("código con RUT: aviso visible", "parece un RUT" in aviso, aviso)
        pagina.click("#boton-otro-codigo")
        comprobar("«Otro código» lo reemplaza y habilita crear", pagina.is_enabled("#boton-crear"))

        # 12. Anterior y Siguiente de la pregunta sugerida.
        verificar_navegacion(pagina)

        # 10. Respuesta del evaluado (RF-14).
        verificar_respuesta(pagina)

        # 8. Latencia del dominio, en el navegador.
        latencia = pagina.evaluate(
            """async () => {
                const motor = await import('./js/motor.js');
                const t0 = performance.now();
                for (let i = 0; i < 1000; i++) motor.calcularVeredicto({C1:1,C2:1,C3:0,C4:1});
                const t1 = performance.now();
                return (t1 - t0) / 1000;
            }"""
        )
        comprobar("calcularVeredicto < 100 ms", latencia < 100, f"{latencia * 1000:.1f} µs promedio")

        # 7. Sin internet: el service worker ya guardó la app.
        pagina.evaluate("navigator.serviceWorker.ready")
        pagina.wait_for_timeout(500)
        contexto.set_offline(True)
        pagina.reload()
        pagina.wait_for_selector("#pantalla-crear:not(.oculto)")
        segundos = evaluar(pagina, {"C1": 1, "C2": 0, "C3": 1, "C4": 1})
        comprobar(
            "sin internet: carga, evalúa y cierra",
            pagina.text_content(".veredicto-titulo").strip() == "Veredicto PEH = 0",
            f"{segundos:.2f} s",
        )
        contexto.set_offline(False)

        # 11. Modo oscuro.
        verificar_tema(pagina)

        comprobar("ningún alert ni confirm nativo del navegador", not DIALOGOS_NATIVOS, str(DIALOGOS_NATIVOS)[:200])
        comprobar("sin errores en la consola", not errores, "; ".join(errores)[:300])
        navegador.close()

    fallas = [r for r in resultados if not r[1]]
    print(f"\n{len(resultados) - len(fallas)} de {len(resultados)} comprobaciones pasaron.")
    sys.exit(1 if fallas else 0)


if __name__ == "__main__":
    main()
