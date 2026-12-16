// Banc de simulation (équilibrage) : le moteur d'une partie jouée sans rendu.
//
// Ce qui vient du vrai jeu (modules purs de src/, chiffres de data/) : sauvegarde et état de
// la partie (src/sauvegarde.js), galaxies (genererGalaxie), secteurs, objectifs et indices
// (src/secteurs.js), combat en temps réel et boss (creerCombat, à 30 images/s quand il se
// passe quelque chose), abordage (genererEpave, creerAbordage), héros (XP, niveaux,
// consommables, Atelier), greffes (tirage, modificateurs, effets), crises (déclencheurs,
// choix, blocages), saut (appliquerSaut), statistiques du vaisseau (statsVaisseau).
//
// Ce qui est recopié ou modélisé ici, faute de pouvoir charger un module qui touche au DOM :
// - le pilotage (accélération, croisière, boost) et la distorsion (charge, vitesse, coupure
//   par un point inconnu à moins de 15 000, sortie à 1 500 de la destination), d'après les
//   chiffres de data/galaxies.js ;
// - le scanner (rayon, identification) sans brouillard ;
// - le butin d'une planète (copie de sonder() de src/panneaux.js) et les choix des signaux ;
// - les champs d'astéroïdes (tests/sim/rochers.mjs, copie de src/rendu3d.js) ;
// - le temps « humain » : lire un panneau, choisir, passer au Phare (réglé par profil).
//
// Le temps compté est le temps de jeu ressenti par le joueur (secondes).
import './environnement.mjs';
import { partie } from '../../src/sauvegarde.js';
import { genererGalaxie } from '../../src/galaxie.js';
import { creerCombat } from '../../src/combat.js';
import { statsVaisseau, coutNiveau, manque } from '../../src/statsVaisseau.js';
import { modificateurs } from '../../src/modificateurs.js';
import { palier, danger } from '../../src/profondeur.js';
import { appliquerSaut } from '../../src/saut.js';
import { creerAlea, deriver } from '../../src/alea.js';
import { lieuParGraine, lieu, visiter, completer, recompense, liberer, verrouSortie, indices, gardienBattu, secretConnu } from '../../src/secteurs.js';
import { ajouterXP, xpAction, trouvaille, ajouterConsommable, utiliserConsommable, statsHeros, pointsLibres, depenserPoint, acheterObjet, fabriquerConsommable, prixObjet, objetHeros } from '../../src/heros.js';
import { tirer as tirerGreffes, greffe as defGreffe, comboAvec } from '../../src/greffes.js';
import { verifier as verifierCrise, criseActive, choisir as choisirCrise, guerir, bloque, prixAttente, manqueRessources, compterEpave } from '../../src/crises.js';
import { genererEpave } from '../../src/abordageGen.js';
import { creerAbordage, butinVide } from '../../src/abordage.js';
import { menace } from '../../src/combat.js';
import { creerRochers } from './rochers.mjs';
import { CONTAMINATION, BUTIN_PLANETE, DISTORSION, VAISSEAU, SCANNER, TIR } from '../../data/galaxies.js';
import { PLANETE_EVENEMENTS, SIGNAUX } from '../../data/evenements.js';
import { MODULES_VAISSEAU, ARMES_CHANTIER } from '../../data/chantier.js';
import { BOSS } from '../../data/boss.js';
import { LAMPE, HEROS_PIED } from '../../data/abordage.js';
import { MODULES } from '../../data/modules.js';
import { EQUIPEMENT } from '../../data/heros.js';

export class FinExpedition extends Error {
  constructor(genre) { super(genre); this.genre = genre; }
}

const RES = ['ferraille', 'minerai', 'echantillons', 'donnees', 'noyaux'];
const d2s = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return { d: Math.hypot(ax + dx * t - px, ay + dy * t - py), t };
};

export function creerSimulation({ profil, graine }) {
  localStorage.clear();
  partie.nouvelle();
  const etat = partie.etat;
  const alea = creerAlea(graine >>> 0);
  const P = profil;

  // --- Mesures ------------------------------------------------------------------------
  const m = {
    profil: P.id, graine,
    t: 0, // temps de jeu total (s)
    gains: Object.fromEntries(RES.map((r) => [r, 0])),      // entrés aux réserves du Phare
    perdus: Object.fromEntries(RES.map((r) => [r, 0])),     // cargaison perdue en tombant
    depenses: Object.fromEntries(RES.map((r) => [r, 0])),
    depensesPar: {},                                         // poste -> ressources
    achats: [],                                              // { t, quoi }
    tLaser: null,
    morts: [],                                               // { t, cause, lieu, coqueMax }
    chutesHeros: [],                                         // abordage : héros à terre
    retours: [],                                             // { t, raison, lieu, coque }
    expeditions: 0,
    temps: { vol: 0, distorsion: 0, combat: 0, boss: 0, abordage: 0, minage: 0, phare: 0, lecture: 0, saut: 0 },
    tempsMorts: [],                                          // { t, duree, quoi }
    phareSansAchat: 0, phareVisites: 0,
    coupures: 0,
    objectifs: [],                                           // { t, id }
    gardien: { tentatives: 0, tVaincu: null, essais: [] },
    tChapitre: null,
    crises: [],
    greffes: 0,
    niveauHeros: 1,
    blocages: [],
    evenements: [],                                          // journal court
    pics: { coqueMinBoss: null },
    stock: [],                                               // { t, ressources } à chaque retour
    sources: {},                                             // source -> ressources ramassées (avant pertes)
  };
  const log = (texte) => { m.evenements.push(`${fmt(m.t)} ${texte}`); };
  const fmt = (s) => `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
  const avancer = (s, poste) => { m.t += s; etat.tempsJeuMs += s * 1000; if (poste) m.temps[poste] = (m.temps[poste] || 0) + s; if (ex) ex.dureeMs += s * 1000; };
  const humain = (s, poste = 'lecture') => avancer(s * P.lenteur * (0.7 + 0.6 * alea()), poste); // hésitations : la graine joue
  let dernierUtile = 0;
  const utile = (quoi) => {
    const trou = m.t - dernierUtile;
    if (trou >= 90 && ex) m.tempsMorts.push({ t: dernierUtile, duree: Math.round(trou), quoi });
    dernierUtile = m.t;
  };

  // --- Expédition en cours ------------------------------------------------------------
  let ex = null, g = null, L = null, combat = null, rochers = null;
  const v = { x: 0, y: 0, vx: 0, vy: 0 };
  let etatsPois = [], signalesAmas = new Set(), rochersDetruits = new Set();
  let tirActif = false, dernierCoup = null, chute = false, tCap = 0, capPrec = null;
  let bossActif = null;

  const stats = () => statsVaisseau(etat);
  const sommeNiveaux = () => Object.values(etat.vaisseau.niveaux).reduce((a, b) => a + b, 0) + etat.vaisseau.armesPossedees.length + (etat.heros.possedes.length - 4);
  const mods = () => modificateurs(etat);
  const multButin = () => (g?.particularite.butin || 1) * (1 + (CONTAMINATION.bonusButinMax * (ex?.contamination || 0)) / CONTAMINATION.max) * Math.max(0, 1 + (mods().butin || 0) / 100);
  const noter = (src, id, q) => { if (!(q > 0)) return; const o = (m.sources[src] ||= {}); o[id] = (o[id] || 0) + q; };
  function ajouterCargaison(res = {}, src = 'autre') {
    const fait = {};
    for (const [id, q] of Object.entries(res)) {
      if (!q) continue;
      if (id === 'carburant') {
        const cap = stats().soute;
        const avant = ex.carburant;
        ex.carburant = Math.max(0, Math.min(cap, ex.carburant + q));
        fait.carburant = ex.carburant - avant;
        continue;
      }
      const avant = ex.cargaison[id] || 0;
      ex.cargaison[id] = Math.max(0, avant + q);
      fait[id] = ex.cargaison[id] - avant;
      noter(src, id, fait[id]);
    }
    return fait;
  }
  function xp(genre, detail) {
    const n = xpAction(etat, genre, detail, g?.profondeur || 1);
    if (n > 0) { const r = ajouterXP(etat, n); if (r.niveaux.length) m.niveauHeros = etat.heros.niveau; }
  }
  function fouille(p) {
    xp('fouille', p.type);
    const id = trouvaille((p.graine ?? p.i) + 977 * (g.profondeur || 1));
    if (id) ajouterConsommable(etat, id, 1);
  }
  function marquerVisite(p) {
    if (etatsPois[p.i] === 3) return;
    etatsPois[p.i] = 3;
    if (p.type === 'epave') compterEpave(etat);
    fouille(p);
    quete(p);
  }

  // --- Greffes ------------------------------------------------------------------------
  function offrirGreffe(origine) {
    const e = ex.greffesEtat;
    const choix = tirerGreffes(deriver(ex.graine >>> 0, 6060, e.n), ex.greffes, g?.profondeur || 1, origine);
    e.n += 1;
    if (!choix.length) return;
    const id = P.choisirGreffe(choix, ex.greffes, alea);
    if (id) { ex.greffes = [...ex.greffes, id]; m.greffes++; }
    humain(P.tGreffe, 'lecture');
  }

  // --- Combat -------------------------------------------------------------------------
  function creerLeCombat() {
    combat = creerCombat({
      vaisseau: v,
      stats,
      armes: () => etat.vaisseau.armes,
      contamination: () => ex?.contamination || 0,
      multiplicateurButin: multButin,
      mods,
      effets: () => (ex?.greffes?.length ? effetsGreffes() : {}),
      groupeVaincu: () => offrirGreffe('essaim'),
      rocherProche: (x, y, p, mn) => rochers.rocherProche(x, y, p, mn, rochersDetruits),
      get rochersDetruits() { return rochersDetruits; },
      tirer() {}, impact() {}, chiffre() {}, vieNid() {}, message() {},
      exploser: (o, texte, genre) => { xp(genre); },
      touche: ({ surCoque, source }) => {
        if (surCoque > 0) dernierCoup = source?.type || (combat?.boss?.actif ? `boss:${combat.boss.actif.type}` : (bossActif ? `boss:${bossActif}` : 'projectile'));
      },
      minerai: (n) => { ex.cargaison.minerai = (ex.cargaison.minerai || 0) + n; noter('minage', 'minerai', n); xp('minerai', n); },
      butin: (res) => { ajouterCargaison(res, bossActif ? 'boss' : 'combat'); return ''; },
      nidDetruit: (p) => {
        if (etatsPois[p.i] < 3) etatsPois[p.i] = 3;
        offrirGreffe('nid');
        if (p.objectif) atteindre(p.objectif);
        quete(p, 'nid');
      },
      boss: (ev, b) => {
        if (ev !== 'vaincu') return;
        xp(b.type === 'nidmere' ? 'nidmere' : 'gardien'); // comme src/expedition.js
        offrirGreffe('boss');
        if (etatsPois[b.i] < 3) etatsPois[b.i] = 3;
        if (b.type === 'nidmere') {
          etat.ressources.noyaux += (b.D.noyaux || 1); m.gains.noyaux += (b.D.noyaux || 1);
          log(`nid-mère abattu (${g.nom}) : +1 noyau`);
          if (b.p.objectif) atteindre(b.p.objectif);
        } else {
          const ds = etat.descente;
          if (!ds.balises.includes(g.profondeur)) ds.balises = [...ds.balises, g.profondeur].sort((x, y) => x - y);
          if (L && L.genre === 'repaire') { liberer(etat, L.secteur); m.gardien.tVaincu = m.t; log(`GARDIEN abattu (${g.nom})`); }
        }
      },
      chute: () => { chute = true; },
    });
  }
  let effetsCache = null, effetsListe = null;
  function effetsGreffes() {
    if (effetsListe !== ex.greffes) { effetsListe = ex.greffes; effetsCache = effetsGreffesImport(ex.greffes); }
    return effetsCache;
  }

  // Une image de jeu (vol local, combat actif).
  function image(dt, { cible = null, boost = false, tir = tirActif, ennemisActifs = true, peutTirer = true } = {}) {
    piloter(dt, cible, boost);
    combat.maj(dt, { peutTirer, ennemisActifs, tirActif: tir, tirAuto: true });
    scanner();
    ex.contamination = Math.min(CONTAMINATION.max, ex.contamination + tauxContamination() * dt);
    avancer(dt);
    if (chute) mourir();
    verifierCrises();
    surveiller();
  }
  const tauxContamination = () => (CONTAMINATION.parMinute / 60) * palier(g.profondeur).contamination * Math.max(0, 1 + (mods().contamination || 0) / 100);
  function enDanger() {
    if (bossActif) return true;
    for (const e of combat.ennemis) if (e.etat === 'agressif') return true;
    return false;
  }
  // Le joueur surveille sa coque (profil) : kit, ou retour au Phare.
  // Le joueur réagit après P.reaction secondes (voir la barre, ouvrir « Rentrer au Phare »,
  // qui met le jeu en pause) : une coque qui fond plus vite que ça le tue.
  let tSous = null;
  const histoire = [];
  function surveiller() {
    const M = combat.max();
    const part = combat.coque / M.coque;
    histoire.push([m.t, part]);
    while (histoire.length && m.t - histoire[0][0] > 4) histoire.shift();
    if (part < P.seuilKit && (etat.consommables.kit || 0) > 0 && combat.coque < M.coque - 1) {
      const eff = utiliserConsommable(etat, 'kit');
      if (eff) { combat.reparer(eff.coque / 100); log(`kit de réparation (coque ${Math.round(part * 100)} %)`); }
    }
    if (combat.coque / M.coque < P.seuilRetour) {
      tSous ??= m.t;
      if (m.t - tSous >= P.reaction) { tSous = null; throw new FinExpedition('coque'); }
    } else tSous = null;
  }
  function mourir() {
    const cause = dernierCoup || 'inconnue';
    const avant = histoire.find((h) => m.t - h[0] <= 2)?.[1] ?? 0;
    tSous = null; histoire.length = 0;
    m.morts.push({ t: Math.round(m.t), cause, coque2s: Math.round(avant * 100), injuste: avant >= 0.3, lieu: g.nom, profondeur: g.profondeur, coqueMax: combat.max().coque, contamination: Math.round(ex.contamination), cargaison: { ...ex.cargaison } });
    log(`VAISSEAU PERDU (${cause}, ${g.nom})`);
    throw new FinExpedition('chute');
  }

  // --- Pilotage -----------------------------------------------------------------------
  function piloter(dt, c, boost) {
    const s = stats();
    if (!c) { freiner(dt); return; }
    const dx = c.x - v.x, dy = c.y - v.y, d = Math.hypot(dx, dy);
    const arret = c.arret ?? VAISSEAU.distanceAmarrage;
    if (d <= arret) { freiner(dt); return; }
    const cap = Math.atan2(dy, dx);
    if (capPrec !== null && Math.abs(Math.atan2(Math.sin(cap - capPrec), Math.cos(cap - capPrec))) > VAISSEAU.croisiere.toleranceCap) tCap = 0;
    capPrec = cap; tCap += dt;
    const C = VAISSEAU.croisiere;
    const k = Math.max(0, Math.min(1, (tCap - C.attente) / C.montee));
    let vmax = s.vitesse * (boost ? VAISSEAU.boost.multiplicateur : 1);
    if (d > C.approche) vmax += s.vitesse * (C.multiplicateur - 1) * k;
    const voulue = Math.min(vmax, Math.sqrt(2 * VAISSEAU.freinage * Math.max(0, d - arret)) + 20);
    const acc = VAISSEAU.acceleration * (boost ? VAISSEAU.boost.acceleration : 1);
    const tvx = (dx / d) * voulue, tvy = (dy / d) * voulue;
    const ex2 = tvx - v.vx, ey2 = tvy - v.vy, de = Math.hypot(ex2, ey2);
    const pas = Math.min(de, Math.max(acc, VAISSEAU.freinage) * dt);
    if (de > 0) { v.vx += (ex2 / de) * pas; v.vy += (ey2 / de) * pas; }
    v.x += v.vx * dt; v.y += v.vy * dt;
  }
  function freiner(dt) {
    const sp = Math.hypot(v.vx, v.vy);
    if (sp < 1) { v.vx = 0; v.vy = 0; tCap = 0; return; }
    const n = Math.max(0, sp - VAISSEAU.freinage * dt) / sp;
    v.vx *= n; v.vy *= n; v.x += v.vx * dt; v.y += v.vy * dt;
  }

  // Scanner : identifie ce qui passe à portée (sans brouillard).
  let dernierScan = null;
  function scanner() {
    if (dernierScan && Math.hypot(v.x - dernierScan.x, v.y - dernierScan.y) < 30) return;
    const a = dernierScan || { x: v.x, y: v.y };
    dernierScan = { x: v.x, y: v.y };
    marquerSegment(a.x, a.y, v.x, v.y);
  }
  function marquerSegment(ax, ay, bx, by) {
    const R = g.rayonScanner * (stats().scannerPortee / SCANNER.rayon);
    for (const o of g.pois) {
      if (etatsPois[o.i] >= 2) continue;
      if (Math.abs(o.x - (ax + bx) / 2) > Math.abs(bx - ax) / 2 + R || Math.abs(o.y - (ay + by) / 2) > Math.abs(by - ay) / 2 + R) continue;
      const { d } = d2s(o.x, o.y, ax, ay, bx, by);
      const n = d <= R * SCANNER.identification ? 2 : d <= R ? 1 : 0;
      if (n > etatsPois[o.i]) etatsPois[o.i] = n;
    }
  }

  // Vol local (combat actif) jusqu'à c ; renvoie quand arrivé ou après tMax.
  function volLocal(c, { boost = false, tMax = 600, poste = 'vol', arret } = {}) {
    const cible = { x: c.x, y: c.y, arret };
    const t0 = m.t;
    let ancien = m.temps[poste];
    while (m.t - t0 < tMax) {
      const danger = enDanger();
      const loin = Math.hypot(cible.x - v.x, cible.y - v.y);
      const dt = danger || loin < 2500 ? 1 / 30 : 1 / 6;
      image(dt, { cible, boost: boost || (danger && P.boostFuite) });
      if (loin <= (cible.arret ?? VAISSEAU.distanceAmarrage) + 2 && Math.hypot(v.vx, v.vy) < 30) break;
    }
    m.temps[poste] = ancien + (m.t - t0);
  }
  // Attendre sur place (combat actif) : la fin d'un combat, d'un essaim...
  function calmer(tMax = 60) {
    const t0 = m.t;
    while (m.t - t0 < tMax && enDanger()) image(1 / 30, { cible: null });
    m.temps.combat += m.t - t0;
  }

  // Voyage vers (x, y) : distorsion si c'est loin (coupée par les amas inconnus), approche à
  // vitesse normale. onCoupure(amas) -> true si le joueur veut s'arrêter explorer.
  function voyager(x, y, { destinationAmas = -1, onCoupure = null, arret } = {}) {
    let d = Math.hypot(x - v.x, y - v.y);
    let garde = 0;
    while (d > DISTORSION.seuilAuto && garde++ < 60) {
      if (bloque('distorsion', etat)) { volLocal({ x, y }, { tMax: 3600, poste: 'vol', arret }); return; }
      // Charge de 1,5 s : les ennemis restent actifs.
      for (let k = 0; k < 45; k++) image(1 / 30, { cible: null });
      // Ce qui est déjà tout près au lancement ne coupera pas.
      const deja = new Set();
      for (const o of g.pois) if (etatsPois[o.i] === 0 && Math.hypot(o.x - v.x, o.y - v.y) < DISTORSION.coupure) deja.add(o.amas);
      for (const a of deja) signalesAmas.add(a);
      // Première coupure le long du trajet.
      const ax = v.x, ay = v.y;
      const ux = (x - ax) / d, uy = (y - ay) / d;
      const fin = d - DISTORSION.arrivee;
      let tCoupe = fin, amasCoupe = -1;
      for (const o of g.pois) {
        if (etatsPois[o.i] !== 0 || signalesAmas.has(o.amas) || o.amas === destinationAmas) continue;
        const l = (o.x - ax) * ux + (o.y - ay) * uy;
        if (l < 0 || l > fin + DISTORSION.coupure) continue;
        const lat = Math.abs(-(o.x - ax) * uy + (o.y - ay) * ux);
        if (lat > DISTORSION.coupure) continue;
        const lc = l - Math.sqrt(DISTORSION.coupure ** 2 - lat * lat);
        if (lc < tCoupe) { tCoupe = Math.max(0, lc); amasCoupe = o.amas; }
      }
      const parcours = Math.max(0, tCoupe);
      const duree = parcours / DISTORSION.vitesse + 1.3;
      // En distorsion : les ennemis lâchent prise ; le vaisseau file.
      v.x = ax + ux * parcours; v.y = ay + uy * parcours; v.vx = ux * 300; v.vy = uy * 300;
      combat.maj(0.5, { peutTirer: false, ennemisActifs: false, tirActif: false, tirAuto: true });
      combat.maj(0.5, { peutTirer: false, ennemisActifs: false, tirActif: false, tirAuto: true });
      marquerSegment(ax, ay, v.x, v.y);
      ex.contamination = Math.min(CONTAMINATION.max, ex.contamination + tauxContamination() * duree);
      avancer(duree, 'distorsion');
      verifierCrises();
      if (duree > 60) m.tempsMorts.push({ t: Math.round(m.t - duree), duree: Math.round(duree), quoi: 'vol en distorsion sans arrêt' });
      if (amasCoupe >= 0) {
        m.coupures++;
        for (const o of g.pois) if (o.amas === amasCoupe) signalesAmas.add(o.amas);
        humain(P.tCoupure, 'lecture');
        if (onCoupure && onCoupure(amasCoupe)) return 'coupure';
      }
      d = Math.hypot(x - v.x, y - v.y);
    }
    volLocal({ x, y }, { arret });
    return 'arrive';
  }

  // --- Points d'intérêt ---------------------------------------------------------------
  function aller(p, opts = {}) {
    // Un boss : son panneau s'ouvre en arrivant en vue (BOSS.approche du bord) ; le joueur
    // s'arrête là et choisit « Affronter » (affronter() le place à portée, comme le jeu).
    const b = combat.boss.liste.find((x) => x.i === p.i && x.etat !== 'mort');
    const arret = b ? b.D.rayon + BOSS.approche - 100 : p.type === 'nid' ? 520 : VAISSEAU.distanceAmarrage;
    const r = voyager(p.x, p.y, { destinationAmas: p.amas, arret, ...opts });
    if (r === 'coupure') return false;
    volLocal(b ? b : { x: p.x, y: p.y }, { arret });
    return true;
  }
  // Planète : copie de sonder() (src/panneaux.js).
  function sonder(p) {
    if (etatsPois[p.i] === 3) return;
    const a = creerAlea(deriver(p.graine, 2));
    const part = g.particularite;
    const mult = part.butin * palier(g.profondeur).butin * (1 + (ex.contamination / CONTAMINATION.max) * CONTAMINATION.bonusButinMax);
    const multiplier = (res = {}) => { const r = {}; for (const [id, q] of Object.entries(res)) r[id] = q > 0 && id !== 'carburant' ? Math.max(1, Math.round(q * mult)) : q; return r; };
    let res = {}, conta = 0;
    if (a() < BUTIN_PLANETE.chanceEvenement) { const ev = a.choisir(PLANETE_EVENEMENTS); res = multiplier(ev.ressources); conta = ev.contamination || 0; } else if (a() < part.chanceVide) res = {}; else {
      const B = BUTIN_PLANETE;
      res = { ferraille: a.entier(...B.ferraille), echantillons: a.entier(...B.echantillons) };
      if (a() < B.donnees.chance) res.donnees = a.entier(...B.donnees.quantite);
      if (a() < B.carburant.chance) res.carburant = a.entier(...B.carburant.quantite);
      res = multiplier(res);
    }
    ajouterCargaison(res, 'planète');
    ex.contamination = Math.max(0, Math.min(100, ex.contamination + conta));
    marquerVisite(p);
    humain(P.tPanneau);
    utile('planète');
  }
  // Signal : copie de evenementSignal() ; le profil choisit.
  function signal(p) {
    if (etatsPois[p.i] === 3) return;
    const signaux = g.pois.filter((q) => q.type === 'signal');
    const ev = SIGNAUX[(deriver(g.graine, 7) + signaux.indexOf(p)) % SIGNAUX.length];
    const c = P.choisirSignal(ev, alea);
    const r = c.resultat;
    ajouterCargaison(r.ressources || {}, 'signal');
    if (r.contamination) ex.contamination = Math.max(0, Math.min(100, ex.contamination + r.contamination));
    marquerVisite(p);
    humain(P.tPanneau * 1.5);
    utile('signal');
  }
  function examiner(p) { marquerVisite(p); humain(P.tPanneau * 0.6); }

  // Objectifs du chapitre.
  function atteindre(objId) {
    let r = null;
    r = completer(etat, objId);
    if (!r) return;
    const res = recompense(objId);
    const cargo = {};
    for (const [id, q] of Object.entries(res)) if (id !== 'noyaux') cargo[id] = q;
    ajouterCargaison(cargo, 'objectif');
    if (res.noyaux) { etat.ressources.noyaux += res.noyaux; m.gains.noyaux += res.noyaux; }
    m.objectifs.push({ t: Math.round(m.t), id: objId });
    log(`objectif ${objId} (indices ${indices(etat, 1)})`);
    utile('objectif');
  }
  const objectifFait = (id) => etat.secteurs.objectifs.includes(id);

  // Abordage : le vrai module, joué comme dans tests/ec.mjs (toutes les salles, caisses et
  // consoles), avec la politique du profil pour les stimpaks et la sortie.
  function aborder(p, { complet = true } = {}) {
    ex.epaves ||= {};
    const persistant = ex.epaves[String(p.graine)] || { c: Math.floor(ex.contamination), v: '', o: '', m: '', f: 0 };
    if (persistant.f) return true;
    ex.epaves[String(p.graine)] = persistant;
    marquerVisite(p);
    const epave = genererEpave(p.graine, ex.profondeur);
    const s = statsHeros(etat);
    const st = { ...s, pvMax: Math.round(s.pvMax), batteries: s.batteries * LAMPE.secondesParCharge, vitesse: s.vitesse / 100 };
    // Héros encore blessé d'une chute (30 % de ses PV) et plus de stimpak : le joueur rentre
    // le soigner au Phare plutôt que d'entrer pour fuir aussitôt.
    if (Number.isFinite(ex.pvHeros) && ex.pvHeros < st.pvMax * P.seuilFuiteAPied && !(etat.consommables.stimpak > 0)) throw new FinExpedition('héros blessé');
    const part = g.particularite;
    const mb = (part.butin || 1) * palier(ex.profondeur).butin * (1 + (ex.contamination / CONTAMINATION.max) * CONTAMINATION.bonusButinMax) * (1 + (mods().butin || 0) / 100);
    let tombe = false, sas = false;
    const a0 = { graine: p.graine, poi: p.i, butin: butinVide(), blesses: '', precedente: -1, ...(Number.isFinite(ex.pvHeros) ? { pv: ex.pvHeros } : {}) };
    const ab = creerAbordage({
      epave, etat: a0, persistant, stats: st, menace: menace(ex.profondeur, persistant.c || 0), multButin: mb,
      hote: { journal() {}, chiffre() {}, tir() {}, mort() {}, entree() {}, ouvert() {}, changement() {}, chute: () => { tombe = true; }, sas: () => { sas = true; } },
    });
    humain(P.tPanneau + 8, 'abordage'); // panneau, chargement
    let t = 0;
    const dt = 1 / 20;
    const tick = () => {
      // Batterie changée d'elle-même quand la lampe s'éteint (comme changerBatterie() de
      // src/ecranAbordage.js).
      if (!ab.finie && ab.heros.batterie <= dt && (etat.consommables.batterie || 0) > 0) {
        const eff = utiliserConsommable(etat, 'batterie');
        if (eff?.batterie) ab.recharger(eff.batterie * LAMPE.secondesParCharge);
      }
      ab.maj(dt); t += dt;
      ex.contamination = Math.min(CONTAMINATION.max, ex.contamination + tauxContamination() * dt);
      const h = ab.heros;
      if (!tombe && h.pv < h.pvMax * P.seuilStimpak && (etat.consommables.stimpak || 0) > 0 && h.pv < h.pvMax - 1) {
        const eff = utiliserConsommable(etat, 'stimpak');
        if (eff?.soin) ab.soigner(eff.soin / h.pvMax);
      }
    };
    const reste = () => epave.segments.filter((x) => x.caisses.some((c) => !ab.ouverts.has(c.id)) || (x.console && !ab.ouverts.has(x.console.id))).map((x) => x.i);
    let fuir = false;
    outer:
    for (let passe = 0; passe < 4 && !ab.fouillee(); passe++) {
      for (const sg of passe ? reste() : epave.segments.map((x) => x.i)) {
        ab.aller(sg);
        let k = 0;
        while (k++ < 20 * 40 && !ab.finie && !tombe) {
          tick();
          const h = ab.heros;
          if (h.pv < h.pvMax * P.seuilFuiteAPied && !(etat.consommables.stimpak > 0)) { fuir = true; break outer; }
          if (k > 5 && (h.etat === 'repos' || h.etat === 'sas') && !ab.chemin.length) break;
        }
        if (tombe) break outer;
        if (!complet && t > P.tAbordageMax) { fuir = true; break outer; }
      }
    }
    if (!tombe) {
      ab.sortir();
      let k = 0;
      while (!sas && !tombe && k++ < 20 * 120) tick();
    }
    avancer(t, 'abordage');
    const { etat: e, persistant: pers } = ab.exporter();
    ex.epaves[String(p.graine)] = pers;
    if (tombe) {
      ex.pvHeros = Math.max(1, Math.round(ab.heros.pvMax * HEROS_PIED.blesseApresChute));
      m.chutesHeros.push({ t: Math.round(m.t), lieu: g.nom, epave: p.i, profondeur: ex.profondeur, butinPerdu: { ferraille: e.butin.ferraille, echantillons: e.butin.echantillons, donnees: e.butin.donnees } });
      log(`héros à terre dans une épave (${g.nom})`);
      humain(10);
      return false;
    }
    for (const id of ['ferraille', 'echantillons', 'donnees']) { ex.cargaison[id] = (ex.cargaison[id] || 0) + (e.butin[id] || 0); noter('épave', id, e.butin[id] || 0); }
    if (e.butin.stimpak) ajouterConsommable(etat, 'stimpak', e.butin.stimpak);
    etat.journaux = [...new Set([...(etat.journaux || []), ...e.butin.journaux])];
    etat.plans = [...new Set([...(etat.plans || []), ...e.butin.plans])];
    ex.pvHeros = e.pv >= ab.heros.pvMax ? null : e.pv;
    humain(P.tPanneau, 'abordage');
    if (pers.f && !ex.greffesEtat.epaves.includes(String(p.graine))) { ex.greffesEtat.epaves.push(String(p.graine)); offrirGreffe('epave'); xp('fouille', 'epave'); }
    if (pers.f && p.objectif) atteindre(p.objectif);
    utile('épave');
    return pers.f === 1 && !fuir;
  }

  // Nid : le panneau « Attaquer », tir actif, combat jusqu'à la destruction.
  function attaquerNid(p) {
    if (combat.nidDetruitId(p.i)) return true;
    marquerVisite(p);
    humain(P.tPanneau * 0.5);
    combat.attaquerNid(p.i);
    tirActif = true; combat.tirBascule();
    const t0 = m.t;
    const cible = { x: p.x, y: p.y, arret: 520 };
    while (m.t - t0 < 240 && !combat.nidDetruitId(p.i)) image(1 / 30, { cible });
    calmer(60);
    tirActif = false;
    m.temps.combat += m.t - t0;
    utile('nid');
    return combat.nidDetruitId(p.i);
  }

  // Boss (nid-mère, gardien) : « Affronter », puis immobile ou esquive (profil).
  function affronter(p) {
    const b = combat.boss.liste.find((x) => x.i === p.i);
    if (!b || b.etat === 'mort') return true;
    humain(P.tPanneau);
    combat.boss.engager(p.i);
    bossActif = b.type;
    const dx = v.x - b.x, dy = v.y - b.y, d = Math.hypot(dx, dy) || 1;
    const r = b.D.rayon + BOSS.engagement * 0.6;
    const place = { x: b.x + (dx / d) * r, y: b.y + (dy / d) * r };
    const t0 = m.t;
    let coqueMin = 1;
    // Comme src/expedition.js : le vaisseau vole jusqu'à sa place, puis n'a plus de cible (le
    // boss peut le repousser, il ne revient pas de lui-même à cette place).
    let place2 = Math.hypot(place.x - v.x, place.y - v.y) > 40 ? place : null;
    try {
      while (m.t - t0 < 900 && b.etat !== 'mort') {
        if (place2 && Math.hypot(place2.x - v.x, place2.y - v.y) > 40 && m.t - t0 < 20) { image(1 / 30, { cible: place2 }); continue; }
        place2 = null;
        if (P.esquive) { esquiver(b); image(1 / 30, { cible: null }); } else image(1 / 30, { cible: null });
        coqueMin = Math.min(coqueMin, combat.coque / combat.max().coque);
      }
      calmer(40);
    } finally {
      bossActif = null;
      m.temps.boss += m.t - t0;
      if (b.type !== 'nidmere') m.gardien.essais.push({ t: Math.round(m.t), duree: Math.round(m.t - t0), gagne: b.etat === 'mort', coqueMin: Math.round(coqueMin * 100), coqueMax: combat.max().coque, bouclierMax: combat.max().bouclier, armes: etat.vaisseau.armes.filter(Boolean).join('+'), niveaux: sommeNiveaux() });
    }
    utile('boss');
    return b.etat === 'mort';
  }
  // Esquive (copie de tests/e9-equilibre.mjs) : on fuit ce qui menace, sinon on garde la portée.
  function esquiver(b) {
    let fx = 0, fy = 0, danger = false;
    for (const mq of combat.boss.marques) {
      if (!mq.actif) continue;
      if (mq.forme === 'disque' && mq.prog < 1) {
        const dx = v.x - mq.x, dy = v.y - mq.y, d = Math.hypot(dx, dy) || 1;
        if (d < mq.r + 70) { fx += (dx / d) * 3; fy += (dy / d) * 3; danger = true; }
      } else if (mq.forme === 'couloir' || mq.forme === 'rayon') {
        const cs = Math.cos(mq.angle), sn = Math.sin(mq.angle);
        const px = v.x - mq.x, py = v.y - mq.y, l = px * cs + py * sn, d = -px * sn + py * cs;
        if (mq.forme === 'rayon') { if (l > 0 && l < mq.longueur + 60 && Math.abs(d) < 420) { const s = Math.sign(d) || 1; fx += -sn * s * 3; fy += cs * s * 3; danger = true; } } else if (l > -100 && l < mq.longueur + 100 && Math.abs(d) < mq.largeur / 2 + 90) { const s = Math.sign(d) || 1; fx += -sn * s * 3; fy += cs * s * 3; danger = true; }
      }
    }
    for (const pr of combat.boss.projectiles) {
      if (!pr.actif) continue;
      const dx = v.x - pr.x, dy = v.y - pr.y, d = Math.hypot(dx, dy) || 1;
      if (d < 260 && (pr.vx * dx + pr.vy * dy) > 0) { const s = Math.sign(pr.vx * dy - pr.vy * dx) || 1; fx += (-pr.vy / (Math.hypot(pr.vx, pr.vy) || 1)) * s * 2; fy += (pr.vx / (Math.hypot(pr.vx, pr.vy) || 1)) * s * 2; danger = true; }
    }
    const dx = v.x - b.x, dy = v.y - b.y, d = Math.hypot(dx, dy) || 1, bord = d - b.D.rayon;
    if (bord < 250) { fx += dx / d; fy += dy / d; }
    if (bord > 600) { fx -= dx / d; fy -= dy / d; }
    const s = stats(), vit = s.vitesse * (danger ? VAISSEAU.boost.multiplicateur : 1);
    const n = Math.hypot(fx, fy);
    if (n > 0.01) { v.vx = (fx / n) * vit; v.vy = (fy / n) * vit; } else { v.vx = 0; v.vy = 0; }
    v.x += v.vx / 30; v.y += v.vy / 30;
  }

  // Minage : vole vers le champ d'astéroïdes le plus proche et tire au laser (tir actif).
  function miner(duree) {
    if (!etat.vaisseau.armes.includes('laser')) return 0;
    const champ = rochers.champProche(v.x, v.y, 4, rochersDetruits);
    if (!champ) return 0;
    if (Math.hypot(champ.x - v.x, champ.y - v.y) > 6000) return 0;
    volLocal(champ, { arret: 80 });
    const avant = ex.cargaison.minerai || 0;
    tirActif = true; combat.tirBascule();
    const t0 = m.t;
    let vide = 0;
    while (m.t - t0 < duree) {
      const r = rochers.rocherProche(v.x, v.y, 650, TIR.tailleMin, rochersDetruits);
      if (!r) { const c2 = rochers.champProche(v.x, v.y, 1, rochersDetruits); if (!c2 || ++vide > 3) break; volLocal(c2, { arret: 80 }); continue; }
      const d = Math.hypot(r.x - v.x, r.y - v.y);
      image(1 / 15, { cible: d > 500 ? { x: r.x, y: r.y, arret: 300 } : null, tir: true });
    }
    tirActif = false;
    m.temps.minage += m.t - t0;
    const n = (ex.cargaison.minerai || 0) - avant;
    if (n > 0) utile('minage');
    return n;
  }

  // Calibrage (tests/sim/calibrage.mjs) : posé en (x, y), tir actif, sans bouger.
  function minerIci(x, y, duree) {
    v.x = x; v.y = y; v.vx = 0; v.vy = 0;
    combat.essai.vider();
    const avant = ex.cargaison.minerai || 0;
    tirActif = true; combat.tirBascule();
    for (let t = 0; t < duree; t += 1 / 30) { combat.maj(1 / 30, { peutTirer: true, ennemisActifs: false, tirActif: true, tirAuto: true }); }
    tirActif = false;
    return (ex.cargaison.minerai || 0) - avant;
  }

  // --- Crises -------------------------------------------------------------------------
  let tCrise = 0;
  function verifierCrises(auPhare = false) {
    if (!auPhare && m.t - tCrise < 1) return;
    tCrise = m.t;
    const def = verifierCrise(etat, { enExpedition: Boolean(ex), contamination: ex?.contamination || 0, profondeur: g?.profondeur || 0 });
    if (!def) return;
    m.crises.push({ t: Math.round(m.t), id: def.id, ou: ex ? g.nom : 'Phare' });
    log(`CRISE ${def.id}`);
    humain(25);
    decider(def);
  }
  function decider(def) {
    const choix = P.choisirCrise(def, etat, { prixAttente: prixAttente(etat), manque: (c) => manqueRessources(etat.ressources, c) });
    const r = choisirCrise(etat, choix, { enExpedition: Boolean(ex) });
    const c = m.crises[m.crises.length - 1];
    if (c) { c.choix = choix; c.ok = r.ok; }
    if (!r.ok && choix !== 'remede') choisirCrise(etat, 'remede', { enExpedition: Boolean(ex) });
    if (r.ok && choix === 'sacrifice') log(`sacrifice : ${JSON.stringify(r.pertes)}`);
  }
  // Quête de remède : le point admissible le plus proche, marqué ; l'examiner suffit (objet),
  // ou détruire le nid marqué (nid). Les quêtes « galaxie » ne sont pas jouées (attente).
  function cibleQuete() {
    const c = criseActive(etat);
    if (!c || c.a.choix !== 'remede' || !ex) return null;
    const q = c.def.remede.quete;
    if (q.type === 'objet') return g.pois.filter((p) => q.pois.includes(p.type) && etatsPois[p.i] !== 3).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0] || null;
    if (q.type === 'nid') return g.pois.filter((p) => p.type === 'nid' && !combat.nidDetruitId(p.i)).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0] || null;
    // « galaxie » : la sortie la plus proche mène à la galaxie marquée, où un point est marqué.
    // Simplifié : dans toute autre galaxie que celle du choix, le point admissible le plus proche.
    if (q.type === 'galaxie') {
      c.a.queteGraine ??= g.graine;
      if (c.a.queteGraine === g.graine) return null;
      return g.pois.filter((p) => q.pois.includes(p.type) && etatsPois[p.i] !== 3).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0] || null;
    }
    return null;
  }
  function quete(p, genre) {
    const c = criseActive(etat);
    if (!c || c.a.choix !== 'remede' || !ex) return;
    const q = c.def.remede.quete;
    const autreGalaxie = q.type === 'galaxie' && c.a.queteGraine !== undefined && c.a.queteGraine !== g.graine && q.pois.includes(p.type);
    if ((q.type === 'objet' && q.pois.includes(p.type)) || (q.type === 'nid' && genre === 'nid') || autreGalaxie) {
      const def = guerir(etat);
      for (const [id, n] of Object.entries(def?.remede?.recompense || {})) if (RES.includes(id)) m.gains[id] += n;
      const cr = m.crises.findLast((x) => x.id === def.id);
      if (cr) cr.gueri = Math.round(m.t);
      log(`crise ${def.id} guérie`);
    }
  }

  // --- Expédition : départ, saut, retour ----------------------------------------------
  function chargerGalaxie(garderCombat = null) {
    g = genererGalaxie(ex.graine, ex.profondeur);
    L = lieuParGraine(ex.graine);
    rochers = creerRochers(g);
    etatsPois = new Array(g.pois.length).fill(0);
    for (const p of g.pois) if (['gardien', 'source'].includes(p.type)) etatsPois[p.i] = 2;
    signalesAmas = new Set(); rochersDetruits = new Set();
    v.x = ex.x; v.y = ex.y; v.vx = 0; v.vy = 0; dernierScan = null; tCap = 0;
    if (!combat) creerLeCombat();
    combat.charger(g, garderCombat);
    if (L) visiter(etat, L.id);
    chute = false;
  }
  function partir(lieuId) {
    const Ld = lieu(lieuId);
    const cap = stats().soute;
    const cargaison = { ferraille: 0, minerai: 0, echantillons: 0, donnees: 0 };
    ex = {
      graine: Ld.graine, profondeur: Ld.profondeur, x: 0, y: 0, cargaison, carburant: cap,
      contamination: 0, dureeMs: 0, galaxies: 1, greffes: [], greffesEtat: { n: 0, attente: [], epaves: [] }, epaves: {},
    };
    const g0 = genererGalaxie(Ld.graine, Ld.profondeur);
    ex.x = g0.depart.x; ex.y = g0.depart.y;
    etat.expedition = ex;
    m.expeditions++;
    etat.expeditions = (etat.expeditions || 0); // compté au retour, comme le jeu
    chargerGalaxie(null);
    humain(P.tDepart, 'phare');
    dernierUtile = m.t;
    verifierCrises();
  }
  function sauter(s) {
    if (bloque('saut', etat)) return { ok: false, raison: 'crise' };
    if (verrouSortie(etat, s.vers)) return { ok: false, raison: 'verrou' };
    const garde = { coque: combat.coque, bouclier: combat.bouclier, morts: '', nids: '', actifs: [] };
    const r = appliquerSaut(etat, s, g.graine);
    if (!r.ok) return r;
    ex = etat.expedition;
    chargerGalaxie(garde);
    avancer(3, 'saut');
    humain(P.tSaut, 'saut');
    log(`saut vers ${g.nom}`);
    utile('saut');
    verifierCrises();
    return { ok: true };
  }
  function rentrer(raison) {
    const cargo = { ...ex.cargaison };
    for (const [id, q] of Object.entries(cargo)) if (id in etat.ressources) { etat.ressources[id] += q; m.gains[id] += q; }
    m.retours.push({ t: Math.round(m.t), raison, lieu: g.nom, coque: Math.round((combat.coque / combat.max().coque) * 100), contamination: Math.round(ex.contamination), cargaison: cargo });
    log(`retour au Phare (${raison}, ${g.nom}) +${Object.entries(cargo).filter(([, q]) => q).map(([k, q]) => `${q} ${k}`).join(', ')}`);
    finExpedition();
  }
  function tomber() {
    for (const [id, q] of Object.entries(ex.cargaison)) if (id in m.perdus) m.perdus[id] += q;
    humain(15);
    finExpedition();
  }
  function finExpedition() {
    etat.expedition = null; ex = null; g = null; L = null; bossActif = null; tirActif = false;
    etat.expeditions = (etat.expeditions || 0) + 1;
    m.stock.push({ t: Math.round(m.t), ...Object.fromEntries(RES.map((r) => [r, etat.ressources[r]])) });
    if (gardienBattu(etat, 1) && m.tChapitre === null) { m.tChapitre = m.t; log('CHAPITRE 1 TERMINÉ : le Phare rallume un faisceau'); }
  }

  // --- Phare : achats -----------------------------------------------------------------
  function payer(cout, poste) {
    const mq = manque(etat.ressources, cout);
    if (Object.keys(mq).length) return false;
    for (const [id, q] of Object.entries(cout)) { etat.ressources[id] -= q; m.depenses[id] += q; m.depensesPar[poste] ||= {}; m.depensesPar[poste][id] = (m.depensesPar[poste][id] || 0) + q; }
    return true;
  }
  const phare = {
    peutChantier: () => !bloque('module:chantier', etat),
    coutModule(id) { return coutNiveau(id, etat.vaisseau.niveaux[id]); },
    ameliorer(id) {
      if (!phare.peutChantier()) return false;
      const c = coutNiveau(id, etat.vaisseau.niveaux[id]);
      if (!c || !payer(c, 'chantier')) return false;
      etat.vaisseau.niveaux[id] += 1;
      m.achats.push({ t: Math.round(m.t), quoi: `${id} ${etat.vaisseau.niveaux[id]}` });
      return true;
    },
    acheterLaser() {
      if (!phare.peutChantier() || etat.vaisseau.armesPossedees.includes('laser')) return false;
      const prix = ARMES_CHANTIER.find((a) => a.id === 'laser').prix;
      if (!payer(prix, 'chantier')) return false;
      etat.vaisseau.armesPossedees.push('laser');
      const vide = etat.vaisseau.armes.indexOf(null);
      if (vide >= 0) etat.vaisseau.armes[vide] = 'laser';
      m.tLaser = m.t; m.achats.push({ t: Math.round(m.t), quoi: 'laser' });
      log('laser minier acheté');
      return true;
    },
    acheterObjet(id) {
      const o = objetHeros(id);
      const avant = { ...etat.ressources };
      const r = acheterObjet(etat, id);
      if (!r?.ok) return false;
      for (const k of RES) { const d = avant[k] - etat.ressources[k]; if (d > 0) { m.depenses[k] += d; m.depensesPar.atelier ||= {}; m.depensesPar.atelier[k] = (m.depensesPar.atelier[k] || 0) + d; } }
      m.achats.push({ t: Math.round(m.t), quoi: o?.nom || id });
      return true;
    },
    fabriquer(id) {
      const avant = { ...etat.ressources };
      const r = fabriquerConsommable(etat, id);
      if (!r?.ok) return false;
      for (const k of RES) { const d = avant[k] - etat.ressources[k]; if (d > 0) { m.depenses[k] += d; m.depensesPar.consommables ||= {}; m.depensesPar.consommables[k] = (m.depensesPar.consommables[k] || 0) + d; } }
      return true;
    },
    construire(id) {
      const mod = MODULES.find((x) => x.id === id);
      if (!mod?.constructible || etat.modules[id]?.construit) return false;
      if (!payer({ noyaux: mod.cout }, 'modules')) return false;
      etat.modules[id] = { construit: true };
      m.achats.push({ t: Math.round(m.t), quoi: `module ${id}` });
      return true;
    },
    depenserPoints(voie) { let n = 0; while (pointsLibres(etat) > 0 && depenserPoint(etat, voie)?.ok !== false && n < 30) n++; return n; },
    decider: (def) => decider(def),
  };

  return {
    m, etat, P, alea, phare,
    get ex() { return ex; }, get g() { return g; }, get L() { return L; }, get v() { return v; }, get combat() { return combat; },
    get etatsPois() { return etatsPois; },
    partir, sauter, rentrer, tomber, minerIci, rochers: () => rochers, aller, voyager, volLocal, calmer, sonder, signal, examiner, aborder, attaquerNid, affronter, miner,
    atteindre, objectifFait, humain, avancer, utile, log, verifierCrises, cibleQuete, marquerVisite,
    stats, mods, enDanger, fmt, sommeNiveaux,
  };
}

import { effetsGreffes as effetsGreffesImport } from '../../src/greffes.js';
export { RES, EQUIPEMENT, MODULES_VAISSEAU, prixObjet, defGreffe, comboAvec, secretConnu, indices, gardienBattu, lieu, danger };
