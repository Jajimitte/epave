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
    'Séraphin regarde les grues, puis les anneaux, et il s\'arrête sur la faille. « Attends, elle bouge, là. Tu m\'avais pas dit qu\'elle bougeait. Bon. C\'est combien, le quai ? »',
    [{ texte: 'Lui aménager un quai', cout: { minerai: 10 }, gain: { ferraille: 32 }, lien: 'tardive:quai', resultat: 'Il a payé trois mois d\'avance. Basile a repeint la porte et mis un deuxième verrou.' },
      { texte: 'Lui donner le quai', gain: { donnees: 3 }, lien: 'tardive:quai', resultat: '« Gratuit ? Aïe. C\'est ça qui coûte le plus cher. » Il vous laisse ses cartes, pour pas vous devoir un service.' },
      { texte: 'Lui dire de repartir', gain: { ferraille: 10 }, resultat: 'Il refait ses caisses, vous serre la main et vous en laisse une. « Merci d\'être franc. Moi je t\'aurais pris l\'argent. »' }]),
  V('r-lampe', 'Le client de Séraphin', null, 'seraphin', ['tardive:quai'],
    '« Il est revenu, le type à la résine. Il marche plus très droit, mais il a de quoi payer. Il veut une lampe qui clignote. Je fais quoi ? »',
    [{ texte: 'Lui en vendre une', gain: { ferraille: 24, echantillons: 4 }, resultat: 'Il l\'a allumée tout de suite. Trois coups, une pause. Il est resté devant la faille à lui montrer la lampe, comme un gamin.' },
      { texte: 'Fermer l\'étal pour la nuit', cout: { ferraille: 8 }, gain: { donnees: 5 }, resultat: 'Il a attendu debout jusqu\'au matin. Basile dit qu\'il levait la tête à chaque fois que ça battait.' },
      { texte: 'Le faire raccompagner', resultat: 'Il est reparti à pied, par le sas. Séraphin a rangé toutes ses lampes.' }], { apres: 3 }),

  // --- Le Quatrième Enfant
  V('r-familles', 'Le Quatrième Enfant est à quai', 'cargo', 'ade', ['ade:oui'],
    'Ils sont trente et un sur la passerelle, avec onze enfants qui montrent la faille du doigt. Adé a l\'air crevée. « Bon, on est là. Vous aviez dit que c\'était sûr. On dort où ? »',
    [{ texte: 'Rouvrir les quartiers des gardes', cout: { minerai: 12 }, gain: { noyaux: 1 }, lien: 'familles:ici', resultat: 'Il y a quarante lits et soixante ans de poussière. Les petits ont pris tous ceux du haut.' },
      { texte: 'Les loger contre la faille', gain: { donnees: 6 }, lien: 'familles:faille', resultat: 'Il y fait bon, et pourtant c\'est pas chauffé. Ils se sont tous endormis d\'un coup. Exactement en même temps.' },
      { texte: 'Leur payer la route jusqu\'ailleurs', cout: { ferraille: 18 }, gain: { donnees: 2 }, lien: 'familles:parties', resultat: '« Ailleurs. D\'accord. » Adé prend les réservoirs. Elle vous demande pas pourquoi vous avez changé d\'avis.' }]),
  V('r-dessins', 'Des dessins sur la roche', null, 'lise', ['familles:ici'],
    'Lise a ramassé toutes les craies. « Les enfants ont dessiné cette nuit. Onze dessins, et c\'est tous le même truc, vu de onze côtés. Ça ressemble à ce que vous avez derrière votre porte ? Parce que moi, on m\'a dit que personne l\'avait vu. »',
    [{ texte: 'Garder les dessins', gain: { donnees: 8 }, resultat: 'En les mettant côte à côte, ça fait un plan. Il manque le milieu. Les enfants disent qu\'ils le feront quand ce sera fini.' },
      { texte: 'Tout effacer', gain: { echantillons: 6 }, resultat: 'L\'éponge est devenue rouge. Le lendemain les craies avaient disparu, et le mur était comme neuf.' }], { apres: 3 }),
  V('r-compte', 'Adé compte', null, 'ade', ['familles:faille'],
    '« Je compte tous les matins, vous savez. On est trente et un depuis Orvane. Ce matin, j\'en trouve trente-deux. J\'ai recompté, et je les connais tous. Il y en a pas un de trop. Mais ils sont trente-deux. »',
    [{ texte: 'Les éloigner de la faille', cout: { minerai: 14 }, gain: { noyaux: 1 }, lien: 'familles:ici', resultat: 'Dans les quartiers des gardes, ils sont de nouveau trente et un. Personne a demandé qui manquait.' },
      { texte: 'Compter avec elle', gain: { donnees: 7 }, resultat: 'Trente-deux. Le dernier a souri et il a dit son prénom, et là tout le monde s\'est souvenu de lui.' }], { apres: 2 }),
  V('r-large', 'Une caisse, lâchée de loin', null, 'ade', ['ade:non'],
    'Le Quatrième Enfant est passé au large, comme prévu. Ils ont lâché une caisse avec un mot d\'Adé : « Deux autres convois voulaient venir aussi. Quelqu\'un leur a dit que c\'était sûr. On arrive plus à les joindre. Merci encore. »',
    [{ texte: 'Ouvrir la caisse', gain: { ferraille: 18, minerai: 10 }, resultat: 'Il y a de la tôle bien pliée, et un dessin d\'enfant : votre rocher, avec une grande croix dessus.' },
      { texte: 'Chercher les deux convois', gain: { donnees: 6 }, resultat: 'On capte encore leurs balises. Elles sont ici, sous la roche.' }], { apres: 2 }),
  V('r-tomas', 'Tomas va mieux', 'navette', 'tomas', ['tomas:repond'],
    'Il est venu tout seul, et il a très bonne mine. Il est allé droit vers la faille, et après il s\'est rappelé que vous étiez là. « Il voulait que je vous dise merci. Maintenant il m\'apprend à compter plus loin. »',
    [{ texte: 'Lui demander jusqu\'où', gain: { donnees: 9 }, resultat: '« Jusqu\'à cinq. » Il réfléchit. « C\'est le nombre de verrous, non ? »' },
      { texte: 'Le renvoyer à Lise', cout: { ferraille: 6 }, gain: { echantillons: 8 }, resultat: 'Son cœur est toujours à cinquante-deux. Lise a collé son oreille contre la roche, pour voir. Cinquante-deux aussi.' }], { apres: 2 }),

  // --- La Constance
  V('r-corvin', 'La Constance se présente', 'patrouille', 'corvin', ['corvin:vrai'],
    '« J\'ai écrit "station civile, amicale", comme promis. » Corvin a laissé son arme à bord. « Il y a neuf ans, on a compris trop tard ce qu\'on avait en face. Je voudrais voir ce que vous gardez ici. Officiellement, je visite les quais. »',
    [{ texte: 'Lui montrer la porte', gain: { noyaux: 1, donnees: 4 }, lien: 'corvin:sait', resultat: 'Il est resté une minute devant, sans rien dire. En partant il a fait le salut militaire. Pas à vous. À la porte.' },
      { texte: 'Lui montrer les quais', gain: { ferraille: 20 }, resultat: 'Il regarde les grues un bon moment, très poliment. En partant il laisse une caisse de munitions. Vous n\'aviez rien demandé.' }], { apres: 2 }),
  V('r-ordre', 'Corvin a reçu un ordre', 'patrouille', 'corvin', ['corvin:sait'],
    '« On m\'ordonne de tirer sur votre faille demain matin. Ça vient d\'en haut, avec le tampon de la Régie. Je me suis fait répéter l\'ordre. Tout ce que je peux faire, c\'est avoir une panne de radio. Dites-moi. »',
    [{ texte: 'Tirez.', gain: { minerai: 40 }, resultat: 'Il a tiré. La roche a fondu et ça s\'est arrêté de battre. Et puis c\'est reparti, plus fort. Corvin n\'a rien dit. Il a rangé sa clé de tir.' },
      { texte: 'Perdez la liaison.', gain: { donnees: 8, noyaux: 1 }, resultat: '« Je vous entends très mal, là. » Et il a coupé la radio. Depuis, son vaisseau n\'est plus sur aucune liste.' }], { apres: 4 }),
  V('r-mirek', 'Mirek, hors service', 'navette', 'mirek', ['corvin:faux'],
    '« Le lieutenant sait que t\'as menti, il l\'a écrit dans son rapport. » Elle pose un sac sur la table. « Moi j\'ai bien vu que t\'avais peur, et c\'était pas pour toi. Alors voilà des filtres propres. Et je suis jamais venue. »',
    [{ texte: 'Lui payer les filtres', cout: { ferraille: 10 }, gain: { noyaux: 1 }, resultat: 'Au fond du sac, il y a aussi un noyau de la patrouille. Elle a dû se tromper.' },
      { texte: 'Lui dire la vérité', gain: { donnees: 5 }, lien: 'corvin:sait', resultat: '« … Il va falloir que je lui en parle. » Elle regarde la porte. « Non. Il viendra m\'en parler tout seul. »' }], { apres: 2 }),

  // --- Le Long Sommeil
  V('r-yse', 'Ysé, caisson 118', 'navette', 'yse', ['sommeil:reveil'],
    'Elle a appris à piloter en douze jours, avec l\'Intendant comme prof. Elle a amené un caisson, encore tout froid. « C\'est la deuxième ! Elle s\'appelle Ombeline. Je me suis dit qu\'elle préférerait se réveiller dans un endroit avec des gens. »',
    [{ texte: 'Réveiller Ombeline ici', cout: { minerai: 8 }, gain: { noyaux: 1, donnees: 2 }, resultat: 'Elle a ouvert les yeux et elle a demandé qui frappait à la porte. Personne n\'avait frappé.' },
      { texte: 'La laisser choisir plus tard', gain: { donnees: 4 }, resultat: 'Ysé repart avec elle. Cette fois elle a vraiment une journée à lui raconter.' }], { apres: 2 }),
  V('r-intendant', 'L\'Intendant transmet', null, 'intendant', ['sommeil:dormir'],
    '« Bonjour. Je vous appelle pour un problème de compte. Hier, j\'avais quatre cent douze passagers. Aujourd\'hui, quatre cent onze. Je n\'ai réveillé personne. Le caisson est vide, et il est fermé de l\'intérieur. Est-ce que vous auriez quelqu\'un de nouveau chez vous ? »',
    [{ texte: '« Non. »', gain: { ferraille: 22 }, resultat: '« Merci, je le note. » Il vous envoie un peu de ferraille pour le dérangement. Derrière vous, quelqu\'un éternue.' },
      { texte: 'Faire l\'appel, ici', gain: { donnees: 7 }, resultat: 'Tout le monde a répondu. Il y a une voix de plus que prévu.' }], { apres: 3 }),

  // --- La Cadence
  V('r-cadence', 'La Cadence est arrivée', 'cargo', 'oriane', ['oriane:venir'],
    'Ils sont soixante. Ils descendent sans parler, et ils s\'arrêtent tous à la même distance de la porte. Oriane vous prend la main. « On veut juste s\'asseoir là et attendre avec lui. On gênera pas. »',
    [{ texte: 'Les laisser veiller', gain: { echantillons: 12 }, lien: 'cadence:veille', resultat: 'Ils mangent presque rien, et ils ont jamais froid. Le soir ils respirent tous ensemble, et les lampes font pareil.' },
      { texte: 'Les tenir aux quais', cout: { ferraille: 12 }, gain: { donnees: 7 }, resultat: 'Ils ont dit d\'accord. Le lendemain matin ils avaient tous avancé d\'un pas. Personne les a vus bouger.' },
      { texte: 'Revenir sur votre parole', gain: { ferraille: 14 }, resultat: 'Elle est même pas fâchée. « C\'est pas grave, il a le temps. Et puis c\'est vous qui vous en occupez, pas nous. »' }]),
  V('r-distance', 'Des lumières à distance', null, 'oriane', ['oriane:loin'],
    'La Cadence s\'est arrêtée juste avant vos balises. Elle est pas seule, il y a une dizaine de vaisseaux en cercle autour du rocher. Leurs lampes clignotent. « On a dit qu\'on s\'approcherait pas », dit la radio.',
    [{ texte: 'Les laisser là', gain: { donnees: 8 }, resultat: 'À chaque fois que vous rentrez, il y en a un de plus. Mais ils ont pas avancé d\'un mètre.' },
      { texte: 'Brouiller leurs feux', cout: { donnees: 2 }, gain: { noyaux: 1 }, resultat: 'Ils se sont éteints pendant une heure. Après c\'est la faille qui s\'est mise à clignoter, et ils ont repris.' }], { apres: 2 }),
  V('r-anselme', 'Anselme a fini d\'écouter', null, 'anselme', ['cadence:veille'],
    'Il est assis contre la porte, sa mauvaise main posée dessus. De l\'autre côté, quelque chose appuie au même endroit. « T\'inquiète pas. On compare nos mains. La sienne est plus petite que la mienne. Pour l\'instant. »',
    [{ texte: 'L\'emmener de force', cout: { ferraille: 10 }, gain: { echantillons: 16 }, resultat: 'La main est restée collée à la porte. Lui, il est venu sans discuter. Il sourit tout le temps, maintenant.' },
      { texte: 'Demander « encore ? »', gain: { donnees: 12 }, resultat: '« Il grandit quand vous êtes pas là. Je crois qu\'il s\'ennuie. » Il a noté la taille à chaque fois, avec la date. Ce sont les dates de vos départs.' }], { apres: 4 }),
];

export const TEXTES_RENCONTRES = {
  arrive: 'À la base : {nom}.',
};
