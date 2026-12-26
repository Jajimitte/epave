// Combat en temps réel dans l'espace (E4) : ennemis, armes montées, visée, coque et bouclier.
// Module de logique pure (aucun DOM, aucun Three.js) : expedition.js le fait avancer à
// chaque image et branche ses événements sur le rendu (combat3d.js) et l'interface
// (combatHud.js). Chiffres : data/ennemis.js et data/armes.js.
//
// const c = creerCombat(hote) ; hote fournit :
//   galaxie (g), vaisseau ({ x, y, vx, vy }), stats() (statsVaisseau), armes() (ids montés),
//   contamination(), multiplicateurButin(), rocherProche(x, y, portee, tailleMin),
//   rochersDetruits (Set d'ids, partagé avec le rendu et la sauvegarde),
//   et les événements : tirer(bouche, cible, duree) (traits du canon), exploser(objet, texte,
//   genre), impact(x, y, genre), touche({ degats, surBouclier, surCoque, source }),
//   chiffre(x, y, n, genre), minerai(n, rocher), butin(res, objet) -> texte, nidDetruit(p),
//   vieNid(i, part), chute(), message(cle).
//   E8 : mods() facultatif (modificateurs de la partie) : degatsArmes (%) règle les armes ;
//   EV : minerai (%) règle le minerai des astéroïdes détruits.
//   E6 : degatsLaser (%) en plus pour le laser, degatsRecus (%) sur les coups reçus ;
//   effets() facultatif (effets spéciaux des greffes, effetsGreffes de src/greffes.js) :
//   critique, premierCoup, elan, souffle, explosion à la mort, onde du bouclier, épines,
//   vol de bouclier, recharge après minage, coque qui se répare (voir data/greffes.js) ;
//   roquette(m), arc(points, n) facultatifs (0.22) : un missile part ; une décharge passe par
//   les n premiers points ({ x, y, h }) d'un tableau réutilisé ;
//   groupeVaincu(e) facultatif : le dernier Rejeton d'un essaim (ids « r… ») vient de tomber.
// c.charger(etatCombat) / c.exporter() : état gardé dans ex.combat (sauvegarde.js).
// c.maj(dt, { peutTirer, ennemisActifs, tirActif, tirAuto, t }) : une image.
// c.cible (objet visé : ennemi, nid ou rocher, avec x, y, h, s), c.laser ({ actif, cible }),
// c.missiles (pool fixe : { actif, x, y, h, angle, age }), c.ennemis (ennemis présents), c.projectiles (pool fixe), c.coque, c.bouclier, c.max().
// c.renfort(k, n, d) (RT) : la vague k qui suit une épave remorquée : n Rejetons (multipliés par
// le nombre de danger()) déjà agressifs, à la distance d du vaisseau ; ids « t<k>.<m> ».
// c.essai (essais automatiques seulement) : ajouter(type, x, y, n, agressif) -> ids,
// blesser(n, idSource), reparer(), vider(), invulnerable (secondes, lecture et écriture),
// frapper(id, n) et tMinage (E6).
//
// Profondeur : danger(profondeur) (src/profondeur.js) règle la force (points de vie, dégâts) et
// le nombre (taille des essaims et des vagues des nids), voir menace() et tailleEssaim().
// Ennemis : tirés de la graine de la galaxie amas par amas, quand le vaisseau approche
// (APPARITION) ; ids stables (« r<amas>.<essaim>.<n> », « s<épave> », « v<nid>.<vague>.<n> »,
// nid « n<poi> ») ; un ennemi tué est noté dans morts et ne revient pas. États : repos (ronde
// autour du repaire), agressif (poursuite : morsure au contact pour les Rejetons, tirs lents à
// distance pour les Sentinelles), retour (vers le repaire, sans attaquer pendant un moment).
// Pas de combat en distorsion ni dans la zone morte : les ennemis lâchent prise et rentrent.
//
// Visée : priorité à l'ennemi agressif qui vient de frapper, puis au plus proche ; le tir
// automatique (option, activé par défaut) s'en charge seul. Le Tir (G) vise en plus les cibles
// passives : nids, et astéroïdes si un laser minier est monté (le canon ne mine pas).
// Rien n'est créé à chaque image : projectiles et tirs en vol sont des pools fixes ; un ennemi
// n'est créé qu'à son apparition.
//
// Boss (E9, src/boss.js) : nids-mères et gardiens, créés au chargement de la galaxie. Le tir
// automatique vise le boss engagé comme un ennemi agressif (point de son bord le plus proche).
// c.boss : le module des boss (liste, actif, eteinte, projectiles, marques, etat(i), engager(i),
// essai). hote.boss(evenement, b, donnees) reçoit ses événements. Nid-mère détruit : galaxie
// éteinte, ennemis présents et à venir affaiblis (ETEINTE dans data/boss.js). État des boss :
// c.exporter().boss (« i:pv:phase ») ; un boss abattu est noté « b<i> » dans morts.

import { ENNEMIS, APPARITION, DEFENSE, RETOURS, MENACE } from '../data/ennemis.js';
import { danger } from './profondeur.js';
import { ARMES } from '../data/armes.js';
import { TIR } from '../data/galaxies.js';
import { creerAlea, deriver } from './alea.js';
import { creerBoss } from './boss.js';
import { ETEINTE } from '../data/boss.js';
import { ELAN, SOUFFLE, REGEN } from '../data/greffes.js';

const PROJECTILES_MAX = 64, VOL_MAX = 72, EXPLOSIONS_MAX = 24, MISSILES_MAX = 24;
const SANS_EFFETS = Object.freeze({});
const entre = (a, [min, max]) => min + Math.floor(a() * (max - min + 1));

// Menace : multiplicateur des points de vie et des dégâts ennemis (1 au palier 1 sans
// contamination). La profondeur passe par danger() (E3), la contamination par MENACE.
export function menace(profondeur = 1, contamination = 0) {
  return danger(profondeur).force * (1 + MENACE.parContamination * Math.max(0, contamination));
}
// Taille d'un essaim (4 à 8) : base 4 ou 5 (tirage de 0 à 1), multipliée par le nombre de
// danger(), plus un à contamination forte.
export function tailleEssaim(profondeur, contamination, tirage) {
  const [min, max] = APPARITION.tailleEssaim;
  const n = Math.round((min + Math.floor(tirage * 2)) * danger(profondeur).nombre) + (contamination >= MENACE.contaminationForte ? 1 : 0);
  return Math.max(min, Math.min(max, n));
}

export function creerCombat(hote) {
  let g = null;
  const ennemis = [];
  const parId = new Map();
  const morts = new Set();
  const nids = new Map();          // i -> { p, pv, pvMax, vagues, tVague, objet }
  const amasPeuples = new Set();
  let poisParAmas = new Map();
  const projectiles = Array.from({ length: PROJECTILES_MAX }, () => ({ actif: false, x: 0, y: 0, vx: 0, vy: 0, vie: 0, degats: 0, source: null, age: 0 }));
  const enVol = Array.from({ length: VOL_MAX }, () => ({ actif: false, cible: null, reste: 0, degats: 0 }));
  const pvRochers = new Map();
  const aChiffrer = [];
  let coque = 100, bouclier = 50, tDepuisDegat = 99, invulnerable = 0, tAmas = 0, temps = 0;
  let nEssai = 0; // essais : numéros des groupes ajoutés à la main
  let cible = null, nidForce = null, tRecherche = 0, sansLaserSignale = false, tombe = false;
  const laser = { actif: false, cible: null, puissance: 0 };
  const canon = { t: 0, restant: 0, bouche: 0 };
  // 0.22 : roquettes (missiles en vol, salve en cours) et arc (points de la dernière décharge).
  const missiles = Array.from({ length: MISSILES_MAX }, () => ({ actif: false, x: 0, y: 0, h: 8, angle: 0, vit: 0, age: 0, degats: 0, cible: null }));
  const salve = { t: 0, reste: 0, cote: 1, n: 0 };
  const eclairArc = { t: 0, points: Array.from({ length: ARMES.arc.sauts + 2 }, () => ({ x: 0, y: 0, h: 8 })), touches: [] };
  // E6 : effets des greffes. Explosions et épines attendent la fin de l'image (pool fixe).
  const fx = () => hote.effets?.() || SANS_EFFETS;
  const explosions = Array.from({ length: EXPLOSIONS_MAX }, () => ({ actif: false, x: 0, y: 0, r: 0, d: 0, cible: null, genre: '' }));
  let tMinage = 0, coqueMaxVue = 0;
  function differer(x, y, r, d, cible, genre) {
    const e = explosions.find((o) => !o.actif);
    if (!e) return;
    e.actif = true; e.x = x; e.y = y; e.r = r; e.d = d; e.cible = cible; e.genre = genre;
  }
  function majExplosions() {
    for (let passe = 0; passe < 4; passe++) {
      let fait = false;
      for (const e of explosions) {
        if (!e.actif) continue;
        e.actif = false; fait = true;
        if (e.cible) { frapper(e.cible, e.d, false); continue; } // épines
        hote.impact(e.x, e.y, e.genre);
        for (let i = ennemis.length - 1; i >= 0; i--) {
          const o = ennemis[i];
          if (o && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 < e.r * e.r) frapper(o, e.d, false);
        }
      }
      if (!fait) return;
    }
  }
  // Multiplicateur des dégâts infligés à o (greffes : ennemi intact, élan, dernier souffle).
  function kGreffes(o) {
    const f = fx();
    let k = 1;
    if (f.premierCoup && o.pvMax && o.pv >= o.pvMax - 0.01) k += f.premierCoup / 100;
    if (f.elan || f.souffleDegats) {
      const s = hote.stats();
      if (f.elan && Math.hypot(hote.vaisseau.vx, hote.vaisseau.vy) > s.vitesse * ELAN.seuil) k += f.elan / 100;
      if (f.souffleDegats && coque < s.coqueMax * SOUFFLE.seuil) k += f.souffleDegats / 100;
    }
    return k;
  }

  const max = () => { const s = hote.stats(); return { coque: s.coqueMax, bouclier: s.bouclierMax, recharge: s.bouclierRecharge }; };
  const vivant = (o) => o && (o.genre === 'ennemi' ? o.pv > 0 && parId.get(o.id) === o : o.genre === 'nid' ? o.pv > 0 : o.genre === 'boss' ? boss.vivant(o) : !hote.rochersDetruits.has(o.id));
  // E9 : galaxie éteinte (nid-mère détruit) : ennemis affaiblis.
  const affaibli = () => (boss.eteinte ? ETEINTE.force : 1);
  const boss = creerBoss(hote, {
    get g() { return g; },
    get morts() { return morts; },
    get ennemis() { return ennemis; },
    blesser: (n, source) => blesser(n, source),
    creerEnnemi: (...a) => creerEnnemi(...a),
    tuer: (e, sansButin) => tuer(e, sansButin),
    menace: () => menace(g.profondeur, hote.contamination()),
    affaiblir(f) { for (const e of ennemis) { e.pv *= f; e.pvMax *= f; e.m *= f; } },
  });
  const d2 = (o, v) => (o.x - v.x) ** 2 + (o.y - v.y) ** 2;

  // --- Apparition ------------------------------------------------------------------------
  function creerEnnemi(type, id, x, y, hx, hy, { groupe = id, amas = -1, pv = null, agressif = false } = {}) {
    if (morts.has(id) || parId.has(id)) return null;
    const E = ENNEMIS[type];
    const m = menace(g.profondeur, hote.contamination()) * affaibli();
    const pvMax = Math.round(E.pv * m);
    const ph = (deriver(g.graine, id.length, x | 0, y | 0) % 6283) / 1000;
    const e = {
      id, type, genre: 'ennemi', groupe, amas, x, y, h: 8, vx: 0, vy: 0, angle: ph, s: type === 'rejeton' ? 7 : 11, d: 0, ph,
      pv: Math.min(pvMax, pv ?? pvMax), pvMax, m, hx, hy, etat: agressif ? 'agressif' : 'repos',
      tRecharge: 0, tTir: E.premierTir || 0, tAttaque: -99, tCalme: 0, tFlash: 0, tTirFlash: 0, acc: 0, tChiffre: 0, rayon: E.taille,
    };
    ennemis.push(e);
    parId.set(id, e);
    return e;
  }

  function peuplerAmas(k) {
    amasPeuples.add(k);
    const A = g.amas[k];
    const a = creerAlea(deriver(g.graine, 4410, k));
    const pal = APPARITION.essaims.find((p) => p.max >= g.profondeur) || APPARITION.essaims[APPARITION.essaims.length - 1];
    const n = a.pondere(pal.tirage).n;
    const pois = poisParAmas.get(k) || [];
    const loinDepart = (x, y) => Math.hypot(x - g.depart.x, y - g.depart.y) > APPARITION.zoneDepart;
    for (let s = 0; s < n; s++) {
      let x = 0, y = 0, ok = false;
      for (let essai = 0; essai < 12 && !ok; essai++) {
        const ang = a() * Math.PI * 2, r = Math.sqrt(a()) * A.r * 0.85;
        x = A.x + Math.cos(ang) * r; y = A.y + Math.sin(ang) * r;
        ok = loinDepart(x, y) && pois.every((p) => (p.x - x) ** 2 + (p.y - y) ** 2 > 400 * 400);
      }
      const taille = tailleEssaim(g.profondeur, hote.contamination(), a());
      if (!ok) continue;
      for (let m = 0; m < taille; m++) {
        const ang = (m / taille) * Math.PI * 2;
        creerEnnemi('rejeton', `r${k}.${s}.${m}`, x + Math.cos(ang) * 70, y + Math.sin(ang) * 70, x, y, { groupe: `r${k}.${s}`, amas: k });
      }
    }
    const chance = Math.min(0.9, APPARITION.chanceSentinelle + APPARITION.sentinelleParProfondeur * (g.profondeur - 1));
    for (const p of pois) {
      if (p.type === 'nid') {
        const id = `n${p.i}`;
        if (!nids.has(p.i)) {
          const pvMax = Math.round(ENNEMIS.nid.pv * menace(g.profondeur, hote.contamination()));
          nids.set(p.i, { p, pv: morts.has(id) ? 0 : pvMax, pvMax, vagues: 0, tVague: ENNEMIS.nid.premiereVague, objet: null });
        }
        continue;
      }
      if (p.type !== 'epave') continue;
      const b = creerAlea(deriver(g.graine, 4420, p.i));
      if (b() >= chance || !loinDepart(p.x, p.y)) continue;
      const ang = b() * Math.PI * 2, R = ENNEMIS.sentinelle.orbite;
      creerEnnemi('sentinelle', `s${p.i}`, p.x + Math.cos(ang) * R, p.y + Math.sin(ang) * R, p.x, p.y, { amas: k });
    }
  }

  // Un amas lointain et calme est dépeuplé (ses ennemis vivants reviendront, sauf les tués).
  function majAmas(v) {
    for (let k = 0; k < g.amas.length; k++) {
      const A = g.amas[k];
      const d = Math.hypot(A.x - v.x, A.y - v.y);
      if (!amasPeuples.has(k)) { if (d < A.r + APPARITION.approche) peuplerAmas(k); continue; }
      if (d < A.r + APPARITION.oubli) continue;
      if (ennemis.some((e) => e.amas === k && e.etat !== 'repos')) continue;
      for (let i = ennemis.length - 1; i >= 0; i--) if (ennemis[i].amas === k && !ennemis[i].id.startsWith('v')) retirer(i);
      amasPeuples.delete(k);
    }
  }
  function retirer(i) {
    const e = ennemis[i];
    parId.delete(e.id);
    ennemis[i] = ennemis[ennemis.length - 1];
    ennemis.pop();
    if (cible === e) cible = null;
    if (laser.cible === e) laser.cible = null;
  }

  // --- Défense du vaisseau ---------------------------------------------------------------
  function blesser(n, source) {
    if (tombe || n <= 0) return;
    if (source) source.tAttaque = temps; // il attaque, même si le coup ne porte pas (reprise)
    if (invulnerable > 0) return;
    tDepuisDegat = 0;
    n *= Math.max(0.1, 1 + ((hote.mods?.().degatsRecus) || 0) / 100); // E6
    const f = fx(), avant = bouclier;
    if (f.epines && source?.type === 'rejeton') differer(0, 0, 0, f.epines * (1 + ((hote.mods?.().degatsArmes) || 0) / 100), source, '');
    const surBouclier = Math.min(bouclier, n);
    bouclier -= surBouclier;
    const surCoque = Math.min(coque, n - surBouclier);
    coque -= surCoque;
    hote.touche({ degats: n, surBouclier, surCoque, source });
    if (f.ondeDegats && avant > 0 && bouclier <= 0.001) differer(hote.vaisseau.x, hote.vaisseau.y, f.ondeRayon, f.ondeDegats, null, 'onde'); // E6
    if (coque <= 0.001) { coque = 0; tombe = true; hote.chute(); }
  }

  // --- Ennemis ---------------------------------------------------------------------------
  function reveiller(e) {
    if (e.tCalme > 0) return;
    for (const o of ennemis) if (o.groupe === e.groupe && o.etat !== 'agressif') { o.etat = 'agressif'; o.tTir = Math.max(o.tTir, ENNEMIS[o.type].premierTir || 0); }
  }
  function diriger(e, tx, ty, vit, acc, dt) {
    const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
    const vx = (dx / d) * vit, vy = (dy / d) * vit;
    const ex = vx - e.vx, ey = vy - e.vy, de = Math.hypot(ex, ey), mx = acc * dt;
    if (de > mx) { e.vx += (ex / de) * mx; e.vy += (ey / de) * mx; } else { e.vx = vx; e.vy = vy; }
  }

  function majEnnemi(e, dt, v, actifs) {
    const E = ENNEMIS[e.type];
    const kv = g.particularite?.vitesseEnnemis ?? 1; // gravité lourde : ennemis 10 % plus lents
    e.tRecharge -= dt; e.tCalme -= dt; e.tFlash -= dt; e.tTirFlash -= dt;
    const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy) || 1;
    if (e.etat === 'repos' && actifs && d < E.aggro) reveiller(e);
    if (e.etat === 'agressif' && (!actifs || d > E.abandon || Math.hypot(e.x - e.hx, e.y - e.hy) > E.laisse)) { e.etat = 'retour'; e.tCalme = 4; }
    const lent = e.type === 'sentinelle';
    if (e.etat === 'agressif') {
      if (e.type === 'rejeton') {
        // Poursuite qui ondule (organique) ; morsure au contact, puis rebond.
        const o = Math.sin(temps * 5 + e.ph * 3) * 0.55, c = Math.cos(o), s = Math.sin(o);
        const ux = dx / d, uy = dy / d;
        diriger(e, e.x + (ux * c - uy * s) * 200, e.y + (uy * c + ux * s) * 200, E.vitesse * kv, E.acceleration, dt);
        if (d < E.contact && e.tRecharge <= 0) {
          blesser(E.degats * e.m, e);
          e.tRecharge = E.recharge;
          e.vx = -ux * E.vitesse * 0.9 + (-uy) * 120 * Math.sign(o || 1); e.vy = -uy * E.vitesse * 0.9 + ux * 120 * Math.sign(o || 1);
        }
      } else {
        // Sentinelle : garde ses distances, tourne lentement autour, tire des projectiles lents.
        const voulu = d > E.distance + 80 ? 1 : d < E.distance - 80 ? -1 : 0;
        const px = -dy / d, py = dx / d;
        diriger(e, e.x + (dx / d) * voulu * 200 + px * 90, e.y + (dy / d) * voulu * 200 + py * 90, E.vitesse * kv, E.acceleration, dt);
        e.tTir -= dt;
        if (e.tTir <= 0 && d < E.portee) { e.tTir = E.cadence; tirerProjectile(e, v); }
      }
    } else {
      // Repos : ronde autour du repaire ; retour : on y rentre.
      const r = lent ? E.orbite : 90 + (e.ph % 1) * 60;
      const ang = temps * (lent ? 0.12 : 0.5) + e.ph * 2;
      const tx = e.hx + Math.cos(ang) * r, ty = e.hy + Math.sin(ang) * r;
      diriger(e, tx, ty, (e.etat === 'retour' ? E.vitesse * 0.8 : E.vitesse * (lent ? 0.4 : 0.3)) * kv, E.acceleration * 0.6, dt);
      if (e.etat === 'retour' && Math.hypot(e.x - e.hx, e.y - e.hy) < r + 60) e.etat = 'repos';
    }
    e.x += e.vx * dt; e.y += e.vy * dt;
    // Cap : vers la marche (Rejeton) ou vers le vaisseau (Sentinelle agressive).
    const visee = lent && e.etat === 'agressif' ? Math.atan2(dy, dx) : Math.hypot(e.vx, e.vy) > 10 ? Math.atan2(e.vy, e.vx) : e.angle;
    let da = visee - e.angle; da = Math.atan2(Math.sin(da), Math.cos(da));
    e.angle += da * Math.min(1, dt * (lent ? 4 : 9));
  }

  // Les Rejetons ne se chevauchent pas (séparation simple, peu d'ennemis à la fois).
  function separer() {
    for (let i = 0; i < ennemis.length; i++) {
      const a = ennemis[i];
      if (a.type !== 'rejeton' || a.etat === 'repos') continue;
      for (let j = i + 1; j < ennemis.length; j++) {
        const b = ennemis[j];
        if (b.type !== 'rejeton') continue;
        const dx = b.x - a.x, dy = b.y - a.y, dd = dx * dx + dy * dy;
        if (dd > 74 * 74 || dd < 0.01) continue;
        const dist = Math.sqrt(dd), p = (74 - dist) * 0.5 / dist;
        a.x -= dx * p; a.y -= dy * p; b.x += dx * p; b.y += dy * p;
      }
    }
  }

  function tirerProjectile(e, v) {
    const P = ENNEMIS.sentinelle.projectile;
    const pr = projectiles.find((x) => !x.actif);
    if (!pr) return;
    const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy) || 1;
    pr.actif = true; pr.x = e.x + (dx / d) * 30; pr.y = e.y + (dy / d) * 30; pr.vx = (dx / d) * P.vitesse; pr.vy = (dy / d) * P.vitesse;
    pr.vie = P.duree; pr.age = 0; pr.degats = P.degats * e.m; pr.source = e;
    e.tTirFlash = 0.25;
  }
  function majProjectiles(dt, v, actifs) {
    const R2 = ENNEMIS.sentinelle.projectile.rayon ** 2;
    for (const p of projectiles) {
      if (!p.actif) continue;
      p.vie -= dt; p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (actifs && d2(p, v) < R2) { p.actif = false; blesser(p.degats, parId.get(p.source?.id) || null); hote.impact(p.x, p.y, 'projectile'); continue; }
      if (p.vie <= 0) p.actif = false;
    }
  }

  // --- Nids ----------------------------------------------------------------------------
  function objetNid(n) {
    n.objet ??= { id: `n${n.p.i}`, genre: 'nid', i: n.p.i, p: n.p, x: n.p.x, y: n.p.y, h: -6, s: 17, d: 0, ph: 0, pv: n.pv, pvMax: n.pvMax, rayon: ENNEMIS.nid.taille, acc: 0, tChiffre: 0 };
    n.objet.pv = n.pv;
    return n.objet;
  }
  function majNids(dt, v, actifs) {
    const N = ENNEMIS.nid;
    for (const n of nids.values()) {
      if (n.pv <= 0) continue;
      const d = Math.hypot(n.p.x - v.x, n.p.y - v.y);
      if (!actifs || d > N.aggro || n.vagues >= N.vagues) continue;
      n.tVague -= dt;
      if (n.tVague > 0) continue;
      n.tVague = N.intervalle;
      const a = creerAlea(deriver(g.graine, 4430, n.p.i, n.vagues));
      const k = Math.max(1, Math.round(entre(a, N.vague) * danger(g.profondeur).nombre * (boss.eteinte ? ETEINTE.vagues : 1)));
      for (let m = 0; m < k; m++) {
        const ang = a() * Math.PI * 2;
        creerEnnemi('rejeton', `v${n.p.i}.${n.vagues}.${m}`, n.p.x + Math.cos(ang) * 60, n.p.y + Math.sin(ang) * 60, n.p.x, n.p.y, { groupe: `v${n.p.i}.${n.vagues}`, amas: n.p.amas, agressif: true });
      }
      n.vagues++;
      hote.message('vague');
    }
  }

  // --- Armes et visée --------------------------------------------------------------------
  function armesPretes() {
    let c = null, l = null, r = null, a = null;
    for (const id of hote.armes()) {
      if (!id || !ARMES[id]?.disponible) continue;
      if (id === 'canon') c = ARMES.canon;
      if (id === 'laser') l = ARMES.laser;
      if (id === 'roquettes') r = ARMES.roquettes;
      if (id === 'arc') a = ARMES.arc;
    }
    return { c, l, r, a, portee: Math.max(c?.portee || 0, l?.portee || 0, r?.portee || 0, a?.portee || 0) };
  }
  function enVolSur(o) { let n = 0; for (const t of enVol) if (t.actif && t.cible === o) n += t.degats; return n; }
  const pvDe = (o) => (o.genre ? o.pv : pvRochers.get(o.id) ?? o.s * TIR.pvParTaille);

  function choisirCible(v, tirActif, tirAuto, { l, portee: porteeE }) {
    const decroche = Math.max(porteeE, TIR.decroche);
    // 1. Ennemis agressifs à portée : l'attaquant récent d'abord, puis le plus proche.
    if (porteeE && (tirAuto || tirActif)) {
      let attaquant = null, proche = null, dA = Infinity, dP = porteeE * porteeE;
      for (const e of ennemis) {
        if (e.etat !== 'agressif') continue;
        const dd = d2(e, v);
        if (dd > decroche * decroche) continue;
        if (temps - e.tAttaque < DEFENSE.attaquantRecent && dd < dA) { dA = dd; attaquant = e; }
        if (dd < dP) { dP = dd; proche = e; }
      }
      const b = boss.cible(v, porteeE); // E9 : le boss engagé, comme un ennemi agressif
      if (b && d2(b, v) < dP) { dP = d2(b, v); proche = b; }
      if (b && temps - b.tAttaque < DEFENSE.attaquantRecent && d2(b, v) < dA) { dA = d2(b, v); attaquant = b; }
      const garder = (cible?.genre === 'ennemi' || cible?.genre === 'boss') && vivant(cible) && cible.etat === 'agressif' && d2(cible, v) < decroche * decroche;
      if (attaquant && attaquant !== cible && !(garder && temps - cible.tAttaque < DEFENSE.attaquantRecent)) return attaquant;
      if (garder) return cible;
      if (proche) return proche;
    }
    if (!tirActif) return null;
    // 2. Cibles passives (Tir) : le nid désigné, puis le nid le plus proche, puis les rochers (laser).
    const porteeNid = porteeE;
    if (cible && cible.genre !== 'ennemi' && vivant(cible) && d2(cible, v) < decroche * decroche) {
      if (cible.genre === 'nid' || l) return cible;
    }
    if (porteeNid) {
      let meilleur = null, dm = porteeNid * porteeNid;
      for (const n of nids.values()) {
        if (n.pv <= 0) continue;
        const dd = d2(n.p, v) * (nidForce === n.p.i ? 0.25 : 1);
        if (dd < dm) { dm = dd; meilleur = n; }
      }
      if (meilleur) return objetNid(meilleur);
    }
    if (l) {
      return hote.rocherProche(v.x, v.y, Math.min(TIR.portee, l.portee), TIR.tailleMin);
    }
    return null;
  }

  // Dégâts d'un coup de roquette ou d'arc sur o : greffes et coup critique compris.
  const coup = (o, n) => n * kGreffes(o) * (fx().critique && Math.random() * 100 < fx().critique ? 2 : 1);

  // --- Roquettes ---------------------------------------------------------------------------
  // Le missile k d'une salve : la cible d'abord, puis les agressifs autour d'elle, à tour de rôle.
  function cibleSalve(k, R) {
    if (cible.genre !== 'ennemi') return cible;
    let n = 0;
    const autour = (e) => e.etat === 'agressif' && d2(e, cible) < R.dispersion * R.dispersion;
    for (const e of ennemis) if (autour(e)) n++;
    let i = n ? k % n : 0;
    if (!i) return cible;
    for (const e of ennemis) if (e !== cible && autour(e) && --i === 0) return e;
    return cible;
  }
  function lancer(v, R, kArmes) {
    const m = missiles.find((x) => !x.actif);
    if (!m) return;
    m.cible = cibleSalve(salve.n++, R);
    const a = Math.atan2(m.cible.y - v.y, m.cible.x - v.x);
    // Ils partent en éventail, de part et d'autre, puis se rabattent.
    salve.cote = -salve.cote;
    m.actif = true; m.age = 0; m.vit = R.vitesse * 0.35; m.degats = R.degats * kArmes;
    m.angle = a + salve.cote * (0.75 + 0.25 * (salve.n % 3));
    m.x = v.x - Math.sin(a) * 26 * salve.cote; m.y = v.y + Math.cos(a) * 26 * salve.cote; m.h = 10;
    hote.roquette?.(m);
  }
  function majMissiles(dt) {
    const R = ARMES.roquettes;
    for (const m of missiles) {
      if (!m.actif) continue;
      m.age += dt;
      if (m.age > R.vie) { m.actif = false; hote.impact(m.x, m.y, 'roquette'); continue; }
      if (!vivant(m.cible)) {
        m.cible = null;
        let dm = R.reprise * R.reprise;
        for (const e of ennemis) if (e.etat === 'agressif' && d2(e, m) < dm) { dm = d2(e, m); m.cible = e; }
      }
      m.vit = Math.min(R.vitesse, m.vit + R.vitesse * 2.2 * dt);
      const o = m.cible;
      if (o) {
        // Il tourne de plus en plus serré : il finit toujours par toucher.
        let da = Math.atan2(o.y - m.y, o.x - m.x) - m.angle;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        const tour = (3 + m.age * 16) * dt;
        m.angle += Math.max(-tour, Math.min(tour, da));
        const pas = m.vit * dt, contact = (o.genre === 'boss' ? 14 : (o.rayon || 16) * 0.7) + pas;
        if (d2(o, m) < contact * contact) { eclaterMissile(m, o, R); continue; }
      }
      m.x += Math.cos(m.angle) * m.vit * dt; m.y += Math.sin(m.angle) * m.vit * dt;
    }
  }
  function eclaterMissile(m, o, R) {
    m.actif = false; m.cible = null;
    hote.impact(m.x, m.y, 'roquette');
    const x = o.x, y = o.y;
    frapper(o, coup(o, m.degats), false);
    for (let i = ennemis.length - 1; i >= 0; i--) {
      const e = ennemis[i];
      if (e && e !== o && (e.x - x) ** 2 + (e.y - y) ** 2 < R.rayon * R.rayon) frapper(e, coup(e, m.degats * R.part), false);
    }
  }

  // --- Arc -----------------------------------------------------------------------------------
  function decharger(v, A, kArmes) {
    const P = eclairArc.points, T = eclairArc.touches;
    P[0].x = v.x; P[0].y = v.y; P[0].h = 12;
    T.length = 0;
    let o = cible;
    while (o && T.length <= A.sauts) {
      T.push(o);
      const p = P[T.length]; p.x = o.x; p.y = o.y; p.h = o.h ?? 8;
      let suivant = null, dm = A.saut * A.saut;
      for (const e of ennemis) {
        if (e.etat !== 'agressif' || T.includes(e)) continue;
        const dd = d2(e, o);
        if (dd < dm) { dm = dd; suivant = e; }
      }
      o = suivant;
    }
    hote.arc?.(P, T.length + 1);
    let n = A.degats * kArmes;
    for (const e of T) { frapper(e, coup(e, n * (e.type === 'sentinelle' ? A.machine : 1)), false); n *= A.perte; }
    T.length = 0;
  }

  function majArmes(dt, v, { peutTirer, tirActif, tirAuto }) {
    // Tirs en vol : dégâts à l'arrivée.
    for (const t of enVol) {
      if (!t.actif) continue;
      t.reste -= dt;
      if (t.reste <= 0) { t.actif = false; frapper(t.cible, t.degats, true); }
    }
    laser.actif = false;
    const kArmes = 1 + ((hote.mods?.().degatsArmes) || 0) / 100; // E8 : héros, greffes...
    const armes = armesPretes();
    majMissiles(dt);
    salve.t = Math.max(0, salve.t - dt); eclairArc.t = Math.max(0, eclairArc.t - dt); // elles rechargent même sans cible
    if (!peutTirer || !armes.portee) { cible = null; laser.cible = null; salve.reste = 0; return; }
    const avant = cible;
    cible = choisirCible(v, tirActif, tirAuto, armes);
    if (cible !== avant) { canon.t = Math.min(canon.t, 0.12); }
    // Sans laser : le canon ne vise jamais les astéroïdes ; on le dit une fois par activation.
    if (tirActif && !cible && !armes.l && !sansLaserSignale) {
      tRecherche -= dt;
      if (tRecherche <= 0) {
        tRecherche = 0.5;
        if (hote.rocherProche(v.x, v.y, TIR.portee, TIR.tailleMin)) { sansLaserSignale = true; hote.message('sansLaser'); }
      }
    }
    if (!cible) { laser.cible = null; if (salve.reste) finSalve(armes.r); return; }
    const genre = cible.genre || 'rocher';
    const dist = Math.sqrt(d2(cible, v));
    // Canon : rafales de traits par les canons d'aile (ennemis et nids ; jamais les rochers).
    if (armes.c && genre !== 'rocher' && dist <= armes.c.portee + 40) {
      const C = armes.c;
      canon.t -= dt;
      while (canon.t <= 0) {
        if (enVolSur(cible) >= pvDe(cible)) { canon.t = 0.05; break; }
        const t = enVol.find((x) => !x.actif);
        if (!t) { canon.t = 0.05; break; }
        const duree = dist / C.vitesse;
        hote.tirer(canon.bouche, cible, duree);
        canon.bouche = 1 - canon.bouche;
        const crit = fx().critique && Math.random() * 100 < fx().critique ? 2 : 1; // E6 : percuteur
        t.actif = true; t.cible = cible; t.reste = duree; t.degats = C.degats * kArmes * kGreffes(cible) * crit;
        if (--canon.restant > 0) canon.t += 1 / C.cadence; else { canon.restant = C.rafale; canon.t += C.pause + 1 / C.cadence; }
      }
    } else canon.t = Math.max(0, canon.t - dt);
    // Roquettes et arc : ennemis, nids et boss, jamais les rochers.
    if (armes.r && genre !== 'rocher') {
      const R = armes.r;
      if (!salve.reste && salve.t <= 0 && dist <= R.portee) { salve.reste = R.salve; salve.n = 0; }
      while (salve.reste && salve.t <= 0) {
        lancer(v, R, kArmes);
        if (--salve.reste) salve.t += R.ecart; else finSalve(R);
      }
    }
    if (armes.a && genre !== 'rocher' && eclairArc.t <= 0 && dist <= armes.a.portee) { eclairArc.t = armes.a.recharge; decharger(v, armes.a, kArmes); }
    if (!vivant(cible)) { laser.cible = null; return; } // l'arc vient de l'achever
    // Laser : rayon continu depuis la tourelle (fort contre les rochers, faible contre l'essaim).
    if (armes.l && dist <= armes.l.portee) {
      laser.actif = true; laser.cible = cible;
      const kLaser = kArmes + ((hote.mods?.().degatsLaser) || 0) / 100; // E6 : lentille
      frapper(cible, (armes.l.dps[genre] ?? armes.l.dps.ennemi) * kLaser * kGreffes(cible) * dt, false);
    } else laser.cible = null;
  }

  function finSalve(R) { salve.reste = 0; salve.t = (R || ARMES.roquettes).recharge; }

  function frapper(o, n, trait) {
    if (!o || !vivant(o)) return;
    const genre = o.genre || 'rocher';
    if (genre === 'rocher') {
      const pv = pvDe(o) - n;
      if (trait) hote.impact(o.x, o.y, 'rocher');
      if (pv > 0) { pvRochers.set(o.id, pv); return; }
      pvRochers.delete(o.id);
      hote.rochersDetruits.add(o.id);
      // EV : bonus « minerai » des modificateurs (navire minier).
      const k = Math.max(1, Math.round(o.s * TIR.mineraiParTaille * Math.max(0.1, 1 + ((hote.mods?.().minerai) || 0) / 100)));
      hote.minerai(k, o);
      const f = fx(); // E6 : recycleur
      if (f.minageDuree) { tMinage = f.minageDuree; bouclier = Math.min(max().bouclier, bouclier + f.minageBouclier); }
      if (cible === o) cible = null;
      return;
    }
    if (genre === 'boss') {
      // E9 : dégâts du boss (exposé : bonus), chiffres comme pour un ennemi.
      if (trait) hote.impact(o.x, o.y, 'ennemi');
      const f = boss.frapper(o, n);
      if (!o.acc) aChiffrer.push(o);
      o.acc += f;
      if (o.pv <= 0 && cible === o) cible = null;
      return;
    }
    if (trait) hote.impact(o.x, o.y, genre);
    o.pv -= n;
    if (!o.acc) aChiffrer.push(o);
    o.acc += n;
    if (genre === 'nid') {
      const etat = nids.get(o.i);
      etat.pv = Math.max(0, o.pv);
      hote.vieNid(o.i, etat.pv / etat.pvMax);
      if (o.pv <= 0) detruireNid(etat);
      return;
    }
    o.tFlash = 0.1;
    if (o.etat !== 'agressif') { o.tCalme = 0; reveiller(o); }
    if (o.pv <= 0) tuer(o);
  }

  function tuer(e, sansButin = false) {
    morts.add(e.id);
    const i = ennemis.indexOf(e);
    if (i >= 0) retirer(i);
    let texte = null;
    const E = ENNEMIS[e.type];
    const dernier = !ennemis.some((o) => o.groupe === e.groupe);
    if (!sansButin && !/^[vw]/.test(e.id) && E.butin && (e.type === 'sentinelle' || dernier)) {
      const a = creerAlea(deriver(g.graine, 4440, e.id.length, e.x | 0));
      const res = {};
      for (const [k, b] of Object.entries(E.butin)) { const q = Math.round(entre(a, b) * hote.multiplicateurButin()); if (q > 0) res[k] = q; }
      if (Object.keys(res).length) texte = hote.butin(res, e);
    }
    hote.exploser(e, texte, e.type);
    const f = fx(); // E6 : charge volatile, sangsue
    if (f.explosionDegats) differer(e.x, e.y, f.explosionRayon, f.explosionDegats * (1 + ((hote.mods?.().degatsArmes) || 0) / 100), null, 'explosion');
    if (f.volBouclier && !tombe) bouclier = Math.min(max().bouclier, bouclier + f.volBouclier);
    if (dernier && !sansButin && e.id[0] === 'r') hote.groupeVaincu?.(e);
  }

  function detruireNid(n) {
    morts.add(`n${n.p.i}`);
    n.pv = 0;
    const a = creerAlea(deriver(n.p.graine ?? n.p.i, 4450));
    const res = {};
    for (const [k, b] of Object.entries(ENNEMIS.nid.butin)) res[k] = Math.max(1, Math.round(entre(a, b) * hote.multiplicateurButin()));
    const texte = hote.butin(res, n.objet);
    hote.exploser(n.objet, texte, 'nid');
    if (cible === n.objet) cible = null;
    if (nidForce === n.p.i) nidForce = null;
    hote.nidDetruit(n.p);
  }

  function majChiffres(dt) {
    for (let i = aChiffrer.length - 1; i >= 0; i--) {
      const o = aChiffrer[i];
      o.tChiffre -= dt;
      if (o.tChiffre > 0 && o.pv > 0) continue;
      if (o.acc >= 0.5) hote.chiffre(o.x, o.y, Math.round(o.acc), o.genre === 'boss' && o.boss.expose > 0 ? 'expose' : o.genre);
      o.acc = 0; o.tChiffre = RETOURS.chiffres.regroupement;
      aChiffrer[i] = aChiffrer[aChiffrer.length - 1]; aChiffrer.pop();
    }
  }

  return {
    get ennemis() { return ennemis; },
    get projectiles() { return projectiles; },
    get missiles() { return missiles; },
    get cible() { return cible; },
    get laser() { return laser; },
    get coque() { return coque; },
    get bouclier() { return bouclier; },
    get tombe() { return tombe; },
    get morts() { return morts; },
    get nidForce() { return nidForce; },
    get boss() { return boss; },
    max,
    // Nids connus (pour le panneau d'un nid) : { pv, pvMax, detruit } ou null.
    etatNid(i) {
      const n = nids.get(i);
      if (n) return { pv: n.pv, pvMax: n.pvMax, detruit: n.pv <= 0, vagues: n.vagues };
      return morts.has(`n${i}`) ? { pv: 0, pvMax: 1, detruit: true, vagues: 0 } : null;
    },
    nidDetruitId: (i) => morts.has(`n${i}`),
    // Le panneau d'un nid demande l'attaque : il devient la cible passive prioritaire.
    attaquerNid(i) { nidForce = i; cible = null; },
    // E8 : kit de réparation : rend part (0 à 1) de la coque maximale ; renvoie ce qui est rendu.
    reparer(part) { if (tombe) return 0; const M = max(); const avant = coque; coque = Math.min(M.coque, coque + M.coque * part); return coque - avant; },
    renfort(k, n, d) {
      const v = hote.vaisseau, a = creerAlea(deriver(g.graine, 4460, k));
      const ang = a() * Math.PI * 2, x = v.x + Math.cos(ang) * d, y = v.y + Math.sin(ang) * d;
      const total = Math.max(1, Math.round(n * danger(g.profondeur).nombre));
      for (let m = 0; m < total; m++) {
        const b = (m / total) * Math.PI * 2;
        creerEnnemi('rejeton', `t${k}.${m}`, x + Math.cos(b) * 70, y + Math.sin(b) * 70, v.x, v.y, { groupe: `t${k}`, agressif: true });
      }
    },
    tirBascule() { sansLaserSignale = false; tRecherche = 0; if (cible?.genre !== 'ennemi') cible = null; },
    charger(galaxie, c) {
      g = galaxie;
      for (const e of explosions) e.actif = false;
      tMinage = 0; coqueMaxVue = 0;
      ennemis.length = 0; parId.clear(); morts.clear(); nids.clear(); amasPeuples.clear();
      for (const p of projectiles) p.actif = false;
      for (const t of enVol) t.actif = false;
      for (const m of missiles) { m.actif = false; m.cible = null; }
      salve.t = 0; salve.reste = 0; eclairArc.t = 0;
      pvRochers.clear(); aChiffrer.length = 0;
      cible = null; nidForce = null; laser.cible = null; laser.actif = false; canon.t = 0; canon.restant = ARMES.canon.rafale;
      tombe = false; tDepuisDegat = 99; tAmas = 0; temps = 0;
      poisParAmas = new Map();
      for (const p of g.pois) { if (!poisParAmas.has(p.amas)) poisParAmas.set(p.amas, []); poisParAmas.get(p.amas).push(p); }
      const M = max();
      coque = Math.min(M.coque, c?.coque ?? M.coque);
      bouclier = Math.min(M.bouclier, c?.bouclier ?? M.bouclier);
      if (c?.morts) for (const id of c.morts.split(';')) if (id) morts.add(id);
      if (c?.nids) {
        for (const t of c.nids.split(';')) {
          const [i, pv, vagues] = t.split(':').map(Number);
          const p = g.pois[i];
          if (!p || p.type !== 'nid') continue;
          const pvMax = Math.round(ENNEMIS.nid.pv * menace(g.profondeur, hote.contamination()));
          nids.set(i, { p, pv: morts.has(`n${i}`) ? 0 : Math.min(pvMax, pv), pvMax, vagues: vagues || 0, tVague: ENNEMIS.nid.intervalle, objet: null });
        }
      }
      // Ennemis réveillés au moment de la sauvegarde : repris là où ils étaient.
      for (const e of c?.actifs || []) {
        const a = /^[rv](\d+)\./.exec(e.id);
        const p = e.id[0] === 'v' && a ? g.pois[Number(a[1])] : null;
        const amas = e.id[0] === 'r' && a ? Number(a[1]) : p ? p.amas : e.id[0] === 's' ? g.pois[Number(e.id.slice(1))]?.amas ?? -1 : -1;
        const groupe = e.id.slice(0, e.id.lastIndexOf('.')) || e.id;
        creerEnnemi(e.t, e.id, e.x, e.y, e.hx, e.hy, { groupe: e.t === 'sentinelle' ? e.id : groupe, amas, pv: e.pv });
      }
      // Reprise d'une partie : un court répit (le joueur retrouve ses repères).
      invulnerable = c?.actifs?.length ? DEFENSE.invulnerableReprise : 0;
      if (coque <= 0) { coque = 0; tombe = true; }
      for (const n of nids.values()) if (n.pv < n.pvMax) hote.vieNid(n.p.i, n.pv / n.pvMax);
      boss.charger(g, c?.boss || '');
      if (c?.boss) invulnerable = Math.max(invulnerable, DEFENSE.invulnerableReprise);
    },
    exporter() {
      const r = (x) => Math.round(x);
      return {
        coque: Math.round(coque * 10) / 10, bouclier: Math.round(bouclier * 10) / 10,
        morts: Array.from(morts).join(';'),
        boss: boss.exporter(),
        nids: Array.from(nids.values()).filter((n) => n.pv < n.pvMax || n.vagues).map((n) => `${n.p.i}:${r(n.pv)}:${n.vagues}`).join(';'),
        actifs: ennemis.filter((e) => e.etat !== 'repos' || e.pv < e.pvMax || e.id[0] === 'v')
          .map((e) => ({ id: e.id, t: e.type, x: r(e.x), y: r(e.y), pv: Math.max(1, Math.ceil(e.pv)), hx: r(e.hx), hy: r(e.hy) })),
      };
    },
    // Une image. ennemisActifs : faux en distorsion et dans la zone morte (ils lâchent prise).
    maj(dt, { peutTirer, ennemisActifs, tirActif, tirAuto }) {
      if (!g || tombe) return;
      const v = hote.vaisseau;
      temps += dt;
      invulnerable = Math.max(0, invulnerable - dt);
      tAmas -= dt;
      if (tAmas <= 0) { tAmas = 0.5; majAmas(v); }
      majNids(dt, v, ennemisActifs);
      for (let i = 0; i < ennemis.length; i++) majEnnemi(ennemis[i], dt, v, ennemisActifs);
      separer();
      majProjectiles(dt, v, ennemisActifs);
      boss.maj(dt, v, ennemisActifs);
      if (tombe) return;
      majArmes(dt, v, { peutTirer, tirActif, tirAuto });
      majExplosions();
      majChiffres(dt);
      if (tombe) return;
      // Bouclier : il se recharge après quelques secondes sans dégâts ; la coque, jamais en vol
      // (sauf greffe : ossature vivante). E6 : recharge rapide après un minage, dernier souffle.
      tDepuisDegat += dt;
      tMinage = Math.max(0, tMinage - dt);
      const M = max(), f = fx();
      // E6 : coque maximale changée en vol (greffe) : le gain s'ajoute, une perte rabote.
      if (coqueMaxVue && M.coque > coqueMaxVue) coque += M.coque - coqueMaxVue;
      coqueMaxVue = M.coque;
      if (coque > M.coque) coque = M.coque;
      if (bouclier > M.bouclier) bouclier = M.bouclier;
      if ((tDepuisDegat > DEFENSE.delaiRecharge || tMinage > 0) && bouclier < M.bouclier) {
        let k = 1;
        if (tMinage > 0) k += (f.minageFacteur || 0) / 100;
        if (f.souffleRecharge && coque < M.coque * SOUFFLE.seuil) k += f.souffleRecharge / 100;
        bouclier = Math.min(M.bouclier, bouclier + M.recharge * k * dt);
      }
      if (f.regenCoque && tDepuisDegat > REGEN.delai && coque < M.coque) coque = Math.min(M.coque, coque + f.regenCoque * dt);
    },
    // Essais automatiques : faire apparaître des ennemis, abîmer le vaisseau.
    essai: {
      ajouter(type, x, y, n = 1, agressif = true) {
        const base = `${type === 'rejeton' ? 'r' : 's'}${90000 + nEssai++}`; // loin des numéros d'amas
        const liste = [];
        for (let k = 0; k < n; k++) {
          const ang = (k / n) * Math.PI * 2;
          const e = creerEnnemi(type, `${base}.${k}.${k}`, x + Math.cos(ang) * 60, y + Math.sin(ang) * 60, x, y, { groupe: base, agressif });
          if (e) liste.push(e.id);
        }
        return liste;
      },
      blesser(n, id = null) { blesser(n, id ? parId.get(id) || null : null); },
      frapper(id, n) { const e = parId.get(id); if (e) frapper(e, n, false); }, // E6 : coup direct (greffes)
      get tMinage() { return tMinage; },
      reparer() { const M = max(); coque = M.coque; bouclier = M.bouclier; tombe = false; },
      vider() { for (let i = ennemis.length - 1; i >= 0; i--) retirer(i); for (const p of projectiles) p.actif = false; for (const m of missiles) m.actif = false; },
      get invulnerable() { return invulnerable; },
      set invulnerable(s) { invulnerable = s; },
    },
  };
}
