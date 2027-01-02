// Chiffres de départ et réglages. Aucune logique ici : on équilibre en changeant ces valeurs.

// Ressources au début d'une nouvelle partie (réserves de la base). Le carburant n'en fait
// plus partie : c'est la soute du vaisseau (SOUTE).
export const RESSOURCES_DEPART = {
  ferraille: 25,
  minerai: 0,
  echantillons: 0,
  donnees: 0,
  noyaux: 0,
};

// Sauvegarde automatique : délai après un changement, et sauvegarde de fond régulière
// (elle met à jour l'heure de l'appareil, utile au calcul du temps passé hors du jeu).
export const SAUVEGARDE = {
  delaiApresChangementMs: 400,
  intervalleFondMs: 30000,
  intervalleExpeditionMs: 5000, // en expédition (en distorsion : DISTORSION.sauvegardeMs) : position et brouillard écrits au plus tard après ce délai
};

// Horloge : en dessous de ce seuil, une absence n'est pas signalée au joueur.
export const HORLOGE = {
  absenceSignaleeMs: 60000,
};

// Soute de carburant du vaisseau : pleine à chaque départ, rien n'est gardé au retour.
// capaciteDepart : celle du niveau 1 ; la Soute s'améliore au Chantier (data/chantier.js),
// src/vaisseau.js donne la capacité actuelle.
export const SOUTE = {
  capaciteDepart: 4,
};

// Options par défaut. champ : zoom de la carte d'expédition (voir CAMERA dans galaxies.js).
export const OPTIONS_DEFAUT = {
  tirAuto: true,  // E4 : tir automatique sur les ennemis agressifs (remplace le mode calme, retiré)
  tailleTexte: 'normal',
  volumeGeneral: 100, // ES : volume général, 0 à 100
  volume: 70,     // volume de la musique (E12 : composée en code), 0 à 100
  volumeEffets: 80, // volume des effets sonores (E12), 0 à 100
  volumeAmbiance: 70, // ES : ambiance (station, épave, réacteur au repos), 0 à 100
  volumeInterface: 60, // ES : sons de la console, 0 à 100
  muet: false,   // son coupé (E12 : Options, touche Couper le son)
  champ: 1800,
  vueEpave: 'auto', // abordage : 'visiere' (3D, dans le casque), 'coupe' (ancienne vue), 'auto' (visière si l'appareil a une carte graphique)
  combatEpave: 'tour', // combat dans les épaves : 'tour' (temps figé), 'direct', 'calme' (data/combatDirect.js)
  ips: false,    // compteur d'images par seconde (E2e), dans un coin de la minicarte
};

// Commandes au clavier : touche par défaut de chaque action, par position physique
// (KeyboardEvent.code : KeyW est Z sur un clavier AZERTY). Réattribuables dans les Options.
// Toujours actives en plus : flèches (déplacements), Échap (fermer), Entrée et Espace
// (valider), + et - (zoom). maintenue : l'action dure tant que la touche reste enfoncée.
// E2e : la distorsion passe de Maj à F, Maj devient le boost (maintenu), et le zoom arrière
// quitte F pour T (les réglages d'E2d sont migrés dans reglages.js).
export const COMMANDES = [
  { id: 'haut', nom: 'Monter', defaut: 'KeyW' },
  { id: 'bas', nom: 'Descendre', defaut: 'KeyS' },
  { id: 'gauche', nom: 'Aller à gauche', defaut: 'KeyA' },
  { id: 'droite', nom: 'Aller à droite', defaut: 'KeyD' },
  { id: 'interagir', nom: 'Interagir', defaut: 'KeyE' },
  { id: 'boost', nom: 'Boost (maintenir)', defaut: 'ShiftLeft', maintenue: true }, // Maj (les deux touches Maj)
  { id: 'distorsion', nom: 'Distorsion', defaut: 'KeyF' },
  { id: 'zoomPlus', nom: 'Zoom avant', defaut: 'KeyR' },
  { id: 'zoomMoins', nom: 'Zoom arrière', defaut: 'KeyT' },
  { id: 'stop', nom: 'Stop', defaut: 'KeyX' },
  { id: 'radar', nom: 'Balayage radar', defaut: 'KeyC' },
  { id: 'tir', nom: 'Tir (activer ou couper)', defaut: 'KeyG' }, // pas V : touche de distorsion gardée par certains joueurs d'E2d
  { id: 'fermer', nom: 'Fermer', defaut: 'Escape' },
  { id: 'son', nom: 'Couper le son', defaut: 'KeyN' }, // E12 : N, à la même place en AZERTY et en QWERTY
  { id: 'journal', nom: 'Journal du chapitre', defaut: 'KeyJ' }, // EC : J, à la même place en AZERTY et en QWERTY
];

// Tailles du texte proposées (pixels pour 1rem). Le minimum reste 16 px.
export const TAILLES_TEXTE = [
  { id: 'normal', nom: 'Normale', px: 16 },
  { id: 'grand', nom: 'Grande', px: 18 },
  { id: 'tresgrand', nom: 'Très grande', px: 20 },
];

// Couche d'entrée : zone morte du joystick tactile (fraction de sa course).
export const ENTREE = {
  zoneMorteJoystick: 0.15,
};
