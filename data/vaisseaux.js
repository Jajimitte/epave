// Vaisseaux du joueur (étape EV) : les modèles qu'on pilote, leurs forces et la façon de les
// obtenir. Aucune logique ici (src/flotte.js la porte) : on équilibre en changeant ces valeurs.
//
// VAISSEAUX : dans l'ordre du hangar. Pour chacun :
// - id : identifiant (champ vaisseau.modele de la partie ; modèle 3D de src/vaisseaux3d.js,
//   silhouette 2D de src/silhouettes.js) ;
// - nom, classe (sous-titre), description (texte provisoire, court et sombre) ;
// - emplacements : nombre d'emplacements d'armes ;
// - bonus : bonus additifs en % passés par les modificateurs (source « vaisseaux ») : clés de
//   statsVaisseau (coqueMax, bouclierMax, vitesse, soute, radarPortee, scannerPortee), plus
//   degatsArmes (combat), minerai (minerai des astéroïdes), butin, contamination ;
// - forces : les lignes courtes montrées sur la carte du hangar (deux lignes au plus) ;
// - obtention : 'depart' (possédé dès le début), 'achat' (prix), 'plans' (fabrication : le
//   plan doit avoir été trouvé, identifiant d'E5 « plan.xxx » dans le champ plans de la
//   partie, puis on paie fabrication), 'histoire' (verrouillé : l'objectif de
//   data/secteurs.js dont le champ vaisseau porte son id le débloque) ;
// - teinte : couleur de la vignette du hangar.

export const VAISSEAUX = [
  {
    id: 'canonniere', nom: 'Canonnière', classe: 'Récupérateur armé',
    description: 'La coque de toujours. Rapiécée, fiable, assez de canons pour rentrer.',
    emplacements: 2, bonus: {},
    forces: ['Équilibrée', '2 armes'],
    obtention: 'depart', teinte: '#c8642c',
  },
  {
    id: 'cargo', nom: 'Cargo lourd', classe: 'Transport de soute',
    description: 'Un ventre d’acier et quatre moteurs qui toussent. Il rapporte plus, s’il rapporte.',
    emplacements: 1,
    bonus: { coqueMax: 35, bouclierMax: 10, vitesse: -18, soute: 50, butin: 15 },
    forces: ['Soute +50 %', 'Coque +35 %', 'Butin +15 %', 'Lent\u00a0: vitesse −18 %', '1 arme'],
    obtention: 'achat', prix: { ferraille: 120, minerai: 60 }, teinte: '#d9a441',
  },
  {
    id: 'intercepteur', nom: 'Intercepteur', classe: 'Chasseur léger',
    description: 'Une aiguille avec un moteur. Il arrive avant le danger, et casse au premier coup.',
    emplacements: 2,
    bonus: { vitesse: 22, degatsArmes: 15, scannerPortee: 10, coqueMax: -30, bouclierMax: -15 },
    forces: ['Vitesse +22 %', 'Dégâts des armes +15 %', 'Fragile\u00a0: coque −30 %', '2 armes'],
    obtention: 'plans', plan: 'plan.eclaireur', fabrication: { ferraille: 90, minerai: 40, donnees: 2 }, teinte: '#7fb8ff',
  },
  {
    id: 'minier', nom: 'Navire minier', classe: 'Foreuse de roche',
    description: 'Un bras de forage et des trémies. Il mange la roche que les autres contournent.',
    emplacements: 2,
    bonus: { minerai: 60, coqueMax: 15, scannerPortee: 15, vitesse: -8 },
    forces: ['Minerai +60 %', 'Coque +15 %', 'Scanner +15 %', 'Vitesse −8 %', '2 armes'],
    obtention: 'plans', plan: 'plan.brise-glace', fabrication: { ferraille: 80, minerai: 50, echantillons: 6 }, teinte: '#e0c04a',
  },
  {
    id: 'epave', nom: 'Épave relevée', classe: 'Origine inconnue',
    description: 'Elle dérivait sans équipage, moteurs encore chauds. Quelqu’un l’a remise en état. Pas nous.',
    emplacements: 3,
    bonus: { coqueMax: 25, bouclierMax: 25, radarPortee: 25, degatsArmes: 10, contamination: 10 },
    forces: ['Coque et bouclier +25 %', 'Radar +25 %', '3 armes', 'Contamination +10 %'],
    obtention: 'histoire', teinte: '#8fb6c8',
  },
];

export const MODELE_DEPART = 'canonniere';

// Textes de l'onglet Vaisseaux du Chantier.
export const TEXTES_VAISSEAUX = {
  onglet: 'Vaisseaux',
  pilote: 'Piloté',
  piloter: 'Piloter',
  possede: 'Au hangar',
  acheter: 'Acheter',
  fabriquer: 'Fabriquer',
  verrouille: 'Signal à suivre',
  histoire: 'Ce vaisseau viendra avec l’histoire : un signal mènera jusqu’à lui.',
  planTrouve: 'Plan trouvé',
  planAbsent: 'Plan manquant',
  histoireCourt: 'Un signal mènera jusqu’à lui.',
  // La piste se précise avec l'histoire (src/hangarVaisseaux.js, pisteHistoire).
  pisteSecteur: 'Un signal faible, quelque part dans {secteur}.',
  pisteGalaxie: 'Le signal vient de {galaxie}. Une porte de {hote} y mène.',
  planManque: 'Plan à trouver : en abordage, dans les caisses des épaves.',
  achatAide: 'En vente au Chantier.',
  change: '{nom} amarré : c’est lui que vous piloterez.',
  achete: '{nom} acheté. Il attend au hangar.',
  fabrique: '{nom} fabriqué. Il attend au hangar.',
  sansPlan: 'Il faut d’abord trouver son plan.',
  emplacements: '{n} emplacement(s) d’armes',
  armesRetirees: 'Moins d’emplacements : {liste} reste au hangar.',
  vueAide: 'Désignez un vaisseau pour le voir dans le hangar.',
  inconnu: 'Vaisseau inconnu',
};
