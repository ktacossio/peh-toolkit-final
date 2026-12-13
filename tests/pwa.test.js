// La app es una PWA instalable en Android e iOS: manifiesto, íconos PNG
// reales, etiquetas del <head> y ciclo de vida del service worker. Todo con
// rutas relativas, para servir en la raíz (Vercel) o en una subruta
// (GitHub Pages).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const leer = (ruta, codificacion = 'utf8') => readFileSync(new URL(`../${ruta}`, import.meta.url), codificacion);
const manifiesto = JSON.parse(leer('manifest.json'));
const indice = leer('index.html');
const sw = leer('sw.js');

test('manifest.json: nombre, alcance relativo, standalone y colores de marca', () => {
  assert.equal(manifiesto.name, 'PEH Toolkit');
  assert.equal(manifiesto.short_name, 'PEH Toolkit');
  assert.equal(manifiesto.start_url, './');
  assert.equal(manifiesto.scope, './');
  assert.equal(manifiesto.display, 'standalone');
  assert.equal(manifiesto.background_color, '#161618');
  assert.equal(manifiesto.theme_color, '#161618');
});

test('manifest.json: íconos de 192 y 512 en PNG, «any maskable», rutas relativas', () => {
  assert.deepEqual(
    manifiesto.icons.map(({ src, sizes, type, purpose }) => [src, sizes, type, purpose]),
    [
      ['./icons/icon-192.png', '192x192', 'image/png', 'any maskable'],
      ['./icons/icon-512.png', '512x512', 'image/png', 'any maskable'],
    ],
  );
});

// Lee un PNG de verdad: firma, cabecera IHDR y datos que se descomprimen al
// tamaño que dice la cabecera (RGB o RGBA de 8 bits, sin entrelazado).
function leerPng(ruta) {
  const datos = leer(ruta, null);
  assert.deepEqual([...datos.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], `${ruta} no es PNG`);
  const ancho = datos.readUInt32BE(16);
  const alto = datos.readUInt32BE(20);
  const tipoColor = datos[25];
  const comprimidos = [];
  for (let i = 8; i < datos.length; ) {
    const largo = datos.readUInt32BE(i);
    if (datos.toString('latin1', i + 4, i + 8) === 'IDAT') {
      comprimidos.push(datos.subarray(i + 8, i + 8 + largo));
    }
    i += 12 + largo;
  }
  const canales = { 2: 3, 6: 4 }[tipoColor];
  const pixeles = inflateSync(Buffer.concat(comprimidos));
  return { ancho, alto, canales, pixeles };
}

for (const lado of [192, 512]) {
  test(`icons/icon-${lado}.png es un PNG válido de ${lado} × ${lado}, opaco y con el fondo de marca`, () => {
    const { ancho, alto, canales, pixeles } = leerPng(`icons/icon-${lado}.png`);
    assert.deepEqual([ancho, alto], [lado, lado]);
    assert.ok(canales, 'debe ser RGB o RGBA de 8 bits');
    assert.equal(pixeles.length, alto * (1 + ancho * canales));
    // Primer píxel (filtro de la fila 0 = 0 o 1: el primer píxel va tal cual).
    assert.deepEqual([...pixeles.subarray(1, 4)], [0x16, 0x16, 0x18]);
  });
}

test('index.html enlaza el manifiesto y las etiquetas de Android e iOS', () => {
  const esperadas = [
    '<link rel="manifest" href="./manifest.json">',
    '<meta name="theme-color" content="#161618">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
    '<meta name="apple-mobile-web-app-title" content="PEH Toolkit">',
    '<link rel="apple-touch-icon" href="./icons/icon-192.png">',
  ];
  for (const etiqueta of esperadas) {
    assert.ok(indice.includes(etiqueta), `falta ${etiqueta}`);
  }
  // Con la barra translúcida de iOS, la página debe cubrir la muesca.
  assert.match(indice, /viewport-fit=cover/);
});

test('ninguna ruta del <head> ni del manifiesto empieza con «/» (sirve en subrutas)', () => {
  const rutas = [...indice.matchAll(/(?:href|src)="([^"]+)"/g)].map(([, ruta]) => ruta);
  rutas.push(manifiesto.start_url, manifiesto.scope, ...manifiesto.icons.map((icono) => icono.src));
  const absolutas = rutas.filter((ruta) => ruta.startsWith('/'));
  assert.deepEqual(absolutas, []);
});

test('sw.js cachea el manifiesto y los íconos', () => {
  for (const ruta of ['./manifest.json', './icons/icon-192.png', './icons/icon-512.png']) {
    assert.ok(sw.includes(`'${ruta}'`), `falta ${ruta} en ARCHIVOS`);
  }
});

test('sw.js: skipWaiting al instalar, clients.claim y limpieza al activar, primero la red', () => {
  const instalar = sw.slice(sw.indexOf("addEventListener('install'"), sw.indexOf("addEventListener('activate'"));
  const activar = sw.slice(sw.indexOf("addEventListener('activate'"), sw.indexOf("addEventListener('fetch'"));
  const pedir = sw.slice(sw.indexOf("addEventListener('fetch'"));
  assert.match(instalar, /self\.skipWaiting\(\)/);
  assert.match(activar, /caches\.delete/);
  assert.match(activar, /self\.clients\.claim\(\)/);
  // Primero la red (y guarda la copia nueva), después la caché.
  assert.ok(pedir.indexOf('fetch(') < pedir.indexOf('caches.match('));
  assert.match(pedir, /cache\.put\(/);
});
