// Musique du jeu (E12) : choisit la situation d'après l'état du jeu et la donne au moteur
// (musiqueMoteur.js), qui passe d'un morceau à l'autre en fondu enchaîné. De vrais instruments,
// en fragments assemblés en direct (assets/musique, data/musique.js).
//
// Situations, de la plus forte à la plus faible (PRIORITE) :
// - saut : pendant l'animation d'un saut (expedition.enSaut) ;
// - boss : un boss engagé (nid-mère ou gardien, E9 : combat.boss.actif), ou un ennemi agressif
//   dont le type est dans DETECTION.typesBoss ou marqué boss (ENNEMIS[type].boss, ennemi.boss) ;
// - combat : un ennemi agressif en expédition, ou le héros qui se bat à pied pendant un
//   abordage (E5 : ab.enCombat), et encore DETECTION.combatMaintien secondes après ;
// - abordage : écran « abordage » (E5) ;
// - crise : une crise active (E10 : criseActive de crises.js), sauf mise en attente, à la base
//   (et en expédition si DETECTION.criseEnExpedition) ;
// - exploration : écran d'expédition ; phare : tous les autres écrans (titre, Phare,
//   Chantier, préparation, bilan...).
// Une nouvelle situation doit tenir DETECTION.stabilite secondes avant le fondu (le saut
// passe tout de suite) : pas d'aller-retour quand un ennemi entre et sort de portée.
//
// API : musique.brancher({ expedition, abordage }) (main.js) ; musique.signaler(situation, actif) pour
// un module qui sait mieux que la détection (par exemple l'abordage d'E5 avec ses combats à
// pied : musique.signaler('combat', true) puis false) ; musique.situation ;
// musique.etat() (essais). Touche Couper le son (N par défaut) : audio.basculerSon().

import { audio } from './audio.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { entree } from './entree.js';
import { creerMoteurMusique } from './musiqueMoteur.js';
import { criseActive as criseE10 } from './crises.js';
import { DETECTION, MIXAGE, SITUATIONS } from '../data/musique.js';
import { ENNEMIS } from '../data/ennemis.js';
import { TEXTES } from '../data/textes.js';

export const PRIORITE = ['saut', 'boss', 'combat', 'abordage', 'crise', 'exploration', 'phare'];

let expedition = null, abordage = null, moteur = null, minuteur = null;
const signaux = new Set();
const cout = { appels: 0, ms: 0, max: 0 }; // temps du fil principal pris par la musique (essais)
let tDetection = 0, candidate = null, candidateDepuis = 0, dernierCombat = -Infinity, dernierBoss = -Infinity, detectee = null;

// Crise en cours (E10) : active, et pas mise en attente (la gêne est levée).
export function criseActive(etat) {
  if (!etat?.crise) return false;
  const c = criseE10(etat);
  return Boolean(c) && c.statut !== 'attente';
}

const estBoss = (e) => DETECTION.typesBoss.includes(e.type) || ENNEMIS[e.type]?.boss === true || e.boss === true;

function situationDuJeu(t) {
  const ecran = ecrans.actuel, etat = partie.etat;
  const liste = new Set(signaux);
  if (ecran === 'expedition' && etat?.expedition) {
    if (expedition?.enSaut) liste.add('saut');
    const c = expedition?.pret ? expedition.combat : null;
    if (c) {
      if (c.boss?.actif) dernierBoss = t;
      for (const e of c.ennemis) {
        if (e.etat !== 'agressif' || !(e.pv > 0)) continue;
        dernierCombat = t;
        if (estBoss(e)) dernierBoss = t;
      }
    }
    if (t - dernierBoss < DETECTION.combatMaintien) liste.add('boss');
    else if (t - dernierCombat < DETECTION.combatMaintien) liste.add('combat');
    liste.add(DETECTION.criseEnExpedition && criseActive(etat) ? 'crise' : 'exploration');
  } else if (ecran === 'abordage') {
    if (abordage?.enCombat) dernierCombat = t;
    if (t - dernierCombat < DETECTION.combatMaintien) liste.add('combat');
    liste.add('abordage');
  } else {
    dernierCombat = dernierBoss = -Infinity;
    liste.add(ecran !== 'titre' && criseActive(etat) ? 'crise' : 'phare');
  }
  return PRIORITE.find((s) => liste.has(s));
}

function boucle() {
  minuteur = setTimeout(boucle, MIXAGE.pas * 1000);
  const ctx = audio.contexte;
  if (!ctx || !moteur) return;
  const d0 = performance.now(), t = d0 / 1000;
  if (t >= tDetection) {
    tDetection = t + DETECTION.periode;
    const s = situationDuJeu(t);
    detectee = s;
    if (s !== moteur.situation) {
      if (s !== candidate) { candidate = s; candidateDepuis = t; }
      if (s === 'saut' || !moteur.situation || t - candidateDepuis >= DETECTION.stabilite) {
        // ES : le changement attend la fin de la phrase en cours (sauf le saut), au plus
        // DETECTION.attentePhrase secondes.
        const t0 = ctx.currentTime + 0.02;
        moteur.changer(s, s === 'saut' ? t0 : moteur.frontiere(t0, DETECTION.attentePhrase[s] ?? DETECTION.attentePhrase.defaut));
        candidate = null;
      }
    } else candidate = null;
  }
  if (ctx.state === 'running') moteur.planifier(ctx.currentTime + MIXAGE.avance);
  const d = performance.now() - d0;
  cout.appels++; cout.ms += d; cout.max = Math.max(cout.max, d);
}

audio.surPret((ctx) => {
  moteur = creerMoteurMusique(ctx, audio.bus.musique);
  clearTimeout(minuteur);
  boucle();
});

entree.surAction('son', () => {
  audio.demarrer();
  ecrans.message(audio.basculerSon() ? TEXTES.options.sonCoupe : TEXTES.options.sonRetabli, 1800);
});

export const musique = {
  brancher({ expedition: ex, abordage: ab = null }) { expedition = ex; abordage = ab; },
  signaler(situation, actif = true) {
    if (!SITUATIONS[situation]) return;
    if (actif) signaux.add(situation); else signaux.delete(situation);
    tDetection = 0;
  },
  get situation() { return moteur?.situation ?? null; },
  etat() {
    return { ...(moteur?.etat() ?? { situation: null, pret: false, voix: 0, morceaux: [] }), detectee, audio: audio.etat(), cout: { ...cout } };
  },
};
