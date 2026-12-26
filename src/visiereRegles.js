// Règles de la vue visière : déplacements et combat à temps figé. Module pur, partagé par le
// rendu (src/visiere.js) et par l'essai d'équilibre (tests/visiere-jeu.mjs).
//
// const R = creerRegles(niveau) :
//   R.arete(x, z, x2, z2) -> 'mur' | 'ouvert' | 'porte' ; R.portes (état : verrou, casse) ;
//   R.chemin(x, z, tx, tz, { fermees, verrous }) -> liste de cases ou null (fermees : clés des
//     portes fermées pendant le combat ; verrous: true pour les ignorer) ;
//   R.simuler(c) -> ce que donnerait le plan c.plan : { px, pz, fermees, pv, aveugles, leurre,
//     morts, pa, fusees, leurres, recule, sortie, intentions, degats }.
// c (combat) : { heros: [x, z], mobs: [{ id, type, x, z, pv }], plan, fermees, aveugles, pa,
//   fusees, leurres, leurre (déjà posé ce tour) et recule (déjà fait), tir (dégâts d'un tir), degats(type), resiste: { cle: tours } }.
// Actions du plan : { t: 'tir', m, cost } 'porte' { k } 'recul' { x, z } 'fusee' 'leurre'
//   { x, z } 'purge' 'arc' 'sas'.
// Intentions : { m, path, atk, loin, bang (clé de porte), txt, lost }.

import { DIRS, cleArete } from './visiereNiveau.js';
import { COMBAT } from '../data/visiere.js';

export function creerRegles(N) {
  const { lab, portes } = N;
  const arete = (x, z, x2, z2) => {
    const l = lab(x2, z2);
    if (l === '.') return 'mur';
    if (l === lab(x, z)) return 'ouvert';
    return portes[cleArete(x, z, x2, z2)] ? 'porte' : 'mur';
  };
  function chemin(x, z, tx, tz, { fermees = null, verrous = false } = {}) {
    const avant = new Map([[`${x},${z}`, null]]), file = [[x, z]];
    while (file.length) {
      const [cx, cz] = file.shift();
      if (cx === tx && cz === tz) break;
      for (const [dx, dz] of DIRS) {
        const nx = cx + dx, nz = cz + dz, k = `${nx},${nz}`;
        if (avant.has(k)) continue;
        const e = arete(cx, cz, nx, nz);
        if (e === 'mur') continue;
        if (e === 'porte') {
          const kp = cleArete(cx, cz, nx, nz), D = portes[kp];
          if (D.verrou && !verrous) continue;
          if (fermees?.has(kp) && !D.casse) continue;
        }
        avant.set(k, [cx, cz]); file.push([nx, nz]);
      }
    }
    if (!avant.has(`${tx},${tz}`)) return null;
    const p = [];
    for (let c = [tx, tz]; c; c = avant.get(`${c[0]},${c[1]}`)) p.unshift(c);
    return p;
  }

  function intention(m, c, st) {
    const I = { m, path: [[m.x, m.z]], atk: false, loin: false, bang: null, txt: '', lost: false };
    if (st.aveugles.has(m.id)) { I.txt = 'aveuglé · ne fait rien ce tour'; return I; }
    const v = COMBAT.vitesse[m.type], portee = COMBAT.porteeEnnemi[m.type] || 0, o = { fermees: st.fermees };
    let cible = [st.px, st.pz], leurre = false;
    if (st.leurre) {
      const dl = chemin(m.x, m.z, ...st.leurre, o), dh = chemin(m.x, m.z, st.px, st.pz, o);
      if (dl && !(dh && dh.length <= 1)) { cible = st.leurre; leurre = true; }
    }
    const p = chemin(m.x, m.z, ...cible, o);
    if (p && p.length <= COMBAT.oubli) {
      const dist = p.length - 1;
      if (leurre) { I.path = p.slice(0, Math.min(v, dist) + 1); I.txt = 'suit le bruit du leurre'; return I; }
      if (portee && dist <= portee) { I.atk = I.loin = true; I.txt = 'te tire dessus'; return I; }
      const pas = Math.min(v, dist);
      I.path = p.slice(0, pas + 1);
      if (!portee && dist === pas) { I.atk = true; I.txt = pas ? 'fonce sur toi et frappe' : 'te frappe'; } else I.txt = `avance de ${pas} case${pas > 1 ? 's' : ''}`;
      return I;
    }
    const q = chemin(m.x, m.z, ...cible);
    if (q && q.length <= COMBAT.oubli) {
      let i = 0;
      while (i < q.length - 1 && i < v) {
        const kp = cleArete(...q[i], ...q[i + 1]);
        if (arete(...q[i], ...q[i + 1]) === 'porte' && st.fermees.has(kp) && !portes[kp].casse) { I.bang = kp; break; }
        i++;
      }
      I.path = q.slice(0, i + 1);
      I.txt = I.bang ? `cogne contre la porte${(c.resiste[I.bang] ?? COMBAT.porteTient) <= 1 ? ' · elle va céder' : ' · elle tient encore un tour'}` : `contourne · avance de ${i} case${i > 1 ? 's' : ''}`;
      return I;
    }
    I.lost = true; I.txt = 'a perdu ta trace';
    return I;
  }

  function simuler(c) {
    const st = {
      px: c.heros[0], pz: c.heros[1], fermees: new Set(c.fermees), aveugles: new Set(c.aveugles), pv: {}, morts: new Set(),
      leurre: c.leurre || null, pa: c.pa, fusees: c.fusees, leurres: c.leurres, recule: Boolean(c.recule), sortie: false,
    };
    for (const m of c.mobs) st.pv[m.id] = m.pv;
    const toucher = (m, n) => { st.pv[m.id] -= n; if (st.pv[m.id] <= 0) st.morts.add(m.id); };
    for (const a of c.plan) {
      st.pa -= a.cost;
      if (a.t === 'tir') toucher(c.mobs.find((m) => m.id === a.m), c.tir);
      if (a.t === 'porte') st.fermees.add(a.k);
      if (a.t === 'recul') { st.px = a.x; st.pz = a.z; st.recule = true; }
      if (a.t === 'fusee') { st.fusees--; for (const m of c.mobs) if (Math.abs(m.x - st.px) + Math.abs(m.z - st.pz) <= 2) st.aveugles.add(m.id); }
      if (a.t === 'leurre') { st.leurres--; st.leurre = [a.x, a.z]; }
      if (a.t === 'purge') for (const m of c.mobs) if (lab(m.x, m.z) === N.purge) toucher(m, 1e9);
      if (a.t === 'arc') for (const m of c.mobs) if (lab(m.x, m.z) === a.zone) toucher(m, c.tir * COMBAT.arc);
      if (a.t === 'sas') st.sortie = true;
    }
    st.intentions = c.mobs.filter((m) => !st.morts.has(m.id)).map((m) => intention(m, c, st));
    // Pas plus de deux à la fois : les autres se gênent dans le passage.
    let n = 0;
    st.degats = 0;
    for (const I of st.intentions) {
      if (!I.atk) continue;
      if (n >= COMBAT.attaquants) {
        I.atk = I.loin = false; I.txt = 'attend son tour';
        const [x, z] = I.path.at(-1);
        if (I.path.length > 1 && x === st.px && z === st.pz) I.path = I.path.slice(0, -1);
        continue;
      }
      n++;
      I.degats = c.degats(I.m.type);
      I.txt += ` · −${I.degats}`;
      st.degats += I.degats;
    }
    return st;
  }

  const tirable = (m, st) => { if (st.morts.has(m.id)) return false; const p = chemin(st.px, st.pz, m.x, m.z, { fermees: st.fermees }); return Boolean(p && p.length - 1 <= COMBAT.portee); };
  const portePrete = (k, st) => {
    const D = portes[k];
    if (D.verrou || D.casse || st.fermees.has(k)) return false;
    return [D.a, D.b].some(([x, z]) => { const p = chemin(st.px, st.pz, x, z, { fermees: st.fermees }); return p && p.length - 1 <= 1; });
  };
  const reculs = (c, st) => (st.recule ? [] : DIRS.map(([dx, dz]) => [st.px + dx, st.pz + dz]).filter(([x, z]) => {
    const p = chemin(st.px, st.pz, x, z, { fermees: st.fermees });
    return p && p.length === 2 && !c.mobs.some((m) => !st.morts.has(m.id) && m.x === x && m.z === z);
  }));
  const semes = (c) => c.mobs.every((m) => { const p = chemin(m.x, m.z, ...c.heros); return !p || p.length > COMBAT.oubli; });

  return { arete, portes, chemin, simuler, tirable, portePrete, reculs, semes };
}
