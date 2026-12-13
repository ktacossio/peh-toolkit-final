# syntax=docker/dockerfile:1
# Imagen de producción del PEH Toolkit: Nginx Alpine sirviendo la PWA estática.
# La app no tiene backend ni base de datos (RNF-06, RNF-11): los datos viven
# en el IndexedDB del navegador de cada evaluador.
#
# Etapa 1 corre las pruebas: si alguna falla, la imagen no se construye.
# Etapa 2 sirve solo los archivos de la app, sin Node ni pruebas.
#
#   docker build -t peh-toolkit:1.1.0 --build-arg APP_VERSION=1.1.0 .
#   docker run -d -p 8080:8080 --name peh peh-toolkit:1.1.0

# Versión de Nginx Alpine. Para máxima reproducibilidad, fijarla por digest
# después de la primera construcción (docker images --digests nginx).
ARG NGINX_IMAGE=nginx:stable-alpine

# --- Etapa 1: pruebas ---
FROM node:22-alpine AS pruebas
WORKDIR /app
COPY js ./js
COPY data ./data
COPY tests ./tests
RUN node --test

# --- Etapa 2: servidor ---
FROM ${NGINX_IMAGE} AS produccion
ARG APP_VERSION=dev
LABEL org.opencontainers.image.title="PEH Toolkit" \
      org.opencontainers.image.description="Protocolo de Explicabilidad Humana (Fabrizzio Fatoruzzo)" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="${APP_VERSION}"

# Configuración propia completa: escucha en 8080 y guarda su pid y archivos
# temporales en /tmp, para poder correr sin root.
COPY deploy/nginx.conf /etc/nginx/nginx.conf

WORKDIR /usr/share/nginx/html
RUN rm -rf ./*
COPY index.html manifest.json sw.js ./
COPY css ./css
COPY js ./js
COPY data ./data
COPY icons ./icons
# OCR local (RF-14): disponible.json siempre; Tesseract si el equipo lo instaló.
COPY vendor ./vendor
# version.json: la prueba de humo y el equipo ven qué versión está corriendo.
RUN printf '{"version":"%s"}\n' "$APP_VERSION" > version.json \
 && chown -R nginx:nginx /usr/share/nginx/html

# Sin privilegios de administrador.
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["nginx", "-g", "daemon off;"]
