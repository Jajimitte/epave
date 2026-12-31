// Ce que chaque équipage a mis chez lui (src/visiereFoyer.js le construit).
//
// FOYER[vaisseau].salles[k] (k : rang de la salle dans data/equipages.js) et .coursive :
//   murs    : meubles posés contre les murs libres, dans cet ordre, tant qu'il reste de la place
//   penombre : les plafonniers baissés d'autant
//   devant  : { qui: meuble } juste devant quelqu'un
//   tapis   : au sol, au milieu ; fils : guirlandes d'ampoules d'un mur à l'autre
// Un nom peut porter une variante après deux points : 'affiche:etoiles'.

export const FOYER = {
  tardive: {
    salles: [
      { murs: ['rayon:bocaux', 'marmite', 'rayon:boites', 'affiche:prix', 'rayon:lampes', 'ballots'], devant: { seraphin: 'comptoir' }, tapis: 'raye', fils: 1 },
      { murs: ['etabli', 'outils', 'rayon:boites'], fils: 1 },
      { murs: ['couchage', 'affiche:route'] },
    ],
    coursive: { murs: ['ballots', 'affiche:prix', 'ballots'], fils: 0.7 },
  },
  quatrieme: {
    salles: [
      { murs: ['linge', 'affiche:maison', 'paillasse', 'jouets', 'affiche:etoiles', 'paillasse', 'linge', 'ballots'], tapis: 'carreaux', fils: 0.6 },
      { murs: ['pharmacie', 'pousses', 'affiche:mains'] },
      { murs: ['affiche:etoiles', 'pousses'] },
    ],
    coursive: { murs: ['affiche:mains', 'linge', 'affiche:etoiles', 'pousses', 'jouets'], fils: 0 },
  },
  constance: {
    salles: [
      { murs: ['fanion', 'ratelier', 'affiche:service', 'couchage'] },
      { murs: ['ratelier', 'ratelier', 'affiche:service', 'rayon:boites', 'ratelier'] },
      { murs: ['fanion', 'affiche:service'] },
    ],
    coursive: { murs: ['affiche:service', 'fanion'], fils: 0 },
  },
  sommeil: {
    salles: [
      { murs: ['affiche:dormeurs', 'pousses', 'affiche:dormeurs'] },
      { murs: ['paillasse', 'pharmacie', 'pousses', 'affiche:caisson'] },
      { murs: ['affiche:dormeurs'] },
    ],
    coursive: { murs: ['affiche:dormeurs', 'pousses'], fils: 0 },
  },
  cadence: {
    penombre: 0.35,
    salles: [
      { murs: ['autel', 'paillasse', 'affiche:eclats', 'bougies', 'marmite', 'bougies'], tapis: 'rond' },
      { murs: ['autel', 'affiche:eclats', 'bougies', 'affiche:eclats', 'paillasse'], tapis: 'rond' },
      { murs: ['bougies', 'affiche:eclats'] },
    ],
    coursive: { murs: ['bougies', 'affiche:eclats', 'bougies'], fils: 0 },
  },
  // Votre vaisseau : ses meubles sont dans src/cockpitCarre.js ; ici, seulement un lit fait.
  vaisseau: { salles: [], coursive: { murs: [] } },
};

// Ce qui est écrit aux murs.
export const AFFICHES = {
  prix: { fond: '#2a2f2b', encre: '#d9d2bd', lignes: ['ON ACHÈTE · ON VEND', '', 'Stimpak ........ 16', 'Batterie ........ 8', '3 échantillons .. 12', '2 données ....... 11', '', 'PAS DE CRÉDIT'] },
  route: { fond: '#b9ab8c', encre: '#2b241a', dessin: 'route' },
  service: { fond: '#c3bda9', encre: '#22251f', lignes: ['TOUR DE GARDE', '', '00 h  Mirek', '06 h  Corvin', '12 h  Mirek', '18 h  Corvin', '', 'RIEN À SIGNALER'] },
  dormeurs: { fond: '#20292b', encre: '#a9c9c4', lignes: ['PASSAGERS', '', '412 endormis', '1 debout', '', 'Merci de parler bas'] },
  caisson: { fond: '#20292b', encre: '#a9c9c4', lignes: ['CAISSON 118', '', 'ouvert', 'de l\'intérieur'] },
  etoiles: { fond: '#cfc3a4', encre: '#27405e', dessin: 'etoiles' },
  maison: { fond: '#d3c8ab', encre: '#8a3b22', dessin: 'maison' },
  mains: { fond: '#cbbf9f', encre: '#3d5136', dessin: 'mains' },
  eclats: { fond: null, encre: '#e6dcc2', dessin: 'eclats' },
};
