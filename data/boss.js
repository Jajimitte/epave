// Nids-mères et gardiens (étape E9). Aucune logique ici : on équilibre en changeant ces
// valeurs (src/boss.js les lit). Textes : data/textesBoss.js.
//
// Distances en unités du monde (vaisseau : environ 120 de long ; vitesse normale 300, boost
// 750 ; portée du canon 760). Temps en secondes. Dégâts multipliés par la menace du combat
// (profondeur et contamination, comme les autres ennemis, mais adoucie : BOSS.degatsParMenace) ; points de vie multipliés par
// 1 + BOSS.pvParForce x (force - 1), pour que le combat ne s'éternise pas en profondeur (les
// armes du vaisseau ne montent pas avec elle).
//
// Équilibrage (demande d'Andreas : jouable sans réflexe, mais l'esquive paie) :
// - le tir automatique vise le boss tout seul, il suffit de rester à portée ;
// - chaque attaque est annoncée (zone rouge au sol, couloir, lentille qui s'allume) assez tôt
//   pour qu'on s'en écarte en cliquant ailleurs ; une attaque esquivée expose le boss :
//   pendant BOSS.exposition secondes, les tirs font BOSS.bonusExpose fois plus de dégâts ;
// - un joueur qui ne bouge pas encaisse, mais gagne avec des améliorations raisonnables du
//   Chantier à ce palier (essai : tests/e9.mjs, et la simulation tests/e9-equilibre.mjs).
//
// Attaques (champ type) :
// - zone : n disques de rayon r posés sur le vaisseau (ou sur le boss : cible 'boss', ecart
//   = dispersion autour de la cible) ; dégâts à la fin de l'alerte si le vaisseau est dedans.
// - salve : rafales de n projectiles visés sur le vaisseau, en éventail (ecart en radians).
// - anneau : n projectiles tout autour du boss, avec des trous (trous trous de largeur trou
//   projectiles) ; rafales décalées de decalage radians.
// - rayon : n rayons depuis le boss, qui balaient (balayage en rad/s) pendant duree, dps tant
//   que le vaisseau est dedans ; annoncés par un trait fin pendant l'alerte.
// - charge : le boss fonce le long d'un couloir annoncé ; dégâts au contact ; s'il manque, il
//   reste étourdi (etourdi secondes) et exposé.
// - renforts : n ennemis (ennemi) sortent du boss, sans dépasser max vivants (6 par défaut).
// - clignement : le boss disparaît et reparaît plus loin (lueur à l'arrivée pendant l'alerte).

export const BOSS = {
  pvParForce: 0.5,
  degatsParMenace: 0.7,   // dégâts : 1 + 0,7 x (menace - 1), le vaisseau monte moins vite que la menace
  exposition: 5,          // secondes d'exposition après une attaque esquivée
  bonusExpose: 3,         // dégâts des tirs sur un boss exposé
  transition: 1.8,        // secondes sans attaque au changement de phase
  premiereAttaque: 2.5,   // secondes avant la première attaque après l'engagement
  repriseAttaque: 3.5,    // après un rechargement de la partie
  // Distances au bord du boss (rayon compris) : panneau d'approche, engagement, repli.
  approche: 1700,
  engagement: 700,
  repli: 3400,
  poursuite: 2600,        // un boss mobile ne s'éloigne pas plus que ça de son repaire
  contact: 40,            // le vaisseau ne s'approche pas plus près du bord
  projectiles: 64,        // taille du lot de projectiles des boss
};

// Galaxie éteinte (nid-mère détruit) : ennemis affaiblis, teinte froide du fond.
export const ETEINTE = {
  force: 0.6,             // points de vie et dégâts des ennemis restants et à venir
  vagues: 0.5,            // vagues des nids
  teinte: [0.5, 0.6, 0.78], // multiplie le fond (nébuleuses) : galaxie grise et froide
};

// Gardien de chaque palier (data/profondeur.js : DESCENTE.gardiens).
export const GARDIENS = { 5: 'ruche', 10: 'croiseur', 15: 'echo' };

export const BOSS_TYPES = {
  // Nid-mère : grand organisme fixe. Phase 1, sa carapace encaisse et il lâche des Rejetons ;
  // phase 2, la carapace tombée, son cœur bat à nu et il crache des anneaux de spores.
  nidmere: {
    pv: 1500, rayon: 210, mobile: false,
    butin: { ferraille: [12, 18], echantillons: [6, 10] }, noyaux: 1,
    phases: [
      { seuil: 1, pause: [1.6, 2.2], attaques: ['spores', 'eruption', 'renforts', 'spores', 'eruption'] },
      { seuil: 0.5, pause: [1.4, 2], attaques: ['anneauSpores', 'eruption', 'spores', 'renfortsCoeur', 'anneauSpores', 'eruptionDouble'] },
    ],
    attaques: {
      spores: { type: 'salve', alerte: 1, n: 3, ecart: 0.22, rafales: 2, intervalle: 0.7, vitesse: 260, degats: 8, rayonProj: 30 },
      eruption: { type: 'zone', alerte: 1.6, n: 1, r: 240, degats: 20 },
      eruptionDouble: { type: 'zone', alerte: 1.6, n: 2, r: 220, ecart: 380, degats: 18 },
      anneauSpores: { type: 'anneau', alerte: 1.1, n: 22, trous: 3, trou: 3, rafales: 2, intervalle: 1.1, decalage: 0.14, vitesse: 230, degats: 9, rayonProj: 30 },
      renforts: { type: 'renforts', alerte: 0.8, n: 3, ennemi: 'rejeton' },
      renfortsCoeur: { type: 'renforts', alerte: 0.8, n: 2, ennemi: 'rejeton' },
    },
  },
  // Vaisseau-ruche (palier 5) : vaisseau vivant qui tourne autour du joueur, lâche des
  // Rejetons par ses hangars et tire en bordée ; blessé, il charge en ligne droite.
  ruche: {
    pv: 1900, rayon: 170, mobile: true, vitesse: 150, distance: 560,
    butin: { ferraille: [20, 30], donnees: [3, 5], echantillons: [4, 8] },
    phases: [
      { seuil: 1, pause: [1.6, 2.2], attaques: ['bordee', 'renforts', 'mines', 'bordee', 'charge'] },
      { seuil: 0.5, pause: [1.6, 2.2], vitesse: 210, attaques: ['charge', 'bordeeLourde', 'mines', 'charge', 'renforts', 'bordeeLourde'] },
    ],
    attaques: {
      bordee: { type: 'salve', alerte: 0.9, n: 5, ecart: 0.16, rafales: 2, intervalle: 0.55, vitesse: 300, degats: 8, rayonProj: 28 },
      bordeeLourde: { type: 'salve', alerte: 0.9, n: 7, ecart: 0.13, rafales: 3, intervalle: 0.5, vitesse: 320, degats: 7, rayonProj: 28 },
      mines: { type: 'zone', alerte: 1.5, n: 3, r: 170, ecart: 330, degats: 14 },
      charge: { type: 'charge', alerte: 1.4, vitesse: 1500, degats: 20, etourdi: 2.6, largeur: 190 },
      renforts: { type: 'renforts', alerte: 0.8, n: 2, ennemi: 'rejeton' },
    },
  },
  // Carcasse de croiseur relevée (palier 10) : immense épave fixe, envahie par la chair. Ses
  // tourelles tirent, puis son réacteur ouvert balaie l'espace, enfin tout à la fois.
  croiseur: {
    pv: 2400, rayon: 260, mobile: false, longueur: 820,
    butin: { ferraille: [28, 40], donnees: [4, 6], echantillons: [4, 8] },
    phases: [
      { seuil: 1, pause: [1.8, 2.4], attaques: ['batteries', 'impacts', 'drones', 'batteries', 'impacts'] },
      { seuil: 0.62, pause: [1.8, 2.4], attaques: ['rayon', 'batteries', 'impacts', 'rayon', 'drones'] },
      { seuil: 0.28, pause: [1.5, 2.1], attaques: ['rayonDouble', 'batteries', 'impacts', 'rayonDouble', 'onde'] },
    ],
    attaques: {
      batteries: { type: 'salve', alerte: 1, n: 1, ecart: 0, rafales: 4, intervalle: 0.4, vitesse: 330, degats: 6, rayonProj: 26, depuis: 'tourelles' },
      impacts: { type: 'zone', alerte: 1.5, n: 2, r: 200, ecart: 260, degats: 14 },
      rayon: { type: 'rayon', alerte: 1.3, n: 1, duree: 3.2, largeur: 70, longueur: 1500, dps: 11, balayage: 0.42 },
      rayonDouble: { type: 'rayon', alerte: 1.3, n: 2, duree: 3.4, largeur: 70, longueur: 1500, dps: 11, balayage: 0.4 },
      onde: { type: 'anneau', alerte: 1.1, n: 26, trous: 4, trou: 3, rafales: 2, intervalle: 1, decalage: 0.12, vitesse: 240, degats: 9, rayonProj: 28 },
      drones: { type: 'renforts', alerte: 0.8, n: 1, max: 1, ennemi: 'sentinelle' },
    },
  },
  // Entité d'écho (palier 15) : une présence qui se déplace d'un clin d'œil, pose des zones
  // sous le vaisseau, puis tisse des spirales de projectiles.
  echo: {
    pv: 3300, rayon: 120, mobile: true, vitesse: 90, distance: 520,
    butin: { ferraille: [26, 36], donnees: [6, 9], echantillons: [6, 10] },
    phases: [
      { seuil: 1, pause: [1.4, 2], attaques: ['clignement', 'echos', 'murmure', 'clignement', 'echos'] },
      { seuil: 0.64, pause: [1.4, 2], attaques: ['spirale', 'clignement', 'echos', 'murmure', 'spirale'] },
      { seuil: 0.3, pause: [1.2, 1.7], attaques: ['clignement', 'spirale', 'echosLarges', 'clignement', 'rayon', 'murmure'] },
    ],
    attaques: {
      clignement: { type: 'clignement', alerte: 0.9, distance: [460, 640] },
      echos: { type: 'zone', alerte: 1.5, n: 3, r: 160, ecart: 300, degats: 26 },
      echosLarges: { type: 'zone', alerte: 1.6, n: 4, r: 180, ecart: 360, degats: 26 },
      murmure: { type: 'salve', alerte: 1, n: 5, ecart: 0.2, rafales: 2, intervalle: 0.6, vitesse: 280, degats: 12, rayonProj: 28 },
      spirale: { type: 'anneau', alerte: 1, n: 16, trous: 2, trou: 3, rafales: 4, intervalle: 0.55, decalage: 0.22, vitesse: 220, degats: 11, rayonProj: 26 },
      rayon: { type: 'rayon', alerte: 1.3, n: 3, duree: 2.8, largeur: 60, longueur: 1300, dps: 14, balayage: 0.5 },
    },
  },
  // La Source (palier 20, E11) : le boss final. Fixe, immense. Ses racines frappent le sol ;
  // puis elle appelle avec les voix des gardiens (rayon du croiseur, spirales de l'écho) ;
  // enfin la chair s'ouvre sur une lanterne, et tout vient par vagues, avec de longs répits.
  source: {
    pv: 3400, rayon: 300, mobile: false, noyaux: 3,
    butin: { ferraille: [40, 60], donnees: [10, 14], echantillons: [12, 18] },
    phases: [
      { seuil: 1, pause: [1.8, 2.4], attaques: ['racines', 'spores', 'renforts', 'racinesLarges', 'spores'] },
      { seuil: 0.66, pause: [1.8, 2.4], attaques: ['rayon', 'racines', 'choeur', 'spores', 'choeur'] },
      { seuil: 0.33, pause: [1.7, 2.3], attaques: ['battement', 'racinesLarges', 'rayonDouble', 'battement', 'renfortsCoeur', 'choeur'] },
    ],
    attaques: {
      racines: { type: 'zone', alerte: 1.7, n: 3, r: 190, ecart: 340, degats: 16 },
      racinesLarges: { type: 'zone', alerte: 1.8, n: 5, r: 190, ecart: 430, degats: 16 },
      spores: { type: 'salve', alerte: 1.1, n: 5, ecart: 0.2, rafales: 2, intervalle: 0.7, vitesse: 270, degats: 7, rayonProj: 30 },
      choeur: { type: 'anneau', alerte: 1.2, n: 20, trous: 3, trou: 3, rafales: 3, intervalle: 0.8, decalage: 0.2, vitesse: 225, degats: 7, rayonProj: 28 },
      battement: { type: 'anneau', alerte: 1.4, n: 28, trous: 4, trou: 4, rafales: 2, intervalle: 1.2, decalage: 0.1, vitesse: 210, degats: 8, rayonProj: 30 },
      rayon: { type: 'rayon', alerte: 1.4, n: 1, duree: 3.2, largeur: 76, longueur: 1600, dps: 9, balayage: 0.4 },
      rayonDouble: { type: 'rayon', alerte: 1.5, n: 2, duree: 3.2, largeur: 76, longueur: 1600, dps: 9, balayage: 0.36 },
      renforts: { type: 'renforts', alerte: 0.9, n: 3, max: 4, ennemi: 'rejeton' },
      renfortsCoeur: { type: 'renforts', alerte: 0.9, n: 2, max: 3, ennemi: 'rejeton' },
    },
  },
};
