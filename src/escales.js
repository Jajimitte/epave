// Où aller ensuite, sans repasser par la carte : ce que le poste de pilotage propose quand la route est libre.
//
// - prochaines(etat, n) -> [{ i, nom, d }] : n lieux où le vaisseau sait mener tout seul, de sortes différentes si possible
//   (d en km) ; une station connue y a toujours sa place. Un lieu pas encore identifié n'a pas de nom : juste ce que le scanner en devine (ESCALES.echos).
// - lieux(etat, h) : tout ce qu'on peut choisir depuis le poste (src/expedition.js, barre) : l'indice du chapitre, ce qu'il y a autour,
//   les grands nids, les passages et la base.
// - optionsPoste(p, api) -> comment y arriver aux commandes (nouvelAbordage), ou null : il faut la carte.
// La carte (src/expedition.js) reste seule à faire le trajet et à noter les visites.
import { TYPES_POI } from '../data/galaxies.js';
import { SIGNAUX } from '../data/evenements.js';
import { STATION, habiteDe } from '../data/equipages.js';
import { ESCALES } from '../data/cockpit.js';
import { genererGalaxie } from './galaxie.js';
import { statsVaisseau } from './statsVaisseau.js';
import { lotsDebris, evenementSignal } from './panneaux.js';

let g = null;
const galaxie = (ex) => (g && g.graine === ex.graine && g.profondeur === ex.profondeur ? g : (g = genererGalaxie(ex.graine, ex.profondeur)));
const menable = (p) => !p.objectif && !p.legende && (['epave', 'planete', 'signal', 'nid'].includes(p.type) || p.equipage !== undefined);
export const GRANDS = ['nid', 'nidmere', 'ruche', 'croiseur', 'echo', 'source']; // abordage.n : rang + 1
const BOSS = ['nidmere', 'gardien', 'source'], INDICES = { signal: 'balise', survivant: 'capsule', debris: 'carcasse' };
export const sceneIndice = (ob) => Object.values(INDICES)[ob - 1];

export function prochaines(etat, n = ESCALES.nombre, loin = 1) {
  const ex = etat?.expedition; if (!ex) return [];
  const G = galaxie(ex), portee = statsVaisseau(etat).radarPortee, ici = ex.signalFait?.i ?? -1;
  const l = G.pois.filter((p) => {
    if (!menable(p) || p.i === ici) return false;
    if (p.type === 'nid' && ex.combat?.morts?.split(';').includes(`n${p.i}`)) return false; // déjà crevé
    const e = Number(ex.pois[p.i] || 0), station = p.equipage >= STATION; if (!station && (e === 3 ? p.type !== 'epave' || !entamee(ex, p) : p.equipage !== undefined ? false : ex.epaves?.[String(p.graine)]?.f)) return false; if (!station && p.equipage !== undefined && e === 3) return false; // un équipage déjà vu ne se retrouve pas
    const d = Math.hypot(p.x - ex.x, p.y - ex.y); return d > ESCALES.ici && (d < portee * loin || e >= 2);
  }).map((p) => ({ i: p.i, sorte: p.type, d: Math.hypot(p.x - ex.x, p.y - ex.y), station: p.equipage >= STATION, nom: p.equipage >= STATION ? p.nom : p.equipage !== undefined && Number(ex.pois[p.i] || 0) >= 2 ? habiteDe(p.equipage).nom : Number(ex.pois[p.i] || 0) >= 2 ? (p.type === 'planete' ? p.nom : TYPES_POI[p.type].nom) : ESCALES.echos[p.type] || ESCALES.inconnu }))
    .sort((a, b) => a.d - b.d);
  const vus = new Set(), un = l.filter((x) => !vus.has(x.sorte) && vus.add(x.sorte)); // un vrai choix : d'abord un lieu de chaque sorte
  const r = [...un, ...l.filter((x) => !un.includes(x))].slice(0, n).sort((a, b) => a.d - b.d), s = l.find((x) => x.station); if (s && !r.includes(s)) r[r.length - 1] = s;
  return r;
}
const entamee = (ex, p) => { const e = ex.epaves?.[String(p.graine)]; return Boolean(e && !e.f); };

// h : { g, v, pois, sorties (états), objectif (point ou null), fiche(p), crise, mort(i), legende, aller, passage(s), rentrer }.
export function lieux(etat, h) {
  const ex = etat.expedition, km = (p) => Math.hypot(p.x - h.v.x, p.y - h.v.y), L = [], pris = new Set([ex.signalFait?.i ?? -1]), T = ESCALES.noms;
  const mettre = (p, nom, plus = {}) => { if (!p || pris.has(p.i) || km(p) < ESCALES.ici) return; pris.add(p.i); L.push({ i: p.i, d: km(p), nom, ...plus }); };
  if (h.objectif) mettre(h.objectif, h.fiche(h.objectif)?.titre || T.indice);
  if (h.crise) mettre(h.crise, T.remede);
  let pres = prochaines(etat, ESCALES.autour); if (pres.length < ESCALES.nombre) pres = prochaines(etat, ESCALES.autour, 1e6);
  for (const e of pres) if (!pris.has(e.i)) { pris.add(e.i); L.push(e); }
  if (h.legende) L.push({ nom: h.legende.nom, d: h.legende.d, ...(h.legende.go ? { go: h.legende.go } : { i: h.legende.i }) });
  const grands = h.g.pois.filter((p) => BOSS.includes(p.type) && !h.mort(p.i) && (h.pois[p.i] >= 2 || p.type !== 'nidmere' || km(p) < statsVaisseau(etat).radarPortee)).sort((a, b) => km(a) - km(b));
  for (const p of grands) mettre(p, T[p.type]);
  let s = h.g.sorties.filter((x) => h.sorties[x.i] >= 2); if (!s.length) s = [...h.g.sorties].sort((a, b) => km(a) - km(b)).slice(0, 1);
  for (const x of s) L.push({ nom: h.sorties[x.i] >= 2 ? T.vers.replace('{nom}', h.destination(x)) : T.passage, d: km(x), go: () => h.passage(x) });
  L.push({ nom: T.base, go: h.rentrer });
  return L;
}

export function optionsPoste(p, api, fiche = null) {
  if (fiche && INDICES[fiche.type]) return { poste: true, objectif: Object.keys(INDICES).indexOf(fiche.type) + 1 };
  if (BOSS.includes(p.type)) { const b = api.etatBoss(p.i); return b && b.etat !== 'mort' ? { poste: true, nid: Math.max(1, GRANDS.indexOf(b.type)) + 1 } : null; }
  if (fiche || p.legende) { if (p.type === 'nid') return api.nidDetruit?.(p.i) ? null : { poste: true, nid: 1 }; return p.type === 'epave' && !p.absente ? { poste: true } : null; }
  if (!menable(p)) return null;
  if (p.type === 'planete') return api.etatPoi(p.i) === 3 ? null : { poste: true, debris: lotsDebris(p, api) };
  if (p.type === 'signal') return api.etatPoi(p.i) === 3 ? null : { poste: true, signal: SIGNAUX.indexOf(evenementSignal(p, api.galaxie)) + 1 };
  if (p.type === 'nid') return api.etatPoi(p.i) === 3 || api.nidDetruit?.(p.i) ? null : { poste: true, nid: 1 };
  return p.type === 'epave' && api.etatEpave(p)?.f ? null : { poste: true };
}
