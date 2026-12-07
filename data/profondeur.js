// Profondeur, sauts et balises (étape E3). Aucune logique ici : on équilibre en changeant
// ces valeurs (src/profondeur.js les lit).

// Paliers 1 à max. Gardiens aux paliers listés : arriver dans leur galaxie pose une balise
// (en attendant le combat contre le gardien, étape E9). La Source au palier source : aucune
// sortie au-delà (son combat arrive à l'étape E11).
export const DESCENTE = {
  max: 20,
  gardiens: [5, 10, 15],
  source: 20,
};

// Coût d'un saut, par type de sortie : pris dans la soute (carburant) et dans la cargaison
// de l'expédition (données).
export const COUT_SAUT = {
  troudenoir: { carburant: 1 },
  faille: { carburant: 1 },
  porte: { carburant: 1, donnees: 2 },
};

// Effets modestes de la profondeur, par palier : chaque ligne vaut à partir de son palier
// (de), jusqu'à la suivante. Les paliers 1 à 4 ne changent rien (galaxies d'E2 identiques).
// - butin : quantités des planètes multipliées.
// - contamination : vitesse de montée multipliée.
// - nids : poids de tirage des nids multiplié (plus de nids).
// - tailles : poids de tirage des tailles multipliés (petite, moyenne, grande) : plus profond,
//   les galaxies sont en moyenne plus grandes.
// - danger : nombre et force des ennemis, lus par le combat (src/combat.js : menace() et
//   tailleEssaim()) au moyen de danger(profondeur), dans src/profondeur.js.
export const PALIERS = [
  { de: 1, nom: 'Bordure', butin: 1, contamination: 1, nids: 1, tailles: { petite: 1, moyenne: 1, grande: 1 }, danger: { nombre: 1, force: 1 } },
  { de: 5, nom: 'Abysses', butin: 1.15, contamination: 1.1, nids: 1.2, tailles: { petite: 0.85, moyenne: 1, grande: 1.2 }, danger: { nombre: 1.15, force: 1.2 } },
  { de: 10, nom: 'Fosse', butin: 1.3, contamination: 1.2, nids: 1.4, tailles: { petite: 0.7, moyenne: 1, grande: 1.4 }, danger: { nombre: 1.3, force: 1.45 } },
  { de: 15, nom: 'Gouffre', butin: 1.5, contamination: 1.35, nids: 1.6, tailles: { petite: 0.55, moyenne: 1, grande: 1.6 }, danger: { nombre: 1.5, force: 1.75 } },
  { de: 20, nom: 'Source', butin: 1.7, contamination: 1.5, nids: 1.8, tailles: { petite: 0.4, moyenne: 1, grande: 1.8 }, danger: { nombre: 1.7, force: 2.1 } },
];

// Danger dans un palier : la force monte aussi un peu à chaque profondeur (pas seulement par
// palier), pour qu'aller plus loin se sente sans marche brutale.
export const DANGER = { forceParProfondeur: 0.02 };

// Animation du saut (secondes) : approche, éclat (la nouvelle galaxie se charge dessous),
// puis l'éclat se retire sur la nouvelle galaxie. Un appui la passe.
export const ANIMATION_SAUT = {
  approche: 2.1,
  eclat: 0.35,
  retour: 0.55,
  passerApres: 0.25,   // un appui ne passe l'animation qu'après ce délai (évite le double clic)
};
