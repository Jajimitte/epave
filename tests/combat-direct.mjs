// Combat en direct, sans navigateur : node tests/combat-direct.mjs
// 1. Les corps : jamais hors des pièces, jamais au travers d'un mur ou d'une porte fermée.
// 2. L'équilibre : trois joueurs simulés (calme, moyen, vif) nettoient des épaves entières.
// 3. Chaque créature annonce son coup ; se tenir tranquille et marcher doucement ne réveille pas.
import { genererEpave } from '../src/abordageGen.js';
import { creerNiveau, DIRS, cleArete } from '../src/visiereNiveau.js';
import { creerRegles } from '../src/visiereRegles.js';
import { creerAbordage } from '../src/abordage.js';
import { creerCerveaux } from '../src/cerveaux.js';
import { creerAlea } from '../src/alea.js';
import { danger } from '../src/profondeur.js';
import { ENNEMIS_ABORDAGE } from '../data/ennemisAbordage.js';
import { ARME, CREATURES, SOUFFLE, CALME, CORPS } from '../data/combatDirect.js';

let echecs = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
const DT = 0.05, stat = { hors: 0, murs: 0, coups: 0, sansAnnonce: 0, gaines: 0, portes: 0, modes: {} };
const JOUEURS = {
  calme: { reaction: 0.75, precision: 0.5, tete: 0.1, cadence: 0.6, esquive: 0.25, calme: true, doux: true },
  moyen: { reaction: 0.45, precision: 0.6, tete: 0.18, cadence: 0.36, esquive: 0.45, doux: false },
  vif: { reaction: 0.28, precision: 0.75, tete: 0.35, cadence: 0.25, esquive: 0.75, doux: true },
};
function epave(graine, prof, J, stats) {
  const al = creerAlea(graine * 31 + 7), ep = genererEpave(graine, prof), hote = { journal() {}, chiffre() {}, tir() {}, mort() {}, entree() {}, ouvert() {}, chute() {}, sas() {}, changement() {} };
  const ab = creerAbordage({ epave: ep, etat: {}, persistant: { c: 15 }, stats, menace: danger(prof).force * 1.05, hote });
  const N = creerNiveau(ep, ab.ennemis), R = creerRegles(N), h = ab.heros; for (const k in N.portes) { N.portes[k].verrou = false; const D = N.portes[k]; D.mid ||= { x: (D.a[0] + D.b[0]) * 2, z: (D.a[1] + D.b[1]) * 2 }; }
  const annonces = new Map(); let coupsRecus = 0;
  const C = creerCerveaux({ R, lab: N.lab, portes: N.portes, alea: al, hote: {
    son(n, m) { if (n === 'prepare') annonces.set(m, t); },
    frappe(m) { stat.coups++; coupsRecus++; if (!(t - (annonces.get(m) ?? -9) < 3)) stat.sansAnnonce++; ab.main.subir(ENNEMIS_ABORDAGE[m.type].degats * C.degats(m) * (J.calme ? CALME.degats : 1), null); },
    gaine(m, q) { if (q === 'tombe') stat.gaines++; }, porte() { stat.portes++; },
  } });
  const neuf = (r) => C.adopter({ e: r.e, id: r.e.id, type: r.e.type, zone: r.zone, x: r.x, z: r.z, state: 'dort', pos: { x: r.x * 4 + r.ox, z: r.z * 4 + r.oz } });
  const mobs = N.mobs.map(neuf), renforts = N.renforts.slice(); let t = 0, stim = 2, combats = 0;
  const H = { x: 0, z: 0, allure: 1, doux: J.doux, lampe: true, dx: 0, dz: 1, intouchable: false }; let balles = 0, caisses = ep.objets?.length ?? 0, chargeur = ARME.chargeur, tir = 0, tInv = 0, tEsq = 0, vuDepuis = new Map(), rech = 0;
  for (const zo of Object.values(N.zones)) {
    if (!mobs.some((m) => m.zone === zo.id && m.state !== 'mort')) continue; if (h.pv <= 0) break; combats++;
    [H.x, H.z] = N.caseDe(zo.seg).map((v) => v * 4);
    for (const m of mobs) if (m.zone === zo.id) m.ia.eveil = J.doux ? 0 : 0.35;
    for (let i = 0; i < 90 / DT && h.pv > 0; i++) {
      const vifs = mobs.filter((m) => m.state === 'combat'), dorment = mobs.filter((m) => m.state === 'dort' && m.zone === zo.id);
      if (!vifs.length && !dorment.length) { const k = renforts.findIndex((r) => r.zone === zo.id); if (k < 0) break; const m = neuf(renforts.splice(k, 1)[0]); mobs.push(m); C.eveiller(m, 0.3); }
      const pret = vifs.find((m) => m.ia.mode === 'prepare' && m.ia.d < 7), km = pret ? (J.calme ? CALME.monde : t % 12 < 5 && J.reaction < 0.5 ? SOUFFLE.monde : 1) : 1, kj = km < 1 ? (J.calme ? CALME.joueur : SOUFFLE.joueur) : 1, dt = DT * km, dj = DT * kj;
      t += dt; tir -= dj; tInv -= dj; tEsq -= dj; rech -= dj; H.intouchable = tInv > 0;
      // Cible : celle qui prépare un coup, sinon la plus proche en vue.
      const vues = [...vifs, ...dorment].filter((m) => m.ia.mode !== 'gaine' && C.voit(H, m.pos)).sort((a, b) => (b.ia.mode === 'prepare') - (a.ia.mode === 'prepare') || Math.hypot(a.pos.x - H.x, a.pos.z - H.z) - Math.hypot(b.pos.x - H.x, b.pos.z - H.z)), c = vues[0];
      for (const m of mobs) if (vues.includes(m)) vuDepuis.set(m, (vuDepuis.get(m) ?? 0) + DT); else vuDepuis.delete(m);
      H.allure = 0;
      if (c) { const d = Math.hypot(c.pos.x - H.x, c.pos.z - H.z) || 1; H.dx = (c.pos.x - H.x) / d; H.dz = (c.pos.z - H.z) / d;
        if (c.type === 'carcasse' && c.state === 'combat' && d < 3.5) { const av = { x: H.x, z: H.z }; H.x -= H.dx * 3 * dj; H.z -= H.dz * 3 * dj; C.contenir(H, av, 0.42); H.allure = 0.7; }
        if (pret && tEsq <= 0 && pret.ia.k > 0.7 && !pret.esquiveTiree) { pret.esquiveTiree = true; if (al() < J.esquive) { tEsq = CORPS.esquive.repos; tInv = 99; pret.esq = true; } }
        if (tir <= 0 && rech <= 0 && vuDepuis.get(c) > J.reaction && !['surgit'].includes(c.ia.mode)) {
          tir = J.cadence; chargeur--; balles++; if (chargeur <= 0) { rech = ARME.recharge; chargeur = ARME.chargeur; }
          C.bruit(H.x, H.z, ARME.bruit, mobs); const p = J.precision + (c.state === 'dort' ? 0.3 : 0) + (J.calme ? 0.12 : 0) - (d > 8 ? 0.15 : 0) - (c.ia.allure > 2 ? 0.2 : 0);
          if (al() < p) { const ou = al() < J.tete + (c.state === 'dort' ? 0.4 : 0) ? 'tete' : al() < 0.25 ? { rejeton: 'patte', carcasse: 'jambes', sentinelle: 'canon' }[c.type] : 'corps', r = C.blesser(c, ou, stats.degats * ARME.force); ab.main.tirer(c.e, r.n); if (c.e.mort) { c.state = 'mort'; C.deuil(c, mobs); } }
        } } else if (dorment.length && !vifs.length) { const m = dorment[0], ch = R.chemin(Math.round(H.x / 4), Math.round(H.z / 4), m.x, m.z); const n = ch?.[1] || [m.x, m.z], d = Math.hypot(n[0] * 4 - H.x, n[1] * 4 - H.z) || 1; H.x += (n[0] * 4 - H.x) / d * 2 * dj; H.z += (n[1] * 4 - H.z) / d * 2 * dj; H.allure = 1; }
      if (tInv > 50 && !vifs.some((m) => m.esq && ['prepare', 'attaque'].includes(m.ia.mode))) tInv = 0;
      for (const m of vifs) if (!['prepare', 'attaque'].includes(m.ia.mode)) { m.esquiveTiree = m.esq = false; }
      const avant = mobs.map((m) => ({ x: m.pos.x, z: m.pos.z, g: m.ia.mode === 'gaine' }));
      H.feu = tir > 0; H.calme = Boolean(J.calme); C.maj(dt, H, mobs); for (const m of mobs) if (m.state !== 'mort') { const k = m.state === 'dort' ? (m.ia.rode && m.ia.allure > 0.3 ? 'rode' : 'dort') : m.ia.mode; stat.modes[k] = (stat.modes[k] || 0) + dt; }
      mobs.forEach((m, k) => { if (m.state === 'mort' || !avant[k]) return; const cx = Math.round(m.pos.x / 4), cz = Math.round(m.pos.z / 4); if (N.lab(cx, cz) === '.') stat.hors++; const ax = Math.round(avant[k].x / 4), az = Math.round(avant[k].z / 4); if (!avant[k].g && m.ia.mode !== 'gaine' && (ax !== cx || az !== cz)) { const libre = (a, b, c, d) => { const e = R.arete(a, b, c, d); return e === 'ouvert' || (e === 'porte' && !C.fermee(N.portes[cleArete(a, b, c, d)])); }; if (!(ax === cx || az === cz ? libre(ax, az, cx, cz) : (libre(ax, az, cx, az) && libre(cx, az, cx, cz)) || (libre(ax, az, ax, cz) && libre(ax, cz, cx, cz)))) stat.murs++; } });
      if (stim && h.pv < h.pvMax * 0.4) { stim--; h.pv = Math.min(h.pvMax, h.pv + 40); }
    }
  }
  return { mort: h.pv <= 0, pv: Math.max(0, h.pv) / h.pvMax, combats, stim: 2 - stim, coups: coupsRecus, t, balles };
}
for (const [nom, J] of Object.entries(JOUEURS)) for (const [prof, stats] of [[1, { pvMax: 100, degats: 10, defense: 0 }], [5, { pvMax: 126, degats: 19, defense: 3 }], [10, { pvMax: 161, degats: 30, defense: 6 }]]) {
  let morts = 0, pv = 0, n = 0, st = 0, co = 0, cb = 0, tt = 0, bl = [];
  for (let g = 1; g <= 40; g++) { const r = epave(g * 7919, prof, J, { batteries: 1, porteeLampe: 8, vitesse: 100, ...stats }); if (!r.combats) continue; n++; morts += r.mort; pv += r.pv; st += r.stim; co += r.coups; cb += r.combats; tt += r.t; bl.push(r.balles); }
  const m = morts / n; console.log(`info ${nom} · profondeur ${prof} : ${Math.round(m * 100)} % de chutes, ${Math.round(pv / n * 100)} % de visière à la fin, ${(st / n).toFixed(1)} stimpak, ${(co / cb).toFixed(1)} coup par combat, ${(tt / cb).toFixed(0)} s ; balles ${bl.sort((a, b) => a - b)[bl.length >> 1]} (pire ${bl.at(-1)})`);
  const max = { calme: 0.12, moyen: 0.3, vif: 0.12 }[nom]; ok(m <= max, `${nom}, profondeur ${prof} : assez de chances (${Math.round(m * 100)} % ≤ ${max * 100} %)`);
}
ok(['rode', 'crie', 'feinte', 'ecart', 'fuit'].every((k) => stat.modes[k] > 5), 'elles rôdent, crient, feintent, s\'écartent et s\'enfuient'); ok(stat.hors === 0, 'aucune créature hors des pièces'); ok(stat.murs === 0, `aucune au travers d'un mur ou d'une porte fermée (${stat.murs})`);
ok(stat.coups > 100 && stat.sansAnnonce === 0, `chaque coup est annoncé (${stat.coups} coups)`); console.log('info temps passé', Object.entries(stat.modes).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')); console.log(`info ${stat.gaines} chutes du plafond, ${stat.portes} coups dans une porte`);
// 4. Une porte fermée tient, puis cède ; un Rejeton privé de chemin passe par le plafond ; on peut les semer.
{
  let tenues = 0, cedees = 0, gaines = 0, chutes = 0, semes = 0, essais = 0; const plans = [255, 391, 833, 918, 1411, 5151, 5253, 5814];
  for (const graine of plans) for (const type of ['carcasse', 'rejeton']) {
    const N = creerNiveau(genererEpave(graine, 3), []), R = creerRegles(N), k = Object.keys(N.portes).find((c) => { const D = N.portes[c]; return !D.verrou && [D.a, D.b].some(([x, z]) => N.lab(x, z)[0] === 'r'); }); if (!k) continue; essais++;
    for (const c in N.portes) { const D = N.portes[c]; D.mid = { x: (D.a[0] + D.b[0]) * 2, z: (D.a[1] + D.b[1]) * 2 }; }
    const D = N.portes[k], [dehors, dedans] = N.lab(...D.a)[0] === 'r' ? [D.b, D.a] : [D.a, D.b]; for (const c in N.portes) N.portes[c].shut = true;
    let cede = 0, part = 0, tombe = 0, t = 0; const C = creerCerveaux({ R, lab: N.lab, portes: N.portes, alea: creerAlea(graine), hote: { porte(c, casse) { if (casse && !cede) cede = t; }, gaine(m, q) { if (q === 'part') part++; if (q === 'tombe') tombe++; } } });
    const m = C.adopter({ e: { pv: 40, pvMax: 40 }, type, zone: 'x', x: dedans[0], z: dedans[1], state: 'dort', pos: { x: dedans[0] * 4, z: dedans[1] * 4 } }), H = { x: dehors[0] * 4, z: dehors[1] * 4, allure: 1, doux: false, lampe: true, dx: 0, dz: 1 };
    C.eveiller(m); for (; t < 30; t += DT) C.maj(DT, H, [m]); if (type === 'carcasse') { if (cede > 1.2) tenues++; if (cede) cedees++; } else { if (part) gaines++; if (tombe) chutes++; }
    if (type === 'carcasse') { H.x = H.z = 9999; H.allure = 0; for (let i = 0; i < 40 / DT && m.state === 'combat'; i++) C.maj(DT, H, [m]); if (m.state === 'dort') semes++; }
  }
  ok(tenues === essais / 2 && cedees === tenues, `une porte fermée retient une Carcasse, puis cède (${tenues}/${essais / 2})`); ok(gaines === essais / 2 && chutes === gaines, `un Rejeton enfermé passe par les gaines et tombe du plafond (${chutes}/${essais / 2})`); ok(semes === essais / 2, `on peut les semer : ils se rendorment (${semes}/${essais / 2})`);
}
// 5. Discrétion : marcher doucement à trois mètres laisse le temps ; courir réveille.
{
  const N = creerNiveau(genererEpave(255, 3), []), R = creerRegles(N), z = Object.values(N.zones).find((v) => v.id[0] === 'r').cases[0], temps = (doux, lampe) => { const C = creerCerveaux({ R, lab: N.lab, portes: N.portes, alea: creerAlea(3) }), m = C.adopter({ e: { pv: 9, pvMax: 9 }, type: 'rejeton', zone: 'x', x: z[0], z: z[1], state: 'dort', pos: { x: z[0] * 4, z: z[1] * 4 } }); let t = 0; for (; t < 60 && m.state === 'dort'; t += DT) C.maj(DT, { x: m.pos.x + 1.8, z: m.pos.z, allure: doux ? 0.45 : 1, doux, lampe, dx: 0, dz: 1 }, [m]); return t; };
  ok(temps(true) >= 15 && temps(false) < 4, `pas doux à deux mètres : ${temps(true).toFixed(0)} s avant qu'elle s'éveille ; pas normaux : ${temps(false).toFixed(1)} s`);
}
// 6. La Sentinelle vole : elle tourne autour de vous, dérive en visant, et se fige juste avant de tirer.
{
  const N = creerNiveau(genererEpave(255, 3), []), R = creerRegles(N), salle = Object.values(N.zones).map((v) => v.cases).sort((a, b) => b.length - a.length)[0], [a, b] = [salle[0], salle.find((c) => Math.hypot(c[0] - salle[0][0], c[1] - salle[0][1]) === 1)];
  const C = creerCerveaux({ R, lab: N.lab, portes: N.portes, alea: creerAlea(5), hote: {} }), m = C.adopter({ e: { pv: 40, pvMax: 40 }, type: 'sentinelle', zone: 'x', x: a[0], z: a[1], state: 'dort', pos: { x: a[0] * 4, z: a[1] * 4 } }), H = { x: b[0] * 4, z: b[1] * 4, allure: 1, doux: false, lampe: true, dx: 0, dz: 1 };
  C.eveiller(m); let l = 0, tirs = 0, figes = 0, av = '', fin = []; for (let t = 0; t < 30; t += 1 / 30) { const x = m.pos.x, z = m.pos.z; C.maj(1 / 30, H, [m]); const d = Math.hypot(m.pos.x - x, m.pos.z - z) * 30; l += d / 30; if (m.ia.mode === 'attaque' && av !== 'attaque') { tirs++; if (fin.slice(-3).every((v) => v < 0.4)) figes++; } if (m.ia.mode === 'prepare') fin.push(d); else fin = []; av = m.ia.mode; }
  ok(l > 30 && tirs >= 4 && figes === tirs, `la Sentinelle vole (${l.toFixed(0)} m en 30 s) et se fige avant chaque tir (${figes}/${tirs})`);
}
// 7. Avant de vous voir, elles ont de quoi faire : chacune à son ouvrage, jamais deux au même, et un bruit les interrompt.
{
  const N = creerNiveau(genererEpave(255, 3), []), R = creerRegles(N), Z = Object.values(N.zones).filter((v) => v.id[0] === 'r').sort((a, b) => b.cases.length - a.cases.length)[0], zone = N.lab(...Z.cases[0]);
  const postes = Z.cases.slice(0, 4).map(([x, z]) => ({ x: x * 4 + 0.9, z: z * 4 + 0.6, tx: x * 4 + 1.8, tz: z * 4 + 1.2, zone })), C = creerCerveaux({ R, lab: N.lab, portes: N.portes, postes, alea: creerAlea(8), hote: { son(n) { if (n === 'ouvrage') bruits++; } } }); let bruits = 0, deux = 0, n = 0, travail = 0, tourne = 0; const lieux = new Set();
  const mobs = ['rejeton', 'rejeton', 'sentinelle'].map((type, i) => { const c = Z.cases[i % Z.cases.length], m = C.adopter({ e: { pv: 9, pvMax: 9 }, type, zone, x: c[0], z: c[1], state: 'dort', pos: { x: c[0] * 4 - 0.8 + i * 0.5, z: c[1] * 4 } }); m.ia.rode = true; return m; }), loin = { x: 900, z: 900, allure: 0, doux: true, lampe: false, dx: 0, dz: 1 };
  for (let t = 0; t < 120; t += 1 / 30) { C.maj(1 / 30, loin, mobs); const l = mobs.filter((m) => m.ia.ouvrage > 0).map((m) => m.ia.poste); n += 3; travail += l.length; if (new Set(l).size < l.length) deux++; for (const m of mobs) if (m.ia.ouvrage > 0) { lieux.add(m.ia.poste); const u = Math.atan2(m.ia.poste.tx - m.pos.x, m.ia.poste.tz - m.pos.z); if (Math.abs(Math.atan2(Math.sin(u - m.ia.cap), Math.cos(u - m.ia.cap))) < 0.6) tourne++; } }
  ok(travail / n > 0.35 && lieux.size >= 3 && bruits > 20, `à l'ouvrage ${Math.round(travail / n * 100)} % du temps, ${lieux.size} endroits, ${bruits} bruits`); ok(!deux, 'jamais deux au même endroit'); ok(tourne / travail > 0.85, `tournées vers ce qu'elles font (${Math.round(tourne / travail * 100)} %)`);
  for (const m of mobs) m.ia.eveil = 0.6; C.maj(1 / 30, loin, mobs); ok(mobs.every((m) => !m.ia.travail), 'un bruit : elles s\'arrêtent et lèvent la tête');
}
process.exit(echecs ? 1 : 0);
