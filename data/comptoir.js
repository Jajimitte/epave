// La vie du comptoir : sa fréquentation et les visiteurs. Aucune logique ici (src/comptoir.js).
//
// - FREQUENTATION : poids de chaque chose dans la fréquentation (total 1) et ce qu'il en faut.
// - VISITES : ce qui peut attendre autour de la base au retour d'une expédition. min : le
//   fréquentation à atteindre (0 à 1) ; boucle : [min, max] ; une : une seule fois par partie ;
//   vaisseau : qui se présente (navette, cargo, patrouille) ou null (un signal dans la roche) ;
//   choix : { texte, cout, gain, resultat }. Rien ne presse : un visiteur attend qu'on lui réponde.

export const FREQUENTATION = { expeditions: [0.3, 24], niveaux: [0.4, 34], survivants: [0.2, 7], gardiens: [0.1, 4] };
export const VISITEURS_MAX = 2;

export const VISITES = [
  { id: 'colporteur', titre: 'Un colporteur', vaisseau: 'navette', min: 0, boucle: [0, 2],
    texte: 'Une navette rafistolée demande un quai. Son pilote vend ce qu\'il trouve, et trouve ce qu\'on lui paie. « On m\'a dit qu\'il y avait de la lumière, par ici. »',
    choix: [{ texte: 'Acheter ses relevés', cout: { ferraille: 12 }, gain: { donnees: 3 }, resultat: 'Trois mémoires, à peine rayées. Il recompte sa ferraille deux fois.' },
      { texte: 'Lui vendre des échantillons', cout: { echantillons: 5 }, gain: { ferraille: 26 }, resultat: 'Il ne demande pas d\'où ça vient. Il demande s\'il y en a d\'autres.' },
      { texte: 'Le laisser repartir', resultat: 'Il fait un tour du rocher, pour voir, et s\'en va.' }] },
  { id: 'refugies', titre: 'Des réfugiés', vaisseau: 'cargo', min: 0.12, boucle: [0, 3],
    texte: 'Un cargo sans cargaison : trente personnes dans la soute, deux jours d\'air. Elles ne veulent pas rester. Elles veulent juste respirer avant de repartir.',
    choix: [{ texte: 'Remplir leurs réservoirs', cout: { ferraille: 18 }, gain: { noyaux: 1 }, resultat: 'Ils laissent un noyau de secours, le seul. « Vous en ferez plus que nous. » Personne n\'ose refuser.' },
      { texte: 'Échanger de l\'air contre leurs cartes', gain: { donnees: 4 }, resultat: 'De bonnes cartes. Ils ont repris la route avant qu\'on ait fini de les lire.' },
      { texte: 'Leur indiquer un autre port', resultat: 'Il n\'y a pas d\'autre port. Ils remercient quand même.' }] },
  { id: 'contrat-labo', titre: 'Un contrat du laboratoire Oriel', vaisseau: 'patrouille', min: 0.18, boucle: [0, 2],
    texte: '« Douze échantillons vivants. Nous payons en noyau. Ne nous demandez pas à quoi ils servent, nous ne vous demanderons pas ce que vous avez sous la roche. » Ils attendront le temps qu\'il faut.',
    choix: [{ texte: 'Livrer les échantillons', cout: { echantillons: 12 }, gain: { noyaux: 1, donnees: 2 }, resultat: 'Les caisses partent sous scellé. L\'une d\'elles bougeait.' },
      { texte: 'Refuser le contrat', resultat: 'Ils notent votre réponse, l\'heure, et la lumière dans la faille.' }] },
  { id: 'ferrailleurs', titre: 'Des ferrailleurs', vaisseau: 'cargo', min: 0.1, boucle: [0, 3],
    texte: 'Ils ont une moitié de frégate en remorque et plus de place pour l\'autre. Ils bradent.',
    choix: [{ texte: 'Prendre le lot', cout: { donnees: 2 }, gain: { ferraille: 34 }, resultat: 'Du bon acier, si l\'on ne regarde pas les traces de griffes.' },
      { texte: 'Ne garder que le minerai', cout: { ferraille: 10 }, gain: { minerai: 20 }, resultat: 'Le blindage était doublé. Ils ne l\'avaient pas vu.' },
      { texte: 'Passer votre tour', resultat: 'Ils trouveront preneur. Tout le monde trouve preneur, ici, maintenant.' }] },
  { id: 'pelerins', titre: 'Des pèlerins', vaisseau: 'navette', min: 0.3, boucle: [0, 1],
    texte: 'Ils sont venus voir la lumière. Ils ne demandent ni air ni pain. Ils s\'assoient devant la faille et se calent, sans le savoir, sur le battement.',
    choix: [{ texte: 'Les laisser approcher de la porte', gain: { donnees: 5 }, resultat: 'L\'un d\'eux parle en dormant. Des coordonnées, pendant des heures. Elles sont justes.' },
      { texte: 'Les raccompagner à leur navette', gain: { ferraille: 8 }, resultat: 'Ils laissent une offrande. Trois éclats, une pause, dit l\'un d\'eux en partant. Vous ne lui aviez rien dit.' }] },
  { id: 'inspecteur', titre: 'Un contrôleur de la Régie', vaisseau: 'patrouille', min: 0.35, boucle: [0, 2],
    texte: 'Uniforme propre, questions sales. « Une concession qui ne raccorde aucun réacteur et qui éclaire trois systèmes. Le siège me dit de ne pas regarder. Alors je suis venu regarder. »',
    choix: [{ texte: 'Montrer un faux réacteur', cout: { minerai: 15 }, gain: { donnees: 6 }, resultat: 'Il est très bien imité. Il signe, et oublie une mémoire sur la table.' },
      { texte: 'Payer', cout: { ferraille: 25 }, gain: { noyaux: 1 }, resultat: 'Un homme raisonnable. Il a même un noyau dont il ne sait que faire.' },
      { texte: 'Ne pas répondre', resultat: 'Il repart. Il reviendra, ou pas : la Régie perd beaucoup de contrôleurs, ces temps-ci.' }] },
  { id: 'barre', titre: 'Une barre est tombée', vaisseau: null, une: true, min: 0.1, boucle: [0, 0],
    texte: 'L\'une des barres de la porte gît sur la roche. Elle n\'a pas rompu : elle a été poussée. Sur la face intérieure, des noms, gravés à la main, et une date vieille de soixante ans.',
    choix: [{ texte: 'Relever les noms', gain: { donnees: 4 }, resultat: 'Quarante noms. Les Archives n\'en connaissent qu\'un : le capitaine du Phare.' },
      { texte: 'La faire fondre', gain: { ferraille: 30 }, resultat: 'Bel alliage. Il a fallu trois fournées : le métal ne voulait pas chauffer.' }] },
  { id: 'veines', titre: 'Des veines dans la roche', vaisseau: null, une: true, min: 0, boucle: [1, 1],
    texte: 'Elles ont traversé la terrasse cette nuit, sous les fondations. Coupées, elles repoussent. Branchées, elles donnent du courant.',
    choix: [{ texte: 'Les brancher', gain: { noyaux: 2 }, resultat: 'Deux noyaux pleins en une heure. Les lampes du comptoir ont toutes changé de couleur, un instant.' },
      { texte: 'Les prélever', gain: { echantillons: 14 }, resultat: 'Hesse est ravie. Hesse ne dort plus beaucoup.' }] },
  { id: 'chant', titre: 'Quelqu\'un chante', vaisseau: null, une: true, min: 0, boucle: [2, 2],
    texte: 'Une berceuse, dans la faille, sur la fréquence d\'urgence. Kael la connaît par cœur. Tous les enfants du comptoir aussi, depuis ce matin.',
    choix: [{ texte: 'Écouter jusqu\'au bout', gain: { donnees: 12 }, resultat: 'Au dernier couplet, elle dit votre nom. Pas celui de Kael : le vôtre.' },
      { texte: 'Couper la fréquence', gain: { minerai: 20 }, resultat: 'Le silence tient une minute. Puis les machines reprennent l\'air, en cadence.' }] },
  { id: 'muets', titre: 'Un convoi silencieux', vaisseau: 'cargo', min: 0, boucle: [2, 3],
    texte: 'Il accoste sans demander. Les soutes sont ouvertes, rangées, pleines. À bord, personne ; dans les couloirs, une couche tiède, très fine.',
    choix: [{ texte: 'Décharger la cargaison', gain: { ferraille: 40, minerai: 25 }, resultat: 'Tout était étiqueté à votre nom. L\'écriture tremble un peu.' },
      { texte: 'Brûler les couloirs d\'abord', cout: { carburant: 1 }, gain: { echantillons: 12, ferraille: 20 }, resultat: 'La cendre part vers la faille. Il n\'y a pourtant pas de vent.' }] },
  { id: 'garde', titre: 'Le dernier garde', vaisseau: 'patrouille', une: true, min: 0, boucle: [3, 3],
    texte: 'Un vieil homme en uniforme de la Régie, le modèle d\'il y a soixante ans. Quarante couchettes, trente-neuf morts. « Nous n\'étions pas ses prisonniers. Nous étions ses geôliers. Il est encore temps de fermer. »',
    choix: [{ texte: 'L\'écouter', gain: { noyaux: 2, donnees: 10 }, resultat: 'Il vous donne les clés des anneaux et la date où tout a commencé. Il refuse de voir la porte.' },
      { texte: 'Le conduire à la porte', gain: { noyaux: 3 }, resultat: 'Il est resté devant longtemps. Au matin, son uniforme était plié au carré.' }] },
  { id: 'ambassade', titre: 'Un nid demande un quai', vaisseau: null, une: true, min: 0, boucle: [3, 3],
    texte: 'Il s\'est posé au bord du rocher, tout doucement. Il n\'attaque pas. Il s\'est tourné vers la faille et il ne bouge plus. Les autres commencent à arriver.',
    choix: [{ texte: 'Le laisser là', gain: { echantillons: 24 }, resultat: 'Il laisse une mue, comme on laisse une carte de visite.' },
      { texte: 'Le raser', cout: { ferraille: 20 }, gain: { noyaux: 2 }, resultat: 'Il n\'a pas résisté. Dans la faille, le battement s\'est arrêté une seconde entière.' }] },
];

export const TEXTES_COMPTOIR = {
  frequentation: 'Fréquentation',
  paliers: ['Presque personne', 'Quelques habitués', 'Du passage', 'Un vrai port', 'On fait la queue'],
  grandit: 'Expéditions, bâtiments et rescapés attirent du monde.',
  attend: 'Rien ne presse : cette visite attendra votre réponse.',
  recu: 'Reçu',
  choisir: 'Choisir',
  journal: '{titre} : {resultat}',
};
