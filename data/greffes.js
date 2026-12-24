// Greffes (étape E6) : la partie roguelike. Aucune logique ici : on équilibre en changeant ces
// valeurs (src/greffes.js les lit). Textes de récit provisoires (l'histoire n'est pas écrite).
//
// Une greffe : { id, nom, categorie, rarete, effet (texte court affiché sur la carte et dans
// l'infobulle), recit (une ligne d'ambiance), icone (tracés SVG 24 x 24), mods, effets }.
// - mods : bonus additifs en % passés par src/modificateurs.js (source « greffes ») ; clés
//   lues par le jeu : degatsArmes, degatsLaser, degatsRecus (négatif = moins de dégâts reçus),
//   coqueMax, bouclierMax, bouclierRecharge, vitesse, radarPortee, scannerPortee, butin,
//   minerai, contamination (vitesse de montée).
// - effets : effets spéciaux du combat (src/combat.js), additifs, 0 si absents :
//   critique (% de chance qu'un trait frappe double), premierCoup (% de dégâts sur un ennemi
//   intact), elan (% de dégâts quand le vaisseau file à plus de ELAN.seuil de sa vitesse
//   normale), souffleDegats et souffleRecharge (% quand la coque est sous SOUFFLE.seuil),
//   explosionDegats et explosionRayon (un ennemi tué éclate et blesse ses voisins),
//   ondeDegats et ondeRayon (le bouclier qui tombe à zéro lâche une onde autour du vaisseau),
//   epines (dégâts rendus à un Rejeton qui mord), volBouclier (bouclier rendu par ennemi tué),
//   minageDuree, minageFacteur (%) et minageBouclier (après un astéroïde détruit : bouclier
//   rendu tout de suite, puis recharge sans délai et accélérée pendant minageDuree secondes),
//   regenCoque (points de coque par seconde après REGEN.delai secondes sans dégâts).
// Synergies : deux greffes précises tenues ensemble ajoutent leurs propres mods et effets
// (même format) ; le combo se voit dans le choix, la console et le journal.

export const CATEGORIES = [
  { id: 'arme', nom: 'Arme', couleur: '#da7e50' },
  { id: 'systeme', nom: 'Système', couleur: '#99c3c4' },
  { id: 'vaisseau', nom: 'Vaisseau', couleur: '#ccc8b0' },
  { id: 'survie', nom: 'Survie', couleur: '#b4da97' },
];

// Raretés : poids de tirage (base + parProfondeur x (profondeur - 1)).
export const RARETES = [
  { id: 'commune', nom: 'Commune', poids: 60, parProfondeur: 0 },
  { id: 'rare', nom: 'Rare', poids: 28, parProfondeur: 2 },
  { id: 'etrange', nom: 'Étrange', poids: 8, parProfondeur: 1.5 },
];

export const TIRAGE = {
  choix: 3,                 // greffes proposées
  bonusRare: { nid: 1.4, boss: 2.2 }, // poids des rares et étranges multiplié selon l'origine
  bonusSynergie: 1.8,       // poids d'une greffe qui ferait un combo avec une greffe tenue
  delai: 1.1,               // secondes de jeu entre l'événement et l'ouverture du choix
  delaiBoss: 3.5,           // après un boss (son écran de victoire passe d'abord)
};

// Seuils des effets conditionnels.
export const ELAN = { seuil: 0.7 };
export const SOUFFLE = { seuil: 0.3 };
export const REGEN = { delai: 5 };

// Origines d'un choix (texte du titre de l'écran).
export const ORIGINES = {
  nid: 'Nid détruit',
  essaim: 'Essaim vaincu',
  epave: 'Épave fouillée',
  boss: 'Proie abattue',
  essai: 'Prélèvement',
};

export const GREFFES = [
  // --- Arme ------------------------------------------------------------------------------
  { id: 'canons-chauffes', nom: 'Canons chauffés', categorie: 'arme', rarete: 'commune',
    effet: 'Dégâts des armes +15 %.', recit: 'Les culasses rougissent et ne refroidissent plus.',
    icone: '<path d="M4 15h12l3-3-3-3H4z"/><path d="M8 18c0-1.5 1.5-1.5 1.5-3M13 18c0-1.5 1.5-1.5 1.5-3"/>',
    mods: { degatsArmes: 15 } },
  { id: 'percuteur', nom: 'Percuteur nerveux', categorie: 'arme', rarete: 'commune',
    effet: '15 % des traits frappent double.', recit: 'Un nerf greffé sur la détente. Il tire avant vous.',
    icone: '<path d="M12 3v5M12 16v5M3 12h5M16 12h5"/><path d="M9 9l6 6M15 9l-6 6"/>',
    effets: { critique: 15 } },
  { id: 'lentille-fendue', nom: 'Lentille fendue', categorie: 'arme', rarete: 'commune',
    effet: 'Laser minier +40 % de dégâts, minerai +20 %.', recit: 'La fêlure concentre le rayon. Personne ne sait pourquoi.',
    icone: '<circle cx="12" cy="12" r="7"/><path d="M9 6l3 6-2 6"/>',
    mods: { degatsLaser: 40, minerai: 20 } },
  { id: 'charge-volatile', nom: 'Charge volatile', categorie: 'arme', rarete: 'rare',
    effet: 'Un ennemi tué éclate : 12 dégâts autour de lui.', recit: 'Les traits laissent une graine instable dans la chair.',
    icone: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
    effets: { explosionDegats: 12, explosionRayon: 170 } },
  { id: 'premier-sang', nom: 'Premier sang', categorie: 'arme', rarete: 'rare',
    effet: '+60 % de dégâts sur un ennemi intact.', recit: 'Le premier coup est toujours le plus franc.',
    icone: '<path d="M12 3c3 5 5 8 5 11a5 5 0 0 1-10 0c0-3 2-6 5-11z"/><path d="M10 14h4"/>',
    effets: { premierCoup: 60 } },
  { id: 'dent-de-reine', nom: 'Dent de reine', categorie: 'arme', rarete: 'etrange',
    effet: 'Dégâts des armes +35 %, contamination +25 % plus vite.', recit: 'Arrachée à quelque chose qui respirait encore.',
    icone: '<path d="M6 4c2 6 2 11 6 16 4-5 4-10 6-16-2 2-4 3-6 3S8 6 6 4z"/>',
    mods: { degatsArmes: 35, contamination: 25 } },
  // --- Système ---------------------------------------------------------------------------
  { id: 'bobines', nom: 'Bobines de rappel', categorie: 'systeme', rarete: 'commune',
    effet: 'Recharge du bouclier +35 %.', recit: 'Des bobines de cuivre noircies, encore tièdes.',
    icone: '<path d="M6 6c4 0 4 4 0 4s-4 4 0 4 4 4 0 4M14 6c4 0 4 4 0 4s-4 4 0 4 4 4 0 4"/>',
    mods: { bouclierRecharge: 35 } },
  { id: 'capteurs', nom: 'Capteurs greffés', categorie: 'systeme', rarete: 'commune',
    effet: 'Scanner +20 %, radar +15 %.', recit: 'Ils voient plus loin. Parfois, ils voient autre chose.',
    icone: '<path d="M3 12c4-6 14-6 18 0-4 6-14 6-18 0z"/><circle cx="12" cy="12" r="2.5"/>',
    mods: { scannerPortee: 20, radarPortee: 15 } },
  { id: 'condensateur', nom: 'Condensateur saturé', categorie: 'systeme', rarete: 'commune',
    effet: 'Bouclier +25 %.', recit: 'Il bourdonne quand vous dormez.',
    icone: '<path d="M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6z"/><path d="M12 8v8M9 12h6"/>',
    mods: { bouclierMax: 25 } },
  { id: 'recycleur', nom: 'Recycleur de choc', categorie: 'systeme', rarete: 'rare',
    effet: 'Astéroïde détruit : +6 bouclier, puis recharge rapide 4 s.', recit: 'La roche brisée nourrit le champ.',
    icone: '<path d="M5 9l3-4h8l3 4-7 11z"/><path d="M9 9h6"/>',
    effets: { minageBouclier: 6, minageDuree: 4, minageFacteur: 200 } },
  { id: 'onde-de-rupture', nom: 'Onde de rupture', categorie: 'systeme', rarete: 'rare',
    effet: 'Bouclier à zéro : onde de 20 dégâts autour du vaisseau.', recit: 'Quand le champ cède, il ne cède pas seul.',
    icone: '<circle cx="12" cy="12" r="2"/><path d="M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16"/>',
    effets: { ondeDegats: 20, ondeRayon: 260 } },
  { id: 'oeil-du-vide', nom: 'Œil du vide', categorie: 'systeme', rarete: 'etrange',
    effet: 'Radar +60 %, scanner +40 %, bouclier -20 %.', recit: 'Il ne se ferme jamais. Vous non plus.',
    icone: '<path d="M2 12c5-7 15-7 20 0-5 7-15 7-20 0z"/><path d="M12 8c1.5 2 1.5 6 0 8-1.5-2-1.5-6 0-8z"/>',
    mods: { radarPortee: 60, scannerPortee: 40, bouclierMax: -20 } },
  // --- Vaisseau --------------------------------------------------------------------------
  { id: 'tuyeres', nom: 'Tuyères forcées', categorie: 'vaisseau', rarete: 'commune',
    effet: 'Vitesse +12 %.', recit: 'Les buses ont été limées à la main.',
    icone: '<path d="M4 9h9l4-3v12l-4-3H4z"/><path d="M19 9h2M19 12h3M19 15h2"/>',
    mods: { vitesse: 12 } },
  { id: 'blindage', nom: 'Blindage de récupération', categorie: 'vaisseau', rarete: 'commune',
    effet: 'Coque +20 %.', recit: 'Des plaques d\'un autre vaisseau. Le nom est encore lisible.',
    icone: '<path d="M4 6h16v12H4z"/><path d="M4 12h16M12 6v12"/><circle cx="7" cy="9" r=".8"/><circle cx="17" cy="15" r=".8"/>',
    mods: { coqueMax: 20 } },
  { id: 'ailerons', nom: 'Ailerons de traîne', categorie: 'vaisseau', rarete: 'commune',
    effet: 'Vitesse +6 %, coque +8 %.', recit: 'Ils sifflent dans le vide. C\'est impossible, et pourtant.',
    icone: '<path d="M3 18L12 5l9 13-9-4z"/>',
    mods: { vitesse: 6, coqueMax: 8 } },
  { id: 'coque-herissee', nom: 'Coque hérissée', categorie: 'vaisseau', rarete: 'rare',
    effet: 'Un Rejeton qui mord prend 10 dégâts.', recit: 'Des épines ont poussé entre les plaques.',
    icone: '<path d="M7 17h10l-5-9z"/><path d="M12 8V3M7 17l-4 3M17 17l4 3M9.5 12.5L5 10M14.5 12.5L19 10"/>',
    effets: { epines: 10 } },
  { id: 'moteur-hurlant', nom: 'Moteur hurlant', categorie: 'vaisseau', rarete: 'rare',
    effet: 'Lancé à pleine vitesse : dégâts +25 %.', recit: 'Le réacteur crie. On s\'y habitue.',
    icone: '<path d="M3 12h7M5 8h6M5 16h6"/><path d="M13 6l8 6-8 6z"/>',
    effets: { elan: 25 } },
  { id: 'ossature-vivante', nom: 'Ossature vivante', categorie: 'vaisseau', rarete: 'etrange',
    effet: 'La coque se répare en vol (1 par seconde au calme), contamination +15 % plus vite.', recit: 'La structure repousse. Elle a des veines.',
    icone: '<path d="M6 4c0 4 12 4 12 8S6 16 6 20M18 4c0 4-12 4-12 8s12 4 12 8"/>',
    mods: { contamination: 15 }, effets: { regenCoque: 1 } },
  // --- Survie ----------------------------------------------------------------------------
  { id: 'filtres', nom: 'Filtres à spores', categorie: 'survie', rarete: 'commune',
    effet: 'Contamination -20 % plus lente.', recit: 'Ils se colmatent d\'une poussière qui bouge.',
    icone: '<circle cx="12" cy="12" r="8"/><path d="M8 9h8M7 12h10M8 15h8"/>',
    mods: { contamination: -20 } },
  { id: 'pillard', nom: 'Instinct de pillard', categorie: 'survie', rarete: 'commune',
    effet: 'Butin du combat +20 %.', recit: 'Vos mains savent où chercher avant vous.',
    icone: '<path d="M5 9h14l-2 11H7z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/>',
    mods: { butin: 20 } },
  { id: 'plaques', nom: 'Plaques sous-cutanées', categorie: 'survie', rarete: 'commune',
    effet: 'Dégâts reçus -12 %.', recit: 'Elles grincent quand le vaisseau encaisse.',
    icone: '<path d="M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z"/>',
    mods: { degatsRecus: -12 } },
  { id: 'sangsue', nom: 'Sangsue', categorie: 'survie', rarete: 'rare',
    effet: 'Chaque ennemi tué rend 4 de bouclier.', recit: 'Elle boit ce qui reste. Elle partage.',
    icone: '<path d="M5 15c0-6 4-9 8-9s6 3 6 6-3 4-5 4-3-2-2-4"/><circle cx="6" cy="17" r="1.5"/>',
    effets: { volBouclier: 4 } },
  { id: 'dernier-souffle', nom: 'Dernier souffle', categorie: 'survie', rarete: 'rare',
    effet: 'Coque sous 30 % : dégâts +40 %, recharge du bouclier +50 %.', recit: 'Le corps se bat mieux quand il va mourir.',
    icone: '<path d="M3 12h4l2-5 3 10 2-5h7"/>',
    effets: { souffleDegats: 40, souffleRecharge: 50 } },
  { id: 'pacte', nom: 'Pacte du charognard', categorie: 'survie', rarete: 'etrange',
    effet: 'Butin du combat +45 %, coque -15 %.', recit: 'Quelque chose vous suit. Il laisse des restes.',
    icone: '<path d="M4 20c2-6 5-9 8-9s6 3 8 9"/><circle cx="12" cy="7" r="3"/><path d="M9 6h.01M15 6h.01"/>',
    mods: { butin: 45, coqueMax: -15 } },
];

// Synergies : deux greffes qui s'amplifient. Les bonus s'ajoutent à ceux des deux greffes.
export const SYNERGIES = [
  { id: 'reaction', nom: 'Réaction en chaîne', greffes: ['charge-volatile', 'percuteur'],
    effet: 'Explosions +10 dégâts et 60 % plus larges.', effets: { explosionDegats: 10, explosionRayon: 100 } },
  { id: 'forage', nom: 'Forage vorace', greffes: ['recycleur', 'lentille-fendue'],
    effet: 'Après un astéroïde : +8 bouclier, recharge rapide 4 s de plus.', effets: { minageBouclier: 8, minageDuree: 4 } },
  { id: 'soif', nom: 'Soif', greffes: ['sangsue', 'dernier-souffle'],
    effet: 'Chaque ennemi tué rend 4 de bouclier en plus ; dégâts du dernier souffle +20 %.', effets: { volBouclier: 4, souffleDegats: 20 } },
  { id: 'oursin', nom: 'Oursin', greffes: ['coque-herissee', 'blindage'],
    effet: 'Épines +12 dégâts, dégâts reçus -8 %.', mods: { degatsRecus: -8 }, effets: { epines: 12 } },
  { id: 'surtension', nom: 'Surtension', greffes: ['onde-de-rupture', 'condensateur'],
    effet: 'Onde +20 dégâts et un tiers plus large.', effets: { ondeDegats: 20, ondeRayon: 90 } },
  { id: 'sillage', nom: 'Sillage', greffes: ['tuyeres', 'moteur-hurlant'],
    effet: 'Vitesse +6 %, dégâts lancé +20 %.', mods: { vitesse: 6 }, effets: { elan: 20 } },
  { id: 'charognard', nom: 'Festin', greffes: ['pillard', 'pacte'],
    effet: 'Butin du combat +20 %.', mods: { butin: 20 } },
  { id: 'sang-froid', nom: 'Sang-froid', greffes: ['dent-de-reine', 'filtres'],
    effet: 'Dégâts des armes +10 %, contamination -15 % plus lente.', mods: { degatsArmes: 10, contamination: -15 } },
];

// Textes de l'interface des greffes (écran de choix, console, bilan, Labo).
export const TEXTES_GREFFES = {
  titre: 'Greffe',
  choisir: 'Choisissez une greffe',
  aide: 'Elle tient jusqu\'au retour au Phare. Une chute l\'emporte aussi.',
  prendre: 'Greffer',
  touche: 'Touche {n}',
  combo: 'Combo avec {nom}',
  comboActif: 'Combo : {nom}',
  combos: 'Combos',
  console: 'Greffes',
  aucune: 'Aucune greffe',
  enAttente: 'Greffe à choisir',
  enAttenteAide: 'Une greffe attend votre choix : cliquez pour l\'ouvrir.',
  journalPrise: 'Greffe : {nom}.',
  journalOffre: 'Greffe disponible ({origine}).',
  annonceComboTitre: 'Combo : {nom}',
  bilanTitre: 'Greffes perdues',
  bilanAucune: 'Aucune greffe pendant cette sortie.',
  bilanNote: 'Les greffes ne survivent pas au retour. Au Labo, quelqu\'un saurait en garder une.',
  bilanTitreVasko: 'Greffes rapportées',
  bilanNoteVasko: 'Vasko peut en garder une pour le prochain départ.',
  labo: 'Plus tard, le Labo permettra de garder une greffe au retour d\'expédition.',
};
