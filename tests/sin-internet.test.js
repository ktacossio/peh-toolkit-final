// Pruebas del modo sin internet (RNF-06, RNF-08, HU-06).
// El service worker guarda en su caché la lista ARCHIVOS. Si se agrega un
// módulo y se olvida ponerlo en esa lista, la app abre bien con internet,
// pero sin internet falla al importarlo. Estas pruebas lo detectan antes de
// publicar: cada archivo que la app sirve está en la caché, y cada archivo de
// la caché existe.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (ruta) => readFileSync(join(RAIZ, ruta), 'utf8');
const aRuta = (ruta) => ruta.split('\\').join('/');

// Las rutas de ARCHIVOS, sin el «./» inicial.
function archivosEnCache() {
  const codigo = leer('sw.js');
  const lista = codigo.match(/const ARCHIVOS = \[([\s\S]*?)\];/)[1];
  return [...lista.matchAll(/'\.\/([^']*)'/g)].map(([, ruta]) => ruta);
}

// Todos los archivos de una carpeta, con sus subcarpetas.
function archivosDe(carpeta) {
  return readdirSync(join(RAIZ, carpeta), { withFileTypes: true, recursive: true })
    .filter((entrada) => entrada.isFile())
    .map((entrada) => aRuta(relative(RAIZ, join(entrada.parentPath ?? entrada.path, entrada.name))));
}

const ENCACHE = archivosEnCache();
const QUE_SIRVE_LA_APP = [
  'index.html',
  'manifest.json',
  ...['css', 'js', 'data', 'icons'].flatMap(archivosDe),
];

test('la caché incluye la página de inicio', () => {
  assert.ok(ENCACHE.includes(''), 'falta «./»');
  assert.ok(ENCACHE.includes('index.html'));
});

test('cada archivo que la app sirve está en la caché del service worker', () => {
  const faltan = QUE_SIRVE_LA_APP.filter((ruta) => !ENCACHE.includes(ruta));
  assert.deepEqual(faltan, [], `Agrega a ARCHIVOS en sw.js: ${faltan.join(', ')}`);
});

test('cada archivo de la caché existe (si no, la instalación del service worker falla entera)', () => {
  const inexistentes = ENCACHE.filter((ruta) => ruta !== '' && !existsSync(join(RAIZ, ruta)));
  assert.deepEqual(inexistentes, []);
});

test('cada módulo que se importa está en la caché', () => {
  const sinCache = [];
  for (const modulo of QUE_SIRVE_LA_APP.filter((ruta) => ruta.endsWith('.js'))) {
    const importados = [...leer(modulo).matchAll(/(?:from|import\()\s*'(\.{1,2}\/[^']+)'/g)];
    const rutas = importados.map(([, ruta]) => aRuta(normalize(join(dirname(modulo), ruta))));
    sinCache.push(...rutas.filter((ruta) => !ENCACHE.includes(ruta)));
  }
  assert.deepEqual(sinCache, []);
});

test('el service worker responde desde la caché cuando la red falla', () => {
  const codigo = leer('sw.js');
  assert.match(codigo, /\.catch\(\(\) => caches\.match\(/);
});
