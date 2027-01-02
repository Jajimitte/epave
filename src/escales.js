// Où aller ensuite, sans repasser par la carte : ce que le poste de pilotage propose quand la route est libre.
//
// - prochaines(etat, n) -> [{ i, nom, d }] : n lieux où le vaisseau sait mener tout seul, de sortes différentes si possible
//   (d en km) ; une station connue y a toujours sa place. Un lieu pas encore identifié n'a pas de nom : juste ce que le scanner en devine (ESCALES.echos).
// - optionsPoste(p, api) -> comment y arriver aux commandes (nouvelAbordage), ou null : il faut la carte.
// La carte (src/expedition.js) reste seule à faire le trajet et à noter les visites.
import { TYPES_POI } from '../data/galaxies.js';
import { SIGNAUX } from '../data/evenements.js';
import { STATION } from '../data/equipages.js';
import { ESCALES } from '../data/cockpit.js';
import { genererGalaxie } from './galaxie.js';
import { statsVaisseau } from './statsVaisseau.js';
import { lotsDebris, evenementSignal } from './panneaux.js';

let g = null;
const galaxie = (ex) => (g && g.graine === ex.graine && g.profondeur === ex.profondeur ? g : (g = genererGalaxie(ex.graine, ex.profondeur)));
const menable = (p) => !p.objectif && !p.legende && (['epave', 'planete', 'signal', 'nid'].includes(p.type) || p.equipage >= STATION);

export function prochaines(etat, n = ESCALES.nombre) {
  const ex = etat?.expedition; if (!ex) return [];
  const G = galaxie(ex), portee = statsVaisseau(etat).radarPortee, ici = ex.signalFait?.i ?? -1;
  const l = G.pois.filter((p) => {
    if (!menable(p) || p.i === ici) return false;
    if (p.type === 'nid' && ex.combat?.morts?.split(';').includes(`n${p.i}`)) return false; // déjà crevé
    const e = Number(ex.pois[p.i] || 0), station = p.equipage >= STATION; if (!station && (e === 3 ? p.type !== 'epave' || !entamee(ex, p) : ex.epaves?.[String(p.graine)]?.f)) return false;
    const d = Math.hypot(p.x - ex.x, p.y - ex.y); return d > ESCALES.ici && (d < portee || e >= 2);
  }).map((p) => ({ i: p.i, sorte: p.type, d: Math.hypot(p.x - ex.x, p.y - ex.y), station: p.equipage >= STATION, nom: p.equipage >= STATION ? p.nom : Number(ex.pois[p.i] || 0) >= 2 ? (p.type === 'planete' ? p.nom : TYPES_POI[p.type].nom) : ESCALES.echos[p.type] || ESCALES.inconnu }))
    .sort((a, b) => a.d - b.d);
  const vus = new Set(), un = l.filter((x) => !vus.has(x.sorte) && vus.add(x.sorte)); // un vrai choix : d'abord un lieu de chaque sorte
  const r = [...un, ...l.filter((x) => !un.includes(x))].slice(0, n).sort((a, b) => a.d - b.d), s = l.find((x) => x.station); if (s && !r.includes(s)) r[r.length - 1] = s;
  return r;
}
const entamee = (ex, p) => { const e = ex.epaves?.[String(p.graine)]; return Boolean(e && !e.f); };

export function optionsPoste(p, api) {
  if (!menable(p)) return null;
  if (p.type === 'planete') return api.etatPoi(p.i) === 3 ? null : { poste: true, debris: lotsDebris(p, api) };
  if (p.type === 'signal') return api.etatPoi(p.i) === 3 ? null : { poste: true, signal: SIGNAUX.indexOf(evenementSignal(p, api.galaxie)) + 1 };
  if (p.type === 'nid') return api.etatPoi(p.i) === 3 || api.nidDetruit?.(p.i) ? null : { poste: true, nid: true };
  return p.type === 'epave' && api.etatEpave(p)?.f ? null : { poste: true };
}
