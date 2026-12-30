// Chantier (étape E7a) : améliorations du vaisseau et armement. Aucune logique ici : on
// équilibre en changeant ces valeurs (src/statsVaisseau.js les lit).
//
// MODULES_VAISSEAU : sept modules, 5 niveaux chacun. niveaux[k] décrit le niveau k + 1 :
// - valeurs : les chiffres de statsVaisseau(etat) que ce niveau fixe ;
// - cout : ce que coûte l'achat de ce niveau (absent au niveau 1, déjà là).
// Au niveau 1, chaque valeur reprend la constante du jeu d'avant le Chantier (radar,
// scanner, soute, vitesse), pour que rien ne change tant qu'on n'a rien acheté.
// effets : les lignes affichées au Chantier (« Soute 4 → 5 ») ; cle = clé de statsVaisseau,
// unite = suffixe, ou format(valeur, niveau) pour un texte à part.
// piece : la partie du dessin du vaisseau qui s'éclaire quand on désigne ce module.
//
// Coûts : le niveau 2 se paie après une ou deux sorties (une sortie rapporte environ
// 15 à 30 ferraille des débris et 15 à 40 minerai des astéroïdes) ; des données
// s'ajoutent aux niveaux 4 et 5.
//
// ARMES_CHANTIER : noms, descriptions et prix des armes (identifiants :
// canon, laser, roquettes, arc), seule source de ces textes. Les chiffres de combat sont
// ailleurs (data/armes.js). prix : null = possédée dès le départ ou pas encore en vente ;
// bientot : affichée mais pas encore en vente (une arme que le combat ne sait pas encore
// tirer, ARMES[id].disponible faux).

import { VAISSEAU, SCANNER, RADAR } from './galaxies.js';
import { SOUTE } from './regles.js';
import { ARMES } from './armes.js';

// Emplacements d'armes montés sur le vaisseau.
export const EMPLACEMENTS = 2;
export const NIVEAU_MAX = 5;

// Le radar identifie le type de ce qu'il repère à partir de ce niveau.
export const RADAR_IDENTIFIE_NIVEAU = 3;

const km = (n) => `${new Intl.NumberFormat('fr-FR').format(n)} km`;

export const MODULES_VAISSEAU = [
  {
    id: 'coque', nom: 'Coque', piece: 'coque',
    description: 'Plaques de blindage rivetées sur la carcasse. Ce que le vaisseau encaisse avant de céder.',
    effets: [{ cle: 'coqueMax', nom: 'Coque', unite: ' pts' }],
    niveaux: [
      { valeurs: { coqueMax: 100 } },
      { valeurs: { coqueMax: 125 }, cout: { ferraille: 20, minerai: 6 } },
      { valeurs: { coqueMax: 155 }, cout: { ferraille: 55, minerai: 18 } },
      { valeurs: { coqueMax: 190 }, cout: { ferraille: 100, minerai: 35, donnees: 1 } },
      { valeurs: { coqueMax: 230 }, cout: { ferraille: 120, minerai: 60, donnees: 2 } },
    ],
  },
  {
    id: 'bouclier', nom: 'Bouclier', piece: 'bouclier',
    description: 'Un champ mince qui prend les coups avant la coque, puis se recharge seul.',
    effets: [
      { cle: 'bouclierMax', nom: 'Bouclier', unite: ' pts' },
      { cle: 'bouclierRecharge', nom: 'Recharge', unite: ' pts/s' },
    ],
    niveaux: [
      { valeurs: { bouclierMax: 50, bouclierRecharge: 10 } },
      { valeurs: { bouclierMax: 62, bouclierRecharge: 12 }, cout: { ferraille: 15, minerai: 10 } },
      { valeurs: { bouclierMax: 76, bouclierRecharge: 14 }, cout: { ferraille: 45, minerai: 25 } },
      { valeurs: { bouclierMax: 92, bouclierRecharge: 17 }, cout: { ferraille: 90, minerai: 45, donnees: 1 } },
      { valeurs: { bouclierMax: 110, bouclierRecharge: 20 }, cout: { ferraille: 110, minerai: 75, donnees: 2 } },
    ],
  },
  {
    id: 'radar', nom: 'Radar', piece: 'radar',
    description: 'L’antenne longue portée. Elle repère ce qui n’est pas encore découvert, bien au-delà du scanner.',
    effets: [
      { cle: 'radarPortee', nom: 'Portée', format: km },
      { nom: 'Type des échos', format: (_, n) => (n >= RADAR_IDENTIFIE_NIVEAU ? 'identifié' : 'inconnu') },
    ],
    niveaux: [
      { valeurs: { radarPortee: RADAR.portee } },
      { valeurs: { radarPortee: 55000 }, cout: { ferraille: 12, minerai: 10 } },
      { valeurs: { radarPortee: 70000 }, cout: { ferraille: 40, minerai: 25 } },
      { valeurs: { radarPortee: 85000 }, cout: { ferraille: 80, minerai: 45, donnees: 1 } },
      { valeurs: { radarPortee: 100000 }, cout: { ferraille: 100, minerai: 70, donnees: 3 } },
    ],
  },
  {
    id: 'scanner', nom: 'Scanner', piece: 'scanner',
    description: 'Les capteurs du nez. Ils lèvent le brouillard autour du vaisseau et identifient ce qui s’y trouve.',
    effets: [{ cle: 'scannerPortee', nom: 'Rayon', format: km }],
    niveaux: [
      { valeurs: { scannerPortee: SCANNER.rayon } },
      { valeurs: { scannerPortee: 750 }, cout: { ferraille: 15, minerai: 8 } },
      { valeurs: { scannerPortee: 850 }, cout: { ferraille: 45, minerai: 22 } },
      { valeurs: { scannerPortee: 960 }, cout: { ferraille: 90, minerai: 40, donnees: 1 } },
      { valeurs: { scannerPortee: 1100 }, cout: { ferraille: 110, minerai: 65, donnees: 2 } },
    ],
  },
  {
    id: 'soute', nom: 'Soute', piece: 'soute',
    description: 'Les réservoirs de carburant, pleins à chaque départ. Un saut vers une autre galaxie coûte 1.',
    effets: [{ cle: 'soute', nom: 'Soute', unite: ' carburant' }],
    niveaux: [
      { valeurs: { soute: SOUTE.capaciteDepart } },
      { valeurs: { soute: 5 }, cout: { ferraille: 15, minerai: 10 } },
      { valeurs: { soute: 6 }, cout: { ferraille: 45, minerai: 25 } },
      { valeurs: { soute: 7 }, cout: { ferraille: 95, minerai: 45, donnees: 1 } },
      { valeurs: { soute: 8 }, cout: { ferraille: 115, minerai: 75, donnees: 2 } },
    ],
  },
  {
    id: 'moteurs', nom: 'Moteurs', piece: 'moteurs',
    description: 'Les tuyères et leurs pompes. Plus de poussée : vitesse normale, croisière et boost en profitent.',
    effets: [{ cle: 'vitesse', nom: 'Vitesse', unite: ' km/s' }],
    niveaux: [
      { valeurs: { vitesse: VAISSEAU.vitesseMax } },
      { valeurs: { vitesse: 315 }, cout: { ferraille: 18, minerai: 8 } },
      { valeurs: { vitesse: 330 }, cout: { ferraille: 55, minerai: 20 } },
      { valeurs: { vitesse: 350 }, cout: { ferraille: 100, minerai: 40, donnees: 1 } },
      { valeurs: { vitesse: 375 }, cout: { ferraille: 120, minerai: 65, donnees: 2 } },
    ],
  },
  { // onglet : sa carte est dans l'onglet Armement. Elles servent quand on est à bord (src/cockpitTourelle.js).
    id: 'tourelles', nom: 'Tourelles', piece: null, onglet: 'armement',
    description: 'Elles se défendent seules quand un essaim vous suit au retour d’une épave. Rien à piloter.',
    effets: [
      { cle: 'tourelles', nom: 'Tourelles', unite: '' },
      { cle: 'tourellesPrecision', nom: 'Coups au but', unite: ' %' },
      { cle: 'tourellesCadence', nom: 'Cadence', unite: '/s' },
    ],
    niveaux: [
      { valeurs: { tourelles: 3, tourellesPrecision: 40, tourellesCadence: 7 } },
      { valeurs: { tourelles: 4, tourellesPrecision: 40, tourellesCadence: 7 }, cout: { ferraille: 25, minerai: 10 } },
      { valeurs: { tourelles: 4, tourellesPrecision: 48, tourellesCadence: 9 }, cout: { ferraille: 60, minerai: 25 } },
      { valeurs: { tourelles: 5, tourellesPrecision: 48, tourellesCadence: 9 }, cout: { ferraille: 95, minerai: 45, donnees: 1 } },
      { valeurs: { tourelles: 6, tourellesPrecision: 56, tourellesCadence: 11 }, cout: { ferraille: 120, minerai: 70, donnees: 2 } },
    ],
  },
];

export const ARMES_CHANTIER = [
  {
    id: 'canon', nom: 'Canon à rafales', prix: null,
    description: 'Deux tubes sous les ailes, des rafales courtes. Fiable, sans rien de spécial.',
  },
  {
    id: 'laser', nom: 'Laser minier', prix: { ferraille: 25 },
    description: 'Un rayon continu qui découpe la roche. La seule arme qui mine les astéroïdes.',
  },
  {
    id: 'roquettes', nom: 'Roquettes', prix: { ferraille: 70, minerai: 35, donnees: 1 }, bientot: !ARMES.roquettes.disponible,
    description: 'Quatre missiles qui cherchent leur proie et explosent en zone. Longue portée, recharge lente.',
  },
  {
    id: 'arc', nom: 'Arc électrique', prix: { ferraille: 55, minerai: 25, donnees: 3 }, bientot: !ARMES.arc.disponible,
    description: 'Une décharge qui saute sur quatre cibles. Terrible contre les Sentinelles et leurs circuits.',
  },
];

// Textes des écrans du Chantier et de la préparation de l'expédition.
export const TEXTES_CHANTIER = {
  titre: 'Chantier',
  sousTitre: 'Vaisseau amarré',
  retour: 'Phare',
  retourAide: 'Retour au Phare',
  ongletModules: 'Modules',
  ongletArmement: 'Armement',
  niveau: 'Niveau',
  niveauMax: 'Niveau maximal',
  ameliorer: 'Améliorer',
  achete: '{nom} : niveau {n}.',
  manque: 'Pas assez de ressources : il manque {liste}.',
  ficheTitre: 'Fiche du vaisseau',
  armesTitre: 'Armes',
  montage: 'Montage actuel',
  emplacement: 'Emplacement {n}',
  vide: 'Vide',
  montageAide: 'Les armes se choisissent avant chaque départ, dans « Préparer l’expédition ».',
  possedee: 'Possédée',
  montee: 'Montée',
  bientot: 'Bientôt',
  acheter: 'Acheter',
  armeAchetee: '{nom} acheté.',
  armeAcheteeMontee: '{nom} acheté et monté sur l’emplacement {n}.',
  // Préparer l'expédition
  prepTitre: 'Préparer l’expédition',
  depart: 'Point de départ',
  profondeur: 'Profondeur {n}',
  departAide: 'Le point de départ se choisit dans la Cartographie.',
  cartographie: 'Cartographie',
  armement: 'Armement',
  armementAide: 'Choisissez un emplacement, puis une arme.',
  armesPossedees: 'Armes possédées',
  vider: 'Vider',
  aucuneArme: 'Aucune arme montée : vous partirez sans pouvoir tirer.',
  vaisseau: 'Vaisseau',
  coque: 'Coque',
  bouclier: 'Bouclier',
  soute: 'Soute',
  carburant: '{n} carburant',
  chantierLien: 'Améliorer au Chantier',
  partir: 'Partir',
  monteSur: '{nom} monté sur l’emplacement {n}.',
};
