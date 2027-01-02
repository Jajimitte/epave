// La base à pied : ce qu'il y a dans chaque salle selon ce qu'on y a bâti. Le plan est dans src/baseNiveau.js, les meubles
// dans src/visiereFoyer.js, les terrains et les coûts dans data/base.js.
//
// SALLES_BASE[bâtiment] : t, sorte de salle (lumière et murs, voir src/visiereMonde.js) ; murs[k], ce qu'on ajoute au niveau k + 1 ;
//   poses[k], les gros objets du même niveau ; tapis et fils (guirlandes) à partir du niveau donné.
// Un meuble de plus à chaque niveau : on voit ce qu'on a payé.

export const SALLES_BASE = {
  chantier: { t: 'M', murs: [['etabli', 'outils', 'rayon:boites'], ['moteur', 'affiche:chantierBase', 'outils'], ['etabli', 'rayon:boites', 'ballots']], poses: [[], [], ['drone']], fils: 3 },
  atelier: { t: 'R', murs: [['etabli', 'ratelier', 'affiche:consigne'], ['ratelier', 'rayon:boites'], ['ratelier', 'outils', 'etabli']], poses: [[], [], []], fils: 2 },
  labo: { t: 'L', murs: [['pharmacie', 'rayon:bocaux'], ['rayon:bocaux', 'affiche:prelevements'], ['pharmacie', 'bac']], poses: [['cryo'], ['moniteur'], ['cryo']] },
  marche: { t: 'Q', murs: [['rayon:boites', 'ballots', 'affiche:prixBase'], ['rayon:lampes', 'ballots', 'rayon:bocaux'], ['rayon:vaisselle', 'ballots']], poses: [[], [], []], comptoir: true, tapis: ['raye', 2], fils: 1 },
  cartographie: { t: 'P', murs: [['cartes', 'affiche:route'], ['classeur', 'affiche:route'], ['cartes', 'classeur']], poses: [['decorConsole'], [], ['decorConsole']], tapis: ['raye', 3] },
  archives: { t: 'R', murs: [['classeur', 'classeur', 'affiche:noms'], ['classeur', 'rayon:boites'], ['classeur', 'rayon:lampes']], poses: [[], ['decorConsole'], []], tapis: ['carreaux', 2], fils: 3 },
  infirmerie: { t: 'I', murs: [['pharmacie'], ['rayon:bocaux', 'affiche:mains'], ['pharmacie', 'pousses']], poses: [['brancard', 'moniteur'], ['couchette'], ['couchette']] },
  baie: { t: 'Q', murs: [['ratelier', 'ballots', 'affiche:sorties'], ['rayon:boites', 'ballots'], ['ratelier', 'rayon:lampes']], poses: [['couchette'], ['couchette'], ['drone']], fils: 2 },
  serre: { t: 'L', murs: [['bac', 'bac', 'pousses'], ['bac', 'pousses'], ['bac', 'bac']], poses: [[], [], []], fils: 1 },
  'bloc-medical': { t: 'I', murs: [['pharmacie', 'rayon:bocaux'], ['pharmacie', 'affiche:lavage'], ['rayon:bocaux']], poses: [['brancard', 'moniteur'], ['moniteur'], ['brancard']] },
  generateur: { t: 'M', murs: [['outils'], ['moteur', 'rayon:boites'], ['etabli', 'outils']], poses: [['generateur'], ['decorConsole'], []] },
  'rayon-tracteur': { t: 'P', murs: [['treuil', 'outils'], ['classeur', 'affiche:remorque'], ['treuil']], poses: [['decorConsole', 'fauteuil'], [], ['decorConsole']] },
};
// Le hall : là où l'on vit entre deux sorties. Il se remplit avec la base (compté en bâtiments debout).
export const HALL = { murs: [[4, 'tablee'], [5, 'marmite'], [5, 'rayon:vaisselle'], [6, 'tablee'], [6, 'affiche:regles'], [7, 'couchage'], [8, 'linge'], [9, 'jouets'], [10, 'pousses']], fils: 6, tapis: 5 };

// L'allure de chacun, d'après son portrait (assets/visages/<id>.webp) ; format : src/visages.js.
export const CORPS = {
  ilse: { tete: 'lise', corps: 'rocher', poil: ['#a9b8d6', 1.5], peau: '#fff0e6', habit: '#b8ad96', forme: { largeur: 0.95, long: 1.05, nez: 1.15, joues: 0.95 } },
  maren: { tete: 'garance', corps: 'garance', poil: '#3c302a', peau: '#a88a78', habit: '#c9a27c', forme: { largeur: 1.03, machoire: 1.05, nez: 1.1 } },
  aron: { tete: 'tomas', corps: 'paul', poil: '#8a6a50', peau: '#f6e4da', habit: '#a4aeb0', forme: { largeur: 0.96, long: 1.05, nez: 1.2, menton: 1.1 } },
  hesse: { tete: 'yse', corps: 'yse' },
  orvel: { tete: 'lothar', corps: 'lothar', poil: '#7a5f4a', peau: '#cfa892', forme: { largeur: 1.05, machoire: 1.08, nez: 1.2 } },
  vasko: { tete: 'lothar', corps: 'seraphin', peau: '#c3ccd4', poil: '#2c2a2a', habit: '#8b9098', forme: { largeur: 0.92, long: 1.07, nez: 1.3, joues: 0.9, menton: 1.2 } },
  rhea: { tete: 'mirek', corps: 'mirek', peau: '#f4ddd0', forme: { machoire: 1.05, nez: 1.05 } },
};

export const AFFICHES_BASE = {
  chantierBase: { fond: '#c3bda9', encre: '#22251f', lignes: ['CHANTIER', '', 'Couper les pompes', 'Caler la coque', 'Compter les clés', '', 'APRÈS, pas avant'] },
  prixBase: { fond: '#2a2f2b', encre: '#d9d2bd', lignes: ['COMPTOIR', '', 'On pèse', 'On compte', 'On paie', '', 'DANS CET ORDRE'] },
  prelevements: { fond: '#20292b', encre: '#a9c9c4', lignes: ['PRÉLÈVEMENTS', '', 'Gants', 'Pince longue', 'Bocal fermé', '', 'JAMAIS À MAIN NUE'] },
  sorties: { fond: '#b9ab8c', encre: '#2b241a', lignes: ['SORTIES', '', 'Dire où on va', 'Dire pour combien', 'Revenir'] },
  lavage: { fond: '#20292b', encre: '#dcd3b8', lignes: ['LAVE-TOI', 'LES MAINS', '', 'Encore'] },
  remorque: { fond: '#c3bda9', encre: '#6a2415', lignes: ['REMORQUAGE', '', 'Personne sous', 'le câble', '', 'PERSONNE'] },
  regles: { fond: '#cbbf9f', encre: '#2b2a25', lignes: ['ICI', '', 'On range son bol', 'On éteint derrière soi', 'On ne dit pas', 'où est la base'] },
};

export const TEXTES_BASE_PIED = {
  nom: 'La base', hall: 'Le hall', quai: 'Le quai', faille: 'La grande porte', couloirs: ['Couloir ouest', 'Couloir est'], sas: 'Sas du vaisseau', vide: 'Salle vide',
  objectif: 'X pour partir en expédition', partir: 'Partir', sortir: 'Partir en expédition ? Appuie encore sur X', verbeSas: 'Partir en expédition',
  construire: 'Construire ici', ouvrir: 'Ouvrir', regarder: 'Regarder', repondre: 'Répondre', lire: 'Lire', parler: 'Parler',
  regie: 'Borne de la Régie', journal: 'Le registre', appel: 'Appel : {titre}',
  touches: [['Z Q S D', 'marcher'], ['Souris', 'regarder'], ['Clic ou E', 'utiliser, parler'], ['X', 'partir en expédition'], ['L', 'lampe'], ['Échap', 'rendre la souris']],
  attente: 'La pression remonte dans le sas…',
  bornes: { libre: ['SALLE LIBRE', 'COURANT : COUPÉ', '', '> CONSTRUIRE'], niveau: 'NIVEAU', pret: '> AMÉLIORER', ouvrir: '> OUVRIR', crise: '> URGENCE', arrive: '> QUELQU\'UN ATTEND', regie: ['RÉGIE', '', '> ORDRE EN COURS'], regiePrete: ['RÉGIE', '', '> ORDRE REMPLI'], registre: ['REGISTRE', '', '> LIRE'], porte: ['GRANDE PORTE', '', '> REGARDER'], appel: ['RADIO DU QUAI', 'APPEL EN ATTENTE', '> RÉPONDRE'] },
  deplacerOu: 'Dans quelle salle ?', salle: 'Salle {n}', aile: ['aile ouest', 'aile est'], libre: 'libre', echange: 'échange avec {nom}',
};
