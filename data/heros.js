// Le héros (étape E8) : chiffres et textes, sans aucune logique (src/heros.js les lit).
// On équilibre en changeant ces valeurs. Les textes de récit sont provisoires (l'histoire
// n'est pas encore écrite) : courts, sobres, faciles à remplacer.

// --- Niveaux et expérience -----------------------------------------------------------------
// XP pour passer du niveau n au niveau n + 1 : arrondi(base x n ^ exposant). Niveau 1 à 30 ;
// 1 point de compétence par niveau gagné (29 au niveau 30).
export const NIVEAUX = {
  max: 30,
  base: 60,
  exposant: 1.35,
  pointsParNiveau: 1,
};

// XP gagnée par action, multipliée par la menace de la profondeur (danger().force) puis par le
// bonus « xp » des modificateurs. fouille : point d'intérêt visité (champ de débris fouillé, signal,
// épave fouillée par l'abordage...) ; minerai : par unité extraite.
export const XP = {
  rejeton: 4,
  sentinelle: 12,
  nid: 35,
  nidmere: 120, // E9 : boss abattus (en plus des 35 de l'explosion)
  gardien: 250,
  minerai: 1,
  fouille: { planete: 15, signal: 15, epave: 25, marchand: 5, anomalie: 20, gardien: 0, source: 0, defaut: 10 },
};

// --- Statistiques de base ------------------------------------------------------------------
// statsHeros = (base + par niveau + équipement), puis bonus en % des modificateurs.
// porteeLampe : en mètres (abordage) ; batteries : nombre de charges de lampe emportées ;
// vitesse : 100 = allure normale à pied.
export const BASE_HEROS = {
  pvMax: 100, pvParNiveau: 4,
  degats: 10, degatsParNiveau: 0.5,
  defense: 0,
  porteeLampe: 4, batteries: 2,
  vitesse: 100,
};

// --- Voies et compétences ------------------------------------------------------------------
// Chaque point dépensé dans une voie la fait monter d'un rang (0 à rangMax). Une compétence
// s'acquiert dès que la voie atteint son rang. Passives : bonus en % (clés des modificateurs :
// degatsArmes, bouclierMax, coqueMax, vitesse, degatsHeros, pvHeros, defenseHeros, butin,
// contamination, porteeLampe, batteries, xp, prixAtelier). Actives : bouton avec recharge en
// abordage (E5 lit l'effet : bonus temporaires pendant duree secondes, ou effet nommé).
export const RANG_MAX_VOIE = 10;

export const VOIES = [
  {
    id: 'combat', nom: 'Combat', couleur: '#c26834',
    description: 'Tenir debout plus longtemps que ce qui vit dans les épaves.',
    competences: [
      { rang: 1, id: 'poigne', nom: 'Poigne ferme', bonus: { degatsHeros: 10 } },
      { rang: 2, id: 'cuir', nom: 'Cuir épais', bonus: { pvHeros: 10 } },
      { rang: 3, id: 'ruee', nom: 'Ruée', active: true, recharge: 18, duree: 4, bonus: { degatsHeros: 60, vitesse: 40 },
        description: 'Quatre secondes de fureur : dégâts +60 %, pas +40 %.' },
      { rang: 4, id: 'artilleur', nom: 'Artilleur', bonus: { degatsArmes: 5 } },
      { rang: 5, id: 'garde', nom: 'Garde haute', bonus: { defenseHeros: 10 } },
      { rang: 6, id: 'rage', nom: 'Rage froide', bonus: { degatsHeros: 10 } },
      { rang: 7, id: 'rempart', nom: 'Rempart', active: true, recharge: 30, duree: 6, bonus: { defenseHeros: 80 },
        description: 'Six secondes accroupi derrière son armure : défense +80 %.' },
      { rang: 8, id: 'endurci', nom: 'Endurci', bonus: { pvHeros: 15 } },
      { rang: 9, id: 'canonnier', nom: 'Canonnier', bonus: { degatsArmes: 10 } },
      { rang: 10, id: 'survivant', nom: 'Survivant', bonus: { coqueMax: 10, pvHeros: 10 } },
    ],
  },
  {
    id: 'technique', nom: 'Technique', couleur: '#9bd994',
    description: 'Piratage, drones, et ce qu\'on tire d\'une carcasse quand on sait où couper.',
    competences: [
      { rang: 1, id: 'bricoleur', nom: 'Bricoleur', bonus: { butin: 5 } },
      { rang: 2, id: 'ingenieur', nom: 'Ingénieur', bonus: { bouclierMax: 10 } },
      { rang: 3, id: 'drone', nom: 'Drone de garde', active: true, recharge: 25, duree: 10, effet: 'drone', bonus: { degatsHeros: 25 },
        description: 'Un drone tire à vos côtés pendant dix secondes (dégâts +25 %).' },
      { rang: 4, id: 'econome', nom: 'Économe', bonus: { batteries: 25 } },
      { rang: 5, id: 'recuperateur', nom: 'Récupérateur', bonus: { butin: 10 } },
      { rang: 6, id: 'surcharge', nom: 'Surcharge', bonus: { degatsArmes: 5 } },
      { rang: 7, id: 'piratage', nom: 'Piratage', active: true, recharge: 35, duree: 8, effet: 'pirater',
        description: 'Coupe une machine proche (Sentinelle, tourelle, porte) pendant huit secondes.' },
      { rang: 8, id: 'moteurs', nom: 'Moteurs réglés', bonus: { vitesse: 5 } },
      { rang: 9, id: 'blindage', nom: 'Blindage soudé', bonus: { coqueMax: 10 } },
      { rang: 10, id: 'artisan', nom: 'Maître artisan', bonus: { prixAtelier: -20 } },
    ],
  },
  {
    id: 'psi', nom: 'Psi', couleur: '#a196bc',
    description: 'Voir dans le noir. Entendre ce qui ne devrait plus parler, et le faire taire.',
    competences: [
      { rang: 1, id: 'nyctalope', nom: 'Œil de nuit', bonus: { porteeLampe: 15 } },
      { rang: 2, id: 'clair', nom: 'Esprit clair', bonus: { contamination: -10 } },
      { rang: 3, id: 'onde', nom: 'Onde', active: true, recharge: 20, duree: 3, effet: 'repousser',
        description: 'Une onde repousse et étourdit ce qui vous entoure pendant trois secondes.' },
      { rang: 4, id: 'instinct', nom: 'Instinct', bonus: { defenseHeros: 10 } },
      { rang: 5, id: 'regard', nom: 'Regard sans fond', bonus: { porteeLampe: 15 } },
      { rang: 6, id: 'calme', nom: 'Calme', bonus: { contamination: -10 } },
      { rang: 7, id: 'briser', nom: 'Briser l\'Écho', active: true, recharge: 40, duree: 5, effet: 'reveler', bonus: { degatsHeros: 40 },
        description: 'Ce qui se cache hors de la lumière apparaît cinq secondes et souffre (+40 %).' },
      { rang: 8, id: 'sixieme', nom: 'Sixième sens', bonus: { xp: 10 } },
      { rang: 9, id: 'volonte', nom: 'Volonté', bonus: { pvHeros: 10 } },
      { rang: 10, id: 'abime', nom: 'Abîme apprivoisé', bonus: { contamination: -15, butin: 5 } },
    ],
  },
];

// Noms lisibles des bonus (fiche du héros, Atelier).
export const NOMS_BONUS = {
  degatsArmes: 'armes du vaisseau', bouclierMax: 'bouclier', coqueMax: 'coque', vitesse: 'vitesse',
  degatsHeros: 'dégâts du héros', pvHeros: 'points de vie', defenseHeros: 'défense', butin: 'butin',
  contamination: 'contamination', porteeLampe: 'portée de la lampe', batteries: 'batteries', xp: 'expérience',
  prixAtelier: 'prix de l\'Atelier',
};

// --- Équipement ----------------------------------------------------------------------------
// Quatre emplacements. Le premier objet de chaque liste est possédé dès le départ.
// prix : achat (ferraille) ; fabrication : coût mixte (ferraille, minerai, échantillons).
// stats : ajouts plats à statsHeros ; bonus : % ajoutés aux modificateurs (source « heros »).
export const EMPLACEMENTS_HEROS = [
  { id: 'arme', nom: 'Arme' },
  { id: 'armure', nom: 'Armure' },
  { id: 'outil', nom: 'Outil' },
  { id: 'lampe', nom: 'Lampe' },
];

export const EQUIPEMENT = [
  // Armes
  { id: 'pistolet', emplacement: 'arme', nom: 'Fusil de bord', tir: 'Tire vite', stats: { degats: 0 },
    description: 'Réglementaire, rayé, fiable. Il a déjà servi.' },
  { id: 'cloueur', emplacement: 'arme', nom: 'Cloueur à rivets', tir: 'Traverse et repousse', prix: { ferraille: 40 }, stats: { degats: 6 },
    description: 'Un outil de coque qui crache des rivets chauffés à blanc. Ils traversent ce qu\'ils touchent.' },
  { id: 'decoupeuse', emplacement: 'arme', nom: 'Découpeuse plasma', tir: 'Tranche net, de près', fabrication: { ferraille: 60, minerai: 20, echantillons: 4 }, stats: { degats: 14 },
    description: 'Elle ouvre les cloisons. Et le reste. De près, elle tranche les membres.' },
  { id: 'lancearc', emplacement: 'arme', nom: 'Lance-arc', tir: 'Saute de l\'une à l\'autre', fabrication: { ferraille: 110, minerai: 45, echantillons: 12 }, stats: { degats: 24 }, bonus: { degatsArmes: 5 },
    description: 'Un arc électrique qui saute d\'une créature à l\'autre. Le câblage sert aussi au vaisseau.' },
  // Armures
  { id: 'combinaison', emplacement: 'armure', nom: 'Combinaison de vide', stats: {},
    description: 'Étanche, rapiécée aux coudes.' },
  { id: 'gilet', emplacement: 'armure', nom: 'Gilet lesté', prix: { ferraille: 35 }, stats: { defense: 3, pvMax: 10 },
    description: 'Des plaques de blindage cousues dans la toile.' },
  { id: 'plaques', emplacement: 'armure', nom: 'Plaques de coque', fabrication: { ferraille: 70, minerai: 25, echantillons: 3 }, stats: { defense: 6, pvMax: 25 },
    description: 'Taillées dans une épave et ajustées au corps.' },
  { id: 'exo', emplacement: 'armure', nom: 'Exo-armure', fabrication: { ferraille: 130, minerai: 55, echantillons: 10 }, stats: { defense: 10, pvMax: 45, vitesse: -5 },
    description: 'Lourde, lente, presque rassurante.' },
  // Outils
  { id: 'pince', emplacement: 'outil', nom: 'Pince de récupérateur', stats: {},
    description: 'Pour ce qui ne veut pas se détacher.' },
  { id: 'multitesteur', emplacement: 'outil', nom: 'Multitesteur', prix: { ferraille: 30 }, stats: {}, bonus: { butin: 5 },
    description: 'Il dit ce qui vaut encore quelque chose.' },
  { id: 'foreuse', emplacement: 'outil', nom: 'Foreuse portative', fabrication: { ferraille: 55, minerai: 30, echantillons: 2 }, stats: {}, bonus: { butin: 10, degatsArmes: 3 },
    description: 'Elle perce les coffres et règle les canons.' },
  { id: 'scanner', emplacement: 'outil', nom: 'Scanner de poche', fabrication: { ferraille: 80, minerai: 20, echantillons: 8 }, stats: {}, bonus: { butin: 10, xp: 10 },
    description: 'Il lit les mémoires mortes. On apprend vite, avec lui.' },
  // Lampes
  { id: 'frontale', emplacement: 'lampe', nom: 'Lampe frontale', stats: {},
    description: 'Un cercle jaune et rien autour.' },
  { id: 'torche', emplacement: 'lampe', nom: 'Torche de chantier', prix: { ferraille: 30 }, stats: { porteeLampe: 2, batteries: 1 },
    description: 'Plus loin, plus longtemps.' },
  { id: 'projecteur', emplacement: 'lampe', nom: 'Projecteur ambré', fabrication: { ferraille: 50, minerai: 15, echantillons: 3 }, stats: { porteeLampe: 3, batteries: 2 },
    description: 'Une lumière chaude qui fait reculer ce qui s\'y cache.' },
  { id: 'phareportatif', emplacement: 'lampe', nom: 'Phare portatif', fabrication: { ferraille: 95, minerai: 35, echantillons: 9 }, stats: { porteeLampe: 6, batteries: 3 },
    description: 'Un morceau du Phare, emporté à l\'épaule.' },
];

// --- Consommables --------------------------------------------------------------------------
// Gardés au Phare (champ consommables), emportés en expédition, utilisables tant qu'il en
// reste. max : stock au plus. fabrication : à l'Atelier. ou : 'abordage' (à pied, E5) ou
// 'espace' (dans le vaisseau). effet : soin (pv du héros), batterie (+1 charge de lampe),
// coque (% de la coque réparée).
export const CONSOMMABLES = [
  { id: 'stimpak', nom: 'Stimpak', ou: 'abordage', effet: { soin: 40 }, max: 9, fabrication: { ferraille: 8, echantillons: 2 },
    description: 'Rend 40 points de vie. Ne pas regarder l\'aiguille.' },
  { id: 'batterie', nom: 'Batterie', ou: 'abordage', effet: { batterie: 1 }, max: 9, fabrication: { ferraille: 6, minerai: 4 },
    description: 'Une charge de plus pour la lampe.' },
  { id: 'kit', nom: 'Kit de réparation', ou: 'espace', effet: { coque: 30 }, max: 5, fabrication: { ferraille: 18, minerai: 8 },
    description: 'Mousse de coque et rustines : répare 30 % de la coque, en vol.' },
];
export const CONSOMMABLES_DEPART = { stimpak: 2, batterie: 1, kit: 1 };

// Trouvés en exploration : chance par point d'intérêt fouillé (champ de débris fouillé, signal,
// épave), tirée de sa graine ; poids de chaque consommable.
export const TROUVAILLES = { chance: 0.3, poids: { stimpak: 3, batterie: 3, kit: 2 } };

// --- Textes --------------------------------------------------------------------------------
export const TEXTES_HEROS = {
  nom: 'Kael',
  metier: 'Récupérateur',
  histoire: 'Récupérateur au service de la Régie, prêté à la concession 40. L\'armure ne lui appartient pas. Le reste est dans des journaux qu\'il n\'a pas encore retrouvés.',
  ficheTitre: 'Fiche du héros',
  niveau: 'Niveau {n}',
  niveauMax: 'Niveau maximal',
  xp: '{x} / {max} XP',
  points: 'Points à dépenser : {n}',
  aucunPoint: 'Aucun point à dépenser',
  depenserAide: 'Investir 1 point dans la voie {voie}',
  voieMax: 'Voie maîtrisée',
  rang: 'Rang {n}/{max}',
  active: 'Active',
  recharge: 'recharge {n} s',
  stats: 'Statistiques',
  equipement: 'Équipement',
  consommables: 'Consommables',
  ouvrirAtelier: 'Ouvrir l\'Atelier',
  fermer: 'Fermer',
  statsNoms: { pvMax: 'Points de vie', degats: 'Dégâts', defense: 'Défense', porteeLampe: 'Lampe', batteries: 'Batteries', vitesse: 'Allure' },
  pointDepense: '{voie} : rang {n}.',
  competenceAcquise: 'Nouvelle compétence : {nom}.',
  niveauGagne: 'Kael passe au niveau {n} : 1 point de compétence à dépenser (Phare, Atelier ou fiche).',
  xpGain: '+{n} XP',
  trouvaille: 'Trouvé : {nom}.',
  sacPlein: '{nom} trouvé, mais le sac est plein.',
  // Atelier
  atelierTitre: 'Atelier',
  atelierSous: 'L\'établi du récupérateur',
  retour: 'Phare',
  retourAide: 'Revenir au Phare (Échap)',
  ongletEquipement: 'Équipement',
  ongletConsommables: 'Consommables',
  ongletCompetences: 'Compétences',
  equipe: 'Équipé',
  possede: 'Possédé',
  equiper: 'Équiper',
  acheter: 'Acheter',
  fabriquer: 'Fabriquer',
  fabriquerUn: 'Fabriquer 1',
  stock: 'En stock : {n}/{max}',
  stockPlein: 'Stock plein',
  achete: '{nom} acheté et équipé.',
  fabrique: '{nom} fabriqué et équipé.',
  consommableFabrique: '{nom} fabriqué ({n} en stock).',
  equipeAnnonce: '{nom} équipé.',
  bonusTitre: 'Bonus du héros',
  bonusAucun: 'Aucun bonus : investissez des points ou changez d\'équipement.',
  emporteTitre: 'Emportés en expédition',
  emporteTexte: 'Tout le stock part avec Kael. Le kit de réparation s\'utilise en vol (bouton sous la soute) ; stimpaks et batteries servent à bord des épaves. On en trouve aussi en fouillant débris, signaux et épaves.',
  ou: { abordage: 'À bord des épaves', espace: 'En vol' },
  // Expédition
  kitUtilise: 'Kit de réparation : +{n} coque.',
  kitInutile: 'La coque est intacte.',
  kitAucun: 'Plus de kit de réparation.',
  kitBouton: 'Kit de réparation (coque +30 %)',
  ficheAide: 'Fiche du héros',
};
