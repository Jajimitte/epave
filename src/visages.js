// De nouvelles têtes avec les corps qu'on a : on croise la tête d'un modèle et la tenue d'un autre, puis on change la
// forme du visage, le teint, les cheveux et la couleur des vêtements. Deux personnes ne se ressemblent plus.
//
// GENS[x].allure = { tete, corps, peau, habit, poil, fourrure, echelle, forme: { largeur, machoire, menton, nez, front, joues, crane } }
//   (data/equipages.js, data/stations.js) ; peau, habit, poil, fourrure : teinte qui multiplie l'image, ou [teinte, force] pour éclaircir ;
//   forme : parts de la taille d'origine, autour de 1.
// - corpsDe(THREE, kit, KP, qui, G, A) -> { corps, tete, cou } : deux groupes à assembler ; kit(nom, échelle) donne une pièce neuve,
//   A : agrandissement des têtes stockées.
// - nefsAllure(allure), nefsDe(gens) -> les fichiers de modèles qu'il leur faut (equipage-<nef>.glb).
import { COUS, GENS } from '../data/equipages.js';

const NEFS = { tardive: ['seraphin', 'nour', 'basile'], quatrieme: ['ade', 'tomas', 'lise'], constance: ['corvin', 'mirek'], sommeil: ['yse'], cadence: ['oriane', 'anselme'], carene: ['garance', 'lothar', 'odile'], rescapes: ['rocher', 'paul'] };
const nefDe = (modele) => Object.keys(NEFS).find((n) => NEFS[n].includes(modele));
export const nefsAllure = (a) => [...new Set([nefDe(a.tete), nefDe(a.corps)])];
export const nefsDe = (gens) => [...new Set(gens.flatMap((q) => { const a = GENS[q]?.allure; return a ? [nefDe(a.tete), nefDe(a.corps)] : [nefDe(q)]; }).filter(Boolean))];

const pli = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bosse = (d, r) => Math.exp(-(d * d) / (r * r));

// Le visage, en mètres depuis la base du cou : y vers le haut, z vers l'avant. Des champs larges et doux : les yeux et les cheveux suivent.
function deformer(pos, k, f) {
  const a = pos.clone(), n = a.count, o = a.array; if (!(o instanceof Float32Array)) return pos;
  for (let i = 0; i < n * 3; i += 3) {
    let x = o[i] * k, y = o[i + 1] * k, z = o[i + 2] * k; const tete = pli(y, 0.02, 0.07); // le cou ne bouge pas : il entre dans le col
    const bas = 1 - pli(y, 0.085, 0.135), avant = pli(z, -0.01, 0.06);
    let sx = 1 + ((f.largeur ?? 1) - 1) * tete;
    sx *= 1 + ((f.machoire ?? 1) - 1) * tete * bas;
    sx *= 1 + ((f.joues ?? 1) - 1) * bosse(y - 0.115, 0.032) * tete;
    sx *= 1 + ((f.crane ?? 1) - 1) * pli(y, 0.17, 0.24);
    x *= sx;
    if (f.menton) { const m = bosse(y - 0.055, 0.03) * avant * tete; y -= (f.menton - 1) * 0.05 * m; z += (f.menton - 1) * 0.045 * m; }
    if (f.nez) { const m = bosse(x, 0.018) * bosse(y - 0.118, 0.026) * avant; z += (f.nez - 1) * 0.05 * m; y -= (f.nez - 1) * 0.02 * m; }
    if (f.front) z += (f.front - 1) * 0.05 * bosse(y - 0.165, 0.025) * avant * tete;
    if (f.long) y = y < 0.05 ? y : 0.05 + (y - 0.05) * (1 + (f.long - 1) * tete);
    o[i] = x / k; o[i + 1] = y / k; o[i + 2] = z / k;
  }
  a.needsUpdate = true; return a;
}

const cache = new WeakMap(); // KP -> Map : une même personne recroisée ne se refabrique pas
export function corpsDe(THREE, kit, KP, qui, G, A) {
  const a = G?.allure; if (!a) return { corps: kit(`eq_${qui}`), tete: kit(`et_${qui}`, 1 / A), cou: COUS[qui] };
  if (!cache.has(KP)) cache.set(KP, new Map()); const faits = cache.get(KP);
  if (!faits.has(qui)) {
    const teindre = (m, c) => { if (!c) return m; const q = m.clone(), [t, force = 1] = Array.isArray(c) ? c : [c]; q.color.multiply(new THREE.Color(t)).multiplyScalar(force); return q; };
    const geo = (g, pos) => { const r = new THREE.BufferGeometry(); for (const n in g.attributes) r.setAttribute(n, n === 'position' ? pos : g.attributes[n]); r.setIndex(g.index); r.boundingBox = g.boundingBox; r.boundingSphere = g.boundingSphere; return r; };
    const tetes = (KP[`et_${a.tete}`] || []).map((q) => { const p = a.forme ? deformer(q.g.attributes.position, 1 / A, a.forme) : q.g.attributes.position; return { g: geo(q.g, p), loin: q.loin && geo(q.loin, p), m: teindre(q.m, q.m.name.startsWith('poil_') ? a.poil : a.peau) }; });
    const corps = (KP[`eq_${a.corps}`] || []).map((q) => ({ g: q.g, loin: q.loin, m: teindre(q.m, q.m.name.startsWith('poil_') ? a.fourrure : a.habit) }));
    faits.set(qui, { tetes, corps });
  }
  const F = faits.get(qui), monter = (l, sc) => { const g = new THREE.Group(); for (const q of l) { const o = new THREE.Mesh(q.g, q.m); if (q.loin) o.userData.loin = q.loin; o.castShadow = o.receiveShadow = true; o.scale.setScalar(sc); g.add(o); } return g; };
  // La tête d'un modèle sur le corps d'un autre : même col, et juste ce qu'il faut pour que le cou y entre.
  return { corps: monter(F.corps, 1), tete: monter(F.tetes, (a.echelle || 1) / A), cou: [...COUS[a.corps]] };
}
