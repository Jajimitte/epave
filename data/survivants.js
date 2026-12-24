// Survivants du Phare vivant (étape « Phare vivant », 21 décembre). Aucune logique ici :
// src/phareVivant.js lit ces valeurs. Noms et histoires originaux, ton sec et sombre.
//
// Un survivant se trouve pendant les expéditions, en faisant l'objectif d'un secteur qui le
// cache (objectif : id d'un objectif de data/secteurs.js : épave clé fouillée, survivant
// ramené à bord, débris retrouvés). Il monte alors à bord ; au retour au Phare, la fenêtre de
// sauvetage le présente, puis il s'installe à son emplacement (data/phareVivant.js) et son
// service devient utilisable, sur l'écran du module qui l'accueille.
//
// - metier : ce qu'il était, affiché sous son nom.
// - histoire : quelques lignes sombres (fenêtre de sauvetage, fiche du Phare).
// - indice : où le chercher, pour qu'un joueur tranquille sache quoi faire.
// - emplacement : id de l'emplacement du Phare qu'il occupe (data/phareVivant.js).
// - service : { id, nom, texte } ; id lu par le code :
//   'archives' (lire les journaux de bord trouvés), 'troc' (échanges de TROC),
//   'mecanique' (remise sur les niveaux du Chantier, REMISE_MECANIQUE),
//   'soins' (un stimpak par retour, contre SOINS.cout), 'releves' (bonus de modificateurs),
//   'greffon' (une greffe gardée d'une sortie à l'autre), 'escorte' (ESCORTE de data/baie.js).
// - bonus : bonus de modificateurs (src/modificateurs.js, source « phare ») une fois installé.
// - arrivee : la ligne du journal du Phare quand il franchit le sas.

export const SURVIVANTS = [
  {
    id: 'ilse', nom: 'Ilse', metier: 'Archiviste du Phare', genre: 'f',
    objectif: 's1a-epave',
    histoire: "Elle tenait les registres du Phare. Quand les routes sont tombées, elle est partie sur l'Opale avec ses caisses de papiers, et elle a dormi deux ans en sommeil froid à côté d'elles. Elle se souvient de tous les noms. Certains matins, pas du sien.",
    indice: "Quelqu'un dort peut-être encore à bord du ravitailleur Opale, à Vael-Cendre.",
    emplacement: 'archives',
    service: { id: 'archives', nom: 'Lecture des journaux', texte: 'Ilse relit et classe les journaux de bord rapportés des épaves. On peut les lire aux Archives.' },
    arrivee: "Ilse franchit le sas avec une caisse de registres. Elle demande quel jour on est, puis ne dit plus rien.",
  },
  {
    id: 'maren', nom: 'Maren', metier: 'Mineuse de Sel-4', genre: 'f',
    objectif: 's1b-survivant',
    histoire: "Elle a creusé dans la roche de Sel-4 pendant que l'essaim passait au-dessus. Elle a tout compté : les rations, les essaims, les jours, les voix qui se taisaient à la radio. Elle troque comme elle a survécu, sans faire de cadeau.",
    indice: "Une capsule murée dans un champ de débris d'Orra Brisée : la mineuse de Sel-4.",
    emplacement: 'comptoir',
    service: { id: 'troc', nom: 'Troc', texte: 'Maren échange ce qu\'on rapporte contre ce qui manque, au comptoir du Marché.' },
    arrivee: "Maren descend de la navette en comptant les pas jusqu'au comptoir. Quarante et un.",
  },
  {
    id: 'aron', nom: 'Aron', metier: 'Navigateur du Veilleur', genre: 'm',
    objectif: 's1c-debris',
    histoire: "Navigateur de la navette de garde Veilleur. Il a dérivé des mois dans un morceau de passerelle, en traçant les routes à la main sur la paroi. Toutes ses routes s'arrêtent au même endroit. Il ne dit pas lequel.",
    indice: "Les débris du Veilleur, au Halo de Tessk : quelqu'un y trace encore des routes.",
    emplacement: 'cartes',
    service: { id: 'releves', nom: 'Relevés', texte: 'Aron recopie ses relevés dans le scanner du vaisseau : il voit plus loin (+15 %).' },
    bonus: { scannerPortee: 15 },
    arrivee: "Aron demande une craie avant même de retirer son casque. Le mur de la Cartographie se couvre de routes.",
  },
  {
    id: 'hesse', nom: 'Hesse', metier: "Médecin de l'Isonde", genre: 'f',
    objectif: 's2a-epave',
    histoire: "Médecin du transport Isonde. Elle a soigné jusqu'à ce qu'il ne reste qu'elle, puis elle s'est soignée seule. Elle ne pose jamais de question sur les fièvres. Elle sait déjà.",
    indice: "Le transport Isonde, à Vesper-Ossuaire : un médecin n'a jamais quitté son poste.",
    emplacement: 'infirmerie',
    service: { id: 'soins', nom: 'Soins', texte: 'Hesse prépare un stimpak à chaque retour, contre quelques échantillons.' },
    arrivee: "Hesse se lave les mains trois fois avant d'entrer à l'infirmerie. Puis elle range les couchettes, une par une.",
  },
  {
    id: 'orvel', nom: 'Orvel', metier: 'Mécanicien des quais', genre: 'm',
    objectif: 's2b-survivant',
    histoire: "Il vivait dans un caisson de réparation, au milieu de débris gelés. Il connaît chaque navire passé par les quais du Phare, et ce qui les a tués. Il répare sans parler, et il facture moins à ceux qui reviennent.",
    indice: "Un caisson de réparation, parmi les débris gelés des Quais noyés.",
    emplacement: 'poste-mecanique',
    service: { id: 'mecanique', nom: 'Mécanique', texte: 'Orvel travaille au Chantier : les niveaux du vaisseau coûtent 15 % de moins.' },
    arrivee: "Orvel pose la main sur la coque du vaisseau amarré, longtemps. Puis il demande où sont les outils.",
  },
  {
    id: 'vasko', nom: 'Vasko', metier: 'Greffeur défroqué', genre: 'm',
    objectif: 's3c-survivant',
    histoire: "Il recousait les pilotes avec ce que l'essaim laissait derrière lui. Ça tenait. Un jour, une greffe lui a répondu, et il est parti vivre seul au milieu des débris. Il a connu la mère de quelqu'un, ici. Il dit qu'elle posait les bonnes questions. Il ne dit pas de qui il parle.",
    indice: "Un vieil homme vit seul au milieu des débris, dans Les Voix basses.",
    emplacement: 'labo',
    service: { id: 'greffon', nom: 'Greffe gardée', texte: 'À chaque retour, Vasko garde une greffe en vie dans un bocal, au choix. Elle attend au prochain départ. Si le vaisseau tombe, elle est perdue avec lui.' },
    arrivee: "Vasko a demandé qu'on éteigne les cuves avant d'entrer. Puis il les a rallumées lui-même, une par une, en leur parlant.",
  },
  {
    id: 'rhea', nom: 'Rhéa', metier: "Pilote d'escorte", genre: 'f',
    objectif: 's4b-survivant',
    histoire: "Dernière pilote de la dernière flotte. Elle est restée des mois dans son cockpit, moteurs coupés, à regarder les autres s'éteindre à la radio. Elle connaît encore leurs indicatifs. Elle ne laisse plus personne partir seul.",
    indice: "Une pilote tient encore dans son cockpit, dans la Gorge Ardente.",
    emplacement: 'escorte',
    service: { id: 'escorte', nom: 'Escorte', texte: "Rhéa vole avec les récupérateurs de la Baie : ils sont bien moins souvent blessés et rapportent 20 % de plus." },
    arrivee: "Rhéa a fait trois fois le tour du Phare avant de se poser. Elle comptait les vaisseaux. Il n'y en a qu'un.",
  },
];

// Troc de Maren : ce qu'on donne contre ce qu'on reçoit (réserves du Phare).
export const TROC = [
  { id: 'ferraille-minerai', donne: { ferraille: 20 }, recoit: { minerai: 10 } },
  { id: 'minerai-echantillons', donne: { minerai: 15 }, recoit: { echantillons: 3 } },
  { id: 'echantillons-donnees', donne: { echantillons: 6 }, recoit: { donnees: 1 } },
  { id: 'donnees-noyau', donne: { donnees: 10 }, recoit: { noyaux: 1 } },
];

// Mécanique d'Orvel : remise en % sur les niveaux des modules du vaisseau (arrondie au-dessus).
export const REMISE_MECANIQUE = 15;

// Soins de Hesse : un stimpak par retour au Phare, contre ce coût.
export const SOINS = { cout: { echantillons: 3 }, consommable: 'stimpak' };
