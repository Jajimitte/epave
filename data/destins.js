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
    dernier: ['Rien ne dit où ils sont partis. Ni s\'ils sont partis.', 'Tout est retourné, et toujours pas un mot d\'adieu. On ne quitte pas un vaisseau comme ça.'],
  },

  froid: {
    poids: 19, patine: 'gel', part: 0.55, teinte: { lampe: 0xa9c8dc, neon: 0xb4d6ea, air: 0x0f1920 }, mortes: 0.1,
    air: { couleur: [0.78, 0.9, 1], chute: -0.05, presence: 0.09 }, souffle: 0.5,
    bruits: [['coque-plie', 3, 0.35], ['coque-plie', -4, 0.4], ['impact-os', 7, 0.25, [0, 0.09]], ['impact-os', 4, 0.22, [0, 0.31, 0.37]], ['grincement', 5, 0.8]],
    effet: { vitesse: 0.82 }, conseil: 'Le froid les ralentit', releve: 'Aucune chaleur à bord. Tout a gelé.',
    arrivee: ['Le chauffage a lâché le premier. Le reste a suivi.', 'Du givre sur la porte intérieure. Ici, personne ne respire plus depuis longtemps.'],
    dernier: ['Le givre tient encore aux gants. Il mettra longtemps à partir.', 'Ils ne sont pas morts d\'un coup. Ils se sont serrés les uns contre les autres, et ils ont attendu.'],
    salles: {
      c: ['Mes bottes craquent. Ça porte loin, le givre.'], A: ['Les sangles sont raides comme du bois. Rien n\'a bougé depuis le gel.'],
      R: ['Des rations intactes. Ils n\'ont pas eu faim. Ils ont eu froid.'], Q: ['Trois couvertures sur le même lit. Ils ont fini par se serrer.'],
      I: ['Le thermomètre s\'est arrêté à moins quarante. L\'aiguille ne va pas plus bas.'], L: ['Les flacons ont éclaté sur place. Le contenu tient encore debout.'],
      M: ['Le générateur a un manteau de glace. Il a dû tourner jusqu\'à la fin.'], P: ['Les vitres sont prises de l\'intérieur. C\'est leur souffle.'],
    },
    ecrits: ['RESTEZ ENSEMBLE', 'NE DORMEZ PAS', '- 41', 'LE FROID LES RALENTIT', 'JOUR 9 SANS CHAUFFAGE'],
  },

  feu: {
    poids: 19, patine: 'suie', part: 0.5, teinte: { lampe: 0xe08a48, neon: 0xff9a50, air: 0x1b0f07 }, mortes: 0.2,
    air: { couleur: [0.85, 0.72, 0.6], chute: -0.12, presence: 0.075 }, braises: true,
    bruits: [['impact-os', 10, 0.2, [0, 0.07, 0.19, 0.42]], ['impact-os', 8, 0.18, [0, 0.12, 0.5]], ['douille', -7, 1, [0, 0.6]], ['impact-coque', -13, 0.32], ['goutte', -7, 0.8]],
    effet: { pas: 0.6 }, conseil: 'La cendre étouffe tes pas', releve: 'La coque a chauffé. Il y a eu un incendie.',
    arrivee: ['Ça sent encore le brûlé, même à travers les filtres.', 'Le feu est passé par ici. Il n\'a pas tout pris.'],
    dernier: ['Ça sentira la suie jusqu\'au prochain sas.', 'Ce n\'était pas un accident. Ils ont mis le feu chez eux, puis ils ont fermé derrière.'],
    salles: {
      c: ['La suie s\'arrête d\'un coup, à hauteur d\'épaule. On rampait, à la fin.'], A: ['Les caisses ont tenu. Pas ceux qui les gardaient.'],
      R: ['Tout ce qui se mange a brûlé en premier.'], Q: ['Les matelas ont fondu sur les ressorts.'],
      I: ['Des bandages entamés, partout. Ils ont essayé.'], L: ['C\'est parti d\'ici. Exprès, je crois.'],
      M: ['Les extincteurs sont vides, rangés contre le mur. Un par un.'], P: ['Quelqu\'un a coupé l\'air du vaisseau pour étouffer le feu. Il savait ce qu\'il faisait.'],
    },
    ecrits: ['ON A MIS LE FEU EXPRÈS', 'ILS BRÛLENT MAL', 'FERMEZ DERRIÈRE VOUS', 'PLUS D\'AIR PONT 2', 'PARDON'],
  },

  lutte: {
    poids: 19, patine: 'souffle', part: 0.18, teinte: { lampe: 0xe8c08a, neon: 0xffc888, air: 0x16120b }, mortes: 0.25,
    air: { couleur: [1, 0.92, 0.8], chute: 0.03, presence: 0.04 }, combat: true,
    bruits: [['douille', -1, 0.9, [0, 0.13]], ['radio', -4, 0.7, [0, 0.55]], ['porte-coup', -7, 0.2, [0, 0.5]], ['grincement', -7, 1]],
    effet: { balles: 1.5 }, conseil: 'On s\'est battu ici : les caisses gardent plus de balles', releve: 'Des impacts, tirés de l\'intérieur.',
    arrivee: ['Des douilles jusque dans le sas. Ils tiraient vers l\'intérieur.', 'Des barricades. Et elles sont tournées du mauvais côté.'],
    dernier: ['Des trous plein les murs, et plus personne pour dire qui avait raison.', 'Ils se sont battus jusqu\'au dernier pour ce vaisseau. Le dernier n\'a pas su quoi en faire.'],
    salles: {
      c: ['Des impacts à hauteur d\'homme. Rien d\'autre ici n\'a cette taille.'], A: ['Ils se sont retranchés derrière la cargaison. Quelques heures, pas plus.'],
      R: ['On s\'est battu pour ça. Pour des boîtes.'], Q: ['Chacun avait poussé son casier devant la porte.'],
      I: ['Les blessés des deux camps, dans la même pièce.'], L: ['La serrure a été forcée de l\'intérieur.'],
      M: ['Celui qui tenait la machine tenait le vaisseau.'], P: ['La porte de la passerelle a pris vingt balles. Elle ne s\'est ouverte pour personne.'],
    },
    ecrits: ['LE CAPITAINE MENT', 'PAS UN PAS DE PLUS', 'ON VOTE CE SOIR', 'PONT 1 : À NOUS', 'ILS LE SAVAIENT'],
  },

  chair: {
    poids: 19, patine: 'chair', part: 0.42, teinte: { lampe: 0xd88a68, neon: 0xe89a78, air: 0x1a0d09 }, mortes: 0.2,
    air: { couleur: [1, 0.66, 0.5], chute: 0.05, presence: 0.075 }, vivant: 0.6,
    bruits: [['membre', -8, 0.28], ['impact-chair', -9, 0.22, [0, 0.7]], ['goutte', -9, 1.2, [0, 0.8, 1.7]], ['essaim-passe', -9, 0.2]],
    effet: { pas: 1.35 }, conseil: 'Ici, tout sent tes pas · C : marcher sans bruit', releve: 'La coque est tiède. Elle ne devrait pas l\'être.',
    arrivee: ['Les murs sont tièdes. Un vaisseau mort, ce n\'est pas tiède.', 'Ça a poussé. Ça a pris son temps, et ça a tout pris.'],
    dernier: ['Bien nettoyer les bottes avant le carré. Deux fois.', 'Ça n\'a pas pris ce vaisseau de force. Quelqu\'un lui a ouvert, et l\'a nourri.'],
    salles: {
      c: ['Sous mes pieds, ça cède un peu. Puis ça revient.'], A: ['La soute n\'est plus une soute. C\'est un garde-manger.'],
      R: ['Les étagères sont encore là, dessous. Ça a gardé la forme.'], Q: ['Les lits sont pleins. Je ne regarde pas mieux.'],
      I: ['Les perfusions sont branchées aux murs. Dans ce sens-là.'], L: ['Ils l\'ont nourri. Il y a un carnet, avec des heures.'],
      M: ['Le générateur bat. Ce n\'est pas le générateur.'], P: ['Ça s\'arrête juste avant la vitre. Comme si ça regardait dehors.'],
    },
    ecrits: ['ÇA NE FAIT PAS MAL', 'IL A FAIM DE LUMIÈRE', 'NE TOUCHEZ PAS LES MURS', 'ON EST PLUS NOMBREUX ICI', 'ÉCOUTEZ-LE GRANDIR'],
  },
};
