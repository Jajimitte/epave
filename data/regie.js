// La Régie : elle possède tout, et le Phare est l'une de ses concessions. Aucune logique ici (src/regie.js).
//
// Fil de l'histoire : la Régie a creusé ce rocher, y a logé quarante gardes, puis l'a rayé de ses cartes.
// Soixante ans plus tard, elle y renvoie quelqu'un « remettre en service ». Elle ne dit jamais ce qu'elle
// sait du coeur ; ses lettres le laissent deviner, et la dernière le dit. À lire avec data/coeur.js.
//
// - COTES : le rang de Kael à ses yeux, selon les ordres remplis (seuil).
// - ORDRES : genre « livrer » (cout, pris dans les réserves) ou « faire » (compte : sorties, niveaux,
//   objectifs, journaux ; n à faire depuis que l'ordre est reçu). gain : versé aux réserves. min : ordres
//   déjà remplis ; boucle : [min, max]. Jamais de délai, jamais de punition : on peut toujours en changer.

export const COTES = [
  { seuil: 0, nom: 'Provisoire' },
  { seuil: 3, nom: 'Exploitant' },
  { seuil: 7, nom: 'Concessionnaire' },
  { seuil: 12, nom: 'Intendant' },
  { seuil: 18, nom: 'Titulaire' },
];

export const ORDRES = [
  { id: 'reprise', genre: 'faire', compte: 'sorties', n: 1, min: 0, boucle: [0, 3], gain: { ferraille: 20 },
    titre: 'Reprise d\'activité', texte: 'Faites une sortie et revenez. La Régie veut savoir s\'il reste quelqu\'un à cette adresse.' },
  { id: 'batir', genre: 'faire', compte: 'niveaux', n: 2, min: 1, boucle: [0, 3], gain: { minerai: 18, donnees: 2 },
    titre: 'Remise en service', texte: 'Terminez deux chantiers, neufs ou agrandis. Tout ce que vous construisez ici lui appartient, pour rappel.' },
  { id: 'routes', genre: 'faire', compte: 'objectifs', n: 2, min: 2, boucle: [0, 3], gain: { noyaux: 1, ferraille: 16 },
    titre: 'Réouverture des routes', texte: 'Terminez deux objectifs de secteur. Une route fermée, ce sont des péages en moins.' },
  { id: 'ferraille', genre: 'livrer', cout: { ferraille: 45 }, min: 2, boucle: [0, 3], gain: { noyaux: 1, donnees: 2 },
    titre: 'Redevance en acier', texte: 'Rapportez quarante-cinq de ferraille. Ces vaisseaux étaient à elle, elle veut les récupérer au poids.' },
  { id: 'journaux', genre: 'faire', compte: 'journaux', n: 1, min: 3, boucle: [0, 3], gain: { donnees: 6 },
    titre: 'Écrits égarés', texte: 'Rapportez un journal d\'équipage. Il n\'est pas nécessaire de le lire. La Régie préfère que vous ne le lisiez pas.' },
  { id: 'tournee', genre: 'faire', compte: 'sorties', n: 3, min: 3, boucle: [0, 3], gain: { ferraille: 34, minerai: 12 },
    titre: 'Tournée', texte: 'Faites trois sorties. Les retours sont comptés à part.' },
  { id: 'vivant', genre: 'livrer', cout: { echantillons: 14 }, min: 5, boucle: [0, 3], gain: { noyaux: 2 },
    titre: 'Prélèvement vivant', texte: 'Rapportez quatorze échantillons. « Vivants » est souligné deux fois.' },
  { id: 'minerai', genre: 'livrer', cout: { minerai: 40 }, min: 5, boucle: [0, 3], gain: { ferraille: 60, donnees: 3 },
    titre: 'Redevance en minerai', texte: 'Rapportez quarante de minerai. Le rocher n\'existe pas sur ses cartes, mais le minerai l\'intéresse.' },
  { id: 'lumiere', genre: 'faire', compte: 'niveaux', n: 3, min: 7, boucle: [0, 3], gain: { noyaux: 2, minerai: 20 },
    titre: 'Hausse de consommation', texte: 'Gagnez trois niveaux de bâtiment, où vous voulez. Ce qui l\'intéresse, c\'est votre consommation d\'énergie.' },
  { id: 'mues', genre: 'livrer', cout: { echantillons: 26 }, min: 8, boucle: [1, 3], gain: { noyaux: 3, donnees: 6 },
    titre: 'Mues et chitine', texte: 'Rapportez vingt-six échantillons, si possible pris autour de la porte. Elle a joint des gants d\'enfant : « les nôtres sont trop grands pour attraper les plus petits ».' },
];

export const TEXTES_REGIE = {
  nom: 'La Régie',
  devise: 'La Régie pourvoit.',
  ordre: 'Ordre {n}',
  cote: 'Cote',
  coteSuite: '{nom}. Encore {n} pour passer {suite}.',
  coteFin: '{nom}. C\'est le grade le plus haut. Pour quelqu\'un de vivant, en tout cas.',
  lettre: 'Dernière lettre',
  encaisser: 'Transmettre',
  avance: 'Fait',
  enCours: '{fait} sur {n}',
  pret: 'À transmettre',
  autre: 'Demander un autre ordre',
  autreAide: 'Pas de date limite. On peut changer d\'ordre quand on veut.',
  recu: 'Ordre rempli. {devise}',
  promu: 'Nouvelle cote : {nom}. {devise}',
  journal: 'Régie : « {titre} », rempli.',
  bilan: 'Régie · {titre}',
  // Une lettre par étape : gardiens abattus (première boucle), puis boucles, puis l'éclosion.
  lettres: [
    'À l\'exploitant de la concession 40. Nous vous rappelons que l\'air, le vaisseau et le rocher sont à nous, et qu\'ils vous sont prêtés. Merci de remettre en marche tout ce qui peut l\'être. Pour la porte, ne vous en occupez pas.',
    'Très bien, pour la Ruche. C\'était un de nos quarante gardes, il ne répondait plus depuis longtemps. Nous n\'allons pas le remplacer. Votre compteur d\'énergie, par contre, est excellent.',
    'Vous demandez pourquoi le Croiseur portait nos couleurs. Il ne les portait pas. Nous vous envoyons une nouvelle photo.',
    'Trois sur quatre ! Au bureau, on a sonné la cloche. Elle n\'avait pas servi depuis soixante ans. Deux collègues ont pleuré.',
    'Tout est prêt chez vous, et chez nous aussi. Une seule consigne, et ce n\'est pas un ordre : laissez-la manger.',
  ],
  lettresBoucle: [
    null,
    'Votre compteur est arrivé au bout, nous en avons fait poser un plus grand. Les taches sur la roche sont normales. Merci de ne pas les gratter.',
    'Vous écrivez que la porte cicatrise. Chez nous on dit « grossesse », mais on voit ce que vous voulez dire.',
    'Sur votre dossier, quelqu\'un a écrit un seul mot à la main : « nourrice ». Nous n\'avons jamais donné de meilleure note.',
  ],
  lettreNee: 'Concession 40 : dossier fermé. Nos quarante gardes l\'ont empêchée de manger pendant soixante ans. Vous, vous l\'avez élevée en quelques mois. Elle est à nous, comme tout le reste, même si elle ne le sait pas encore. Merci pour votre travail.',
};

// Le signe : un anneau ouvert vers le haut, et la quille qui le traverse (24 x 24). Repris au pochoir dans les épaves.
export const SIGNE_REGIE = '<path d="M8.1 4.1A9 9 0 1 0 15.9 4.1L14.8 6.9A6 6 0 1 1 9.2 6.9Z"/><path d="M12 1.5l1.9 3.2V17L12 20.2 10.1 17V4.7Z"/>';
