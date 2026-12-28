// Endereço físico no almoxarifado (aba 3D): nível + letra da estante, ex.: 2I.
// Cd Prateleira = nível; Cd Reparticao = estante. Aceita os dois em qualquer ordem, já juntos,
// ou a coluna de endereço.

// Sem nível: contêiner (Q), cantos (R, S) e a estante de trilhos (Z) são um endereço só.
export const FLAT_PLACES = ['Q', 'R', 'S', 'Z'];
export const RACK_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

const clean = value => String(value ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');

function parse(text) {
  const match = text.match(/^(\d)([A-Z])$|^([A-Z])(\d)$/);
  if (!match) return FLAT_PLACES.includes(text) ? text : '';
  const level = match[1] ?? match[4];
  const letter = match[2] ?? match[3];
  if (FLAT_PLACES.includes(letter)) return letter;
  return RACK_LETTERS.includes(letter) ? `${level}${letter}` : '';
}

export function itemAddress(row) {
  const shelf = clean(row.shelfCode);
  const partition = clean(row.partitionCode);
  return parse(`${shelf}${partition}`) || parse(partition) || parse(shelf) || parse(clean(row.address));
}

// Refeitório (local 625): em 1S ou sem endereço é só contábil, não há nada fisicamente no almoxarifado.
const onlyOnPaper = (row, key) => clean(row.localCode) === '625' && (!key || `${clean(row.shelfCode)}${clean(row.partitionCode)}` === '1S');

// Só o que tem saldo ocupa lugar. places: endereço → linhas; unmapped: linhas sem lugar no mapa.
export function warehouseStock(rows) {
  const places = new Map();
  const unmapped = [];
  let maxLevel = 4;
  for (const row of rows) {
    if (!(row.stock > 0)) continue;
    const key = itemAddress(row);
    if (onlyOnPaper(row, key)) continue;
    if (!key) { unmapped.push(row); continue; }
    if (key.length > 1) maxLevel = Math.max(maxLevel, Number(key[0]));
    if (!places.has(key)) places.set(key, []);
    places.get(key).push(row);
  }
  return { places, unmapped, maxLevel };
}
