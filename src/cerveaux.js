// Ce que font les créatures en direct : elles entendent, voient, traquent, annoncent leur coup et
// frappent. Module pur (aucun affichage), partagé par src/visiereDirect.js et l'essai d'équilibre
// (tests/combat-direct.mjs). Chiffres : data/combatDirect.js.
//
// const C = creerCerveaux({ R, lab, portes, obstacles, alea, hote, effet }) : effet, ce que l'épave change (data/destins.js)
//   C.adopter(m) donne à la créature m ({ type, zone, state, pos: {x, z}, e }) son état m.ia ;
//   C.maj(dt, H, mobs) : H = { x, z, allure (0 immobile, 1 marche), doux, lampe, dx, dz (regard), intouchable } ;
//   C.bruit(x, z, portee, mobs) ; C.eveiller(m, delai) ; C.blesser(m, endroit, base) -> { n, membre, critique } ;
//   C.deuil(m, mobs) ; C.aveugler(x, z, mobs) ; C.leurrer(x, z) ; C.voit(a, b) ; C.contenir(p, avant, r).
// hote : { eveil(m), son(nom, m), frappe(m), tir(m, touche), porte(cle, casse), gaine(m, quand), calme(m) }.
// m.ia.mode : 'dort' 'sursaut' 'traque' 'tourne' 'prepare' 'attaque' 'repos' 'titube' 'aveugle'
//   'ecart' 'feinte' 'crie' 'fuit' 'cherche' 'cogne' 'gaine' 'surgit'. m.ia.t : depuis quand ; m.ia.k : avancement du geste (0 à 1).

import { DIRS, cleArete } from './visiereNiveau.js';
import { CREATURES, SENS, ENSEMBLE, ENDROITS, OUTILS, VIE } from '../data/combatDirect.js';

const CASE = 4;
const cle = (v) => Math.round(v / CASE);

export function creerCerveaux({ R, lab, portes, obstacles = [], postes = [], alea = Math.random, hote = {}, effet = {} }) {
  const dire = (nom, ...a) => hote[nom]?.(...a);
  const entre = ([a, b]) => a + (b - a) * alea();
  let leurre = null, dernierCoup = 0, horloge = 0;
  const fermee = (D) => D.verrou || (D.shut && !D.casse);
  const fermees = () => new Set(Object.keys(portes).filter((k) => portes[k].shut && !portes[k].casse));

  // Garder un corps dans les pièces : murs, cadres de porte, meubles. p est corrigé sur place.
  function contenir(p, avant, r) {
    let cx = cle(avant.x), cz = cle(avant.z);
    for (const o of obstacles) {
      if (o.h && (o.h.hidden || (o.h.done && o.h.o && !o.h.o.visible))) continue;
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + r * 0.7;
      if (d < m) { const k = d > 0.01 ? m / d : 0; p.x = k ? o.x + dx * k : o.x + m; p.z = k ? o.z + dz * k : o.z; }
    }
    for (let d = 0; d < 4; d++) {
      const [dx, dz] = DIRS[d], e = R.arete(cx, cz, cx + dx, cz + dz); if (e === 'ouvert') continue;
      const mx = cx * CASE, mz = cz * CASE, vers = dx ? (p.x - mx) * dx : (p.z - mz) * dz;
      if (CASE / 2 - vers >= r + 0.12) continue;
      const lat = dx ? p.z - mz : p.x - mx, D = e === 'porte' ? portes[cleArete(cx, cz, cx + dx, cz + dz)] : null;
      if (D && !fermee(D) && Math.abs(lat) < 0.75) { const l = Math.max(-0.42, Math.min(0.42, lat)); if (dx) p.z = mz + l; else p.x = mx + l; continue; }
      const v = CASE / 2 - r - 0.12; if (dx) p.x = mx + dx * v; else p.z = mz + dz * v;
    }
    return p;
  }

  // Ligne de vue sur le plan : on suit le trait, chaque passage d'une case à l'autre doit être ouvert.
  function voit(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2)); let cx = cle(a.x), cz = cle(a.z);
    for (let i = 1; i <= n; i++) {
      const x = a.x + dx * i / n, z = a.z + dz * i / n, nx = cle(x), nz = cle(z); if (nx === cx && nz === cz) continue;
      const pas = nx !== cx && nz !== cz ? [[nx, cz], [nx, nz]] : [[nx, nz]];
      for (const [px, pz] of pas) {
        const e = R.arete(cx, cz, px, pz); if (e === 'mur') return false;
        if (e === 'porte') { const D = portes[cleArete(cx, cz, px, pz)]; if (fermee(D) || (D.open ?? 1) < 0.5) return false; if (Math.abs(px !== cx ? z - cz * CASE : x - cx * CASE) > 0.75) return false; }
        cx = px; cz = pz;
      }
    }
    return true;
  }

  function adopter(m) {
    m.ia = { mode: 'dort', t: 0, k: 0, eveil: 0, vx: 0, vz: 0, allure: 0, cap: 0, sens: alea() < 0.5 ? -1 : 1, orbite: 4, attente: alea() * 0.6, vu: null, silence: 0, pattes: 0, jambes: 0, bras: 0, canons: 2, chemin: null, recalc: 0, cache: 0, visee: null, bloque: 0, vise: 0, reposEcart: 1, reposCharge: entre(VIE.charge.repos) * 0.5, charge: 0, rage: 0, elan: 0, fui: false, pause: alea() * 3, rode: m.type !== 'carcasse' && alea() < VIE.rodent };
    a0(m);
    return m;
  }
  const a0 = (m) => { m.ia.cap = m.ia.rode ? alea() * 6.28 : 0; };
  const passer = (m, mode) => { m.ia.mode = mode; m.ia.t = 0; m.ia.k = 0; };
  function eveiller(m, delai = 0) {
    const a = m.ia; if (a.mode !== 'dort' || m.state === 'mort') return;
    a.eveil = 1; a.delai = delai; m.state = 'combat'; passer(m, 'sursaut'); a.duree = delai + (m.type === 'carcasse' ? 1.1 : 0.55);
  }
  // Un bruit : il réveille ceux qui dorment à portée, et dit aux autres où chercher.
  function bruit(x, z, portee, mobs) {
    for (const m of mobs) {
      if (m.state === 'mort') continue;
      const c = R.chemin(cle(m.pos.x), cle(m.pos.z), cle(x), cle(z), { fermees: fermees() }), d = c ? Math.max(Math.hypot(m.pos.x - x, m.pos.z - z), (c.length - 2) * CASE) : 99;
      if (d > portee) continue;
      if (m.ia.mode === 'dort') { m.ia.eveil += (1 - d / portee) * 1.4 + 0.25; if (m.ia.eveil >= 1) reveillerSalle(m, mobs); } else { m.ia.vu = { x, z }; m.ia.silence = 0; }
    }
  }
  function reveillerSalle(m, mobs) {
    if (m.ia.mode !== 'dort') return;
    eveiller(m); dire('eveil', m);
    let i = 1; for (const o of mobs) if (o !== m && o.state === 'dort' && o.zone === m.zone) eveiller(o, SENS.voisin * i++ * (0.6 + alea() * 0.7));
  }

  function dormir(m, dt, H, mobs) {
    const a = m.ia, d = Math.hypot(m.pos.x - H.x, m.pos.z - H.z); let plus = 0;
    if (d < SENS.porteePas && (d < 2 || voit(m.pos, H))) {
      plus += (H.doux ? SENS.doux : SENS.pas) * (effet.pas ?? 1) * H.allure * (1 - Math.max(0, d - 1.5) / SENS.porteePas);
      if (d < 1.1) plus += 0.35;
    }
    if (H.lampe && d < SENS.porteeLampe && ((m.pos.x - H.x) * H.dx + (m.pos.z - H.z) * H.dz) / (d || 1) > 0.94 && voit(m.pos, H)) plus += SENS.lampe * (1 - d / SENS.porteeLampe) * (H.doux ? 0.6 : 1);
    if (a.rode) { const c = d > 0.1 ? ((H.x - m.pos.x) * Math.sin(a.cap) + (H.z - m.pos.z) * Math.cos(a.cap)) / d : 1; plus *= c > 0.2 ? 1.25 : 0.65; roder(m, dt, mobs); } // dans son dos, on passe mieux
    a.eveil = Math.max(0, a.eveil + (plus > 0 ? plus : -SENS.redescend) * dt);
    if (a.eveil >= 1) reveillerSalle(m, mobs);
  }

  // Pas encore réveillée : elle a de quoi faire. Elle va à une caisse, une console, s'y affaire un moment, flaire, et passe à la
  // suivante. Un bruit la fait lever la tête. postes : [{ x, z, tx, tz, zone }], où se tenir et ce qu'on regarde de là.
  function roder(m, dt, mobs) {
    const a = m.ia, O = VIE.ouvrage; a.travail = 0; if (a.eveil > 0.3) { bouger(m, dt, true); a.pause = Math.max(a.pause, 0.5); return; }
    if (a.ouvrage > 0) {
      a.ouvrage -= dt; a.travail = 1; viser(m, a.poste.tx, a.poste.tz, dt, 4); bouger(m, dt, true); a.bruit -= dt; if (a.bruit <= 0) { a.bruit = entre(O.bruit); dire('son', 'ouvrage', m); }
      if (a.ouvrage <= 0) { a.fini = a.poste; a.poste = null; a.pause = entre(VIE.pause) * 0.5; } return;
    }
    if (a.pause > 0) { a.pause -= dt; bouger(m, dt, true); if (a.pause <= 0) {
      a.trajet = 0; const la = lab(m.x, m.z), libres = postes.filter((p) => p.zone === la && p !== a.fini && !mobs.some((o) => o !== m && o.state !== 'mort' && o.ia?.poste === p)); a.poste = libres.length && alea() < O.chance ? libres[Math.floor(alea() * libres.length)] : null; if (a.poste) { a.but = { x: a.poste.x, z: a.poste.z }; return; }
      const ici = lab(m.x, m.z), l = [[m.x, m.z], ...DIRS.map(([dx, dz]) => [m.x + dx, m.z + dz]).filter(([x, z]) => lab(x, z) === ici && R.arete(m.x, m.z, x, z) === 'ouvert')], [x, z] = l[Math.floor(alea() * l.length)]; a.but = { x: x * CASE + (alea() - 0.5) * 2.2, z: z * CASE + (alea() - 0.5) * 2.2 }; a.trajet = 0; } return; }
    a.trajet += dt; if (a.poste && Math.hypot(a.but.x - m.pos.x, a.but.z - m.pos.z) < 0.35) { a.ouvrage = entre(O.duree); a.bruit = 0.4; a.bloque = 0; return; }
    if (!a.but || a.trajet > (a.poste ? O.trajet : 6) || a.bloque > 0.5 || Math.hypot(a.but.x - m.pos.x, a.but.z - m.pos.z) < 0.3) { a.fini = a.poste; a.poste = null; a.pause = entre(VIE.pause); a.bloque = 0; return; }
    aller(m, a.but, CREATURES[m.type].vitesse * VIE.allure, dt, mobs, true); viser(m, m.pos.x + a.vx, m.pos.z + a.vz, dt, 4); bouger(m, dt);
  }
  // L'une d'elles vient de tomber : la plus proche crie, les autres s'écartent, toutes pressent le pas.
  function deuil(mort, mobs) {
    let crie = false; const l = mobs.filter((o) => o !== mort && o.state === 'combat' && Math.hypot(o.pos.x - mort.pos.x, o.pos.z - mort.pos.z) < VIE.porteeCri).sort((a, b) => Math.hypot(a.pos.x - mort.pos.x, a.pos.z - mort.pos.z) - Math.hypot(b.pos.x - mort.pos.x, b.pos.z - mort.pos.z));
    for (const o of l) { o.ia.rage = VIE.rage; if (!['traque', 'tourne'].includes(o.ia.mode)) continue; if (!crie && o.type !== 'sentinelle') { crie = true; o.ia.delaiCri = 0.25; } else sauter(o, 0.8); }
  }
  // Un bond de côté, net, puis elle reprend. Jamais en arrière.
  function sauter(m, force = 1) { const a = m.ia, h = a.vu; if (!h || a.pattes >= 2) return; const dx = h.x - m.pos.x, dz = h.z - m.pos.z, n = Math.hypot(dx, dz) || 1; if (alea() < 0.5) a.sens *= -1; const v = VIE.ecart.vitesse * force * (m.type === 'sentinelle' ? 0.75 : 1); a.vx = (-dz * a.sens + dx * 0.2) / n * v; a.vz = (dx * a.sens + dz * 0.2) / n * v; a.reposEcart = entre(VIE.ecart.repos); passer(m, 'ecart'); dire('son', 'ecart', m); }

  // Personne ne reste collé à la visière : hors du bond lui-même, un corps garde sa distance.
  function ecarter(m, dt, H) {
    const a = m.ia; if (a.mode === 'gaine' || a.mode === 'surgit' || (a.mode === 'attaque' && !a.fait)) return;
    const dx = m.pos.x - H.x, dz = m.pos.z - H.z, d = Math.hypot(dx, dz), min = CREATURES[m.type].distanceMin; if (d >= min) return;
    const av = { x: m.pos.x, z: m.pos.z }, k = Math.min(min - d, dt * 7) / (d || 1); m.pos.x += (d ? dx : Math.sin(a.cap + Math.PI)) * k; m.pos.z += (d ? dz : Math.cos(a.cap + Math.PI)) * k; contenir(m.pos, av, CREATURES[m.type].rayon); m.x = cle(m.pos.x); m.z = cle(m.pos.z);
  }

  // Avancer vers un point : tout droit s'il est en vue, sinon de case en case. Renvoie la porte
  // fermée qui barre le passage, le cas échéant.
  function aller(m, but, v, dt, mobs, direct) {
    const a = m.ia, C = CREATURES[m.type]; let tx = but.x, tz = but.z, barre = null;
    if (!direct) {
      a.recalc -= dt;
      const x = cle(m.pos.x), z = cle(m.pos.z), bx = cle(but.x), bz = cle(but.z);
      if (a.recalc <= 0 || a.depuis !== `${x},${z}`) {
        a.recalc = 0.35; a.depuis = `${x},${z}`;
        a.chemin = R.chemin(x, z, bx, bz, { fermees: fermees() }) || R.chemin(x, z, bx, bz) || null;
      }
      const suite = a.chemin?.[1]; if (!a.chemin) return 'perdu';
      if (suite) {
        const dx = suite[0] - x, dz = suite[1] - z, D = R.arete(x, z, ...suite) === 'porte' ? portes[cleArete(x, z, ...suite)] : null;
        const lat = dx ? m.pos.z - z * CASE : m.pos.x - x * CASE, pres = D && Math.abs(lat) > 0.4;
        const l = CASE / 2 + (pres ? -0.75 : 0.7); tx = x * CASE + dx * l; tz = z * CASE + dz * l;
        if (D && fermee(D)) { tx = x * CASE + dx * 1.35; tz = z * CASE + dz * 1.35; if (Math.hypot(tx - m.pos.x, tz - m.pos.z) < 0.35) barre = cleArete(x, z, ...suite); }
      }
    }
    let dx = tx - m.pos.x, dz = tz - m.pos.z; const d = Math.hypot(dx, dz);
    if (d < 0.08) { a.vx *= 0.8; a.vz *= 0.8; return barre; }
    dx /= d; dz /= d;
    for (const o of mobs) { if (o === m || o.state !== 'combat' || o.ia.mode === 'gaine') continue; const ex = m.pos.x - o.pos.x, ez = m.pos.z - o.pos.z, e = Math.hypot(ex, ez), r = C.rayon + CREATURES[o.type].rayon + 0.25; if (e < r && e > 0.01) { dx += ex / e * (1 - e / r) * 1.6; dz += ez / e * (1 - e / r) * 1.6; } }
    if (a.bloque > 0.5) { const s = dx; dx = -dz * a.sens; dz = s * a.sens; if (a.bloque > 1) { a.bloque = 0; a.sens *= -1; } }
    const n = Math.hypot(dx, dz) || 1, k = 1 - Math.exp(-dt * 8); a.vx += (dx / n * v - a.vx) * k; a.vz += (dz / n * v - a.vz) * k;
    return barre;
  }
  function bouger(m, dt, freine) {
    const a = m.ia, C = CREATURES[m.type]; if (freine) { const k = Math.exp(-dt * 9); a.vx *= k; a.vz *= k; }
    const avant = { x: m.pos.x, z: m.pos.z }, l = Math.hypot(a.vx, a.vz) * dt, pas = Math.max(1, Math.ceil(l / 0.15));
    for (let i = 0; i < pas; i++) { const av = { x: m.pos.x, z: m.pos.z }; m.pos.x += a.vx * dt / pas; m.pos.z += a.vz * dt / pas; contenir(m.pos, av, C.rayon); if (lab(cle(m.pos.x), cle(m.pos.z)) === '.') { m.pos.x = av.x; m.pos.z = av.z; } }
    const fait = Math.hypot(m.pos.x - avant.x, m.pos.z - avant.z); a.allure += (fait / Math.max(dt, 1e-4) - a.allure) * Math.min(1, dt * 10);
    a.bloque = l > 0.004 && fait < l * 0.25 ? a.bloque + dt : Math.max(0, a.bloque - dt * 2);
    m.x = cle(m.pos.x); m.z = cle(m.pos.z);
  }
  const viser = (m, x, z, dt, v = 7) => { const c = Math.atan2(x - m.pos.x, z - m.pos.z), e = Math.atan2(Math.sin(c - m.ia.cap), Math.cos(c - m.ia.cap)); m.ia.cap += e * Math.min(1, dt * v); return Math.abs(e); };
  const vitesse = (m) => { const a = m.ia, C = CREATURES[m.type]; let v = C.vitesse; if (m.type === 'carcasse' && m.e.pv < m.e.pvMax * C.seuilRage) v = C.enrage; if ((m.type === 'rejeton' && a.pattes >= C.pattes) || a.jambes) v *= C.boite; else if (a.pattes) v *= 0.8; if (a.rage > 0) v *= VIE.enrage; if (a.charge > 0) v = Math.max(v, C.boite && a.jambes ? v : VIE.charge.vitesse); return v * (a.saccade ?? 1) * (effet.vitesse ?? 1); };
  // Elles n'avancent pas à vitesse constante : l'insecte file puis se fige, la Carcasse tire sa jambe.
  function cadencer(m, dt) { const a = m.ia; a.elan -= dt; if (a.elan <= 0) { const stop = m.type === 'rejeton' && !a.stop && alea() < 0.45; a.stop = stop; a.elan = stop ? 0.12 + alea() * 0.22 : 0.45 + alea() * 0.8; a.but0 = stop ? 0.12 : m.type === 'rejeton' ? 1.05 + alea() * 0.35 : m.type === 'sentinelle' ? 0.6 + alea() * 1.1 : 1; } a.saccade = m.type === 'carcasse' && !a.jambes && !(a.charge > 0) ? 1 + Math.sin(horloge * 5 + a.orbite * 9) * 0.45 : a.but0; }

  function penser(m, dt, H, mobs) {
    const a = m.ia, C = CREATURES[m.type], d = Math.hypot(m.pos.x - H.x, m.pos.z - H.z), vue = d < 26 && voit(m.pos, H); a.t += dt; a.vue = vue; a.d = d;
    if (vue || (d < 7 && H.allure > 0.3 && !H.doux)) { a.vu = { x: H.x, z: H.z }; a.silence = 0; } else a.silence += dt;
    a.reposEcart -= dt; a.reposCharge -= dt; if (a.charge > 0) a.charge -= dt; if (a.rage > 0) a.rage -= dt; cadencer(m, dt);
    const tire = leurre && a.mode !== 'attaque' && a.mode !== 'prepare' && Math.hypot(leurre.x - m.pos.x, leurre.z - m.pos.z) < 22 && d > 1.6;

    if (a.mode === 'sursaut') { a.k = Math.max(0, (a.t - a.delai) / (a.duree - a.delai)); if (a.t >= a.delai && !a.crie) { a.crie = true; dire('son', 'eveil', m); } viser(m, H.x, H.z, dt, 5); bouger(m, dt, true); if (a.t >= a.duree) { a.vu ||= { x: H.x, z: H.z }; a.silence = 0; passer(m, 'traque'); } return; }
    if (a.mode === 'titube') { a.k = a.t / ENSEMBLE.dureeTitube; bouger(m, dt, true); if (a.k >= 1) passer(m, 'traque'); return; }
    if (a.mode === 'aveugle') { a.cap += Math.sin(a.t * 5 + a.attente * 9) * dt * 4; a.vx = Math.sin(a.cap) * 0.5; a.vz = Math.cos(a.cap) * 0.5; bouger(m, dt); if (a.t >= a.duree) passer(m, 'traque'); return; }
    if (a.mode === 'ecart') { a.k = Math.min(1, a.t / VIE.ecart.duree); viser(m, H.x, H.z, dt, 6); bouger(m, dt); if (a.k >= 1) { a.vx *= 0.3; a.vz *= 0.3; passer(m, 'traque'); } return; }
    if (a.mode === 'feinte') { a.k = Math.min(1, a.t / VIE.dureeFeinte); viser(m, H.x, H.z, dt, 9); bouger(m, dt, true); if (a.k >= 1) { a.attente = 0.15 + alea() * 0.4; sauter(m, 0.9); if (a.mode === 'feinte') passer(m, 'traque'); } return; }
    if (a.mode === 'crie') { a.k = Math.min(1, a.t / VIE.cri); viser(m, H.x, H.z, dt, 5); bouger(m, dt, true); if (a.k >= 1) { a.attente = Math.min(a.attente, 0.3); passer(m, 'traque'); } return; }
    if (a.mode === 'fuit') { // blessé, il file hors de vue et disparaît dans les gaines ; acculé, il se retourne
      a.k = Math.min(1, a.t / VIE.fuite.duree); if (!vue && a.t > 0.3) { partirGaine(m); return; } if (a.k >= 1 || a.bloque > 0.4) { a.bloque = 0; a.attente = 0.2; passer(m, 'traque'); return; }
      if (!a.abri || a.t < dt * 1.5) { a.abri = null; let mieux = -9; for (const [dx, dz] of DIRS) for (const n of [1, 2]) { const x = m.x + dx * n, z = m.z + dz * n; if (lab(x, z) === '.' || !R.chemin(m.x, m.z, x, z, { fermees: fermees() })) continue; const p = { x: x * CASE, z: z * CASE }, s = (voit(p, H) ? 0 : 6) + Math.hypot(p.x - H.x, p.z - H.z) * 0.5 - n; if (s > mieux) { mieux = s; a.abri = p; } } if (!a.abri) { passer(m, 'traque'); return; } }
      aller(m, a.abri, C.vitesse * 1.25, dt, mobs, false); viser(m, m.pos.x + a.vx, m.pos.z + a.vz, dt, 10); bouger(m, dt); return;
    }
    if (a.mode === 'gaine') { gaine(m, dt, H); return; }
    if (a.mode === 'surgit') { a.k = Math.min(1, a.t / 0.45); if (a.k >= 1) { dire('son', 'chute', m); passer(m, 'repos'); a.duree = 0.7; } return; }
    if (a.mode === 'repos') { a.k = a.t / a.duree; if (m.type !== 'sentinelle') viser(m, H.x, H.z, dt, 3.5); bouger(m, dt, true); if (a.k >= 1) { a.attente = 0.4 + alea() * 1.1; a.orbite = C.orbite ? entre(C.orbite) : 4; if (alea() < 0.4) a.sens *= -1; passer(m, 'traque'); } return; }
    if (a.mode === 'prepare') { preparer(m, dt, H, d, vue); return; }
    if (a.mode === 'attaque') { attaquer(m, dt, H, d, vue); return; }

    a.attente -= dt;
    if (tire) { const b = aller(m, leurre, vitesse(m), dt, mobs, voit(m.pos, leurre)); viser(m, leurre.x, leurre.z, dt); if (Math.hypot(leurre.x - m.pos.x, leurre.z - m.pos.z) < 1) { a.vx = a.vz = 0; } if (b && b !== 'perdu') cogner(m, b, dt); bouger(m, dt); return; }
    if (a.silence > SENS.oubli) { chercher(m, dt, mobs); return; }

    if (a.delaiCri > 0 && (a.delaiCri -= dt) <= 0) { passer(m, 'crie'); dire('son', 'cri', m); return; }
    if (a.touche) { a.touche = false; if (m.type === 'rejeton' && !a.fui && !a.pattes && m.e.pv < m.e.pvMax * VIE.fuite.seuil) { a.fui = true; if (alea() < VIE.fuite.chance) { passer(m, 'fuit'); return; } } }
    // On lui tire dessus : il saute de côté, une fois, puis il lui faut du temps avant de recommencer.
    if (m.type !== 'carcasse' && H.feu && vue && a.reposEcart <= 0 && d > 2 && ((m.pos.x - H.x) * H.dx + (m.pos.z - H.z) * H.dz) / (d || 1) > 0.97) { if (alea() < VIE.ecart.chance * (H.calme ? 0.4 : 1)) { sauter(m); if (a.mode === 'ecart') return; } else a.reposEcart = 0.5; }
    if (m.type === 'carcasse' && vue && !a.jambes && a.reposCharge <= 0 && d > VIE.charge.des && d < 9) { a.reposCharge = entre(VIE.charge.repos); a.charge = VIE.charge.duree; dire('son', 'charge', m); }

    // Collé à vos pieds, il n'y reste pas : un bond de côté, et s'il est coincé, il mord d'où il est.
    if (C.serre) { a.serre = vue && d < C.elan[0] ? (a.serre || 0) + dt : 0; if (a.serre > C.serre[0] && !a.ote) { a.ote = true; sauter(m, 0.9); if (a.mode === 'ecart') return; } if (!a.serre) a.ote = false; }
    const colle = C.serre && a.serre > C.serre[1];

    // Le coup : en vue, à la bonne distance, et pas plus de deux à la fois.
    const prets = mobs.filter((o) => o !== m && o.state === 'combat' && (o.ia.mode === 'prepare' || o.ia.mode === 'attaque')).length;
    if (vue && a.attente <= 0 && (d >= C.elan[0] || colle) && d <= C.elan[1] && prets < ENSEMBLE.attaquants && horloge - dernierCoup > ENSEMBLE.ecart && (m.type !== 'sentinelle' || a.canons > 0)) { if (m.type === 'rejeton' && !a.feinte && alea() < VIE.feinte) { a.feinte = true; passer(m, 'feinte'); return; } a.feinte = false; a.charge = 0; dernierCoup = horloge; passer(m, 'prepare'); a.visee = { x: H.x, z: H.z }; dire('son', 'prepare', m); return; }

    const v = vitesse(m), but = a.vu || H;
    if (vue && m.type === 'rejeton' && d < C.orbite[1] + 0.6) {
      // Il tourne autour de vous, au bord de la lumière, et ne recule jamais sans raison.
      a.mode = 'tourne'; if (a.bloque > 0.35) { a.sens *= -1; a.bloque = 0; } const p = orbite(m, H, a.orbite, 0.55);
      aller(m, p, Math.min(v, C.tourne), dt, mobs, true); viser(m, m.pos.x + a.vx * 0.35 + (H.x - m.pos.x) * 0.25, m.pos.z + a.vz * 0.35 + (H.z - m.pos.z) * 0.25, dt, 9); bouger(m, dt);
    } else if (vue && m.type === 'sentinelle' && d < C.distance[1]) {
      a.mode = 'tourne'; if (a.bloque > 0.4) { a.sens *= -1; a.bloque = 0; }
      aller(m, orbite(m, H, Math.max(C.distance[0], Math.min(C.distance[1], d)), 0.4), C.tourne * (a.saccade ?? 1) * (a.canons < 2 ? 0.7 : 1), dt, mobs, true); viser(m, H.x, H.z, dt); bouger(m, dt);
    } else {
      a.mode = 'traque'; const b = aller(m, but, v, dt, mobs, vue); if (b === 'perdu') a.silence = 99; else if (b) { cogner(m, b, dt); bouger(m, dt, true); return; }
      if (m.type === 'carcasse' && vue && d < 1.3) { a.vx = a.vz = 0; }
      viser(m, vue ? H.x : m.pos.x + a.vx, vue ? H.z : m.pos.z + a.vz, dt); bouger(m, dt);
      if (!vue && a.silence < 1 && Math.hypot(but.x - m.pos.x, but.z - m.pos.z) < 0.6) a.silence = 1;
      // Porte fermée ou couloir trop long : un Rejeton passe par le plafond.
      if (m.type === 'rejeton' && !vue) { a.cache += dt; if (a.cache > ENSEMBLE.gaine.attente && !a.pattes) partirGaine(m); } else a.cache = 0;
    }
  }

  // Le prochain point du cercle autour de vous : dans la même salle et en vue. Derrière un mur ou dans un cadre de porte, elle repart dans l'autre sens, ou serre le cercle ; sans ça elle y restait à hésiter.
  function orbite(m, H, rayon, pas) {
    const a = m.ia, an = Math.atan2(m.pos.x - H.x, m.pos.z - H.z), salle = lab(cle(H.x), cle(H.z)); let vu = null;
    for (const r of [rayon, rayon * 0.72, rayon * 0.5]) for (const s of [a.sens, -a.sens]) { const p = { x: H.x + Math.sin(an + s * pas) * r, z: H.z + Math.cos(an + s * pas) * r, s }; if (!voit(p, H)) continue; if (lab(cle(p.x), cle(p.z)) === salle) { a.sens = s; return p; } vu ||= p; }
    if (vu) { a.sens = vu.s; return vu; } return { x: H.x, z: H.z };
  }

  function preparer(m, dt, H, d, vue) {
    const a = m.ia, C = CREATURES[m.type]; a.k = Math.min(1, a.t / C.prepare);
    if (m.type === 'sentinelle') { if (a.t < C.prepare - C.fige) { a.visee = { x: H.x, z: H.z }; if (!vue) { a.attente = 0.8; passer(m, 'traque'); return; } } viser(m, a.visee.x, a.visee.z, dt, 9); } else { viser(m, H.x, H.z, dt, a.k < 0.75 ? 9 : 1.5); if (a.k < 0.8) a.visee = { x: H.x, z: H.z }; }
    if (C.glisse && a.t < C.prepare - C.fige && d > 1) { if (a.bloque > 0.3) { a.sens *= -1; a.bloque = 0; } const f = 1 - Math.exp(-dt * 6), dx = (H.x - m.pos.x) / d, dz = (H.z - m.pos.z) / d; a.vx += (-dz * a.sens * C.glisse - a.vx) * f; a.vz += (dx * a.sens * C.glisse - a.vz) * f; bouger(m, dt); } else bouger(m, dt, true);
    if (a.k < 1) return;
    a.fait = false; passer(m, 'attaque'); dire('son', 'attaque', m);
    if (m.type === 'rejeton') { const dx = a.visee.x - m.pos.x, dz = a.visee.z - m.pos.z, n = Math.hypot(dx, dz) || 1, v = C.vitesseBond * (a.pattes >= C.pattes ? 0.6 : 1); a.vx = dx / n * v; a.vz = dz / n * v; a.cap = Math.atan2(dx, dz); }
  }
  function attaquer(m, dt, H, d) {
    const a = m.ia, C = CREATURES[m.type], duree = C.bond || C.frappe; a.k = Math.min(1, a.t / duree);
    if (m.type === 'rejeton') { bouger(m, dt); if (!a.fait && Math.hypot(m.pos.x - H.x, m.pos.z - H.z) < C.touche) { a.fait = true; if (!H.intouchable) { a.vx *= -0.6; a.vz *= -0.6; dire('frappe', m); } } } else {
      bouger(m, dt, true);
      if (!a.fait && a.k > 0.5) {
        a.fait = true;
        if (m.type === 'carcasse') { const e = Math.atan2(H.x - m.pos.x, H.z - m.pos.z) - a.cap; if (d < C.touche && Math.cos(e) > 0.3 && !H.intouchable && voit(m.pos, H)) dire('frappe', m); else dire('son', 'rate', m); }
        else { const vx = a.visee.x - m.pos.x, vz = a.visee.z - m.pos.z, n = Math.hypot(vx, vz) || 1, ecart = Math.abs((H.x - m.pos.x) * vz - (H.z - m.pos.z) * vx) / n, touche = ecart < C.touche && !H.intouchable && voit(m.pos, H); dire('tir', m, touche); if (touche) dire('frappe', m); }
      }
    }
    if (a.k >= 1) { a.duree = C.repos * (m.type === 'sentinelle' && a.canons < 2 ? 1.6 : 1); passer(m, 'repos'); if (m.type === 'sentinelle') { a.reposEcart = 0; sauter(m, 1.15); a.attente = a.duree + 0.3; } }
  }
  function cogner(m, k, dt) {
    const a = m.ia, D = portes[k]; a.mode = 'cogne'; a.coupT = (a.coupT ?? 0) - dt; a.vx = a.vz = 0; viser(m, D.mid ? D.mid.x : m.pos.x, D.mid ? D.mid.z : m.pos.z, dt);
    if (m.type === 'rejeton') { a.cache += dt; if (a.cache > ENSEMBLE.gaine.attente * 0.6 && !a.pattes) { partirGaine(m); return; } }
    if (a.coupT > 0) return; a.coupT = ENSEMBLE.cogne * (0.8 + alea() * 0.4); a.frappe = 0.3;
    D.tient = (D.tient ?? ENSEMBLE.porte) - (m.type === 'carcasse' ? 1.5 : 0.6); if (D.tient <= 0) { D.casse = true; D.shut = false; } dire('porte', k, D.casse, m);
  }
  function chercher(m, dt, mobs) {
    const a = m.ia; if (a.mode !== 'cherche') { a.mode = 'cherche'; a.t = 0; a.but = null; }
    if (a.t > SENS.rendort) { a.crie = false; a.eveil = 0.4; m.state = 'dort'; m.zone = lab(m.x, m.z); passer(m, 'dort'); a.vx = a.vz = a.allure = 0; dire('calme', m); return; }
    if (!a.but || Math.hypot(a.but.x - m.pos.x, a.but.z - m.pos.z) < 0.8 || a.bloque > 0.8) { a.but = { x: m.x * CASE + (alea() - 0.5) * 2.4, z: m.z * CASE + (alea() - 0.5) * 2.4 }; const o = DIRS.filter(([dx, dz]) => R.arete(m.x, m.z, m.x + dx, m.z + dz) === 'ouvert'); if (o.length && alea() < 0.7) { const [dx, dz] = o[Math.floor(alea() * o.length)]; a.but.x += dx * CASE; a.but.z += dz * CASE; } a.bloque = 0; }
    aller(m, a.but, vitesse(m) * 0.45, dt, mobs, false); viser(m, m.pos.x + a.vx, m.pos.z + a.vz, dt, 4); bouger(m, dt);
  }
  // Les gaines : il disparaît, on l'entend courir, le plafond tremble, puis il tombe derrière vous.
  function partirGaine(m) { const a = m.ia; a.cache = 0; a.duree = entre(ENSEMBLE.gaine.trajet); a.annonce = false; a.vx = a.vz = a.allure = 0; passer(m, 'gaine'); dire('gaine', m, 'part'); }
  function gaine(m, dt, H) {
    const a = m.ia;
    if (a.t >= a.duree - ENSEMBLE.gaine.annonce && !a.annonce) {
      a.annonce = true; const cx = cle(H.x), cz = cle(H.z), l = [[cx, cz], ...DIRS.map(([dx, dz]) => [cx + dx, cz + dz]).filter(([x, z]) => R.arete(cx, cz, x, z) === 'ouvert')];
      // Le plus loin de votre regard, à trois mètres ou un peu plus.
      let mieux = null, n = -9; for (const [x, z] of l) for (const [ox, oz] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) { const p = { x: x * CASE + ox, z: z * CASE + oz }, d = Math.hypot(p.x - H.x, p.z - H.z); if (d < 1.7 || d > 5.5 || !voit(p, H)) continue; const s = -((p.x - H.x) * H.dx + (p.z - H.z) * H.dz) / d - Math.abs(d - 3) * 0.25 + alea() * 0.3; if (s > n) { n = s; mieux = p; } }
      if (!mieux) { a.annonce = false; a.duree = a.t + 1.5; return; }
      contenir(mieux, { ...mieux }, CREATURES.rejeton.rayon); m.pos.x = mieux.x; m.pos.z = mieux.z; m.x = cle(mieux.x); m.z = cle(mieux.z); dire('gaine', m, 'annonce');
    }
    if (a.t >= a.duree) { a.cap = Math.atan2(H.x - m.pos.x, H.z - m.pos.z); a.vu = { x: H.x, z: H.z }; a.silence = 0; passer(m, 'surgit'); dire('gaine', m, 'tombe'); }
  }

  // Un tir dans un endroit précis : dégâts, membre perdu, chancellement.
  function blesser(m, endroit, base) {
    const a = m.ia, n = base * (ENDROITS[endroit] ?? 1), critique = endroit === 'tete'; let membre = null;
    a.touche = true; a.usure ||= {}; const u = a.usure[endroit] = (a.usure[endroit] || 0) + n;
    if (endroit === 'patte') { membre = 'patte'; a.pattes++; a.usure.patte = 0; }
    if (endroit === 'jambes' && !a.jambes && u >= m.e.pvMax * 0.28) { membre = 'jambes'; a.jambes = 1; }
    if (endroit === 'bras' && a.bras < 2 && u >= m.e.pvMax * 0.2) { membre = 'bras'; a.bras++; a.usure.bras = 0; }
    if (endroit === 'canon' && a.canons > 0 && u >= m.e.pvMax * 0.28) { membre = 'canon'; a.canons--; a.usure.canon = 0; }
    a.vu ||= null; if (a.mode === 'cherche') a.silence = 0;
    const part = n / m.e.pvMax; a.choc = (a.choc || 0) + part;
    if (membre || a.choc >= ENSEMBLE.titube) { a.choc = 0; if (!['gaine', 'surgit', 'sursaut', 'dort'].includes(a.mode) && !(a.mode === 'attaque' && m.type === 'rejeton')) passer(m, 'titube'); }
    return { n, membre, critique };
  }
  const degats = (m) => CREATURES[m.type].coup * (m.type === 'carcasse' ? 1 - m.ia.bras * 0.35 : 1);

  // Deux corps ne se traversent pas : ils se poussent, le plus lourd cède le moins.
  function separer(dt, mobs) {
    const la = mobs.filter((m) => m.state === 'combat' && m.ia.mode !== 'gaine' && m.ia.mode !== 'surgit'), poids = (m) => (m.type === 'carcasse' ? 3 : 1);
    for (let i = 0; i < la.length; i++) for (let j = i + 1; j < la.length; j++) {
      const a = la[i], b = la[j], r = (CREATURES[a.type].rayon + CREATURES[b.type].rayon) * ENSEMBLE.place; let x = b.pos.x - a.pos.x, z = b.pos.z - a.pos.z, d = Math.hypot(x, z); if (d >= r) continue;
      if (d < 0.02) { x = Math.sin(a.n * 2.4); z = Math.cos(a.n * 2.4); pousser(a, b, x, z, r, dt, poids); } else pousser(a, b, x / d, z / d, r - d, dt, poids);
    }
  }
  function pousser(a, b, x, z, e, dt, poids) {
    const k = e * Math.min(1, dt * 14), pa = poids(b) / (poids(a) + poids(b));
    for (const [m, q] of [[a, -k * pa], [b, k * (1 - pa)]]) { const av = { x: m.pos.x, z: m.pos.z }; m.pos.x += x * q; m.pos.z += z * q; contenir(m.pos, av, CREATURES[m.type].rayon); if (lab(cle(m.pos.x), cle(m.pos.z)) === '.') { m.pos.x = av.x; m.pos.z = av.z; } m.x = cle(m.pos.x); m.z = cle(m.pos.z); }
  }
  function maj(dt, H, mobs) {
    horloge += dt; if (leurre && (leurre.t -= dt) <= 0) leurre = null;
    for (const m of mobs) { if (m.state === 'mort') continue; if (m.ia.choc) m.ia.choc = Math.max(0, m.ia.choc - dt * 0.5); if (m.ia.frappe > 0) m.ia.frappe -= dt; if (m.state === 'dort') { dormir(m, dt, H, mobs); if (m.ia.rode) ecarter(m, dt, H); } else { penser(m, dt, H, mobs); ecarter(m, dt, H); } }
    separer(dt, mobs);
  }
  return {
    adopter, maj, bruit, eveiller, reveillerSalle, deuil, blesser, degats, vitesse, voit, contenir, fermee,
    aveugler(x, z, mobs) { let n = 0; for (const m of mobs) if (m.state === 'combat' && m.ia.mode !== 'gaine' && Math.hypot(m.pos.x - x, m.pos.z - z) < OUTILS.fusee.rayon && voit({ x, z }, m.pos)) { m.ia.duree = OUTILS.fusee.duree * (0.85 + alea() * 0.3); passer(m, 'aveugle'); n++; } return n; },
    leurrer(x, z) { leurre = { x, z, t: OUTILS.leurre.duree }; }, get leurre() { return leurre; },
  };
}
