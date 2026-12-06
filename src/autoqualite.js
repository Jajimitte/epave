// Qualité Automatique (E2f) : choisit et suit le palier de rendu (PALIERS, data/rendu3d.js)
// à partir des images réellement affichées. Aucune fenêtre, aucune question au joueur.
// Réglages : AUTO et FLUIDITE (data/rendu3d.js).
//
// const a = creerAutoQualite({ paliers, depart, calibrer, sansHausse }) ;
//   paliers : liste effective (plafonds de densité ramenés à l'écran, doublons retirés),
//   depart : indice du palier de départ ; calibrer : mesure d'abord (premier lancement,
//   nouvelle version, autre écran, autre carte graphique) ; sansHausse : jamais de remontée
//   (rendu sans carte graphique).
// a.image(dt, compte, gpuMs) à chaque image (compte : faux quand le jeu est en pause, onglet
//   caché ou fenêtre ouverte : la fenêtre de mesure repart de zéro). Renvoie null ou
//   { indice, raison } quand il faut changer de palier ou mémoriser le palier :
//   - 'calibrage' : palier suivant à mesurer ; 'calibre' : mesure finie, palier à garder ;
//   - 'baisse' : sous FLUIDITE.seuil i/s trop longtemps, un palier de moins ;
//   - 'hausse' : de la marge depuis longtemps, essai du palier au-dessus ;
//   - 'garde' : l'essai a tenu (palier à mémoriser) ; 'retour' : l'essai n'a pas tenu, on
//     redescend et l'attente avant le prochain essai de ce palier double (pas de yoyo) ;
//   - 'inutile' : le palier plus léger n'a rien fait gagner (images limitées à 30 par
//     seconde par un mode d'économie d'énergie, processeur saturé...) : on revient au plus
//     beau, et on ne baisse plus tant que la fluidité ne se dégrade pas nettement en dessous.
// a.indice, a.phase ('calibrage' | 'suivi' | 'essai'), a.calibrage : [{ id, ips, pire }]
// (résultats de la mesure, pour le diagnostic).

import { AUTO, FLUIDITE } from '../data/rendu3d.js';

export function creerAutoQualite({ paliers, depart = 0, calibrer = false, sansHausse = false }) {
  const dernier = paliers.length - 1;
  const ech = new Float32Array(1024); // intervalles de la fenêtre en cours (rien de créé par image)
  let n = 0, somme = 0;
  let attente = AUTO.attente;
  let tMarge = 0, tEssai = 0;
  const echecs = new Map();          // id du palier -> essais ratés (session)
  // Dernière baisse (indice quitté, i/s avant) : la mesure suivante dit si elle a servi.
  let avant = null, sansEffet = 0;
  const a = {
    indice: Math.max(0, Math.min(dernier, depart)),
    phase: calibrer && !sansHausse ? 'calibrage' : 'suivi',
    calibrage: [],
    image(dt, compte, gpuMs = null) {
      if (!compte || !(dt > 0) || dt > 1) { n = 0; somme = 0; return null; }
      if (attente > 0) { attente -= dt; return null; }
      if (n < ech.length) ech[n++] = dt;
      somme += dt;
      const fenetre = a.phase === 'calibrage' ? AUTO.fenetre : FLUIDITE.duree;
      if (somme < fenetre) return null;
      const ips = n / somme;
      const p95 = centile95();
      n = 0; somme = 0;
      return a.phase === 'calibrage' ? calibrage(ips, p95) : suivi(ips, p95, gpuMs, fenetre);
    },
  };

  function centile95() {
    const v = ech.subarray(0, n).sort();
    return v[Math.min(n - 1, Math.floor(n * 0.95))] * 1000;
  }
  const tient = (ips, p95) => ips >= AUTO.ipsTenue && p95 <= AUTO.saccadeMs;
  function changer(i, raison) {
    a.indice = i;
    attente = AUTO.attenteChangement;
    return { indice: i, raison };
  }

  // Une baisse qui ne gagne pas 5 % d'images ne sert à rien : retour au palier quitté.
  function verifierBaisse(ips) {
    const b = avant;
    avant = null;
    if (!b || ips > b.ips * 1.05) return null;
    sansEffet = Math.max(ips, b.ips);
    a.phase = 'suivi'; tMarge = 0;
    return changer(b.indice, 'inutile');
  }

  function calibrage(ips, p95) {
    a.calibrage.push({ id: paliers[a.indice].id, ips: Math.round(ips), pire: Math.round(p95) });
    const inutile = verifierBaisse(ips);
    if (inutile) return inutile;
    if (tient(ips, p95) || a.indice >= dernier) { a.phase = 'suivi'; tMarge = 0; return { indice: a.indice, raison: 'calibre' }; }
    const saut = ips < AUTO.saut3 ? 3 : ips < AUTO.saut2 ? 2 : 1;
    avant = { indice: a.indice, ips };
    return changer(Math.min(dernier, a.indice + saut), 'calibrage');
  }

  function suivi(ips, p95, gpuMs, fenetre) {
    if (a.phase === 'essai') {
      if (!tient(ips, p95)) {
        const id = paliers[a.indice].id;
        echecs.set(id, (echecs.get(id) || 0) + 1);
        a.phase = 'suivi'; tMarge = 0;
        return changer(Math.min(dernier, a.indice + 1), 'retour');
      }
      tEssai += fenetre;
      if (tEssai >= AUTO.essai) { a.phase = 'suivi'; tMarge = 0; return { indice: a.indice, raison: 'garde' }; }
      return null;
    }
    const inutile = verifierBaisse(ips);
    if (inutile) return inutile;
    if (ips >= FLUIDITE.seuil) sansEffet = 0;
    if (ips < FLUIDITE.seuil && !(sansEffet && ips > sansEffet * 0.85)) {
      tMarge = 0;
      if (a.indice >= dernier) return null;
      avant = { indice: a.indice, ips };
      // Le palier quitté compte comme un essai raté : on n'y remonte pas tout de suite.
      const id = paliers[a.indice].id;
      echecs.set(id, (echecs.get(id) || 0) + 1);
      return changer(a.indice + 1, 'baisse');
    }
    if (sansHausse || a.indice === 0) return null;
    const budget = 1000 / 60;
    const marge = ips >= AUTO.ipsMarge && p95 <= AUTO.saccadeMs && (gpuMs === null || gpuMs <= AUTO.margeGpu * budget);
    tMarge = marge ? tMarge + fenetre : 0;
    const vise = paliers[a.indice - 1].id;
    const rates = echecs.get(vise) || 0;
    if (rates >= AUTO.essaisMax || tMarge < AUTO.hausse * 2 ** rates) return null;
    a.phase = 'essai'; tEssai = 0; tMarge = 0;
    return changer(a.indice - 1, 'hausse');
  }

  return a;
}

// Liste effective des paliers pour un écran : densité plafonnée à celle de l'écran, paliers
// identiques fondus (sur un écran de densité 1, les trois premiers n'en font qu'un ; ids garde
// les identifiants fondus, pour retrouver un palier mémorisé).
export function paliersEffectifs(PALIERS, densiteEcran) {
  const liste = [];
  for (const p of PALIERS) {
    const q = { ...p, densite: Math.min(densiteEcran, p.densite), ids: [p.id] };
    const prec = liste[liste.length - 1];
    if (prec && prec.qualite === q.qualite && prec.densite === q.densite && prec.bloom === q.bloom) { prec.ids.push(p.id); continue; }
    liste.push(q);
  }
  return liste;
}
