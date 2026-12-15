// Banc de simulation : les trois profils de joueur. Chaque profil règle ses seuils, son temps
// « humain » (lire, choisir, passer au Phare) et ses choix (achats, greffes, signaux, crises,
// exploration). Aucun réflexe n'est demandé au Prudent ni au Fonceur ; seul l'Optimiseur
// esquive les attaques annoncées des boss.
import { greffe, comboAvec } from '../../src/greffes.js';

const valeurRes = (r = {}) => (r.ferraille || 0) + 1.5 * (r.minerai || 0) + 1.5 * (r.echantillons || 0) + 5 * (r.donnees || 0) + 8 * (r.carburant || 0);

// Prudent : profil « mon père ». Il vole d'un objectif à l'autre, sonde ce qui est sur sa
// route, ne cherche pas le combat (ni nid ni nid-mère tant qu'il peut l'éviter) et rentre
// dès que la coque passe sous 50 %. Il lit tout, lentement ; au Phare, il fait un ou deux
// achats simples (coque, bouclier) et prend le laser quand le jeu lui dit qu'il en faut un.
export const PRUDENT = {
  id: 'prudent', nom: 'Prudent',
  lenteur: 1.6, tPanneau: 14, tCoupure: 4, tSaut: 14, tDepart: 25, tGreffe: 15, tPhare: 150, tAchat: 25,
  reaction: 2.5,
  seuilRetour: 0.5, seuilKit: 0, seuilStimpak: 0.45, seuilFuiteAPied: 0.35, tAbordageMax: 400,
  boostFuite: false, esquive: false,
  eviteCombat: true,
  // Exploration : ce qu'il fait autour d'un objectif (rayon, types), et s'il s'arrête quand
  // la distorsion est coupée par un amas inconnu.
  explorer: { rayon: 3000, types: ['planete', 'signal', 'anomalie', 'marchand'], max: 3, minage: 25 },
  arretCoupure: 0.25,
  farm: { duree: 900, types: ['planete', 'signal', 'anomalie', 'marchand'], minage: 25 },
  objectifsEvites: ['nid', 'nidmere'],
  secrets: false,
  retourContamination: 101, retourCargaison: 9999,
  // Achats au Phare : au plus deux par visite.
  auPhare(sim) {
    const ph = sim.phare, e = sim.etat;
    let n = 0;
    ph.depenserPoints('combat');
    if (!e.vaisseau.armesPossedees.includes('laser') && sim.m.expeditions >= 1 && ph.acheterLaser()) n++;
    for (const id of ['coque', 'bouclier', 'coque']) { if (n >= 2) break; if (ph.ameliorer(id)) n++; }
    if ((e.consommables.stimpak || 0) < 2 && ph.fabriquer('stimpak')) n++;
    return n;
  },
  choisirGreffe(choix) {
    const pref = ['survie', 'vaisseau'];
    return [...choix].sort((a, b) => pref.indexOf(greffe(b).categorie) - pref.indexOf(greffe(a).categorie))[0];
  },
  // Le choix le plus sûr : pas de contamination, sinon le moins risqué.
  choisirSignal(ev) {
    return [...ev.choix].sort((a, b) => ((a.resultat.contamination || 0) > 0) - ((b.resultat.contamination || 0) > 0) || valeurRes(b.resultat.ressources) - valeurRes(a.resultat.ressources))[0];
  },
  choisirCrise(def, etat, { prixAttente, manque }) {
    const q = def.remede.quete.type;
    if (q !== 'galaxie') return 'remede';
    return Object.keys(manque(prixAttente)).length ? 'remede' : 'attente';
  },
  pretPourGardien: () => true,
};

// Fonceur : il tire sur tout (nids et essaims en route), enchaîne les objectifs dans l'ordre le
// plus court, saute dès qu'il peut et ne rentre qu'en dernier recours (coque sous 15 %, kit
// d'abord). Peu de lecture. Au Phare : coque, bouclier, moteurs ; le laser quand il reste de
// quoi.
export const FONCEUR = {
  id: 'fonceur', nom: 'Fonceur',
  lenteur: 0.6, tPanneau: 5, tCoupure: 1, tSaut: 5, tDepart: 8, tGreffe: 4, tPhare: 40, tAchat: 6,
  reaction: 1,
  seuilRetour: 0.15, seuilKit: 0.35, seuilStimpak: 0.25, seuilFuiteAPied: 0.12, tAbordageMax: 300,
  boostFuite: false, esquive: false,
  eviteCombat: false,
  explorer: { rayon: 2600, types: ['nid'], max: 2, minage: 0 },
  // Quand il doit s'équiper : il fouille et mine ce temps-là, puis rentre dépenser.
  farm: { duree: 600, types: ['nid', 'epave', 'planete'], minage: 30 },
  arretCoupure: 0,
  objectifsEvites: [],
  secrets: false,
  retourContamination: 101, retourCargaison: 9999,
  auPhare(sim) {
    const ph = sim.phare, e = sim.etat;
    let n = 0;
    ph.depenserPoints('combat');
    for (let k = 0; k < 6; k++) {
      const fait = ['coque', 'bouclier', 'moteurs'].some((id) => ph.ameliorer(id));
      if (!fait) break;
      n++;
    }
    // Le laser quand le minerai manque pour améliorer quoi que ce soit (seul le laser mine).
    if (!e.vaisseau.armesPossedees.includes('laser') && (e.vaisseau.niveaux.coque >= 2 || !e.ressources.minerai) && ph.acheterLaser()) n++;
    if (!e.heros.possedes.includes('cloueur') && ph.acheterObjet('cloueur')) n++;
    return n;
  },
  choisirGreffe(choix) {
    const pref = ['vaisseau', 'survie', 'systeme', 'arme'];
    return [...choix].sort((a, b) => pref.indexOf(greffe(b).categorie) - pref.indexOf(greffe(a).categorie))[0];
  },
  choisirSignal(ev) { return ev.choix[0]; },
  choisirCrise(def, etat, { prixAttente, manque }) {
    return Object.keys(manque(prixAttente)).length ? 'remede' : 'attente';
  },
  pretPourGardien: () => true,
};

// Optimiseur : il améliore le vaisseau dès qu'il peut (laser d'abord), choisit les greffes
// utiles (combos, rares), fouille tout autour de ses objectifs (planètes, signaux, épaves,
// nids, minage), fait la galaxie secrète et esquive les attaques des boss. Il rentre quand la
// contamination devient forte ou que la soute est pleine de butin.
export const OPTIMISEUR = {
  id: 'optimiseur', nom: 'Optimiseur',
  lenteur: 1, tPanneau: 7, tCoupure: 2, tSaut: 8, tDepart: 15, tGreffe: 10, tPhare: 120, tAchat: 12,
  reaction: 1,
  seuilRetour: 0.3, seuilKit: 0.5, seuilStimpak: 0.5, seuilFuiteAPied: 0.3, tAbordageMax: 600,
  boostFuite: true, esquive: true,
  eviteCombat: false,
  explorer: { rayon: 3500, types: ['planete', 'signal', 'epave', 'nid', 'anomalie', 'marchand'], max: 8, minage: 40 },
  arretCoupure: 0.6,
  farm: { duree: 900, types: ['planete', 'signal', 'epave', 'nid', 'anomalie', 'marchand'], minage: 40 },
  objectifsEvites: [],
  secrets: true,
  retourContamination: 75, retourCargaison: 9999,
  auPhare(sim) {
    const ph = sim.phare, e = sim.etat;
    let n = 0;
    ph.depenserPoints(e.heros.voies.technique < 5 ? 'technique' : 'combat');
    if (ph.acheterLaser()) n++;
    const ordre = ['coque', 'bouclier', 'moteurs', 'scanner', 'soute', 'radar'];
    for (let k = 0; k < 20; k++) {
      // Le moins cher d'abord (en ferraille + minerai), en suivant l'ordre de préférence.
      const prix = ordre.map((id) => ({ id, c: ph.coutModule(id) })).filter((x) => x.c);
      prix.sort((a, b) => (a.c.ferraille + 1.5 * (a.c.minerai || 0)) * (1 + ordre.indexOf(a.id) * 0.15) - (b.c.ferraille + 1.5 * (b.c.minerai || 0)) * (1 + ordre.indexOf(b.id) * 0.15));
      if (!prix.some((x) => ph.ameliorer(x.id))) break;
      n++;
    }
    for (const id of ['multitesteur', 'cloueur', 'gilet', 'torche', 'foreuse', 'decoupeuse', 'plaques', 'scanner']) if (!e.heros.possedes.includes(id) && ph.acheterObjet(id)) n++;
    for (let k = 0; k < 3 && (e.consommables.stimpak || 0) < 4; k++) if (ph.fabriquer('stimpak')) n++;
    if ((e.consommables.kit || 0) < 2 && ph.fabriquer('kit')) n++;
    for (const id of ['baie', 'infirmerie']) if (ph.construire(id)) n++;
    return n;
  },
  choisirGreffe(choix, tenues) {
    const score = (id) => {
      const g = greffe(id);
      return (comboAvec(id, tenues) ? 10 : 0) + ({ commune: 1, rare: 3, etrange: 2 }[g.rarete] || 0) + (g.categorie === 'arme' ? 1.5 : g.categorie === 'vaisseau' ? 1.2 : 1);
    };
    return [...choix].sort((a, b) => score(b) - score(a))[0];
  },
  choisirSignal(ev) {
    return [...ev.choix].sort((a, b) => (valeurRes(b.resultat.ressources) - (b.resultat.contamination || 0) * 0.8) - (valeurRes(a.resultat.ressources) - (a.resultat.contamination || 0) * 0.8))[0];
  },
  choisirCrise(def, etat, { prixAttente, manque }) {
    const q = def.remede.quete.type;
    if (q === 'objet' || q === 'nid') return 'remede';
    return Object.keys(manque(prixAttente)).length ? 'remede' : 'attente';
  },
  // Il attend d'avoir coque 2 et bouclier 2 (ce que tests/e9-equilibre.mjs juge raisonnable).
  pretPourGardien: (sim) => sim.etat.vaisseau.niveaux.coque >= 2 && sim.etat.vaisseau.niveaux.bouclier >= 2,
};

export const PROFILS = { prudent: PRUDENT, fonceur: FONCEUR, optimiseur: OPTIMISEUR };
