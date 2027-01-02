// Ce qui est arrivé à chaque épave. Tiré de sa graine : la même épave garde la même histoire.
// poids : chance ; patine : ce qui couvre les matières (src/visiereDestins.js) ; teinte : couleurs vers lesquelles
// glissent les lampes et l'air, et de combien (part) ; mortes : part des plafonniers éteints en plus ;
// air : la poussière en suspension (couleur, chute en m/s, présence) ; souffle : buée dans le casque ;
// vivant : la chair remplace une partie des meubles ; arrivee : ce que Kael pense dans le sas ;
// bruits : ce qu'on entend au loin, plus souvent que les bruits de la salle (data/sons.js) : [son, demi-tons, volume,
//   secondes de chaque coup] ; dosés pour arriver tous vers -21 à -25 dB, comme eux ;
// effet : ce que ça change en direct : vitesse des créatures, pas (ce qu'elles entendent des vôtres), balles trouvées ;
// conseil : comment on le dit au joueur ; releve : ce que montre le panneau de l'épave avant d'aborder ;
// dernier : ce qu'il en dit en repartant : [ressorti vite, presque tout fouillé] ;
// salles : ce qu'il pense en entrant quelque part ; ecrits : ce qui est écrit sur les murs.

export const DESTINS = {
  abandon: { // rien de spécial : partis, ou pas
    poids: 24,
    dernier: ['Aucune idée d\'où ils sont passés. Ni s\'ils sont vraiment partis.', 'J\'ai retourné tout le vaisseau et j\'ai pas trouvé un seul mot. C\'est bizarre, quand même.'],
  },

  froid: {
    poids: 19, patine: 'gel', part: 0.55, teinte: { lampe: 0xa9c8dc, neon: 0xb4d6ea, air: 0x0f1920 }, mortes: 0.1,
    air: { couleur: [0.78, 0.9, 1], chute: -0.05, presence: 0.09 }, souffle: 0.5,
    bruits: [['coque-plie', 3, 0.35], ['coque-plie', -4, 0.4], ['impact-os', 7, 0.25, [0, 0.09]], ['impact-os', 4, 0.22, [0, 0.31, 0.37]], ['grincement', 5, 0.8]],
    effet: { vitesse: 0.82 }, conseil: 'Le froid les ralentit', releve: 'Plus aucune chaleur à bord. Tout est gelé.',
    arrivee: ['Le chauffage a dû lâcher en premier. Après, c\'est allé vite.', 'Il y a du givre sur la porte. Ça doit faire longtemps que c\'est comme ça.'],
    dernier: ['J\'ai encore du givre plein les gants.', 'Ils se sont mis tous ensemble pour avoir moins froid. Ça a pas suffi.'],
    salles: {
      c: ['Ça craque quand je marche. On doit m\'entendre de loin.'], A: ['Les sangles sont toutes raides. Rien a bougé depuis.'],
      R: ['Il restait à manger. C\'est pas ça qui les a tués.'], Q: ['Trois couvertures sur le même lit.'],
      I: ['Le thermomètre est bloqué à moins quarante. Il descend pas plus bas.'], L: ['Les flacons ont éclaté et le produit est resté debout, tout gelé.'],
      M: ['Le générateur est pris dans la glace. Il a dû tourner jusqu\'au bout.'], P: ['Les vitres sont gelées de l\'intérieur. C\'est leur buée.'],
    },
    ecrits: ['RESTEZ ENSEMBLE', 'NE DORMEZ PAS', '- 41', 'LE FROID LES RALENTIT', 'JOUR 9 SANS CHAUFFAGE'],
  },

  feu: {
    poids: 19, patine: 'suie', part: 0.5, teinte: { lampe: 0xe08a48, neon: 0xff9a50, air: 0x1b0f07 }, mortes: 0.2,
    air: { couleur: [0.85, 0.72, 0.6], chute: -0.12, presence: 0.075 }, braises: true,
    bruits: [['impact-os', 10, 0.2, [0, 0.07, 0.19, 0.42]], ['impact-os', 8, 0.18, [0, 0.12, 0.5]], ['douille', -7, 1, [0, 0.6]], ['impact-coque', -13, 0.32], ['goutte', -7, 0.8]],
    effet: { pas: 0.6 }, conseil: 'Avec la cendre, on t\'entend moins marcher', releve: 'La coque a chauffé. Il y a eu un incendie à bord.',
    arrivee: ['Ça sent le brûlé. Même avec le casque.', 'Il y a eu le feu ici. Il reste des trucs, on dirait.'],
    dernier: ['Je vais sentir la fumée pendant une semaine.', 'C\'était pas un accident. Ils ont mis le feu eux-mêmes et ils ont fermé la porte.'],
    salles: {
      c: ['Plus de suie en dessous d\'un mètre. Ils ont dû finir à quatre pattes.'], A: ['Les caisses ont tenu, au moins.'],
      R: ['Tout ce qui se mangeait a brûlé.'], Q: ['Les matelas ont fondu sur les ressorts.'],
      I: ['Des bandages partout. Quelqu\'un a essayé de les soigner.'], L: ['C\'est parti d\'ici, le feu. Et je crois que c\'était voulu.'],
      M: ['Les extincteurs sont tous vides. Ils les ont rangés contre le mur.'], P: ['Quelqu\'un a coupé l\'air pour étouffer le feu. Il restait du monde à bord.'],
    },
    ecrits: ['ON A MIS LE FEU EXPRÈS', 'ILS BRÛLENT MAL', 'FERMEZ DERRIÈRE VOUS', 'PLUS D\'AIR PONT 2', 'PARDON'],
  },

  lutte: {
    poids: 19, patine: 'souffle', part: 0.18, teinte: { lampe: 0xe8c08a, neon: 0xffc888, air: 0x16120b }, mortes: 0.25,
    air: { couleur: [1, 0.92, 0.8], chute: 0.03, presence: 0.04 }, combat: true,
    bruits: [['douille', -1, 0.9, [0, 0.13]], ['radio', -4, 0.7, [0, 0.55]], ['porte-coup', -7, 0.2, [0, 0.5]], ['grincement', -7, 1]],
    effet: { balles: 1.5 }, conseil: 'On s\'est battu ici : il y a plus de balles dans les caisses', releve: 'Il y a des impacts de balles, tirés de l\'intérieur.',
    arrivee: ['Il y a des douilles jusque dans le sas. Ils tiraient vers l\'intérieur.', 'Une barricade. Mais elle est tournée du mauvais côté.'],
    dernier: ['Il y a des trous partout. Je sais même pas pour quoi ils se battaient.', 'Ils se sont tous tués pour garder ce vaisseau. Et il est toujours là, lui.'],
    salles: {
      c: ['Les impacts sont à hauteur d\'homme. Ils se tiraient dessus entre eux.'], A: ['Ils s\'étaient cachés derrière les caisses. Ça a pas dû durer longtemps.'],
      R: ['Ils se sont battus pour des boîtes de conserve.'], Q: ['Ils ont tous mis leur casier devant la porte.'],
      I: ['Il y avait des blessés des deux camps. Ils les ont mis dans la même pièce.'], L: ['La serrure a été forcée de l\'intérieur.'],
      M: ['C\'est ici qu\'ils se sont le plus battus. Sans le générateur, t\'as plus rien.'], P: ['La porte a pris vingt balles et elle a pas bougé.'],
    },
    ecrits: ['LE CAPITAINE MENT', 'PAS UN PAS DE PLUS', 'ON VOTE CE SOIR', 'PONT 1 : À NOUS', 'ILS LE SAVAIENT'],
  },

  chair: {
    poids: 19, patine: 'chair', part: 0.42, teinte: { lampe: 0xd88a68, neon: 0xe89a78, air: 0x1a0d09 }, mortes: 0.2,
    air: { couleur: [1, 0.66, 0.5], chute: 0.05, presence: 0.075 }, vivant: 0.6,
    bruits: [['membre', -8, 0.28], ['impact-chair', -9, 0.22, [0, 0.7]], ['goutte', -9, 1.2, [0, 0.8, 1.7]], ['essaim-passe', -9, 0.2]],
    effet: { pas: 1.35 }, conseil: 'Ici, ils sentent tes pas dans le sol · C : marcher sans bruit', releve: 'La coque est tiède. C\'est pas normal.',
    arrivee: ['Les murs sont tièdes. Ça devrait pas, il y a plus de courant.', 'Ça a poussé partout. Ça doit faire des mois.'],
    dernier: ['Faut que je nettoie mes bottes avant de remonter. Deux fois.', 'Il y avait quelqu\'un pour s\'en occuper. On l\'a laissé pousser exprès.'],
    salles: {
      c: ['Le sol est mou. Ça remonte quand je lève le pied.'], A: ['Il y a des trucs accrochés au plafond. Je veux pas savoir.'],
      R: ['On voit encore les étagères, en dessous.'], Q: ['Il y a quelque chose dans les lits. Je regarde pas.'],
      I: ['Les perfusions sont branchées sur le mur. C\'est lui qu\'ils nourrissaient.'], L: ['Ils lui donnaient à manger. Il y a un carnet, avec les heures.'],
      M: ['Ça bat, dans le générateur. C\'est pas le générateur.'], P: ['Ça s\'arrête juste avant la vitre. On dirait que ça regarde dehors.'],
    },
    ecrits: ['ÇA NE FAIT PAS MAL', 'IL A FAIM DE LUMIÈRE', 'NE TOUCHEZ PAS LES MURS', 'ON EST PLUS NOMBREUX ICI', 'ÉCOUTEZ-LE GRANDIR'],
  },
};
