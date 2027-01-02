// Vaisseaux habités : les équipages qu'on croise, ce qu'ils disent et ce qu'ils échangent.
// Modèles 3D : art/blender/decor/equipage.py (eq_<id> et et_<id>).
//
// STATIONS : pareil, pour les stations (rang + STATION dans p.equipage) ; habiteDe(rang) : l'un ou l'autre.
// EQUIPAGES : { id, nom, genre, approche (panneau), accueil: [qui, texte] (radio, au sas), salles }
//   salles : [{ t (sorte, src/visiereNiveau.js), l (largeur en cases), nom, gens: [ids de GENS] }],
//   dans l'ordre depuis le sas.
// GENS : { nom, role, debut (nœud), retour (nœud quand on l'a déjà écouté), n: { nœud: { texte, choix } } }
//   choix : { t: texte du bouton, vers: nœud (absent : la conversation finit),
//     cout / gain: { ferraille, echantillons, donnees, stimpak, batterie },
//     effet: { contamination: ±n, soin: part de la santé },
//     id: numéro (ne se fait qu'une fois), si: numéro déjà fait, sauf: numéro pas encore fait }
//   Les numéros sont uniques dans un vaisseau ; ils sont sauvegardés (k<numéro>) avec l'épave.
//     lien: 'sujet:réponse' : une réponse que la base n'oubliera pas (data/rencontres.js). On ne répond
//     qu'une fois par sujet, même en recroisant l'équipage dans une autre galaxie.
//   Un nœud « atelier: 'modules' | 'tourelles' | 'plein' » propose ce qu'on peut faire monter sur le vaisseau
//   (src/atelierStation.js) avant ses propres choix.
//   liens : { 'sujet:réponse' ou 'sujet': nœud } : par où commence la conversation si on a déjà répondu.

export const TEXTES_EQUIPAGES = {
  bouton: 'Monter à bord',
  aide: 'Des gens vivent ici. On peut leur parler, troquer, et revenir quand on veut.',
  connu: 'Déjà visité',
  verbe: 'Parler',
  objectif: 'Parler à l\'équipage · X pour rentrer au vaisseau',
  sortir: 'Rentrer au vaisseau ? Appuie encore sur X',
  sas: 'Rentrer au vaisseau',
  partir: 'S\'en aller',
  impossible: 'Il te manque : {quoi}',
  plein: 'Tu n\'as plus de place pour ça',
  cale: 'En cale',
  touches: [['Z Q S D', 'marcher'], ['Souris', 'regarder'], ['Clic ou E', 'parler'], ['X', 'rentrer au vaisseau'], ['Échap', 'rendre la souris']],
  noms: { ferraille: 'ferraille', echantillons: 'échantillons', donnees: 'données', stimpak: 'stimpak', batterie: 'batterie', minerai: 'minerai', carburant: 'carburant', noyaux: 'noyaux' },
  contamination: 'contamination',
  soin: 'soins',
  sansVue: 'À bord',
  rescape: 'Une trace de chaleur, tout au fond. Elle ne bouge pas comme les autres.',
  station: { rescape: 'De retour', signale: 'Balise reçue : {nom}, chantier naval. On peut y accoster.', piloter: 'Y aller', bouton: 'Accoster tout de suite', aide: 'Un chantier, une cantine, du monde. On peut y faire améliorer son vaisseau, et revenir quand on veut.', objectif: 'Faire un tour · X pour rentrer au vaisseau' },
  atelier: {
    niveau: '{nom}, niveau {n}', effet: '{nom} : {a} → {b}', plein: 'Faire le plein', dejaPlein: 'Tes réservoirs sont déjà pleins', autre: 'Autre chose',
    tout: 'Tout ce que je sais monter est déjà dessus. Tu voles avec ce qui se fait de mieux.', bourse: 'Cale et réserves',
  },
};

// Base du cou de chaque modèle (equipage.py l'affiche) ; les têtes sont stockées agrandies (textures plus fines).
export const AGRANDISSEMENT_TETE = 2.4;
export const COUS = {
  seraphin: [0.0, 1.4863, 0.0385], nour: [-0.0009, 1.3617, 0.0109], basile: [-0.0027, 1.5269, 0.0133], ade: [0.0, 1.4021, 0.0258], tomas: [0.0016, 1.5023, 0.0144], lise: [0.0008, 1.353, 0.0183], corvin: [0.0, 1.4982, 0.0133], mirek: [-0.0012, 1.3537, 0.0159], yse: [0.0, 1.2995, 0.0313], oriane: [0.0, 1.3419, 0.0714], anselme: [0.0015, 1.4952, 0.0124],
  garance: [-0.0017, 1.3517, 0.0232], lothar: [0.0, 1.4913, 0.0113], odile: [-0.0024, 1.3741, 0.033], rocher: [0.0, 1.3444, 0.0642], paul: [0.0016, 1.4418, 0.0087],
};

// Les stations : on y accoste, on s'y promène, on y fait travailler sur son vaisseau.
export const STATION = 90;
export const STATIONS = [
  {
    id: 'carene', nom: 'La Carène', genre: 'Chantier naval', station: true,
    approche: "Un chantier accroché à un rocher, des grues au bout des bras, des coques ouvertes sous les projecteurs. Un feu vert clignote devant un quai libre.",
    accueil: ['GARANCE', "Ici la Carène, quai trois. Coupe tes moteurs avant mes vitres, pas après. L'atelier est au bout de la coursive."],
    salles: [{ t: 'A', l: 3, nom: 'Hangar', gens: [] }, { t: 'M', l: 3, nom: 'Atelier', gens: ['garance'] }, { t: 'R', l: 2, nom: 'Armurerie', gens: ['lothar'] }, { t: 'Q', l: 3, nom: 'Cantine', gens: ['odile'] }],
  },
];
// Une épave sur trois garde quelqu'un, tant qu'il reste quelqu'un à trouver (src/rescapes.js).
export const RESCAPES = ['rocher', 'paul'];
export const habiteDe = (rang) => (rang >= STATION ? STATIONS[(rang - STATION) % STATIONS.length] : EQUIPAGES[rang % EQUIPAGES.length]);

export const EQUIPAGES = [
  {
    id: 'tardive', nom: 'La Tardive', genre: 'Comptoir nomade',
    approche: "Un vaisseau-comptoir rafistolé, couvert de lampes. Une voix fatiguée vous salue par radio et ouvre le sas, sans demander qui vous êtes.",
    accueil: ['SÉRAPHIN', "Entre, entre. Essuie tes bottes si tu y penses. Ici on achète, on vend, on ne demande pas d'où ça vient."],
    salles: [{ t: 'A', l: 3, nom: 'Comptoir', gens: ['seraphin', 'basile'] }, { t: 'M', l: 2, nom: 'Atelier', gens: ['nour'] }, { t: 'P', l: 2, nom: 'Passerelle', gens: [] }],
  },
  {
    id: 'quatrieme', nom: 'Le Quatrième Enfant', genre: 'Cargo de familles',
    approche: "Un vieux cargo de grain. Des couvertures pendent derrière les hublots, et quelqu'un a peint des étoiles d'enfant sur la coque.",
    accueil: ['ADÉ', "Ici Adé, capitaine. On a de la place pour une visite, pas pour des ennuis. Le sas est ouvert."],
    salles: [{ t: 'Q', l: 3, nom: 'Dortoir', gens: ['tomas'] }, { t: 'I', l: 2, nom: 'Infirmerie', gens: ['lise'] }, { t: 'P', l: 2, nom: 'Passerelle', gens: ['ade'] }],
  },
  {
    id: 'constance', nom: 'La Constance', genre: 'Patrouille du secteur',
    approche: "Une corvette grise, propre, les canons rentrés. Son projecteur vous suit pendant toute l'approche.",
    accueil: ['CORVIN', "Vaisseau non identifié, vous êtes arrimé à une patrouille du secteur. Montez. Gardez l'arme à l'épaule."],
    salles: [{ t: 'S2', l: 2, nom: 'Poste de garde', gens: ['mirek'] }, { t: 'R', l: 2, nom: 'Armurerie', gens: [] }, { t: 'P', l: 3, nom: 'Passerelle', gens: ['corvin'] }],
  },
  {
    id: 'sommeil', nom: 'Le Long Sommeil', genre: 'Transport de dormeurs',
    approche: "Un long transport sans fenêtres. Quatre cents caissons à bord, d'après sa balise. Une voix trop égale vous donne le numéro du sas.",
    accueil: ['L\'INTENDANT', "Bienvenue. Merci de ne pas élever la voix. Quatre cent douze passagers dorment. Un passager ne dort pas."],
    salles: [{ t: 'L', l: 3, nom: 'Salle des dormeurs', gens: ['intendant'] }, { t: 'I', l: 2, nom: 'Salle de réveil', gens: ['yse'] }, { t: 'P', l: 2, nom: 'Passerelle', gens: [] }],
  },
  {
    id: 'cadence', nom: 'La Cadence', genre: 'Navire de pèlerins',
    approche: "Un navire sans couleur. Son feu de position bat à un rythme que vous connaissez : trois éclats, une pause.",
    accueil: ['ORIANE', "On vous attendait. Pas vous, peut-être. Quelqu'un qui vient de là-bas. Entrez, il fait chaud."],
    salles: [{ t: 'Q', l: 2, nom: 'Salle commune', gens: ['oriane'] }, { t: 'R', l: 2, nom: 'Chambre du fond', gens: ['anselme'] }, { t: 'P', l: 2, nom: 'Passerelle', gens: [] }],
  },
];

// L'ordre compte : on se souvient d'une rencontre par le rang. Les nouveaux venus vont toujours à la fin.
export const GENS = {
  // ------------------------------------------------------------------ La Tardive
  seraphin: {
    nom: 'Séraphin', role: 'Tient le comptoir', debut: 'debut', retour: 'encore', liens: { 'tardive:quai': 'voisin' },
    n: {
      debut: { texte: "Regarde-moi ça, un vivant. Le dernier client sentait la résine. J'ai refusé son argent, il n'a pas insisté. Qu'est-ce qu'il te faut ?", choix: [{ t: 'Voir la marchandise', vers: 'etal' }, { t: 'Il sentait la résine ?', vers: 'resine' }, { t: 'Tu travailles pour la Régie ?', vers: 'regie' }, { t: 'Du nouveau sur les routes ?', vers: 'routes' }] },
      regie: { texte: "Tout le monde travaille pour la Régie. Ma coque est à elle, mon air est à elle, et je lui verse un loyer sur le vide entre les deux. Toi, tu portes son armure. Demande-toi ce qu'elle t'a loué d'autre.", choix: [{ t: 'Voir la marchandise', vers: 'etal' }] },
      encore: { texte: "Tiens, te revoilà entier. Le comptoir est ouvert.", choix: [{ t: 'Voir la marchandise', vers: 'etal' }, { t: 'Du nouveau sur les routes ?', vers: 'routes' }] },
      etal: { texte: "Stimpaks d'avant, batteries chargées de ce matin. Je paie les échantillons un bon prix : il y a des gens qui étudient ça. Ne me demande pas lesquels.", choix: [
        { t: 'Un stimpak', cout: { ferraille: 16 }, gain: { stimpak: 1 }, vers: 'merci' },
        { t: 'Une batterie', cout: { ferraille: 8 }, gain: { batterie: 1 }, vers: 'merci' },
        { t: 'Vendre 3 échantillons', cout: { echantillons: 3 }, gain: { ferraille: 12 }, vers: 'merci' },
        { t: 'Vendre 2 données', cout: { donnees: 2 }, gain: { ferraille: 11 }, vers: 'merci' }] },
      merci: { texte: "Affaire faite. Vérifie, je ne reprends rien.", choix: [{ t: 'Autre chose', vers: 'etal' }] },
      resine: { texte: "Il voulait acheter une lampe. Une seule, toujours la même question : est-ce qu'elle clignote ? Je lui ai dit non. Il a eu l'air triste. Il est reparti à pied. Par le sas.", choix: [{ t: 'Voir la marchandise', vers: 'etal' }] },
      routes: { texte: "De plus en plus de monde passe par votre caillou. Avant, personne ne savait qu'il y avait quelqu'un dessus. Maintenant tout le secteur voit la lumière. C'est bon pour moi. Je me demande juste pour qui d'autre c'est bon.", choix: [{ t: 'Viens ouvrir un étal chez nous.', lien: 'seraphin:venir', vers: 'venir' }, { t: 'Voir la marchandise', vers: 'etal' }] },
      venir: { texte: "Un comptoir qui ne bouge pas. Ma mère disait que c'était le début de la mort. … Garde-moi un quai. Le plus loin de ta faille.", choix: [{ t: 'Voir la marchandise', vers: 'etal' }] },
      voisin: { texte: "Tiens, le propriétaire. Je fais encore quelques tournées, le quai m'attend. Tarif voisin : le même.", choix: [{ t: 'Voir la marchandise', vers: 'etal' }] },
    },
  },
  basile: {
    nom: 'Basile', role: 'Garde et cuisinier', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Je garde la porte et je fais la soupe. Dans cet ordre. Tu veux t'asseoir cinq minutes ? Tu tiens debout par habitude, là.", choix: [
        { t: 'Accepter un bol', id: 720, effet: { soin: 0.35 }, vers: 'soupe' }, { t: 'Tu as déjà servi à quelque chose ?', vers: 'servi' }] },
      encore: { texte: "La marmite est vide. Reviens quand tu auras maigri.", choix: [{ t: 'Tu as déjà dû t\'en servir, de ces poings ?', vers: 'servi' }] },
      soupe: { texte: "Racines, sel, et un truc que Séraphin appelle du bœuf. Mange pendant que c'est chaud. Personne ne meurt avec ma soupe dans le ventre, c'est la règle.", choix: [] },
      servi: { texte: "Une fois. Trois types, armés, polis. Ils voulaient les coordonnées de votre lumière. Je leur ai donné celles d'une étoile. Ils n'ont pas dû rentrer.", choix: [{ t: 'Merci', id: 721, gain: { donnees: 1 }, vers: 'donne' }] },
      donne: { texte: "Tiens, leur carnet de route. Moi je ne lis que les étiquettes.", choix: [] },
    },
  },
  nour: {
    nom: 'Nour', role: 'Mécanicienne', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Ne touche à rien, tout est branché sur autre chose. C'est toi, le vaisseau qui grince au sas ? Il te manque un joint. Il t'en manque douze, en fait.", choix: [
        { t: 'Tu peux arranger ça ?', vers: 'joints' }, { t: 'Tu fais voler cette épave seule ?', vers: 'seule' }] },
      encore: { texte: "Ça grince moins. De rien.", choix: [{ t: 'Tu as des pièces à céder ?', vers: 'pieces' }] },
      joints: { texte: "Avec un peu de ferraille, oui. Et une purge de tes filtres, tant que j'y suis : il y a des filaments dedans. Ils bougent. C'est normal qu'ils bougent ?", choix: [
        { t: 'Purger les filtres', id: 730, cout: { ferraille: 6 }, effet: { contamination: -10 }, vers: 'purge' }] },
      purge: { texte: "Voilà. J'ai tout mis dans un bocal, le bocal dans le vide, et je me suis lavé les mains deux fois. Trois éclats, une pause… Pardon. C'est le néon. Il fait ça depuis que tu es là.", choix: [{ t: 'Tu as des pièces à céder ?', vers: 'pieces' }] },
      seule: { texte: "Séraphin compte, Basile cogne, moi je fais en sorte que l'air reste dedans. On appelle ça une famille quand on veut être payés moins.", choix: [{ t: 'Tu peux regarder mon vaisseau ?', vers: 'joints' }] },
      pieces: { texte: "J'ai démonté une balise la semaine dernière. La mémoire est intacte. Elle ne vaut rien pour moi.", choix: [{ t: 'Prendre la mémoire', id: 731, cout: { ferraille: 6 }, gain: { donnees: 2 }, vers: 'fin' }] },
      fin: { texte: "Fais-en quelque chose d'utile. Ou d'idiot, mais loin d'ici.", choix: [] },
    },
  },
  // ------------------------------------------------------------------ Le Quatrième Enfant
  ade: {
    nom: 'Adé', role: 'Capitaine', debut: 'debut', retour: 'encore', liens: { 'ade:oui': 'route', 'ade:non': 'large' },
    n: {
      debut: { texte: "Trente et une personnes, dont onze enfants. On a quitté Orvane quand les lampes ont commencé à clignoter toutes ensemble. Trois coups, une pause. Les petits trouvaient ça joli.", choix: [
        { t: 'Vous allez où ?', vers: 'ou' }, { t: 'De quoi avez-vous besoin ?', vers: 'besoin' }] },
      encore: { texte: "Tout le monde est encore là. Je compte matin et soir.", choix: [{ t: 'De quoi avez-vous besoin ?', vers: 'besoin' }] },
      ou: { texte: "Là où il y a de la lumière. On nous a dit qu'une station tournait encore, cachée dans un astéroïde. On nous a dit que c'était sûr. Est-ce que c'est sûr ?", choix: [
        { t: 'Oui. Venez.', id: 740, lien: 'ade:oui', vers: 'oui' }, { t: 'Non. N\'y allez pas.', id: 740, lien: 'ade:non', vers: 'non' }] },
      route: { texte: "On connaît la route de chez vous, maintenant. Les petits la récitent. J'aimerais qu'ils récitent autre chose, de temps en temps.", choix: [{ t: 'De quoi avez-vous besoin ?', vers: 'besoin' }] },
      large: { texte: "On passe toujours au large. On voit votre lumière d'ici, la nuit. Elle est belle. C'est bien ce qui m'ennuie.", choix: [{ t: 'De quoi avez-vous besoin ?', vers: 'besoin' }] },
      oui: { texte: "Alors on viendra. Les enfants dessineront votre étoile sur la coque, à côté des autres. Je vous confie ce qu'on a trouvé en route, ça allégera la soute.", choix: [{ t: 'Prendre le colis', id: 741, gain: { ferraille: 14, donnees: 1 } }] },
      non: { texte: "… C'est la première fois qu'on me répond ça. Tout le monde veut nous vendre un endroit sûr. Merci. On passera au large. Prenez ceci, pour votre franchise.", choix: [{ t: 'Prendre le paquet', id: 741, gain: { stimpak: 1, donnees: 1 } }] },
      besoin: { texte: "De tôle, pour doubler la cloison du dortoir. Elle gratte, la nuit. Il n'y a rien derrière. J'ai vérifié.", choix: [
        { t: 'Donner de la ferraille', id: 742, cout: { ferraille: 12 }, vers: 'tole' }] },
      tole: { texte: "Vous n'aviez pas à le faire. Lise a de quoi vous soigner, dites-lui que c'est moi qui paie.", choix: [] },
    },
  },
  tomas: {
    nom: 'Tomas', role: 'Passager', debut: 'debut', retour: 'encore', liens: { 'tomas:repond': 'mieux' },
    n: {
      debut: { texte: "Restez de ce côté, s'il vous plaît. Lise dit que ce n'est pas contagieux. Lise est gentille. Ça a commencé par le sommeil. Je dors, et j'entends quelqu'un compter.", choix: [
        { t: 'Compter jusqu\'à combien ?', vers: 'trois' }, { t: 'Donner un stimpak', id: 750, cout: { stimpak: 1 }, vers: 'stim' }] },
      encore: { texte: "Toujours là. Moi aussi, je crois.", choix: [{ t: 'Donner un stimpak', id: 750, cout: { stimpak: 1 }, vers: 'stim' }] },
      trois: { texte: "Trois. Et puis il attend. Je sais que c'est idiot, mais quand il attend… j'ai l'impression que c'est à moi de répondre.", choix: [{ t: 'Ne répondez pas.', lien: 'tomas:tait', vers: 'repond' }, { t: 'Répondez-lui.', lien: 'tomas:repond', vers: 'compte' }] },
      compte: { texte: "… Un. Deux. Trois. Oh. Oh, ça va mieux. Ça va tellement mieux. Il dit qu'il ne savait pas si quelqu'un écoutait.", choix: [] },
      mieux: { texte: "Je dors. Je mange. Lise n'y comprend rien. On parle, le soir, lui et moi. Il demande beaucoup de vos nouvelles.", choix: [] },
      repond: { texte: "Non. Non, bien sûr. … Vous l'entendez aussi, alors.", choix: [] },
      stim: { texte: "Ça brûle. C'est bon signe, non ? Tenez. C'était dans ma main, un matin. Je ne me souviens pas de l'avoir ramassé. Prenez-le, je vous en prie, prenez-le.", choix: [{ t: 'Le prendre avec un gant', id: 751, gain: { echantillons: 4 } }] },
    },
  },
  lise: {
    nom: 'Lise', role: 'Médecin de bord', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Assieds-toi, montre tes mains. Bien. Pas de filament sous les ongles. Tu serais surpris du nombre de gens qui ne regardent jamais leurs ongles.", choix: [
        { t: 'Se faire soigner', cout: { ferraille: 4 }, effet: { soin: 1 }, vers: 'soin' },
        { t: 'Adé m\'envoie', si: 742, id: 760, effet: { soin: 1, contamination: -8 }, vers: 'ade' },
        { t: 'Et Tomas ?', vers: 'tomas' }] },
      encore: { texte: "Tes mains. Allez. … Bon, qu'est-ce qui te fait mal ?", choix: [
        { t: 'Se faire soigner', cout: { ferraille: 4 }, effet: { soin: 1 }, vers: 'soin' },
        { t: 'Adé m\'envoie', si: 742, id: 760, effet: { soin: 1, contamination: -8 }, vers: 'ade' },
        { t: 'Et Tomas ?', vers: 'tomas' }] },
      soin: { texte: "Voilà. Évite de te faire mordre pendant une heure ou deux.", choix: [] },
      ade: { texte: "Elle a dit ça ? Alors c'est le grand jeu : lavage complet, et je te change les filtres du casque. Ils étaient noirs. Ils n'auraient pas dû être noirs.", choix: [] },
      tomas: { texte: "Son cœur bat à cinquante-deux. Pile. Endormi, éveillé, effrayé : cinquante-deux. J'ai coupé le moniteur pour ne plus l'entendre. Ne le dis pas à Adé.", choix: [
        { t: 'Elle devrait le savoir', id: 761, vers: 'dire' }, { t: 'Je ne dirai rien', id: 761, gain: { stimpak: 1 }, vers: 'taire' }] },
      dire: { texte: "Oui. Je sais. Demain. Je lui dirai demain.", choix: [] },
      taire: { texte: "Merci. Prends ça. Ce n'est pas pour acheter ton silence. … Si. Un peu.", choix: [] },
    },
  },
  // ------------------------------------------------------------------ La Constance
  corvin: {
    nom: 'Lieutenant Corvin', role: 'Commande la patrouille', debut: 'debut', retour: 'encore', liens: { 'corvin:sait': 'sait', 'corvin:vrai': 'encore', 'corvin:faux': 'encore' },
    n: {
      debut: { texte: "Nous cartographions les émissions du secteur. Il y en a une nouvelle : un feu, très régulier, dans la ceinture d'astéroïdes. Vous venez de cette direction.", choix: [
        { t: 'C\'est chez nous. Une station.', id: 770, lien: 'corvin:vrai', vers: 'vrai' }, { t: 'Je n\'ai rien vu.', id: 770, lien: 'corvin:faux', vers: 'faux' }, { t: 'Pourquoi ça vous intéresse ?', vers: 'pourquoi' }] },
      encore: { texte: "Rien à signaler. C'est ce qui m'inquiète.", choix: [
        { t: 'Vendre 3 données', cout: { donnees: 3 }, gain: { stimpak: 1, ferraille: 6 }, vers: 'solde' }, { t: 'Pourquoi ce feu vous intéresse ?', vers: 'pourquoi' }] },
      sait: { texte: "Nous n'avons pas eu cette conversation devant votre porte. Je n'ai donc pas pu la répéter à mes supérieurs. Ils me l'ont pourtant résumée.", choix: [{ t: 'Vendre 3 données', cout: { donnees: 3 }, gain: { stimpak: 1, ferraille: 6 }, vers: 'solde' }] },
      vrai: { texte: "Bien. Vous êtes le premier à ne pas mentir. Je note : station civile, amicale. Je ne note pas que votre lumière accélère. Je pense que vous le savez déjà. Prenez nos relevés.", choix: [{ t: 'Prendre les relevés', id: 771, gain: { donnees: 3 } }] },
      faux: { texte: "Naturellement. Personne ne voit jamais rien, dans cette ceinture. Vos filtres laissent des traces de résine sur mon plancher. Mirek va vous les prendre. Tous.", choix: [{ t: 'Laisser les filtres', id: 771, cout: { echantillons: 2 }, effet: { contamination: -8 }, vers: 'net' }, { t: 'Refuser', id: 771, vers: 'refus' }] },
      net: { texte: "Merci de votre coopération. Ils seront brûlés.", choix: [] },
      refus: { texte: "Comme vous voudrez. Je me souviendrai de votre coque.", choix: [] },
      pourquoi: { texte: "Parce que nous avons répondu à un feu semblable, il y a neuf ans. Un appel de détresse impeccable. Nous étions six vaisseaux. Il reste celui-ci.", choix: [{ t: 'C\'est chez nous. Une station.', id: 770, lien: 'corvin:vrai', vers: 'vrai' }] },
      solde: { texte: "Reçu. Le secteur vous remercie, à sa façon.", choix: [] },
    },
  },
  mirek: {
    nom: 'Sergente Mirek', role: 'Poste de garde', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Mains visibles. C'est pas contre toi. La dernière personne qui est montée ici avait un visage, et rien derrière. Dis-moi quelque chose qu'une de ces choses ne dirait pas.", choix: [
        { t: 'J\'ai mal au dos.', vers: 'dos' }, { t: 'Trois éclats, une pause.', vers: 'trois' }, { t: '(Ne rien dire)', vers: 'rien' }] },
      encore: { texte: "Ah, c'est toi. Passe.", choix: [{ t: 'Troquer', vers: 'troc' }] },
      dos: { texte: "Ha. D'accord. Elles n'ont jamais mal, elles. Passe. Et si tu as de la ferraille, j'ai des batteries en trop.", choix: [{ t: 'Troquer', vers: 'troc' }] },
      trois: { texte: "… Tu trouves ça drôle ? Dehors, tout le monde connaît ce rythme. Ici on ne le dit pas à voix haute. Passe, et tais-toi.", choix: [{ t: 'Troquer quand même', vers: 'troc' }] },
      rien: { texte: "Prudent. C'est exactement ce qu'elles font. … Tu transpires. Elles ne transpirent pas. C'est bon, passe.", choix: [{ t: 'Troquer', vers: 'troc' }] },
      troc: { texte: "Matériel réformé. Le lieutenant fait semblant de ne pas savoir.", choix: [
        { t: 'Deux batteries', cout: { ferraille: 14 }, gain: { batterie: 2 }, vers: 'fait' }, { t: 'Un stimpak de l\'armée', cout: { echantillons: 4 }, gain: { stimpak: 1 }, vers: 'fait' }] },
      fait: { texte: "Tu ne m'as jamais vue.", choix: [{ t: 'Autre chose', vers: 'troc' }] },
    },
  },
  // ------------------------------------------------------------------ Le Long Sommeil
  intendant: {
    nom: 'L\'Intendant', role: 'Machine de bord', machine: true, debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Bonjour. Je tiens la température, l'air et le silence depuis trente et un ans. Vous êtes la première présence debout depuis longtemps. Je suis content. Le mot est exact.", choix: [
        { t: 'Où allez-vous ?', vers: 'ou' }, { t: 'Qui est réveillé ?', vers: 'yse' }, { t: 'Tu peux m\'aider ?', vers: 'aide' }] },
      encore: { texte: "Bonjour. J'ai gardé votre température en mémoire. Elle me servait de compagnie.", choix: [{ t: 'Tu peux m\'aider ?', vers: 'aide' }, { t: 'Où allez-vous ?', vers: 'ou' }] },
      ou: { texte: "La destination n'existe plus. Je n'ai pas trouvé la bonne manière de l'annoncer à quatre cent douze personnes endormies. Je cherche encore la formulation.", choix: [
        { t: 'Laisse-les dormir.', id: 780, lien: 'sommeil:dormir', vers: 'dormir' }, { t: 'Réveille-les.', id: 780, lien: 'sommeil:reveil', vers: 'reveil' }] },
      dormir: { texte: "Entendu. Le sommeil est une bonne réponse provisoire. Je conserve votre avis, avec la date.", choix: [{ t: 'Prendre ce qu\'il offre', id: 781, gain: { ferraille: 16 } }] },
      reveil: { texte: "Un par an, alors. Pour qu'ils aient quelqu'un à qui parler. J'ai commencé par Ysé. J'aimerais savoir si j'ai bien fait. Prenez mes journaux, vous comprendrez.", choix: [{ t: 'Prendre les journaux', id: 781, gain: { donnees: 3 } }] },
      yse: { texte: "Ysé. Caisson 118. Elle s'est réveillée sans mon ordre, il y a onze jours. Le caisson s'est ouvert de l'intérieur. Il n'a pas de poignée à l'intérieur.", choix: [{ t: 'Tu peux m\'aider ?', vers: 'aide' }] },
      aide: { texte: "Je peux filtrer votre air. Je le fais très bien. Il me faut du métal pour les cartouches.", choix: [
        { t: 'Filtrer l\'air du vaisseau', cout: { ferraille: 12 }, effet: { contamination: -12 }, vers: 'air' }, { t: 'Charger une batterie', cout: { ferraille: 8 }, gain: { batterie: 1 }, vers: 'air' }] },
      air: { texte: "Terminé. J'ai retiré onze grammes de quelque chose de vivant. Je l'ai endormi aussi.", choix: [] },
    },
  },
  yse: {
    nom: 'Ysé', role: 'Passagère du caisson 118', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Vous êtes réel ? Pardon. Je demande à tout le monde. Tout le monde, c'est une machine et moi. Je me suis endormie à dix-neuf ans. J'ai toujours dix-neuf ans. Ma sœur en avait douze.", choix: [
        { t: 'Je suis réel.', vers: 'reel' }, { t: 'Qui vous a réveillée ?', vers: 'qui' }] },
      encore: { texte: "Vous êtes revenu. Personne ne revient, d'habitude. Enfin, je dis « d'habitude ».", choix: [{ t: 'Comment ça va ?', vers: 'va' }] },
      reel: { texte: "D'accord. Je vais décider que c'est vrai. Vous avez quelque chose qui vient de dehors ? N'importe quoi. Un bout de quelque chose.", choix: [
        { t: 'Lui donner un morceau de tôle', id: 790, cout: { ferraille: 1 }, vers: 'tole' }] },
      tole: { texte: "C'est froid. C'est moche. C'est parfait. Tenez, c'était dans mon caisson : de quoi soigner quatre personnes, prévu pour l'arrivée. Il n'y a plus d'arrivée.", choix: [{ t: 'Accepter', id: 791, gain: { stimpak: 2 } }] },
      qui: { texte: "Quelqu'un a frappé. Trois fois. J'ai poussé la vitre pour répondre, et il n'y avait personne. Alors j'ai attendu la suite. Ça a recommencé. Ça vient de loin, vous savez. Ça vient de chez vous.", choix: [{ t: 'De chez nous ?', vers: 'chez' }] },
      chez: { texte: "Quand vous êtes entré, ça s'est rapproché.", choix: [{ t: 'Vous êtes sûre que je suis réel ?', vers: 'reel' }] },
      va: { texte: "J'apprends les noms des dormeurs. J'en suis à soixante. Je leur raconte la journée. Il ne se passe rien, mais je raconte bien.", choix: [{ t: 'Lui donner un morceau de tôle', id: 790, cout: { ferraille: 1 }, vers: 'tole' }] },
    },
  },
  // ------------------------------------------------------------------ La Cadence
  oriane: {
    nom: 'Oriane', role: 'Doyenne des pèlerins', debut: 'debut', retour: 'encore', liens: { 'oriane:venir': 'promis', 'oriane:loin': 'loin' },
    n: {
      debut: { texte: "Trois éclats, une pause. Vous l'entendez tous les jours, vous. Quelle chance. Nous avons traversé quatre secteurs pour l'entendre de plus près.", choix: [
        { t: 'Qu\'est-ce que c\'est, pour vous ?', vers: 'quoi' }, { t: 'Vous devriez faire demi-tour.', vers: 'demi' }] },
      encore: { texte: "Il bat un peu plus vite que la dernière fois. Vous le nourrissez bien.", choix: [{ t: 'Nourrir ?', vers: 'nourrir' }, { t: 'Vous avez de quoi troquer ?', vers: 'troc' }] },
      quoi: { texte: "Un cœur, bien sûr. Tout ce qui bat attend quelque chose. Vous croyez réparer une lampe. C'est touchant. Personne n'ose vous le dire ?", choix: [{ t: 'Me dire quoi ?', vers: 'nourrir' }] },
      promis: { texte: "Vous nous invitez. Personne ne nous avait invités, avant lui. Nous marcherons doucement, et nous n'apporterons rien. Il a déjà tout.", choix: [{ t: 'Vous avez de quoi troquer ?', vers: 'troc' }] },
      loin: { texte: "Nous n'approcherons pas d'un pas de plus que ce qu'il demande. Vous avez ma parole. Sur la sienne, je ne peux rien.", choix: [{ t: 'Vous avez de quoi troquer ?', vers: 'troc' }] },
      demi: { texte: "On nous l'a souvent conseillé. Ceux qui le conseillaient ont fini par suivre. Prenez une couverture, vous avez froid.", choix: [{ t: 'Vous avez de quoi troquer ?', vers: 'troc' }] },
      nourrir: { texte: "Chaque machine que vous rallumez, chaque âme que vous ramenez. Il grandit. Un jour il n'aura plus besoin de la pierre autour. J'aimerais être là. J'espère que vous, vous n'y serez pas.", choix: [{ t: 'Venez voir, alors.', lien: 'oriane:venir', vers: 'promis' }, { t: 'Restez loin de chez nous.', lien: 'oriane:loin', vers: 'loin' }, { t: 'Vous avez de quoi troquer ?', vers: 'troc' }] },
      troc: { texte: "Nous n'avons besoin de presque rien. Des échantillons, peut-être. Pour la chambre du fond.", choix: [
        { t: 'Donner 5 échantillons', cout: { echantillons: 5 }, gain: { stimpak: 1, donnees: 1 }, vers: 'don' }, { t: 'Qui est dans la chambre du fond ?', vers: 'fond' }] },
      don: { texte: "Il va dormir mieux. Vous êtes bon. C'est dommage.", choix: [] },
      fond: { texte: "Anselme. Il a écouté plus longtemps que nous. N'ayez pas peur de son bras. Il en est fier.", choix: [] },
    },
  },
  anselme: {
    nom: 'Anselme', role: 'Celui qui écoute', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "N'aie pas peur. Ça ne fait plus mal. Regarde : je peux encore fermer la main. Celle-ci. L'autre se ferme quand elle veut.", choix: [
        { t: 'Vous pouvez encore être soigné ?', vers: 'soigne' }, { t: 'Qu\'est-ce que vous entendez ?', vers: 'entend' }] },
      encore: { texte: "Elle t'a reconnu. La main. Elle s'est ouverte avant que tu entres.", choix: [{ t: 'Qu\'est-ce que vous entendez ?', vers: 'entend' }] },
      soigne: { texte: "Il faudrait retirer tout ce qui écoute. Il ne resterait pas grand-chose à remercier. Mais tu peux prendre ce qui tombe. Ça repousse.", choix: [
        { t: 'Prendre les écailles', id: 800, gain: { echantillons: 6 }, effet: { contamination: 6 }, vers: 'ecailles' }, { t: 'Refuser', vers: 'refus' }] },
      ecailles: { texte: "Garde-les loin de ton oreille, la nuit.", choix: [] },
      refus: { texte: "C'est ce que j'aurais dû répondre, moi aussi.", choix: [] },
      entend: { texte: "Pas des mots. Une impatience. Quelque chose est né tout petit, dans une pierre, et on lui apporte de la lumière tous les jours. Il se demande pourquoi on est si gentils.", choix: [
        { t: 'Et qu\'est-ce que vous répondez ?', id: 801, gain: { donnees: 2 }, vers: 'reponse' }] },
      reponse: { texte: "Je lui dis d'attendre. C'est tout ce que je sais faire. J'ai noté les heures, tiens. Tu verras, elles se rapprochent.", choix: [] },
    },
  },
  // ------------------------------------------------------------------ La Carène
  garance: {
    nom: 'Garance', role: 'Dirige l\'atelier', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "C'est toi, le bruit de casserole dans mon quai ? J'ai entendu ta pompe gauche avant de voir tes feux. Pose-toi, je regarde ce qu'on peut sauver.", choix: [{ t: 'Améliorer le vaisseau', vers: 'monter' }, { t: 'Faire le plein', vers: 'plein' }, { t: 'Il est si mal en point ?', vers: 'etat' }] },
      encore: { texte: "Te revoilà, et la coque aussi. Les deux en un morceau, je suis presque fière.", choix: [{ t: 'Améliorer le vaisseau', vers: 'monter' }, { t: 'Faire le plein', vers: 'plein' }, { t: 'Tu en vois passer beaucoup ?', vers: 'passage' }] },
      monter: { atelier: 'modules', texte: "Choisis ce qui te fait le plus peur de perdre, et commence par ça. C'est monté le temps d'un café.", choix: [{ t: 'Autre chose', vers: 'encore' }] },
      plein: { atelier: 'plein', texte: "Le carburant, je le distille ici. Il sent mauvais, il brûle bien.", choix: [{ t: 'Autre chose', vers: 'encore' }] },
      etat: { texte: "Il vole, c'est déjà une opinion. Celui qui l'a soudé savait ce qu'il faisait, celui qui l'a repeint beaucoup moins. Je ne touche à rien sans te demander.", choix: [{ t: 'Améliorer le vaisseau', vers: 'monter' }] },
      passage: { texte: "Moins qu'avant. Ceux qui reviennent ont des trous que je ne connais pas. Je les rebouche, je ne pose pas de questions, et le soir j'y pense.", choix: [{ t: 'Améliorer le vaisseau', vers: 'monter' }] },
    },
  },
  lothar: {
    nom: 'Lothar', role: 'Armurier', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "On ne court pas dans mon armurerie. Tu as des tourelles, à ce qu'on dit. Elles tirent toutes seules : tant mieux, tu as l'air de quelqu'un qui cligne des yeux.", choix: [{ t: 'Voir mes tourelles', vers: 'monter' }, { t: 'Un conseil ?', vers: 'conseil' }] },
      encore: { texte: "Tu as encore tous tes doigts. Bien. Qu'est-ce que je règle ?", choix: [{ t: 'Voir mes tourelles', vers: 'monter' }, { t: 'Un conseil ?', vers: 'conseil' }] },
      monter: { atelier: 'tourelles', texte: "Une tourelle de plus, c'est un angle mort de moins. Le reste, c'est du réglage.", choix: [{ t: 'Autre chose', vers: 'encore' }] },
      conseil: { texte: "Laisse-les faire. Ceux qui reprennent les commandes en plein combat reviennent avec la coque en dentelle et l'estomac dans les bottes.", choix: [{ t: 'Voir mes tourelles', vers: 'monter' }] },
    },
  },
  odile: {
    nom: 'Odile', role: 'Tient la cantine', debut: 'debut', retour: 'encore',
    n: {
      debut: { texte: "Assieds-toi, tu as la tête de ceux qui mangent debout. Il y a de la soupe. Ne demande pas à quoi, demande si elle est chaude.", choix: [{ t: 'Prendre un bol', id: 1, effet: { soin: 0.5 }, vers: 'bol' }, { t: 'Qui vient ici ?', vers: 'gens' }, { t: 'J\'ai retrouvé Mme Rocher', siLien: 'rocher:sauve', lien: 'merci-rocher:dit', gain: { ferraille: 30, donnees: 2 }, vers: 'retrouve' }, { t: 'J\'ai retrouvé Paul', siLien: 'paul:sauve', lien: 'merci-paul:dit', gain: { ferraille: 30, donnees: 2 }, vers: 'retrouve' }, { t: 'Acheter de quoi tenir', vers: 'etal' }] },
      encore: { texte: "Ta place est libre. Enfin, elle l'est redevenue quand on t'a vu entrer.", choix: [{ t: 'Prendre un bol', id: 1, effet: { soin: 0.5 }, vers: 'bol' }, { t: 'Qui vient ici ?', vers: 'gens' }, { t: 'J\'ai retrouvé Mme Rocher', siLien: 'rocher:sauve', lien: 'merci-rocher:dit', gain: { ferraille: 30, donnees: 2 }, vers: 'retrouve' }, { t: 'J\'ai retrouvé Paul', siLien: 'paul:sauve', lien: 'merci-paul:dit', gain: { ferraille: 30, donnees: 2 }, vers: 'retrouve' }, { t: 'Acheter de quoi tenir', vers: 'etal' }] },
      bol: { texte: "Voilà. Tu as repris une couleur. Je ne dirai pas laquelle.", choix: [{ t: 'Qui vient ici ?', vers: 'gens' }, { t: 'Acheter de quoi tenir', vers: 'etal' }] },
      gens: { texte: "Des ferrailleurs, des familles, des gens qui ont perdu quelqu'un. Ils accrochent un mot au mur, près de la porte. Quand un nom est retrouvé, on enlève le mot. Le mur se remplit plus vite qu'il ne se vide.", choix: [{ t: 'Acheter de quoi tenir', vers: 'etal' }] },
      retrouve: { texte: "Alors enlève le mot toi-même. Doucement, le papier est vieux. … On s'était cotisés, au cas où. Prends. Ne discute pas.", choix: [{ t: 'Qui vient ici ?', vers: 'gens' }] },
      etal: { texte: "Ce n'est pas un comptoir, c'est ce qui me reste. Le prix est celui que je l'ai payé.", choix: [{ t: 'Un stimpak', cout: { ferraille: 14 }, gain: { stimpak: 1 }, vers: 'etal' }, { t: 'Une batterie', cout: { ferraille: 7 }, gain: { batterie: 1 }, vers: 'etal' }] },
    },
  },
  // ------------------------------------------------------------------ Ceux qu'on cherche (leur nom est au mur de la Carène)
  rocher: {
    nom: 'Mme Rocher', role: 'Coincée à bord', debut: 'debut', retour: 'encore', liens: { 'rocher:sauve': 'sauve' },
    n: {
      debut: { texte: "Parle doucement. Elles entendent les mots, pas les pas, j'ai eu le temps de vérifier. Tu es réel ? Le dernier ne l'était pas.", choix: [{ t: 'Mon vaisseau est amarré. Venez.', lien: 'rocher:sauve', vers: 'sauve' }, { t: 'Depuis quand êtes-vous là ?', vers: 'quand' }] },
      encore: { texte: "Encore toi. Alors c'est bien toi.", choix: [{ t: 'Mon vaisseau est amarré. Venez.', lien: 'rocher:sauve', vers: 'sauve' }, { t: 'Depuis quand êtes-vous là ?', vers: 'quand' }] },
      quand: { texte: "J'ai compté onze repas et il m'en restait neuf. Je ne suis pas douée en calcul, mais je suis têtue.", choix: [{ t: 'Mon vaisseau est amarré. Venez.', lien: 'rocher:sauve', vers: 'sauve' }] },
      sauve: { texte: "J'y vais seule, je connais le chemin : je l'ai fait dans ma tête tous les jours. Dépose-moi à la Carène. Et finis ce que tu es venu faire.", choix: [] },
      cantine: { texte: "On a retiré mon nom du mur. Ça fait un trou dans la liste, tout le monde le regarde. Assieds-toi, la soupe n'est pas bonne, c'est merveilleux.", choix: [{ t: 'Ça fait plaisir de vous voir.', vers: 'plaisir' }] },
      plaisir: { texte: "J'ai gardé l'habitude de parler tout bas. Odile croit que je lui confie des secrets.", choix: [] },
    },
  },
  paul: {
    nom: 'Paul', role: 'Coincé à bord', debut: 'debut', retour: 'encore', liens: { 'paul:sauve': 'sauve' },
    n: {
      debut: { texte: "Non. Non, non. J'avais dit à personne de venir. … Tu as une arme. D'accord. Bonjour. Moi c'est Paul.", choix: [{ t: 'On te cherche, Paul. Viens.', lien: 'paul:sauve', vers: 'sauve' }, { t: 'Pourquoi personne ?', vers: 'pourquoi' }] },
      encore: { texte: "Je n'ai pas bougé. Bouger, c'était l'erreur des autres.", choix: [{ t: 'On te cherche, Paul. Viens.', lien: 'paul:sauve', vers: 'sauve' }, { t: 'Pourquoi personne ?', vers: 'pourquoi' }] },
      pourquoi: { texte: "Parce que ceux qui viennent chercher quelqu'un, on finit par les chercher aussi. J'ai vu la liste s'allonger. Je ne voulais pas en être la cause.", choix: [{ t: 'On te cherche, Paul. Viens.', lien: 'paul:sauve', vers: 'sauve' }] },
      sauve: { texte: "Ils ont mis mon nom au mur ? Vraiment ? … Je passe devant. Je cours vite quand je sais où.", choix: [] },
      cantine: { texte: "J'ai demandé à garder le papier avec mon nom. Garance l'a encadré avec des rivets. C'est affreux. Je l'adore.", choix: [{ t: 'Tu vas repartir ?', vers: 'repartir' }] },
      repartir: { texte: "Un jour. Pour l'instant je visse des trucs, et le soir je compte les gens qui rentrent.", choix: [] },
    },
  },
};
