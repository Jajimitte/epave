// Le plan dessiné d'une station (data/stations.js) devient un niveau, même forme que src/visiereNiveau.js. Module pur.
//
// niveauStation(epave) -> niveau ; epave : celle de genererHabite (src/vaisseauHabite.js), dont habite.plan est rempli.
//   Les salles gardent le rang de leur segment : la partie en cours sait où l'on était.
import { DIRS, cleArete } from './visiereNiveau.js';
import { AFFICHES_STATIONS } from '../data/stations.js';

export function niveauStation(epave) {
  const P = epave.habite.plan, H = P.plan.length, L = Math.max(...P.plan.map((l) => l.length)), zones = {}, portes = {}, poses = [], ids = {}, foyer = { salles: [], coursive: { murs: [] } };
  let salle = 0, couloir = 0; const segments = epave.segments.filter((s) => s.lettre);
  for (const [lettre, Z] of Object.entries(P.zones)) {
    const id = ids[lettre] = lettre === 'S' ? 'S' : Z.t === 'c' ? `c0.${couloir++}` : `r${salle++}`, seg = lettre === 'S' ? 0 : segments.find((s) => s.lettre === lettre)?.i ?? -1;
    zones[id] = { id, t: Z.t, nom: Z.nom, seg, cases: [], lampe: Z.lampe, sombre: Z.ombre };
    if (/^r/.test(id)) foyer.salles[salle - 1] = { murs: Z.murs || [], tapis: Z.tapis, fils: Z.fils || 0, devant: Z.devant || {}, fixe: Z.fixe || [], milieu: Z.milieu || [] }; else if (Z.t === 'c' && Z.murs) foyer.coursive = { murs: Z.murs, fils: Z.fils || 0 };
  }
  const lab = (x, z) => ids[P.plan[z]?.[x]] || '.';
  for (let z = 0; z < H; z++) for (let x = 0; x < L; x++) if (lab(x, z) !== '.') zones[lab(x, z)].cases.push([x, z]);
  for (const [x, z, d] of P.portes) { const x2 = x + DIRS[d][0], z2 = z + DIRS[d][1]; portes[cleArete(x, z, x2, z2)] = x < x2 || z < z2 ? { a: [x, z], b: [x2, z2], verrou: false } : { a: [x2, z2], b: [x, z], verrou: false }; }
  for (const [lettre, Z] of Object.entries(P.zones)) {
    Object.entries(Z.gens || {}).forEach(([qui, [x, z, m]], k) => { const [dx, dz] = DIRS[m]; poses.push({ genre: 'personne', id: `p${ids[lettre]}.${k}`, qui, x, z, libre: [dx * 0.7, dz * 0.7], face: Math.atan2(-dx, -dz) }); });
    (Z.objets || []).forEach(([genre, x, z, dir], k) => poses.push(['generateur', 'drone', 'fauteuil'].includes(genre) ? { genre, id: `o${ids[lettre]}.${k}`, x, z, libre: dir || [0, 0] } : { genre, id: `o${ids[lettre]}.${k}`, x, z, dir, dl: 0 }));
  }
  (epave.habite.retrouves || []).forEach((qui, k) => { const l = P.places?.[k]; if (!l) return; const [x, z, m] = l, [dx, dz] = DIRS[m]; poses.push({ genre: 'personne', id: `p${lab(x, z)}.9${k}`, qui, x, z, libre: [dx * 0.7, dz * 0.7], face: Math.atan2(-dx, -dz) }); });
  const S = zones.S.cases[0], [dx, dz, dir] = P.depart || [...S, 0], sur = (i) => zones[Object.keys(zones).find((id) => zones[id].seg === i)]?.cases;
  return {
    habite: { ...epave.habite, foyer, affiches: AFFICHES_STATIONS }, destin: 'abandon', L, H, lab, zones, portes, poses, mobs: [], renforts: [], ecrits: [], baies: P.baies || [], verrou: null, purge: null, machines: null,
    segDe: (x, z) => zones[lab(x, z)]?.seg ?? -1, depart: { x: dx, z: dz, dir },
    // Reprise : dans la salle où l'on était, sur la case la plus proche d'une de ses portes.
    caseDe(i) { const l = sur(i); if (!l) return S; return [...l].sort((a, b) => porte(a) - porte(b))[0]; },
  };
  function porte([x, z]) { return Math.min(...P.portes.flatMap(([px, pz, d]) => [[px, pz], [px + DIRS[d][0], pz + DIRS[d][1]]]).map(([a, b]) => Math.hypot(a - x, b - z))); }
}
