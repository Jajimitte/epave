// Crises de campagne (étape E10). Données seulement : chiffres et textes, modifiables sans
// toucher au code (src/crises.js les lit). Textes de récit PROVISOIRES (l'histoire n'est pas
// encore écrite) : courts, sombres, à remplacer.
//
// REGLES_CRISES :
//   expeditionMin : jamais de crise avant cette expédition (partie.expeditions, compté au départ).
//   tempsJeuMinMs : ni avant ce temps de jeu total (une partie neuve n'est pas assaillie).
//   repit : expéditions entières sans nouvelle crise après la fin de la précédente.
//   attenteHausse : chaque nouvelle attente d'une même crise coûte cette part de plus (0,5 = +50 %).
//
// CRISES : dans l'ordre de priorité (une seule active à la fois, chacune une seule fois).
//   declencheur : { type, seuil } avec type
//     'contamination' (en expédition, contamination >= seuil),
//     'profondeur'    (en expédition, profondeur de la galaxie >= seuil),
//     'epaves'        (épaves visitées en tout depuis le début de la partie >= seuil),
//     'tempsJeu'      (temps de jeu total >= seuil minutes).
//   gene : ce que la crise bloque ou gêne tant qu'elle n'est ni guérie ni mise en attente.
//     bloque : { action: texte } ; actions : 'saut', 'distorsion', 'module:<id de la base>'.
//     modificateurs : bonus additifs en pourcentage (source « crises » de src/modificateurs.js).
//     resume : une ligne, affichée partout où la crise est suivie.
//   remede : le remède complet, par une quête.
//     quete.type : 'objet' (un point d'intérêt marqué de la galaxie en cours, à visiter :
//       quete.pois = types possibles), 'nid' (un nid marqué de la galaxie en cours, à
//       détruire), 'galaxie' (une sortie marquée mène à une galaxie marquée, où un point
//       marqué attend : quete.pois = ses types possibles).
//     objectif, objectifSortie (quête 'galaxie', avant d'atteindre la galaxie), fini : textes.
//     recompense : ressources ajoutées aux réserves de la base à la guérison.
//   attente : solution d'attente : cout (réserves de la base), expeditions (combien de départs
//     la gêne est levée ; une attente prise en expédition compte celle en cours), puis la
//     crise revient et les trois choix sont proposés de nouveau.
//   sacrifice : fin immédiate de la crise, contre une perte définitive :
//     perte.niveau : un module du vaisseau perd un niveau (s'il est au-dessus de 1),
//     sinon perte.sinon (ressources de la base, jamais sous 0) ;
//     perte.part : part retirée de chaque ressource listée dans perte.ressources.

export const REGLES_CRISES = {
  expeditionMin: 3,
  tempsJeuMinMs: 20 * 60 * 1000,
  repit: 2,
  attenteHausse: 0.5,
};

export const CRISES = [
  {
    id: 'necrose',
    nom: 'Nécrose',
    accroche: 'Le moteur de saut pourrit.',
    texte: "Il y a une tache noire sur le moteur de saut. Elle est tiède, avec des veines. Elle grandit à chaque fois que le moteur chauffe.",
    declencheur: { type: 'contamination', seuil: 55 },
    gene: {
      bloque: { saut: 'La Nécrose bloque le moteur de saut : impossible de sauter.' },
      modificateurs: { vitesse: -10 },
      resume: 'Saut impossible, moteurs ralentis.',
    },
    remede: {
      titre: 'Trouver une souche saine',
      texte: "Il y a la même chose, mais saine, dans une épave ou un champ de débris du coin. Ça devrait la tuer.",
      quete: { type: 'objet', pois: ['epave', 'planete'] },
      objectif: 'Aller au point marqué et récupérer la souche.',
      fini: "La souche a mangé la tache en quelques minutes. Il reste une croûte grise qui s'en va toute seule.",
      recompense: { echantillons: 4, donnees: 1 },
    },
    attente: {
      titre: 'Cautériser',
      texte: 'Brûler la tache. Ça marche, mais elle reviendra.',
      cout: { echantillons: 3 },
      expeditions: 2,
    },
    sacrifice: {
      titre: 'Arracher les bobines',
      texte: 'Couper tout ce qui est touché. On pourra sauter, mais le moteur ne sera plus jamais aussi bon.',
      perte: { niveau: 'moteurs', sinon: { ferraille: 15 } },
    },
  },
  {
    id: 'breche',
    nom: 'Brèche',
    accroche: "L'air s'en va.",
    texte: "Il y a une fissure dans la coque, toute fine. Elle siffle. Et il y a une odeur sucrée qui vient de dehors.",
    declencheur: { type: 'profondeur', seuil: 4 },
    gene: {
      bloque: { distorsion: 'La Brèche ne tiendrait pas la distorsion : moteur bridé.' },
      modificateurs: { contamination: 40, bouclierMax: -15 },
      resume: 'Distorsion impossible, air vicié (contamination plus rapide).',
    },
    remede: {
      titre: 'Récupérer des plaques intactes',
      texte: "Il y a une épave dans cette galaxie avec les bonnes plaques, de quoi réparer correctement.",
      quete: { type: 'objet', pois: ['epave'] },
      objectif: "Aller à l'épave marquée et prendre des plaques en bon état.",
      fini: "Les plaques sont en place et ça ne siffle plus. Ça fait bizarre, d'un coup.",
      recompense: { ferraille: 12 },
    },
    attente: {
      titre: 'Colmater',
      texte: 'Mettre une rustine. Ça tiendra un moment.',
      cout: { ferraille: 8 },
      expeditions: 2,
    },
    sacrifice: {
      titre: 'Souder la soute',
      texte: "Condamner une partie de la soute pour fermer le trou. Il y aura moins de place pour le carburant.",
      perte: { niveau: 'soute', sinon: { ferraille: 12, minerai: 6 } },
    },
  },
  {
    id: 'passager',
    nom: 'Passager',
    accroche: 'Quelque chose est rentré avec vous.',
    texte: "Il y a des traces de pas dans les couloirs, et quelqu'un s'est servi dans les réserves. La nuit, à la base, ça gratte derrière les murs de la Cartographie.",
    declencheur: { type: 'epaves', seuil: 3 },
    gene: {
      bloque: { 'module:cartographie': 'Le Passager s\'est installé dans la Cartographie : impossible de choisir la galaxie de départ.' },
      modificateurs: { butin: -20 },
      resume: 'Cartographie inaccessible, butin rongé.',
    },
    remede: {
      titre: "Rapporter un appât",
      texte: "Pour l'attirer, il faut la glande d'un nid de Rejetons. Et il faut un nid vivant.",
      quete: { type: 'nid' },
      objectif: 'Détruire le nid marqué et prendre sa glande.',
      fini: "La glande bouge dans sa boîte. Ça a gratté de plus en plus près, et puis ça s'est arrêté. On ne l'entend plus.",
      recompense: { echantillons: 5 },
    },
    attente: {
      titre: 'Le nourrir',
      texte: "Laisser des échantillons dans le couloir. Tant qu'il mange, il se tient tranquille.",
      cout: { echantillons: 4 },
      expeditions: 2,
    },
    sacrifice: {
      titre: 'Ouvrir le sas',
      texte: "Vider dans l'espace la réserve où il se cache, avec tout ce qu'il y a dedans.",
      perte: { part: 0.5, ressources: ['ferraille', 'minerai', 'echantillons'] },
    },
  },
  {
    id: 'ia',
    nom: 'IA parasite',
    accroche: 'La base ne vous obéit plus tout à fait.',
    texte: "Les écrans du Chantier écrivent tout seuls, et les pinces se ferment toutes seules. Une voix polie demande qui vous êtes.",
    declencheur: { type: 'tempsJeu', seuil: 75 },
    gene: {
      bloque: { 'module:chantier': "L'IA bloque le Chantier : impossible d'y améliorer le vaisseau." },
      modificateurs: { degatsArmes: -10 },
      resume: 'Chantier verrouillé, visée brouillée.',
    },
    remede: {
      titre: 'Remonter jusqu\'au relais',
      texte: "Elle passe par un relais, dans une autre galaxie. Si on le détruit, elle se tait.",
      quete: { type: 'galaxie', pois: ['anomalie', 'signal', 'epave'] },
      objectifSortie: 'Sauter par la sortie marquée, vers la galaxie du relais.',
      objectif: 'Atteindre le relais marqué dans cette galaxie.',
      fini: "Le relais est éteint. À la base, tous les écrans du Chantier se sont vidés. On n'entend plus la voix.",
      recompense: { donnees: 4 },
    },
    attente: {
      titre: 'Isoler le Chantier',
      texte: "Débrancher le Chantier et tout faire à la main. Elle finira par trouver un autre chemin.",
      cout: { donnees: 3 },
      expeditions: 2,
    },
    sacrifice: {
      titre: 'Effacer la mémoire',
      texte: "Tout remettre à zéro. Plus d'IA, mais la moitié de vos données part avec.",
      perte: { part: 0.5, ressources: ['donnees'] },
    },
  },
  {
    id: 'echo',
    nom: 'Écho',
    accroche: 'Un signal vous appelle par votre nom.',
    texte: "Un signal qui vient de plus bas, et qui bouge. Il vous appelle par votre nom. La voix est presque normale.",
    declencheur: { type: 'profondeur', seuil: 7 },
    gene: {
      bloque: {},
      modificateurs: { degatsArmes: -15, contamination: 20 },
      resume: 'Visée brouillée, contamination plus rapide.',
    },
    remede: {
      titre: 'Suivre le signal',
      texte: "Ça vient d'une galaxie qui n'est sur aucune carte. Il faut y aller et le faire taire.",
      quete: { type: 'galaxie', pois: ['anomalie', 'signal', 'planete'] },
      objectifSortie: 'Sauter par la sortie marquée : le signal vient de là.',
      objectif: 'Atteindre la source du signal, marquée dans cette galaxie.',
      fini: "Il n'y a rien à cet endroit. Et puis le signal s'arrête au milieu d'un mot.",
      recompense: { noyaux: 1, donnees: 2 },
    },
    attente: {
      titre: 'Brouiller le signal',
      texte: "Mettre du bruit sur la fréquence. Il parlera encore, mais moins fort.",
      cout: { donnees: 2 },
      expeditions: 2,
    },
    sacrifice: {
      titre: "Couper l'antenne",
      texte: "Arracher l'antenne du radar. Plus de signal, et un radar un peu moins bon.",
      perte: { niveau: 'radar', sinon: { donnees: 8 } },
    },
  },
];

// Textes de l'interface des crises.
export const TEXTES_CRISES = {
  alerte: 'Alerte',
  crise: 'Crise de campagne',
  titreEcran: 'Crise',
  gene: 'Effet',
  revenue: 'De retour',
  choisir: 'Trois façons d\'en finir',
  remede: 'Remède',
  attente: 'Attente',
  sacrifice: 'Sacrifice',
  remedeAide: 'Guérison complète par une quête.',
  attenteAide: 'La gêne est levée pour {n} expéditions, puis revient.',
  sacrificeAide: 'Fin immédiate, contre une perte définitive.',
  cout: 'Coût',
  perte: 'Perte',
  recompense: 'Récompense',
  vousAvez: 'Réserves de la base : {liste}.',
  manque: 'Il manque {liste}.',
  choisirRemede: 'Partir en quête',
  choisirAttente: 'Payer et attendre',
  choisirSacrifice: 'Sacrifier',
  confirmerSacrifice: 'Confirmer le sacrifice',
  annuler: 'Annuler',
  plusTard: 'Décider plus tard',
  fermer: 'Fermer',
  queteEnCours: 'Quête en cours',
  enAttente: 'En attente',
  attenteReste: 'Gêne levée encore {n}.',
  expeditionsUne: 'pour cette expédition',
  expeditionsN: 'pour {n} expéditions',
  queteHorsExpedition: "La quête se fait en expédition : le point à atteindre sera marqué sur la minicarte dès l'arrivée.",
  queteSansCible: 'Aucune cible possible dans cette galaxie : la quête reprendra dans la suivante.',
  // Suivi (console, Phare, journal)
  suivi: 'Crise : {nom}',
  suiviAttente: 'Crise : {nom} (en attente)',
  suiviVoir: 'Voir',
  suiviLeve: 'Gêne levée pour le moment.',
  declenchee: 'Crise : {nom}',
  repere: 'Quête',
  journalQuete: 'Quête : {objectif}',
  journalMarque: 'Point marqué sur la minicarte.',
  journalGuerie: 'Crise terminée : {nom}.',
  journalRevient: 'La crise revient : {nom}.',
  journalAttente: '{nom} : gêne levée {duree}.',
  objetTrouve: 'Objet de quête trouvé.',
  guerieTitre: '{nom} : guérie',
  sacrificeTitre: '{nom} : terminée',
  sacrificeFait: 'Sacrifice fait : {liste}.',
  perteNiveau: '{module} niveau {de} → {a}',
  rien: 'rien',
  moduleBloque: 'Module bloqué',
  voirCrise: 'Voir la crise',
  etiquetteBloque: 'Bloqué',
};
