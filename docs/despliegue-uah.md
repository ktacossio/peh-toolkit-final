# Despliegue del PEH Toolkit en un servidor de la UAH

La app es estática: HTML, CSS, JavaScript y JSON. No necesita base de datos, backend ni claves. Desplegarla es servir esos archivos por **HTTPS**. Hay dos caminos según lo que entregue la universidad:

| Lo que da la UAH | Camino | Tiempo estimado |
|---|---|---|
| Una máquina virtual con acceso SSH y Docker (o permiso para instalarlo) | **A. Docker** (recomendado: el mismo contenedor que prueba el pipeline) | 20–30 min |
| Un espacio web ya servido por Apache o Nginx (por ejemplo, `public_html`) | **B. Copiar los archivos** | 10–15 min |

## Requisito que no se puede saltar: HTTPS

El navegador solo registra el service worker en `https://` (o en `localhost`). Sin HTTPS, la app abre, pero **no funciona sin internet** y no se puede instalar. Antes de empezar, hay que confirmar con la UAH que la dirección final tendrá HTTPS, por ejemplo `https://<servidor>.uah.cl/peh/`.

La app usa rutas relativas, así que funciona igual en la raíz (`https://peh.uah.cl/`) que en una subcarpeta (`https://servidor.uah.cl/peh/`).

---

## Camino A: Docker en una máquina virtual

### 1. Preparar el servidor (una vez)

```bash
ssh usuario@<servidor>.uah.cl
docker --version && docker compose version   # si falta: pedir a TI que lo instale
git --version
```

### 2. Traer la versión etiquetada

```bash
git clone https://github.com/ktacossio/peh-toolkit-final.git
cd peh-toolkit
git checkout v1.1.0          # siempre una versión etiquetada, nunca «lo último» de main
cp .env.example .env         # APP_VERSION=1.1.0, PUERTO=8080, HOST_IP=127.0.0.1
```

### 3. Construir y levantar

```bash
docker compose up -d --build --wait
docker compose ps                         # STATUS debe decir «healthy»
node scripts/smoke.mjs                    # si el servidor tiene Node 18+
# sin Node: curl -s http://127.0.0.1:8080/health   →  ok
```

La construcción corre las pruebas (`node --test`) dentro de la imagen. Si alguna falla, no se construye nada y la versión anterior sigue funcionando.

### 4. Publicar con HTTPS

El contenedor escucha solo en `127.0.0.1:8080`. El servidor web de la UAH, que ya tiene el certificado, lo publica hacia afuera.

Si el servidor usa **Nginx**, se agrega dentro del `server { listen 443 ssl; … }` existente:

```nginx
# En una subcarpeta: https://<servidor>.uah.cl/peh/
location = /peh { return 301 /peh/; }   # sin la barra final, redirige
location /peh/ {
    proxy_pass http://127.0.0.1:8080/;   # la barra final quita «/peh» al reenviar
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Proto https;
}
```

Si usa **Apache** (con `mod_proxy` y `mod_proxy_http`), dentro del `<VirtualHost *:443>`:

```apache
ProxyPass        /peh/ http://127.0.0.1:8080/
ProxyPassReverse /peh/ http://127.0.0.1:8080/
```

Después se recarga el servidor web: `sudo nginx -t && sudo systemctl reload nginx`, o `sudo apachectl configtest && sudo systemctl reload apache2`.

Si nadie maneja un certificado en esa máquina, TI puede emitir uno, o se puede usar Let's Encrypt (`certbot --nginx`) si el dominio apunta al servidor.

### 5. Actualizar a una versión nueva

```bash
git fetch --tags && git checkout v1.2.0
sed -i 's/^APP_VERSION=.*/APP_VERSION=1.2.0/' .env
docker compose up -d --build --wait
```

Para volver atrás, se hace lo mismo con la etiqueta anterior. Las sesiones de los evaluadores no se pierden, porque están en sus navegadores y no en el servidor.

---

## Camino B: copiar los archivos a un espacio web existente

### 1. Preparar la carpeta (en el computador del equipo)

```bash
git checkout v1.1.0
node --test                                    # las pruebas deben pasar antes de publicar
mkdir -p publicar
cp -r index.html manifest.json sw.js css js data icons vendor publicar/
printf '{"version":"1.1.0"}\n' > publicar/version.json
```

Esto copia solo lo que usa el navegador: ni `tests/`, ni `docs/`, ni `.git`.

### 2. Subirla

```bash
rsync -av --delete publicar/ usuario@<servidor>.uah.cl:~/public_html/peh/
# o, sin rsync: scp -r publicar/* usuario@<servidor>.uah.cl:~/public_html/peh/
```

### 3. Ajustes del servidor web

En **Apache**, se crea `~/public_html/peh/.htaccess`:

```apache
AddType text/javascript .js
<FilesMatch "^(index\.html|sw\.js|manifest\.json|version\.json)$">
  Header set Cache-Control "no-cache"
</FilesMatch>
Header always set X-Content-Type-Options "nosniff"
Header always set Content-Security-Policy "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
```

En **Nginx**, se copia el bloque `server` de `deploy/nginx.conf`, ajustando `root` y `listen`.

---

## Checklist de verificación (después de cualquiera de los dos caminos)

- [ ] `https://<url>/health` responde `ok` (camino A) y `https://<url>/version.json` muestra la versión esperada.
- [ ] `BASE_URL=https://<url> node scripts/smoke.mjs` termina con «Humo: todo responde».
- [ ] En un celular, con la app abierta: crear una sesión, marcar C1–C4 en 1 y cerrar muestra «Veredicto PEH = 1».
- [ ] Otra sesión con C3 en 0 muestra «Veredicto PEH = 0» y «Falló: C3» con su micro-guía.
- [ ] Recargar la página: la sesión sigue en el historial. En las herramientas del navegador, *Application → IndexedDB → peh-toolkit* tiene las sesiones.
- [ ] Activar el modo avión y recargar: la app abre y se puede evaluar.
- [ ] «Exportar CSV» descarga un archivo que Excel abre con las tildes bien y en columnas.
- [ ] Escribir `123456785` como código: «Crear sesión» queda deshabilitado con el aviso «parece un RUT».
- [ ] El navegador ofrece «Instalar app» o «Agregar a inicio».
- [ ] Actualizar el enlace en el README, en «Acerca de» y en el informe: la URL de la UAH reemplaza la de GitHub Pages, que queda como respaldo.

`python3 scripts/verificar-navegador.py` (con `BASE_URL=https://<url>`) automatiza casi toda esta lista con Chromium.

## Si algo falla

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| La app abre, pero en modo avión no carga | Sin HTTPS, el service worker no se registró | Publicar por HTTPS (paso 4 del camino A) |
| Pantalla en blanco y error de tipo MIME en la consola | El servidor entrega `.js` como `text/plain` | Agregar los `AddType` del camino B |
| Después de actualizar se ve la versión vieja | Caché del service worker | Recargar dos veces o con Ctrl+Shift+R; revisar `version.json` |
| `docker compose up` falla en la etapa «pruebas» | Una prueba falla en esa versión | No publicar; corregir en una rama y etiquetar de nuevo |
| 404 en todo bajo `/peh/` | Falta la barra final en `proxy_pass` | `proxy_pass http://127.0.0.1:8080/;` |
