// recomendacion-respuesta.js — «Señales de la respuesta» (RF-14, apoyo).
//
// Describe rasgos observables del texto registrado, junto a la pregunta y su
// marco, para que quien evalúa los tenga a la vista: qué palabras de la
// pregunta repite, qué conceptos del marco aparecen, qué conectores usa, su
// extensión y el largo de sus oraciones.
//
// Regla 1 de CLAUDE.md (RN2, RNF-04): ninguna heurística decide C1 a C4. Por
// eso este módulo NUNCA devuelve 1, 0, «cumple» ni un veredicto: solo
// observaciones. No importa el almacén ni la fachada, no toca el DOM y no usa
// la red; es una función pura que se prueba con `node --test`.

const LARGO_MINIMO = 25; // palabras: menos que esto suele ser una respuesta breve
const ORACION_LARGA = 40; // palabras por oración, en promedio
const COPIA_LITERAL = 5; // palabras seguidas iguales a la pregunta

// Palabras vacías: no cuentan como concepto.
const VACIAS = new Set(
  ('a al algo algun alguna como con cual cuales cuando de del desde donde el ella ellas ' +
    'ellos en entre era es esa ese eso esta este esto estos fue ha hay la las le les lo los ' +
    'mas me mi mis muy ni no nos o otra otro para pero por que quien se segun ser si sin ' +
    'sobre su sus tambien te tu tus un una uno unos y ya yo tiene tienen son hace hizo')
    .split(' '),
);

// Conectores que suelen enlazar premisas y conclusiones (C2).
const CONECTORES = [
  'porque', 'ya que', 'puesto que', 'debido a', 'dado que', 'por lo tanto', 'por eso',
  'por ende', 'en consecuencia', 'asi que', 'entonces', 'de modo que', 'de manera que',
  'por consiguiente', 'sin embargo', 'aunque', 'no obstante', 'en cambio', 'si bien',
  'por ejemplo', 'es decir', 'primero', 'finalmente',
];

// Marcas de autoría propia y de delegación (C4).
const AUTORIA = [
  'yo', 'decidi', 'elegi', 'escogi', 'hice', 'disene', 'escribi', 'asumo', 'mi trabajo',
  'mi decision', 'me equivoque', 'no lo se', 'no estoy seguro', 'mi limite', 'limitacion',
];
const DELEGACION = [
  'la ia', 'chatgpt', 'copilot', 'gemini', 'el chat', 'lo genero', 'me lo dio',
  'me lo dijo', 'lo saque de internet', 'no se por que',
];

// Minúsculas sin tildes, para comparar «Hegel» con «hegel» y «decidí» con «decidi».
export function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

// Palabras tal como se escribieron (con tildes y mayúsculas), para mostrarlas.
function originales(texto) {
  return String(texto ?? '').normalize('NFC').match(/[\p{L}\p{N}]+/gu) ?? [];
}

// Las mismas palabras, normalizadas para comparar.
export function palabras(texto) {
  return originales(texto).map(normalizar);
}

function conceptos(texto) {
  return [...new Set(palabras(texto).filter((p) => p.length > 3 && !VACIAS.has(p)))];
}

function oraciones(texto) {
  return String(texto ?? '')
    .split(/[.!?¿¡;\n]+/)
    .map((o) => o.trim())
    .filter((o) => palabras(o).length > 0);
}

// Frases de la lista que aparecen como palabras completas en el texto,
// devueltas como las escribió la persona («decidí», no «decidi»).
function presentes(lista, texto) {
  const escritas = originales(texto);
  const planas = escritas.map(normalizar);
  const encontradas = [];
  for (const frase of lista) {
    const partes = frase.split(' ');
    const inicio = planas.findIndex((_, k) => partes.every((parte, j) => planas[k + j] === parte));
    if (inicio !== -1) {
      encontradas.push(escritas.slice(inicio, inicio + partes.length).join(' '));
    }
  }
  return encontradas;
}

// Largo de la secuencia más larga de palabras seguidas que la respuesta copia
// de la pregunta.
export function copiaMasLarga(respuesta, pregunta) {
  const r = palabras(respuesta);
  const p = palabras(pregunta);
  let mejor = 0;
  let previa = new Array(p.length + 1).fill(0);
  for (let i = 1; i <= r.length; i += 1) {
    const fila = new Array(p.length + 1).fill(0);
    for (let j = 1; j <= p.length; j += 1) {
      fila[j] = r[i - 1] === p[j - 1] ? previa[j - 1] + 1 : 0;
      mejor = Math.max(mejor, fila[j]);
    }
    previa = fila;
  }
  return mejor;
}

function lista(elementos) {
  return elementos.map((e) => `«${e}»`).join(', ');
}

function senalC1(respuesta, pregunta) {
  const copia = copiaMasLarga(respuesta, pregunta);
  const propios = conceptos(respuesta).filter((c) => !conceptos(pregunta).includes(c));
  const observaciones = [
    copia >= COPIA_LITERAL
      ? `Repite ${copia} palabras seguidas tal como aparecen en la pregunta.`
      : 'No repite tramos largos de la pregunta palabra por palabra.',
    propios.length === 1
      ? 'Usa 1 término propio que no está en la pregunta.'
      : `Usa ${propios.length} términos propios que no están en la pregunta.`,
  ];
  return { criterio: 'C1', nombre: 'Apropiación del Lenguaje', observaciones };
}

function senalC2(respuesta) {
  const encontrados = presentes(CONECTORES, respuesta);
  const observaciones = [
    encontrados.length > 0
      ? `Conectores que enlazan ideas: ${lista(encontrados)}.`
      : 'No aparecen conectores como «porque», «por lo tanto» o «ya que».',
  ];
  return { criterio: 'C2', nombre: 'Reconstrucción Lógica', observaciones };
}

function senalC3(respuesta, marco) {
  if (!marco) {
    return {
      criterio: 'C3',
      nombre: 'Adecuación Disciplinar',
      observaciones: ['La pregunta no tiene marco de referencia: sin él no se puede resolver C3.'],
    };
  }
  const delMarco = conceptos(marco);
  const nombrados = presentes(delMarco, respuesta);
  const observaciones = [
    nombrados.length > 0
      ? `Nombra ${nombrados.length} de ${delMarco.length} términos del marco de referencia: ${lista(nombrados)}.`
      : 'No nombra términos del marco de referencia; puede que lo exprese con otras palabras.',
  ];
  return { criterio: 'C3', nombre: 'Adecuación Disciplinar', observaciones };
}

function senalC4(respuesta) {
  const propias = presentes(AUTORIA, respuesta);
  const delegadas = presentes(DELEGACION, respuesta);
  const observaciones = [
    propias.length > 0
      ? `Habla en primera persona de lo hecho: ${lista(propias)}.`
      : 'No aparecen marcas de autoría como «decidí» o «mi trabajo».',
  ];
  if (delegadas.length > 0) {
    observaciones.push(`Menciona a otros como fuente: ${lista(delegadas)}.`);
  }
  return { criterio: 'C4', nombre: 'Responsabilidad Agéntica', observaciones };
}

function senalesGenerales(respuesta) {
  const total = palabras(respuesta).length;
  const partes = oraciones(respuesta);
  const promedio = Math.round(total / Math.max(partes.length, 1));
  const generales = [
    `${total} ${total === 1 ? 'palabra' : 'palabras'} en ${partes.length} ${partes.length === 1 ? 'oración' : 'oraciones'}.`,
  ];
  if (total < LARGO_MINIMO) {
    generales.push('Es una respuesta breve: quizá convenga reinterrogar.');
  }
  if (promedio > ORACION_LARGA) {
    generales.push(`Oraciones largas (unas ${promedio} palabras cada una): puede costar seguir la idea.`);
  }
  return generales;
}

// Devuelve null si no hay respuesta. Si la hay, solo observaciones: ningún
// campo lleva 1, 0 ni un veredicto (regla 1).
export function analizarRespuesta({ respuesta, pregunta = '', marco = null } = {}) {
  if (palabras(respuesta).length === 0) {
    return null;
  }
  return {
    generales: senalesGenerales(respuesta),
    criterios: [
      senalC1(respuesta, pregunta),
      senalC2(respuesta),
      senalC3(respuesta, marco),
      senalC4(respuesta),
    ],
  };
}
