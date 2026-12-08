// Ennemis à pied de l'abordage (E5). Aucune logique ici : src/abordage.js lit ces valeurs.
// Unités : x en mètres le long du pont (une case de salle = 4 m), temps en secondes.
// Points de vie et dégâts sont multipliés par menace(profondeur, contamination) (src/combat.js),
// comme dans l'espace. Lampe vide : dégâts reçus x DEGATS_SANS_LAMPE.
//
// Les trois sortes : Rejetons (petits, rapides, en groupe, mordent), Carcasses (équipages
// morts relevés, lents et résistants, frappent fort), Sentinelles (drones de sécurité, tirent à
// distance et gardent leurs distances).

export const ENNEMIS_ABORDAGE = {
  rejeton: {
    nom: 'Rejeton', pluriel: 'Rejetons',
    pv: 16, degats: 4, recharge: 1.0, portee: 0.9, vitesse: 3.4,
    groupe: [2, 4],                    // combien dans une salle (avant profondeur et contamination)
    poids: 50,                         // chance relative d'être tiré
    butin: { echantillons: [0, 1] },   // par ennemi tué, ajouté au butin de l'épave
    taille: 0.55,
  },
  carcasse: {
    nom: 'Carcasse', pluriel: 'Carcasses',
    pv: 48, degats: 9, recharge: 1.7, portee: 1.1, vitesse: 1.1,
    groupe: [1, 2], poids: 30,
    butin: { ferraille: [0, 2] },
    taille: 1.75,
  },
  sentinelle: {
    nom: 'Sentinelle', pluriel: 'Sentinelles',
    pv: 34, degats: 7, recharge: 2.2, portee: 6, vitesse: 1.4,
    distance: 3.5,                     // distance qu'elle garde avec le héros
    tir: 0.45,                         // durée du vol du projectile
    groupe: [1, 1], poids: 20,
    butin: { donnees: [0, 1], ferraille: [1, 2] },
    taille: 0.8,
  },
};

// Peuplement d'une salle (pas les couloirs, les échelles, les ascenseurs ni le sas).
export const PEUPLEMENT = {
  chance: 0.38,              // chance qu'une salle soit occupée (profondeur 1, sans contamination)
  chanceParProfondeur: 0.015,
  chanceParContamination: 0.003, // par point de contamination (0 à 100)
  chanceMax: 0.8,
  // Nombre : groupe x danger(profondeur).nombre x (1 + contamination x parContamination).
  parContamination: 0.006,
  maxParSalle: 6,
};

export const DEGATS_SANS_LAMPE = 1.5;
