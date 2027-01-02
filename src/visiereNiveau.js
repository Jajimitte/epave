// Plan 3D d'une épave pour la vue visière. Module pur (aucun DOM, aucun Three.js) : il pose
// sur une grille de cases le contenu de genererEpave() (src/abordageGen.js), sans rien
// changer à ce contenu : mêmes salles, mêmes caisses, mêmes consoles, mêmes ennemis, mêmes
// identifiants. La sauvegarde et la vue en coupe parlent donc de la même épave.
//
// creerNiveau(epave, ennemis) -> {
//   L, H (cases), lab(x, z) -> zone ou '.', zones: { id: { id, t, nom, seg, cases: [[x, z]] } },
//   portes: { cle: { a, b, verrou } }, segDe(x, z) -> indice de segment ou -1,
//   depart: { x, z, dir }, caseDe(seg) -> [x, z] (où reprendre),
//   poses: [{ id, genre, objet, x, z, dir, dl, ... }], mobs et renforts: [{ e, zone, x, z, ox, oz }],
//   verrou: zone verrouillée ou null, machines, purge: zone purgeable ou null,
//   ecrits: [{ x, z, dir, texte }], baies: [[x, z]], destin: ce qui est arrivé ici (data/destins.js) }
// Chaque pont du plan devient trois rangées : la coursive au sud, les salles (deux cases de
// profondeur) au nord ; un puits devient un passage entre deux coursives.
// Types de zone (t) : S sas, c coursive, d puits, A soute, R réserve, Q quartiers,
// I infirmerie, L laboratoire, M machines, P passerelle.
// Directions : 0 nord (-z), 1 est, 2 sud, 3 ouest.

import { creerAlea, deriver } from './alea.js';
import { NIVEAU, COMBAT, TEXTES_VISIERE } from '../data/visiere.js';
import { DESTINS } from '../data/destins.js';
import { niveauStation } from './stationNiveau.js';
import { destinDe } from './visiereDestins.js';

export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const cleArete = (a, b, c, d) => (a < c || (a === c && b < d) ? `${a},${b}|${c},${d}` : `${c},${d}|${a},${b}`);
const TYPE = { quartiers: 'Q', soute: 'A', machines: 'M', infirmerie: 'I', passerelle: 'P', laboratoire: 'L', reserve: 'R' };

export function creerNiveau(epave, ennemis = []) {
  if (epave.habite?.plan) return niveauStation(epave); // une station dessinée à la main
  const a = creerAlea(deriver(epave.graine, 60));
  const S = epave.segments, c0 = epave.colMin;
  const L = epave.colMax - c0, H = epave.ponts * 3;
  const grille = Array.from({ length: H }, () => Array(L).fill('.'));
  const seg = Array.from({ length: H }, () => Array(L).fill(-1));
  const zones = {}, portes = {}, portesSalle = new Map();
  const zone = (id, t, nom, s = -1) => (zones[id] ||= { id, t, nom, seg: s, cases: [] });
  const poser = (x, z, id, s) => { grille[z][x] = id; seg[z][x] = s; zones[id].cases.push([x, z]); };
  const lab = (x, z) => (x < 0 || z < 0 || x >= L || z >= H ? '.' : grille[z][x]);
  const porte = (x, z, x2, z2) => { portes[cleArete(x, z, x2, z2)] = { a: [x, z], b: [x2, z2], verrou: false }; };

  // Coursives (rangée du bas de chaque pont), coupées par des cloisons.
  epave.parPont.forEach((liste, d) => {
    const z = d * 3 + 2;
    let k = 0, long = 0, avant = null;
    for (const s of liste) {
      for (let c = s.c0; c < s.c1; c++) {
        const x = c - c0;
        const sas = s.sorte === 'sas';
        if (avant && !sas && (avant.sas || long >= 6 || (long >= 3 && avant.sorte === 'couloir' && a() < NIVEAU.cloison))) { k++; long = 0; }
        const id = sas ? 'S' : `c${d}.${k}`;
        if (sas) zone('S', 'S', 'Sas', s.i); else zone(id, 'c', epave.ponts > 1 ? `Coursive, pont ${d + 1}` : 'Coursive');
        // Devant une salle, la case de coursive n'est à aucun segment du plan.
        poser(x, z, id, s.fouillable ? -1 : s.i);
        if (avant && avant.id !== id) porte(x - 1, z, x, z);
        avant = { id, sas, sorte: s.sorte };
        long++;
      }
    }
  });
  // Puits : deux cases au nord de la coursive du dessous, jusqu'à la coursive du dessus.
  for (const s of S) {
    if (!s.haut) continue;
    const x = s.c0 - c0, z = s.pont * 3;
    const id = `d${s.i}`;
    zone(id, 'd', s.sorte === 'ascenseur' ? 'Puits d\'ascenseur' : 'Puits de service', s.i);
    poser(x, z, id, s.i); poser(x, z + 1, id, s.i);
    porte(x, z - 1, x, z); porte(x, z + 1, x, z + 2);
  }
  // Salles.
  const salles = S.filter((s) => s.fouillable);
  for (const s of salles) {
    const id = `r${s.i}`, z = s.pont * 3, w = s.c1 - s.c0;
    zone(id, TYPE[s.sorte], s.nom, s.i);
    // Une grande salle perd parfois un coin (le plan n'est pas qu'une suite de rectangles).
    const coin = w === 3 && s.sorte !== 'passerelle' && a() < 0.4 ? (a() < 0.5 ? s.c0 : s.c1 - 1) : -1;
    for (let c = s.c0; c < s.c1; c++) { if (c !== coin) poser(c - c0, z, id, s.i); poser(c - c0, z + 1, id, s.i); }
    const cp = a.entier(s.c0, s.c1 - 1) - c0;
    porte(cp, z + 1, cp, z + 2);
    portesSalle.set(id, cp);
  }
  // Courant coupé : la passerelle (ou une réserve, un laboratoire) est verrouillée, et le
  // disjoncteur est dans une salle des machines, toujours atteignable par les coursives.
  const machines = salles.find((s) => s.sorte === 'machines');
  let verrou = null;
  if (machines && !epave.habite && a() < NIVEAU.verrou) {
    const cible = ['passerelle', 'laboratoire', 'reserve'].map((t) => salles.find((s) => s.sorte === t)).find(Boolean);
    if (cible) verrou = `r${cible.i}`;
  }
  // Portes entre salles voisines (jamais vers la salle verrouillée).
  for (const s of salles) {
    const v = salles.find((t) => t.pont === s.pont && t.c0 === s.c1);
    const A = `r${s.i}`, B = v && `r${v.i}`, z = s.pont * 3 + 1;
    if (v && A !== verrou && B !== verrou && a() < NIVEAU.doublePorte) porte(s.c1 - 1 - c0, z, s.c1 - c0, z);
  }
  if (verrou) for (const p of Object.values(portes)) if (lab(...p.a) === verrou || lab(...p.b) === verrou) p.verrou = true;

  const mur = (x, z, d) => { const [dx, dz] = DIRS[d], l = lab(x + dx, z + dz); return l !== lab(x, z) && !portes[cleArete(x, z, x + dx, z + dz)]; };
  // Emplacements le long des murs d'une zone, mélangés ; chacun ne sert qu'une fois.
  const pris = new Set();
  const melange = (l, b) => { for (let k = l.length - 1; k > 0; k--) { const j = Math.floor(b() * (k + 1)); [l[k], l[j]] = [l[j], l[k]]; } return l; };
  const murs = (id, b, filtre = () => true) => {
    const l = [];
    for (const [x, z] of zones[id].cases) for (let d = 0; d < 4; d++) if (mur(x, z, d) && !pris.has(`${x},${z},${d}`) && filtre(x, z, d)) l.push([x, z, d]);
    return melange(l, b);
  };
  const poses = [];
  const placer = (id, genre, b, extra = {}, filtre) => {
    const m = murs(id, b, filtre)[0];
    if (!m) return null;
    const [x, z, dir] = m;
    pris.add(`${x},${z},${dir}`);
    // Un meuble dans un coin garderait deux murs : l'autre mur du même coin reste au décor.
    const p = { genre, x, z, dir, dl: (b() - 0.5) * 0.9, ...extra };
    poses.push(p);
    return p;
  };
  // Vraies baies : seulement les passerelles du pont du haut (dehors, il n'y a rien).
  const baies = [];
  for (const s of salles) if (s.sorte === 'passerelle' && s.pont === 0) for (let c = s.c0; c < s.c1; c++) { baies.push([c - c0, 0]); pris.add(`${c - c0},0,0`); }

  // Vaisseau habité : l'équipage à sa place, face à la porte, et de quoi vivre autour.
  function meublerHabite(s, id, t, b) {
    const cp = portesSalle.get(id), cases = [...zones[id].cases].sort((p, q) => Math.abs(q[0] - cp) * 2 - q[1] - (Math.abs(p[0] - cp) * 2 - p[1]));
    (s.gens || []).forEach((qui, k) => {
      const [x, z] = cases[k * 2 % cases.length], m = [0, 3, 1].find((d) => mur(x, z, d) && !pris.has(`${x},${z},${d}`)) ?? 0;
      pris.add(`${x},${z},${m}`);
      const [dx, dz] = DIRS[m]; poses.push({ genre: 'personne', id: `p${s.i}.${k}`, qui, x, z, libre: [dx * 0.75 + (b() - 0.5) * 0.4, dz * 0.75 + (b() - 0.5) * 0.3], face: Math.atan2((cp - x) * 4 - dx * 0.75, (s.pont * 3 + 1.6 - z) * 4 - dz * 0.75) });
    });
    if (t === 'M') poses.push({ genre: 'generateur', id: `x${s.i}`, x: zones[id].cases.at(-1)[0], z: s.pont * 3 + 1, libre: [0.5, -0.5] });
    if (t === 'Q') for (const k of ['', '.2', '.3']) placer(id, 'couchette', b, { id: `x${s.i}${k}` });
    if (t === 'I') { placer(id, 'moniteur', b, { id: `x${s.i}` }); placer(id, 'brancard', b); }
    if (t === 'L') for (const k of ['', '.2', '.3', '.4']) placer(id, 'cryo', b, { id: `y${s.i}${k}` });
  }

  for (const s of salles) {
    const id = `r${s.i}`, b = creerAlea(deriver(epave.graine, 61, s.i)), t = zones[id].t;
    if (id === `r${machines?.i}` && verrou) placer(id, 'courant', b, { id: 'k900' });
    for (const c of s.caisses) {
      const scellee = b() < NIVEAU.scellee;
      placer(id, 'caisse', b, { id: c.id, objet: c, scellee, modele: scellee ? 'caisse' : t === 'I' || t === 'Q' || t === 'L' ? (b() < 0.6 ? 'casier' : 'caisse') : b() < 0.3 ? 'casier' : 'caisse' });
    }
    if (s.console) placer(id, 'console', b, { id: s.console.id, objet: s.console });
    if (epave.habite) meublerHabite(s, id, t, b);
    else if (t === 'M') { placer(id, 'grille', b, { id: `g${s.i}` }); poses.push({ genre: 'generateur', id: `x${s.i}`, x: zones[id].cases.at(-1)[0], z: s.pont * 3 + 1, libre: [0.5, -0.5] }); }
    if (epave.habite && t !== 'P') continue;
    if (t === 'P') { const m = zones[id].cases.filter(([, z]) => z === s.pont * 3)[1]; poses.push({ genre: 'fauteuil', id: `x${s.i}`, x: m[0], z: m[1], libre: [0, 0.2] }); placer(id, 'decorConsole', b); }
    if (t === 'Q') { placer(id, 'couchette', b, { id: `x${s.i}` }); placer(id, 'couchette', b, { id: `x${s.i}.2` }); if (b() < 0.4) poses.push({ genre: 'drone', id: `y${s.i}`, x: zones[id].cases[0][0], z: zones[id].cases[0][1], libre: [0, 0] }); }
    if (t === 'I') { placer(id, 'moniteur', b, { id: `x${s.i}` }); placer(id, 'brancard', b); }
    if (t === 'L' || (t === 'I' && b() < 0.4)) placer(id, 'cryo', b, { id: `y${s.i}` });
  }
  // Commande de purge, dans la coursive, en face d'une soute.
  let purge = null;
  const soute = !epave.habite && salles.find((s) => s.sorte === 'soute' && `r${s.i}` !== verrou);
  if (soute) {
    const z = soute.pont * 3 + 2, b = creerAlea(deriver(epave.graine, 62));
    const liste = [];
    for (let c = soute.c0 - 1; c <= soute.c1; c++) { const x = c - c0; for (const d of [2, 0]) if (zones[lab(x, z)]?.t === 'c' && mur(x, z, d)) liste.push([x, z, d]); }
    if (liste.length) { const [x, zz, dir] = liste[0]; pris.add(`${x},${zz},${dir}`); poses.push({ genre: 'purge', id: 'g900', x, z: zz, dir, dl: (b() - 0.5) * 0.6 }); purge = `r${soute.i}`; }
  }
  // Caches : on ne les voit qu'au résonateur.
  const b = creerAlea(deriver(epave.graine, 63));
  const lieux = melange(Object.keys(zones).filter((id) => zones[id].t !== 'S' && zones[id].t !== 'd' && id !== verrou), b);
  for (let k = 0; k < (epave.habite ? 0 : 2); k++) {
    if (b() >= NIVEAU.cache || !lieux[k]) continue;
    const objet = { id: `c${900 + k}`, graine: deriver(epave.graine, 64, k) };
    if (zones[lieux[k]].t === 'c') placer(lieux[k], 'cachePanneau', b, { id: objet.id, objet });
    else { const [x, z] = b.choisir(zones[lieux[k]].cases); poses.push({ genre: 'cacheTrappe', id: objet.id, objet, x, z, libre: [(b() - 0.5) * 1.2, (b() - 0.5) * 1.2] }); }
  }
  // Un fût de carburant, parfois deux, contre le mur de certaines salles (src/visiereDirect.js les fait sauter). Placés
  // en dernier : rien d'autre ne bouge dans les épaves déjà entamées.
  const bf = creerAlea(deriver(epave.graine, 98));
  if (!epave.habite) for (const s of salles) {
    const id = `r${s.i}`, p = NIVEAU.fut[zones[id].t] || 0;
    for (const k of [0, 1]) if (bf() < (k ? p * 0.35 : p)) placer(id, 'fut', bf, { id: `f${s.i}-${k}` });
  }
  // Quelqu'un de coincé (src/rescapes.js), dans la salle la plus loin du sas où rien ne dort. Posé après tout le reste, lui aussi.
  if (epave.rescape) {
    const pleines = new Set(ennemis.map((e) => e.seg)), s = salles.filter((q) => !pleines.has(q.i) && `r${q.i}` !== verrou).sort((p, q) => q.pont - p.pont || Math.abs(q.cx) - Math.abs(p.cx))[0];
    if (s) { const id = `r${s.i}`, cp = portesSalle.get(id), gene = ([x, z]) => (poses.some((q) => q.x === x && q.z === z) ? 9 : 0), /* jamais devant une caisse, si l'on peut */ [x, z] = [...zones[id].cases].sort((p, q) => gene(p) - gene(q) || Math.abs(q[0] - cp) - q[1] - (Math.abs(p[0] - cp) - p[1]))[0]; poses.push({ genre: 'personne', id: 'p900', qui: epave.rescape, x, z, libre: [0, -0.5], face: Math.atan2((cp - x) * 4, (s.pont * 3 + 1.6 - z) * 4 + 0.5) }); }
  }
  // Une inscription ou deux, sur les murs des coursives.
  const ecrits = [];
  const coursives = Object.keys(zones).filter((id) => zones[id].t === 'c');
  const destin = destinDe(epave), propres = DESTINS[destin].ecrits; // ce qui est arrivé ici se lit aussi sur les murs
  let textes = melange([...TEXTES_VISIERE.ecrits], b); if (propres) textes = melange([...propres], creerAlea(deriver(epave.graine, 96)));
  for (let k = 0; k < (epave.habite ? 0 : epave.ponts > 2 ? 2 : 1); k++) {
    const m = murs(b.choisir(coursives), b)[0];
    if (m) { pris.add(m.join(',')); ecrits.push({ x: m[0], z: m[1], dir: m[2], texte: textes[k] }); }
  }

  // Ennemis : dans leur salle, chacun sur une case (au plus maxParSalle à la fois ; les autres, renforts, arrivent en combat).
  const mobs = [], renforts = [], parZone = {};
  const places = [[0, 0], [-0.6, 0.5], [0.6, -0.5], [0.5, 0.6]];
  for (const e of ennemis) {
    if (e.mort) continue;
    const id = `r${e.seg}`, n = (parZone[id] = (parZone[id] || 0) + 1) - 1;
    // Loin de la porte d'abord : on a le temps de les voir.
    const cp = portesSalle.get(id), zc = S[e.seg].pont * 3 + 2;
    const cases = [...zones[id].cases].sort((p, q) => (Math.abs(q[0] - cp) + Math.abs(q[1] - zc)) - (Math.abs(p[0] - cp) + Math.abs(p[1] - zc)));
    const [x, z] = cases[n % Math.max(1, cases.length - 1)];
    const [ox, oz] = places[n % places.length];
    (n < COMBAT.maxParSalle ? mobs : renforts).push({ e, zone: id, x, z, ox, oz });
  }

  const sas = zones.S.cases[0];
  return {
    habite: epave.habite || null, destin, L, H, lab, zones, portes, poses, mobs, renforts, ecrits, baies, verrou, purge,
    machines: verrou ? `r${machines.i}` : null,
    segDe: (x, z) => (lab(x, z) === '.' ? -1 : seg[z][x]),
    depart: { x: sas[0], z: sas[1], dir: 1 },
    // Reprise : dans la salle si on y était, juste après sa porte ; sinon sur le segment.
    caseDe(i) {
      const s = S[i];
      if (!s) return sas;
      if (s.fouillable) return [portesSalle.get(`r${i}`), s.pont * 3 + 1];
      return [s.c0 - c0, s.pont * 3 + 2];
    },
  };
}
