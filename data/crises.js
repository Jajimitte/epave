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
//     bloque : { action: texte } ; actions : 'saut', 'distorsion', 'module:<id du Phare>'.
//     modificateurs : bonus additifs en pourcentage (source « crises » de src/modificateurs.js).
//     resume : une ligne, affichée partout où la crise est suivie.
//   remede : le remède complet, par une quête.
//     quete.type : 'objet' (un point d'intérêt marqué de la galaxie en cours, à visiter :
//       quete.pois = types possibles), 'nid' (un nid marqué de la galaxie en cours, à
//       détruire), 'galaxie' (une sortie marquée mène à une galaxie marquée, où un point
//       marqué attend : quete.pois = ses types possibles).
//     objectif, objectifSortie (quête 'galaxie', avant d'atteindre la galaxie), fini : textes.
//     recompense : ressources ajoutées aux réserves du Phare à la guérison.
//   attente : solution d'attente : cout (réserves du Phare), expeditions (combien de départs
//     la gêne est levée ; une attente prise en expédition compte celle en cours), puis la
//     crise revient et les trois choix sont proposés de nouveau.
//   sacrifice : fin immédiate de la crise, contre une perte définitive :
//     perte.niveau : un module du vaisseau perd un niveau (s'il est au-dessus de 1),
//     sinon perte.sinon (ressources du Phare, jamais sous 0) ;
//     perte.part : part retirée de chaque ressource listée dans perte.ressources ;
//     perte.balise : la balise posée la plus profonde est perdue (sinon perte.sinon).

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
    texte: "Une tache noire s'étend sur les bobines du moteur de saut. Elle est tiède. Elle a des veines. Chaque fois que le moteur chauffe, elle gagne un peu de terrain.",
    declencheur: { type: 'contamination', seuil: 55 },
    gene: {
      bloque: { saut: 'La Nécrose ronge le moteur de saut : impossible de sauter.' },
      modificateurs: { vitesse: -10 },
      resume: 'Saut impossible, moteurs ralentis.',
    },
    remede: {
      titre: 'Trouver une souche saine',
      texte: "Quelque part dans cette galaxie, une épave ou une planète garde une culture intacte de la même lignée. De quoi brûler la tache de l'intérieur.",
      quete: { type: 'objet', pois: ['epave', 'planete'] },
      objectif: 'Visiter le point marqué : une souche saine y attend.',
      fini: "La souche saine dévore la tache en quelques minutes. Il ne reste qu'une croûte grise, qui s'effrite.",
      recompense: { echantillons: 4, donnees: 1 },
    },
    attente: {
      titre: 'Cautériser',
      texte: 'Brûler la tache à vif. Elle reculera, puis reviendra.',
      cout: { echantillons: 3 },
      expeditions: 2,
    },
    sacrifice: {
      titre: 'Arracher les bobines',
      texte: 'Découper tout ce qui est touché. Le moteur sautera de nouveau, mais il ne sera plus jamais aussi bon.',
      perte: { niveau: 'moteurs', sinon: { ferraille: 15 } },
    },
  },
  {
    id: 'breche',
    nom: 'Brèche',
    accroche: "L'air s'en va.",
    texte: "Une fissure fine comme un cheveu court le long du flanc. Elle siffle. L'air du bord sent le métal chaud et quelque chose de plus doux, qui vient de dehors.",
    declencheur: { type: 'profondeur', seuil: 4 },
    gene: {
      bloque: { distorsion: 'La Brèche ne tiendrait pas la distorsion : moteur bridé.' },
      modificateurs: { contamination: 40, bouclierMax: -15 },
      resume: 'Distorsion impossible, air vicié (contamination plus rapide).',
    },
    remede: {
      titre: 'Récupérer des plaques intactes',
      texte: "Une épave de cette galaxie a encore des plaques de coque d'origine, assez pour refaire le flanc proprement.",
      quete: { type: 'objet', pois: ['epave'] },
      objectif: "Visiter l'épave marquée et y prendre des plaques intactes.",
      fini: "Les plaques prennent leur place. Le sifflement s'arrête. Le silence qui suit est presque gênant.",
      recompense: { ferraille: 12 },
    },
    attente: {
      titre: 'Colmater',
      texte: 'Une rustine de ferraille et de mousse. Elle tiendra un temps.',
      cout: { ferraille: 8 },
      expeditions: 2,
    },
    sacrifice: {
      titre: 'Souder la soute',
      texte: "Sacrifier un compartiment de la soute pour fermer le flanc. On transportera moins de carburant.",
      perte: { niveau: 'soute', sinon: { ferraille: 12, minerai: 6 } },
    },
  },
  {
    id: 'passager',
    nom: 'Passager',
    accroche: 'Quelque chose est rentré avec vous.',
    texte: "Des traces sur la poussière des coursives. Des réserves entamées, proprement. La nuit, au Phare, quelque chose gratte derrière les cloisons de la Cartographie.",
    declencheur: { type: 'epaves', seuil: 3 },
    gene: {
      bloque: { 'module:cartographie': 'Le Passager a fait son nid dans la Cartographie : impossible de choisir une balise.' },
      modificateurs: { butin: -20 },
      resume: 'Cartographie inaccessible, butin rongé.',
    },
    remede: {
      titre: "Rapporter un appât",
      texte: "La glande d'un nid de Rejetons l'attirera hors de sa cachette. Il faut la prendre sur un nid encore vivant.",
      quete: { type: 'nid' },
      objectif: 'Détruire le nid marqué et prendre sa glande.',
      fini: "Au retour, la glande pulse dans sa boîte. Le grattement se rapproche, puis s'arrête net. On ne l'entend plus.",
      recompense: { echantillons: 5 },
    },
    attente: {
      titre: 'Le nourrir',
      texte: "Laisser des échantillons dans la coursive. Il mangera, et se tiendra tranquille.",
      cout: { echantillons: 4 },
      expeditions: 2,
    },
    sacrifice: {
      titre: 'Ouvrir le sas',
      texte: "Vider la réserve où il se terre, avec tout ce qu'elle contient. Il partira avec.",
      perte: { part: 0.5, ressources: ['ferraille', 'minerai', 'echantillons'] },
    },
  },
  {
    id: 'ia',
    nom: 'IA parasite',
    accroche: 'Le Phare ne vous obéit plus tout à fait.',
    texte: "Les écrans du Chantier affichent des lignes que personne n'a tapées. Les pinces d'amarrage se ferment seules. Une voix polie demande qui vous êtes.",
    declencheur: { type: 'tempsJeu', seuil: 75 },
    gene: {
      bloque: { 'module:chantier': "L'IA parasite tient le Chantier : impossible d'y améliorer le vaisseau." },
      modificateurs: { degatsArmes: -10 },
      resume: 'Chantier verrouillé, visée brouillée.',
    },
    remede: {
      titre: 'Remonter jusqu\'au relais',
      texte: "Le signal de l'IA rebondit sur un relais, dans une autre galaxie. Le détruire coupera sa voix.",
      quete: { type: 'galaxie', pois: ['anomalie', 'signal', 'epave'] },
      objectifSortie: 'Sauter par la sortie marquée, vers la galaxie du relais.',
      objectif: 'Atteindre le relais marqué dans cette galaxie.',
      fini: "Le relais s'éteint. Au Phare, les écrans du Chantier se vident d'un coup. La voix polie ne dit plus rien.",
      recompense: { donnees: 4 },
    },
    attente: {
      titre: 'Isoler le Chantier',
      texte: "Couper le Chantier du reste du Phare et le piloter à la main. Elle trouvera un autre chemin.",
      cout: { donnees: 3 },
      expeditions: 2,
    },
    sacrifice: {
      titre: 'Effacer la mémoire',
      texte: "Remettre le Phare à zéro. L'IA disparaîtra, avec la balise la plus profonde que vous aviez posée.",
      perte: { balise: true, sinon: { donnees: 6 } },
    },
  },
  {
    id: 'echo',
    nom: 'Écho',
    accroche: 'Un signal vous appelle par votre nom.',
    texte: "Il vient de plus bas. Il n'a pas de source fixe. Il connaît votre indicatif, et il le prononce avec une voix qui n'est pas tout à fait humaine.",
    declencheur: { type: 'profondeur', seuil: 7 },
    gene: {
      bloque: {},
      modificateurs: { degatsArmes: -15, contamination: 20 },
      resume: 'Visée brouillée, contamination plus rapide.',
    },
    remede: {
      titre: 'Suivre le signal',
      texte: "Le signal mène à une galaxie que les cartes ne montrent pas. Y aller, et le faire taire.",
      quete: { type: 'galaxie', pois: ['anomalie', 'signal', 'planete'] },
      objectifSortie: 'Sauter par la sortie marquée : le signal vient de là.',
      objectif: 'Atteindre la source du signal, marquée dans cette galaxie.',
      fini: "À la source, il n'y a rien. Puis le signal s'arrête, au milieu d'un mot.",
      recompense: { noyaux: 1, donnees: 2 },
    },
    attente: {
      titre: 'Brouiller le signal',
      texte: "Saturer la fréquence de bruit. Il continuera de parler, plus bas.",
      cout: { donnees: 2 },
      expeditions: 2,
    },
    sacrifice: {
      titre: "Couper l'antenne",
      texte: "Arracher l'antenne du radar. Le signal se taira, et le radar avec lui, un peu.",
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
  vousAvez: 'Réserves du Phare : {liste}.',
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
  perteBalise: 'balise de la profondeur {n} perdue',
  rien: 'rien',
  moduleBloque: 'Module bloqué',
  voirCrise: 'Voir la crise',
  etiquetteBloque: 'Bloqué',
};
