// Armes du vaisseau (E4). Aucune logique ici : on équilibre en changeant ces valeurs.
// Identifiants : 'canon', 'laser', 'roquettes', 'arc'. Le vaisseau en
// monte autant que d'emplacements (statsVaisseau(etat).emplacements) dans
// etat.vaisseau.armes ; les armes possédées sont dans etat.vaisseau.armesPossedees (au
// départ : le canon seul). L'achat et le montage se font au Chantier (étape E7a).
//
// Noms, descriptions et prix : data/chantier.js (ARMES_CHANTIER), seule source des textes.
// Champs communs : disponible (false = « plus tard » : définie mais pas encore utilisable,
// jamais tirée même si elle est montée ; le Chantier l'affiche « Bientôt » ; plus aucune depuis la 0.22), mine (seul le
// laser mine les astéroïdes), portee (unités du monde).
// - Canon à rafales : traits rouille tirés en rafales par les deux canons d'aile.
//   rafale : traits par rafale ; cadence : traits par seconde dans une rafale ; pause :
//   secondes entre deux rafales ; degats : par trait ; vitesse : des traits. Ne touche pas
//   aux astéroïdes (il ne les vise jamais).
// - Laser minier : rayon continu depuis la tourelle dorsale. dps : dégâts par seconde contre
//   chaque sorte de cible (fort contre les rochers, faible contre l'essaim).
// - Roquettes (0.22) : une salve de missiles guidés toutes les recharge secondes. Chacun
//   explose à l'impact : degats à la cible, et part x degats à tout ennemi dans le rayon. La
//   salve se répartit entre les ennemis agressifs proches de la cible (dispersion). Un missile
//   dont la cible meurt en vol en cherche une autre à moins de reprise. ecart : secondes entre
//   deux départs d'une salve ; vitesse : de croisière ; vie : secondes avant qu'il s'éteigne.
//   Pour les nids, les boss et les meutes ; ne mine pas.
// - Arc électrique (0.22) : une décharge toutes les recharge secondes ; elle saute de
//   la cible à l'ennemi le plus proche (à moins de saut), sauts fois, en gardant perte de sa
//   force à chaque fois. machine : multiplicateur contre les Sentinelles. Ne mine pas.
export const ARMES = {
  canon: {
    disponible: true, mine: false, portee: 760,
    rafale: 3, cadence: 9, pause: 0.32, degats: 7, vitesse: 2600,
  },
  laser: {
    disponible: true, mine: true, portee: 680,
    dps: { rocher: 46, ennemi: 7, nid: 7 },
  },
  roquettes: {
    disponible: true, mine: false, portee: 880,
    salve: 4, ecart: 0.13, recharge: 3.6, degats: 13, part: 0.6, rayon: 120,
    dispersion: 260, reprise: 520, vitesse: 760, vie: 3,
  },
  arc: {
    disponible: true, mine: false, portee: 680,
    recharge: 1.25, degats: 14, sauts: 3, saut: 230, perte: 0.75, machine: 1.6,
  },
};
