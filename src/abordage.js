// Logique de l'abordage (E5) : le héros à pied dans une épave vue en coupe. Module pur (aucun
// DOM, aucun Three.js) : ecranAbordage.js le fait avancer à chaque image et branche ses
// événements sur le rendu (abordage3d.js) et l'interface.
//
// const ab = creerAbordage({ epave, etat, persistant, stats, menace, multButin, hote })
//   epave : genererEpave() ; etat : ex.abordage (position, santé, lampe, butin ramassé,
//   ennemis blessés) ; persistant : ex.epaves[graine] (salles vues, caisses et consoles
//   ouvertes, ennemis tués, contamination au premier abordage) ; stats : { pvMax, degats,
//   defense, batteries, vitesse, porteeLampe } (statsHeros et modificateurs déjà appliqués) ;
//   menace : multiplicateur des points de vie et dégâts ennemis ; multButin : multiplicateur
//   des ressources trouvées.
//   hote : événements { journal(texte, genre), chiffre(x, y, n, genre), tir(de, vers, genre),
//   mort(ennemi), entree(seg), ouvert(objet, butin), chute(), sas(), changement() }.
//   lus : ids des journaux déjà gardés ; une console donne d'abord la suite de l'histoire de l'épave.
// ab.aller(seg) : le héros y va seul (chemin automatique) ; en entrant dans une salle occupée,
//   il s'arrête et se bat. Une fois la salle sûre, il fouille les caisses puis lit la console.
// ab.reculer() : revient dans la salle d'où il vient, sans s'arrêter (les ennemis ne suivent
//   pas : ils gardent leur salle). ab.sortir() : rejoint le sas sans s'arrêter, puis hote.sas().
// ab.soigner(part) : stimpak (le décompte des consommables est fait par l'appelant).
// ab.recharger(s) : batterie, + s secondes de lampe sans dépasser le maximum (même décompte).
// ab.maj(dt) : une image. ab.exporter() -> { etat, persistant } à recopier dans la sauvegarde.
// Lampe : la batterie baisse d'une seconde par seconde ; vide, la lampe faiblit et les ennemis
// frappent DEGATS_SANS_LAMPE fois plus fort. Santé à 0 : hote.chute() (une seule fois).
// ab.main (vue visière, src/visiere.js) : les mêmes règles, à la main, sans ab.maj() :
//   arriver(seg), ouvrir(genre, objet) -> butin, noter(id) (objet utilisé, sans butin),
//   tirer(ennemi, n), subir(n, source), degatsRecus(n) (aperçu), user(dt) (lampe).
// Positions : x en mètres le long des ponts, y = numéro de pont (fractionnaire dans un puits).

import { creerAlea } from './alea.js';
import { destinDe } from './visiereDestins.js';
import { DESTINS } from '../data/destins.js';
import { chemin as cheminSegments, segmentEn, genererEnnemis } from './abordageGen.js';
import { HEROS_PIED, LAMPE, BUTIN_CAISSE, BUTIN_CONSOLE, PLANS } from '../data/abordage.js';
import { ENNEMIS_ABORDAGE, DEGATS_SANS_LAMPE } from '../data/ennemisAbordage.js';
import { JOURNAUX, TEXTES_ABORDAGE as TA } from '../data/textesAbordage.js';

const H = HEROS_PIED;
const J = TA.journal;
const entre = (a, [min, max]) => min + Math.floor(a() * (max - min + 1));
const ensemble = (t) => new Set(typeof t === 'string' && t ? t.split(';') : []);

const QUANTITES = ['ferraille', 'minerai', 'echantillons', 'donnees', 'stimpak', 'batterie'];
export function butinVide() {
  return { ferraille: 0, minerai: 0, echantillons: 0, donnees: 0, stimpak: 0, batterie: 0, journaux: [], plans: [] };
}

export function texteButin(b) {
  const N = TA.nomsButin;
  const l = [];
  for (const id of QUANTITES) if (b[id] > 0) l.push(`+${b[id]} ${N[id]}`);
  if (b.journaux?.length) l.push(`${b.journaux.length} ${N.journal}`);
  if (b.plans?.length) l.push(`${b.plans.length} ${N.plan}`);
  return l.join(', ');
}

// Ce que Kael dit de l'épave en repartant : une impression s'il est ressorti vite, ce qui s'est vraiment passé
// s'il a fouillé presque tout (sept caisses sur dix).
export function dernierMot(epave, ouverts) {
  const ids = epave.segments.flatMap((s) => [...s.caisses, ...(s.console ? [s.console] : [])].map((c) => c.id));
  const mots = DESTINS[destinDe(epave)].dernier;
  return mots[ids.filter((id) => ouverts.has(id)).length >= ids.length * 0.7 ? 1 : 0];
}
export function creerAbordage({ epave, etat, persistant, stats, menace = 1, multButin = 1, hote, lus = [] }) {
  const S = epave.segments;
  const visitees = new Set(String(persistant.v || '').split(',').filter((x) => x !== '').map(Number));
  const ouverts = ensemble(persistant.o);
  const morts = ensemble(persistant.m);
  const blesses = new Map(String(etat.blesses || '').split(';').filter(Boolean).map((x) => { const [id, pv] = x.split(':'); return [id, Number(pv)]; }));
  const butin = { ...butinVide(), ...(etat.butin || {}) };
  butin.journaux = [...(butin.journaux || [])];
  butin.plans = [...(butin.plans || [])];

  const ennemis = [];
  for (const e of epave.habite ? [] : genererEnnemis(epave, epave.profondeur, persistant.c || 0)) {
    if (morts.has(e.id)) continue;
    const D = ENNEMIS_ABORDAGE[e.type];
    const pvMax = Math.round(D.pv * menace);
    const pv = blesses.has(e.id) ? Math.min(pvMax, Math.max(1, blesses.get(e.id))) : pvMax;
    ennemis.push({ ...e, y: S[e.seg].pont, depart: e.x, pv, pvMax, recharge: 0.6 + (ennemis.length % 3) * 0.3, dir: -1, touche: 0, mort: false, anim: (ennemis.length * 1.7) % 6.28 });
  }

  const sas = S[epave.sas];
  const h = {
    x: Number.isFinite(etat.x) ? etat.x : sas.cx,
    y: Number.isFinite(etat.y) ? etat.y : sas.pont,
    pv: Number.isFinite(etat.pv) ? Math.min(stats.pvMax, Math.max(1, etat.pv)) : stats.pvMax,
    pvMax: stats.pvMax,
    batterie: Number.isFinite(etat.batterie) ? Math.min(stats.batteries, Math.max(0, etat.batterie)) : stats.batteries,
    batterieMax: stats.batteries,
    seg: -1, precedente: Number.isInteger(etat.precedente) ? etat.precedente : -1,
    etat: 'repos', dir: 1, tir: 0, tache: null, tAction: 0,
    marche: 0, // phase de la marche (animation)
    touche: 0, // dernier coup reçu (secondes)
  };
  // Une sauvegarde au milieu d'un puits : le héros reprend sur le pont le plus proche.
  h.y = Math.round(h.y);
  if (segmentEn(epave, h.x, h.y) < 0) { h.x = sas.cx; h.y = sas.pont; }
  h.seg = segmentEn(epave, h.x, h.y);
  visitees.add(h.seg);

  let pas = [];          // points de passage { x, y, sorte? }
  let fuite = false, versSas = false, finie = false, chuteFaite = false;
  let alerteLampe = h.batterie <= 0 ? 2 : h.batterie / h.batterieMax <= LAMPE.alerte ? 1 : 0;
  let alertePv = false;
  const tirsAlea = creerAlea((epave.graine ^ 0x5bd1e995) >>> 0);

  const vivantsDans = (seg) => {
    let n = 0;
    for (const e of ennemis) if (!e.mort && e.seg === seg) n++;
    return n;
  };
  const enCombat = () => !fuite && vivantsDans(h.seg) > 0;

  function cheminVers(seg, xCible = null) {
    const liste = cheminSegments(epave, h.seg, seg);
    if (!liste) return false;
    pas = [];
    let y = h.y;
    for (let k = 0; k + 1 < liste.length; k++) {
      const s = S[liste[k]], t = S[liste[k + 1]];
      if (s.pont !== t.pont) {
        pas.push({ x: s.cx, y: s.pont });
        pas.push({ x: t.cx, y: t.pont, sorte: s.sorte });
        y = t.pont;
      }
    }
    const fin = S[seg];
    pas.push({ x: xCible ?? fin.cx, y });
    h.tache = null; h.tAction = 0;
    return true;
  }

  function aller(seg) {
    if (finie || seg < 0 || seg >= S.length) return false;
    fuite = false; versSas = false;
    return cheminVers(seg);
  }
  function reculer() {
    if (finie) return false;
    if (h.precedente < 0 || h.precedente === h.seg) { hote.journal(TA.reculerRien, 'info'); return false; }
    fuite = true; versSas = false;
    hote.journal(J.recul, 'info');
    return cheminVers(h.precedente);
  }
  function sortir() {
    if (finie) return false;
    fuite = true; versSas = true;
    if (h.seg === epave.sas && Math.abs(h.x - sas.cx) < 0.6) { arriverSas(); return true; }
    hote.journal(J.sortie, 'info');
    return cheminVers(epave.sas);
  }
  function arriverSas() {
    if (finie) return;
    finie = true; h.etat = 'sas';
    hote.sas();
  }
  function soigner(part = H.stimpak) {
    if (h.pv >= h.pvMax - 0.5 || finie) return 0;
    const n = Math.min(h.pvMax - h.pv, Math.round(h.pvMax * part));
    h.pv += n;
    if (h.pv / h.pvMax > 0.3) alertePv = false;
    hote.chiffre(h.x, h.y, n, 'soin');
    hote.journal(J.stimpak.replace('{n}', n), 'gain');
    return n;
  }
  function recharger(s) {
    if (!(s > 0) || h.batterie >= h.batterieMax || finie) return 0;
    const n = Math.min(h.batterieMax - h.batterie, s);
    h.batterie += n;
    alerteLampe = h.batterie / h.batterieMax <= LAMPE.alerte ? 1 : 0;
    hote.journal(J.batterie.replace('{n}', Math.round(n)), 'gain');
    return n;
  }

  // --- Butin ---------------------------------------------------------------------------
  const plus = (q) => Math.max(1, Math.round(q * multButin));
  function ouvrirCaisse(c) {
    const a = creerAlea(c.graine);
    const B = BUTIN_CAISSE;
    const r = butinVide();
    r.ferraille = plus(entre(a, B.ferraille));
    if (a() < B.echantillons.chance) r.echantillons = plus(entre(a, B.echantillons.quantite));
    if (a() < B.donnees.chance) r.donnees = plus(entre(a, B.donnees.quantite));
    if (a() < B.stimpak.chance) r.stimpak = 1;
    if (a() < B.plan.chance) r.plans.push(PLANS[Math.floor(a() * PLANS.length)]);
    return r;
  }
  // La page suivante de ce qui est arrivé ici ; sinon un journal jamais lu, puis la suite d'une autre histoire : tant
  // qu'il en reste un d'inconnu, c'est lui (un ordre de la Régie en demande). Quand tout est lu, n'importe lequel.
  function choisirJournal(x) {
    const neuf = (j) => !lus.includes(j.id) && !butin.journaux.includes(j.id), id = destinDe(epave), suite = JOURNAUX.find((j) => j.destin === id && neuf(j));
    if (suite) return suite.id;
    const divers = JOURNAUX.filter((j) => !j.destin && neuf(j)); if (divers.length) return divers[Math.floor(x * divers.length)].id;
    return (JOURNAUX.find(neuf) || JOURNAUX[Math.floor(x * JOURNAUX.length)]).id;
  }
  function lireConsole(k) {
    const a = creerAlea(k.graine);
    const r = butinVide();
    r.donnees = plus(entre(a, BUTIN_CONSOLE.donnees));
    if (a() < BUTIN_CONSOLE.journal) r.journaux.push(choisirJournal(a()));
    return r;
  }
  function ajouterButin(r) {
    for (const id of QUANTITES) butin[id] = (butin[id] || 0) + (r[id] || 0);
    for (const j of r.journaux) if (!butin.journaux.includes(j)) butin.journaux.push(j);
    for (const p of r.plans) butin.plans.push(p);
  }
  function finirTache() {
    const t = h.tache;
    h.tache = null;
    if (!t || ouverts.has(t.objet.id)) return null;
    ouverts.add(t.objet.id);
    const r = t.genre === 'caisse' ? ouvrirCaisse(t.objet) : lireConsole(t.objet);
    hote.trouver?.(t.objet, r, t.genre);
    ajouterButin(r);
    const texte = texteButin(r);
    if (t.genre === 'caisse') hote.journal(texte ? J.caisse.replace('{butin}', texte) : J.caisseVide, texte ? 'gain' : 'info');
    else hote.journal(J.console.replace('{butin}', texte), 'gain');
    for (const j of r.journaux) hote.journal(J.journalTrouve.replace('{titre}', JOURNAUX.find((x) => x.id === j).titre), 'gain');
    if (r.plans.length) hote.journal(J.plan, 'gain');
    hote.ouvert(t.objet, r, t.genre);
    hote.changement();
    return r;
  }
  // Prochaine chose à faire dans la salle : la caisse la plus proche, puis la console.
  function prochaineTache() {
    const s = S[h.seg];
    if (!s.fouillable) return null;
    let mieux = null, dMieux = Infinity;
    for (const c of s.caisses) {
      if (ouverts.has(c.id)) continue;
      const d = Math.abs(c.x - h.x);
      if (d < dMieux) { dMieux = d; mieux = { genre: 'caisse', objet: c }; }
    }
    if (!mieux && s.console && !ouverts.has(s.console.id)) mieux = { genre: 'console', objet: s.console };
    return mieux;
  }

  // --- Déplacement -----------------------------------------------------------------------
  function avancer(dt) {
    if (!pas.length) return false;
    const w = pas[0];
    const vit = (fuite ? H.fuite : H.marche) * stats.vitesse;
    if (Math.abs(w.y - h.y) > 1e-4) {
      const v = (w.sorte === 'ascenseur' ? H.ascenseur : H.echelle) * stats.vitesse / 3.4; // ponts par seconde
      const d = w.y - h.y;
      h.y += Math.sign(d) * Math.min(Math.abs(d), v * dt);
      h.x = w.x;
      h.marche += dt * 6;
      if (Math.abs(w.y - h.y) <= 1e-4) { h.y = w.y; pas.shift(); }
      return true;
    }
    const d = w.x - h.x;
    if (Math.abs(d) > 0.02) h.dir = Math.sign(d);
    h.x += Math.sign(d) * Math.min(Math.abs(d), vit * dt);
    h.marche += dt * vit * 2.2;
    if (Math.abs(w.x - h.x) <= 0.02) { h.x = w.x; pas.shift(); }
    return true;
  }

  function changerSalle(nouveau) {
    const ancien = h.seg;
    h.seg = nouveau;
    if (ancien >= 0 && ancien !== nouveau) h.precedente = ancien;
    const neuve = !visitees.has(nouveau);
    visitees.add(nouveau);
    hote.entree(nouveau, neuve);
    const s = S[nouveau];
    if (neuve && s.fouillable) hote.journal(J.salle.replace('{salle}', s.nom), 'info');
    const n = vivantsDans(nouveau);
    if (n && !fuite) {
      const types = {};
      for (const e of ennemis) if (!e.mort && e.seg === nouveau) types[e.type] = (types[e.type] || 0) + 1;
      const [type, nb] = Object.entries(types).sort((a, b) => b[1] - a[1])[0];
      const D = ENNEMIS_ABORDAGE[type];
      hote.journal(J.contact.replace('{n}', nb).replace('{nom}', (nb > 1 ? D.pluriel : D.nom).toLowerCase()).replace('{salle}', s.nom), 'alerte');
      // Le héros s'arrête un peu après la porte et se bat.
      const entreeX = h.dir > 0 ? s.x0 + 0.9 : s.x1 - 0.9;
      pas = Math.abs(h.y - s.pont) < 1e-3 ? [{ x: Math.min(s.x1 - 0.5, Math.max(s.x0 + 0.5, entreeX)), y: s.pont }] : pas.slice(0, 1);
    }
    hote.changement();
  }

  // --- Combat ----------------------------------------------------------------------------
  const degatsRecus = (n) => Math.max(1, Math.round(n * menace * (h.batterie <= 0 ? DEGATS_SANS_LAMPE : 1) * 50 / (50 + (stats.defense || 0))));
  function blesserHeros(n, source) {
    if (finie) return;
    const degats = degatsRecus(n);
    h.pv = Math.max(0, h.pv - degats);
    h.touche = 0.25;
    hote.chiffre(h.x, h.y, degats, 'heros', source);
    if (!alertePv && h.pv > 0 && h.pv / h.pvMax <= 0.3) { alertePv = true; hote.journal(J.pvBas, 'alerte'); }
    if (h.pv <= 0 && !chuteFaite) {
      chuteFaite = true; finie = true; h.etat = 'chute'; pas = [];
      hote.chute();
    }
  }
  function tuer(e) {
    e.mort = true;
    morts.add(e.id);
    blesses.delete(e.id);
    const D = ENNEMIS_ABORDAGE[e.type];
    const a = creerAlea(((epave.graine * 31) ^ (e.seg * 977 + e.id.length * 13 + Number(e.id.split('.')[1] || 0) * 7)) >>> 0);
    const r = butinVide();
    for (const [id, q] of Object.entries(D.butin)) { const n = entre(a, q); if (n > 0) r[id] = plus(n); }
    ajouterButin(r);
    hote.mort(e, r);
    if (!vivantsDans(e.seg)) hote.journal(J.victoire.replace('{salle}', S[e.seg].nom), 'info');
    hote.changement();
  }
  function tirHeros(dt) {
    h.tir -= dt;
    if (h.tir > 0) return;
    let cible = null, dMin = Infinity;
    for (const e of ennemis) {
      if (e.mort || e.seg !== h.seg) continue;
      const d = Math.abs(e.x - h.x);
      if (d < dMin) { dMin = d; cible = e; }
    }
    if (!cible) return;
    h.dir = cible.x >= h.x ? 1 : -1;
    h.tir = H.cadence;
    const n = Math.max(1, Math.round(stats.degats * (1 - H.variation + 2 * H.variation * tirsAlea())));
    hote.tir(h, cible, 'heros');
    cible.pv -= n;
    cible.touche = 0.18;
    hote.chiffre(cible.x, cible.y, n, 'ennemi', cible);
    if (cible.pv <= 0) tuer(cible);
  }
  function majEnnemis(dt) {
    for (const e of ennemis) {
      if (e.mort) continue;
      e.anim += dt;
      e.touche = Math.max(0, e.touche - dt);
      const s = S[e.seg];
      const ici = e.seg === h.seg && Math.abs(h.y - s.pont) < 0.35 && !finie;
      const D = ENNEMIS_ABORDAGE[e.type];
      if (!ici) {
        // Rôde autour de sa place, sans quitter sa salle.
        const vise = e.depart + Math.sin(e.anim * 0.4 + e.x) * 0.6;
        e.x += Math.sign(vise - e.x) * Math.min(Math.abs(vise - e.x), D.vitesse * 0.25 * dt);
        e.recharge = Math.max(e.recharge, 0.5);
        continue;
      }
      const dx = h.x - e.x;
      e.dir = dx >= 0 ? 1 : -1;
      // Chacun garde un peu sa place (ils ne s'empilent pas tous au même endroit).
      const rang = Number(e.id.split('.')[1] || 0);
      const voulu = (e.type === 'sentinelle' ? D.distance : D.portee * 0.7) + rang * 1.0;
      const ecart = Math.abs(dx) - voulu;
      if (Math.abs(ecart) > 0.15) e.x += Math.sign(dx) * Math.sign(ecart) * Math.min(Math.abs(ecart), D.vitesse * dt);
      e.x = Math.min(s.x1 - 0.4, Math.max(s.x0 + 0.4, e.x));
      e.recharge -= dt;
      if (e.recharge <= 0 && Math.abs(h.x - e.x) <= D.portee + rang * 1.0 + 0.2) {
        e.recharge = D.recharge;
        if (e.type === 'sentinelle') hote.tir(e, h, 'sentinelle');
        else hote.tir(e, h, e.type);
        blesserHeros(D.degats, e);
      }
    }
  }

  function userLampe(dt) {
    h.batterie = Math.max(0, h.batterie - dt);
    if (alerteLampe < 1 && h.batterie / h.batterieMax <= LAMPE.alerte) { alerteLampe = 1; hote.journal(J.lampeFaible, 'alerte'); }
    if (alerteLampe < 2 && h.batterie <= 0) { alerteLampe = 2; hote.journal(J.lampeVide, 'alerte'); }
  }

  // --- À la main (vue visière) --------------------------------------------------------------
  const main = {
    degatsRecus,
    subir: blesserHeros,
    user: userLampe,
    arriver(seg) {
      if (finie || seg < 0) return;
      if (seg === h.seg) { h.x = S[seg].cx; h.y = S[seg].pont; return; }
      h.precedente = h.seg; h.seg = seg; h.x = S[seg].cx; h.y = S[seg].pont;
      const neuve = !visitees.has(seg);
      visitees.add(seg);
      hote.entree(seg, neuve);
      hote.changement();
    },
    ouvrir(genre, objet) {
      if (finie) return null;
      h.tache = { genre, objet };
      return finirTache();
    },
    noter(id) { ouverts.add(id); hote.changement(); },
    tirer(e, n) {
      if (finie || e.mort) return;
      e.pv -= n;
      hote.tir(h, e, 'heros');
      if (e.pv <= 0) tuer(e); else hote.changement();
    },
  };

  // --- Image -------------------------------------------------------------------------------
  function maj(dt) {
    h.touche = Math.max(0, h.touche - dt);
    if (finie) { majEnnemis(dt); return; }
    userLampe(dt);
    const combat = enCombat();
    if (combat) {
      // En combat, il finit son pas jusqu'à l'intérieur de la salle puis tient sa position.
      if (pas.length && Math.abs(pas[0].y - h.y) < 1e-4) avancer(dt);
      h.tache = null;
      h.etat = 'combat';
      tirHeros(dt);
    } else if (pas.length) {
      avancer(dt);
      h.etat = fuite ? 'fuite' : 'marche';
      const s = segmentEn(epave, h.x, h.y);
      if (Math.abs(h.y - Math.round(h.y)) < 1e-3 && s >= 0 && s !== h.seg) changerSalle(s);
      if (!pas.length) {
        if (versSas && h.seg === epave.sas) arriverSas();
        fuite = false;
      }
    } else if (h.tache) {
      h.etat = h.tache.genre === 'caisse' ? 'fouille' : 'lecture';
      h.tAction += dt;
      if (h.tAction >= (h.tache.genre === 'caisse' ? H.fouille : H.lecture)) finirTache();
    } else {
      const t = prochaineTache();
      if (t) {
        const d = t.objet.x - h.x;
        if (Math.abs(d) > 0.5) pas = [{ x: t.objet.x - Math.sign(d) * 0.45, y: h.y }];
        else { h.tache = t; h.tAction = 0; h.dir = d >= 0 ? 1 : -1; }
        h.etat = 'marche';
      } else h.etat = h.seg === epave.sas ? 'sas' : 'repos';
    }
    majEnnemis(dt);
  }

  function fouillee() {
    if (epave.habite) return false; // on y revient quand on veut
    for (const s of S) {
      for (const c of s.caisses) if (!ouverts.has(c.id)) return false;
      if (s.console && !ouverts.has(s.console.id)) return false;
    }
    return true;
  }

  function exporter() {
    const b = [];
    for (const e of ennemis) if (!e.mort && e.pv < e.pvMax) b.push(`${e.id}:${Math.ceil(e.pv)}`);
    return {
      etat: {
        x: Math.round(h.x * 100) / 100, y: Math.round(h.y * 100) / 100,
        pv: Math.ceil(h.pv), batterie: Math.round(h.batterie * 10) / 10,
        precedente: h.precedente, blesses: b.join(';'),
        butin: { ...butin, journaux: [...butin.journaux], plans: [...butin.plans] },
      },
      persistant: {
        c: persistant.c || 0,
        v: [...visitees].sort((a, b2) => a - b2).join(','),
        o: [...ouverts].join(';'),
        m: [...morts].join(';'),
        f: fouillee() ? 1 : 0,
      },
    };
  }

  return {
    epave, heros: h, ennemis, butin, visitees, ouverts,
    get chemin() { return pas; },
    get fuite() { return fuite; },
    get finie() { return finie; },
    get enCombat() { return enCombat(); },
    main, vivantsDans, aller, reculer, sortir, soigner, recharger, maj, exporter, fouillee,
    // Essais : blesse le héros ou vide la lampe.
    essai: {
      blesser: (n) => { const m = menace; blesserHeros(n / m, null); },
      batterie: (s) => { h.batterie = Math.max(0, s); alerteLampe = h.batterie <= 0 ? 1 : 0; },
      teleporter: (seg) => { const s = S[seg]; pas = []; h.x = s.cx; h.y = s.pont; changerSalle(seg); },
    },
  };
}
