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
    texte: 'Une vieille navette demande un quai. Le pilote revend ce qu\'il ramasse, et il ramasse à peu près tout. « Il paraît qu\'il y a de la lumière chez vous. Et des clients, j\'espère. »',
    choix: [{ texte: 'Acheter ses relevés', cout: { ferraille: 12 }, gain: { donnees: 3 }, resultat: 'Trois mémoires, presque pas rayées. Il recompte sa ferraille deux fois devant vous.' },
      { texte: 'Lui vendre des échantillons', cout: { echantillons: 5 }, gain: { ferraille: 26 }, resultat: 'Il demande pas d\'où ça vient. Il demande s\'il y en a d\'autres.' },
      { texte: 'Le laisser repartir', resultat: 'Il fait un tour du rocher pour voir, et il repart.' }] },
  { id: 'refugies', titre: 'Des réfugiés', vaisseau: 'cargo', min: 0.12, boucle: [0, 3],
    texte: 'Trente personnes dans la soute d\'un cargo, avec deux jours d\'air devant elles. Elles veulent pas rester. Juste remplir les réservoirs et repartir.',
    choix: [{ texte: 'Remplir leurs réservoirs', cout: { ferraille: 18 }, gain: { noyaux: 1 }, resultat: 'Ils vous laissent leur noyau de secours. C\'était le seul. « Prenez-le, ça nous fait plaisir. »' },
      { texte: 'Échanger de l\'air contre leurs cartes', gain: { donnees: 4 }, resultat: 'Ce sont de bonnes cartes. Ils sont repartis avant qu\'on ait fini de les regarder.' },
      { texte: 'Leur indiquer un autre port', resultat: 'Il n\'y en a pas d\'autre dans le coin, et ils le savent. Ils disent merci quand même.' }] },
  { id: 'contrat-labo', titre: 'Un contrat du laboratoire Oriel', vaisseau: 'patrouille', min: 0.18, boucle: [0, 2],
    texte: '« Il nous faut douze échantillons vivants, et on paie avec un noyau. On vous demande pas ce que vous avez sous ce caillou, alors nous demandez pas ce qu\'on en fait. » Ils ne sont pas pressés.',
    choix: [{ texte: 'Livrer les échantillons', cout: { echantillons: 12 }, gain: { noyaux: 1, donnees: 2 }, resultat: 'Les caisses partent fermées à clé. Il y en a une qui bougeait.' },
      { texte: 'Refuser le contrat', resultat: 'Ils notent votre réponse. Et aussi la lumière dans la faille, et l\'heure.' }] },
  { id: 'ferrailleurs', titre: 'Des ferrailleurs', vaisseau: 'cargo', min: 0.1, boucle: [0, 3],
    texte: 'Ils remorquent une moitié de frégate et ils n\'ont plus de place pour l\'autre. Ils la vendent pas cher.',
    choix: [{ texte: 'Prendre le lot', cout: { donnees: 2 }, gain: { ferraille: 34 }, resultat: 'C\'est du bon acier. Il y a des traces de griffes dessus, mais ça se voit à peine.' },
      { texte: 'Ne garder que le minerai', cout: { ferraille: 10 }, gain: { minerai: 20 }, resultat: 'Le blindage était doublé. Ils s\'en étaient pas rendu compte.' },
      { texte: 'Passer votre tour', resultat: 'Ils trouveront bien quelqu\'un d\'autre.' }] },
  { id: 'pelerins', titre: 'Des pèlerins', vaisseau: 'navette', min: 0.3, boucle: [0, 1],
    texte: 'Des gens sont venus voir la lumière. Ils ont besoin de rien. Ils se sont assis devant la faille, et depuis ils respirent tous en même temps.',
    choix: [{ texte: 'Les laisser approcher de la porte', gain: { donnees: 5 }, resultat: 'Il y en a un qui parle en dormant. Il a récité des coordonnées toute la nuit. On a vérifié, elles sont bonnes.' },
      { texte: 'Les raccompagner à leur navette', gain: { ferraille: 8 }, resultat: 'Ils ont laissé un cadeau. « Trois coups, une pause », a dit l\'un d\'eux en partant. Vous lui en aviez pas parlé.' }] },
  { id: 'inspecteur', titre: 'Un contrôleur de la Régie', vaisseau: 'patrouille', min: 0.35, boucle: [0, 2],
    texte: 'Il a un uniforme tout propre et une mallette. « Votre station n\'a pas de réacteur déclaré, et on voit sa lumière de trois systèmes. Mes chefs m\'ont dit de laisser tomber. Du coup, je suis venu voir. »',
    choix: [{ texte: 'Montrer un faux réacteur', cout: { minerai: 15 }, gain: { donnees: 6 }, resultat: 'Il le trouve très bien, votre réacteur. Il signe. Il oublie une mémoire sur la table, et il l\'oublie lentement, pour que vous le voyiez.' },
      { texte: 'Payer', cout: { ferraille: 25 }, gain: { noyaux: 1 }, resultat: 'Il a compris tout de suite. Il avait même un noyau en trop, c\'est dire.' },
      { texte: 'Ne pas répondre', resultat: 'Il est reparti. Il reviendra peut-être. La Régie perd beaucoup de contrôleurs, en ce moment.' }] },
  { id: 'barre', titre: 'Une barre est tombée', vaisseau: null, une: true, min: 0.1, boucle: [0, 0],
    texte: 'Une des barres de la porte est tombée par terre. Elle est pas cassée, elle a été poussée. Il y a des noms gravés à l\'intérieur, à la main, et une date : il y a soixante ans.',
    choix: [{ texte: 'Relever les noms', gain: { donnees: 4 }, resultat: 'Il y a quarante noms. Les Archives n\'en connaissent qu\'un : celui du capitaine de la base.' },
      { texte: 'La faire fondre', gain: { ferraille: 30 }, resultat: 'C\'est du bon métal. Il a fallu le passer trois fois au four, il voulait pas chauffer.' }] },
  { id: 'veines', titre: 'Des veines dans la roche', vaisseau: null, une: true, min: 0, boucle: [1, 1],
    texte: 'Elles ont poussé cette nuit, sous la terrasse. Quand on les coupe, elles repoussent. Et quand on les branche, ça fait du courant.',
    choix: [{ texte: 'Les brancher', gain: { noyaux: 2 }, resultat: 'Deux noyaux pleins en une heure. Toutes les lampes ont changé de couleur un instant, et puis c\'est revenu.' },
      { texte: 'Les prélever', gain: { echantillons: 14 }, resultat: 'Hesse est ravie. Elle ne dort plus beaucoup, d\'ailleurs.' }] },
  { id: 'chant', titre: 'Quelqu\'un chante', vaisseau: null, une: true, min: 0, boucle: [2, 2],
    texte: 'Il y a une berceuse qui passe sur la fréquence d\'urgence, et elle vient de la faille. Kael la connaît par cœur. Tous les enfants du comptoir aussi, depuis ce matin.',
    choix: [{ texte: 'Écouter jusqu\'au bout', gain: { donnees: 12 }, resultat: 'À la fin, elle dit un prénom. C\'est le vôtre, pas celui de Kael.' },
      { texte: 'Couper la fréquence', gain: { minerai: 20 }, resultat: 'Ça s\'arrête. Une minute après, ce sont les machines qui font le même air.' }] },
  { id: 'muets', titre: 'Un convoi silencieux', vaisseau: 'cargo', min: 0, boucle: [2, 3],
    texte: 'Un cargo se pose sans prévenir. Ses soutes sont pleines et bien rangées. À bord il n\'y a personne, juste une espèce de couche tiède sur le sol des couloirs.',
    choix: [{ texte: 'Décharger la cargaison', gain: { ferraille: 40, minerai: 25 }, resultat: 'Il y avait votre nom sur toutes les caisses, écrit à la main.' },
      { texte: 'Brûler les couloirs d\'abord', cout: { carburant: 1 }, gain: { echantillons: 12, ferraille: 20 }, resultat: 'La cendre est partie vers la faille. Il n\'y a pourtant pas de vent ici.' }] },
  { id: 'garde', titre: 'Le dernier garde', vaisseau: 'patrouille', une: true, min: 0, boucle: [3, 3],
    texte: 'C\'est un vieux monsieur avec un uniforme de la Régie, comme on en portait il y a soixante ans. « On était quarante ici. Trente-neuf sont morts. On le gardait pas pour l\'étudier, vous savez. On l\'empêchait de sortir. Refermez, tant que vous pouvez encore. »',
    choix: [{ texte: 'L\'écouter', gain: { noyaux: 2, donnees: 10 }, resultat: 'Il vous donne les clés des anneaux, et la date où ça a commencé. La porte, il ne veut pas la voir.' },
      { texte: 'Le conduire à la porte', gain: { noyaux: 3 }, resultat: 'Il est resté longtemps devant. Le matin, il n\'y avait plus que son uniforme, bien plié.' }] },
  { id: 'ambassade', titre: 'Un nid demande un quai', vaisseau: null, une: true, min: 0, boucle: [3, 3],
    texte: 'Il s\'est posé au bord du rocher, tout doucement. Il attaque personne. Il est tourné vers la faille et il bouge plus. Il y en a d\'autres qui arrivent.',
    choix: [{ texte: 'Le laisser là', gain: { echantillons: 24 }, resultat: 'Il est reparti en laissant une vieille peau derrière lui.' },
      { texte: 'Le raser', cout: { ferraille: 20 }, gain: { noyaux: 2 }, resultat: 'Il s\'est même pas défendu. Dans la faille, ça a arrêté de battre pendant une seconde.' }] },
];

export const TEXTES_COMPTOIR = {
  frequentation: 'Fréquentation',
  paliers: ['Presque personne', 'Quelques habitués', 'Du passage', 'Un vrai port', 'On fait la queue'],
  grandit: 'Plus vous construisez et plus vous ramenez de gens, plus il y a de passage.',
  attend: 'Prenez votre temps, ils attendront.',
  recu: 'Reçu',
  choisir: 'Choisir',
  journal: '{titre} : {resultat}',
};
