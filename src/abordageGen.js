// Génération d'une épave vue en coupe (E5), à partir de la graine du point d'intérêt : même
// graine = même épave, quel que soit le moment. Logique pure (aucun DOM, aucun Three.js).
//
// genererEpave(graine, profondeur) -> {
//   graine, taille: { id, nom, ponts }, ponts (nombre), colMin, colMax,
//   segments: [{ i, sorte ('sas'|'couloir'|'echelle'|'ascenseur'|sorte de salle), nom, pont,
//     c0, c1 (cases, c1 exclu), x0, x1, cx (mètres), fouillable, caisses: [{ id, x }],
//     console: { id, x } | null, haut, bas (puits : liens vers le pont du dessus, du dessous) }],
//   voisins: [[indices]], sas (indice du segment du sas) }
// Pont 0 = le plus haut. Chaque pont est une rangée continue de segments (salles de 2 à 3
// cases, couloirs d'une case, cases de puits) ; deux ponts voisins sont reliés par 1 ou 2
// puits (échelle ou ascenseur, qui garde sa sorte sur toute sa hauteur). Le sas est la case
// la plus à gauche d'un pont du milieu. Tout est donc atteignable depuis le sas (vérifié).
// segmentEn(epave, x, pont) -> indice du segment sous ce point (ou -1).
// chemin(epave, de, a) -> liste d'indices de segments (de compris) par le plus court chemin.
// genererEnnemis(epave, profondeur, contamination) -> [{ id, type, seg, x }] (tirés de la
//   graine ; profondeur et contamination règlent le nombre de salles occupées et d'ennemis).

import { creerAlea, deriver } from './alea.js';
import { danger } from './profondeur.js';
import { CASE, TAILLES_EPAVE, TAILLE_PROFONDEUR, SALLES, CHANCE_COULOIR, CHANCE_ASCENSEUR } from '../data/abordage.js';
import { ENNEMIS_ABORDAGE, PEUPLEMENT } from '../data/ennemisAbordage.js';

const FOUILLABLES = Object.entries(SALLES).filter(([, s]) => s.poids).map(([id, s]) => ({ id, ...s }));
const LETTRES = 'ABCDEFGH';

export function tailleEpave(graine, profondeur = 1) {
  const a = creerAlea(deriver(graine, 40));
  const k = Math.min(0.6, (profondeur - 1) * TAILLE_PROFONDEUR);
  const liste = TAILLES_EPAVE.map((t, n) => ({ ...t, poids: t.poids * (n === 0 ? 1 - k : n === 2 ? 1 + 2 * k : 1) }));
  return a.pondere(liste);
}

export function genererEpave(graine, profondeur = 1) {
  const taille = tailleEpave(graine, profondeur);
  const a = creerAlea(deriver(graine, 41));
  const P = taille.ponts;
  const milieu = Math.floor((P - 1) / 2);
  const maxL = a.entier(...taille.cases);
  // Étendue de chaque pont : la coque s'affine en haut et en bas.
  const etendues = [];
  for (let d = 0; d < P; d++) {
    const ecart = Math.abs(d - (P - 1) / 2);
    const L = Math.max(6, maxL - Math.floor(ecart) * 2 - (ecart > 0 ? a.entier(0, 1) : 0));
    const c0 = Math.floor((maxL - L) / 2) + (ecart > 0 ? a.entier(0, 1) : 0);
    etendues.push({ c0, c1: Math.min(maxL, c0 + L) });
  }
  const sasCol = etendues[milieu].c0;
  // Puits entre deux ponts voisins, dans leur partie commune, jamais collés l'un à l'autre.
  const puits = new Map(); // `${pont}:${col}` -> { sorte, haut, bas }
  const sorteCol = new Map();
  for (let d = 0; d < P - 1; d++) {
    const lo = Math.max(etendues[d].c0, etendues[d + 1].c0) + 1;
    const hi = Math.min(etendues[d].c1, etendues[d + 1].c1) - 1;
    const n = a.entier(...taille.puits);
    const pris = [];
    // Un puits qui arrive déjà sur le pont d peut continuer (ascenseur sur plusieurs ponts) ;
    // sinon, jamais à côté d'un autre puits de ces deux ponts (pas de suite de cases étroites).
    const occupe = (col) => [d, d + 1].some((p) => puits.has(`${p}:${col - 1}`) || puits.has(`${p}:${col + 1}`) || (p === d + 1 && puits.has(`${p}:${col}`)));
    const continus = [...sorteCol.keys()].filter((col) => puits.has(`${d}:${col}`) && col >= lo && col < hi);
    for (let essai = 0; essai < 40 && pris.length < n; essai++) {
      const col = continus.length && essai === 0 && a() < 0.5 ? continus[0] : a.entier(lo, Math.max(lo, hi - 1));
      if (col === sasCol && d + 1 >= milieu && d <= milieu) continue;
      if (pris.some((c) => Math.abs(c - col) < 3)) continue;
      if (essai < 30 && occupe(col)) continue;
      pris.push(col);
    }
    if (!pris.length) pris.push(Math.min(hi - 1, lo + 1));
    for (const col of pris) {
      const sorte = sorteCol.get(col) || (a() < CHANCE_ASCENSEUR ? 'ascenseur' : 'echelle');
      sorteCol.set(col, sorte);
      const h = puits.get(`${d}:${col}`) || { sorte, haut: false, bas: false };
      h.bas = true; puits.set(`${d}:${col}`, h);
      const b = puits.get(`${d + 1}:${col}`) || { sorte, haut: false, bas: false };
      b.haut = true; puits.set(`${d + 1}:${col}`, b);
    }
  }
  // Remplissage des ponts.
  const segments = [];
  const compte = {};
  const ajouter = (sorte, pont, c0, c1, extra = {}) => {
    const s = { i: segments.length, sorte, pont, c0, c1, x0: c0 * CASE, x1: c1 * CASE, cx: ((c0 + c1) / 2) * CASE, caisses: [], console: null, haut: false, bas: false, fouillable: false, ...extra };
    segments.push(s);
    return s;
  };
  for (let d = 0; d < P; d++) {
    let c = etendues[d].c0;
    const fin = etendues[d].c1;
    let precedent = null;
    while (c < fin) {
      const p = puits.get(`${d}:${c}`);
      if (d === milieu && c === sasCol) { precedent = ajouter('sas', d, c, c + 1); c++; continue; }
      if (p) { precedent = ajouter(p.sorte, d, c, c + 1, { haut: p.haut, bas: p.bas }); c++; continue; }
      // Place libre jusqu'au prochain puits ou à la fin du pont.
      let g = 0;
      while (c + g < fin && !puits.has(`${d}:${c + g}`)) g++;
      if (g === 1 || (precedent && precedent.fouillable && a() < CHANCE_COULOIR)) { precedent = ajouter('couloir', d, c, c + 1); c++; continue; }
      const possibles = FOUILLABLES.filter((s) => (Array.isArray(s.largeur) ? s.largeur[0] : s.largeur) <= g);
      const t = a.pondere(possibles);
      const [lmin, lmax] = t.largeur;
      const L = Math.min(g, a.entier(lmin, lmax));
      precedent = ajouter(t.id, d, c, c + L, { fouillable: true });
      c += L;
    }
  }
  // Noms, caisses et consoles (positions en mètres dans la salle).
  for (const s of segments) {
    const def = SALLES[s.sorte];
    compte[s.sorte] = (compte[s.sorte] || 0) + 1;
    s.nom = def.nom;
    if (!s.fouillable) continue;
    const b = creerAlea(deriver(graine, 42, s.i));
    const n = b.entier(...def.caisses);
    const largeur = s.x1 - s.x0;
    const aConsole = b() < def.console;
    const places = n + (aConsole ? 1 : 0);
    const ordre = [];
    for (let k = 0; k < places; k++) ordre.push(k);
    for (let k = ordre.length - 1; k > 0; k--) { const j = Math.floor(b() * (k + 1)); [ordre[k], ordre[j]] = [ordre[j], ordre[k]]; }
    const xPlace = (k) => s.x0 + 1.2 + ((largeur - 2.4) * (ordre[k] + 0.5)) / Math.max(1, places);
    for (let k = 0; k < n; k++) s.caisses.push({ id: `c${s.i}.${k}`, x: xPlace(k), graine: deriver(graine, 43, s.i, k) });
    if (aConsole) s.console = { id: `k${s.i}`, x: xPlace(n), graine: deriver(graine, 44, s.i) };
  }
  // Deux salles du même nom : une lettre les distingue (Soute A, Soute B).
  const vus = {};
  for (const s of segments) {
    if (compte[s.sorte] < 2 || !s.fouillable) continue;
    vus[s.sorte] = (vus[s.sorte] || 0) + 1;
    s.nom = `${s.nom} ${LETTRES[vus[s.sorte] - 1] || vus[s.sorte]}`;
  }
  // Voisinages : segments qui se touchent sur un pont ; puits d'un pont à l'autre.
  const voisins = segments.map(() => []);
  const parPont = [];
  for (const s of segments) (parPont[s.pont] ||= []).push(s);
  for (const liste of parPont) for (let k = 0; k + 1 < liste.length; k++) { voisins[liste[k].i].push(liste[k + 1].i); voisins[liste[k + 1].i].push(liste[k].i); }
  for (const s of segments) {
    if (!s.bas) continue;
    const t = segments.find((u) => u.pont === s.pont + 1 && u.c0 === s.c0 && u.haut);
    if (t) { voisins[s.i].push(t.i); voisins[t.i].push(s.i); }
  }
  const epave = {
    graine, profondeur, taille, ponts: P,
    colMin: Math.min(...etendues.map((e) => e.c0)), colMax: Math.max(...etendues.map((e) => e.c1)),
    segments, voisins, parPont, sas: segments.find((s) => s.sorte === 'sas').i,
  };
  // Vérification : tout est atteignable depuis le sas.
  const vu = new Set([epave.sas]);
  const file = [epave.sas];
  while (file.length) for (const j of voisins[file.shift()]) if (!vu.has(j)) { vu.add(j); file.push(j); }
  if (vu.size !== segments.length) throw new Error(`Épave ${graine} : salles isolées`);
  return epave;
}

export function segmentEn(epave, x, pont) {
  const liste = epave.parPont[Math.round(pont)];
  if (!liste) return -1;
  for (const s of liste) if (x >= s.x0 && x < s.x1) return s.i;
  return -1;
}

// Plus court chemin en nombre de segments (largeur d'abord : le graphe est petit).
export function chemin(epave, de, a) {
  if (de === a) return [de];
  const avant = new Map([[de, -1]]);
  const file = [de];
  while (file.length) {
    const i = file.shift();
    for (const j of epave.voisins[i]) {
      if (avant.has(j)) continue;
      avant.set(j, i);
      if (j === a) {
        const r = [a];
        let k = i;
        while (k !== -1) { r.push(k); k = avant.get(k); }
        return r.reverse();
      }
      file.push(j);
    }
  }
  return null;
}

export function genererEnnemis(epave, profondeur = 1, contamination = 0) {
  const P = PEUPLEMENT;
  const chance = Math.min(P.chanceMax, P.chance + P.chanceParProfondeur * (profondeur - 1) + P.chanceParContamination * contamination);
  const nombre = danger(profondeur).nombre * (1 + P.parContamination * contamination);
  const types = Object.entries(ENNEMIS_ABORDAGE).map(([id, e]) => ({ id, poids: e.poids }));
  const liste = [];
  for (const s of epave.segments) {
    if (!s.fouillable) continue;
    const a = creerAlea(deriver(epave.graine, 50, s.i));
    const tirage = a(), sorte = a.pondere(types).id, base = a.entier(...ENNEMIS_ABORDAGE[sorte].groupe);
    if (tirage >= chance) continue;
    const n = Math.max(1, Math.min(P.maxParSalle, Math.round(base * nombre)));
    for (let k = 0; k < n; k++) {
      const x = s.x0 + 1.5 + (s.x1 - s.x0 - 2) * ((k + 0.5) / n) + (a() - 0.5) * 0.6;
      liste.push({ id: `e${s.i}.${k}`, type: sorte, seg: s.i, x: Math.min(s.x1 - 0.5, x) });
    }
  }
  return liste;
}
