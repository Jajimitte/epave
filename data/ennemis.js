// Ennemis de l'espace et combat en temps réel (E4). Aucune logique ici, sauf menace(), une
// petite formule : on équilibre en changeant ces valeurs.
// Distances en unités du monde (le vaisseau mesure environ 120 unités de long ; vitesse
// normale 300, boost 750). Temps en secondes.
//
// Équilibrage doux (demande d'Andreas, 7 déc.) : au palier 1, un joueur qui se contente de
// voler vers ses cibles gagne ses combats avec le canon seul (tir automatique). Aucun
// réflexe n'est obligatoire : les Rejetons meurent en deux traits, les projectiles des
// Sentinelles sont lents (on peut les éviter, mais un bouclier plein en encaisse trois).
// On peut toujours fuir au boost : les Rejetons sont plus lents que le vaisseau boosté et
// abandonnent la poursuite.

export const ENNEMIS = {
  // Essaim organique, rapide, dégâts au contact (il mord, rebondit, revient).
  rejeton: {
    nom: 'Rejeton', pv: 14, vitesse: 410, acceleration: 1100,
    degats: 5, recharge: 1.1,          // secondes entre deux morsures d'un même Rejeton
    contact: 62,                       // distance de contact (du centre du vaisseau)
    aggro: 720,                        // le vaisseau à cette distance d'un Rejeton : tout l'essaim attaque
    abandon: 1700,                     // plus loin que ça du vaisseau : il rentre
    laisse: 3200,                      // ou plus loin que ça de son repaire
    taille: 16,                        // rayon visé (réticule, impacts)
    butin: { echantillons: [0, 1] },   // par essaim détruit (dernier tué)
  },
  // Drone de sécurité isolé, près des épaves : garde ses distances et tire des projectiles
  // lents, bien visibles, qui filent droit (on peut les éviter en bougeant).
  sentinelle: {
    nom: 'Sentinelle', pv: 42, vitesse: 120, acceleration: 260,
    aggro: 700, abandon: 1500, laisse: 2600,
    distance: 430,                     // distance qu'elle cherche à garder
    portee: 640, cadence: 2.6,         // un tir toutes les cadence secondes
    premierTir: 1.2,                   // délai avant son premier tir
    projectile: { vitesse: 250, degats: 9, duree: 3.8, rayon: 34 },
    taille: 26,
    orbite: 300,                       // rayon de ronde autour de son épave
    butin: { ferraille: [2, 4] },
  },
  // Nid (point d'intérêt existant) : cible fixe à gros points de vie, visée avec le Tir (G)
  // ou le bouton « Attaquer » de son panneau. Le vaisseau à moins d'aggro : il lâche une vague
  // de Rejetons toutes les intervalle secondes, au plus vagues fois. Détruit : butin.
  nid: {
    nom: 'Nid', pv: 230, aggro: 950, vague: [3, 4], intervalle: 9, vagues: 3, premiereVague: 0.6,
    taille: 46,
    butin: { ferraille: [6, 10], echantillons: [2, 4] },
  },
};

// Où sont les ennemis : tirés de la graine de la galaxie, amas par amas (même galaxie = mêmes
// ennemis), seulement quand le vaisseau approche de l'amas (rayon de l'amas + approche).
export const APPARITION = {
  approche: 4000,                // un amas est peuplé quand le vaisseau en est à moins de ça
  oubli: 7000,                   // et dépeuplé (s'il est calme) au-delà
  zoneDepart: 2600,              // aucun ennemi si près du point de départ
  // Essaims de Rejetons par amas, selon le palier (le premier palier dont max >= profondeur).
  essaims: [
    { max: 1, tirage: [{ n: 0, poids: 45 }, { n: 1, poids: 45 }, { n: 2, poids: 10 }] },
    { max: 4, tirage: [{ n: 0, poids: 30 }, { n: 1, poids: 45 }, { n: 2, poids: 25 }] },
    { max: 9, tirage: [{ n: 1, poids: 50 }, { n: 2, poids: 35 }, { n: 3, poids: 15 }] },
    { max: 99, tirage: [{ n: 1, poids: 30 }, { n: 2, poids: 40 }, { n: 3, poids: 30 }] },
  ],
  tailleEssaim: [4, 8],          // bornes du contrat
  chanceSentinelle: 0.45,        // par épave (+ parProfondeur, au plus 0,9)
  sentinelleParProfondeur: 0.04,
};

// Menace : multiplicateur des points de vie et des dégâts ennemis, selon la profondeur et la
// contamination (0 à 100). Palier 1 et contamination nulle : 1. (Si la session E3 ajoute une
// fonction danger(profondeur) dans main, elle remplacera la part « profondeur ».)
export const MENACE = { parProfondeur: 0.15, parContamination: 0.005, essaimParProfondeur: 1 / 3 };
export function menace(profondeur = 1, contamination = 0) {
  return 1 + MENACE.parProfondeur * (Math.max(1, profondeur) - 1) + MENACE.parContamination * Math.max(0, contamination);
}
// Taille d'un essaim (4 à 8) : base 4 ou 5 (tirage), plus un par trois paliers, plus un à
// contamination forte.
export function tailleEssaim(profondeur, contamination, tirage) {
  const [min, max] = APPARITION.tailleEssaim;
  const n = min + Math.floor(tirage * 2) + Math.floor((Math.max(1, profondeur) - 1) * MENACE.essaimParProfondeur) + (contamination >= 67 ? 1 : 0);
  return Math.max(min, Math.min(max, n));
}

// Coque et bouclier du vaisseau (maximums et vitesse de recharge : statsVaisseau()).
export const DEFENSE = {
  delaiRecharge: 3.2,            // secondes sans dégâts avant que le bouclier se recharge
  coqueBasse: 0.3,               // sous cette part de la coque : bord de l'écran rouge
  attaquantRecent: 2.5,          // secondes : un ennemi qui vient de frapper est « l'attaquant »
  invulnerableReprise: 2,        // secondes sans dégâts après un rechargement de la partie
};

// Retours visuels du combat (secousse en pixels, durées en secondes).
export const RETOURS = {
  secousse: { touche: 5, bouclier: 2.5, decroissance: 2.4 },
  chiffres: { duree: 0.9, regroupement: 0.28 }, // chiffres de dégâts : un par cible toutes les 0,28 s au plus
  explosionChute: 1.8,           // secondes entre l'explosion du vaisseau et l'écran « Vaisseau perdu »
  reperesMax: 6,                 // repères rouges au bord de l'écran (ennemis agressifs hors champ)
};
