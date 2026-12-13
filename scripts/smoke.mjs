// Prueba de humo (sesión 14, lámina 82): verifica lo esencial de una
// instalación recién levantada, sin navegador y sin dependencias.
// Uso: BASE_URL=http://127.0.0.1:8080 node scripts/smoke.mjs

const base = (process.env.BASE_URL ?? 'http://127.0.0.1:8080').replace(/\/$/, '');

const comprobaciones = [
  ['/health', (texto) => texto.trim() === 'ok'],
  ['/', (texto) => texto.includes('js/app.js')],
  ['/js/motor.js', (texto) => texto.includes('export function calcularVeredicto')],
  ['/js/almacenamiento/indexeddb.js', (texto) => texto.includes('indexedDB')],
  ['/js/respuesta/procesadores.js', (texto) => texto.includes('class VozTranscripcionStrategy')],
  ['/vendor/tesseract/disponible.json', (texto) => texto.includes('"instalado"')],
  ['/data/justificaciones.json', (texto) => Number.isInteger(JSON.parse(texto).version)],
  ['/data/banco.json', (texto) => Array.isArray(JSON.parse(texto).preguntas)],
  ['/data/microguias.json', (texto) => Boolean(JSON.parse(texto).criterios?.C4)],
  ['/sw.js', (texto) => texto.includes('caches')],
  ['/manifest.json', (texto) => Boolean(JSON.parse(texto).name)],
  ['/icons/icon-192.png', () => true],
  ['/icons/icon-512.png', () => true],
];

let fallas = 0;
for (const [ruta, esValida] of comprobaciones) {
  try {
    const respuesta = await fetch(`${base}${ruta}`);
    const texto = await respuesta.text();
    const ok = respuesta.ok && esValida(texto);
    fallas += ok ? 0 : 1;
    console.log(`${ok ? 'ok  ' : 'FALLA'} ${respuesta.status} ${ruta}`);
  } catch (error) {
    fallas += 1;
    console.log(`FALLA ---  ${ruta} (${error.message})`);
  }
}

// /version.json solo existe dentro del contenedor; es informativo.
try {
  const respuesta = await fetch(`${base}/version.json`);
  if (respuesta.ok) {
    console.log(`Versión desplegada: ${(await respuesta.json()).version}`);
  }
} catch {
  // Sin version.json (por ejemplo, GitHub Pages): no es una falla.
}

console.log(fallas === 0 ? '\nHumo: todo responde.' : `\nHumo: ${fallas} comprobación(es) fallaron.`);
process.exit(fallas === 0 ? 0 : 1);
