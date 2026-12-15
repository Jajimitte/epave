// Banc de simulation (équilibrage) : environnement minimal pour charger les vrais modules du
// jeu dans Node, sans navigateur ni rendu. Seuls localStorage, document et window sont
// simulés (src/sauvegarde.js et src/horloge.js les touchent au chargement) ; aucun module
// du jeu n'est modifié. À importer AVANT tout module de src/.
const memoire = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoire.has(k) ? memoire.get(k) : null),
  setItem: (k, v) => memoire.set(k, String(v)),
  removeItem: (k) => memoire.delete(k),
  clear: () => memoire.clear(),
};
globalThis.document = { hidden: false, addEventListener() {}, querySelector: () => null };
globalThis.window = globalThis;
globalThis.addEventListener ??= () => {};
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

// Le combat tire ses coups critiques (greffe « percuteur ») avec Math.random : on le rend
// reproductible, graine par graine (alea mulberry32).
let etatAlea = 1;
export function graineMath(g) { etatAlea = (g >>> 0) || 1; }
Math.random = () => {
  etatAlea = (etatAlea + 0x6d2b79f5) >>> 0;
  let t = etatAlea;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
