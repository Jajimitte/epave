// Baie d'expédition (étape E7b) : réglages, récupérateurs (noms, traits), objets confiés et
// textes de l'écran. Aucune logique ici : on équilibre en changeant ces valeurs.
// Logique pure : src/baieEtat.js ; écran : src/baie.js ; phrases du journal : data/journalBaie.js.

export const BAIE = {
  max: 3, // récupérateurs au plus
  // Coût du recrutement, selon le nombre de récupérateurs déjà là (le premier est gratuit).
  recrutement: [{}, { ferraille: 15 }, { ferraille: 30 }],
  candidats: 3, // proposés à chaque recrutement

  // Durées en temps réel. entrees : lignes du journal entre le départ et le retour.
  // butin, risque, signal : multiplicateurs ; reposBlesse : multiplie le repos d'un blessé.
  durees: [
    { id: '30m', nom: '30 min', ms: 30 * 60000, entrees: 4, butin: 1.15, risque: 0.6, signal: 0.5, reposBlesse: 0.5 },
    { id: '2h', nom: '2 h', ms: 2 * 3600000, entrees: 6, butin: 1, risque: 1, signal: 1, reposBlesse: 1 },
    { id: '8h', nom: '8 h', ms: 8 * 3600000, entrees: 9, butin: 0.85, risque: 1.5, signal: 2, reposBlesse: 1.5 },
  ],

  // Butin : points par heure à la profondeur 1, multipliés par 1 + parProfondeur x (p - 1).
  // Un point vaut 1 ferraille, 1/1,2 minerai, 1/2 échantillon, 1/4 donnée (valeur).
  butin: { parHeure: 16, parProfondeur: 0.1, apresBlessure: 0.5 },
  valeur: { ferraille: 1, minerai: 1.2, echantillons: 2, donnees: 4 },
  // Part de chaque ressource à la profondeur 1 et à la profondeur 20 (entre les deux : linéaire).
  partsHaut: { ferraille: 55, minerai: 28, echantillons: 12, donnees: 5 },
  partsBas: { ferraille: 30, minerai: 22, echantillons: 28, donnees: 20 },

  // Blessure (au plus une par sortie) : chance = (base + parProfondeur x (p - 1)) x durée x trait x objet.
  risque: { base: 0.06, parProfondeur: 0.03, max: 0.85 },
  // Signal (note dans les Archives) : même principe.
  signal: { base: 0.04, parProfondeur: 0.012, max: 0.5 },

  // Repos au retour : fraction du temps passé dehors (au moins min) ; blessé : base + parProfondeur
  // x p, multiplié par la durée (reposBlesse), le trait et le stimpak.
  // infirmerie : multiplie le repos d'un blessé quand l'Infirmerie est construite (1 noyau).
  repos: { fraction: 0.1, minMs: 5 * 60000, blesseMs: 60 * 60000, blesseParProfondeurMs: 8 * 60000, infirmerie: 0.5 },

  // Niveaux de risque affichés (chance de blessure).
  niveauxRisque: [
    { max: 0.12, nom: 'Faible', classe: 'faible' },
    { max: 0.3, nom: 'Moyen', classe: 'moyen' },
    { max: 0.55, nom: 'Élevé', classe: 'eleve' },
    { max: 1, nom: 'Très élevé', classe: 'extreme' },
  ],
  signauxMax: 50, // notes gardées dans les Archives
};

// Escorte de Rhéa (survivante de la base, data/survivants.js) : multiplicateurs, comme un trait.
export const ESCORTE = { risque: 0.6, butin: 1.2 };

// Traits : un par récupérateur. Multiplicateurs (absents = 1). ressources : multiplie une ressource.
export const TRAITS = [
  { id: 'prudent', nom: { f: 'Prudente', m: 'Prudent' }, description: 'Revient rarement blessé, mais rapporte un peu moins.', risque: 0.6, butin: 0.9 },
  { id: 'fouineur', nom: { f: 'Fouineuse', m: 'Fouineur' }, description: 'Fouille chaque recoin : plus de butin.', butin: 1.2 },
  { id: 'endurant', nom: { f: 'Endurante', m: 'Endurant' }, description: 'Se remet deux fois plus vite.', repos: 0.5 },
  { id: 'curieux', nom: { f: 'Curieuse', m: 'Curieux' }, description: 'Écoute les fréquences : plus de signaux et de données.', signal: 2, ressources: { donnees: 1.5 } },
  { id: 'temeraire', nom: { f: 'Téméraire', m: 'Téméraire' }, description: 'Va où les autres renoncent : plus de butin, plus de risques.', butin: 1.3, risque: 1.35 },
  { id: 'mineur', nom: { f: 'Ancienne mineuse', m: 'Ancien mineur' }, description: 'Sait lire la roche : bien plus de minerai.', ressources: { minerai: 1.6 } },
];

// Objets confiés : pris dans les consommables de la base (champ consommables, E8) au départ.
// rendu : rendu au retour s'il n'a pas servi. Multiplicateurs comme les traits.
export const OBJETS_BAIE = [
  { id: 'stimpak', effet: 'Soigne une blessure sur place : repos bien plus court. Rendu s\'il ne sert pas.', reposBlesse: 0.4, rendu: true },
  { id: 'batterie', effet: 'Une lampe qui tient : moins de risques.', risque: 0.7 },
  { id: 'kit', effet: 'De quoi réparer la navette en route : plus de butin.', butin: 1.25 },
];

// Noms des recrues (tirés au hasard, jamais deux fois le même nom de famille à la Baie).
export const NOMS_BAIE = {
  f: ['Ilse', 'Maren', 'Sanna', 'Edda', 'Vesna', 'Tove', 'Halla', 'Runa', 'Oda', 'Yara', 'Liv', 'Nell'],
  m: ['Arvo', 'Bram', 'Cassel', 'Dag', 'Evrard', 'Ivo', 'Joren', 'Milo', 'Teodor', 'Varen', 'Yann', 'Osk'],
  familles: ['Brask', 'Corrin', 'Dalvik', 'Esker', 'Falk', 'Grell', 'Harrow', 'Iskar', 'Jarn', 'Kessel', 'Lorn', 'Orsk', 'Pell', 'Rask', 'Sorrel', 'Tarn', 'Vey', 'Wend'],
};

export const TEXTES_BAIE = {
  titre: "Baie d'expédition",
  sousTitre: 'Récupérateurs : {n} sur {max}',
  retour: 'Base',
  retourAide: 'Revenir à la base (Échap)',
  quai: 'Le quai',
  couchetteLibre: 'Couchette libre',
  recruter: 'Recruter',
  recruterTitre: 'Recruter un récupérateur',
  recruterTexte: 'Ils ne pilotent pas le vaisseau : ils partent seuls, en navette, et rentrent toujours. Choisissez celui ou celle qui occupera la couchette.',
  recruterGratuit: 'Gratuit',
  quaiVide: "Personne au quai. Recrutez jusqu'à trois récupérateurs : ils partent seuls en navette, rapportent ce qu'ils trouvent et rentrent toujours, parfois blessés.",
  engager: 'Engager',
  plein: 'Le quai est plein : trois récupérateurs au plus.',
  recrue: '{nom} rejoint la Baie.',
  // États
  auQuai: 'Au quai, prêt{e}',
  enSortie: 'Dehors · profondeur {p}',
  enRappel: 'Rappel{e} · sur le retour',
  auRepos: 'Au repos',
  blesse: 'Blessé{e}',
  pretDans: 'prêt{e} dans {d}',
  retourDans: 'retour dans {d}',
  // Envoi
  preparer: 'Préparer la sortie',
  profondeur: 'Profondeur',
  jusquA: "jusqu'au record : {n}",
  moins: 'Moins profond',
  plus: 'Plus profond',
  duree: 'Durée',
  retourA: 'retour à {h}',
  objet: 'Objet confié',
  aucun: 'Rien',
  aucunEffet: 'Partir les mains vides.',
  enStock: '{n} en stock',
  epuise: 'aucun en stock',
  risque: 'Risque de blessure',
  signal: 'Chance de signal',
  butinEspere: 'Butin espéré',
  envoyer: 'Envoyer {nom}',
  envoye: '{nom} quitte le quai pour {d}.',
  dejaDehors: '{nom} est déjà dehors.',
  auReposRefus: '{nom} se repose encore ({d}).',
  objetManque: 'Plus de {objet} en stock.',
  // Sortie en cours
  journal: 'Journal de bord',
  journalDe: 'Journal de {nom}',
  enteteSortie: 'Profondeur {p} · {d} · {objet}',
  sansObjet: 'sans objet',
  retourPrevu: 'Retour prévu à {h}',
  rappeler: 'Rappeler',
  rappelTitre: 'Rappeler {nom} ?',
  rappelTexte: "{Il} fera demi-tour tout de suite : retour dans {d} (la moitié du temps déjà passé dehors). Ce qu'{il} aurait trouvé ensuite est perdu.",
  rappelOui: 'Rappeler',
  annuler: 'Annuler',
  rappele: 'Rappel envoyé à {nom} : retour à {h}.',
  plusAnciennes: '{n} entrées plus tôt',
  toutLire: 'Tout le journal',
  dernierJournal: 'Dernier journal',
  derniereSortie: 'Dernière sortie',
  sortie1: '1 sortie',
  sortiesN: '{n} sorties',
  aucuneSortieCourt: 'Jamais sorti{e}',
  aucuneSortie: "Pas encore de sortie. Le journal s'écrira pendant la prochaine.",
  repos: '{nom} se repose{blesse}. Prêt{e} à repartir à {h}.',
  reposBlesse: ', blessé{e}',
  // Retours
  rentre: '{nom} est rentré{e} : {butin}.',
  rentreRien: '{nom} est rentré{e}, les mains vides.',
  rentreDe: '{nom} est rentré{e} de la profondeur {p}.',
  rentreBlesse: 'Blessé{e}, {il} se repose jusqu\'à {h}.',
  signalRecu: 'Signal reçu : noté dans les Archives.',
  resumeTitre: 'Retours de la Baie',
  resumeAbsence: 'Pendant votre absence ({d}) :',
  resumeDehors: 'Toujours dehors : {nom}, {etat}.',
  voirBaie: 'Voir la Baie',
  fermer: 'Fermer',
  // Archives
  signauxTitre: 'Signaux reçus',
  signalNote: 'Signal reçu, à suivre.',
  signalDetail: 'Capté par {nom} à la profondeur {p}, le {date}.',
  // Construction (Phare)
  construire: 'Construire ({cout})',
  construite: '{nom} construite.',
  apresConstruction: 'Une fois construite',
  manqueNoyaux: 'Pas assez de noyaux : il en manque {n}.',
};
