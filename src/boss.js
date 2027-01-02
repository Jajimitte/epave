// Nids-mères et gardiens (étape E9) : logique pure des boss (aucun DOM, aucun Three.js).
// combat.js le crée et le fait avancer ; boss3d.js le dessine ; bossHud.js affiche sa barre.
// Chiffres : data/boss.js ; textes : data/textesBoss.js.
//
// Un boss par nid-mère (un par galaxie) et par gardien (paliers 5, 10 et 15 : vaisseau-ruche,
// carcasse de croiseur relevée, entité d'écho ; GARDIENS dans data/boss.js). Id « b<poi> ».
//
// const B = creerBoss(hote, outils) ; outils (fournis par combat.js) :
//   g (galaxie), temps, morts (Set des ids tués), blesser(n, source), creerEnnemi(type, id, x, y,
//   hx, hy, options), ennemis (liste), tuer(e, sansButin), menace() (multiplicateur des dégâts),
//   affaiblir(f) (galaxie éteinte : ennemis présents affaiblis).
// hote (celui du combat) : vaisseau, impact(x, y, genre), butin(res, objet) -> texte,
//   exploser(objet, texte, genre), multiplicateurButin(), et boss(evenement, b, donnees) :
//   'approche' (le vaisseau arrive en vue du boss, une fois), 'engage', 'phase', 'expose',
//   'repli', 'vaincu' ({ butin: texte }).
//
// B.charger(g, chaine) : boss de la galaxie (état sauvegardé « i:pv:phase », plus « :1 » s'il était en combat, séparés par « ; ») ;
// B.exporter() -> chaîne ; B.maj(dt, v, actifs) ; B.cible(v, portee) -> objet visé le plus
// proche (point du bord tourné vers le vaisseau) ou null ; B.frapper(objet, n) -> dégâts
// infligés (exposé : x bonusExpose) ; B.vivant(objet) ; B.engager(i) ; B.liste ; B.actif
// (boss engagé ou null) ; B.eteinte (nid-mère détruit) ; B.projectiles et B.marques (lots fixes,
// pour le rendu) ; B.etat(i) -> { type, pv, pvMax, phase, phases, etat } ou null.
//
// Déroulé : au repos, le boss attend dans son repaire (les mobiles y flottent). Le vaisseau à
// moins de BOSS.engagement de son bord (ou un tir qui le touche, ou « Affronter ») l'engage.
// Il attaque alors en boucle (liste de la phase, pause entre deux) ; chaque attaque est
// annoncée (alerte) avant de porter. Une attaque esquivée l'expose quelques secondes. Sous le
// seuil de la phase suivante, il change de phase (court répit). Le vaisseau parti au-delà de
// BOSS.repli (ou en distorsion, dans la zone morte) : il se replie, sans regagner de vie.
// Le vaisseau ne peut pas entrer dans le boss (il est repoussé à son bord).
// Rien n'est créé à chaque image (projectiles et marques au sol : lots fixes).

import { BOSS, BOSS_TYPES, GARDIENS, ETEINTE } from '../data/boss.js';
import { danger } from './profondeur.js';
import { creerAlea, deriver } from './alea.js';

const MARQUES_MAX = 16;

// Type de boss d'un point d'intérêt : 'nidmere', 'source', le gardien du palier, ou null.
export function typeBoss(p, profondeur) {
  if (p.type === 'nidmere') return 'nidmere';
  if (p.type === 'source') return 'source'; // E11
  if (p.type !== 'gardien') return null;
  if (GARDIENS[profondeur]) return GARDIENS[profondeur];
  const t = Object.values(GARDIENS);
  return t[Math.abs(Math.floor(profondeur / 5) - 1) % t.length];
}

export function creerBoss(hote, outils) {
  const liste = [];
  let actif = null;
  const projectiles = Array.from({ length: BOSS.projectiles }, () => ({ actif: false, x: 0, y: 0, vx: 0, vy: 0, vie: 0, age: 0, degats: 0, rayon: 30, att: null, boss: null }));
  const marques = Array.from({ length: MARQUES_MAX }, () => ({ actif: false, forme: 'disque', x: 0, y: 0, r: 0, angle: 0, longueur: 0, largeur: 0, prog: 0, feu: 0, boss: null, att: null }));

  const d2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;

  function nouveau(p, type, g) {
    const D = BOSS_TYPES[type];
    const pvMax = Math.round(D.pv * (1 + BOSS.pvParForce * (danger(g.profondeur).force - 1)));
    const b = {
      id: `b${p.i}`, i: p.i, p, type, D, x: p.x, y: p.y, hx: p.x, hy: p.y, vx: 0, vy: 0, angle: (deriver(g.graine, 4470, p.i) % 628) / 100,
      pv: pvMax, pvMax, phase: 0, etat: 'repos', m: 1, tAtt: 0, seq: 0, att: null, expose: 0, etourdi: 0, transition: 0, tRepli: 0,
      reprise: false, repriseCombat: false, vu: false, tFlash: 0, nRenfort: 0, voile: 0, alea: creerAlea(deriver(g.graine, 4480, p.i)), tMort: 0, sens: 1,
      alerte: null, // { genre, prog } : ce que le boss prépare (rendu : lentilles, hangars)
      objet: null,
    };
    b.objet = { id: b.id, genre: 'boss', boss: b, x: p.x, y: p.y, h: 10, s: 16, d: 0, ph: 0, pv: pvMax, pvMax, etat: 'repos', tAttaque: -99, acc: 0, tChiffre: 0, rayon: D.rayon };
    return b;
  }

  function charger(g, chaine) {
    liste.length = 0; actif = null;
    for (const p of projectiles) p.actif = false;
    for (const m of marques) m.actif = false;
    for (const p of g.pois) {
      const type = typeBoss(p, g.profondeur);
      if (!type) continue;
      const b = nouveau(p, type, g);
      if (outils.morts.has(b.id)) { b.etat = 'mort'; b.pv = 0; b.tMort = 99; b.phase = b.D.phases.length - 1; }
      liste.push(b);
    }
    if (typeof chaine === 'string') {
      for (const t of chaine.split(';')) {
        const [i, pv, phase, enCombat] = t.split(':').map(Number);
        const b = liste.find((x) => x.i === i);
        if (!b || b.etat === 'mort' || !Number.isFinite(pv)) continue;
        b.pv = Math.max(1, Math.min(b.pvMax, pv));
        b.phase = Math.max(0, Math.min(b.D.phases.length - 1, Math.floor(phase) || 0));
        majPhase(b, false);
        b.objet.pv = b.pv;
        b.reprise = true; // rechargé en plein combat : un répit plus long avant la première attaque
        // Sauvé en plein combat (« :1 ») : un boss mobile repart de son repaire ; le combat reprend
        // tant que le vaisseau est à portée de repli, comme pendant le combat (correctif de la fusion E5).
        b.repriseCombat = enCombat === 1;
        b.vu = true; // déjà vu : son panneau ne se rouvre pas par-dessus le combat
      }
    }
  }

  function exporter() {
    return liste.filter((b) => b.etat !== 'mort' && (b.pv < b.pvMax || b.phase > 0)).map((b) => `${b.i}:${Math.ceil(b.pv)}:${b.phase}${b.etat === 'combat' ? ':1' : ''}`).join(';');
  }

  // --- Marques au sol (zones, couloirs, rayons, arrivées) ----------------------------------
  function marque(b, att, forme, x, y, r, angle = 0, longueur = 0, largeur = 0) {
    const m = marques.find((k) => !k.actif) || null;
    if (!m) return null;
    m.actif = true; m.forme = forme; m.x = x; m.y = y; m.r = r; m.angle = angle; m.longueur = longueur; m.largeur = largeur;
    m.prog = 0; m.feu = 0; m.boss = b; m.att = att;
    return m;
  }
  function effacerMarques(b) { for (const m of marques) if (m.boss === b) m.actif = false; }

  // --- Projectiles ---------------------------------------------------------------------
  function tirer(b, att, x, y, angle, A) {
    const p = projectiles.find((k) => !k.actif);
    if (!p) return;
    p.actif = true; p.x = x; p.y = y; p.vx = Math.cos(angle) * A.vitesse; p.vy = Math.sin(angle) * A.vitesse;
    p.vie = A.vie || 3.2; p.age = 0; p.degats = A.degats * b.m; p.rayon = A.rayonProj || 28; p.att = att; p.boss = b;
    att.enVol++;
  }
  function majProjectiles(dt, v, actifs) {
    for (const p of projectiles) {
      if (!p.actif) continue;
      p.vie -= dt; p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (actifs && d2(p.x, p.y, v.x, v.y) < (p.rayon + 22) ** 2) {
        p.actif = false; p.att.enVol--; p.att.touche = true;
        outils.blesser(p.degats, p.boss.objet);
        hote.impact(p.x, p.y, 'projectile');
        resoudre(p.boss, p.att);
        continue;
      }
      if (p.vie <= 0) { p.actif = false; p.att.enVol--; resoudre(p.boss, p.att); }
    }
  }

  // Bouches de tir : bord du boss tourné vers le vaisseau ; le croiseur tire de ses tourelles
  // (quatre, le long de la coque ; les deux plus proches du vaisseau).
  const bouches = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  function placerBouches(b, v, depuis) {
    if (depuis === 'tourelles') {
      const L = b.D.longueur, c = Math.cos(b.angle), s = Math.sin(b.angle);
      let k = 0;
      const pos = [-0.34, -0.12, 0.12, 0.34].map((f) => ({ x: b.x + c * f * L, y: b.y + s * f * L }));
      pos.sort((a, q) => d2(a.x, a.y, v.x, v.y) - d2(q.x, q.y, v.x, v.y));
      for (const q of pos.slice(0, 2)) { bouches[k].x = q.x; bouches[k].y = q.y; k++; }
      return 2;
    }
    const a = Math.atan2(v.y - b.y, v.x - b.x);
    bouches[0].x = b.x + Math.cos(a) * b.D.rayon * 0.85; bouches[0].y = b.y + Math.sin(a) * b.D.rayon * 0.85;
    return 1;
  }

  // --- Attaques ------------------------------------------------------------------------
  function commencer(b, nom, v) {
    const A = b.D.attaques[nom];
    const att = { nom, A, t: 0, etape: 'alerte', touche: false, menace: false, enVol: 0, rafale: 0, tRafale: 0, marques: [], fin: false, resolue: false, ax: 0, ay: 0, longueur: 0, angle: 0 };
    const a = b.alea;
    b.alerte = { genre: A.type, prog: 0 };
    if (A.type === 'zone') {
      att.menace = true;
      for (let k = 0; k < A.n; k++) {
        let x = v.x, y = v.y;
        if (k > 0 || A.cible === 'boss') {
          const ang = a() * Math.PI * 2, r = (A.ecart || 300) * (0.55 + a() * 0.45);
          x = (A.cible === 'boss' ? b.x : v.x) + Math.cos(ang) * r; y = (A.cible === 'boss' ? b.y : v.y) + Math.sin(ang) * r;
        }
        const m = marque(b, att, 'disque', x, y, A.r);
        if (m) att.marques.push(m);
      }
    } else if (A.type === 'charge') {
      att.menace = true;
      const dx = v.x - b.x, dy = v.y - b.y, d = Math.hypot(dx, dy) || 1;
      att.angle = Math.atan2(dy, dx);
      att.longueur = Math.min(d + 420, BOSS.poursuite + b.D.rayon);
      att.ax = b.x; att.ay = b.y;
      const m = marque(b, att, 'couloir', b.x, b.y, 0, att.angle, att.longueur, A.largeur);
      if (m) att.marques.push(m);
    } else if (A.type === 'rayon') {
      att.menace = true;
      const vise = Math.atan2(v.y - b.y, v.x - b.x);
      b.sens = a() < 0.5 ? -1 : 1;
      att.angle = vise - b.sens * 0.7;
      for (let k = 0; k < A.n; k++) {
        const m = marque(b, att, 'rayon', b.x, b.y, 0, att.angle + (k / A.n) * Math.PI * 2, A.longueur, A.largeur);
        if (m) att.marques.push(m);
      }
    } else if (A.type === 'clignement') {
      const ang = a() * Math.PI * 2, r = A.distance[0] + a() * (A.distance[1] - A.distance[0]);
      let x = v.x + Math.cos(ang) * r, y = v.y + Math.sin(ang) * r;
      const dh = Math.hypot(x - b.hx, y - b.hy);
      if (dh > BOSS.poursuite) { x = b.hx + ((x - b.hx) / dh) * BOSS.poursuite; y = b.hy + ((y - b.hy) / dh) * BOSS.poursuite; }
      att.ax = x; att.ay = y;
      const m = marque(b, att, 'arrivee', x, y, b.D.rayon * 1.3);
      if (m) att.marques.push(m);
    } else if (A.type === 'salve' || A.type === 'anneau') att.menace = true;
    b.att = att;
  }

  function finir(b) {
    const att = b.att;
    if (!att) return;
    for (const m of att.marques) { if (m.feu <= 0) m.actif = false; else if (m.forme === 'rayon') m.feu = Math.min(m.feu, 0.25); }
    b.alerte = null;
    b.att = null;
    att.fin = true;
    resoudre(b, att);
    const P = b.D.phases[b.phase];
    b.tAtt = P.pause[0] + b.alea() * (P.pause[1] - P.pause[0]);
    if (att.A.type === 'charge' && !att.touche) b.etourdi = att.A.etourdi;
  }

  // Une attaque finie (et tous ses projectiles retombés) qui n'a pas touché : le boss est exposé.
  function resoudre(b, att) {
    if (!att.fin || att.enVol > 0 || att.resolue) return;
    att.resolue = true;
    if (att.menace && !att.touche && b.etat === 'combat') {
      b.expose = BOSS.exposition;
      hote.boss?.('expose', b);
    }
  }

  function majAttaque(b, dt, v) {
    const att = b.att, A = att.A;
    att.t += dt;
    if (att.etape === 'alerte') {
      const p = Math.min(1, att.t / A.alerte);
      if (b.alerte) b.alerte.prog = p;
      for (const m of att.marques) m.prog = p;
      if (A.type === 'rayon') {
        // Pendant l'alerte, le trait fin suit déjà lentement le vaisseau.
        suivreRayon(b, att, dt, v, 0.5);
      }
      if (att.t < A.alerte) return;
      att.etape = 'actif'; att.t = 0;
      if (A.type === 'zone') {
        for (const m of att.marques) {
          m.feu = 0.35;
          if (d2(m.x, m.y, v.x, v.y) < (m.r + 18) ** 2) {
            if (!att.touche) outils.blesser(A.degats * b.m, b.objet);
            att.touche = true;
          }
        }
        finir(b);
        return;
      }
      if (A.type === 'renforts') { renforts(b, A); finir(b); return; }
      if (A.type === 'clignement') { b.x = att.ax; b.y = att.ay; b.vx = 0; b.vy = 0; b.voile = 1; if (att.marques[0]) att.marques[0].feu = 0.3; finir(b); return; }
      if (A.type === 'charge') { for (const m of att.marques) m.feu = 0.5; }
    }
    // Phase active.
    if (A.type === 'salve' || A.type === 'anneau') {
      att.tRafale -= dt;
      if (att.rafale < A.rafales && att.tRafale <= 0) {
        att.tRafale = A.intervalle;
        if (A.type === 'salve') {
          // Le croiseur tire d'une tourelle à la fois (les deux plus proches, tour à tour).
          const n = placerBouches(b, v, A.depuis);
          for (let k = n > 1 ? att.rafale % n : 0; k < (n > 1 ? att.rafale % n + 1 : n); k++) {
            const o = bouches[k];
            const vise = Math.atan2(v.y - o.y, v.x - o.x);
            for (let j = 0; j < A.n; j++) tirer(b, att, o.x, o.y, vise + (j - (A.n - 1) / 2) * A.ecart, A);
          }
        } else {
          const debut = b.alea() * Math.PI * 2 + att.rafale * A.decalage * A.n;
          const trous = [];
          for (let k = 0; k < A.trous; k++) trous.push(Math.floor(((k + b.alea() * 0.6) / A.trous) * A.n));
          for (let j = 0; j < A.n; j++) {
            if (trous.some((t) => ((j - t + A.n) % A.n) < A.trou)) continue;
            const ang = debut + (j / A.n) * Math.PI * 2;
            tirer(b, att, b.x + Math.cos(ang) * b.D.rayon * 0.8, b.y + Math.sin(ang) * b.D.rayon * 0.8, ang, A);
          }
        }
        att.rafale++;
      }
      if (att.rafale >= A.rafales && att.tRafale <= A.intervalle - (A.suite ?? 0.5)) finir(b);
      return;
    }
    if (A.type === 'rayon') {
      for (const m of att.marques) { m.feu = 1; m.x = b.x; m.y = b.y; }
      suivreRayon(b, att, dt, v, 1);
      // Dégâts tant que le vaisseau est dans un rayon.
      for (const m of att.marques) {
        const c = Math.cos(m.angle), s = Math.sin(m.angle);
        const px = v.x - m.x, py = v.y - m.y, l = px * c + py * s, d = Math.abs(-px * s + py * c);
        if (l > 0 && l < m.longueur && d < m.largeur / 2 + 22) { outils.blesser(A.dps * b.m * dt, b.objet); att.touche = true; break; }
      }
      if (att.t >= A.duree) finir(b);
      return;
    }
    if (A.type === 'charge') {
      const pas = A.vitesse * dt;
      const fait = Math.hypot(b.x - att.ax, b.y - att.ay);
      const reste = att.longueur - fait;
      const k = Math.min(pas, Math.max(0, reste));
      b.x += Math.cos(att.angle) * k; b.y += Math.sin(att.angle) * k;
      b.vx = Math.cos(att.angle) * A.vitesse; b.vy = Math.sin(att.angle) * A.vitesse;
      if (!att.touche && d2(b.x, b.y, v.x, v.y) < (b.D.rayon + BOSS.contact + 30) ** 2) {
        att.touche = true;
        outils.blesser(A.degats * b.m, b.objet);
        hote.impact(v.x, v.y, 'projectile');
      }
      if (reste <= pas) { b.vx = 0; b.vy = 0; for (const m of att.marques) m.feu = 0.01; finir(b); }
    }
  }

  // Le rayon suit le vaisseau, sans dépasser balayage rad/s : en se déplaçant de côté, on le
  // distance (au boost sans peine) ; immobile, il finit par vous trouver.
  function suivreRayon(b, att, dt, v, k) {
    const A = att.A;
    const vise = Math.atan2(v.y - b.y, v.x - b.x);
    let proche = null, ecart = Infinity;
    for (const m of att.marques) {
      const e = Math.atan2(Math.sin(vise - m.angle), Math.cos(vise - m.angle));
      if (Math.abs(e) < Math.abs(ecart)) { ecart = e; proche = m; }
    }
    if (!proche) return;
    const pas = Math.max(-A.balayage * k * dt, Math.min(A.balayage * k * dt, ecart));
    for (const m of att.marques) m.angle += pas;
  }

  function renforts(b, A) {
    const vivants = outils.ennemis.filter((e) => e.id.startsWith(`w${b.i}.`)).length;
    const n = Math.min(A.n, (A.max ?? 6) - vivants);
    if (n <= 0) return;
    const k = b.nRenfort++;
    for (let j = 0; j < n; j++) {
      const ang = b.alea() * Math.PI * 2;
      const r = b.D.rayon + 50;
      outils.creerEnnemi(A.ennemi, `w${b.i}.${k}.${j}`, b.x + Math.cos(ang) * r, b.y + Math.sin(ang) * r, b.x, b.y, { groupe: `w${b.i}.${k}`, agressif: true });
    }
  }

  // --- Phases, dégâts, mort ------------------------------------------------------------
  function majPhase(b, annoncer = true) {
    const P = b.D.phases;
    let change = false;
    while (b.phase + 1 < P.length && b.pv / b.pvMax <= P[b.phase + 1].seuil) { b.phase++; change = true; }
    if (!change || !annoncer) return;
    b.transition = BOSS.transition; b.seq = 0; b.tAtt = Math.max(b.tAtt, BOSS.transition);
    if (b.att) { b.alerte = null; b.att = null; }
    effacerMarques(b);
    hote.boss?.('phase', b);
  }

  function frapper(o, n) {
    const b = o.boss;
    if (!b || b.etat === 'mort') return 0;
    if (b.etat === 'repos') engager(b);
    const f = n * (b.expose > 0 ? BOSS.bonusExpose : 1);
    b.pv -= f; b.tFlash = 0.08;
    o.pv = Math.max(0, b.pv);
    if (b.pv <= 0) { mourir(b); return f; }
    majPhase(b);
    return f;
  }

  function mourir(b) {
    b.pv = 0; b.etat = 'mort'; b.att = null; b.alerte = null; b.expose = 0; b.tMort = 0;
    b.objet.pv = 0; b.objet.etat = 'repos';
    outils.morts.add(b.id);
    effacerMarques(b);
    for (const p of projectiles) if (p.actif && p.boss === b) { p.actif = false; p.att.enVol--; p.att.resolue = true; }
    for (let k = outils.ennemis.length - 1; k >= 0; k--) {
      const e = outils.ennemis[k];
      if (e && e.id.startsWith(`w${b.i}.`)) outils.tuer(e, true);
    }
    if (actif === b) actif = null;
    // Butin (cargaison de l'expédition), tiré de la graine.
    const a = creerAlea(deriver(outils.g.graine, 4490, b.i));
    const res = {};
    for (const [k, [mn, mx]] of Object.entries(b.D.butin)) res[k] = Math.max(1, Math.round((mn + Math.floor(a() * (mx - mn + 1))) * hote.multiplicateurButin()));
    const texte = hote.butin(res, b.objet);
    b.objet.x = b.x; b.objet.y = b.y;
    hote.exploser({ x: b.x, y: b.y, h: 8, s: 30, d: 0, ph: 0 }, texte, 'nid');
    if (b.type === 'nidmere') outils.affaiblir(ETEINTE.force);
    hote.boss?.('vaincu', b, { butin: texte });
  }

  function engager(b, reprise = false) {
    if (b.etat !== 'repos') return;
    b.etat = 'combat'; b.objet.etat = 'agressif';
    b.m = 1 + BOSS.degatsParMenace * (outils.menace() - 1);
    b.tAtt = reprise ? BOSS.repriseAttaque : BOSS.premiereAttaque;
    b.tRepli = 0; b.seq = 0;
    actif = b;
    hote.boss?.('engage', b);
  }
  function replier(b) {
    b.etat = 'repos'; b.objet.etat = 'repos';
    b.att = null; b.alerte = null; b.expose = 0;
    effacerMarques(b);
    if (actif === b) actif = null;
    hote.boss?.('repli', b);
  }

  // --- Une image -----------------------------------------------------------------------
  function deplacer(b, dt, v, voulu) {
    const P = b.D.phases[b.phase];
    const vit = P.vitesse || b.D.vitesse || 0;
    let tx = b.hx, ty = b.hy;
    if (voulu) {
      // Garde sa distance au vaisseau et tourne autour, sans quitter son territoire.
      const dx = v.x - b.x, dy = v.y - b.y, d = Math.hypot(dx, dy) || 1;
      const sens = d > b.D.distance + 80 ? 1 : d < b.D.distance - 80 ? -1 : 0;
      tx = b.x + (dx / d) * sens * 200 - (dy / d) * 120 * b.sens;
      ty = b.y + (dy / d) * sens * 200 + (dx / d) * 120 * b.sens;
      const dh = Math.hypot(tx - b.hx, ty - b.hy);
      if (dh > BOSS.poursuite) { tx = b.hx + ((tx - b.hx) / dh) * BOSS.poursuite; ty = b.hy + ((ty - b.hy) / dh) * BOSS.poursuite; }
    }
    const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
    const cible = d < 30 ? 0 : vit * (voulu ? 1 : 0.6);
    const ux = d ? dx / d : 0, uy = d ? dy / d : 0;
    const k = Math.min(1, dt * 1.8);
    b.vx += (ux * cible - b.vx) * k; b.vy += (uy * cible - b.vy) * k;
    b.x += b.vx * dt; b.y += b.vy * dt;
  }

  function maj(dt, v, actifs) {
    for (const b of liste) {
      if (b.etat === 'mort') { b.tMort += dt; continue; }
      b.tFlash -= dt;
      b.voile = Math.max(0, b.voile - dt * 1.6);
      const dBord = Math.hypot(v.x - b.x, v.y - b.y) - b.D.rayon;
      if (b.etat === 'repos') {
        if (b.D.mobile) deplacer(b, dt, v, false);
        b.angle += dt * 0.05;
        // Le panneau ne s'ouvre qu'une fois, quand l'hôte a pu le montrer (point identifié, pas de fenêtre).
        if (actifs && dBord < BOSS.approche && !b.vu && hote.boss?.('approche', b) !== false) b.vu = true;
        if (actifs && dBord < (b.repriseCombat ? BOSS.repli : BOSS.engagement)) { engager(b, b.reprise); b.reprise = false; }
        if (actifs) b.repriseCombat = false;
      } else {
        // Combat.
        b.tRepli = !actifs || dBord > BOSS.repli ? b.tRepli + dt : 0;
        if (b.tRepli > 1) { replier(b); continue; }
        b.expose = Math.max(0, b.expose - dt);
        b.transition = Math.max(0, b.transition - dt);
        b.etourdi = Math.max(0, b.etourdi - dt);
        const charge = b.att?.A.type === 'charge' && b.att.etape === 'actif';
        const immobile = charge || b.etourdi > 0 || (b.att && b.att.etape === 'alerte' && (b.att.A.type === 'charge' || b.att.A.type === 'rayon'));
        if (b.D.mobile && !immobile) deplacer(b, dt, v, true);
        else if (!charge) { b.vx *= 1 - Math.min(1, dt * 4); b.vy *= 1 - Math.min(1, dt * 4); }
        // Cap : vers le vaisseau (lentement pour les grands), ou vers sa course.
        if (b.D.mobile) {
          const vise = charge ? Math.atan2(b.vy, b.vx) : Math.atan2(v.y - b.y, v.x - b.x);
          let da = vise - b.angle; da = Math.atan2(Math.sin(da), Math.cos(da));
          b.angle += da * Math.min(1, dt * (charge ? 8 : 1.2));
        } else b.angle += dt * (b.type === 'croiseur' ? 0.035 : 0.05);
        if (b.att) majAttaque(b, dt, v);
        else if (b.etourdi <= 0 && b.transition <= 0) {
          b.tAtt -= dt;
          if (b.tAtt <= 0 && actifs) {
            const P = b.D.phases[b.phase];
            commencer(b, P.attaques[b.seq % P.attaques.length], v);
            b.seq++;
          }
        }
        if (b.etat === 'combat') actif = b;
      }
      // Le vaisseau ne traverse pas le boss.
      const R = b.D.rayon + BOSS.contact, dx = v.x - b.x, dy = v.y - b.y, d = Math.hypot(dx, dy);
      if (d < R) {
        const ux = d > 0.01 ? dx / d : 1, uy = d > 0.01 ? dy / d : 0;
        v.x = b.x + ux * R; v.y = b.y + uy * R;
        const vr = v.vx * ux + v.vy * uy;
        if (vr < 0) { v.vx -= vr * ux; v.vy -= vr * uy; }
      }
      // Point visé : le bord tourné vers le vaisseau.
      const dd = Math.hypot(v.x - b.x, v.y - b.y) || 1;
      b.objet.x = b.x + ((v.x - b.x) / dd) * b.D.rayon * 0.72;
      b.objet.y = b.y + ((v.y - b.y) / dd) * b.D.rayon * 0.72;
    }
    for (const m of marques) {
      if (!m.actif || m.feu <= 0) continue;
      if (m.att && m.boss?.att === m.att && m.forme !== 'disque') continue; // encore en cours
      m.feu -= dt;
      if (m.feu <= 0) m.actif = false;
    }
    majProjectiles(dt, v, actifs);
    if (actif && actif.etat !== 'combat') actif = null;
  }

  // Cible du tir automatique : le boss engagé, s'il est à portée (point du bord).
  function cible(v, portee) {
    const b = actif;
    if (!b || b.etat !== 'combat') return null;
    return d2(b.objet.x, b.objet.y, v.x, v.y) < portee * portee ? b.objet : null;
  }

  return {
    get liste() { return liste; },
    get actif() { return actif; },
    get eteinte() { return liste.some((b) => b.type === 'nidmere' && b.etat === 'mort'); },
    projectiles, marques,
    charger, exporter, maj, cible, frapper,
    vivant: (o) => Boolean(o?.boss && o.boss.etat !== 'mort'),
    engager(i, reprise = false) { const b = liste.find((x) => x.i === i); if (b) engager(b, reprise); return Boolean(b); },
    // Abattu ailleurs (à la tourelle, src/poste.js) : mêmes suites.
    abattre(i) { const b = liste.find((x) => x.i === i); if (b && b.etat !== 'mort') mourir(b); },
    etat(i) {
      const b = liste.find((x) => x.i === i);
      return b ? { type: b.type, pv: b.pv, pvMax: b.pvMax, phase: b.phase, phases: b.D.phases.length, etat: b.etat, expose: b.expose, x: b.x, y: b.y, rayon: b.D.rayon } : null;
    },
    // Essais : abattre un boss, le blesser, lui faire changer de phase.
    essai: {
      blesser(i, n) { const b = liste.find((x) => x.i === i); if (b) frapper(b.objet, n); },
      abattre(i) { const b = liste.find((x) => x.i === i); if (b && b.etat !== 'mort') frapper(b.objet, b.pv + 1e6); },
      exposer(i, s) { const b = liste.find((x) => x.i === i); if (b) b.expose = s; },
    },
  };
}
