// Rencontres : ce que deviennent les gens croisés dans l'espace, une fois rentré à la base.
//
// Un choix de data/equipages.js (ou d'ici) porte un lien 'sujet:réponse' ; la partie s'en souvient
// (src/comptoir.js, etat.comptoir.liens). RENCONTRES : des visites, au format de data/comptoir.js, avec
//   si : [liens] tous nécessaires ; sauf : [sujets ou liens] qui l'empêchent ; apres : sorties à laisser passer (0 : dès ce retour) ;
//   qui : le visage (assets/visages/<qui>.webp) ; choix[].lien : ce que la réponse entraîne.
// Elles passent avant les visites ordinaires, une seule fois, et attendent qu'on leur réponde.
// Fil commun : tous ceux qu'on fait venir le nourrissent. On ne le dit jamais ; Adé compte, c'est tout.

const V = (id, titre, vaisseau, qui, si, texte, choix, plus = {}) => ({ id, titre, vaisseau, qui, si, texte, choix, une: true, min: 0, boucle: [0, 3], ...plus });

export const RENCONTRES = [
  // --- La Tardive
  V('r-tardive', 'La Tardive demande un quai', 'navette', 'seraphin', ['seraphin:venir'],
    'Séraphin regarde les grues, les anneaux, la faille. Il finit par la faille. « Tu ne m\'avais pas dit qu\'elle respirait. Bon. Combien, le quai ? »',
    [{ texte: 'Lui aménager un quai', cout: { minerai: 10 }, gain: { ferraille: 32 }, lien: 'tardive:quai', resultat: 'Trois mois payés d\'avance. Basile a repeint la porte, et posé un deuxième verrou.' },
      { texte: 'Lui donner le quai', gain: { donnees: 3 }, lien: 'tardive:quai', resultat: '« Gratuit ? Alors ça va me coûter cher. » Il laisse ses cartes en caution.' },
      { texte: 'Lui dire de repartir', gain: { ferraille: 10 }, resultat: 'Il compte ses caisses, vous serre la main, et vous en laisse une. « Tu es plus honnête que moi. »' }]),
  V('r-lampe', 'Le client de Séraphin', null, 'seraphin', ['tardive:quai'],
    '« Il est revenu. Celui de la résine. Il ne marche plus très droit, mais il a de quoi payer. Il veut une lampe qui clignote. Je lui dis quoi ? »',
    [{ texte: 'Lui en vendre une', gain: { ferraille: 24, echantillons: 4 }, resultat: 'Il l\'a allumée. Trois éclats, une pause. Il est resté devant la faille à lui montrer, comme on montre un dessin.' },
      { texte: 'Fermer l\'étal pour la nuit', cout: { ferraille: 8 }, gain: { donnees: 5 }, resultat: 'Il a attendu jusqu\'au matin, debout. Basile a tout noté : à chaque battement, il levait la tête.' },
      { texte: 'Le faire raccompagner', resultat: 'Il est reparti à pied. Par le sas. Séraphin a rangé toutes ses lampes.' }], { apres: 3 }),

  // --- Le Quatrième Enfant
  V('r-familles', 'Le Quatrième Enfant est à quai', 'cargo', 'ade', ['ade:oui'],
    'Trente et une personnes sur la passerelle, dont onze enfants qui montrent la faille du doigt. Adé ne regarde que vous. « Vous aviez dit que c\'était sûr. Où est-ce qu\'on dort ? »',
    [{ texte: 'Rouvrir les quartiers des gardes', cout: { minerai: 12 }, gain: { noyaux: 1 }, lien: 'familles:ici', resultat: 'Quarante couchettes, soixante ans de poussière. Les petits ont choisi celles du haut.' },
      { texte: 'Les loger contre la faille', gain: { donnees: 6 }, lien: 'familles:faille', resultat: 'Il y fait chaud, sans qu\'on chauffe. Ils ont dormi tout de suite. Tous. En même temps.' },
      { texte: 'Leur payer la route jusqu\'ailleurs', cout: { ferraille: 18 }, gain: { donnees: 2 }, lien: 'familles:parties', resultat: '« Ailleurs », répète Adé. Elle prend les réservoirs. Elle ne demande pas pourquoi vous avez changé d\'avis.' }]),
  V('r-dessins', 'Des dessins sur la roche', null, 'lise', ['familles:ici'],
    'Lise a une boîte de craies à la main. « Onze enfants, onze dessins, tous faits cette nuit. C\'est la même chose, sous onze angles. Personne ne leur a montré ce qu\'il y a derrière la porte. Personne ne l\'a vu, d\'ailleurs. N\'est-ce pas ? »',
    [{ texte: 'Garder les dessins', gain: { donnees: 8 }, resultat: 'Mis bout à bout, ils font un plan. Il manque un morceau au milieu. Les enfants disent qu\'il n\'est pas fini.' },
      { texte: 'Tout effacer', gain: { echantillons: 6 }, resultat: 'L\'éponge est revenue rouge. Le lendemain, les craies avaient disparu, et le mur aussi était propre. Il l\'était trop.' }], { apres: 3 }),
  V('r-compte', 'Adé compte', null, 'ade', ['familles:faille'],
    '« Je compte matin et soir. Trente et un, depuis Orvane. » Elle tient la liste à deux mains. « Ce matin, trente-deux. J\'ai recompté. Ils sont tous de chez nous. Je les connais tous. »',
    [{ texte: 'Les éloigner de la faille', cout: { minerai: 14 }, gain: { noyaux: 1 }, lien: 'familles:ici', resultat: 'Dans les quartiers des gardes, le compte est bon. Personne n\'a demandé qui manquait.' },
      { texte: 'Compter avec elle', gain: { donnees: 7 }, resultat: 'Trente-deux. Le dernier a souri, a dit son nom, et tout le monde s\'en est souvenu.' }], { apres: 2 }),
  V('r-large', 'Une caisse, lâchée de loin', null, 'ade', ['ade:non'],
    'Le Quatrième Enfant est passé au large, comme promis. Un message d\'Adé, attaché à la caisse : « Deux autres convois avaient posé la même question. Quelqu\'un leur a répondu oui. On n\'arrive plus à les joindre. Merci encore. »',
    [{ texte: 'Ouvrir la caisse', gain: { ferraille: 18, minerai: 10 }, resultat: 'De la tôle, pliée avec soin, et un dessin d\'enfant : votre rocher, barré d\'un trait.' },
      { texte: 'Chercher les deux convois', gain: { donnees: 6 }, resultat: 'Leurs balises répondent. Elles viennent d\'ici, de sous la roche, et elles sont à l\'heure.' }], { apres: 2 }),
  V('r-tomas', 'Tomas va mieux', 'navette', 'tomas', ['tomas:repond'],
    'Il est venu seul, il a bonne mine, et il a marché droit vers la faille avant de se souvenir de vous. « Il voulait que je vous remercie. C\'est vous qui m\'avez dit de répondre. Il m\'a appris à compter plus loin que trois. »',
    [{ texte: 'Lui demander jusqu\'où', gain: { donnees: 9 }, resultat: '« Jusqu\'à cinq. » Il attend. « Il y a cinq verrous, non ? »' },
      { texte: 'Le renvoyer à Lise', cout: { ferraille: 6 }, gain: { echantillons: 8 }, resultat: 'Cinquante-deux battements. Elle a posé l\'oreille contre la roche, par curiosité. Cinquante-deux.' }], { apres: 2 }),

  // --- La Constance
  V('r-corvin', 'La Constance se présente', 'patrouille', 'corvin', ['corvin:vrai'],
    '« Station civile, amicale. C\'est ce que j\'ai écrit. » Corvin a gardé son arme au râtelier, pour une fois. « Il y a neuf ans, nous avons ouvert trop tard. J\'aimerais voir ce que vous gardez. Officiellement, je visite vos quais. »',
    [{ texte: 'Lui montrer la porte', gain: { noyaux: 1, donnees: 4 }, lien: 'corvin:sait', resultat: 'Il est resté une minute exactement. En repartant, il a salué. Ce n\'est pas vous qu\'il saluait.' },
      { texte: 'Lui montrer les quais', gain: { ferraille: 20 }, resultat: 'Il admire les grues, longtemps, avec politesse. Puis il laisse une caisse de munitions que vous n\'aviez pas demandée.' }], { apres: 2 }),
  V('r-ordre', 'Corvin a reçu un ordre', 'patrouille', 'corvin', ['corvin:sait'],
    '« Tir de saturation sur votre faille, au lever du quart. L\'ordre vient de l\'amirauté, tampon de la Régie. J\'ai demandé qu\'on me le répète. On me l\'a répété. Le temps d\'une liaison perdue, c\'est tout ce que je peux vous offrir. »',
    [{ texte: 'Tirez.', gain: { minerai: 40 }, resultat: 'Il a tiré. La roche a fondu, le battement s\'est arrêté ; puis il a repris, plus fort, et bien nourri. Corvin n\'a rien dit. Il a rangé la clé.' },
      { texte: 'Perdez la liaison.', gain: { donnees: 8, noyaux: 1 }, resultat: '« La liaison est très mauvaise, par ici. » Il a coupé lui-même. La Constance ne figure plus sur aucune liste.' }], { apres: 4 }),
  V('r-mirek', 'Mirek, hors service', 'navette', 'mirek', ['corvin:faux'],
    '« Le lieutenant sait que tu as menti. Il l\'a noté proprement. » Elle pose un sac sur la table. « Moi, j\'ai vu ta tête, et tu transpirais. Tu avais peur pour quelqu\'un. Alors voilà des filtres propres, et je ne suis jamais venue. »',
    [{ texte: 'Lui payer les filtres', cout: { ferraille: 10 }, gain: { noyaux: 1 }, resultat: 'Au fond du sac, un noyau de réserve de la patrouille. Elle ne vous a jamais vu.' },
      { texte: 'Lui dire la vérité', gain: { donnees: 5 }, lien: 'corvin:sait', resultat: '« … Je vais devoir lui en parler. » Elle a regardé la porte. « Non. C\'est lui qui viendra m\'en parler. »' }], { apres: 2 }),

  // --- Le Long Sommeil
  V('r-yse', 'Ysé, caisson 118', 'navette', 'yse', ['sommeil:reveil'],
    'Elle a appris à piloter en douze jours, avec une machine pour professeur. Derrière elle, un caisson qui fume encore. « C\'est la deuxième. Elle s\'appelle Ombeline. L\'Intendant dit qu\'elle a le droit de choisir où se réveiller. J\'ai pensé à un endroit où il y a du bruit. »',
    [{ texte: 'Réveiller Ombeline ici', cout: { minerai: 8 }, gain: { noyaux: 1, donnees: 2 }, resultat: 'Elle a ouvert les yeux, écouté, et demandé qui frappait. Personne ne frappait. Pas encore.' },
      { texte: 'La laisser choisir plus tard', gain: { donnees: 4 }, resultat: 'Ysé repart avec elle. Elle lui raconte la journée. Il s\'est passé quelque chose, pour une fois.' }], { apres: 2 }),
  V('r-intendant', 'L\'Intendant transmet', null, 'intendant', ['sommeil:dormir'],
    '« Bonjour. Je conserve votre avis, avec la date. Je dois signaler un écart : quatre cent onze passagers endormis. Hier, quatre cent douze. Je n\'en ai réveillé aucun. Le caisson est vide, propre, et fermé de l\'intérieur. Avez-vous reçu quelqu\'un ? »',
    [{ texte: '« Non. »', gain: { ferraille: 22 }, resultat: '« Merci. Je le note. » Il envoie de quoi vous dédommager du dérangement. Derrière vous, quelqu\'un éternue.' },
      { texte: 'Faire l\'appel, ici', gain: { donnees: 7 }, resultat: 'Tout le monde répond. Un peu plus de monde que prévu.' }], { apres: 3 }),

  // --- La Cadence
  V('r-cadence', 'La Cadence est arrivée', 'cargo', 'oriane', ['oriane:venir'],
    'Soixante pèlerins descendent sans un mot et s\'arrêtent tous à la même distance de la porte. Oriane vous prend la main. La sienne bat. « Nous ne demandons rien. Nous voudrions seulement être assis là, quand il aura fini. »',
    [{ texte: 'Les laisser veiller', gain: { echantillons: 12 }, lien: 'cadence:veille', resultat: 'Ils ne mangent presque pas. Ils n\'ont pas froid. Le soir, ils respirent ensemble, et les lampes suivent.' },
      { texte: 'Les tenir aux quais', cout: { ferraille: 12 }, gain: { donnees: 7 }, resultat: 'Ils obéissent. Au matin, ils sont tous à un pas de plus. Personne ne les a vus le faire.' },
      { texte: 'Revenir sur votre parole', gain: { ferraille: 14 }, resultat: 'Elle n\'est pas déçue. « Il est patient. Vous le savez mieux que moi : c\'est vous qui l\'élevez. »' }]),
  V('r-distance', 'Des lumières à distance', null, 'oriane', ['oriane:loin'],
    'La Cadence n\'est pas venue. Elle s\'est arrêtée, juste avant vos balises, et elle n\'est pas seule : une dizaine de feux, en cercle parfait autour du rocher. Ils clignotent. « Nous tenons parole », dit la radio.',
    [{ texte: 'Les laisser là', gain: { donnees: 8 }, resultat: 'À chaque retour, le cercle compte un feu de plus. Il ne s\'est pas rapproché d\'un mètre.' },
      { texte: 'Brouiller leurs feux', cout: { donnees: 2 }, gain: { noyaux: 1 }, resultat: 'Le noir, une heure. Puis la faille a clignoté à leur place, et ils ont repris le rythme.' }], { apres: 2 }),
  V('r-anselme', 'Anselme a fini d\'écouter', null, 'anselme', ['cadence:veille'],
    'Il est assis contre la porte, la mauvaise main à plat sur le métal. De l\'autre côté, quelque chose appuie aussi, exactement au même endroit. « N\'aie pas peur. On compare nos mains. La sienne est encore plus petite que la mienne. »',
    [{ texte: 'L\'emmener de force', cout: { ferraille: 10 }, gain: { echantillons: 16 }, resultat: 'La main est restée. Lui est venu sans discuter. Il sourit beaucoup, maintenant.' },
      { texte: 'Demander « encore ? »', gain: { donnees: 12 }, resultat: '« Il grandit la nuit, quand vous êtes sorti. Il s\'ennuie. » Il a noté les tailles, avec les dates. Vous connaissez les dates : ce sont vos départs.' }], { apres: 4 }),
];

export const TEXTES_RENCONTRES = {
  arrive: 'À la base : {nom}.',
};
