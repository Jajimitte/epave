// Greffes (étape E6) : logique pure (aucun DOM). Données : data/greffes.js.
//
// État, dans l'expédition en cours (perdu au retour et à la chute, comme elle) :
// - ex.greffes : liste d'identifiants des greffes tenues (contrat commun : jamais modifiée sur
//   place, toujours remplacée par une nouvelle liste ; les caches s'appuient là-dessus).
// - ex.greffesEtat : { n (choix déjà tirés : graine du suivant), attente: [{ o (origine),
//   c: [3 ids] }] (choix pas encore faits, gardés tels quels au rechargement), epaves:
//   [graines des épaves fouillées déjà récompensées] }.
//
// - greffe(id) -> définition, ou null ; GREFFES_PAR_ID.
// - tirer(graine, possedees, profondeur, origine) -> jusqu'à TIRAGE.choix ids distincts, jamais
//   une greffe déjà tenue ; poids selon la rareté (plus de rares en profondeur, après un nid
//   ou un boss) et bonus aux greffes qui feraient un combo avec une greffe tenue.
// - synergies(liste) -> synergies actives ; comboAvec(id, liste) -> synergie que prendre id
//   compléterait (ou null) ; partenaires(id) -> synergies où id figure.
// - modsGreffes(liste) / effetsGreffes(liste) -> totaux gelés (greffes + combos), même objet
//   tant que la liste ne change pas : lisibles à chaque image sans rien créer. effetsGreffes
//   donne toutes les clés (0 si absentes).
// - validerGreffes(x) -> { greffes, greffesEtat } propres (sauvegarde.js).
// Source « greffes » des modificateurs (src/modificateurs.js), enregistrée au chargement du
// module : modsGreffes(etat.expedition.greffes).

import { GREFFES, SYNERGIES, RARETES, TIRAGE } from '../data/greffes.js';
import { creerAlea } from './alea.js';
import { enregistrerSource } from './modificateurs.js';

export const GREFFES_PAR_ID = new Map(GREFFES.map((g) => [g.id, g]));
export const greffe = (id) => GREFFES_PAR_ID.get(id) || null;

const CLES_EFFETS = ['critique', 'premierCoup', 'elan', 'souffleDegats', 'souffleRecharge', 'explosionDegats', 'explosionRayon',
  'ondeDegats', 'ondeRayon', 'epines', 'volBouclier', 'minageDuree', 'minageFacteur', 'minageBouclier', 'regenCoque'];
const AUCUN_EFFET = Object.freeze(Object.fromEntries(CLES_EFFETS.map((c) => [c, 0])));
const AUCUN_MOD = Object.freeze({});

export function synergies(liste) {
  if (!liste?.length) return [];
  return SYNERGIES.filter((s) => s.greffes.every((id) => liste.includes(id)));
}
export function comboAvec(id, liste = []) {
  if (liste.includes(id)) return null;
  return SYNERGIES.find((s) => s.greffes.includes(id) && s.greffes.every((x) => x === id || liste.includes(x))) || null;
}
export const partenaires = (id) => SYNERGIES.filter((s) => s.greffes.includes(id));

// Totaux, recalculés seulement quand la liste change (nouvel objet tableau).
let listeMods = null, totalMods = AUCUN_MOD, listeEffets = null, totalEffets = AUCUN_EFFET;
function sommer(liste, champ) {
  const t = {};
  const ajouter = (o) => { for (const [k, v] of Object.entries(o || {})) t[k] = (t[k] || 0) + v; };
  for (const id of liste) ajouter(greffe(id)?.[champ]);
  for (const s of synergies(liste)) ajouter(s[champ]);
  return t;
}
export function modsGreffes(liste) {
  if (!Array.isArray(liste) || !liste.length) return AUCUN_MOD;
  if (liste !== listeMods) { listeMods = liste; totalMods = Object.freeze(sommer(liste, 'mods')); }
  return totalMods;
}
export function effetsGreffes(liste) {
  if (!Array.isArray(liste) || !liste.length) return AUCUN_EFFET;
  if (liste !== listeEffets) { listeEffets = liste; totalEffets = Object.freeze({ ...AUCUN_EFFET, ...sommer(liste, 'effets') }); }
  return totalEffets;
}

enregistrerSource('greffes', (etat) => {
  const l = etat?.expedition?.greffes;
  return l?.length ? modsGreffes(l) : null;
});

export function tirer(graine, possedees = [], profondeur = 1, origine = 'essaim') {
  const a = creerAlea(graine);
  const kRare = TIRAGE.bonusRare[origine] || 1;
  const poidsRarete = Object.fromEntries(RARETES.map((r) => [r.id, (r.poids + r.parProfondeur * Math.max(0, profondeur - 1)) * (r.id === 'commune' ? 1 : kRare)]));
  const reste = GREFFES.filter((g) => !possedees.includes(g.id))
    .map((g) => ({ id: g.id, poids: poidsRarete[g.rarete] * (comboAvec(g.id, possedees) ? TIRAGE.bonusSynergie : 1) }));
  const choix = [];
  while (choix.length < TIRAGE.choix && reste.length) {
    const x = a.pondere(reste);
    choix.push(x.id);
    reste.splice(reste.indexOf(x), 1);
  }
  return choix;
}

export function validerGreffes(x) {
  const ids = (l, max) => (Array.isArray(l) ? [...new Set(l.filter((id) => GREFFES_PAR_ID.has(id)))].slice(0, max) : []);
  const greffes = ids(x?.greffes, GREFFES.length);
  const e = x?.greffesEtat;
  const attente = Array.isArray(e?.attente) ? e.attente.slice(0, 8)
    .map((o) => ({ o: typeof o?.o === 'string' ? o.o.slice(0, 12) : 'essaim', c: ids(o?.c, TIRAGE.choix).filter((id) => !greffes.includes(id)) }))
    .filter((o) => o.c.length) : [];
  const epaves = Array.isArray(e?.epaves) ? e.epaves.map(String).filter((s) => /^\d+$/.test(s)).slice(-400) : [];
  return { greffes, greffesEtat: { n: Math.max(0, Math.floor(Number(e?.n) || 0)), attente, epaves } };
}
