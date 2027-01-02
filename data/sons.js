// Bruitages (ES) : réglages de chaque son. Aucune logique ici ; les sons eux-mêmes viennent
// de la banque (outils/bruitages/fabrique.mjs) ou, à défaut, du code (src/sons.js). On retouche ces chiffres pour
// équilibrer le mixage sans toucher au code.
//
// Sons ponctuels (SONS), joués par jouerSon(nom, options) :
// - bus : 'effets', 'ambiance' ou 'interface' (chacun a son volume dans les Options) ;
// - gain : niveau en dB (0 = crête du son à 0,8) ;
// - variantes : nombre de versions calculées (tirées au hasard, jamais deux fois la même de
//   suite) ; duree : secondes calculées par variante ;
// - voix : sons de ce nom joués en même temps au plus (au-delà, le plus ancien s'efface en
//   30 ms) ; ecart : secondes au moins entre deux départs (sinon le son est sauté) ;
// - hauteur : variation au hasard, en demi-tons (plus ou moins) ; volumeAlea : en dB ;
// - espace : part envoyée à la réverbération d'espace commune (0 à 1) ;
// - esquive : la musique baisse de ce nombre de dB sous ce son (gros bruitages) ;
// - rafale : { fenetre, baisse, plancher } : un son rejoué moins de `fenetre` s après le
//   précédent est plus doux de `baisse` dB à chaque fois, jusqu'à `plancher` dB (tir
//   automatique : pas de mitraillette agressive).
export const SONS = {
  // Vaisseau et armes.
  canon: { bus: 'effets', gain: -9, variantes: 4, duree: 0.45, voix: 3, ecart: 0.06, hauteur: 0.7, volumeAlea: 1.5, espace: 0.12, rafale: { fenetre: 0.5, baisse: 2.5, plancher: -8 } },
  roquette: { bus: 'effets', gain: -14, variantes: 4, duree: 0.9, voix: 4, ecart: 0.05, hauteur: 1.2, volumeAlea: 1.5, espace: 0.2, rafale: { fenetre: 0.4, baisse: 1.5, plancher: -5 } },
  'roquette-impact': { bus: 'effets', gain: -9.5, variantes: 4, duree: 1.3, voix: 3, ecart: 0.06, hauteur: 1.5, volumeAlea: 1.5, espace: 0.3, rafale: { fenetre: 0.4, baisse: 2, plancher: -6 } },
  arc: { bus: 'effets', gain: -7, variantes: 4, duree: 0.7, voix: 2, ecart: 0.1, hauteur: 1, volumeAlea: 1.5, espace: 0.25 },
  'tir-sentinelle': { bus: 'effets', gain: -9.5, variantes: 3, duree: 0.7, voix: 3, ecart: 0.1, hauteur: 1, espace: 0.25 },
  boost: { bus: 'effets', gain: -16, variantes: 2, duree: 1.1, voix: 1, ecart: 0.6, hauteur: 0.5, espace: 0.2 },
  'distorsion-charge': { bus: 'effets', gain: -10, variantes: 1, duree: 1.8, voix: 1, ecart: 0.5, espace: 0.3 },
  'distorsion-depart': { bus: 'effets', gain: -5, variantes: 1, duree: 2.2, voix: 1, ecart: 0.5, espace: 0.45, esquive: -3 },
  'distorsion-fin': { bus: 'effets', gain: -9.5, variantes: 1, duree: 2, voix: 1, ecart: 0.5, espace: 0.4 },
  'roche-eclate': { bus: 'effets', gain: -13, variantes: 3, duree: 1.4, voix: 3, ecart: 0.08, hauteur: 1.5, espace: 0.3 },

  // Impacts et explosions.
  'impact-ennemi': { bus: 'effets', gain: -21, variantes: 4, duree: 0.3, voix: 3, ecart: 0.05, hauteur: 1.5, volumeAlea: 2, espace: 0.15 },
  'impact-rocher': { bus: 'effets', gain: -22, variantes: 3, duree: 0.3, voix: 2, ecart: 0.06, hauteur: 2, espace: 0.15 },
  'impact-coque': { bus: 'effets', gain: -12, variantes: 3, duree: 1.2, voix: 2, ecart: 0.12, hauteur: 1, espace: 0.3 },
  'impact-bouclier': { bus: 'effets', gain: -7, variantes: 3, duree: 0.8, voix: 2, ecart: 0.1, hauteur: 1, espace: 0.3 },
  'bouclier-tombe': { bus: 'effets', gain: -10.5, variantes: 1, duree: 1.6, voix: 1, ecart: 1, espace: 0.35, esquive: -3 },
  morsure: { bus: 'effets', gain: -14, variantes: 3, duree: 0.4, voix: 2, ecart: 0.1, hauteur: 1.5, espace: 0.15 },
  explosion: { bus: 'effets', gain: -6.5, variantes: 3, duree: 2.4, voix: 3, ecart: 0.08, hauteur: 1.5, volumeAlea: 1.5, espace: 0.4, esquive: -2 },
  'explosion-grosse': { bus: 'effets', gain: -5, variantes: 2, duree: 4.2, voix: 2, ecart: 0.2, hauteur: 1, espace: 0.5, esquive: -5 },
  'explosion-vaisseau': { bus: 'effets', gain: -1.5, variantes: 1, duree: 6, voix: 1, ecart: 1, espace: 0.55, esquive: -8 },
  'nid-vague': { bus: 'effets', gain: -9.5, variantes: 2, duree: 2.4, voix: 1, ecart: 1.5, hauteur: 1, espace: 0.45 },
  'boss-engage': { bus: 'effets', gain: -12.5, variantes: 1, duree: 3.6, voix: 1, ecart: 2, espace: 0.5, esquive: -5 },
  'boss-phase': { bus: 'effets', gain: -9, variantes: 1, duree: 4, voix: 1, ecart: 2, espace: 0.5, esquive: -6 },
  'boss-expose': { bus: 'effets', gain: -16.5, variantes: 1, duree: 1.6, voix: 1, ecart: 1, espace: 0.4 },
  'boss-mort': { bus: 'effets', gain: -3.5, variantes: 1, duree: 7, voix: 1, ecart: 2, espace: 0.6, esquive: -9 },

  // Saut, selon la sortie.
  'saut-trounoir': { bus: 'effets', gain: -6.5, variantes: 1, duree: 4, voix: 1, ecart: 2, espace: 0.5, esquive: -4 },
  'saut-faille': { bus: 'effets', gain: -8.5, variantes: 1, duree: 4, voix: 1, ecart: 2, espace: 0.5, esquive: -4 },
  'saut-porte': { bus: 'effets', gain: -3.5, variantes: 1, duree: 4, voix: 1, ecart: 2, espace: 0.55, esquive: -4 },

  // Abordage.
  pas: { bus: 'effets', gain: -12.5, variantes: 5, duree: 0.3, voix: 2, ecart: 0.12, hauteur: 1, volumeAlea: 2, espace: 0.3 },
  'pas-echelle': { bus: 'effets', gain: -17.5, variantes: 3, duree: 0.4, voix: 2, ecart: 0.15, hauteur: 1, espace: 0.3 },
  porte: { bus: 'effets', gain: -13.5, variantes: 3, duree: 1.3, voix: 1, ecart: 0.4, hauteur: 0.7, espace: 0.35 },
  caisse: { bus: 'effets', gain: -13.5, variantes: 3, duree: 1.1, voix: 1, ecart: 0.3, hauteur: 0.7, espace: 0.3 },
  console: { bus: 'effets', gain: -13.5, variantes: 2, duree: 0.9, voix: 1, ecart: 0.3, espace: 0.25 },
  grincement: { bus: 'ambiance', gain: -12, variantes: 4, duree: 2, voix: 1, ecart: 2, hauteur: 2, espace: 0.6 },
  goutte: { bus: 'ambiance', gain: -22.5, variantes: 3, duree: 0.8, voix: 2, ecart: 0.5, hauteur: 3, espace: 0.7 },
  'tir-pied': { bus: 'effets', gain: -3, variantes: 4, duree: 0.45, voix: 4, ecart: 0.08, hauteur: 0.5, volumeAlea: 1, espace: 0.12, esquive: -2, rafale: { fenetre: 0.6, baisse: 0.6, plancher: -2.5 } },
  'tir-cloueur': { bus: 'effets', gain: -4.5, variantes: 4, duree: 0.5, voix: 3, ecart: 0.1, hauteur: 0.5, volumeAlea: 1, espace: 0.12, esquive: -2 },
  'tir-decoupeuse': { bus: 'effets', gain: -6.5, variantes: 4, duree: 0.6, voix: 3, ecart: 0.1, hauteur: 0.5, volumeAlea: 1, espace: 0.14, esquive: -2 },
  'tir-arc': { bus: 'effets', gain: -2, variantes: 4, duree: 0.6, voix: 3, ecart: 0.1, hauteur: 0.5, volumeAlea: 1, espace: 0.18, esquive: -2 },
  'coup-heros': { bus: 'effets', gain: -11, variantes: 3, duree: 0.45, voix: 2, ecart: 0.12, hauteur: 1, espace: 0.2 },
  'mort-creature': { bus: 'effets', gain: -9, variantes: 3, duree: 1.2, voix: 2, ecart: 0.15, hauteur: 1.5, espace: 0.35 },
  stimpak: { bus: 'effets', gain: -11.5, variantes: 1, duree: 1.1, voix: 1, ecart: 0.5, espace: 0.2 },

  // Abordage en vue visière.
  'pas-creature': { bus: 'effets', gain: -3, variantes: 4, duree: 0.5, voix: 3, ecart: 0.12, hauteur: 1.5, espace: 0.45 },
  'porte-coup': { bus: 'effets', gain: -9, variantes: 3, duree: 1.2, voix: 2, ecart: 0.2, hauteur: 1, espace: 0.5 },
  ramasse: { bus: 'effets', gain: -8, variantes: 2, duree: 0.6, voix: 1, ecart: 0.2, hauteur: 0.5, espace: 0.1 },
  fissure: { bus: 'effets', gain: -5, variantes: 3, duree: 1, voix: 2, ecart: 0.1, hauteur: 1, espace: 0.12, esquive: -4 },
  'sentinelle-reveil': { bus: 'effets', gain: -16, variantes: 1, duree: 2, voix: 1, ecart: 0.4, espace: 0.4 },
  sonde: { bus: 'effets', gain: -9, variantes: 1, duree: 2, voix: 1, ecart: 0.5, espace: 0.6 },
  lampe: { bus: 'effets', gain: -14, variantes: 2, duree: 0.3, voix: 1, ecart: 0.1, espace: 0.15 },
  heurt: { bus: 'effets', gain: -15, variantes: 3, duree: 0.3, voix: 1, ecart: 0.2, hauteur: 1, espace: 0.2 },
  coeur: { bus: 'effets', gain: -9, variantes: 1, duree: 0.6, voix: 1, ecart: 0.3 },
  neon: { bus: 'ambiance', gain: -14.5, variantes: 2, duree: 0.4, voix: 1, ecart: 1, hauteur: 2, espace: 0.35 },
  alarme: { bus: 'effets', gain: -16.5, variantes: 1, duree: 1.5, voix: 1, ecart: 0.6, espace: 0.45 },
  courant: { bus: 'effets', gain: -9, variantes: 1, duree: 4, voix: 1, ecart: 1, espace: 0.4 },
  radio: { bus: 'interface', gain: -14.5, variantes: 2, duree: 0.4, voix: 1, ecart: 0.3 },
  purge: { bus: 'effets', gain: -5.5, variantes: 1, duree: 3, voix: 1, ecart: 1, espace: 0.4, esquive: -6 },
  'fusee-main': { bus: 'effets', gain: -15, variantes: 1, duree: 1.6, voix: 1, ecart: 0.4, espace: 0.4 },

  // Combat en direct (29 déc.) : l'arme, puis une voix par espèce (rj Rejeton, cc Carcasse, sn Sentinelle).
  'tir-queue': { bus: 'effets', gain: -9.5, variantes: 3, duree: 2, voix: 2, ecart: 0.09, hauteur: 0.8, volumeAlea: 1.5, espace: 0.1 }, // la pièce qui répond : volume selon la salle
  douille: { bus: 'effets', gain: -24, variantes: 6, duree: 1, voix: 3, ecart: 0.06, hauteur: 1.5, volumeAlea: 3, espace: 0.2 },
  'heros-mal': { bus: 'effets', gain: -10.5, variantes: 5, duree: 0.8, voix: 1, ecart: 0.9, hauteur: 0.5, volumeAlea: 1.5, espace: 0.03 },
  'tir-vide': { bus: 'effets', gain: -8, variantes: 2, duree: 1.5, voix: 1, ecart: 0.1, hauteur: 1.0, volumeAlea: 1.5, espace: 0.12 },
  'chargeur-sort': { bus: 'effets', gain: -9.5, variantes: 2, duree: 1.5, voix: 1, ecart: 0.1, hauteur: 1.0, volumeAlea: 1.5, espace: 0.12 },
  'chargeur-entre': { bus: 'effets', gain: -10, variantes: 2, duree: 1.5, voix: 1, ecart: 0.1, hauteur: 1.0, volumeAlea: 1.5, espace: 0.12 },
  culasse: { bus: 'effets', gain: -6, variantes: 2, duree: 1.5, voix: 1, ecart: 0.1, hauteur: 1.0, volumeAlea: 1.5, espace: 0.12 },
  'impact-chair': { bus: 'effets', gain: -6.5, variantes: 4, duree: 1.5, voix: 3, ecart: 0.05, hauteur: 1.2, volumeAlea: 1.5, espace: 0.12 },
  'impact-os': { bus: 'effets', gain: -5.5, variantes: 3, duree: 1.5, voix: 2, ecart: 0.05, hauteur: 1.0, volumeAlea: 1.5, espace: 0.12 },
  'impact-tole': { bus: 'effets', gain: -4.5, variantes: 4, duree: 1.5, voix: 3, ecart: 0.05, hauteur: 1.0, volumeAlea: 1.5, espace: 0.12 },
  ricochet: { bus: 'effets', gain: -6, variantes: 4, duree: 1.5, voix: 3, ecart: 0.05, hauteur: 1.5, volumeAlea: 1.5, espace: 0.3 },
  membre: { bus: 'effets', gain: -8, variantes: 3, duree: 1.5, voix: 2, ecart: 0.1, hauteur: 1.0, volumeAlea: 1.5, espace: 0.12 },
  esquive: { bus: 'effets', gain: -8.5, variantes: 3, duree: 1.5, voix: 1, ecart: 0.3, hauteur: 1.0, volumeAlea: 1.5, espace: 0.12 },
  ralenti: { bus: 'effets', gain: -12, variantes: 1, duree: 1.5, voix: 1, ecart: 0.5, hauteur: 0, volumeAlea: 1.5, espace: 0.12 },
  leurre: { bus: 'effets', gain: -14, variantes: 1, duree: 1.5, voix: 1, ecart: 0.5, hauteur: 0, volumeAlea: 1.5, espace: 0.3 },
  gaine: { bus: 'effets', gain: -5.5, variantes: 2, duree: 1.5, voix: 2, ecart: 0.4, hauteur: 1, volumeAlea: 1.5, espace: 0.35 },
  'rj-eveil': { bus: 'effets', gain: -4, variantes: 2, duree: 1.5, voix: 2, ecart: 0.35, hauteur: 1.2, volumeAlea: 1.5, espace: 0.3 },
  'rj-menace': { bus: 'effets', gain: -5.5, variantes: 3, duree: 1.5, voix: 2, ecart: 0.15, hauteur: 1.2, volumeAlea: 1.5, espace: 0.25 },
  'rj-coup': { bus: 'effets', gain: -9, variantes: 3, duree: 1.5, voix: 2, ecart: 0.12, hauteur: 1.2, volumeAlea: 1.5, espace: 0.2 },
  'rj-mal': { bus: 'effets', gain: -9, variantes: 3, duree: 1.5, voix: 2, ecart: 0.25, hauteur: 1.5, volumeAlea: 1.5, espace: 0.2 },
  'rj-mort': { bus: 'effets', gain: -5, variantes: 2, duree: 1.5, voix: 2, ecart: 0.12, hauteur: 1.2, volumeAlea: 1.5, espace: 0.25 },
  'cc-eveil': { bus: 'effets', gain: -6.5, variantes: 3, duree: 1.5, voix: 2, ecart: 0.4, hauteur: 0.8, volumeAlea: 1.5, espace: 0.3 },
  'cc-menace': { bus: 'effets', gain: -6.5, variantes: 3, duree: 1.5, voix: 2, ecart: 0.2, hauteur: 0.8, volumeAlea: 1.5, espace: 0.25 },
  'cc-coup': { bus: 'effets', gain: -5, variantes: 3, duree: 1.5, voix: 2, ecart: 0.12, hauteur: 0.8, volumeAlea: 1.5, espace: 0.2 },
  'cc-mal': { bus: 'effets', gain: -8.5, variantes: 3, duree: 1.5, voix: 2, ecart: 0.3, hauteur: 1, volumeAlea: 1.5, espace: 0.2 },
  'cc-mort': { bus: 'effets', gain: -7.5, variantes: 2, duree: 1.5, voix: 2, ecart: 0.12, hauteur: 0.8, volumeAlea: 1.5, espace: 0.25 },
  'cc-pas': { bus: 'effets', gain: -8.5, variantes: 3, duree: 1.5, voix: 3, ecart: 0.15, hauteur: 1, volumeAlea: 1.5, espace: 0.25 },
  'sn-menace': { bus: 'effets', gain: -12, variantes: 1, duree: 1.5, voix: 2, ecart: 0.2, hauteur: 0.5, volumeAlea: 1.5, espace: 0.2 },
  'sn-mal': { bus: 'effets', gain: -6, variantes: 2, duree: 1.5, voix: 2, ecart: 0.2, hauteur: 1, volumeAlea: 1.5, espace: 0.2 },
  'sn-mort': { bus: 'effets', gain: -5, variantes: 1, duree: 1.5, voix: 2, ecart: 0.12, hauteur: 0.5, volumeAlea: 1.5, espace: 0.3 },

  // Aux commandes : l'espace ne porte rien, tout arrive par la coque, sourd et lourd.
  'tourelle-tir': { bus: 'effets', gain: -4.5, variantes: 5, duree: 0.9, voix: 4, ecart: 0.05, hauteur: 0.5, volumeAlea: 1.5, espace: 0.12, rafale: { fenetre: 0.4, baisse: 0.5, plancher: -2.5 } },
  'tourelle-chauffe': { bus: 'effets', gain: -9, variantes: 1, duree: 1.8, voix: 1, ecart: 0.5, hauteur: 0.3, volumeAlea: 1.5, espace: 0.2 },
  'essaim-touche': { bus: 'effets', gain: -12.5, variantes: 4, duree: 0.5, voix: 3, ecart: 0.05, hauteur: 1.5, volumeAlea: 1.5, espace: 0.15 },
  'essaim-meurt': { bus: 'effets', gain: -7, variantes: 4, duree: 1.6, voix: 3, ecart: 0.08, hauteur: 1.2, volumeAlea: 1.5, espace: 0.35, esquive: -2 },
  'essaim-passe': { bus: 'effets', gain: -3, variantes: 4, duree: 1.3, voix: 2, ecart: 0.35, hauteur: 1.5, volumeAlea: 1.5, espace: 0.3 },
  'essaim-crache': { bus: 'effets', gain: -11, variantes: 3, duree: 0.8, voix: 2, ecart: 0.15, hauteur: 1.5, volumeAlea: 1.5, espace: 0.25 },
  'essaim-appel': { bus: 'effets', gain: -10, variantes: 2, duree: 3, voix: 1, ecart: 1.5, hauteur: 0.8, volumeAlea: 1.5, espace: 0.5, esquive: -2 },
  // Une voix par famille, à la tourelle (secteurs 2, 3 et 4).
  'squatteurs-touche': { bus: 'effets', gain: -10, variantes: 3, duree: 0.5, voix: 3, ecart: 0.05, hauteur: 1.5, volumeAlea: 1.5, espace: 0.15 },
  'squatteurs-meurt': { bus: 'effets', gain: -6, variantes: 2, duree: 1.6, voix: 3, ecart: 0.08, hauteur: 1.2, volumeAlea: 1.5, espace: 0.35, esquive: -2 },
  'squatteurs-passe': { bus: 'effets', gain: -5, variantes: 3, duree: 1.3, voix: 2, ecart: 0.35, hauteur: 1.5, volumeAlea: 1.5, espace: 0.3 },
  'squatteurs-crache': { bus: 'effets', gain: -12.5, variantes: 2, duree: 0.8, voix: 2, ecart: 0.15, hauteur: 1.5, volumeAlea: 1.5, espace: 0.25 },
  'squatteurs-appel': { bus: 'effets', gain: -8.5, variantes: 1, duree: 3, voix: 1, ecart: 1.5, hauteur: 0.8, volumeAlea: 1.5, espace: 0.5, esquive: -2 },
  'abyssaux-touche': { bus: 'effets', gain: -13, variantes: 3, duree: 0.5, voix: 3, ecart: 0.05, hauteur: 1.5, volumeAlea: 1.5, espace: 0.15 },
  'abyssaux-meurt': { bus: 'effets', gain: -5, variantes: 2, duree: 1.6, voix: 3, ecart: 0.08, hauteur: 1.2, volumeAlea: 1.5, espace: 0.35, esquive: -2 },
  'abyssaux-passe': { bus: 'effets', gain: -6, variantes: 3, duree: 1.3, voix: 2, ecart: 0.35, hauteur: 1.5, volumeAlea: 1.5, espace: 0.3 },
  'abyssaux-crache': { bus: 'effets', gain: -15.5, variantes: 2, duree: 0.8, voix: 2, ecart: 0.15, hauteur: 1.5, volumeAlea: 1.5, espace: 0.25 },
  'abyssaux-appel': { bus: 'effets', gain: -8.5, variantes: 1, duree: 3, voix: 1, ecart: 1.5, hauteur: 0.8, volumeAlea: 1.5, espace: 0.5, esquive: -2 },
  'ombres-touche': { bus: 'effets', gain: -15, variantes: 3, duree: 0.5, voix: 3, ecart: 0.05, hauteur: 1.5, volumeAlea: 1.5, espace: 0.15 },
  'ombres-meurt': { bus: 'effets', gain: -6, variantes: 2, duree: 1.6, voix: 3, ecart: 0.08, hauteur: 1.2, volumeAlea: 1.5, espace: 0.35, esquive: -2 },
  'ombres-passe': { bus: 'effets', gain: -4.5, variantes: 3, duree: 1.3, voix: 2, ecart: 0.35, hauteur: 1.5, volumeAlea: 1.5, espace: 0.3 },
  'ombres-crache': { bus: 'effets', gain: -11, variantes: 2, duree: 0.8, voix: 2, ecart: 0.15, hauteur: 1.5, volumeAlea: 1.5, espace: 0.25 },
  'ombres-appel': { bus: 'effets', gain: -10, variantes: 1, duree: 3, voix: 1, ecart: 1.5, hauteur: 0.8, volumeAlea: 1.5, espace: 0.5, esquive: -2 },
  'nid-poche': { bus: 'effets', gain: -4, variantes: 3, duree: 2.6, voix: 2, ecart: 0.2, hauteur: 0.6, volumeAlea: 1.5, espace: 0.4, esquive: -4 },
  'nid-meurt': { bus: 'effets', gain: -2.5, variantes: 1, duree: 5.5, voix: 1, ecart: 2, hauteur: 0, volumeAlea: 1.5, espace: 0.5, esquive: -7 },
  'coque-plie': { bus: 'effets', gain: -6.5, variantes: 4, duree: 2.5, voix: 1, ecart: 1.2, hauteur: 1.5, volumeAlea: 1.5, espace: 0.4 },
  jet: { bus: 'effets', gain: -19.5, variantes: 3, duree: 0.4, voix: 2, ecart: 0.18, hauteur: 1.2, volumeAlea: 1.5, espace: 0.05 },
  contact: { bus: 'effets', gain: -12, variantes: 2, duree: 0.5, voix: 2, ecart: 0.1, hauteur: 0.5, volumeAlea: 1.5, espace: 0.15 },
  'tracteur-clic': { bus: 'effets', gain: -13, variantes: 2, duree: 0.5, voix: 1, ecart: 0.15, hauteur: 0.8, volumeAlea: 1.5, espace: 0.2 },

  // Ambiance de la station (Phare) : petits bruits lointains posés sur le fond continu.
  'station-tic': { bus: 'ambiance', gain: -21.5, variantes: 4, duree: 1.6, voix: 1, ecart: 2, hauteur: 2, espace: 0.8 },

  // Interface façon console militaire : sobre, métallique, discret.
  survol: { bus: 'interface', gain: -21, variantes: 2, duree: 0.08, voix: 1, ecart: 0.05, hauteur: 0.3 },
  clic: { bus: 'interface', gain: -11.5, variantes: 2, duree: 0.18, voix: 2, ecart: 0.04, hauteur: 0.3 },
  fenetre: { bus: 'interface', gain: -15, variantes: 1, duree: 0.4, voix: 1, ecart: 0.15 },
  achat: { bus: 'interface', gain: -12.5, variantes: 1, duree: 0.8, voix: 1, ecart: 0.2 },
  refus: { bus: 'interface', gain: -7.5, variantes: 1, duree: 0.5, voix: 1, ecart: 0.25 },
  crise: { bus: 'interface', gain: -16.5, variantes: 1, duree: 2.2, voix: 1, ecart: 2, esquive: -5 },

  // Chapitre (EC) : indice trouvé, gardien localisé, secteur repris.
  indice: { bus: 'interface', gain: -9.5, variantes: 1, duree: 2.6, voix: 1, ecart: 0.5, esquive: -2 },
  revelation: { bus: 'interface', gain: -12, variantes: 1, duree: 4.5, voix: 1, ecart: 1, esquive: -5 },
  faisceau: { bus: 'interface', gain: -7.5, variantes: 1, duree: 6, voix: 1, ecart: 1, esquive: -6 },
};

// Sons continus (sonContinu(nom)) : construits en direct, réglés à chaque instant par le jeu
// (niveau 0 à 1, plus des paramètres propres). gain : dB au niveau 1 ; lissage : secondes
// (constante de temps des changements : rien ne saute) ; repos : secondes au niveau 0 avant
// que le son soit débranché (il ne coûte alors plus rien).
export const CONTINUS = {
  reacteur: { bus: 'effets', gain: -23, lissage: 0.25, repos: 1.5, grondement: 40, souffle: [140, 900], boost: 1700 },
  distorsion: { bus: 'effets', gain: -19, lissage: 0.35, repos: 1.5, grave: 52, air: [700, 2600] },
  laser: { bus: 'effets', gain: -21, lissage: 0.06, repos: 0.6, note: 196, filtre: 1500, grain: 1400 },
  tracteur: { bus: 'effets', gain: -24, lissage: 0.3, repos: 1, note: 58, bat: 3.1 }, // RT : bourdon du rayon tracteur
  station: { bus: 'ambiance', gain: -25, boucle: 'boucle-station', lissage: 1.2, repos: 3, bourdon: 50, vent: 650, souffle: 0.07 },
  // Dehors, tout près : le nid qui respire ; ce que la marée, la déchirure ou la vieille machine font à la coque.
  'dehors-nid': { bus: 'ambiance', gain: -15, boucle: 'boucle-nid', lissage: 0.8, repos: 3, sourd: [260, 2200] },
  'dehors-troudenoir': { bus: 'ambiance', gain: -11, boucle: 'boucle-trounoir', lissage: 0.6, repos: 3, sourd: [140, 1100] },
  'dehors-faille': { bus: 'ambiance', gain: -15, boucle: 'boucle-faille', lissage: 0.6, repos: 3, sourd: [300, 3200] },
  'dehors-porte': { bus: 'ambiance', gain: -14, boucle: 'boucle-porte', lissage: 0.8, repos: 3, sourd: [220, 1700] },
  // Une Sentinelle qui vole : souffle de turbine et moteur ; vise (0 à 1) fait monter le régime, on l'entend viser.
  vol: { bus: 'effets', gain: -17, lissage: 0.12, repos: 1.5, bande: [420, 1500], grave: 62 },
  epave: { bus: 'ambiance', gain: -20, boucle: 'boucle-epave', respire: true, lissage: 1.2, repos: 3, bourdon: 37, vent: 380, souffle: 0.05 },
};

// Réverbération d'espace commune aux bruitages (réponse calculée en code) et rythme des
// petits bruits d'ambiance (secondes entre deux, au hasard dans l'intervalle).
export const ESPACE = { duree: 2.6, rt60: 2.1, preDelai: 0.02, aigusDebut: 7000, aigusFin: 900, retour: 0.55 };
export const AMBIANCE = {
  station: { tic: [6, 15] },
  epave: { grincement: [7, 16], goutte: [4, 11] },
  pas: { cadence: 0.42, echelle: 0.5 }, // secondes entre deux pas du héros (marche, échelle)
};

// À pied, chaque sorte de salle (src/visiereNiveau.js) : retour, ce qu'elle renvoie du son (1 : comme partout) ;
// bruits, ce qu'on y entend au loin de temps en temps, étouffé : [son, demi-tons, volume].
export const SALLES = {
  S: { retour: 0.9, bruits: [['grincement', -4, 0.8], ['station-tic', 0, 1]] },
  c: { retour: 1.5, bruits: [['grincement', -6, 1], ['heurt', -9, 0.7], ['station-tic', -5, 1]] },
  d: { retour: 1.3, bruits: [['station-tic', -3, 1], ['grincement', -2, 0.8]] },
  A: { retour: 2.1, bruits: [['impact-coque', -10, 0.35], ['grincement', -9, 1], ['goutte', -5, 1]] },
  R: { retour: 1.2, bruits: [['chargeur-sort', -7, 0.4], ['heurt', -6, 0.7]] },
  Q: { retour: 0.55, bruits: [['grincement', 2, 0.6], ['goutte', 0, 0.8]] },
  I: { retour: 1.4, bruits: [['goutte', 3, 1], ['neon', 3, 0.8], ['radio', -3, 0.6]] },
  L: { retour: 1.6, bruits: [['goutte', -3, 1], ['neon', -4, 0.8], ['purge', 4, 0.12]] },
  M: { retour: 1.8, bruits: [['purge', -5, 0.2], ['impact-coque', -12, 0.35], ['courant', -5, 0.22]] },
  P: { retour: 0.8, bruits: [['radio', 0, 0.8], ['neon', 5, 0.7], ['station-tic', 4, 0.9]] },
};
// Vaisseau habité : les autres vivent à côté.
export const VIE_A_BORD = [['pas', -1, 0.6], ['caisse', -2, 0.5], ['porte', -2, 0.45], ['radio', -2, 0.8], ['console', 0, 0.6]];
// Ce qui dort derrière une porte close bouge un peu : on l'entend avant d'ouvrir. [son, demi-tons, volume, secondes après]
export const DERRIERE = {
  rejeton: [['pas-creature', 5, 0.7, 0], ['pas-creature', 7, 0.6, 0.16], ['pas-creature', 4, 0.75, 0.34], ['rj-mal', -4, 0.35, 0.9]],
  carcasse: [['cc-pas', -3, 0.8, 0], ['cc-mal', -6, 0.55, 0.7], ['cc-pas', -4, 0.7, 1.5]],
  sentinelle: [['neon', -5, 0.9, 0], ['heurt', -8, 0.6, 0.5]],
};
AMBIANCE.salle = [6, 13];

// Banque d'enregistrements absente : le son fabriqué en code le plus proche.
export const SECOURS = {
  'tourelle-tir': 'canon', 'tourelle-chauffe': 'boost', 'essaim-touche': 'impact-ennemi', 'essaim-meurt': 'explosion', 'essaim-passe': 'grincement', 'essaim-crache': 'tir-sentinelle', 'essaim-appel': 'nid-vague',
  'squatteurs-touche': 'impact-ennemi', 'squatteurs-meurt': 'explosion', 'squatteurs-passe': 'grincement', 'squatteurs-crache': 'tir-sentinelle', 'squatteurs-appel': 'nid-vague',
  'abyssaux-touche': 'impact-ennemi', 'abyssaux-meurt': 'explosion', 'abyssaux-passe': 'grincement', 'abyssaux-crache': 'tir-sentinelle', 'abyssaux-appel': 'nid-vague',
  'ombres-touche': 'impact-ennemi', 'ombres-meurt': 'explosion', 'ombres-passe': 'grincement', 'ombres-crache': 'tir-sentinelle', 'ombres-appel': 'nid-vague',
  'nid-poche': 'explosion', 'nid-meurt': 'explosion-grosse', 'coque-plie': 'grincement', jet: 'pas', contact: 'clic', 'tracteur-clic': 'impact-rocher',
  'pas-creature': 'pas', 'porte-coup': 'impact-coque', ramasse: 'achat', fissure: 'impact-coque',
  'sentinelle-reveil': 'console', sonde: 'impact-bouclier', lampe: 'clic', heurt: 'coup-heros', coeur: 'coup-heros', neon: 'arc', alarme: 'refus', courant: 'console',
  radio: 'clic', purge: 'explosion', 'fusee-main': 'roquette',
  'tir-queue': 'impact-rocher', douille: 'clic', 'heros-mal': 'coup-heros',
  'tir-cloueur': 'tir-pied', 'tir-decoupeuse': 'tir-sentinelle', 'tir-arc': 'arc',
  'tir-vide': 'clic', 'chargeur-sort': 'clic', 'chargeur-entre': 'coup-heros', culasse: 'clic', 'impact-chair': 'impact-ennemi', 'impact-os': 'morsure', 'impact-tole': 'impact-rocher', ricochet: 'impact-rocher', membre: 'morsure', esquive: 'pas', ralenti: 'coup-heros', leurre: 'refus', gaine: 'grincement',
  'rj-eveil': 'mort-creature', 'rj-menace': 'morsure', 'rj-coup': 'morsure', 'rj-mal': 'impact-ennemi', 'rj-mort': 'mort-creature', 'cc-eveil': 'mort-creature', 'cc-menace': 'grincement', 'cc-coup': 'morsure', 'cc-mal': 'impact-ennemi', 'cc-mort': 'mort-creature', 'cc-pas': 'pas', 'sn-menace': 'console', 'sn-mal': 'impact-rocher', 'sn-mort': 'explosion',
};
