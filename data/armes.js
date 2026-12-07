// Armes du vaisseau (E4). Aucune logique ici : on équilibre en changeant ces valeurs.
// Identifiants du contrat commun : 'canon', 'laser', 'roquettes', 'arc'. Le vaisseau en
// monte autant que d'emplacements (statsVaisseau(etat).emplacements) dans
// etat.vaisseau.armes ; les armes possédées sont dans etat.vaisseau.armesPossedees (au
// départ : le canon seul). L'achat et le montage se font au Chantier (étape E7a).
//
// Champs communs : nom, resume (une ligne pour le joueur), disponible (false = « plus tard » :
// définie mais pas encore utilisable, jamais tirée même si elle est montée), mine (seul le
// laser mine les astéroïdes), portee (unités du monde).
// - Canon à rafales : traits rouille tirés en rafales par les deux canons d'aile.
//   rafale : traits par rafale ; cadence : traits par seconde dans une rafale ; pause :
//   secondes entre deux rafales ; degats : par trait ; vitesse : des traits. Ne touche pas
//   aux astéroïdes (il ne les vise jamais).
// - Laser minier : rayon continu depuis la tourelle dorsale. dps : dégâts par seconde contre
//   chaque sorte de cible (fort contre les rochers, faible contre l'essaim).
export const ARMES = {
  canon: {
    nom: 'Canon à rafales', resume: "Arme de départ. Munitions infinies, efficace contre l'essaim. Ne mine pas.",
    disponible: true, mine: false, portee: 760,
    rafale: 3, cadence: 9, pause: 0.32, degats: 7, vitesse: 2600,
  },
  laser: {
    nom: 'Laser minier', resume: 'Le seul qui mine les astéroïdes. Faible contre les ennemis.',
    disponible: true, mine: true, portee: 680,
    dps: { rocher: 46, ennemi: 7, nid: 7 },
  },
  roquettes: {
    nom: 'Lance-roquettes', resume: 'Plus tard.', disponible: false, mine: false, portee: 0,
  },
  arc: {
    nom: 'Arc électrique', resume: 'Plus tard.', disponible: false, mine: false, portee: 0,
  },
};

export const IDS_ARMES = ['canon', 'laser', 'roquettes', 'arc'];
