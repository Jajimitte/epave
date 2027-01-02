// Survivants de la base vivant (étape « Vie de la base », 21 décembre). Aucune logique ici :
// src/phareVivant.js lit ces valeurs. Noms et histoires originaux, ton sec et sombre.
//
// Un survivant se trouve pendant les expéditions, en faisant l'objectif d'un secteur qui le
// cache (objectif : id d'un objectif de data/secteurs.js : épave clé fouillée, survivant
// ramené à bord, débris retrouvés). Il monte alors à bord ; au retour à la base, la fenêtre de
// sauvetage le présente, puis il s'installe à son emplacement (data/phareVivant.js) et son
// service devient utilisable, sur l'écran du module qui l'accueille.
//
// - metier : ce qu'il était, affiché sous son nom.
// - histoire : quelques lignes sombres (fenêtre de sauvetage, fiche de la base).
// - indice : où le chercher, pour qu'un joueur tranquille sache quoi faire.
// - emplacement : id de l'emplacement de la base qu'il occupe (data/phareVivant.js).
// - service : { id, nom, texte } ; id lu par le code :
//   'archives' (lire les journaux de bord trouvés), 'troc' (échanges de TROC),
//   'mecanique' (remise sur les niveaux du Chantier, REMISE_MECANIQUE),
//   'soins' (un stimpak par retour, contre SOINS.cout), 'releves' (bonus de modificateurs),
//   'prelevement' (plus d'échantillons sur les prises, data/prises.js), 'escorte' (ESCORTE de data/baie.js).
// - bonus : bonus de modificateurs (src/modificateurs.js, source « phare ») une fois installé.
// - arrivee : la ligne du journal de la base quand il franchit le sas.

export const SURVIVANTS = [
  {
    id: 'ilse', nom: 'Ilse', metier: 'Archiviste de la base', genre: 'f',
    objectif: 's1a-epave',
    histoire: "Elle s'occupait des registres de la base. Quand les routes ont fermé, elle est partie sur l'Opale avec toutes ses caisses de papier, et elle a dormi deux ans à côté. Elle se souvient de tous les noms, sauf du sien, certains matins.",
    indice: "Il y a peut-être encore quelqu'un à bord du ravitailleur Opale, à Vael-Cendre.",
    emplacement: 'archives',
    service: { id: 'archives', nom: 'Lecture des journaux', texte: 'Ilse lit et range les journaux de bord que vous rapportez. Vous pouvez les lire aux Archives.' },
    arrivee: "Ilse descend avec une caisse de registres dans les bras. Elle demande quel jour on est, et elle s'assoit.",
  },
  {
    id: 'maren', nom: 'Maren', metier: 'Mineuse de Sel-4', genre: 'f',
    objectif: 's1b-survivant',
    histoire: "Elle s'est cachée dans la roche de Sel-4 pendant que l'essaim passait au-dessus. Elle comptait tout pour tenir : les rations, les jours, les voix à la radio. Elle est dure en affaires.",
    indice: "Une capsule coincée dans des débris, à Orra Brisée. C'est la mineuse de Sel-4.",
    emplacement: 'comptoir',
    service: { id: 'troc', nom: 'Troc', texte: 'Maren échange ce que vous rapportez contre ce qu\'il vous manque, au Marché.' },
    arrivee: "Maren compte ses pas jusqu'au comptoir. Il y en a quarante et un.",
  },
  {
    id: 'aron', nom: 'Aron', metier: 'Navigateur du Veilleur', genre: 'm',
    objectif: 's1c-debris',
    histoire: "C'était le navigateur du Veilleur, une navette de garde. Il a passé des mois dans un bout de passerelle, à dessiner des routes sur le mur. Elles s'arrêtent toutes au même endroit, et il ne veut pas dire lequel.",
    indice: "Il y a encore quelqu'un dans les débris du Veilleur, au Halo de Tessk.",
    emplacement: 'cartes',
    service: { id: 'releves', nom: 'Relevés', texte: 'Aron a mis ses relevés dans votre scanner : il voit plus loin (+15 %).' },
    bonus: { scannerPortee: 15 },
    arrivee: "Aron demande une craie avant même d'enlever son casque. Il a déjà rempli un mur de la Cartographie.",
  },
  {
    id: 'hesse', nom: 'Hesse', metier: "Médecin de l'Isonde", genre: 'f',
    objectif: 's2a-epave',
    histoire: "Médecin du transport Isonde. Elle a soigné tout le monde jusqu'à ce qu'il n'y ait plus qu'elle. Si vous avez de la fièvre, allez la voir. Elle sait ce que c'est.",
    indice: "Il reste un médecin à bord du transport Isonde, à Vesper-Ossuaire.",
    emplacement: 'infirmerie',
    service: { id: 'soins', nom: 'Soins', texte: 'Hesse prépare un stimpak à chaque retour, contre quelques échantillons.' },
    arrivee: "Hesse se lave les mains trois fois avant d'entrer à l'infirmerie. Après, elle refait tous les lits.",
  },
  {
    id: 'orvel', nom: 'Orvel', metier: 'Mécanicien des quais', genre: 'm',
    objectif: 's2b-survivant',
    histoire: "Il vivait dans un caisson de réparation, au milieu des débris. Il connaît tous les vaisseaux qui sont passés à la base, et il sait ce qui leur est arrivé. Il parle peu, et il fait un prix à ceux qui reviennent entiers.",
    indice: "Un caisson de réparation, dans les débris gelés des Quais noyés.",
    emplacement: 'poste-mecanique',
    service: { id: 'mecanique', nom: 'Mécanique', texte: 'Orvel travaille au Chantier : les niveaux du vaisseau coûtent 15 % de moins.' },
    arrivee: "Orvel a posé la main sur la coque du vaisseau et il est resté là un moment. Après il a demandé où étaient les outils.",
  },
  {
    id: 'vasko', nom: 'Vasko', metier: 'Chirurgien défroqué', genre: 'm',
    objectif: 's3c-survivant',
    histoire: "Il soignait les pilotes avec des morceaux d'essaim. Ça marchait bien. Et puis un jour, un de ses points de suture a bougé tout seul, et il est parti vivre loin de tout le monde. Il a connu la mère de quelqu'un, ici. Il ne veut pas dire de qui.",
    indice: "Un vieil homme vit tout seul au milieu des débris, dans Les Voix basses.",
    emplacement: 'labo',
    service: { id: 'prelevement', nom: 'Prélèvement', texte: "Vasko sait où couper : moitié plus d'échantillons sur chaque essaim, nid et gardien tués." },
    arrivee: "Vasko a voulu qu'on éteigne les cuves avant qu'il entre. Après il les a rallumées une par une, en leur parlant.",
  },
  {
    id: 'rhea', nom: 'Rhéa', metier: "Pilote d'escorte", genre: 'f',
    objectif: 's4b-survivant',
    histoire: "C'est la dernière pilote de la dernière flotte. Elle est restée des mois dans son cockpit, moteurs coupés, à écouter les autres à la radio jusqu'à ce qu'il n'y ait plus personne. Maintenant elle ne laisse plus quelqu'un partir seul.",
    indice: "Il y a une pilote vivante dans son cockpit, dans la Gorge Ardente.",
    emplacement: 'escorte',
    service: { id: 'escorte', nom: 'Escorte', texte: "Rhéa accompagne les gens de la Baie : ils sont beaucoup moins blessés et rapportent 20 % de plus." },
    arrivee: "Rhéa a fait trois fois le tour de la base avant de se poser. Elle cherchait les autres vaisseaux.",
  },
];

// Troc de Maren : ce qu'on donne contre ce qu'on reçoit (réserves de la base).
export const TROC = [
  { id: 'ferraille-minerai', donne: { ferraille: 20 }, recoit: { minerai: 10 } },
  { id: 'minerai-echantillons', donne: { minerai: 15 }, recoit: { echantillons: 3 } },
  { id: 'echantillons-donnees', donne: { echantillons: 6 }, recoit: { donnees: 1 } },
  { id: 'donnees-noyau', donne: { donnees: 10 }, recoit: { noyaux: 1 } },
];

// Mécanique d'Orvel : remise en % sur les niveaux des modules du vaisseau (arrondie au-dessus).
export const REMISE_MECANIQUE = 15;

// Soins de Hesse : un stimpak par retour à la base, contre ce coût.
export const SOINS = { cout: { echantillons: 3 }, consommable: 'stimpak' };
