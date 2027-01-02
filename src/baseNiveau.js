// Le plan de la base, pour s'y promener à pied. Même forme que src/visiereNiveau.js ; module pur (ni DOM, ni Three.js).
//
// niveauBase({ salles, hall, appels, regie, registre, porte, debout }) -> niveau pour visiere.charger({ niveau })
//   salles[k] (les douze terrains) : null (libre) ou { id, nom, n, borne: [lignes d'écran], gens: [{ qui, modele, nom }] }.
//
//   . 0 1  2 3  4 5 | porte | 9 10  11 12  13 14     z 0-1  salles 0 à 5
//     couloir ouest |  hall |       couloir est      z 2
//   . 0 1  2 3  4 5 |  hall | 9 10  11 12  13 14     z 3-4  salles 6 à 11
//                   |  quai | sas                    z 5   (au sud : les vitres, le vaisseau dehors)
import { DIRS, cleArete } from './visiereNiveau.js';
import { SALLES_BASE, HALL, AFFICHES_BASE, TEXTES_BASE_PIED as T } from '../data/basePied.js';

export const L_BASE = 15, H_BASE = 6, GRAINE_BASE = 90210;
const COLS = [0, 2, 4, 9, 11, 13];
// Le coin nord-ouest de chaque salle, sa porte et la case devant.
export const salleA = (k) => ({ x: COLS[k % 6], z: k < 6 ? 0 : 3 });
export const entreeDe = (k) => { const { x, z } = salleA(k); return { x: x + (k % 2), z: k < 6 ? 1 : 3, dir: k < 6 ? 0 : 2 }; };

export function niveauBase({ salles, appels = [], regie = null, registre = true, porte = null, debout = 0, libres = true }) {
  const grille = Array.from({ length: H_BASE }, () => Array(L_BASE).fill('.')), zones = {}, portes = {}, poses = [], baies = [];
  const zone = (id, t, nom, x0, z0, x1, z1, plus = {}) => { const Z = zones[id] = { id, t, nom, seg: -1, cases: [], ...plus }; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { grille[z][x] = id; Z.cases.push([x, z]); } };
  const lab = (x, z) => (x < 0 || z < 0 || x >= L_BASE || z >= H_BASE ? '.' : grille[z][x]);
  const ouvrir = (x, z, x2, z2) => { portes[cleArete(x, z, x2, z2)] = x < x2 || z < z2 ? { a: [x, z], b: [x2, z2], verrou: false } : { a: [x2, z2], b: [x, z], verrou: false }; };
  const foyer = { salles: [], coursive: { murs: ['affiche:regles', 'ballots', 'outils', 'rayon:lampes'].slice(0, Math.max(0, debout - 4)), fils: debout > 6 ? 0.6 : 0 } };

  zone('S', 'S', T.sas, 9, 5, 9, 5);
  zone('cO', 'c', T.couloirs[0], 0, 2, 5, 2); zone('cE', 'c', T.couloirs[1], 9, 2, 14, 2);
  salles.forEach((s, k) => {
    const { x, z } = salleA(k), D = s && SALLES_BASE[s.id], id = `r${k}`, E = entreeDe(k);
    zone(id, D ? D.t : 'A', s ? s.nom : T.vide, x, z, x + 1, z + 1, { nu: !s, sombre: !s });
    ouvrir(E.x, E.z, E.x, 2);
    // La borne, sur le mur du fond, face à la porte : la première chose qu'on voit en entrant.
    const fond = E.dir === 0 ? z : z + 1;
    if (s || libres) poses.push({ genre: 'borne', id: `b${k}`, borne: s ? s.id : `terrain-${k}`, x: E.x, z: fond, dir: E.dir, dl: 0, nom: s ? s.nom : T.vide, verbe: s ? T.ouvrir : T.construire, ecran: [s ? s.borne : T.bornes.libre, s ? '#ffb347' : '#8fd0a8'] });
    if (!s) { foyer.salles[k] = null; return; }
    foyer.salles[k] = { murs: D.murs.slice(0, s.n).flat(), tapis: D.tapis && s.n >= D.tapis[1] ? D.tapis[0] : null, fils: D.fils && s.n >= D.fils ? 0.7 : 0, devant: {} };
    // Les gros objets, chacun sur son mur ; la porte et la borne gardent le leur.
    const pris = new Set([`${E.x},${fond},${E.dir}`]), murs = [];
    for (const [cx, cz] of zones[id].cases) for (const d of [3, 1, E.dir, (E.dir + 2) % 4]) { const [dx, dz] = DIRS[d], n = lab(cx + dx, cz + dz); if (n !== id && !portes[cleArete(cx, cz, cx + dx, cz + dz)] && !pris.has(`${cx},${cz},${d}`)) murs.push([cx, cz, d]); }
    const autre = E.x === x ? x + 1 : x; // la colonne sans porte : là qu'on met les gens et les machines
    murs.sort((a, b) => Math.abs(a[0] - autre) - Math.abs(b[0] - autre));
    (s.gens || []).forEach((g, j) => {
      const cx = autre, cz = j ? (fond === z ? z + 1 : z) : fond, m = DIRS[E.dir];
      poses.push({ genre: 'personne', id: `p${k}.${j}`, borne: s.id, ...g, x: cx, z: cz, libre: [(autre - E.x) * 0.35, m[1] * 0.35], face: Math.atan2((E.x - cx) * 4, -m[1] * 4) });
      if (D.comptoir) foyer.salles[k].devant[g.qui] = 'comptoir';
    });
    let rang = 0;
    for (const [v, liste] of D.poses.entries()) if (v < s.n) for (const genre of liste) {
      const pid = `o${k}.${rang++}`;
      if (genre === 'generateur') { poses.push({ genre, id: pid, x: autre, z: E.z, libre: [(autre - E.x) * 0.5, E.dir === 0 ? -0.4 : 0.4] }); continue; }
      if (genre === 'drone' || genre === 'fauteuil') { poses.push({ genre, id: pid, x: autre, z: E.z, libre: [0, 0] }); continue; }
      const i = murs.findIndex(([cx, cz, d]) => !(s.gens?.length && cx === autre && cz === fond && d === E.dir)); if (i < 0) continue;
      const [cx, cz, d] = murs.splice(i, 1)[0]; poses.push({ genre, id: pid, x: cx, z: cz, dir: d, dl: 0 });
    }
  });

  // Le hall, la grande porte au nord, le quai au sud.
  zone('r12', 'Q', T.hall, 6, 2, 8, 4); zone('r13', 'M', T.faille, 6, 0, 8, 1); zone('r14', 'A', T.quai, 6, 5, 8, 5);
  ouvrir(5, 2, 6, 2); ouvrir(8, 2, 9, 2); ouvrir(7, 1, 7, 2); ouvrir(7, 4, 7, 5); ouvrir(8, 5, 9, 5);
  baies.push([6, 5, 2], [7, 5, 2], [8, 5, 2]);
  foyer.salles[12] = { murs: HALL.murs.filter(([n]) => debout >= n).map(([, m]) => m), fils: debout >= HALL.fils ? 0.6 : 0, tapis: debout >= HALL.tapis ? 'carreaux' : null };
  foyer.salles[13] = { murs: [], fixe: [[7, 0, 0, 'grandePorte']] }; foyer.porte = porte; foyer.salles[14] = { murs: ['ballots', 'affiche:sorties'] };
  if (regie) poses.push({ genre: 'borne', id: 'bRegie', borne: 'regie', x: 6, z: 3, dir: 3, dl: 0, nom: T.regie, verbe: T.regarder, ecran: [regie.pret ? T.bornes.regiePrete : T.bornes.regie, regie.pret ? '#9fe0a8' : '#ffb347'] });
  if (registre) poses.push({ genre: 'borne', id: 'bJournal', borne: 'journal', x: 8, z: 3, dir: 1, dl: 0, nom: T.journal, verbe: T.lire, ecran: [T.bornes.registre, '#ffb347'] });
  poses.push({ genre: 'borne', id: 'bPorte', borne: 'phare', x: 6, z: 0, dir: 3, dl: 0, nom: porte?.nom || T.faille, verbe: T.regarder, ecran: [T.bornes.porte, '#ff9a5a'] });
  // Ceux qui appellent depuis l'extérieur : une radio chacun, sur le quai et dans le hall.
  const radios = [[6, 5, 3], [6, 4, 3], [8, 4, 1], [6, 4, 2]];
  appels.forEach((a) => { const [x, z, dir] = radios[a.place % 4]; poses.push({ genre: 'borne', id: `v${a.place}`, borne: `visite-${a.place}`, x, z, dir, dl: 0, nom: T.appel.replace('{titre}', a.titre), verbe: T.repondre, ecran: [T.bornes.appel, '#9fe0a8'] }); });

  return {
    habite: { id: 'base', base: true, foyer, affiches: AFFICHES_BASE, objectif: T.objectif, partir: T.partir, sortir: T.sortir, verbeSas: T.verbeSas, touches: T.touches },
    destin: 'abandon', L: L_BASE, H: H_BASE, lab, zones, portes, poses, mobs: [], renforts: [], ecrits: [], baies, verrou: null, purge: null, machines: null,
    segDe: () => -1, depart: { x: 7, z: 5, dir: 0 }, caseDe: () => [7, 5],
  };
}
