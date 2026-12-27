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
    titre: 'Reprise d\'activité', texte: 'Sortir une fois, et rentrer. La Régie doit savoir si la concession a encore un exploitant.' },
  { id: 'batir', genre: 'faire', compte: 'niveaux', n: 2, min: 1, boucle: [0, 3], gain: { minerai: 18, donnees: 2 },
    titre: 'Remise en service', texte: 'Deux chantiers terminés, neufs ou agrandis. Tout ce qui s\'allume ici lui appartient déjà.' },
  { id: 'routes', genre: 'faire', compte: 'objectifs', n: 2, min: 2, boucle: [0, 3], gain: { noyaux: 1, ferraille: 16 },
    titre: 'Réouverture des routes', texte: 'Deux objectifs de secteur. Une route fermée est un péage perdu.' },
  { id: 'ferraille', genre: 'livrer', cout: { ferraille: 45 }, min: 2, boucle: [0, 3], gain: { noyaux: 1, donnees: 2 },
    titre: 'Redevance en acier', texte: 'Quarante-cinq de ferraille. Ces coques étaient à elle ; vous les lui rendez au poids.' },
  { id: 'journaux', genre: 'faire', compte: 'journaux', n: 1, min: 3, boucle: [0, 3], gain: { donnees: 6 },
    titre: 'Écrits égarés', texte: 'Un journal d\'équipage, trouvé dans une épave. Les lire n\'est pas demandé. Ne pas les avoir lus serait apprécié.' },
  { id: 'tournee', genre: 'faire', compte: 'sorties', n: 3, min: 3, boucle: [0, 3], gain: { ferraille: 34, minerai: 12 },
    titre: 'Tournée', texte: 'Trois sorties. Le rendement se mesure en départs ; les retours sont comptés à part.' },
  { id: 'vivant', genre: 'livrer', cout: { echantillons: 14 }, min: 5, boucle: [0, 3], gain: { noyaux: 2 },
    titre: 'Prélèvement vivant', texte: 'Quatorze échantillons. « Vivants » est souligné deux fois.' },
  { id: 'minerai', genre: 'livrer', cout: { minerai: 40 }, min: 5, boucle: [0, 3], gain: { ferraille: 60, donnees: 3 },
    titre: 'Redevance en minerai', texte: 'Quarante de minerai, tirés d\'un rocher qui, sur ses cartes, n\'existe pas.' },
  { id: 'lumiere', genre: 'faire', compte: 'niveaux', n: 3, min: 7, boucle: [0, 3], gain: { noyaux: 2, minerai: 20 },
    titre: 'Hausse de consommation', texte: 'Trois niveaux de plus, n\'importe où. Elle ne demande pas ce que vous bâtissez. Elle demande combien cela tire.' },
  { id: 'mues', genre: 'livrer', cout: { echantillons: 26 }, min: 8, boucle: [1, 3], gain: { noyaux: 3, donnees: 6 },
    titre: 'Mues et chitine', texte: 'Vingt-six échantillons, pris autour de la porte de préférence. Elle a joint des gants d\'enfant : « les nôtres sont trop grands pour les plus petites ».' },
];

export const TEXTES_REGIE = {
  nom: 'La Régie',
  devise: 'La Régie pourvoit.',
  ordre: 'Ordre {n}',
  cote: 'Cote',
  coteSuite: '{nom}. Encore {n} pour passer {suite}.',
  coteFin: '{nom}. Il n\'y a rien au-dessus, pour quelqu\'un qui est vivant.',
  lettre: 'Dernière lettre',
  encaisser: 'Transmettre',
  avance: 'Fait',
  enCours: '{fait} sur {n}',
  pret: 'À transmettre',
  autre: 'Demander un autre ordre',
  autreAide: 'Aucun délai. Changer d\'ordre ne coûte rien.',
  recu: 'Ordre rempli. {devise}',
  promu: 'Nouvelle cote : {nom}. {devise}',
  journal: 'Régie : « {titre} », rempli.',
  bilan: 'Régie · {titre}',
  // Une lettre par étape : gardiens abattus (première boucle), puis boucles, puis l'éclosion.
  lettres: [
    'À l\'exploitant de la concession 40. L\'air que vous respirez, la coque qui vous porte et le rocher où vous dormez sont à nous. Nous vous les prêtons. Rallumez tout ce qui peut l\'être. Ne vous souciez pas de la porte.',
    'Bonne nouvelle pour la Ruche. Le premier de nos quarante gardes ne répondait plus depuis longtemps. Son poste ne sera pas repourvu. Le compteur de la concession, lui, monte très bien.',
    'Vous demandez pourquoi le Croiseur portait nos couleurs. Il ne les portait pas. Nous joignons une photographie corrigée.',
    'Trois sur quatre. Le bureau a fait sonner la cloche. On ne l\'avait pas entendue depuis soixante ans, et deux d\'entre nous ont pleuré.',
    'Tout est prêt de votre côté. Du nôtre aussi. Une seule consigne, et ce n\'est pas un ordre : laissez-la manger.',
  ],
  lettresBoucle: [
    null,
    'Le compteur a dépassé la graduation. Nous avons fait poser une rallonge. Les taches sur la roche sont normales. Ne grattez pas.',
    'Vous écrivez que la porte cicatrise. Le terme exact est « grossesse », mais nous comprenons l\'image.',
    'Votre dossier porte désormais un seul mot, en haut, à la main : « nourrice ». C\'est la cote la plus haute que nous ayons jamais donnée.',
  ],
  lettreNee: 'Concession 40 : soldée. Nous avions perdu quarante gardes et soixante ans pour les avoir laissés l\'affamer. Vous l\'avez élevée en une carrière. Elle est à nous, comme le reste ; elle ne le sait pas encore. La Régie pourvoit.',
};

// Le signe : un anneau ouvert vers le haut, et la quille qui le traverse (24 x 24). Repris au pochoir dans les épaves.
export const SIGNE_REGIE = '<path d="M8.1 4.1A9 9 0 1 0 15.9 4.1L14.8 6.9A6 6 0 1 1 9.2 6.9Z"/><path d="M12 1.5l1.9 3.2V17L12 20.2 10.1 17V4.7Z"/>';
