// Le rayon tracteur, les épaves légendaires et les débris (étape RT). Module pur : aucune
// dépendance au DOM ni à la sauvegarde. Données et textes : data/tracteur.js.
//
// Une épave légendaire est une épave ordinaire de sa galaxie, marquée (p.legende = id, p.nom) :
// aucun point n'est ajouté ni déplacé, les sauvegardes d'expédition en cours restent justes.
// Prise par le faisceau de la base, elle l'est pour toujours, même si le vaisseau tombe ensuite.
//
// État : etat.phare.quais = { id: 'vue' (repérée en expédition) | 'arrivee' (emportée par le
//   faisceau, fenêtre du quai à montrer) | 'amarree' (vue à la base) } ;
//   etat.expedition.tracteur = null | { id, x, y, actif, vagues } : épave remorquée, ou lâchée
//   en route (elle reste où elle est jusqu'à la fin de l'expédition ou au prochain saut) ;
//   etat.expedition.debris : débris ramassés dans cette galaxie, « i.k » séparés par « ; ».
//
// - legende(id), legendeDuLieu(lieuId), etatLegende(etat, id) -> 'inconnue' | 'vue' | 'arrivee' | 'amarree'
// - acquise(etat, id) : à quai (ou en route vers le quai) ; quais(etat) -> LEGENDES à quai
// - marquerLegende(pois, L, { depart, rayon, graine }) (src/galaxie.js)
// - debrisDe(p) -> [{ id, x, y, h, taille, rot, res, n }] : les débris d'une épave, toujours les mêmes
// - trajetPhare(p0, depart) -> { x, y } : où le faisceau attend l'épave trouvée en p0
// - voir(etat, id), amarrer(etat, id) -> ressources versées ou null, accueillir(etat, id)
// - validerQuais(x), validerTracteur(x) : sauvegarde

import { LEGENDES, PLACEMENT_LEGENDE, GRAPPIN, REMORQUAGE } from '../data/tracteur.js';
import { creerAlea, deriver } from './alea.js';

export const legende = (id) => LEGENDES.find((l) => l.id === id) || null;
export const legendeDuLieu = (lieuId) => LEGENDES.find((l) => l.lieu === lieuId) || null;
export const etatLegende = (etat, id) => etat?.phare?.quais?.[id] || 'inconnue';
export const acquise = (etat, id) => ['arrivee', 'amarree'].includes(etatLegende(etat, id));
export const quais = (etat) => LEGENDES.filter((l) => acquise(etat, l.id));

// L'épave du lieu L qui devient légendaire : pas un objectif du chapitre, hors de l'amas de
// départ, à une distance raisonnable du départ. Renvoie le point marqué, ou null.
export function marquerLegende(pois, L, { depart, rayon, graine }) {
  const D = L && legendeDuLieu(L.id);
  if (!D) return null;
  const { min, max } = PLACEMENT_LEGENDE;
  const libres = pois.filter((p) => p.type === 'epave' && !p.objectif && p.amas !== 0);
  const bande = libres.filter((p) => { const d = Math.hypot(p.x - depart.x, p.y - depart.y); return d >= rayon * min && d <= rayon * max; });
  const l = bande.length ? bande : libres;
  if (!l.length) return null;
  const p = l[deriver(graine, 7300) % l.length];
  p.legende = D.id;
  return p;
}

export function debrisDe(p) {
  const a = creerAlea(deriver(p.graine, 8800));
  const [d0, d1] = GRAPPIN.distance;
  const l = [];
  const base = a() * Math.PI * 2;
  const { x: x0, y: y0 } = p.origine || p; // une épave remorquée laisse ses débris derrière elle
  for (let k = 0; k < GRAPPIN.parEpave; k++) {
    const ang = base + (k / GRAPPIN.parEpave) * Math.PI * 2 + (a() - 0.5) * 1.2, d = d0 + a() * (d1 - d0);
    const b = a.pondere(GRAPPIN.butin);
    l.push({ id: `${p.i}.${k}`, x: x0 + Math.cos(ang) * d, y: y0 + Math.sin(ang) * d, h: -14 + a() * 22, taille: 0.75 + a() * 0.7, rot: a() * 6.28, res: b.res, n: b.n });
  }
  return l;
}

export function trajetPhare(p0, depart) {
  const dx = depart.x - p0.x, dy = depart.y - p0.y, d = Math.hypot(dx, dy) || 1;
  const k = REMORQUAGE.trajet / d; // vers le départ, donc jamais hors de la galaxie
  return { x: p0.x + dx * k, y: p0.y + dy * k };
}

// --- Changements (à appeler dans partie.modifier) ---------------------------------------------
const q = (etat) => { const p = etat.phare || (etat.phare = {}); return p.quais || (p.quais = {}); };
export function voir(etat, id) {
  if (!legende(id) || q(etat)[id]) return false;
  q(etat)[id] = 'vue';
  return true;
}
export function amarrer(etat, id) {
  const D = legende(id);
  if (!D || acquise(etat, id)) return null;
  q(etat)[id] = 'arrivee';
  for (const [r, n] of Object.entries(D.reserves)) etat.ressources[r] = (etat.ressources[r] || 0) + n;
  return { ...D.reserves };
}
export function accueillir(etat, id) {
  if (q(etat)[id] !== 'arrivee') return false;
  q(etat)[id] = 'amarree';
  return true;
}

// --- Sauvegarde ----------------------------------------------------------------------------
export function validerQuais(x) {
  const r = {};
  if (x && typeof x === 'object') for (const [id, v] of Object.entries(x)) if (legende(id) && ['vue', 'arrivee', 'amarree'].includes(v)) r[id] = v;
  return r;
}
export function validerTracteur(x) {
  const debris = typeof x?.debris === 'string' ? x.debris.split(';').filter((t) => /^\d+\.\d+$/.test(t)).slice(-6000).join(';') : '';
  const t = x?.tracteur;
  const nombre = (v) => typeof v === 'number' && Number.isFinite(v);
  const tracteur = t && legende(t.id) && nombre(t.x) && nombre(t.y)
    ? { id: t.id, x: t.x, y: t.y, actif: Boolean(t.actif), vagues: Math.min(REMORQUAGE.vagues.length, Math.max(0, Math.floor(Number(t.vagues) || 0))) } : null;
  return { tracteur, debris };
}

// Couleur « #rrggbb » -> [r, g, b] de 0 à 1 (gardée : appelée à chaque image).
const couleurs = new Map();
export function couleurHex(hex) {
  if (!couleurs.has(hex)) couleurs.set(hex, [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255));
  return couleurs.get(hex);
}
