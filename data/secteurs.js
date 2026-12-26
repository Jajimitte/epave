// Secteurs et chapitres (étape EC, décision du 7 décembre : 4 secteurs, un chapitre par
// secteur, au lieu de 20 paliers). Aucune logique ici : src/secteurs.js lit ces valeurs.
// Tous les textes sont PROVISOIRES (sombres et courts), faits pour être remplacés quand
// l'histoire sera écrite : on peut changer un nom, un récit ou une récompense sans toucher
// au code.
//
// Un secteur : coupé du Phare par l'essaim. Le reprendre = son chapitre.
// - couleur : teinte du secteur (carte, journal, faisceau rallumé du Phare).
// - menace : la menace dominante (nom, texte) ; poids multiplie les poids de tirage des
//   points d'intérêt de ses galaxies (par exemple plus de nids).
// - indicesRequis : indices à trouver pour révéler la position du gardien.
// - recompense : multiplicateur des récompenses des objectifs du secteur.
// - question : la question du mystère qui reçoit sa réponse quand le gardien tombe.
// - galaxies : 3 ou 4 galaxies principales, faisables dans l'ordre qu'on veut. La première
//   est l'entrée du secteur (départ possible dès que le secteur s'ouvre).
// - repaire : la galaxie du gardien (profondeur d'un gardien d'E9 : 5, 10, 15) ; au
//   secteur 4, la galaxie de la Source (profondeur 20, boss final, E11).
// - secrets : 1 ou 2 galaxies secrètes. revele : 'porte' (une porte ancienne d'une galaxie
//   hôte y mène, on la trouve en explorant), 'objectif' (un objectif d'une galaxie
//   principale donne ses coordonnées : champ revele de l'objectif), 'baie' (un signal
//   capté par la Baie d'expédition à une profondeur du secteur).
//
// Une galaxie : id, nom, graine fixe (toujours la même galaxie), profondeur (danger et butin
// des systèmes d'E3 et d'E4 : elle ne s'affiche plus), taille et particularité imposées,
// position sur la carte (x, y en % de la carte du secteur), une ligne de récit, et ses
// objectifs. Objectif : type (epave : fouiller entièrement l'épave clé ; signal : remonter un
// signal ; nidmere : éteindre le nid-mère ; nid : détruire un nid marqué ; survivant :
// retrouver un survivant, dans un champ de débris ; debris : retrouver des débris, sur une
// anomalie), titre, recit (ce que le panneau raconte), indice (1 par défaut : ce que l'objectif
// rapporte vers le gardien), recompense (ressources de l'expédition ; noyaux : versés tout de
// suite aux réserves du Phare, comme ceux des nids-mères), revele (id d'un secret), vaisseau (id de
// data/vaisseaux.js : l'objectif fait, il attend au hangar).

export const SECTEURS = [
  {
    id: 1,
    nom: 'Les Cendres d\'Arkhal',
    court: 'Cendres',
    couleur: '#ef9354',
    recit: 'Le premier anneau autour de l\'étoile mourante. Les routes de ravitaillement du Phare passaient ici, avant que l\'essaim ne les referme.',
    menace: { nom: 'Les Rejetons', texte: 'Des nids partout, et leurs essaims qui chassent en meute.', poids: { nid: 1.6 } },
    indicesRequis: 6,
    recompense: 1,
    question: {
      texte: 'D\'où vient l\'essaim ?',
      reponse: 'La Ruche portait encore une plaque de coque : un nom de cargo minier, parti d\'Arkhal il y a soixante ans. L\'essaim n\'est pas venu d\'ailleurs. Il est parti d\'ici, dans une soute, et il est revenu.',
    },
    galaxies: [
      {
        id: 's1a', nom: 'Vael-Cendre', graine: 1590120001, profondeur: 1, taille: 'petite', particularite: 'lourde', x: 16, y: 62,
        recit: 'La plus proche du Phare. Ses débris tournent encore sur les anciennes orbites de livraison.',
        objectifs: [
          { id: 's1a-epave', type: 'epave', titre: 'Le ravitailleur Opale', recit: 'Le dernier navire à avoir quitté le Phare. Son journal de bord dit où il allait.', recompense: { ferraille: 22, donnees: 2 } },
          { id: 's1a-signal', type: 'signal', titre: 'La balise de route', recit: 'Une balise de la route de ravitaillement émet encore les anciens codes du Phare. Elle a enregistré le passage de quelque chose de grand.', recompense: { donnees: 3, carburant: 1 } },
          { id: 's1a-nid', type: 'nid', titre: 'Le nid du relais', recit: 'Un nid s\'est collé au relais de la route. Tant qu\'il vit, rien ne passe.', recompense: { ferraille: 14, echantillons: 4 } },
        ],
      },
      {
        id: 's1b', nom: 'Orra Brisée', graine: 1590120002, profondeur: 2, taille: 'petite', particularite: 'nebuleuse', x: 40, y: 30,
        recit: 'Une nébuleuse épaisse où les épaves s\'entassent. Les scanners y voient mal.',
        objectifs: [
          { id: 's1b-survivant', type: 'survivant', titre: 'La mineuse de Sel-4', recit: 'Une capsule murée au fond d\'un avant-poste minier. Quelqu\'un a tenu là depuis la chute des routes, en comptant les essaims qui passaient.', recompense: { echantillons: 6, ferraille: 10 } },
          { id: 's1b-epave', type: 'epave', titre: 'La barge Kessel', recit: 'Une barge minière éventrée de l\'intérieur. Ses soutes ont servi de berceau.', recompense: { ferraille: 26, donnees: 2 } },
          { id: 's1b-nidmere', type: 'nidmere', titre: 'Le nid-mère d\'Orra', recit: 'Il nourrit tous les nids de la nébuleuse. L\'éteindre, c\'est rouvrir la route.', recompense: { donnees: 2 } },
        ],
      },
      {
        id: 's1c', nom: 'Halo de Tessk', graine: 1590120003, profondeur: 3, taille: 'moyenne', particularite: 'morte', x: 66, y: 58,
        recit: 'Une galaxie presque vide, éteinte avant l\'essaim. On y entend des choses qui ne devraient pas émettre.',
        objectifs: [
          { id: 's1c-debris', type: 'debris', titre: 'Les débris du Veilleur', recit: 'Des plaques peintes aux couleurs du Phare, arrachées d\'une navette de garde. La navette n\'est jamais rentrée.', recompense: { ferraille: 18, donnees: 2 } },
          { id: 's1c-signal', type: 'signal', titre: 'Le chant du halo', recit: 'Un signal lent, régulier, qui se cale sur le battement du moteur. Il vient de plus loin que la galaxie.', recompense: { donnees: 4 } },
          { id: 's1c-nidmere', type: 'nidmere', titre: 'Le nid-mère de Tessk', recit: 'Le seul être vivant du halo. Il a grandi dans le silence.', recompense: { echantillons: 6 } },
        ],
      },
    ],
    repaire: { id: 's1g', nom: 'Le Berceau de la Ruche', graine: 1590120009, profondeur: 5, taille: 'moyenne', particularite: 'lourde', x: 88, y: 34,
      recit: 'Là où la Ruche s\'est posée. La gravité y tire comme une main.' },
    secrets: [
      { id: 's1x', nom: 'La Forge muette', graine: 1590120011, profondeur: 4, taille: 'petite', particularite: 'morte', x: 62, y: 16, revele: 'porte', hote: 's1c',
        recit: 'Une forge orbitale d\'avant le Phare, que personne n\'a jamais cartographiée. Une porte ancienne du Halo de Tessk y mène.',
        objectifs: [
          { id: 's1x-epave', type: 'epave', titre: 'La forge elle-même', recit: 'Ses ateliers sont intacts. Ses ouvriers ne le sont pas.', recompense: { ferraille: 40, minerai: 25, noyaux: 1 } },
          { id: 's1x-debris', type: 'debris', titre: 'Les moules de coque', recit: 'Des moules de plaques gravés d\'un sigle inconnu : le Phare n\'a pas été bâti, il a été coulé.', recompense: { donnees: 4, ferraille: 12 } },
        ] },
    ],
  },
  {
    id: 2,
    nom: 'Le Cimetière de Vesper',
    court: 'Vesper',
    couleur: '#8cb1bc',
    recit: 'Là où les flottes venaient mourir, quand on les envoyait encore. Des milliers d\'épaves, et les drones qui les gardent toujours.',
    menace: { nom: 'Les Sentinelles', texte: 'Des épaves partout, gardées par des drones qui tirent sans sommation.', poids: { epave: 1.5, nid: 1.15 } },
    indicesRequis: 6,
    recompense: 1.4,
    question: {
      texte: 'Qu\'est devenu l\'équipage du Phare ?',
      reponse: 'Dans la cale du Croiseur, quarante couchettes aux noms du Phare, toutes vides, toutes faites au carré. L\'équipage n\'a pas fui. On l\'a fait monter à bord, un par un, et le Croiseur est parti vers la Source.',
    },
    galaxies: [
      {
        id: 's2a', nom: 'Vesper-Ossuaire', graine: 1590120101, profondeur: 6, taille: 'moyenne', particularite: 'nebuleuse', x: 14, y: 46,
        recit: 'Le cœur du cimetière : des coques empilées sur des coques, dans un brouillard qui garde la chaleur.',
        objectifs: [
          { id: 's2a-epave', type: 'epave', titre: 'Le transport Isonde', recit: 'Un transport de personnel aux couleurs du Phare. Les sièges sont sanglés, vides.', recompense: { ferraille: 24, donnees: 3 } },
          { id: 's2a-signal', type: 'signal', titre: 'Le registre des morts', recit: 'Un émetteur égrène des noms de navires, et la date où chacun s\'est tu. Un nom revient, sans date.', recompense: { donnees: 3 }, revele: 's2x' },
          { id: 's2a-nidmere', type: 'nidmere', titre: 'Le nid-mère de l\'Ossuaire', recit: 'Il digère les épaves, plaque par plaque.', recompense: { echantillons: 6 } },
        ],
      },
      {
        id: 's2b', nom: 'Les Quais noyés', graine: 1590120102, profondeur: 7, taille: 'petite', particularite: 'nebuleuse', x: 40, y: 72,
        recit: 'Une ancienne station de radoub, dérivant en morceaux. Les grues tiennent encore des coques à moitié réparées.',
        objectifs: [
          { id: 's2b-survivant', type: 'survivant', titre: 'Le mécanicien Orvel', recit: 'Un homme vit dans un caisson de réparation, au milieu d\'un champ de débris gelés. Il connaît chaque navire passé par les quais.', recompense: { ferraille: 16, minerai: 14 } },
          { id: 's2b-nid', type: 'nid', titre: 'Le nid de la grue', recit: 'Un nid pend à la grande grue, comme un fruit.', recompense: { ferraille: 16, echantillons: 4 } },
          { id: 's2b-epave', type: 'epave', titre: 'La navette du capitaine', recit: 'La navette personnelle du capitaine du Phare. Il n\'est pas dedans.', recompense: { ferraille: 22, donnees: 3 } },
        ],
      },
      {
        id: 's2c', nom: 'Drahn-9', graine: 1590120103, profondeur: 8, taille: 'moyenne', particularite: 'lourde', x: 66, y: 34,
        recit: 'Une géante qui tire tout vers elle. Les épaves y tombent lentement, depuis des siècles.',
        objectifs: [
          { id: 's2c-debris', type: 'debris', titre: 'Le canot de la vigie', recit: 'Le canot de la vigie du Phare, et son carnet : la dernière nuit, le Croiseur a répondu à leur appel.', recompense: { donnees: 4, ferraille: 10 } },
          { id: 's2c-epave', type: 'epave', titre: 'La frégate Sans-Nom', recit: 'Une frégate sans immatriculation, blindée comme un coffre.', recompense: { ferraille: 30, minerai: 12 } },
          { id: 's2c-nidmere', type: 'nidmere', titre: 'Le nid-mère de Drahn', recit: 'La gravité l\'a écrasé contre lui-même. Il est devenu énorme.', recompense: { donnees: 2, echantillons: 4 } },
        ],
      },
    ],
    repaire: { id: 's2g', nom: 'La Cale du Croiseur', graine: 1590120109, profondeur: 10, taille: 'moyenne', particularite: 'morte', x: 88, y: 58,
      recit: 'Le Croiseur relevé attend là, dans le silence d\'une galaxie morte.' },
    secrets: [
      { id: 's2x', nom: 'Le Registre', graine: 1590120111, profondeur: 9, taille: 'petite', particularite: 'nebuleuse', x: 36, y: 14, revele: 'objectif', hote: 's2a',
        recit: 'Le nom sans date du registre est celui d\'une galaxie. On n\'y va qu\'en connaissant ses coordonnées.',
        objectifs: [
          { id: 's2x-epave', type: 'epave', titre: 'L\'archive flottante', recit: 'Une archive de flotte, scellée. Elle a tout noté.', recompense: { donnees: 6, ferraille: 20, noyaux: 1 } },
          { id: 's2x-signal', type: 'signal', titre: 'La voix du capitaine', recit: 'Un message enregistré à bord du Croiseur, relayé ici : « Ne venez pas nous chercher. »', recompense: { donnees: 4 } },
        ] },
      { id: 's2y', nom: 'Le Camp de Lisse', graine: 1590120112, profondeur: 9, taille: 'petite', particularite: 'lourde', x: 64, y: 84, revele: 'baie', hote: 's2b',
        recit: 'Un camp de survivants, caché. Seule une sortie de la Baie d\'expédition dans le secteur peut capter son signal.',
        objectifs: [
          { id: 's2y-survivant', type: 'survivant', titre: 'Le camp', recit: 'Douze survivants, et une réserve qu\'ils partagent contre des nouvelles du Phare.', recompense: { echantillons: 10, minerai: 20, noyaux: 1 } },
          { id: 's2y-nid', type: 'nid', titre: 'Le nid qui guette', recit: 'Un nid pousse à la lisière du camp. Ils n\'osent pas y toucher.', recompense: { ferraille: 20 } },
        ] },
    ],
  },
  {
    id: 3,
    nom: 'Les Voix de Morrow',
    court: 'Morrow',
    couleur: '#c6bf82',
    recit: 'Un secteur où les instruments entendent des voix. Certaines connaissent le nom de Kael.',
    menace: { nom: 'Les Échos', texte: 'Des signaux qui mentent, et une contamination qui monte plus vite qu\'ailleurs.', poids: { signal: 1.6, anomalie: 1.6, nid: 1.2 } },
    indicesRequis: 8,
    recompense: 1.8,
    question: {
      texte: 'Qui est vraiment Kael ?',
      reponse: 'L\'Écho parlait avec la voix de Kael, et savait des choses que Kael ignore. Kael n\'est pas né au Phare : on l\'y a trouvé, seul, dans une capsule venue de Morrow, il y a trente ans. Le Phare l\'a élevé. Morrow s\'en souvient.',
    },
    galaxies: [
      {
        id: 's3a', nom: 'Morrow', graine: 1590120201, profondeur: 11, taille: 'moyenne', particularite: 'nebuleuse', x: 14, y: 30,
        recit: 'La galaxie qui donne son nom au secteur. Ses nébuleuses murmurent sur toutes les fréquences.',
        objectifs: [
          { id: 's3a-signal', type: 'signal', titre: 'La berceuse', recit: 'Une berceuse, sur la fréquence d\'urgence. Kael la connaît par cœur, sans savoir d\'où.', recompense: { donnees: 4 } },
          { id: 's3a-epave', type: 'epave', titre: 'La capsule-mère', recit: 'Le navire qui a largué les capsules. Il en manque une dans les berceaux.', recompense: { ferraille: 26, donnees: 3 }, revele: 's3x' },
          { id: 's3a-nidmere', type: 'nidmere', titre: 'Le nid-mère qui chante', recit: 'Il chante avec la même voix que le signal.', recompense: { echantillons: 8 } },
        ],
      },
      {
        id: 's3b', nom: 'Hélice-Grise', graine: 1590120202, profondeur: 12, taille: 'petite', particularite: 'lourde', x: 34, y: 70,
        recit: 'Deux bras d\'étoiles serrés comme une hélice. Les épaves y tournent en rond.',
        objectifs: [
          { id: 's3b-debris', type: 'debris', titre: 'La sonde du Phare', recit: 'Une sonde partie du Phare il y a trente ans, pour « ramener l\'enfant ».', recompense: { donnees: 5 } },
          { id: 's3b-nid', type: 'nid', titre: 'Le nid tisseur', recit: 'Il tend des filaments entre les épaves.', recompense: { ferraille: 18, echantillons: 5 } },
          { id: 's3b-epave', type: 'epave', titre: 'Le chasseur de primes', recit: 'Un chasseur qui cherchait quelqu\'un. Son contrat porte un portrait.', recompense: { ferraille: 28, minerai: 14 } },
        ],
      },
      {
        id: 's3c', nom: 'Les Voix basses', graine: 1590120203, profondeur: 13, taille: 'moyenne', particularite: 'morte', x: 58, y: 44,
        recit: 'Une galaxie morte qui parle. Les voix y sont si basses qu\'on les sent plus qu\'on les entend.',
        objectifs: [
          { id: 's3c-survivant', type: 'survivant', titre: 'L\'ermite', recit: 'Un vieil homme, seul au milieu des débris. Il a connu la mère de quelqu\'un.', recompense: { echantillons: 8, donnees: 2 } },
          { id: 's3c-signal', type: 'signal', titre: 'Le chœur', recit: 'Des dizaines de voix qui disent la même phrase, décalées d\'une seconde.', recompense: { donnees: 5 } },
          { id: 's3c-nidmere', type: 'nidmere', titre: 'Le nid-mère muet', recit: 'Le seul nid-mère qui ne fait aucun bruit.', recompense: { echantillons: 8 } },
        ],
      },
      {
        id: 's3d', nom: 'Sillon d\'Aube', graine: 1590120204, profondeur: 14, taille: 'petite', particularite: 'nebuleuse', x: 76, y: 74,
        recit: 'Une traînée de lumière pâle, la dernière avant le puits.',
        objectifs: [
          { id: 's3d-epave', type: 'epave', titre: 'Le berceau vide', recit: 'Une station de nourrices. Toutes les capsules sont parties.', recompense: { ferraille: 30, donnees: 3 } },
          { id: 's3d-nid', type: 'nid', titre: 'Le nid sentinelle', recit: 'Il garde l\'entrée du puits.', recompense: { ferraille: 20, echantillons: 6 } },
          { id: 's3d-debris', type: 'debris', titre: 'Les cartes de Morrow', recit: 'Des cartes gravées dans du métal : elles mènent toutes au même puits.', recompense: { donnees: 5 } },
        ],
      },
    ],
    repaire: { id: 's3g', nom: 'Le Puits d\'Écho', graine: 1590120209, profondeur: 15, taille: 'moyenne', particularite: 'nebuleuse', x: 90, y: 40,
      recit: 'Là où toutes les voix tombent. L\'Écho y attend avec un visage familier.' },
    secrets: [
      { id: 's3x', nom: 'La Chambre de Kael', graine: 1590120211, profondeur: 14, taille: 'petite', particularite: 'morte', x: 38, y: 12, revele: 'objectif', hote: 's3a',
        recit: 'Le journal de la capsule-mère donne une position : celle de la capsule manquante.',
        objectifs: [
          { id: 's3x-debris', type: 'debris', titre: 'La capsule de l\'enfant', recit: 'Une capsule ouverte, et un nom gravé à l\'intérieur. Ce n\'est pas celui de Kael.', recompense: { donnees: 6, noyaux: 1 } },
          { id: 's3x-epave', type: 'epave', titre: 'Le navire-berceau', recit: 'Le navire qui a escorté la capsule, jusqu\'à ce qu\'il ne puisse plus. Ses moteurs sont encore chauds. Quelqu\'un est passé avant vous, et il l\'a réparé.', recompense: { ferraille: 40, minerai: 20 }, vaisseau: 'epave' },
        ] },
    ],
  },
  {
    id: 4,
    nom: 'Le Seuil',
    court: 'Seuil',
    couleur: '#c9604a',
    recit: 'Le dernier secteur avant la Source. Tout l\'essaim y converge.',
    menace: { nom: 'L\'essaim entier', texte: 'Nids, Sentinelles et Échos à la fois, plus forts qu\'ailleurs.', poids: { nid: 1.8, signal: 1.2 } },
    indicesRequis: 8,
    recompense: 2.2,
    question: {
      texte: 'Qu\'y a-t-il au fond ?',
      reponse: 'Un cœur. Le même que le nôtre, battant au même rythme, pris dans la chair, sous une lanterne de phare. Autour, quarante couchettes, faites au carré. L\'équipage du Phare le tenait endormi. L\'essaim n\'a jamais attaqué : il cherchait l\'autre, et suivait sa lumière. Cette nuit, au Phare, la faille a eu un éclat de trop.',
    },
    galaxies: [
      {
        id: 's4a', nom: 'Le Dernier Feu', graine: 1590120301, profondeur: 16, taille: 'moyenne', particularite: 'lourde', x: 14, y: 58,
        recit: 'Une étoile encore jeune, la dernière lumière franche avant le Seuil.',
        objectifs: [
          { id: 's4a-epave', type: 'epave', titre: 'La flotte de l\'aube', recit: 'Le vaisseau amiral de la dernière flotte envoyée contre la Source.', recompense: { ferraille: 32, donnees: 4 } },
          { id: 's4a-signal', type: 'signal', titre: 'L\'ordre de repli', recit: 'Un ordre de repli, jamais exécuté.', recompense: { donnees: 5 } },
          { id: 's4a-nidmere', type: 'nidmere', titre: 'Le nid-mère du Feu', recit: 'Il s\'est installé au plus près de l\'étoile, pour la chaleur.', recompense: { echantillons: 8 } },
        ],
      },
      {
        id: 's4b', nom: 'Gorge Ardente', graine: 1590120302, profondeur: 17, taille: 'petite', particularite: 'nebuleuse', x: 36, y: 28,
        recit: 'Un couloir de gaz brûlant où l\'essaim se reproduit.',
        objectifs: [
          { id: 's4b-nid', type: 'nid', titre: 'La couveuse', recit: 'Un nid gonflé d\'œufs.', recompense: { ferraille: 22, echantillons: 8 } },
          { id: 's4b-survivant', type: 'survivant', titre: 'La pilote d\'escorte', recit: 'Une pilote de la dernière flotte, en vie depuis des mois dans son cockpit.', recompense: { ferraille: 18, minerai: 18 } },
          { id: 's4b-epave', type: 'epave', titre: 'Le porte-sondes', recit: 'Il cartographiait le Seuil. Ses cartes s\'arrêtent net.', recompense: { ferraille: 30, donnees: 4 } },
        ],
      },
      {
        id: 's4c', nom: 'Les Racines', graine: 1590120303, profondeur: 18, taille: 'moyenne', particularite: 'morte', x: 60, y: 66,
        recit: 'Des filaments organiques relient les étoiles entre elles.',
        objectifs: [
          { id: 's4c-debris', type: 'debris', titre: 'Un morceau de racine', recit: 'Un filament tranché, encore chaud. Il bat.', recompense: { echantillons: 10 } },
          { id: 's4c-signal', type: 'signal', titre: 'Le pouls', recit: 'Le battement de la Source, assez près pour le compter.', recompense: { donnees: 5 } },
          { id: 's4c-nidmere', type: 'nidmere', titre: 'Le nid-mère des Racines', recit: 'Il est la racine.', recompense: { echantillons: 10 } },
        ],
      },
      {
        id: 's4d', nom: 'L\'Œil', graine: 1590120304, profondeur: 19, taille: 'petite', particularite: 'lourde', x: 80, y: 30,
        recit: 'Une galaxie ronde et pâle qui regarde vers le Phare.',
        objectifs: [
          { id: 's4d-epave', type: 'epave', titre: 'Le Croiseur, encore', recit: 'Une coque identique au Croiseur relevé. Il y en avait deux.', recompense: { ferraille: 34, donnees: 4 } },
          { id: 's4d-nid', type: 'nid', titre: 'La paupière', recit: 'Un nid qui se referme sur ce qui l\'approche.', recompense: { ferraille: 24, echantillons: 8 } },
          { id: 's4d-debris', type: 'debris', titre: 'Le premier fragment', recit: 'Un éclat de la Source, tombé au bord de l\'Œil.', recompense: { donnees: 6 } },
        ],
      },
    ],
    repaire: { id: 's4g', nom: 'La Source', graine: 1590120309, profondeur: 20, taille: 'moyenne', particularite: 'morte', x: 92, y: 62,
      recit: 'Le fond. Aucune sortie au-delà.', source: true },
    secrets: [
      { id: 's4x', nom: 'Le Phare jumeau', graine: 1590120311, profondeur: 19, taille: 'petite', particularite: 'morte', x: 56, y: 14, revele: 'porte', hote: 's4b',
        recit: 'Un second phare, éteint, au rythme exact de celui d\'Arkhal. Une porte ancienne de la Gorge Ardente y mène.',
        objectifs: [
          { id: 's4x-epave', type: 'epave', titre: 'Le phare jumeau', recit: 'Ses couloirs sont ceux du Phare, pièce pour pièce.', recompense: { ferraille: 50, donnees: 6, noyaux: 1 } },
          { id: 's4x-signal', type: 'signal', titre: 'Sa lanterne', recit: 'La lanterne se rallume quand on approche. Elle éclaire vers la Source.', recompense: { donnees: 6 } },
        ] },
    ],
  },
];

// Indices et récompenses : un objectif vaut 1 indice (sauf indice: n). Les objectifs d'une
// galaxie secrète comptent aussi (un raccourci vers le gardien).
// - repere : le repère « Indice » au bord de l'écran montre l'objectif le plus proche pas fait.
// - placement : fraction du rayon de la galaxie où l'on cherche le point de chaque objectif
//   (loin du départ, pour qu'on explore ; jamais l'amas de départ).
export const CHAPITRES = {
  placement: { min: 0.25, max: 0.75 },
  // Signaux, survivants et débris : leur panneau d'indice ; la contamination qu'il coûte.
  contamination: { signal: 3, survivant: 0, debris: 2 },
};

// Migration (sauvegardes d'avant EC) : record de palier -> avancement de secteur.
// Un gardien abattu (balise posée) libère son secteur ; une profondeur atteinte rend
// visitées les galaxies principales de profondeur inférieure ou égale.
export const MIGRATION_SECTEURS = {};
