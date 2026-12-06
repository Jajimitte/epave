// Options du joueur, gardées à part de la partie (elles restent même sans partie).
// reglages.valeurs : { modeCalme, tailleTexte, volume, champ, qualite, ips, touches } ;
// reglages.changer(cle, valeur) enregistre, applique et prévient les abonnés de
// reglages.surChangement(fn).
// champ : zoom de la carte d'expédition (borné par CAMERA). ips : compteur d'images par
// seconde. touches : { action: { code, nom } } pour chaque commande de COMMANDES (code =
// KeyboardEvent.code, nom = étiquette vue à la saisie).
// Format enregistré : { version: VERSION_REGLAGES, ...valeurs }. migrerTouches() fait passer
// les touches d'une version à la suivante (reglages.migration dit ce qui a changé).
//
// Version 1 (jusqu'à E2d) -> 2 (E2e) : la distorsion quitte Maj pour F, Maj devient le boost.
// - Distorsion gardée sur Maj (le défaut d'E2d) : elle passe sur F ; si F servait au zoom
//   arrière (son défaut d'E2d), le zoom arrière passe sur T (son nouveau défaut).
// - Distorsion réattribuée à une autre touche : ce choix est gardé, rien d'autre ne bouge.
// - Le boost prend Maj, sauf si Maj est déjà prise par une autre action (choix du joueur) :
//   il prend alors sa touche par défaut quand même, et le conflit est signalé (écran
//   Commandes, et une fois dans le journal de l'expédition).
//
// Version 2 (E2e) -> 3 (E2f) : qualite peut valoir 'auto' (qualité Automatique, le nouveau
// défaut). E2e enregistrait la qualité par défaut comme un choix : une qualité égale au défaut
// d'E2e de l'appareil (Haute sur ordinateur, Moyenne au doigt) devient 'auto' ; une autre
// qualité (choisie à la main, ou acceptée dans la proposition d'E2e) est gardée. Un choix fait
// à la main ensuite n'est jamais remplacé par le mode Automatique.

import { OPTIONS_DEFAUT, TAILLES_TEXTE, COMMANDES } from '../data/regles.js';
import { CAMERA } from '../data/galaxies.js';
import { QUALITES, QUALITE_DEFAUT, QUALITE_DEFAUT_E2E, QUALITE_AUTO } from '../data/rendu3d.js';

// Qualité graphique par défaut : moyenne sur un appareil tactile, haute sinon.
const estTactile = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
function qualiteParDefaut() {
  return estTactile() ? QUALITE_DEFAUT.tactile : QUALITE_DEFAUT.ordinateur;
}
// Qualité valide : une des QUALITES, ou 'auto'.
export const qualiteValide = (q) => q === QUALITE_AUTO || Object.hasOwn(QUALITES, q);

export function touchesParDefaut() {
  const t = {};
  for (const c of COMMANDES) t[c.id] = { code: c.defaut, nom: '' };
  return t;
}

const CLE = 'epave.options';
export const VERSION_REGLAGES = 3;
const abonnes = new Set();

// Maj gauche et Maj droite : une action attribuée à Maj gauche répond aux deux.
export function memeTouche(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  const s = new Set([a, b]);
  return s.has('ShiftLeft') && s.has('ShiftRight');
}

function migrerTouches(touches, version) {
  const t = { ...touches };
  const changements = [];
  if (version < 2) {
    const dist = t.distorsion?.code;
    if (!dist || dist === 'ShiftLeft') {
      t.distorsion = { code: 'KeyF', nom: '' };
      changements.push('distorsion');
      if (!t.zoomMoins || t.zoomMoins.code === 'KeyF') { t.zoomMoins = { code: 'KeyT', nom: '' }; changements.push('zoomMoins'); }
    }
    if (!t.boost) { t.boost = { code: 'ShiftLeft', nom: '' }; changements.push('boost'); }
  }
  return { touches: t, changements };
}

let migration = [];
let migrationQualite = false;

function lire() {
  try {
    const d = JSON.parse(localStorage.getItem(CLE) || '{}');
    const v = { ...OPTIONS_DEFAUT, qualite: qualiteParDefaut(), touches: touchesParDefaut() };
    if (qualiteValide(d.qualite)) v.qualite = d.qualite;
    if (typeof d.modeCalme === 'boolean') v.modeCalme = d.modeCalme;
    if (TAILLES_TEXTE.some((t) => t.id === d.tailleTexte)) v.tailleTexte = d.tailleTexte;
    if (Number.isFinite(d.volume)) v.volume = Math.min(100, Math.max(0, Math.round(d.volume)));
    if (Number.isFinite(d.champ)) v.champ = Math.min(CAMERA.champMax, Math.max(CAMERA.champMin, d.champ));
    if (typeof d.ips === 'boolean') v.ips = d.ips;
    // Touches : migrées depuis la version enregistrée (1 si absente : E2d ou avant).
    const version = Number.isInteger(d.version) ? d.version : 1;
    let lues = d.touches && typeof d.touches === 'object' ? d.touches : {};
    if (version < 2 && Object.keys(d).length) {
      const m = migrerTouches(lues, version);
      lues = m.touches;
      migration = m.changements;
    }
    // E2f : la qualité par défaut d'E2e (enregistrée comme un choix) devient Automatique.
    if (version < 3 && Object.keys(d).length) {
      const defautE2e = estTactile() ? QUALITE_DEFAUT_E2E.tactile : QUALITE_DEFAUT_E2E.ordinateur;
      if (!d.qualite || d.qualite === defautE2e) v.qualite = QUALITE_AUTO;
      migrationQualite = true;
    }
    for (const c of COMMANDES) {
      const x = lues[c.id];
      if (x && typeof x.code === 'string' && /^[A-Za-z0-9]{1,24}$/.test(x.code)) {
        v.touches[c.id] = { code: x.code, nom: typeof x.nom === 'string' ? x.nom.slice(0, 12) : '' };
      }
    }
    return v;
  } catch {
    return { ...OPTIONS_DEFAUT, qualite: qualiteParDefaut(), touches: touchesParDefaut() };
  }
}

function appliquer(v) {
  const t = TAILLES_TEXTE.find((x) => x.id === v.tailleTexte) || TAILLES_TEXTE[0];
  document.documentElement.style.fontSize = `${t.px}px`;
  document.documentElement.dataset.texte = t.id;
}

export const reglages = {
  valeurs: lire(),
  // Actions dont la touche a changé à la migration (vide sinon).
  migration,

  // Paires d'actions qui partagent une touche : [[commandeA, commandeB], ...].
  conflits() {
    const t = reglages.valeurs.touches;
    const paires = [];
    for (let i = 0; i < COMMANDES.length; i++) {
      for (let j = i + 1; j < COMMANDES.length; j++) {
        if (memeTouche(t[COMMANDES[i].id]?.code, t[COMMANDES[j].id]?.code)) paires.push([COMMANDES[i], COMMANDES[j]]);
      }
    }
    return paires;
  },

  changer(cle, valeur) {
    reglages.valeurs[cle] = valeur;
    try { localStorage.setItem(CLE, JSON.stringify({ version: VERSION_REGLAGES, ...reglages.valeurs })); } catch { /* stockage plein : l'option reste active pour la session */ }
    appliquer(reglages.valeurs);
    for (const fn of [...abonnes]) fn(cle, valeur);
  },

  surChangement(fn) {
    abonnes.add(fn);
    return () => abonnes.delete(fn);
  },
};

appliquer(reglages.valeurs);
// Une migration est écrite tout de suite (le joueur garde ses autres réglages).
if (migration.length || migrationQualite) {
  try { localStorage.setItem(CLE, JSON.stringify({ version: VERSION_REGLAGES, ...reglages.valeurs })); } catch { /* sans stockage : migré à chaque lancement */ }
}
