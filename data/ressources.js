// Ressources du jeu, dans l'ordre de la barre. soute : true = ressource du vaisseau,
// absente des réserves de la base (le carburant, depuis E2b).

export const RESSOURCES = [
  { id: 'ferraille', nom: 'Ferraille', description: 'Métal récupéré sur les épaves. Sert à presque tout construire.' },
  { id: 'minerai', nom: 'Minerai', description: 'Roche brute des astéroïdes, extraite au laser minier. Avec la ferraille, elle paie les améliorations du Chantier.' },
  { id: 'carburant', nom: 'Carburant', soute: true, description: 'Dans la soute du vaisseau, pleine à chaque départ. Un saut vers une autre galaxie en coûte 1.' },
  { id: 'echantillons', nom: 'Échantillons', singulier: 'échantillon', description: "Prélèvements organiques. Le Labo en tire ses remèdes." },
  { id: 'donnees', nom: 'Données', singulier: 'donnée', description: 'Fragments de mémoire de bord. Une porte ancienne en demande 2 ; les derniers niveaux du Chantier aussi en coûtent.' },
  { id: 'noyaux', nom: 'Noyaux', singulier: 'noyau', description: "Le cœur d'un nid-mère éteint. Sert à construire les modules de la base." },
];
