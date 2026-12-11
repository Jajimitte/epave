// Modules du Phare. colonne : 'gauche' ou 'droite' ; rang : 0 (en haut) à 3 (en bas).
// role : sous-titre affiché quand la place le permet.
// cout : noyaux nécessaires pour construire (0 = construit dès le début).
// bientot : ce que la fenêtre provisoire annonce (null : le module a déjà son écran).
// constructible : la fenêtre d'échafaudage propose « Construire » (E7b : la Baie, l'Infirmerie).
// effet : ce que fait le module une fois construit (à la place de « Arrive bientôt »).

export const MODULES = [
  {
    id: 'chantier', role: 'Vaisseau amarré', nom: 'Chantier', colonne: 'gauche', rang: 0, cout: 0,
    description: "Le vaisseau est amarré ici, coque contre les pinces. On y améliore ses modules et on y achète ses armes.",
    bientot: null, // écran du Chantier (src/chantier.js)
  },
  {
    id: 'atelier', role: 'Équipement du héros', nom: 'Atelier', colonne: 'gauche', rang: 1, cout: 0,
    description: "L'établi du récupérateur. Arme, armure, outil et lampe s'y préparent avant chaque départ.",
    bientot: null, // écran de l'Atelier (src/atelier.js, E8)
  },
  {
    id: 'labo', role: 'Remèdes et greffes', nom: 'Labo', colonne: 'gauche', rang: 2, cout: 0,
    description: "Paillasses, cuves et échantillons sous verre. On y préparera les remèdes. Plus tard, le Labo permettra de garder une greffe au retour d'expédition : une seule, choisie avant de débarquer.",
    bientot: 'Les remèdes, et garder une greffe au retour d\'expédition', // E6
  },
  {
    id: 'marche', role: 'Commerce', nom: 'Marché', colonne: 'gauche', rang: 3, cout: 2,
    description: "Un comptoir pour les marchands qui osent encore venir jusqu'au Phare.",
    bientot: 'Le commerce',
  },
  {
    id: 'cartographie', role: 'Carte des secteurs', nom: 'Cartographie', colonne: 'droite', rang: 0, cout: 0,
    description: "La carte des quatre secteurs coupés par l'essaim. C'est ici qu'on choisit d'où repartir.",
    bientot: null, // fenêtre de la Cartographie des secteurs (src/cartographie.js, EC)
  },
  {
    id: 'archives', role: 'Journaux et secrets', nom: 'Archives', colonne: 'droite', rang: 1, cout: 0,
    description: 'Les journaux de bord et les secrets rapportés des épaves, rangés et relus.',
    bientot: 'Les journaux et secrets trouvés',
  },
  {
    id: 'infirmerie', role: 'Soins et repos', nom: 'Infirmerie', colonne: 'droite', rang: 2, cout: 1,
    description: 'Des couchettes et une lumière douce, pour ceux qui rentrent blessés.',
    bientot: 'Un repos deux fois plus court pour les récupérateurs blessés', constructible: true,
    effet: "Les récupérateurs blessés de la Baie s'y reposent deux fois moins longtemps.", // E7b
  },
  {
    id: 'baie', role: 'Sorties des récupérateurs', nom: "Baie d'expédition", colonne: 'droite', rang: 3, cout: 1,
    description: 'Un quai de départ pour les récupérateurs que vous enverrez seuls dans les profondeurs.',
    bientot: 'Le recrutement et les sorties des récupérateurs', constructible: true, // E7b : construite ici, puis écran src/baie.js
  },
];
