// Textes des points d'intérêt (étape E2).
//
// SIGNAUX : événements texte avec 2 ou 3 choix. Chaque choix a un résultat :
//   texte, et facultativement ressources (ajoutées à la cargaison, négatif = perdu, jamais
//   sous 0 ; le carburant va dans la soute du vaisseau, jamais au-delà de sa capacité),
//   contamination (points ajoutés ou retirés), reveler (true : le scanner localise
//   le point d'intérêt inconnu le plus proche et lève le brouillard autour).
// PLANETE_EVENEMENTS : courts événements possibles en fouillant un champ de débris (même format
//   qu'un résultat). Les ressources de ces événements suivent les multiplicateurs.
// DESCRIPTIONS : ce qu'on voit en s'approchant, une variante tirée par point d'intérêt.
// A_VENIR : ce qu'on dit quand il n'y a rien à y faire.

export const SIGNAUX = [
  {
    id: 'detresse',
    titre: 'Appel de détresse',
    texte: "Un homme donne sa position et dit combien ils sont. Le message tourne en boucle. À chaque fois, ils sont un de moins.",
    choix: [
      { texte: "Remonter jusqu'à l'émetteur", resultat: { texte: "Une capsule vide, avec le sas ouvert. La radio marche encore sur la batterie. Vous prenez ce qui peut servir.", ressources: { ferraille: 6 }, contamination: 4 } },
      { texte: 'Enregistrer le message', resultat: { texte: 'C\'est enregistré. Maintenant la voix compte à l\'envers, à partir de trois.', ressources: { donnees: 1 } } },
      { texte: 'Couper la réception', resultat: { texte: 'Vous coupez. C\'est très calme, d\'un coup.' } },
    ],
  },
  {
    id: 'chant',
    titre: 'Chant',
    texte: "Il n'y a pas de message. Juste un son lent qui monte et qui descend, comme quelqu'un qui dort. Au bout d'un moment, vous respirez pareil.",
    choix: [
      { texte: "Écouter jusqu'au bout", resultat: { texte: "Ça s'arrête. Il y a des signes bizarres dans l'enregistrement, et vous avez mal à la tête.", ressources: { donnees: 2 }, contamination: 7 } },
      { texte: 'Trianguler la source', resultat: { texte: "Trois mesures et on sait d'où ça vient. Ça ne bouge pas.", reveler: true } },
      { texte: 'Brouiller la fréquence', resultat: { texte: 'Vous mettez du bruit par-dessus, et vous le laissez un bon moment.' } },
    ],
  },
  {
    id: 'capsule',
    titre: 'Capsule à la dérive',
    texte: "Une capsule de survie qui tourne sur elle-même. Le sas est fermé de l'intérieur. Il y a de la buée sur le hublot, des deux côtés.",
    choix: [
      { texte: 'Forcer le sas', resultat: { texte: "Il n'y a personne. Un lit, des rations entamées, et un truc tiède sur les murs. Vous en mettez dans un tube.", ressources: { echantillons: 3 }, contamination: 5 } },
      { texte: 'Découper la coque', resultat: { texte: 'Vous prenez les plaques dehors, sans ouvrir. Il y a toujours de la buée sur le hublot.', ressources: { ferraille: 5 } } },
      { texte: 'La laisser dériver', resultat: { texte: "La capsule s'éloigne. Quelque chose tape deux coups sur le hublot." } },
    ],
  },
  {
    id: 'convoi',
    titre: 'Convoi fantôme',
    texte: "Trois cargos donnent leur code en même temps, du même endroit. Mais le radar ne voit qu'un seul truc, et il est énorme.",
    choix: [
      { texte: 'Suivre la position', resultat: { texte: "Il n'y a plus rien quand vous arrivez. Juste des débris, et une direction dans les relevés.", ressources: { ferraille: 3 }, reveler: true } },
      { texte: 'Copier les codes', resultat: { texte: "Trois noms de vaisseaux. Les Archives de la base sauront peut-être.", ressources: { donnees: 1 } } },
    ],
  },
  {
    id: 'phare',
    titre: 'Une autre base',
    texte: "Une lumière clignote au loin, exactement comme celle de la base. Personne n'a jamais parlé d'une deuxième base.",
    choix: [
      { texte: 'Répondre', resultat: { texte: "Elle s'éteint dès que vous répondez. Et votre radio a envoyé un message que vous n'avez pas écrit.", ressources: { donnees: 2 }, contamination: 4 } },
      { texte: 'Noter la position', resultat: { texte: "Le scanner a trouvé l'endroit. Ce n'est pas là que ça clignotait.", reveler: true } },
      { texte: 'Se taire', resultat: { texte: 'Vous éteignez tout et vous attendez. La lumière finit par s\'arrêter.', contamination: -3 } },
    ],
  },
  {
    id: 'parasite',
    titre: 'Quelque chose sur la coque',
    texte: "Le signal vient de votre vaisseau. Il y a quelque chose sur la coque, à l'arrière, et ça bat. Ce n'était pas là au départ.",
    choix: [
      { texte: 'Brûler la zone', resultat: { texte: "La coque devient rouge, et ça s'arrête de battre. Vous avez perdu une partie de ce qui était accroché à l'arrière.", ressources: { ferraille: -4 }, contamination: -6 } },
      { texte: "L'arracher en scaphandre", resultat: { texte: "C'est mou et c'est chaud, et ça s'accroche. Vous en gardez un bout dans un bocal. Les gants sont foutus.", ressources: { echantillons: 2 }, contamination: 8 } },
      { texte: "L'ignorer", resultat: { texte: 'Ça bat encore. Au bout d\'un moment vous n\'y faites plus attention.', contamination: 4 } },
    ],
  },
  {
    id: 'ravitailleur',
    titre: 'Ravitailleur muet',
    texte: "Un petit ravitailleur, moteurs coupés. Ses réservoirs sont pleins. Il n'y a plus personne, et la navette de secours est partie.",
    choix: [
      { texte: 'Siphonner les réservoirs', resultat: { texte: "Vous faites le plein. En partant, vous voyez que le sas a été soudé. De l'intérieur.", ressources: { carburant: 2 }, contamination: 2 } },
      { texte: 'Démonter la coque', resultat: { texte: 'Vous découpez des plaques, du côté où il n\'y a pas le sas. Et vous faites vite.', ressources: { ferraille: 5 } } },
      { texte: 'Passer au large', resultat: { texte: "Vous le laissez là. Sa balise continue d'appeler." } },
    ],
  },
];

export const PLANETE_EVENEMENTS = [
  { texte: 'Le grappin a accroché une tôle pleine de tunnels. C\'est trop régulier pour être de la rouille. Vous en gardez un morceau.', ressources: { echantillons: 2 }, contamination: 2 },
  { texte: 'Un atelier entier, avec les lampes encore allumées. Personne ne répond. Vous prenez ce qui se démonte.', ressources: { ferraille: 5 } },
  { texte: "Une cuve de carburant coincée entre deux coques, encore pleine. Vous branchez le grappin et vous pompez.", ressources: { carburant: 1 } },
  { texte: "Le grappin ne revient pas. Le câble est coupé net. On n'insiste pas." },
  { texte: "Un bloc d'habitation presque en bon état. Pas de lumière, pas de chauffage. L'ordinateur répond encore.", ressources: { donnees: 1 } },
];

export const DESCRIPTIONS = {
  epave: [
    "Un transport ouvert comme une boîte de conserve. Ses feux clignotent encore.",
    "Un vaisseau minier couché sur le côté. Les sas sont fermés, et il y en a qu'on a fermés de l'intérieur.",
    "La moitié d'une frégate. L'autre moitié n'est nulle part, et on ne voit pas ce qui a pu la couper.",
  ],
  planete: [
    'Tout un convoi, plié en deux. Les conteneurs pendent encore au bout des câbles.',
    "Une station coupée en deux. On ne trouve pas l'autre moitié.",
    "Un avant-poste de mineurs sur un caillou. La foreuse s'est arrêtée. Le trou est plus profond qu'elle.",
  ],
  signal: [
    'Un signal faible, sur une fréquence de détresse.',
    "Un signal qui s'arrête quand on approche trop vite, et qui reprend après.",
  ],
  nid: [
    "Une masse vivante accrochée à un astéroïde. Elle se serre quand le scanner passe dessus.",
    "Des filaments entre deux rochers, avec une poche au milieu. Il y a des choses qui bougent dedans.",
  ],
  nidmere: [
    "Le nid-mère. C'est gros comme une station. Tout l'essaim de la galaxie sort d'ici.",
  ],
  anomalie: [
    "On voit les étoiles en double, ici. Et les instruments ne sont pas d'accord entre eux.",
    "La lumière arrive en retard. On voit son propre vaisseau, avec quelques secondes de décalage.",
  ],
};

// Ce qui n'est pas encore jouable (nid : panneau de combat, src/panneaux.js ; nid-mère :
// data/textesCombat.js).
export const A_VENIR = {
  epave: 'Il faut aller voir de plus près.',
  anomalie: "Les instruments n'y comprennent rien. On n'a pas de quoi l'étudier à bord.",
};

export const SORTIES_TEXTES = {
  troudenoir: "Un trou noir, avec de la matière qui tourne autour.",
  faille: "Une grande fente dans l'espace, avec une lueur froide sur les bords. De l'autre côté, on voit d'autres étoiles.",
  porte: "Un très vieil anneau en métal. Des signes s'allument dessus quand on approche.",
};
