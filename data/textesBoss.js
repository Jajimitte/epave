// Textes des nids-mères et des gardiens (étape E9). Récit provisoire (l'histoire n'est pas
// encore écrite) : court, sombre, à remplacer ici sans toucher au code.
export const TEXTES_BOSS = {
  types: {
    nidmere: {
      nom: 'Nid-mère',
      sousTitre: 'Le cœur de l\'essaim de cette galaxie',
      texte: 'Une masse de chair et de chitine, grande comme une station. Elle respire. Tout ce qui grouille ici en sort, et tout y revient.',
      phases: ['Carapace', 'Cœur exposé'],
      recompense: '1 noyau, envoyé au Phare. La galaxie s\'éteint : son essaim faiblit.',
    },
    ruche: {
      nom: 'Vaisseau-ruche',
      sousTitre: 'Gardien de la profondeur {n}',
      texte: 'Un transport de colons, autrefois. La chair a rempli les soutes et les hangars, puis appris à piloter. Il crache sa couvée et ne lâche jamais sa proie.',
      phases: ['Escorte', 'Furie'],
      recompense: 'Balise de la profondeur {n}, et de quoi la payer : ferraille, données.',
    },
    croiseur: {
      nom: 'Croiseur relevé',
      sousTitre: 'Gardien de la profondeur {n}',
      texte: 'Une carcasse de croiseur, ouverte de la proue au réacteur. Elle aurait dû rester morte. Ses tourelles ont recommencé à suivre ce qui passe.',
      phases: ['Batteries', 'Réacteur ouvert', 'Agonie'],
      recompense: 'Balise de la profondeur {n}, et de quoi la payer : ferraille, données.',
    },
    echo: {
      nom: 'Entité d\'écho',
      sousTitre: 'Gardien de la profondeur {n}',
      texte: 'Le scanner la voit, puis ne la voit plus. Elle répète des signaux qu\'aucun vaisseau n\'émet plus depuis longtemps, avec la voix de ceux qui les émettaient.',
      phases: ['Murmure', 'Chœur', 'Silence'],
      recompense: 'Balise de la profondeur {n}, et de quoi la payer : ferraille, données.',
    },
  },
  // Barre en haut de l'écran.
  barre: {
    phase: 'Phase {k}/{n} · {nom}',
    expose: 'Exposé · dégâts x{n}',
    aria: '{nom} : {p} % · phase {k} sur {n}, {phase}',
  },
  // Annonces et journal.
  engageTitre: '{nom}',
  engageNidmere: 'Il vous a senti. Le tir automatique vise sa chair ; écartez-vous des zones rouges.',
  engageGardien: 'Le gardien s\'éveille. Le tir automatique le vise ; esquiver ses attaques l\'expose.',
  journalEngage: 'Combat : {nom}.',
  journalPhase: '{nom} : {phase}.',
  phaseTitre: '{phase}',
  phaseTextes: {
    nidmere: ['', 'La carapace cède. Le cœur bat à nu.'],
    ruche: ['', 'Blessé, il charge. Restez hors de son couloir.'],
    croiseur: ['', 'Le réacteur s\'ouvre : son rayon vous suit, lentement.', 'Tout ce qui reste s\'allume à la fois.'],
    echo: ['', 'Les voix se mêlent. Des spirales se forment.', 'Plus un son. Il frappe partout.'],
  },
  journalExpose: 'Attaque esquivée : il est exposé.',
  journalRepli: '{nom} se replie. Il garde ses blessures.',
  // Victoire.
  eteinteTitre: 'Galaxie éteinte',
  eteinteTexte: 'Le nid-mère est mort. Partout dans {galaxie}, l\'essaim faiblit.',
  eteinteNoyau: '+1 noyau, envoyé au Phare.',
  journalEteinte: 'Nid-mère détruit : la galaxie s\'éteint. +1 noyau (réserves du Phare).',
  gardienTitre: '{nom} abattu',
  gardienTexte: 'La voie est libre. Balise posée : vous pourrez repartir de la profondeur {n} depuis la Cartographie du Phare.',
  gardienTexteDeja: 'La voie est libre. La balise de la profondeur {n} était déjà posée.',
  gardienTexteSecteur: 'Le repaire est de nouveau silencieux.',
  journalGardienSecteur: 'Gardien abattu de nouveau.',
  journalGardien: 'Gardien abattu. Balise posée à la profondeur {n}.',
  // Arrivée dans la galaxie d'un gardien (remplace la balise posée à l'arrivée d'E3).
  arriveeGardienTitre: 'Profondeur {n} · un gardien',
  arriveeGardien: 'Un gardien garde cette profondeur. Abattez-le pour y poser une balise.',
  arriveeGardienBalise: 'Un gardien garde cette profondeur. Votre balise y est déjà posée.',
  // Panneau.
  panneau: {
    etat: 'État',
    endormi: 'Il ne vous a pas encore vu',
    blesse: 'Blessé : {p} %',
    combat: 'En combat : {p} %',
    mort: 'Éteint',
    abattu: 'Abattu',
    phases: 'Phases',
    recompense: 'Récompense',
    aide: 'Le tir automatique le vise dès qu\'il est à portée. Ses attaques sont annoncées : zone rouge au sol, couloir, lueur. S\'en écarter l\'expose, et vos tirs portent alors bien plus.',
    affronter: 'Affronter',
    plusTard: 'Plus tard',
    fermer: 'Fermer',
    texteMort: 'La chair retombe, grise. Plus rien ne bat là-dedans.',
    texteAbattu: 'L\'épave du gardien dérive, éteinte. La voie est libre.',
    baliseDeja: 'Balise déjà posée à cette profondeur.',
  },
};
