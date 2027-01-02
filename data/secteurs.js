// Secteurs et chapitres (étape EC, décision du 7 décembre : 4 secteurs, un chapitre par
// secteur, au lieu de 20 paliers). Aucune logique ici : src/secteurs.js lit ces valeurs.
// Tous les textes sont PROVISOIRES (sombres et courts), faits pour être remplacés quand
// l'histoire sera écrite : on peut changer un nom, un récit ou une récompense sans toucher
// au code.
//
// Un secteur : coupé de la base par l'essaim. Le reprendre = son chapitre.
// - couleur : teinte du secteur (carte, journal, faisceau rallumé de la base).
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
// suite aux réserves de la base, comme ceux des nids-mères), revele (id d'un secret), vaisseau (id de
// data/vaisseaux.js : l'objectif fait, il attend au hangar).

export const SECTEURS = [
  {
    id: 1,
    nom: 'Les Cendres d\'Arkhal',
    court: 'Cendres',
    couleur: '#ef9354',
    recit: 'C\'est juste autour de l\'étoile. Les cargos de la base passaient par là avant l\'essaim.',
    menace: { nom: 'Les Rejetons', texte: 'Il y a des nids partout, et ils chassent en groupe.', poids: { nid: 1.6 } },
    indicesRequis: 6,
    recompense: 1,
    question: {
      texte: 'D\'où vient l\'essaim ?',
      reponse: 'Il y avait encore un bout de coque sur la Ruche, avec un nom dessus. C\'était un cargo minier, parti d\'Arkhal il y a soixante ans. L\'essaim ne vient pas d\'ailleurs. Il est parti d\'ici, dans une soute, et il est revenu.',
    },
    galaxies: [
      {
        id: 's1a', nom: 'Vael-Cendre', graine: 1590120001, profondeur: 1, taille: 'petite', particularite: 'lourde', x: 16, y: 62,
        recit: 'La plus proche de la base. On y croise encore des bouts de cargos sur l\'ancienne route.',
        objectifs: [
          { id: 's1a-epave', type: 'epave', titre: 'Le ravitailleur Opale', recit: 'C\'est le dernier vaisseau à être parti de la base. Son journal de bord dit où il allait.', recompense: { ferraille: 22, donnees: 2 } },
          { id: 's1a-signal', type: 'signal', titre: 'La balise de route', recit: 'Une vieille balise émet encore avec les codes de la base. Elle a enregistré quelque chose de très gros.', recompense: { donnees: 3, carburant: 1 } },
          { id: 's1a-nid', type: 'nid', titre: 'Le nid du relais', recit: 'Un nid s\'est collé sur le relais. Tant qu\'il est là, rien ne passe.', recompense: { ferraille: 14, echantillons: 4 } },
        ],
      },
      {
        id: 's1b', nom: 'Orra Brisée', graine: 1590120002, profondeur: 2, taille: 'petite', particularite: 'nebuleuse', x: 40, y: 30,
        recit: 'Une nébuleuse épaisse, pleine d\'épaves. Le scanner y voit mal.',
        objectifs: [
          { id: 's1b-survivant', type: 'survivant', titre: 'La mineuse de Sel-4', recit: 'Une capsule coincée au fond d\'un avant-poste minier. Il y a quelqu\'un dedans, depuis le début. Elle a compté tous les essaims qui passaient.', recompense: { echantillons: 6, ferraille: 10 } },
          { id: 's1b-epave', type: 'epave', titre: 'La barge Kessel', recit: 'Une barge minière, ouverte de l\'intérieur. Quelque chose a grandi dans ses soutes.', recompense: { ferraille: 26, donnees: 2 } },
          { id: 's1b-nidmere', type: 'nidmere', titre: 'Le nid-mère d\'Orra', recit: 'C\'est lui qui nourrit tous les nids du coin. Si on le tue, la route est libre.', recompense: { donnees: 2 } },
        ],
      },
      {
        id: 's1c', nom: 'Halo de Tessk', graine: 1590120003, profondeur: 3, taille: 'moyenne', particularite: 'morte', x: 66, y: 58,
        recit: 'Il n\'y a presque rien ici, et c\'était déjà comme ça avant l\'essaim. Pourtant on capte des trucs.',
        objectifs: [
          { id: 's1c-debris', type: 'debris', titre: 'Les débris du Veilleur', recit: 'Des plaques aux couleurs de la base. Elles viennent d\'une navette de garde qui n\'est jamais rentrée.', recompense: { ferraille: 18, donnees: 2 } },
          { id: 's1c-signal', type: 'signal', titre: 'Le chant du halo', recit: 'Un signal lent, calé sur le bruit de votre moteur. Il vient de très loin.', recompense: { donnees: 4 } },
          { id: 's1c-nidmere', type: 'nidmere', titre: 'Le nid-mère de Tessk', recit: 'Il n\'y a que lui de vivant par ici. Il a poussé tranquille.', recompense: { echantillons: 6 } },
        ],
      },
    ],
    repaire: { id: 's1g', nom: 'Le Berceau de la Ruche', graine: 1590120009, profondeur: 5, taille: 'moyenne', particularite: 'lourde', x: 88, y: 34,
      recit: 'C\'est là que la Ruche s\'est installée. Ça tire fort vers le centre.' },
    secrets: [
      { id: 's1x', nom: 'La Forge muette', graine: 1590120011, profondeur: 4, taille: 'petite', particularite: 'morte', x: 62, y: 16, revele: 'porte', hote: 's1c',
        recit: 'Une vieille usine en orbite, plus vieille que la base. Elle n\'est sur aucune carte. On y va par une porte du Halo de Tessk.',
        objectifs: [
          { id: 's1x-epave', type: 'epave', titre: 'La forge elle-même', recit: 'Les ateliers sont en bon état. Les ouvriers, non.', recompense: { ferraille: 40, minerai: 25, noyaux: 1 } },
          { id: 's1x-debris', type: 'debris', titre: 'Les moules de coque', recit: 'Des moules avec un logo que personne ne connaît. Les murs de la base ont été coulés ici.', recompense: { donnees: 4, ferraille: 12 } },
        ] },
    ],
  },
  {
    id: 2,
    nom: 'Le Cimetière de Vesper',
    court: 'Vesper',
    couleur: '#8cb1bc',
    recit: 'C\'est là que les flottes venaient se battre, quand il y en avait encore. Il reste des milliers d\'épaves, et les drones qui les surveillent.',
    menace: { nom: 'Les Sentinelles', texte: 'Des épaves partout, et des drones qui tirent sans prévenir.', poids: { epave: 1.5, nid: 1.15 } },
    indicesRequis: 6,
    recompense: 1.4,
    question: {
      texte: 'Où est passé l\'équipage de la base ?',
      reponse: 'Il y avait quarante lits dans la cale du Croiseur, avec les noms de l\'équipage de la base. Tous vides, tous bien faits. Ils ne se sont pas enfuis. On les a fait monter un par un, et le Croiseur est parti vers la Source.',
    },
    galaxies: [
      {
        id: 's2a', nom: 'Vesper-Ossuaire', graine: 1590120101, profondeur: 6, taille: 'moyenne', particularite: 'nebuleuse', x: 14, y: 46,
        recit: 'Le centre du cimetière. Les vaisseaux sont empilés les uns sur les autres, dans une espèce de brouillard tiède.',
        objectifs: [
          { id: 's2a-epave', type: 'epave', titre: 'Le transport Isonde', recit: 'Un transport de personnel aux couleurs de la base. Les ceintures sont attachées, mais il n\'y a personne.', recompense: { ferraille: 24, donnees: 3 } },
          { id: 's2a-signal', type: 'signal', titre: 'Le registre des morts', recit: 'Une radio lit des noms de vaisseaux, avec la date où ils ont disparu. Il y en a un sans date.', recompense: { donnees: 3 }, revele: 's2x' },
          { id: 's2a-nidmere', type: 'nidmere', titre: 'Le nid-mère de l\'Ossuaire', recit: 'Il mange les épaves, plaque par plaque.', recompense: { echantillons: 6 } },
        ],
      },
      {
        id: 's2b', nom: 'Les Quais noyés', graine: 1590120102, profondeur: 7, taille: 'petite', particularite: 'nebuleuse', x: 40, y: 72,
        recit: 'Un ancien chantier de réparation, en morceaux. Il y a encore des vaisseaux accrochés aux grues.',
        objectifs: [
          { id: 's2b-survivant', type: 'survivant', titre: 'Le mécanicien Orvel', recit: 'Un homme vit dans un caisson de réparation, au milieu de débris gelés. Il connaît tous les vaisseaux qui sont passés à la base.', recompense: { ferraille: 16, minerai: 14 } },
          { id: 's2b-nid', type: 'nid', titre: 'Le nid de la grue', recit: 'Un nid pend au bout de la grande grue.', recompense: { ferraille: 16, echantillons: 4 } },
          { id: 's2b-epave', type: 'epave', titre: 'La navette du capitaine', recit: 'C\'est la navette du capitaine de la base. Il n\'est pas dedans.', recompense: { ferraille: 22, donnees: 3 } },
        ],
      },
      {
        id: 's2c', nom: 'Drahn-9', graine: 1590120103, profondeur: 8, taille: 'moyenne', particularite: 'lourde', x: 66, y: 34,
        recit: 'Une énorme étoile qui attire tout. Les épaves tombent dessus, très lentement.',
        objectifs: [
          { id: 's2c-debris', type: 'debris', titre: 'Le canot de la vigie', recit: 'Le canot du veilleur de la base, avec son carnet. La dernière nuit, ils ont appelé à l\'aide et c\'est le Croiseur qui a répondu.', recompense: { donnees: 4, ferraille: 10 } },
          { id: 's2c-epave', type: 'epave', titre: 'La frégate Sans-Nom', recit: 'Une frégate sans numéro, blindée de partout.', recompense: { ferraille: 30, minerai: 12 } },
          { id: 's2c-nidmere', type: 'nidmere', titre: 'Le nid-mère de Drahn', recit: 'La gravité l\'a tassé sur lui-même. Il est devenu énorme.', recompense: { donnees: 2, echantillons: 4 } },
        ],
      },
    ],
    repaire: { id: 's2g', nom: 'La Cale du Croiseur', graine: 1590120109, profondeur: 10, taille: 'moyenne', particularite: 'morte', x: 88, y: 58,
      recit: 'Le Croiseur est là. Il n\'y a rien d\'autre autour.' },
    secrets: [
      { id: 's2x', nom: 'Le Registre', graine: 1590120111, profondeur: 9, taille: 'petite', particularite: 'nebuleuse', x: 36, y: 14, revele: 'objectif', hote: 's2a',
        recit: 'Le nom sans date, c\'était celui d\'une galaxie. Il faut ses coordonnées pour y aller.',
        objectifs: [
          { id: 's2x-epave', type: 'epave', titre: 'L\'archive flottante', recit: 'Les archives de la flotte. C\'est fermé, mais tout est dedans.', recompense: { donnees: 6, ferraille: 20, noyaux: 1 } },
          { id: 's2x-signal', type: 'signal', titre: 'La voix du capitaine', recit: 'Un message envoyé depuis le Croiseur : « Ne venez pas nous chercher. »', recompense: { donnees: 4 } },
        ] },
      { id: 's2y', nom: 'Le Camp de Lisse', graine: 1590120112, profondeur: 9, taille: 'petite', particularite: 'lourde', x: 64, y: 84, revele: 'baie', hote: 's2b',
        recit: 'Des survivants sont cachés là. Il faut une sortie de la Baie dans le secteur pour capter leur signal.',
        objectifs: [
          { id: 's2y-survivant', type: 'survivant', titre: 'Le camp', recit: 'Ils sont douze. Ils partagent leurs réserves si on leur donne des nouvelles de la base.', recompense: { echantillons: 10, minerai: 20, noyaux: 1 } },
          { id: 's2y-nid', type: 'nid', titre: 'Le nid qui guette', recit: 'Il y a un nid juste à côté du camp. Ils n\'osent pas y toucher.', recompense: { ferraille: 20 } },
        ] },
    ],
  },
  {
    id: 3,
    nom: 'Les Voix de Morrow',
    court: 'Morrow',
    couleur: '#c6bf82',
    recit: 'Ici les radios captent des voix. Il y en a qui connaissent le prénom de Kael.',
    menace: { nom: 'Les Échos', texte: 'Il y a de faux signaux, et la contamination monte plus vite qu\'ailleurs.', poids: { signal: 1.6, anomalie: 1.6, nid: 1.2 } },
    indicesRequis: 8,
    recompense: 1.8,
    question: {
      texte: 'Qui est vraiment Kael ?',
      reponse: 'L\'Écho parlait avec la voix de Kael, et il savait des choses que Kael ne savait pas. Kael n\'est pas né à la base. On l\'a trouvé il y a trente ans, tout seul dans une capsule qui venait de Morrow. Et Morrow s\'en souvient.',
    },
    galaxies: [
      {
        id: 's3a', nom: 'Morrow', graine: 1590120201, profondeur: 11, taille: 'moyenne', particularite: 'nebuleuse', x: 14, y: 30,
        recit: 'C\'est elle qui a donné son nom au secteur. Ça chuchote sur toutes les fréquences.',
        objectifs: [
          { id: 's3a-signal', type: 'signal', titre: 'La berceuse', recit: 'Une berceuse, sur la fréquence d\'urgence. Kael la connaît par cœur et il ne sait pas pourquoi.', recompense: { donnees: 4 } },
          { id: 's3a-epave', type: 'epave', titre: 'La capsule-mère', recit: 'C\'est ce vaisseau qui a largué les capsules. Il en manque une.', recompense: { ferraille: 26, donnees: 3 }, revele: 's3x' },
          { id: 's3a-nidmere', type: 'nidmere', titre: 'Le nid-mère qui chante', recit: 'Il chante avec la même voix que le signal.', recompense: { echantillons: 8 } },
        ],
      },
      {
        id: 's3b', nom: 'Hélice-Grise', graine: 1590120202, profondeur: 12, taille: 'petite', particularite: 'lourde', x: 34, y: 70,
        recit: 'Une spirale très serrée. Les épaves y tournent en rond.',
        objectifs: [
          { id: 's3b-debris', type: 'debris', titre: 'La sonde de la base', recit: 'Une sonde partie de la base il y a trente ans. Sa mission : « ramener l\'enfant ».', recompense: { donnees: 5 } },
          { id: 's3b-nid', type: 'nid', titre: 'Le nid tisseur', recit: 'Il a tendu des fils entre les épaves.', recompense: { ferraille: 18, echantillons: 5 } },
          { id: 's3b-epave', type: 'epave', titre: 'Le chasseur de primes', recit: 'Un chasseur de primes. Il y a une photo sur son contrat.', recompense: { ferraille: 28, minerai: 14 } },
        ],
      },
      {
        id: 's3c', nom: 'Les Voix basses', graine: 1590120203, profondeur: 13, taille: 'moyenne', particularite: 'morte', x: 58, y: 44,
        recit: 'Ici les voix sont très basses. On les sent dans la poitrine plus qu\'on les entend.',
        objectifs: [
          { id: 's3c-survivant', type: 'survivant', titre: 'L\'ermite', recit: 'Un vieil homme vit ici tout seul. Il a connu la mère de quelqu\'un.', recompense: { echantillons: 8, donnees: 2 } },
          { id: 's3c-signal', type: 'signal', titre: 'Le chœur', recit: 'Des dizaines de voix disent la même phrase, avec une seconde d\'écart.', recompense: { donnees: 5 } },
          { id: 's3c-nidmere', type: 'nidmere', titre: 'Le nid-mère muet', recit: 'C\'est le seul nid-mère qui ne fait aucun bruit.', recompense: { echantillons: 8 } },
        ],
      },
      {
        id: 's3d', nom: 'Sillon d\'Aube', graine: 1590120204, profondeur: 14, taille: 'petite', particularite: 'nebuleuse', x: 76, y: 74,
        recit: 'Une longue traînée pâle. Après, c\'est le puits.',
        objectifs: [
          { id: 's3d-epave', type: 'epave', titre: 'Le berceau vide', recit: 'On s\'occupait de bébés, ici. Toutes les capsules sont parties.', recompense: { ferraille: 30, donnees: 3 } },
          { id: 's3d-nid', type: 'nid', titre: 'Le nid sentinelle', recit: 'Il garde l\'entrée du puits.', recompense: { ferraille: 20, echantillons: 6 } },
          { id: 's3d-debris', type: 'debris', titre: 'Les cartes de Morrow', recit: 'Des cartes gravées dans du métal. Elles mènent toutes au même endroit.', recompense: { donnees: 5 } },
        ],
      },
    ],
    repaire: { id: 's3g', nom: 'Le Puits d\'Écho', graine: 1590120209, profondeur: 15, taille: 'moyenne', particularite: 'nebuleuse', x: 90, y: 40,
      recit: 'Toutes les voix viennent d\'ici. L\'Écho attend en bas, et vous connaissez son visage.' },
    secrets: [
      { id: 's3x', nom: 'La Chambre de Kael', graine: 1590120211, profondeur: 14, taille: 'petite', particularite: 'morte', x: 38, y: 12, revele: 'objectif', hote: 's3a',
        recit: 'Le journal donne une position. C\'est celle de la capsule qui manquait.',
        objectifs: [
          { id: 's3x-debris', type: 'debris', titre: 'La capsule de l\'enfant', recit: 'Une capsule ouverte, avec un prénom gravé à l\'intérieur. Ce n\'est pas celui de Kael.', recompense: { donnees: 6, noyaux: 1 } },
          { id: 's3x-epave', type: 'epave', titre: 'Le navire-berceau', recit: 'Ce vaisseau protégeait la capsule. Ses moteurs sont encore chauds. Quelqu\'un est passé avant vous et l\'a réparé.', recompense: { ferraille: 40, minerai: 20 }, vaisseau: 'epave' },
        ] },
    ],
  },
  {
    id: 4,
    nom: 'Le Seuil',
    court: 'Seuil',
    couleur: '#c9604a',
    recit: 'Le dernier secteur avant la Source. Tout l\'essaim va par là.',
    menace: { nom: 'L\'essaim entier', texte: 'Il y a de tout : nids, Sentinelles, Échos. Et plus forts qu\'ailleurs.', poids: { nid: 1.8, signal: 1.2 } },
    indicesRequis: 8,
    recompense: 2.2,
    question: {
      texte: 'Qu\'y a-t-il au fond ?',
      reponse: 'C\'est un cœur. Le même que le nôtre, qui bat pareil, coincé dans la chair sous une vieille lanterne. Autour, il y a quarante lits bien faits. L\'équipage de la base l\'empêchait de se réveiller. L\'essaim ne nous attaquait pas, il cherchait l\'autre cœur, et il suivait notre lumière. Cette nuit, à la base, la faille a clignoté une fois de trop.',
    },
    galaxies: [
      {
        id: 's4a', nom: 'Le Dernier Feu', graine: 1590120301, profondeur: 16, taille: 'moyenne', particularite: 'lourde', x: 14, y: 58,
        recit: 'Une étoile encore jeune. Après, il fait sombre.',
        objectifs: [
          { id: 's4a-epave', type: 'epave', titre: 'La flotte de l\'aube', recit: 'C\'était le vaisseau du commandant, dans la dernière flotte envoyée contre la Source.', recompense: { ferraille: 32, donnees: 4 } },
          { id: 's4a-signal', type: 'signal', titre: 'L\'ordre de repli', recit: 'Un ordre de repli. Personne ne l\'a suivi.', recompense: { donnees: 5 } },
          { id: 's4a-nidmere', type: 'nidmere', titre: 'Le nid-mère du Feu', recit: 'Il s\'est mis tout près de l\'étoile, pour avoir chaud.', recompense: { echantillons: 8 } },
        ],
      },
      {
        id: 's4b', nom: 'Gorge Ardente', graine: 1590120302, profondeur: 17, taille: 'petite', particularite: 'nebuleuse', x: 36, y: 28,
        recit: 'Un long couloir de gaz brûlant. C\'est là que l\'essaim se reproduit.',
        objectifs: [
          { id: 's4b-nid', type: 'nid', titre: 'La couveuse', recit: 'Un nid gonflé d\'œufs.', recompense: { ferraille: 22, echantillons: 8 } },
          { id: 's4b-survivant', type: 'survivant', titre: 'La pilote d\'escorte', recit: 'Une pilote de la dernière flotte. Elle est vivante, et ça fait des mois qu\'elle attend dans son cockpit.', recompense: { ferraille: 18, minerai: 18 } },
          { id: 's4b-epave', type: 'epave', titre: 'Le porte-sondes', recit: 'Il faisait des cartes du Seuil. Elles s\'arrêtent d\'un coup.', recompense: { ferraille: 30, donnees: 4 } },
        ],
      },
      {
        id: 's4c', nom: 'Les Racines', graine: 1590120303, profondeur: 18, taille: 'moyenne', particularite: 'morte', x: 60, y: 66,
        recit: 'Il y a de grands filaments qui vont d\'une étoile à l\'autre.',
        objectifs: [
          { id: 's4c-debris', type: 'debris', titre: 'Un morceau de racine', recit: 'Un filament coupé, encore chaud. Ça bat.', recompense: { echantillons: 10 } },
          { id: 's4c-signal', type: 'signal', titre: 'Le pouls', recit: 'On entend la Source battre. On pourrait compter.', recompense: { donnees: 5 } },
          { id: 's4c-nidmere', type: 'nidmere', titre: 'Le nid-mère des Racines', recit: 'Tous les fils partent de lui.', recompense: { echantillons: 10 } },
        ],
      },
      {
        id: 's4d', nom: 'L\'Œil', graine: 1590120304, profondeur: 19, taille: 'petite', particularite: 'lourde', x: 80, y: 30,
        recit: 'Une galaxie ronde et pâle. Elle est tournée vers la base.',
        objectifs: [
          { id: 's4d-epave', type: 'epave', titre: 'Le Croiseur, encore', recit: 'Le même vaisseau que le Croiseur. Il y en avait deux.', recompense: { ferraille: 34, donnees: 4 } },
          { id: 's4d-nid', type: 'nid', titre: 'La paupière', recit: 'Un nid qui se referme sur tout ce qui approche.', recompense: { ferraille: 24, echantillons: 8 } },
          { id: 's4d-debris', type: 'debris', titre: 'Le premier fragment', recit: 'Un morceau de la Source, tombé au bord de l\'Œil.', recompense: { donnees: 6 } },
        ],
      },
    ],
    repaire: { id: 's4g', nom: 'La Source', graine: 1590120309, profondeur: 20, taille: 'moyenne', particularite: 'morte', x: 92, y: 62,
      recit: 'C\'est le fond. On ne va pas plus loin.', source: true },
    secrets: [
      { id: 's4x', nom: 'La base jumelle', graine: 1590120311, profondeur: 19, taille: 'petite', particularite: 'morte', x: 56, y: 14, revele: 'porte', hote: 's4b',
        recit: 'Il y a une deuxième base ici, éteinte. Elle clignotait comme la nôtre. On y va par une porte de la Gorge Ardente.',
        objectifs: [
          { id: 's4x-epave', type: 'epave', titre: 'La base jumelle', recit: 'Les couloirs sont exactement les mêmes qu\'à la base.', recompense: { ferraille: 50, donnees: 6, noyaux: 1 } },
          { id: 's4x-signal', type: 'signal', titre: 'Sa lanterne', recit: 'La lanterne s\'allume quand on approche. Elle éclaire vers la Source.', recompense: { donnees: 6 } },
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
