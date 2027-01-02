// La base vivant (étape du 21 décembre) : emplacements fixes de la base, états des faisceaux
// et textes. Aucune logique ici : src/phareVivant.js et src/phareVivantEcran.js lisent ces
// valeurs. Survivants : data/survivants.js ; plans : data/plans.js.
//
// La base ne se construit pas librement : il a un nombre fixe d'emplacements, chacun
// attend une seule chose (un survivant ou un plan). Un emplacement vide dit ce qu'il attend.
// - module : le module de la base (data/modules.js) dont l'écran accueille le service du
//   survivant (null : une salle de la base, rouverte par un plan).
// - attend : { survivant: id } ou { plan: id }.
// Le quai des épaves (RT) reçoit les épaves légendaires une fois rouvert (data/tracteur.js).

export const EMPLACEMENTS_PHARE = [
  { id: 'archives', nom: 'Salle des archives', module: 'archives', attend: { survivant: 'ilse' } },
  { id: 'comptoir', nom: 'Comptoir du Marché', module: 'marche', attend: { survivant: 'maren' } },
  { id: 'cartes', nom: 'Table des cartes', module: 'cartographie', attend: { survivant: 'aron' } },
  { id: 'infirmerie', nom: "Poste de l'infirmerie", module: 'infirmerie', attend: { survivant: 'hesse' } },
  { id: 'poste-mecanique', nom: 'Poste du Chantier', module: 'chantier', attend: { survivant: 'orvel' } },
  { id: 'labo', nom: 'Paillasse du Labo', module: 'labo', attend: { survivant: 'vasko' } },
  { id: 'escorte', nom: "Poste d'escorte", module: 'baie', attend: { survivant: 'rhea' } },
  { id: 'serre', nom: 'Serre', module: null, attend: { plan: 'serre' } },
  { id: 'bloc', nom: 'Bloc médical', module: null, attend: { plan: 'bloc-medical' } },
  { id: 'generateur', nom: 'Salle du générateur', module: null, attend: { plan: 'generateur' } },
  { id: 'lanterne', nom: 'Salle de la lentille', module: null, attend: { plan: 'lentille' } },
  { id: 'quai', nom: 'Quai des épaves', module: null, attend: { plan: 'rayon-tracteur' } },
];

// Journal de la base : lignes gardées (les plus anciennes partent).
export const JOURNAL_PHARE_MAX = 40;

export const TEXTES_PHARE_VIVANT = {
  bouton: 'La base',
  boutonAide: 'Emplacements, faisceaux et journal de la base',
  titre: 'La base',
  intro: "Une base, ça se répare avec des gens et avec ce qu'on ramène des épaves. Il vous faut les deux.",
  faisceauxTitre: 'Faisceaux',
  faisceauxAide: 'Chaque gardien abattu rallume un faisceau.',
  etatsFaisceau: { eteint: 'Éteint', vacillant: 'Vacillant', allume: 'Allumé' },
  faisceauInconnu: 'Secteur inconnu',
  aideFaisceau: {
    coupe: "Coupé de la base par l'essaim.",
    eteint: 'Le gardien du secteur vit encore, caché.',
    vacillant: 'Le gardien est repéré. Il reste à le tuer.',
    allume: 'Le gardien est abattu. Le faisceau brûle.',
    sourceAllume: 'La Source s\'est tue. Le faisceau brûle.',
    source: 'La Source. Personne ne sait comment rallumer celui-là.',
  },
  emplacementsTitre: 'Emplacements',
  emplacementsCompte: '{n} sur {total} occupés',
  plusLoin: 'Plus loin, derrière un secteur coupé.',
  attendSurvivant: 'Vide. Attend : {metier}.',
  attendPlan: 'Fermé. Attend un plan : {nom}.',
  survivantAttend: '{nom} attend de s\'installer.',
  installer: 'Installer {nom}',
  installe: '{nom}, {metier}',
  planTrouve: 'Plan retrouvé : {nom}.',
  construire: 'Construire',
  construit: 'Rouvert',
  manque: 'Il manque {liste}.',
  journalTitre: 'Journal de la base',
  journalVide: 'Rien pour l\'instant.',
  fermer: 'Fermer',
  // Fenêtre de sauvetage, au retour à la base.
  sauvetageTitre: 'Sauvetage',
  sauvetageTexte: '{nom} est ramené à la base.',
  sauvetageTexteF: '{nom} est ramenée à la base.',
  sauvetageService: 'Une fois installé{e} : {service}.',
  sauvetageInstaller: 'Installer à la base',
  sauvetageInstallerTous: 'Les installer à la base',
  sauvetagePlusTard: 'Plus tard',
  installeMessage: '{nom} s\'installe. {service} : ouvert.',
  // En expédition.
  aBord: '{nom} est à bord. Elle rentrera à la base avec vous.',
  aBordM: '{nom} est à bord. Il rentrera à la base avec vous.',
  aBordTitre: 'Survivant à bord',
  planExpedition: 'Plan retrouvé : {nom}. Il attend à la base.',
  planTitre: 'Plan retrouvé',
  // Journal de la base.
  journalArrivee: '{arrivee}',
  journalInstalle: '{nom} s\'installe ({lieu}). {service} : ouvert.',
  journalPlan: 'Plan retrouvé : {nom}. Il sent la fumée, mais il est lisible.',
  journalFaisceau: 'Le faisceau {couleur} marche de nouveau : {secteur}.',
  couleursFaisceau: { 1: 'orangé', 2: 'bleu', 3: 'jaune pâle', 4: 'rouge' },
  journalRecolte: 'La serre a donné {n} échantillons.',
  // Services.
  serviceTitre: 'Service',
  occupePar: '{nom}, {metier}',
  trocEchanger: 'Échanger',
  trocFait: 'Échange fait.',
  soinsBouton: 'Préparer un stimpak',
  soinsFait: 'Hesse prépare un stimpak.',
  soinsDeja: 'Hesse a déjà préparé un stimpak depuis le dernier retour.',
  soinsPlein: 'Le stock de stimpaks est plein.',
  archivesVides: 'Aucun journal de bord rapporté pour l\'instant. Ilse attend.',
  archivesTitre: 'Journaux de bord',
  remise: 'Orvel : -{n} % sur les niveaux',
  escorteBaie: 'Rhéa escorte les sorties.',
  recolteMessage: 'La serre a donné {n} échantillons.',
};
