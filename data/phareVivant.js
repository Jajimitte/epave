// Le Phare vivant (étape du 21 décembre) : emplacements fixes du Phare, états des faisceaux
// et textes. Aucune logique ici : src/phareVivant.js et src/phareVivantEcran.js lisent ces
// valeurs. Survivants : data/survivants.js ; plans : data/plans.js.
//
// Le Phare ne se construit pas librement : il a un nombre fixe d'emplacements, chacun
// attend une seule chose (un survivant ou un plan). Un emplacement vide dit ce qu'il attend.
// - module : le module du Phare (data/modules.js) dont l'écran accueille le service du
//   survivant (null : une salle du Phare, rouverte par un plan).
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
  { id: 'lanterne', nom: 'Salle de la lanterne', module: null, attend: { plan: 'lentille' } },
  { id: 'quai', nom: 'Quai des épaves', module: null, attend: { plan: 'rayon-tracteur' } },
];

// Journal du Phare : lignes gardées (les plus anciennes partent).
export const JOURNAL_PHARE_MAX = 40;

export const TEXTES_PHARE_VIVANT = {
  bouton: 'Le Phare',
  boutonAide: 'Emplacements, faisceaux et journal du Phare',
  titre: 'Le Phare',
  intro: "Le Phare ne se rebâtit pas avec des briques. Il se rallume avec ceux qu'on ramène et ce qu'on arrache aux épaves.",
  faisceauxTitre: 'Faisceaux',
  faisceauxAide: 'Chaque gardien abattu rallume un faisceau.',
  etatsFaisceau: { eteint: 'Éteint', vacillant: 'Vacillant', allume: 'Allumé' },
  aideFaisceau: {
    eteint: 'Le gardien du secteur vit encore, caché.',
    vacillant: 'Le gardien est repéré : le faisceau tremble, il attend sa chute.',
    allume: 'Le gardien est abattu. Le faisceau brûle.',
    sourceAllume: 'La Source s\'est tue. Le faisceau brûle.',
    source: 'La Source. Personne ne sait ce qui rallumerait celui-là.',
  },
  emplacementsTitre: 'Emplacements',
  emplacementsCompte: '{n} sur {total} occupés',
  attendSurvivant: 'Vide. Attend : {metier}.',
  attendPlan: 'Fermé. Attend un plan : {nom}.',
  survivantAttend: '{nom} attend de s\'installer.',
  installer: 'Installer {nom}',
  installe: '{nom}, {metier}',
  planTrouve: 'Plan retrouvé : {nom}.',
  construire: 'Construire',
  construit: 'Rouvert',
  manque: 'Il manque {liste}.',
  journalTitre: 'Journal du Phare',
  journalVide: 'Rien encore. Le Phare attend.',
  fermer: 'Fermer',
  // Fenêtre de sauvetage, au retour au Phare.
  sauvetageTitre: 'Sauvetage',
  sauvetageTexte: '{nom} est ramené au Phare.',
  sauvetageTexteF: '{nom} est ramenée au Phare.',
  sauvetageService: 'Une fois installé{e} : {service}.',
  sauvetageInstaller: 'Installer au Phare',
  sauvetageInstallerTous: 'Les installer au Phare',
  sauvetagePlusTard: 'Plus tard',
  installeMessage: '{nom} s\'installe. {service} : ouvert.',
  // En expédition.
  aBord: '{nom} est à bord. Elle rentrera au Phare avec vous.',
  aBordM: '{nom} est à bord. Il rentrera au Phare avec vous.',
  aBordTitre: 'Survivant à bord',
  planExpedition: 'Plan retrouvé : {nom}. Il attend au Phare.',
  planTitre: 'Plan retrouvé',
  // Journal du Phare.
  journalArrivee: '{arrivee}',
  journalInstalle: '{nom} s\'installe ({lieu}). {service} : ouvert.',
  journalPlan: 'Plan retrouvé : {nom}. Le papier sent la fumée.',
  journalFaisceau: 'Le faisceau {couleur} brûle de nouveau : {secteur}. Quelque part, quelque chose l\'a vu.',
  couleursFaisceau: { 1: 'orangé', 2: 'bleu', 3: 'violet', 4: 'pourpre' },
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
  // Vasko : la greffe gardée (Labo).
  bocalTitre: 'Garder une greffe',
  bocalTexte: 'Vasko peut en garder une seule. Elle sera sur le vaisseau au prochain départ.',
  bocalVide: "Le bocal est vide. Rentrez avec une greffe : Vasko en gardera une.",
  bocalGarder: 'Garder',
  bocalGardee: 'Gardée',
  bocalAucune: 'Ne rien garder',
  bocalFait: 'Vasko garde {nom} pour le prochain départ.',
  bocalDepart: '{nom} : la greffe gardée par Vasko est à bord.',
  escorteBaie: 'Rhéa escorte les sorties.',
  recolteMessage: 'La serre a donné {n} échantillons.',
};
