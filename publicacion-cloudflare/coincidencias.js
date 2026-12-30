/* Señala coincidencias para revisión humana; nunca modifica confirmaciones. */
function normalizarNombre(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}
function distanciaNombre(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    previous = current;
  }
  return previous[b.length];
}
function compararNombres(first, second) {
  const a = normalizarNombre(first), b = normalizarNombre(second);
  if (!a || !b) return null;
  if (a === b) return 'mismo nombre';
  const left = a.split(' ').filter(x => x.length > 1), right = b.split(' ').filter(x => x.length > 1);
  if (left.length < 2 || right.length < 2) return null;
  const unused = [...right]; let matches = 0;
  for (const word of left) {
    let index = unused.indexOf(word);
    if (index < 0 && word.length >= 4) index = unused.findIndex(other => other.length >= 4 && distanciaNombre(word, other) <= 1);
    if (index >= 0) { matches++; unused.splice(index, 1); }
  }
  return matches >= 2 && matches >= Math.ceil(Math.max(left.length, right.length) * .6) ? 'nombre similar' : null;
}
if (typeof module !== 'undefined') module.exports = { normalizarNombre, compararNombres };
