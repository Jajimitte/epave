// Modules de la base. colonne : 'gauche' ou 'droite' ; rang : 0 (en haut) à 3 (en bas).
// role : sous-titre affiché quand la place le permet.
// cout : noyaux nécessaires pour construire (0 = construit dès le début).
// bientot : ce que la fenêtre provisoire annonce (null : le module a déjà son écran).
// constructible : la fenêtre d'échafaudage propose « Construire » (E7b : la Baie, l'Infirmerie).
// effet : ce que fait le module une fois construit (à la place de « Arrive bientôt »).

export const MODULES = [
  {
    id: 'chantier', role: 'Vaisseau amarré', nom: 'Chantier', colonne: 'gauche', rang: 0, cout: 0,
    description: "Le vaisseau est garé ici. On améliore ses modules et on achète ses armes.",
    bientot: null, // écran du Chantier (src/chantier.js)
  },
  {
    id: 'atelier', role: 'Équipement de Kael', nom: 'Atelier', colonne: 'gauche', rang: 1, cout: 0,
    description: "L'établi. On prépare l'arme, l'armure, l'outil et la lampe avant de partir.",
    bientot: null, // écran de l'Atelier (src/atelier.js, E8)
  },
  {
    id: 'labo', role: 'Remèdes et prélèvements', nom: 'Labo', colonne: 'gauche', rang: 2, cout: 0,
    description: "Des cuves et des bocaux. On étudie ici ce que l'essaim laisse derrière lui. Parfois, ça soigne.",
    bientot: 'Des remèdes tirés de l\'essaim',
  },
  {
    id: 'marche', role: 'Commerce', nom: 'Marché', colonne: 'gauche', rang: 3, cout: 2,
    description: "Un comptoir pour les marchands qui viennent jusqu'ici.",
    bientot: 'Le commerce',
  },
  {
    id: 'cartographie', role: 'Carte des secteurs', nom: 'Cartographie', colonne: 'droite', rang: 0, cout: 0,
    description: "La carte des quatre secteurs. C'est ici qu'on choisit d'où partir.",
    bientot: null, // fenêtre de la Cartographie des secteurs (src/cartographie.js, EC)
  },
  {
    id: 'archives', role: 'Journaux et secrets', nom: 'Archives', colonne: 'droite', rang: 1, cout: 0,
    description: 'Les journaux de bord et les secrets trouvés dans les épaves.',
    bientot: 'Les journaux et secrets trouvés',
  },
  {
    id: 'infirmerie', role: 'Soins et repos', nom: 'Infirmerie', colonne: 'droite', rang: 2, cout: 1,
    description: 'Des lits, pour ceux qui rentrent blessés.',
    bientot: 'Un repos deux fois plus court pour les récupérateurs blessés', constructible: true,
    effet: "Les récupérateurs blessés de la Baie s'y reposent deux fois moins longtemps.", // E7b
  },
  {
    id: 'baie', role: 'Sorties des récupérateurs', nom: "Baie d'expédition", colonne: 'droite', rang: 3, cout: 1,
    description: 'Un quai de départ pour les récupérateurs que vous enverrez seuls dans les profondeurs.',
    bientot: 'Le recrutement et les sorties des récupérateurs', constructible: true, // E7b : construite ici, puis écran src/baie.js
  },
];
