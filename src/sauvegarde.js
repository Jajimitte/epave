// Sauvegarde de la partie.
//
// État de partie = données pures (aucun objet DOM). Lecture : partie.etat. Toute
// modification passe par partie.modifier(fn) : fn change l'état, puis les abonnés de
// partie.surChangement(fn) sont prévenus et une sauvegarde automatique est programmée.
//
// Stockage : localStorage, clé CLE, avec une copie de la sauvegarde précédente (CLE_SECOURS)
// relue si la principale est illisible. Chaque sauvegarde porte un numéro de version ;
// migrer() fait passer les anciennes versions à la version actuelle, étape par étape.
// Écriture : peu après chaque changement, toutes les 30 s (pour l'heure de l'appareil),
// et quand la page passe en arrière-plan ou se ferme.
//
// Code d'export : « EPAVE<version>-<base64 url du JSON>-<somme de contrôle> ».
// EC : le même code sert de fichier de sauvegarde (Options : « Exporter un fichier »,
// « Importer un fichier »). Copies de secours (CLE_COPIES) : les COPIES_MAX dernières, une à
// chaque retour à la base (partie.copieDeSecours(), appelée par main.js) ; partie.copies()
// les liste (la plus récente d'abord), partie.restaurerCopie(i) en recharge une d'un clic ;
// partie.etatStockage() dit si la sauvegarde principale est illisible (écran titre), ou
// 'plus-recente' : écrite par une version plus récente du jeu (onglet resté ouvert pendant une
// mise à jour). Elle est saine : cette page n'écrit plus rien tant qu'elle n'est pas rechargée.

import { RESSOURCES_DEPART, SAUVEGARDE } from '../data/regles.js';
import { MODULES } from '../data/modules.js';
import { horloge } from './horloge.js';
import { metaGalaxie } from './galaxie.js';
import { statsVaisseau, vaisseauDepart, validerVaisseau } from './statsVaisseau.js';
import { lireEtatDepuis } from './vaisseau.js';
import { RAYONS_E2, RAYONS_E2B, ZONE_MORTE, TYPES_POI } from '../data/galaxies.js';
import { profondeurMax } from './profondeur.js';
import { herosDepart, validerHeros, consommablesDepart, validerConsommables } from './heros.js';
import { validerPartieAbordage, validerExpeditionAbordage } from './sauvegardeAbordage.js';
import { criseDepart, validerCrise } from './crises.js';
import { baieDepart, validerBaie } from './baieEtat.js';
import { nouvelleGraine } from './alea.js';
import { validerPrises } from './prises.js';
import { ECHANTILLONS_PAR_GREFFE } from '../data/prises.js';
import { secteursDepart, validerSecteurs, migrerSecteurs, tousObjectifs } from './secteurs.js'; // EC
import { vaisseauxHistoire } from './flotte.js';
import { phareDepart, validerPhare } from './phareVivant.js'; // Vie de la base
import { validerTracteur } from './tracteur.js'; // RT
import { baseDepart, validerBase } from './base.js'; // la base
import { coeurDepart, validerCoeur } from './coeur.js'; // le coeur et sa boucle
import { comptoirDepart, validerComptoir } from './comptoir.js'; // les visiteurs
import { regieDepart, validerRegie } from './regie.js'; // la Régie et ses ordres

export const VERSION_SAUVEGARDE = 19;
// Ce qu'on a abattu, montré dans le carré du vaisseau. Champ ajouté en 0.67 : absent, on part de zéro.
const validerPalmares = (x) => Object.fromEntries(['volants', 'sentinelles', 'nids'].map((k) => [k, Number(x?.[k]) > 0 && Number.isFinite(Number(x[k])) ? Math.floor(Number(x[k])) : 0]));
const CLE = 'epave.partie';
const CLE_SECOURS = 'epave.partie.secours';
const CLE_COPIES = 'epave.partie.copies'; // EC : copies de secours
const COPIES_MAX = 3;
// Vie de la base : copie brute d'une sauvegarde juste avant qu'elle ne soit migrée (les
// MIGRATION_COPIES_MAX dernières versions différentes, jamais effacées par le jeu). Relue
// seulement à la main (Options, essais) : rien ne se perd, même si une migration se trompait.
const CLE_AVANT_MIGRATION = 'epave.partie.avant-migration';
const MIGRATION_COPIES_MAX = 3;

// Migrations : MIGRATIONS[n] transforme une sauvegarde de version n en version n + 1.
// v1 (E1) -> v2 (E2) : ajout de l'expédition en cours (aucune en E1).
// v2 (E2) -> v3 (E2b) : le carburant quitte les réserves de la base pour la soute du vaisseau
//   (remplie) ; une expédition en cours est gardée (graine, cargaison, contamination, durée),
//   mais sa galaxie a été agrandie et ses points d'intérêt replacés : le vaisseau garde sa
//   place relative (même fraction du rayon), la carte est à redécouvrir (brouillard et états
//   remis à zéro, note affichée au chargement).
// v3 (E2b) -> v4 (E2c) : galaxies immenses (rayons x 31 à x 94), points d'intérêt regroupés en
//   amas et brouillard sauvegardé comme un trajet. Même principe : le vaisseau garde sa place
//   relative dans la galaxie (même fraction du rayon), graine, cargaison, soute,
//   contamination et durée sont gardées ; la carte (brouillard, points vus et visités) est à
//   redécouvrir : remise à l'échelle, l'ancien brouillard couvrirait des bandes de 60 km de
//   large sans aucun point connu dedans, et les points d'intérêt ont tous changé de place.
//   Une position dans la zone morte reste à la même distance du bord.
// v4 (E2f) -> v5 (E4) : le vaisseau a ses modules et ses armes :
//   vaisseau = { niveaux: { coque, bouclier, radar, scanner, soute, moteurs : 1 },
//   armes: ['canon', null], armesPossedees: ['canon'] }. Une expédition en cours est gardée ;
//   sa coque et son bouclier partent pleins (ex.combat est créé au chargement).
// v5 (E4) -> v6 (E3) : sauts et profondeur. Nouveaux champs de la partie : depart
//   (profondeur de départ choisie à la Cartographie, 1), descente { record, balises } (record
//   = profondeur de l'expédition en cours s'il y en a une). Une expédition en cours est
//   gardée telle quelle (même galaxie, même position, zone morte comprise) ; elle gagne son parcours :
//   galaxies traversées (1), profondeur la plus basse et profondeur de départ (la sienne).
// v6 (E3) -> v7 (E7a) : Chantier. Le champ vaisseau suit ses règles (statsVaisseau.js,
//   validerVaisseau) : niveaux de 1 à NIVEAU_MAX, exactement EMPLACEMENTS emplacements,
//   chaque arme montée possédée et montée une seule fois.
// v7 (E7a) -> v8 (E10) : crises de campagne. Nouveau champ crise (crises.js : aucune crise
//   active, aucune résolue, épaves visitées comptées à partir de 0).
// v8 (E10) -> v9 (E8) : héros complet (heros.js, validerHeros : niveau et XP gardés, voies à 0,
//   équipement de départ) et consommables gardés à la base ({ stimpak: 2, batterie: 1, kit: 1 }).
// v9 (E8) -> v10 (E5) : abordage. Nouveaux champs de la partie : journaux et plans trouvés
//   (vides) ; une expédition en cours est gardée, sans épave abordée (ses champs abordage,
//   epaves et pvHeros : sauvegardeAbordage.js). Les consommables sont ceux d'E8 (heros.js).
// v10 (E5) -> v11 (E7b) : Baie d'expédition. Nouveau champ baie (baieEtat.js : aucun
//   récupérateur, graine des candidats, signaux reçus vides) ; la Baie reste à construire.
// v11 (E7b) -> v12 (EV) : plusieurs vaisseaux. Le champ vaisseau gagne modele ('canonniere') et
//   modelesPossedes (['canonniere']) ; niveaux et armes sont gardés (validerVaisseau).
// v12 (EV) -> v13 (E6) : greffes. Une expédition en cours gagne greffes (aucune) et greffesEtat
//   (aucun choix en attente) , retirés en v19.
// v13 (E6) -> v14 (EC) : secteurs et chapitres. Nouveau champ secteurs (src/secteurs.js,
//   migrerSecteurs) : le record de palier devient un avancement de secteur (gardiens abattus
//   = secteurs libérés, galaxies de profondeur atteinte visitées), expliqué une fois à la base.
//   Tout le reste est gardé tel quel ; une expédition en cours continue dans sa galaxie.
// v14 (EC) -> v15 (Vie de la base) : nouveau champ phare (src/phareVivant.js : survivants,
//   plans, faisceaux notés, journal de la base). Idempotente : un champ phare déjà là est
//   gardé (validé). Les survivants et plans des objectifs déjà faits ne sont pas inventés
//   ici : ils arrivent au prochain passage à la base (synchroniser), comme en jeu ; une
//   expédition ou un abordage en cours continuent tels quels. Une copie brute de la
//   sauvegarde est gardée avant (CLE_AVANT_MIGRATION).
// v15 (Vie de la base) -> v16 (RT) : épaves légendaires à quai (phare.quais, vide) ; une expédition
//   en cours gagne tracteur (aucune épave en remorque) et debris (aucun ramassé). Rien d'autre
//   ne bouge : un plan de rayon tracteur déjà retrouvé devient simplement constructible.
// v16 (RT) -> v17 (la base) : nouveau champ base (src/base.js : niveaux et terrains, vides). Tout ce
//   qui était construit l'est toujours, au niveau 1, à sa place habituelle.
// Capacité de la soute d'une ancienne sauvegarde : celle du niveau 1.
const capaciteSoute = () => statsVaisseau(null).soute;
// v18 -> v19 : les greffes n'existent plus. Celles d'une sortie en cours (tenues ou à choisir) et celle du
//   bocal de Vasko deviennent des échantillons ; les épaves déjà récompensées restent notées (prises.js).
function sansGreffes(d) {
  const compte = (l) => (Array.isArray(l) ? l.length : 0), plus = (r, n) => ({ ...(r || {}), echantillons: (Number(r?.echantillons) || 0) + n * ECHANTILLONS_PAR_GREFFE });
  let { expedition, ressources } = d; const x = expedition && typeof expedition === 'object' ? expedition : null;
  if (x) {
    const n = compte(x.greffes) + compte(x.greffesEtat?.attente), { greffes, greffesEtat, ...reste } = x;
    expedition = { ...reste, prises: validerPrises(x).prises, ...(n ? { cargaison: plus(x.cargaison, n) } : {}) };
  }
  const phare = d.phare && typeof d.phare === 'object' ? { ...d.phare } : d.phare;
  if (phare?.bocal) { if (phare.bocal.garde) ressources = plus(ressources, 1); delete phare.bocal; }
  return { ...d, ressources, expedition, phare };
}
const MIGRATIONS = {
  1: (d) => ({ ...d, expedition: null }),
  2: (d) => {
    const ressources = { ...(d.ressources || {}) };
    delete ressources.carburant;
    let expedition = d.expedition && typeof d.expedition === 'object' ? { ...d.expedition } : null;
    if (expedition) {
      const cargaison = { ...(expedition.cargaison || {}) };
      delete cargaison.carburant;
      let x = Number(expedition.x), y = Number(expedition.y);
      const graine = Number(expedition.graine);
      if (Number.isInteger(graine) && graine > 0 && Number.isFinite(x) && Number.isFinite(y)) {
        const taille = metaGalaxie(graine).taille;
        const k = (RAYONS_E2B[taille.id] || taille.rayon) / (RAYONS_E2[taille.id] || taille.rayon); // vers les rayons d'E2b (v3)
        x *= k; y *= k;
      }
      expedition = { ...expedition, x, y, cargaison, carburant: capaciteSoute(), brouillard: '', pois: '', sorties: '', note: 'migreeE2' };
    }
    return { ...d, ressources, expedition };
  },
  3: (d) => {
    let expedition = d.expedition && typeof d.expedition === 'object' ? { ...d.expedition } : null;
    if (expedition) {
      let x = Number(expedition.x), y = Number(expedition.y);
      const graine = Number(expedition.graine);
      if (Number.isInteger(graine) && graine > 0 && Number.isFinite(x) && Number.isFinite(y)) {
        const taille = metaGalaxie(graine).taille;
        const ancien = RAYONS_E2B[taille.id] || taille.rayon;
        const r = Math.hypot(x, y);
        // Dans la galaxie : même fraction du rayon ; dans la zone morte : même écart au bord.
        const nr = r <= ancien ? (r * taille.rayon) / ancien : taille.rayon + (r - ancien);
        if (r > 0) { x *= nr / r; y *= nr / r; }
      }
      expedition = { ...expedition, x, y, brouillard: '', pois: '', sorties: '', note: 'migreeE2b' };
    }
    return { ...d, expedition };
  },
  4: (d) => ({ ...d, vaisseau: vaisseauDepart() }),
  5: (d) => {
    let expedition = d.expedition && typeof d.expedition === 'object' ? { ...d.expedition } : null;
    const p = Math.max(1, Math.floor(Number(expedition?.profondeur) || 1));
    if (expedition) expedition = { ...expedition, galaxies: 1, plusProfond: p, departProfondeur: p };
    return { ...d, expedition, depart: 1, descente: { record: expedition ? p : 1, balises: [] } };
  },
  6: (d) => ({ ...d, vaisseau: validerVaisseau(d.vaisseau) }),
  7: (d) => ({ ...d, crise: criseDepart() }),
  8: (d) => ({ ...d, heros: validerHeros(d.heros), consommables: consommablesDepart() }),
  9: (d) => ({ ...d, journaux: d.journaux || [], plans: d.plans || [] }),
  10: (d) => ({ ...d, baie: baieDepart(nouvelleGraine()) }),
  11: (d) => ({ ...d, vaisseau: validerVaisseau(d.vaisseau) }),
  12: (d) => ({ ...d, expedition: d.expedition && typeof d.expedition === 'object' ? { ...d.expedition, greffes: [], greffesEtat: { n: 0, attente: [], epaves: [] } } : null }),
  13: (d) => ({ ...d, secteurs: migrerSecteurs(d.descente) }),
  14: (d) => ({ ...d, phare: d.phare && typeof d.phare === 'object' ? validerPhare(d.phare) : phareDepart() }),
  15: (d) => ({ ...d, phare: validerPhare(d.phare), expedition: d.expedition && typeof d.expedition === 'object' ? { ...d.expedition, ...validerTracteur(d.expedition) } : null }),
  16: (d) => ({ ...d, base: validerBase(d.base) }),
  17: (d) => ({ ...d, coeur: validerCoeur(d.coeur), comptoir: validerComptoir(d.comptoir) }),
  18: sansGreffes,
};

// Descente (E3) : record de profondeur (au moins 1) et balises posées (paliers des gardiens).
function validerDescente(x, expedition) {
  const max = profondeurMax();
  const balises = Array.isArray(x?.balises)
    ? [...new Set(x.balises.map((b) => Math.floor(Number(b))).filter((b) => Number.isFinite(b) && b > 1 && b <= max))].sort((a, b) => a - b)
    : [];
  const record = Math.min(max, Math.max(1, Math.floor(Number(x?.record) || 1), expedition?.plusProfond || 1, ...balises));
  return { record, balises };
}

const abonnes = new Set();
let minuterie = null;
let surErreur = () => {};

function nouvelEtat() {
  const maintenant = horloge.maintenant();
  const modules = {};
  for (const m of MODULES) modules[m.id] = { construit: m.cout === 0 };
  return {
    version: VERSION_SAUVEGARDE,
    creeLe: maintenant,
    derniereHeure: maintenant,
    tempsJeuMs: 0,
    ressources: { ...RESSOURCES_DEPART },
    modules,
    heros: herosDepart(),
    consommables: consommablesDepart(),
    expeditions: 0,
    expedition: null,
    depart: 1,
    descente: { record: 1, balises: [] },
    vaisseau: vaisseauDepart(),
    ...validerPartieAbordage({}), // E5
    crise: criseDepart(), // E10
    baie: baieDepart(nouvelleGraine()), // E7b
    secteurs: secteursDepart(), // EC
    phare: phareDepart(), // Vie de la base
    base: baseDepart(),
    coeur: coeurDepart(), comptoir: comptoirDepart(), regie: regieDepart(), palmares: validerPalmares(),
  };
}

function migrer(donnees) {
  let v = Number(donnees.version) || 1;
  if (v > VERSION_SAUVEGARDE) throw new Error('Sauvegarde venant d\'une version plus récente du jeu.');
  while (v < VERSION_SAUVEGARDE) {
    const etape = MIGRATIONS[v];
    if (!etape) throw new Error(`Migration manquante depuis la version ${v}.`);
    donnees = etape(donnees);
    v += 1;
    donnees.version = v;
  }
  return donnees;
}

// Complète les champs manquants et corrige les valeurs impossibles.
function valider(d) {
  if (!d || typeof d !== 'object') throw new Error('Sauvegarde vide.');
  const base = nouvelEtat();
  const entier = (x, defaut) => (Number.isFinite(Number(x)) && Number(x) >= 0 ? Math.floor(Number(x)) : defaut);
  const res = {};
  for (const id of Object.keys(base.ressources)) res[id] = entier(d.ressources?.[id], base.ressources[id]);
  const modules = {};
  for (const m of MODULES) modules[m.id] = { construit: Boolean(d.modules?.[m.id]?.construit ?? base.modules[m.id].construit) };
  const etat = {
    version: VERSION_SAUVEGARDE,
    creeLe: entier(d.creeLe, base.creeLe),
    derniereHeure: entier(d.derniereHeure, base.derniereHeure),
    tempsJeuMs: entier(d.tempsJeuMs, 0),
    ressources: res,
    modules,
    heros: validerHeros(d.heros),
    consommables: validerConsommables(d.consommables),
    expeditions: entier(d.expeditions, 0),
    ...validerSuite(d),
    ...validerPartieAbordage(d), // E5 : journaux, plans
    baie: validerBaie(d.baie), // E7b : récupérateurs, sorties, signaux
    secteurs: validerSecteurs(d.secteurs), // EC : secteurs et chapitres
    phare: validerPhare(d.phare), // Vie de la base : survivants, plans, faisceaux, journal
    base: validerBase(d.base), // niveaux et terrains des bâtiments
    coeur: validerCoeur(d.coeur), comptoir: validerComptoir(d.comptoir), regie: validerRegie(d.regie), palmares: validerPalmares(d.palmares), // la boucle, les visiteurs, les ordres, les trophées
  };
  vaisseauxHistoire(etat, tousObjectifs()); // 0.22 : l'épave relevée, si son objectif était déjà fait
  return etat;
}

// Champs d'E3 (expédition, départ, descente) et vaisseau (E4, règles du Chantier E7a) ; la
// soute de l'expédition est bornée par celle du vaisseau.
function validerSuite(d) {
  const vaisseau = validerVaisseau(d.vaisseau);
  const expedition = validerExpedition(d.expedition, statsVaisseau({ vaisseau }).soute);
  const descente = validerDescente(d.descente, expedition);
  const dep = Math.floor(Number(d.depart) || 1);
  return { expedition, depart: descente.balises.includes(dep) ? dep : 1, descente, vaisseau, crise: validerCrise(d.crise) };
}

// Combat de l'expédition en cours (E4) : coque et bouclier actuels (null = pleins), ennemis
// tués (ids séparés par « ; », les 8000 derniers), nids entamés (« i:pv:vagues » séparés par
// « ; ») et ennemis réveillés (position, points de vie, repaire), pour reprendre un combat
// après un rechargement.
function validerCombat(c) {
  if (!c || typeof c !== 'object') return null;
  const n = (v) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : null);
  const id = /^[a-z][0-9.]*$/;
  const morts = typeof c.morts === 'string' ? c.morts.split(';').filter((x) => id.test(x)).slice(-8000).join(';') : '';
  const nids = typeof c.nids === 'string' && /^[0-9:.;]*$/.test(c.nids) ? c.nids : '';
  const actifs = Array.isArray(c.actifs) ? c.actifs.slice(0, 200).filter((e) => e && typeof e === 'object' && id.test(e.id)
    && ['rejeton', 'sentinelle'].includes(e.t) && [e.x, e.y, e.pv, e.hx, e.hy].every((v) => Number.isFinite(Number(v))))
    .map((e) => ({ id: e.id, t: e.t, x: Number(e.x), y: Number(e.y), pv: Math.max(1, Number(e.pv)), hx: Number(e.hx), hy: Number(e.hy) })) : [];
  // E9 : boss entamés (« i:pv:phase », « :1 » en plein combat, séparés par « ; ») ; les boss abattus sont dans morts (« b<i> »).
  const boss = typeof c.boss === 'string' && /^[0-9:.;]*$/.test(c.boss) ? c.boss : '';
  return { coque: n(c.coque), bouclier: n(c.bouclier), morts, nids, actifs, boss };
}

// Expédition en cours (E2, E2b, E2c) : graine, profondeur, position (n'importe où, zone morte
// comprise, jusqu'à ZONE_MORTE.limiteMonde), brouillard (trajet du scanner, brouillard.js), états des points d'intérêt
// et des sorties (un chiffre par point), cargaison, soute de carburant, contamination, durée.
// Les longueurs exactes sont revérifiées contre la galaxie régénérée (expedition.js).
function validerExpedition(x, capacite = capaciteSoute()) {
  if (!x || typeof x !== 'object') return null;
  const n = (v, defaut = 0) => (Number.isFinite(Number(v)) ? Number(v) : defaut);
  const graine = n(x.graine, NaN);
  if (!Number.isInteger(graine) || graine <= 0 || graine > 0xffffffff) return null;
  const cargaison = {};
  for (const id of Object.keys(RESSOURCES_DEPART)) cargaison[id] = Math.max(0, Math.floor(n(x.cargaison?.[id])));
  const chiffres = (t) => (typeof t === 'string' && /^[0-3]*$/.test(t) ? t : '');
  const L = ZONE_MORTE.limiteMonde;
  const coord = (c) => Math.min(L, Math.max(-L, n(c)));
  const profondeur = Math.min(profondeurMax(), Math.max(1, Math.floor(n(x.profondeur, 1))));
  // E3 : parcours de l'expédition (galaxies traversées, la plus profonde, celle du départ).
  const departProfondeur = Math.min(profondeur, Math.max(1, Math.floor(n(x.departProfondeur, profondeur))));
  return {
    graine,
    profondeur,
    galaxies: Math.max(1, Math.floor(n(x.galaxies, 1))),
    plusProfond: Math.min(profondeurMax(), Math.max(profondeur, Math.floor(n(x.plusProfond, profondeur)))),
    departProfondeur,
    x: coord(x.x), y: coord(x.y), angle: n(x.angle),
    brouillard: typeof x.brouillard === 'string' ? x.brouillard : '',
    pois: chiffres(x.pois),
    sorties: chiffres(x.sorties),
    // E2f.2 : astéroïdes détruits (ids « cx,cy,i » séparés par « ; »), les 6000 derniers.
    rochers: typeof x.rochers === 'string' && /^[-0-9,;]*$/.test(x.rochers) ? x.rochers.split(';').filter(Boolean).slice(-6000).join(';') : '',
    cargaison,
    carburant: Math.min(capacite, Math.max(0, Math.floor(n(x.carburant, capacite)))),
    contamination: Math.min(100, Math.max(0, n(x.contamination))),
    dureeMs: Math.max(0, n(x.dureeMs)),
    commenceLe: Math.max(0, n(x.commenceLe)),
    combat: validerCombat(x.combat),
    // Points d'intérêt visités dans les galaxies déjà quittées (bilan) : { type: nombre }.
    visites: Object.fromEntries(Object.keys(TYPES_POI).map((t) => [t, Math.max(0, Math.floor(n(x.visites?.[t])))]).filter(([, q]) => q > 0)),
    ...(x.note === 'migreeE2' || x.note === 'migreeE2b' || x.note === 'arrivee' ? { note: x.note } : {}),
    ...validerExpeditionAbordage(x), // E5 : abordage, epaves, pvHeros
    ...validerPrises(x), // épaves fouillées déjà payées
    ...validerTracteur(x), // RT : tracteur, debris
  };
}

// Vie de la base : avant de migrer une sauvegarde lue dans le stockage, sa copie brute est
// gardée (une fois par contenu différent, les MIGRATION_COPIES_MAX dernières).
function garderAvantMigration(brut, donnees) {
  const v = Number(donnees?.version) || 1;
  if (v >= VERSION_SAUVEGARDE) return;
  try {
    let l = JSON.parse(localStorage.getItem(CLE_AVANT_MIGRATION) || '[]');
    if (!Array.isArray(l)) l = [];
    if (l.some((c) => c && c.json === brut)) return;
    l.push({ le: Date.now(), de: v, vers: VERSION_SAUVEGARDE, json: brut });
    localStorage.setItem(CLE_AVANT_MIGRATION, JSON.stringify(l.slice(-MIGRATION_COPIES_MAX)));
  } catch (e) {
    console.info('Copie avant migration impossible :', e.message); // stockage plein : la sauvegarde d'origine reste en secours
  }
}

function lire(cle) {
  try {
    const brut = localStorage.getItem(cle);
    if (!brut) return null;
    const donnees = JSON.parse(brut);
    garderAvantMigration(brut, donnees);
    return valider(migrer(donnees));
  } catch (e) {
    console.warn('Sauvegarde illisible :', cle, e.message);
    return null;
  }
}

// EC : copies de secours, [{ le, json }] (la plus ancienne d'abord).
function lireCopies() {
  try {
    const l = JSON.parse(localStorage.getItem(CLE_COPIES) || '[]');
    return Array.isArray(l) ? l.filter((c) => c && typeof c.json === 'string').slice(-COPIES_MAX) : [];
  } catch { return []; }
}
function lireJson(json) {
  try { return valider(migrer(JSON.parse(json))); } catch { return null; }
}
// Résumé d'une partie, pour choisir une copie : expéditions, niveau du héros, réserves.
function resume(d) {
  return { expeditions: d.expeditions || 0, niveau: d.heros?.niveau || 1, ferraille: d.ressources?.ferraille || 0, noyaux: d.ressources?.noyaux || 0,
    secteur: d.secteurs?.gardiens ? Math.min(4, (d.secteurs.gardiens.length || 0) + 1) : 1, tempsJeuMs: d.tempsJeuMs || 0 };
}

// La sauvegarde de l'appareil vient-elle d'une version plus récente du jeu ?
function plusRecente(cle) {
  try { return Number(JSON.parse(localStorage.getItem(cle) || 'null')?.version) > VERSION_SAUVEGARDE; } catch { return false; }
}
const ERREUR_PLUS_RECENTE = "Une version plus récente du jeu a enregistré cette partie. Rechargez la page.";

const avantEcriture = new Set();

function ecrire() {
  if (!partie.etat) return false;
  if (plusRecente(CLE)) { surErreur(Object.assign(new Error(ERREUR_PLUS_RECENTE), { plusRecente: true })); return false; }
  for (const fn of [...avantEcriture]) fn(partie.etat);
  partie.etat.derniereHeure = horloge.maintenant();
  try {
    const precedente = localStorage.getItem(CLE);
    if (precedente) localStorage.setItem(CLE_SECOURS, precedente);
    localStorage.setItem(CLE, JSON.stringify(partie.etat));
    return true;
  } catch (e) {
    surErreur(e);
    return false;
  }
}

// --- Code d'export -------------------------------------------------------------------

function sommeControle(texte) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0').slice(0, 6);
}

function versBase64(texte) {
  let bin = '';
  for (const o of new TextEncoder().encode(texte)) bin += String.fromCharCode(o);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function depuisBase64(b64) {
  const norm = b64.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(norm + '='.repeat((4 - (norm.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

// --- API ---------------------------------------------------------------------------

export const partie = {
  etat: null,

  existe() {
    return Boolean(lire(CLE) || lire(CLE_SECOURS));
  },

  // Sauvegarde enregistrée (lue sans la charger), ou null.
  apercu() {
    return lire(CLE) || lire(CLE_SECOURS);
  },

  // Renvoie l'horodatage de la dernière sauvegarde, ou null.
  derniereHeureEnregistree() {
    const d = lire(CLE) || lire(CLE_SECOURS);
    return d ? d.derniereHeure : null;
  },

  charger() {
    if (plusRecente(CLE)) return null; // jamais l'écriture d'avant à la place d'une partie plus récente
    partie.etat = lire(CLE) || lire(CLE_SECOURS);
    if (partie.etat) signaler();
    return partie.etat;
  },

  nouvelle() {
    if (plusRecente(CLE)) return null;
    partie.etat = nouvelEtat();
    localStorage.removeItem(CLE_SECOURS);
    ecrire();
    signaler();
    return partie.etat;
  },

  modifier(fn) {
    if (!partie.etat) return;
    fn(partie.etat);
    signaler();
    partie.programmer();
  },

  programmer() {
    clearTimeout(minuterie);
    minuterie = setTimeout(ecrire, SAUVEGARDE.delaiApresChangementMs);
  },

  sauverMaintenant() {
    clearTimeout(minuterie);
    return ecrire();
  },

  surChangement(fn) {
    abonnes.add(fn);
    return () => abonnes.delete(fn);
  },

  // fn(etat) est appelée juste avant chaque écriture : l'expédition y recopie sa position
  // et son brouillard, qui changent trop souvent pour passer par modifier().
  avantEcriture(fn) {
    avantEcriture.add(fn);
    return () => avantEcriture.delete(fn);
  },

  surErreurEcriture(fn) {
    surErreur = fn;
  },

  exporterCode() {
    if (!partie.etat) return null;
    for (const fn of [...avantEcriture]) fn(partie.etat);
    partie.etat.derniereHeure = horloge.maintenant();
    const json = JSON.stringify(partie.etat);
    return `EPAVE${VERSION_SAUVEGARDE}-${versBase64(json)}-${sommeControle(json)}`;
  },

  // Renvoie { ok: true } ou { ok: false, erreur: 'message pour le joueur' }.
  importerCode(code) {
    const propre = String(code || '').replace(/\s+/g, '');
    const m = /^EPAVE(\d+)-([A-Za-z0-9_-]+)-([0-9a-f]{6})$/.exec(propre);
    if (!m) return { ok: false, erreur: "Ce texte n'est pas un code de sauvegarde d'Épave." };
    if (plusRecente(CLE)) return { ok: false, erreur: ERREUR_PLUS_RECENTE };
    let json;
    try { json = depuisBase64(m[2]); } catch { return { ok: false, erreur: 'Code abîmé : impossible de le lire.' }; }
    if (sommeControle(json) !== m[3]) return { ok: false, erreur: 'Code incomplet ou modifié. Vérifiez la copie.' };
    try {
      partie.etat = valider(migrer(JSON.parse(json)));
    } catch (e) {
      return { ok: false, erreur: e.message };
    }
    ecrire();
    signaler();
    return { ok: true };
  },

  // --- EC : copies de secours, fichier de sauvegarde -----------------------------------
  // Copie de l'état actuel (au retour à la base) ; on garde les COPIES_MAX dernières.
  copieDeSecours() {
    if (!partie.etat) return false;
    try {
      const l = lireCopies();
      l.push({ le: horloge.maintenant(), json: JSON.stringify(partie.etat) });
      localStorage.setItem(CLE_COPIES, JSON.stringify(l.slice(-COPIES_MAX)));
      return true;
    } catch (e) {
      // Stockage plein : on garde au moins la plus récente.
      try { localStorage.setItem(CLE_COPIES, JSON.stringify([{ le: horloge.maintenant(), json: JSON.stringify(partie.etat) }])); return true; } catch { surErreur(e); return false; }
    }
  },

  // Copies de secours, la plus récente d'abord : [{ i, le, lisible, resume }].
  copies() {
    return lireCopies().map((c, i) => {
      const d = lireJson(c.json);
      return { i, le: Number(c.le) || 0, lisible: Boolean(d), resume: d ? resume(d) : null };
    }).reverse();
  },

  // Recharge la copie i (indice donné par copies()) : { ok } ou { ok: false, erreur }.
  restaurerCopie(i) {
    if (plusRecente(CLE)) return { ok: false, erreur: ERREUR_PLUS_RECENTE };
    const c = lireCopies()[i];
    const d = c && lireJson(c.json);
    if (!d) return { ok: false, erreur: 'Cette copie est illisible.' };
    partie.etat = d;
    ecrire();
    signaler();
    return { ok: true };
  },

  // État du stockage : principale 'absente' | 'ok' | 'plus-recente' | 'illisible' (secours : la copie de
  // l'écriture précédente, relue d'office si la principale est illisible).
  etatStockage() {
    const brut = (cle) => { try { return localStorage.getItem(cle); } catch { return null; } };
    const etat = (cle) => (!brut(cle) ? 'absente' : plusRecente(cle) ? 'plus-recente' : lire(cle) ? 'ok' : 'illisible');
    return { principale: etat(CLE), secours: etat(CLE_SECOURS), copies: partie.copies() };
  },

  // Fichier de sauvegarde : { nom, texte } (le texte est le code d'export).
  exporterFichier() {
    const code = partie.exporterCode();
    if (!code) return null;
    const j = new Date(horloge.maintenant());
    const deux = (n) => String(n).padStart(2, '0');
    return { nom: `epave-${j.getFullYear()}-${deux(j.getMonth() + 1)}-${deux(j.getDate())}-${deux(j.getHours())}h${deux(j.getMinutes())}.epave`, texte: `${code}\n` };
  },

  // Vie de la base : copies brutes gardées avant une migration, la plus récente d'abord :
  // [{ i, le, de, vers, lisible }] ; restaurerAvantMigration(i) recharge l'une d'elles (migrée).
  copiesAvantMigration() {
    try {
      const l = JSON.parse(localStorage.getItem(CLE_AVANT_MIGRATION) || '[]');
      return (Array.isArray(l) ? l : []).map((c, i) => ({ i, le: Number(c?.le) || 0, de: Number(c?.de) || 0, vers: Number(c?.vers) || 0, lisible: Boolean(c && lireJson(c.json)) })).reverse();
    } catch { return []; }
  },
  restaurerAvantMigration(i) {
    if (plusRecente(CLE)) return { ok: false, erreur: ERREUR_PLUS_RECENTE };
    let c = null;
    try { c = JSON.parse(localStorage.getItem(CLE_AVANT_MIGRATION) || '[]')[i]; } catch { /* illisible */ }
    const d = c && lireJson(c.json);
    if (!d) return { ok: false, erreur: 'Cette copie est illisible.' };
    partie.etat = d;
    ecrire();
    signaler();
    return { ok: true };
  },

  // Ajoute le temps passé en jeu (appelé par la boucle).
  compterTemps(ms) {
    if (partie.etat) partie.etat.tempsJeuMs += ms;
  },
};

// E7a : vaisseau.js lit les niveaux du vaisseau dans la partie chargée.
lireEtatDepuis(() => partie.etat);

function signaler() {
  for (const fn of [...abonnes]) fn(partie.etat);
}

// Sauvegarde de fond et à la fermeture.
let cumul = 0;
horloge.chaqueImage((dt) => {
  if (!partie.etat || document.hidden) return;
  partie.compterTemps(dt * 1000);
  cumul += dt * 1000;
  if (cumul >= SAUVEGARDE.intervalleFondMs) { cumul = 0; ecrire(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) partie.sauverMaintenant(); });
window.addEventListener('pagehide', () => partie.sauverMaintenant());
