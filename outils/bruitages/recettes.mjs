// Les bruitages du jeu, un par un. Chaque recette rend un son (voir matiere.mjs) ; v est le numéro de la version, r le hasard.
// SONS[nom] = [nombre de versions, recette(v, r)] ; BOUCLES[nom] = [durée, recette(durée totale, r), taux].
// VERSIONS[famille][lettre] : d'autres façons de faire les mêmes sons, à écouter avant de choisir (fabrique.mjs --ecoute).
import * as M from './matiere.mjs';
const { N, courbe, chute, derive, blanc, rose, brun, sinus, bas, haut, bande, fois, mele, sature, renverse, coupe, resonne, tole, barre, corne, contact, frappe, frotte, bulles, salle, detonation, niveau } = M;

// --- Briques communes -----------------------------------------------------------------------------------------
const souffle = (d, r, f1, f2, pts) => fois(bas(haut(rose(d, r), f1), f2), courbe(d, pts));
// Un coup sourd qui a du poids et pas de note : il tombe vite et s'arrête.
const masse = (f, d = 0.5, t60 = 0.32, k = 2.3) => sature(fois(sinus(d, courbe(d, [[0, f * k], [0.03, f * 1.3], [d, f * 0.92]])), chute(d, t60, 0.003)), 1.3);
const clic = (r, f = 2100, t = 0.05, dur = 0.00025) => resonne(contact(dur, r, { rebonds: 1 }), barre(f, t, 5000, r), t * 2.5);
const clac = (r, f = 620, t = 0.12, dur = 0.0005) => mele([[resonne(contact(dur, r), barre(f, t, 2600, r), t * 2.5), 0], [resonne(contact(dur * 1.5, r), tole(f * 0.42, { t60: t * 1.4, mat: 1500, max: 30, r }), t * 2.5), -4]]);
// Des débris qui retombent : beaucoup de petites tôles, de plus en plus espacées.
const debris = (d, combien, r, { f = [300, 1500], t60 = 0.12, debut = 0.05 } = {}) => mele(Array.from({ length: combien }, () => [frappe({ f0: r.e(...f), dur: r.e(0.0002, 0.0008), d: 0.3, t60: r.e(0.4, 1.3) * t60, mat: 3200, max: 24, r }), -r.e(0, 20), debut + (d - debut) * r.u() ** 1.7]));
const roule = (d, r, f1, f2, t60) => fois(bas(brun(d, r), courbe(d, [[0, f1], [d, f2]])), chute(d, t60, 0.01)); // ce qui roule après une explosion
const acier = (x, r, part = 0.22, rt = 0.55, clair = 4600) => salle(x, { rt, part, clair, r });
const casque = (x, r, part = 0.3) => salle(x, { rt: 0.09, part, clair: 2600, murs: [0.0006, 0.0011, 0.0017], r });
// Un grincement de coque : ça accroche longtemps, ça lâche, c'est toute la paroi qui parle.
function grince(d, r, { taux = [[0, 9], [0.4, 30], [1, 7]], f0 = 58, allonge = 2.6, t60 = 0.5, mat = 900, env = [[0, 0], [0.2, 1], [0.7, 0.6], [1, 0]] } = {}) {
  const T = (l) => l.map(([t, v]) => [t * d, v]), x = frotte(d, courbe(d, T(taux)), r, { jeu: 0.5, dent: 0.0022, force: courbe(d, T(env)) });
  return resonne(x, tole(f0, { allonge, t60, mat, max: 46, haut: 3200, r }), d + 0.4);
}
// Un verrou, une gâche, un vérin : ce qui fait qu'une porte est une porte.
const verrou = (r, k = 1) => mele([[clac(r, 420 * k, 0.16, 0.0007), 0], [clac(r, 760 * k, 0.09), -6, 0.045], [masse(70, 0.2, 0.12), -3]]);
const verin = (d, r, f = [500, 1900]) => mele([[fois(bande(blanc(d, r), courbe(d, [[0, f[0]], [d * 0.3, f[1]], [d, f[0] * 1.2]]), 0.9), courbe(d, [[0, 0], [0.03, 1], [d * 0.7, 0.55], [d, 0]])), 0], [fois(resonne(frotte(d, 74, r, { jeu: 0.2 }), barre(210, 0.05, 900, r), d), courbe(d, [[0, 0], [0.04, 1], [d * 0.85, 0.8], [d, 0]])), -9]]);

// --- Feu ------------------------------------------------------------------------------------------------------
// Une arme : la détonation, la mécanique qui claque derrière, et la pièce qui répond.
function arme(v, r, { grave = 62, air = 0.045, clair = 7000, meca = 900, poids = -9, rt = 0.45, part = 0.2, d = 0.4, corps = 150 }) {
  const k = 1 + (v % 4 - 1.5) * 0.025; return acier(sature(mele([[detonation({ d, air, clair, grave: grave * k, r }), 0], [resonne(contact(0.0009, r), tole(corps * k, { t60: 0.16, mat: 1700, r }), 0.3), -11, 0.002], [clac(r, meca * k, 0.05), -15, 0.055 + 0.006 * r.u()], [clac(r, meca * 1.5 * k, 0.04), -19, 0.095 + 0.01 * r.u()], [masse(grave * 0.8, 0.3, 0.16), poids]]), 1.7), r, part, rt);
}
function explose(r, { d = 2.4, grave = 38, clair = 4200, n = 22, t60 = 1.4, coup = 0 } = {}) {
  return acier(sature(mele([[detonation({ d: 0.7, onde: 0.0022, air: 0.16, clair, grave: grave * 1.3, r }), coup], [masse(grave, 1.1, 0.75, 3.2), -1], [roule(d, r, clair * 0.5, 130, t60), -4, 0.02], [debris(d * 0.8, n, r, { f: [140, 1100] }), -14, 0.1]]), 1.9), r, 0.25, 1.1, 2600);
}

// --- Vaisseau : trois façons de faire un propulseur ------------------------------------------------------------
// A, la masse : on est assis sur la poussée, tout vient par la coque, grave et immobile.
// B, la turbine : un régime qu'on entend, tenu, avec l'air qui passe autour.
// C, la tuyère : plus large, plus brut, la flamme crépite au loin derrière la cloison.
const coqueTient = (d, r, f0, k) => resonne(fois(rose(d, r), k), tole(f0, { allonge: 2.2, t60: 0.5, mat: 700, max: 26, haut: 1500, r }), d); // la cloison qui vibre, sans à-coups
const regime = (d, f, r, l) => mele(l.map(([k, a, det = 1.0012]) => [mele([[sinus(d, f * k, r.u() * 6), 0], [sinus(d, f * k * det, r.u() * 6), -5]]), a]));
export const MOTEUR = {
  A: {
    repos: (d, r) => mele([[bas(haut(brun(d, r), 30), 120), -1], [regime(d, 48, r, [[1, 0], [2, -7], [3, -15], [5, -24]]), -5], [coqueTient(d, r, 46, 1), -11], [bas(haut(rose(d, r), 250), 700), -23]]),
    poussee: (d, r) => mele([[bas(haut(brun(d, r), 34), 210), 0], [bas(haut(rose(d, r), 120), 900), -9], [coqueTient(d, r, 62, 1), -8], [bas(haut(rose(d, r), 900), 3800), -27]]),
    boost: (v, r) => mele([[masse(44, 0.7, 0.5, 2.6), 0], [clac(r, 330, 0.16, 0.0009), -9], [fois(bas(haut(brun(1.5, r), 34), courbe(1.5, [[0, 260], [0.12, 1500], [0.5, 800], [1.5, 220]])), courbe(1.5, [[0, 0.01], [0.09, 1], [0.5, 0.6], [1.5, 0.004]])), -1, 0.03], [coqueTient(1.2, r, 54, 0.9), -18, 0.03]]),
  },
  B: {
    repos: (d, r) => mele([[regime(d, 92, r, [[1, -2], [2, -5], [4.02, -15], [7.03, -20]]), -5], [bas(haut(brun(d, r), 40), 180), -2], [bas(haut(rose(d, r), 500), 1500), -19]]),
    poussee: (d, r) => mele([[bas(haut(rose(d, r), 90), 1100), -2], [bas(haut(brun(d, r), 40), 170), -1], [regime(d, 171, r, [[1, 0], [2.01, -6], [3.98, -12], [6.05, -19]]), -10], [bas(haut(rose(d, r), 1500), 4200), -22]]),
    boost: (v, r) => { const d = 1.6, f = courbe(d, [[0, 120], [0.5, 232], [d, 190]]), e = courbe(d, [[0, 0.01], [0.25, 1], [0.8, 0.7], [d, 0.004]]); return mele([[fois(mele([[sinus(d, f), 0], [sinus(d, fois(f, 2.01)), -6], [sinus(d, fois(f, 3.98)), -13]]), e), -5], [fois(bas(haut(rose(d, r), 80), courbe(d, [[0, 400], [0.3, 2600], [d, 500]])), e), 0], [masse(50, 0.5, 0.35), -5]]); },
  },
  C: {
    repos: (d, r) => mele([[bas(haut(brun(d, r), 28), 260), 0], [coqueTient(d, r, 74, 1), -10], [bas(haut(rose(d, r), 300), 1200), -17]]),
    poussee: (d, r) => { const c = new Float64Array(N(d)); for (let i = 0; i < c.length; i++) if (r.u() < 420 / M.SR) { const a = r.u() ** 3; for (let k = 0; k < 60 && i + k < c.length; k++) c[i + k] += a * (1 - k / 22) * Math.exp(-k / 14); } return mele([[bas(haut(brun(d, r), 30), 420), 0], [bas(haut(rose(d, r), 200), 2400), -7], [bas(haut(c, 200), 3200), -11], [coqueTient(d, r, 70, 1), -10]]); },
    boost: (v, r) => mele([[detonation({ d: 0.6, onde: 0.003, air: 0.14, clair: 2600, grave: 40, r }), 0], [fois(bas(haut(rose(1.6, r), 60), courbe(1.6, [[0, 3200], [0.4, 1900], [1.6, 300]])), courbe(1.6, [[0, 0.02], [0.05, 1], [0.6, 0.5], [1.6, 0.004]])), -2, 0.02], [debris(0.6, 6, r, { f: [200, 600] }), -20]]),
  },
};

// --- Hyperespace : la charge, le départ, l'arrivée ------------------------------------------------------------
// A, le verrou : des contacteurs qui s'enclenchent de plus en plus vite, un blanc, puis le coup.
// B, l'aspiration : l'air se retire de la pièce, plus rien, et ça part sans prévenir.
// C, la catapulte : un volant d'inertie qui monte en tours, le crochet lâche, les câbles chantent.
export const SAUT = {
  A: {
    charge: (v, r) => { const l = []; let t = 0.02, p = 0.36; while (t < 1.66) { l.push([verrou(r, 0.85 + t * 0.12), -9 + t * 4, t]); t += p; p *= 0.77; if (p < 0.055) p = 0.055; } return acier(mele([...l, [fois(sinus(1.74, courbe(1.74, [[0, 31], [1.74, 58]])), courbe(1.74, [[0, 0.03], [1.6, 1], [1.74, 0.9]])), -3], [fois(bas(haut(brun(1.74, r), 40), courbe(1.74, [[0, 120], [1.74, 1500]])), courbe(1.74, [[0, 0.02], [1.7, 1], [1.74, 0.5]])), -5]]), r, 0.14, 0.3); },
    depart: (v, r) => mele([[salle(sature(mele([[frappe({ f0: 34, dur: 0.0028, d: 2.4, t60: 1.7, mat: 800, allonge: 2.1, r }), 0], [detonation({ d: 0.8, onde: 0.003, air: 0.2, clair: 3600, grave: 34, r }), 0], [masse(27, 2.4, 1.9, 3.4), 1]]), 2.2), { rt: 2.4, part: 0.4, clair: 1900, r }), 0], [fois(bas(brun(3.2, r), courbe(3.2, [[0, 2600], [0.5, 700], [3.2, 90]])), courbe(3.2, [[0, 0.05], [0.14, 1], [1.2, 0.45], [3.2, 0.004]])), -6, 0.05], [grince(1.5, r, { f0: 41, t60: 0.8 }), -17, 0.75]]),
    fin: (v, r) => mele([[fois(bas(haut(brun(0.5, r), 40), courbe(0.5, [[0, 150], [0.5, 1800]])), courbe(0.5, [[0, 0.01], [0.48, 1], [0.5, 0]])), -7], [salle(sature(mele([[masse(36, 1.3, 0.9, 2.8), 0], [frappe({ f0: 47, dur: 0.0035, d: 1.5, t60: 1, mat: 700, r }), -3]]), 1.8), { rt: 1.5, part: 0.3, clair: 1700, r }), 0, 0.48], [debris(1, 9, r, { f: [260, 900] }), -21, 0.62], [grince(1.1, r, { f0: 52 }), -19, 0.9]]),
  },
  B: {
    charge: (v, r) => mele([[renverse(salle(frappe({ f0: 39, dur: 0.003, d: 1.3, t60: 1.2, mat: 900, r }), { rt: 1.3, part: 0.7, clair: 2400, r })).slice(0, N(1.8)), 0], [fois(bas(haut(rose(1.8, r), 90), courbe(1.8, [[0, 2600], [1.8, 260]])), courbe(1.8, [[0, 0.02], [1.5, 1], [1.72, 0.4], [1.8, 0]])), -7]]),
    depart: (v, r) => mele([[masse(24, 2.6, 2.2, 4), 0], [fois(bas(brun(3, r), courbe(3, [[0, 500], [3, 70]])), courbe(3, [[0, 0.02], [0.3, 1], [3, 0.004]])), -3, 0.04], [fois(sinus(2.8, courbe(2.8, [[0, 74], [2.8, 69]])), courbe(2.8, [[0, 0.01], [0.6, 1], [2.8, 0.004]])), -15], [debris(1.4, 7, r, { f: [160, 420], t60: 0.3 }), -24, 0.4]]),
    fin: (v, r) => mele([[renverse(salle(masse(44, 0.5, 0.3), { rt: 0.6, part: 0.6, clair: 1300, r })), -5], [masse(33, 1.1, 0.8, 2.6), 0, 1.02], [acier(frappe({ f0: 60, dur: 0.002, d: 1, t60: 0.8, mat: 900, r }), r, 0.3, 1), -6, 1.02]]),
  },
  C: {
    charge: (v, r) => { const d = 1.8, f = courbe(d, [[0, 21], [1.5, 96], [d, 104]]), e = courbe(d, [[0, 0.1], [1.4, 1], [d, 1]]); return acier(mele([[fois(mele([[sinus(d, f), 0], [sinus(d, fois(f, 2)), -4], [sinus(d, fois(f, 5.01)), -12], [sinus(d, fois(f, 11.02)), -19]]), e), -2], [fois(resonne(frotte(d, fois(f, 1.5), r, { jeu: 0.1 }), tole(120, { t60: 0.1, mat: 1400, max: 30, r }), d), e), -11], [fois(bas(haut(brun(d, r), 40), 500), e), -7]]), r, 0.14, 0.35); },
    depart: (v, r) => mele([[acier(mele([[clac(r, 260, 0.3, 0.0012), 0], [frappe({ f0: 52, dur: 0.0016, d: 1.4, t60: 1.1, mat: 1500, r }), -1]]), r, 0.3, 1.1), -1], [resonne(contact(0.002, r), [...barre(47, 2.6, 900, r), ...barre(63, 2.2, 900, r), ...barre(78, 1.9, 900, r)], 3), -6, 0.02], [masse(31, 1.8, 1.3, 3), 0, 0.03], [fois(bas(brun(3, r), courbe(3, [[0, 1700], [3, 100]])), courbe(3, [[0, 0.02], [0.2, 1], [3, 0.004]])), -6, 0.08]]),
    fin: (v, r) => mele([[fois(sinus(0.55, courbe(0.55, [[0, 92], [0.55, 30]])), courbe(0.55, [[0, 0.02], [0.3, 1], [0.55, 0.3]])), -6], [acier(mele([[verrou(r, 0.6), 0], [masse(40, 0.9, 0.6), 1], [frappe({ f0: 56, dur: 0.002, d: 1.2, t60: 0.9, mat: 1100, r }), -4]]), r, 0.3, 1), 0, 0.5], [clac(r, 380, 0.14), -14, 0.86]]),
  },
};

// --- Créatures : trois familles de bêtes ----------------------------------------------------------------------
// A, l'insecte : ni gorge ni voix. Des pattes qui frottent une râpe de chitine, des mandibules qui claquent.
// B, le souffle : de l'air poussé dans des conduits mous, avec de l'humide dedans.
// C, la carapace : os contre os, des plaques qui glissent, des coups sourds dans la poitrine.
// g : taille de la bête (1 petite, 0,5 grosse). e : [[part de la durée, force], …].
const etendre = (d, l) => courbe(d, l.map(([t, x]) => [t * d, x]));
const stridule = (d, r, g, taux, e) => resonne(frotte(d, etendre(d, taux), r, { jeu: 0.22, dent: 0.0005, force: etendre(d, e) }), [...corne(1500 * g, 0.018, r), ...corne(2350 * g, 0.012, r), [520 * g, 0.03, 0.8]], d + 0.06);
const mandibules = (d, n, r, g, serre = 1.5) => mele(Array.from({ length: n }, (_, k) => [resonne(contact(0.0003, r, { rebonds: 1 }), corne(r.e(700, 1150) * g, 0.045, r), 0.14), -r.e(0, 9), d * (k / n) ** serre + r.e(0, 0.015)]));
const airMou = (d, r, g, f, e) => { const b = blanc(d, r), E = etendre(d, e), F = f.map((l) => etendre(d, l.map(([t, x]) => [t, x * g]))); return fois(mele([[bande(b, F[0], 3.2), 0], [bande(b, F[1], 4.5), -5], [bas(b, 380 * g), -7]]), E); };
const plaques = (d, r, g, taux, e) => resonne(frotte(d, etendre(d, taux), r, { jeu: 0.6, dent: 0.0016, force: etendre(d, e) }), [...corne(310 * g, 0.07, r), ...corne(540 * g, 0.05, r), ...corne(860 * g, 0.03, r)], d + 0.1);
const poitrine = (d, n, r, g, pts) => mele(Array.from({ length: n }, (_, k) => [masse(74 * g, 0.22, 0.13), -r.e(0, 6), pts ? pts[k] * d : d * k / n]));
const mou = (d, n, r, g = 1) => mele([[bulles(d, n, [180 * g, 900 * g], r, (u) => u ** 1.8), 0], [fois(bas(rose(Math.min(d, 0.25), r), 1500 * g), chute(Math.min(d, 0.25), 0.1, 0.002)), -5]]);

const gestes = (fam) => ({
  A: {
    eveil: (r, g) => acier(mele([[stridule(1.3, r, g, [[0, 26], [0.5, 70], [1, 34]], [[0, 0], [0.3, 0.5], [0.6, 1], [1, 0]]), 0], [mandibules(0.9, 7, r, g, 0.8), -6, 0.25]]), r, 0.2),
    menace: (r, g) => mele([[stridule(0.8, r, g, [[0, 60], [0.35, 190], [1, 150]], [[0, 0], [0.15, 1], [0.75, 0.9], [1, 0]]), 0], [mandibules(0.5, 5, r, g, 0.7), -3, 0.2], [poitrine(0.5, 2, r, g, [0.1, 0.5]), -12]]),
    coup: (r, g) => mele([[mandibules(0.09, 4, r, g), 0], [stridule(0.26, r, g, [[0, 210], [1, 90]], [[0, 1], [0.4, 0.5], [1, 0]]), -6], [masse(88 * g, 0.2, 0.11), -4]]),
    mal: (r, g) => mele([[stridule(0.34, r, g, [[0, 260], [0.3, 170], [1, 80]], [[0, 1], [0.5, 0.45], [1, 0]]), 0], [mandibules(0.16, 3, r, g), -5]]),
    mort: (r, g) => mele([[stridule(1.3, r, g, [[0, 220], [0.3, 80], [1, 9]], [[0, 1], [0.5, 0.5], [1, 0.1]]), 0], [mandibules(1.2, 12, r, g, 1.7), -5, 0.1], [mou(0.5, 12, r, g), -9, 0.05], [masse(66 * g, 0.3, 0.2), -5, 0.55]]),
  },
  B: {
    eveil: (r, g) => acier(mele([[airMou(1.5, r, g, [[[0, 420], [0.5, 700], [1, 380]], [[0, 1300], [0.5, 1900], [1, 1200]]], [[0, 0], [0.35, 0.8], [0.55, 0.15], [0.75, 1], [1, 0]]), 0], [bulles(1.2, 16, [140 * g, 420 * g], r), -11, 0.2]]), r, 0.2),
    menace: (r, g) => mele([[airMou(0.9, r, g, [[[0, 520], [0.3, 1050], [1, 640]], [[0, 1700], [0.3, 2900], [1, 2000]]], [[0, 0], [0.12, 1], [0.7, 0.75], [1, 0]]), 0], [bulles(0.8, 20, [170 * g, 520 * g], r), -12]]),
    coup: (r, g) => mele([[airMou(0.28, r, g, [[[0, 900], [1, 420]], [[0, 2600], [1, 1300]]], [[0, 0], [0.12, 1], [1, 0]]), 0], [mou(0.2, 8, r, g), -6], [masse(80 * g, 0.2, 0.12), -3]]),
    mal: (r, g) => mele([[airMou(0.36, r, g, [[[0, 1100], [0.3, 760], [1, 420]], [[0, 3000], [1, 1500]]], [[0, 0.2], [0.08, 1], [1, 0]]), 0], [mou(0.25, 9, r, g), -7]]),
    mort: (r, g) => mele([[airMou(1.6, r, g, [[[0, 950], [0.3, 560], [1, 210]], [[0, 2600], [0.4, 1500], [1, 700]]], [[0, 0.3], [0.05, 1], [0.4, 0.5], [0.55, 0.12], [0.7, 0.35], [1, 0]]), 0], [bulles(1.4, 34, [110 * g, 430 * g], r), -8, 0.15], [masse(60 * g, 0.35, 0.22), -5, 0.7]]),
  },
  C: {
    eveil: (r, g) => acier(mele([[plaques(1.5, r, g, [[0, 7], [0.5, 24], [1, 6]], [[0, 0], [0.4, 1], [1, 0]]), 0], [poitrine(1.2, 3, r, g, [0.1, 0.5, 0.62]), -5]]), r, 0.2),
    menace: (r, g) => mele([[poitrine(0.7, 4, r, g, [0, 0.16, 0.5, 0.64]), 0], [plaques(0.9, r, g, [[0, 30], [0.4, 64], [1, 18]], [[0, 0.2], [0.2, 1], [1, 0]]), -2], [mandibules(0.3, 3, r, g * 0.7), -7, 0.35]]),
    coup: (r, g) => mele([[mandibules(0.05, 3, r, g * 0.62), 0], [masse(70 * g, 0.28, 0.17), -1], [plaques(0.22, r, g, [[0, 90], [1, 30]], [[0, 1], [1, 0]]), -8]]),
    mal: (r, g) => mele([[plaques(0.4, r, g, [[0, 110], [0.4, 46], [1, 16]], [[0, 1], [1, 0]]), 0], [masse(84 * g, 0.24, 0.13), -3]]),
    mort: (r, g) => mele([[plaques(1.5, r, g, [[0, 80], [0.35, 24], [1, 4]], [[0, 1], [0.5, 0.6], [1, 0.2]]), 0], [mandibules(0.25, 6, r, g * 0.55), -2, 0.02], [masse(50 * g, 0.5, 0.33), 0, 0.72], [frappe({ f0: 88, dur: 0.003, d: 0.7, t60: 0.4, mat: 900, r }), -10, 0.73], [mou(0.5, 10, r, g), -11, 0.1]]),
  },
})[fam];
// Dans le jeu : une grosse bête mélange deux familles ; `avec` dit ce que la seconde ajoute, plus bas.
const bete = (fam, geste, g, avec = null, db = -7) => (v, r) => { const k = g * (1 + (v % 3 - 1) * 0.07), a = gestes(fam)[geste](r, k); return avec ? mele([[a, 0], [gestes(avec)[geste](r, k), db, 0.01]]) : a; };
export const BETES = { A: gestes('A'), B: gestes('B'), C: gestes('C') };
// Autour de la tourelle : tout arrive par la coque, donc sourd ; en passant, ça frotte et ça gratte.
const dehors = (x, f = 2400) => bas(x, f);
const passage = (fam, g) => (v, r) => { const d = 1.25, e = etendre(d, [[0, 0.02], [0.45, 1], [1, 0.01]]); return dehors(fois(mele([[gestes(fam).menace(r, g), 0, 0.12], [bas(haut(brun(d, r), 50), etendre(d, [[0, 200], [0.45, 900], [1, 160]])), 0], [fam === 'D' ? null : stridule(d, r, g * 0.8, [[0, 40], [0.45, 130], [1, 50]], [[0, 0.1], [0.45, 1], [1, 0.1]]), -6]].filter(([x]) => x)), e), 3400); };
const eclate = (fam, g) => (v, r) => mele([[explose(r, { d: 1.5, grave: 46, clair: 2200, n: 8, t60: 0.9 }), 0], [mou(0.6, 24, r, g * 0.7), -6, 0.03], [gestes(fam).mort(r, g), -8, 0.04]]);
const touche = (fam, g) => (v, r) => mele([[masse(96, 0.2, 0.1), 0], [mou(0.16, 6, r, g), -4], [mandibules(0.05, 3, r, g * 0.8), -5]]);
const crache = (g) => (v, r) => mele([[airMou(0.5, r, g, [[[0, 380], [0.2, 900], [1, 420]], [[0, 1300], [0.2, 2300], [1, 1100]]], [[0, 0], [0.1, 1], [1, 0]]), 0], [bulles(0.35, 16, [160 * g, 600 * g], r), -5], [masse(74, 0.2, 0.1), -6, 0.04]]);
const appel = (fam, g) => (v, r) => salle(dehors(mele([0, 0.55, 0.95, 1.5].map((t, k) => [gestes(fam)[k % 2 ? 'menace' : 'eveil'](r, g * (1 - k * 0.08)), -3 * ((k + v) % 3), t])), 2000), { rt: 1.8, part: 0.5, clair: 1500, r });
const turbineSn = (d, r, a, b, e) => { const f = courbe(d, [[0, a], [d * 0.7, b], [d, b]]); return fois(mele([[sinus(d, f), -6], [sinus(d, fois(f, 2.02)), -9], [bas(haut(rose(d, r), 300), fois(f, 9)), 0]]), etendre(d, e)); };

// --- Tout le reste --------------------------------------------------------------------------------------------
// La part de grave permise, quand ce n'est pas la moitié.
export const GRAVES = { coeur: 1, ralenti: 0.85, 'distorsion-depart': 0.72, 'distorsion-fin': 0.66, 'distorsion-charge': 0.5, 'boss-engage': 0.6, 'boss-phase': 0.55, 'boss-mort': 0.6, 'explosion-grosse': 0.6, 'explosion-vaisseau': 0.62, 'nid-meurt': 0.6, 'saut-trounoir': 0.66, 'tir-pied': 0.3, 'tir-sentinelle': 0.28, canon: 0.42, 'tourelle-tir': 0.45, pas: 0.38, 'pas-creature': 0.25, heurt: 0.5, 'coup-heros': 0.4, 'boucle-reacteur': 0.55, 'boucle-poussee': 0.42, 'boucle-station': 0.5, 'boucle-epave': 0.55, 'boucle-trounoir': 0.75, 'boucle-nid': 0.5, 'boucle-porte': 0.65, revelation: 0.6 };
export const SONS = {
  // Vaisseau et armes de bord : l'espace ne porte rien, on entend l'affût cogner dans la charpente.
  canon: [4, (v, r) => arme(v, r, { grave: 54, air: 0.03, clair: 3200, meca: 520, corps: 110, rt: 0.35 })],
  'tourelle-tir': [5, (v, r) => arme(v, r, { grave: 46, air: 0.05, clair: 2600, meca: 380, corps: 84, rt: 0.5, part: 0.28, d: 0.55 })],
  'tourelle-chauffe': [1, (v, r) => mele([[verrou(r, 0.9), -4], [fois(regime(1.4, 110, r, [[1, 0], [2, -5], [3, -11]]), courbe(1.4, [[0, 0.01], [0.5, 1], [1.4, 0.004]])), -7, 0.1], [debris(0.8, 7, r, { f: [900, 1900], t60: 0.05 }), -14, 0.3]])],
  roquette: [4, (v, r) => mele([[clac(r, 300, 0.12), -4], [detonation({ d: 0.4, onde: 0.002, air: 0.1, clair: 3200, grave: 50, r }), -1, 0.02], [fois(bas(haut(rose(0.9, r), 90), courbe(0.9, [[0, 4200], [0.9, 500]])), courbe(0.9, [[0, 0.1], [0.08, 1], [0.9, 0.004]])), -3, 0.03]])],
  'roquette-impact': [4, (v, r) => explose(r, { d: 1.2, grave: 50, clair: 4200, n: 9, t60: 0.7 })],
  arc: [4, (v, r) => { const d = 0.55, x = frotte(d, courbe(d, [[0, 420], [0.1, 190], [d, 40]]), r, { jeu: 0.9, dent: 0.0003, force: courbe(d, [[0, 1], [0.2, 0.5], [d, 0.02]]) }); return acier(mele([[bas(haut(x, 500), 7000), 0], [detonation({ d: 0.2, onde: 0.0005, air: 0.02, clair: 8000, grave: 80, r }), -3], [fois(mele([[sinus(d, 100), 0], [sinus(d, 200), -4], [sinus(d, 300), -8]]), courbe(d, [[0, 0.5], [0.05, 1], [d, 0.004]])), -11]]), r, 0.22, 0.5); }],
  'tir-sentinelle': [3, (v, r) => arme(v, r, { grave: 76, air: 0.022, clair: 6200, meca: 1300, corps: 240, rt: 0.5, part: 0.26 })],
  'distorsion-charge': [1, SAUT.A.charge], 'distorsion-depart': [1, SAUT.A.depart], 'distorsion-fin': [1, SAUT.A.fin], boost: [2, MOTEUR.A.boost],
  'roche-eclate': [3, (v, r) => mele([[masse(60, 0.4, 0.22), 0], [mele(Array.from({ length: 26 }, () => [resonne(contact(r.e(0.0004, 0.0018), r), corne(r.e(160, 900), 0.06, r), 0.16), -r.e(0, 16), r.u() ** 2 * 0.9])), -1], [fois(bas(rose(0.9, r), 1700), chute(0.9, 0.5, 0.004)), -7]])],
  // Impacts.
  'impact-ennemi': [4, touche('A', 0.9)],
  'impact-rocher': [3, (v, r) => mele([[resonne(contact(0.0012, r), corne(210 + v * 30, 0.08, r), 0.3), 0], [debris(0.35, 7, r, { f: [500, 1700], t60: 0.03 }), -8], [masse(90, 0.2, 0.1), -4]])],
  'impact-coque': [3, (v, r) => acier(sature(mele([[frappe({ f0: 46 + v * 6, dur: 0.0022, d: 1.3, t60: 1, mat: 1100, allonge: 2, poids: 1, note: 42, r }), 0], [frappe({ f0: 130, dur: 0.0008, d: 0.6, t60: 0.35, mat: 2000, r }), -7], [debris(0.8, 6, r, { f: [240, 900] }), -18]]), 1.6), r, 0.25, 0.9, 2600)],
  'impact-bouclier': [3, (v, r) => mele([[masse(64, 0.4, 0.26), 0], [fois(bas(haut(rose(0.6, r), 200), courbe(0.6, [[0, 2600], [0.6, 300]])), chute(0.6, 0.35, 0.002)), -5], [fois(regime(0.7, 100, r, [[1, 0], [2, -4], [3, -9], [5, -16]]), chute(0.7, 0.5, 0.004)), -8]])],
  'bouclier-tombe': [1, (v, r) => mele([[verrou(r, 0.7), -2], [fois(mele([[sinus(1.5, courbe(1.5, [[0, 100], [1.5, 24]])), 0], [sinus(1.5, courbe(1.5, [[0, 200], [1.5, 48]])), -4], [sinus(1.5, courbe(1.5, [[0, 300], [1.5, 72]])), -9]]), courbe(1.5, [[0, 1], [0.8, 0.5], [1.5, 0.004]])), 0, 0.03], [masse(38, 0.8, 0.5), -2, 0.03]])],
  morsure: [3, bete('C', 'coup', 0.9, 'B', -5)],
  explosion: [3, (v, r) => explose(r, { d: 2, grave: 42 - v * 2, n: 16 })],
  'explosion-grosse': [2, (v, r) => mele([[explose(r, { d: 3.6, grave: 32, clair: 3400, n: 34, t60: 2.2 }), 0], [explose(r, { d: 2, grave: 40, clair: 2200, n: 8 }), -7, 0.33], [grince(1.6, r, { f0: 38 }), -15, 1.3]])],
  'explosion-vaisseau': [1, (v, r) => mele([[explose(r, { d: 2.4, grave: 40, n: 18 }), -4], [explose(r, { d: 4.6, grave: 27, clair: 3800, n: 46, t60: 3 }), 0, 0.5], [explose(r, { d: 2.4, grave: 36, clair: 1800, n: 10 }), -6, 1.25], [grince(2.2, r, { f0: 31, t60: 1 }), -10, 1.7]])],
  // Nid et gardiens : une masse, pas une voix.
  'nid-vague': [2, appel('A', 0.62)],
  'boss-engage': [1, (v, r) => salle(mele([[BETES.C.eveil(r, 0.34), -2], [masse(26, 2.2, 1.6, 2.4), 0, 0.6], [BETES.B.mort(r, 0.3), -4, 0.9], [grince(2.2, r, { f0: 30, t60: 1.2, taux: [[0, 5], [0.5, 17], [1, 4]] }), -3, 0.5], [debris(1.8, 12, r, { f: [110, 420], t60: 0.4 }), -14, 0.8]]), { rt: 2.6, part: 0.4, clair: 1500, r })],
  'boss-phase': [1, (v, r) => salle(mele([[explose(r, { d: 2.4, grave: 30, clair: 1600, n: 14 }), 0], [BETES.C.menace(r, 0.36), -3, 0.25], [BETES.B.mort(r, 0.34), -2, 0.5], [grince(1.8, r, { f0: 34 }), -7, 1]]), { rt: 2.2, part: 0.35, clair: 1700, r })],
  'boss-expose': [1, (v, r) => acier(mele([[frappe({ f0: 62, dur: 0.0016, d: 1.2, t60: 1, mat: 1700, poids: 1, r }), 0], [BETES.B.mal(r, 0.42), -3, 0.08], [debris(0.9, 14, r, { f: [200, 900] }), -11, 0.06]]), r, 0.3, 1)],
  'boss-mort': [1, (v, r) => salle(mele([[BETES.B.mort(r, 0.3), -3], [BETES.C.mort(r, 0.34), -2, 0.4], [grince(2.4, r, { f0: 28, t60: 1.3 }), -5, 1], [explose(r, { d: 4, grave: 25, clair: 2600, n: 30, t60: 3 }), 0, 2.5], [masse(22, 2.8, 2.2, 3), 1, 2.52]]), { rt: 2.8, part: 0.35, clair: 1600, r })],
  'nid-poche': [3, (v, r) => mele([[masse(44, 0.9, 0.55), 0], [mou(1.5, 70, r, 0.55), -1, 0.02], [fois(bas(haut(rose(1.8, r), 80), courbe(1.8, [[0, 2200], [1.8, 200]])), chute(1.8, 1.1, 0.006)), -4], [BETES.A.mal(r, 0.5), -12, 0.1]])],
  'nid-meurt': [1, (v, r) => salle(mele([[explose(r, { d: 3.4, grave: 28, clair: 1800, n: 10, t60: 2.4 }), 0], [mou(3, 130, r, 0.42), -3, 0.1], [BETES.A.mort(r, 0.42), -7, 0.5], [BETES.B.mort(r, 0.3), -5, 1.3], [masse(24, 2, 1.5), -2, 2.2]]), { rt: 2.4, part: 0.3, clair: 1500, r })],
  // Passages d'une galaxie à l'autre.
  'saut-trounoir': [1, (v, r) => mele([[renverse(salle(masse(25, 1.6, 1.2), { rt: 1.6, part: 0.6, clair: 900, r })).slice(0, N(3)), -4], [grince(2.4, r, { f0: 33, t60: 1, taux: [[0, 6], [1, 38]] }), -8, 0.4], [masse(21, 2, 1.8, 3), 0, 2.85]])],
  'saut-faille': [1, (v, r) => mele([[SAUT.C.depart(v, r), 0], ...[0.5, 0.9, 1.2, 1.9].map((t) => [SONS.arc[1](0, r), -11, t]), [masse(24, 1.8, 1.4), -1, 2.4]])],
  'saut-porte': [1, (v, r) => mele([[verrou(r, 0.45), -2], [grince(1.7, r, { f0: 36, t60: 1.2, taux: [[0, 16], [1, 24]] }), -5, 0.15], [frappe({ f0: 36, dur: 0.003, d: 1.8, t60: 1.6, mat: 900, poids: 1.2, note: 30, r }), 0, 2], [roule(1.8, r, 900, 90, 1.5), -6, 2.05]])],
  // À pied : la botte, la tôle dessous, ce qu'on porte.
  pas: [8, (v, r) => casque(mele([[frappe({ f0: 84 + v * 4, dur: 0.0028, d: 0.3, t60: 0.16, mat: 800, poids: 0.9, note: 64, r }), 0], [fois(bas(haut(rose(0.09, r), 600), 3200), chute(0.09, 0.05, 0.004)), -13], [frappe({ f0: 120, dur: 0.0016, d: 0.2, t60: 0.1, mat: 1100, r }), -9, r.e(0.06, 0.085)], [clic(r, r.e(900, 1500), 0.03), -23, r.e(0.05, 0.14)]]), r, 0.12)],
  'pas-echelle': [3, (v, r) => mele([[resonne(contact(0.0014, r), barre(240 + v * 25, 0.25, 1400, r), 0.35), 0], [masse(80, 0.14, 0.07), -5]])],
  porte: [3, (v, r) => acier(mele([[verrou(r, 1), -2], [verin(0.75, r), -8, 0.1], [grince(0.7, r, { f0: 74, taux: [[0, 26], [0.5, 60], [1, 20]], t60: 0.25 }), -14, 0.15], [frappe({ f0: 62, dur: 0.0024, d: 0.9, t60: 0.6, mat: 1100, poids: 1, note: 48, r }), 0, 0.86], [verrou(r, 1.15), -10, 0.95]]), r, 0.25, 0.9)],
  'porte-coup': [3, (v, r) => salle(sature(mele([[frappe({ f0: 50 + v * 5, dur: 0.004, d: 1.3, t60: 0.9, mat: 800, allonge: 2.1, poids: 1.3, note: 40, r }), 0], [clac(r, 420, 0.1), -14, 0.02]]), 1.5), { rt: 1.1, part: 0.35, clair: 2100, r })],
  caisse: [3, (v, r) => acier(mele([[clac(r, 560, 0.08), 0], [clac(r, 480, 0.09), -2, 0.16], [grince(0.5, r, { f0: 170, taux: [[0, 50], [1, 90]], t60: 0.14, mat: 2200 }), -13, 0.3], [frappe({ f0: 130, dur: 0.0018, d: 0.5, t60: 0.28, mat: 1500, poids: 0.7, r }), -2, 0.74]]), r, 0.18, 0.5)],
  console: [2, (v, r) => mele([...[0, 0.09, 0.16, 0.31, 0.39].map((t) => [clic(r, r.e(1300, 2100), 0.03, 0.0005), -r.e(0, 7), t]), [clac(r, 820, 0.06), -3, 0.56], [fois(regime(0.7, 50, r, [[1, -4], [2, 0], [4, -9], [6, -13]]), courbe(0.7, [[0, 0.01], [0.1, 1], [0.7, 0.01]])), -19, 0.58]])],
  grincement: [4, (v, r) => salle(grince(2.4 + v * 0.4, r, { f0: 40 + v * 9, t60: 0.9, taux: [[0, 5 + v], [0.5, 22 - v * 3], [1, 4]] }), { rt: 1.8, part: 0.4, clair: 1500, r })],
  goutte: [3, (v, r) => salle(bulles(0.09, 2, [620 + v * 190, 980 + v * 160], r), { rt: 1.1, part: 0.35, clair: 3600, r })],
  'tir-pied': [4, (v, r) => arme(v, r, { grave: 66, air: 0.05, clair: 7600, meca: 1050, corps: 190, rt: 0.55, part: 0.24, d: 0.45 })],
  'tir-cloueur': [4, (v, r) => acier(mele([[verin(0.1, r, [1400, 3200]), -7], [frappe({ f0: 240, dur: 0.0003, d: 0.4, t60: 0.2, mat: 3600, r }), 0, 0.006], [masse(78, 0.25, 0.13), 0, 0.004], [clac(r, 1400, 0.05), -11, 0.09], [souffle(0.28, r, 900, 5200, [[0, 0.3], [0.02, 1], [0.28, 0.004]]), -11, 0.03]]), r, 0.2, 0.4)],
  'tir-decoupeuse': [4, (v, r) => { const d = 0.75; return acier(mele([[detonation({ d: 0.3, onde: 0.0008, air: 0.04, clair: 6500, grave: 70, r }), -2], [fois(bas(haut(rose(d, r), 500), courbe(d, [[0, 7500], [d, 1300]])), courbe(d, [[0, 0.2], [0.03, 1], [d, 0.004]])), -2], [fois(resonne(frotte(d, 120, r, { jeu: 0.5, dent: 0.0004 }), tole(300, { t60: 0.08, mat: 3000, r }), d), courbe(d, [[0, 1], [d, 0.01]])), -10]]), r, 0.2, 0.5); }],
  'tir-arc': [4, (v, r) => mele([[SONS.arc[1](v, r), 0], [masse(60, 0.35, 0.2), -2], [clac(r, 700, 0.07), -12, 0.1]])],
  'coup-heros': [3, (v, r) => casque(mele([[masse(78, 0.3, 0.16), 0], [frappe({ f0: 190, dur: 0.0016, d: 0.3, t60: 0.14, mat: 1500, r }), -7], [fois(bas(rose(0.12, r), 1400), chute(0.12, 0.07, 0.002)), -8]]), r, 0.3)],
  'mort-creature': [3, bete('C', 'mort', 0.8, 'A', -4)],
  stimpak: [1, (v, r) => mele([[clac(r, 1500, 0.04), -4], [souffle(0.5, r, 1400, 6000, [[0, 0.1], [0.04, 1], [0.5, 0.004]]), -5, 0.16], [clic(r, 1900, 0.03), -7, 0.72], [fois(airMou(0.8, r, 1, [[[0, 480], [1, 340]], [[0, 1400], [1, 1050]]], [[0, 0], [0.3, 1], [1, 0]]), 1), -12, 0.9]])],
  'pas-creature': [4, (v, r) => mele(Array.from({ length: 3 + v % 2 }, (_, k) => [mele([[resonne(contact(0.0005, r), corne(780 + v * 60, 0.03, r), 0.1), 0], [frappe({ f0: 150, dur: 0.0012, d: 0.14, t60: 0.07, mat: 1100, r }), -4]]), -k * 3, k * 0.055 + r.e(0, 0.015)]))],
  ramasse: [2, (v, r) => mele([[fois(bas(haut(rose(0.2, r), 500), 3600), courbe(0.2, [[0, 0.01], [0.07, 1], [0.2, 0.01]])), -5], [clac(r, 900, 0.05), 0, 0.13], [clic(r, 1500, 0.04), -8, 0.27]])],
  fissure: [3, (v, r) => mele([[mele(Array.from({ length: 13 }, () => [resonne(contact(0.00018, r, { rebonds: 0 }), barre(r.e(2300, 4700), 0.05, 6000, r), 0.1), -r.e(0, 15), r.u() ** 2.4 * 0.45])), 0], [masse(110, 0.12, 0.06), -5]])],
  'sentinelle-reveil': [1, (v, r) => mele([[verrou(r, 1.3), -3], [turbineSn(1.4, r, 50, 330, [[0, 0.02], [0.8, 1], [1, 0]]), 0, 0.15], [clac(r, 900, 0.05), -7, 0.6], [clac(r, 1150, 0.05), -7, 0.78]])],
  sonde: [1, (v, r) => salle(mele([[masse(150, 0.16, 0.09, 1.4), 0], [fois(sinus(0.5, 430), chute(0.5, 0.3, 0.003)), -7], [fois(bas(rose(0.3, r), 1800), chute(0.3, 0.1, 0.002)), -12]]), { rt: 1.6, part: 0.55, clair: 2400, murs: [0.05, 0.11, 0.19, 0.3], r })],
  lampe: [2, (v, r) => mele([[clic(r, 1250 + v * 120, 0.03, 0.0005), 0], [clic(r, 1900, 0.02), -7, 0.035], [masse(160, 0.05, 0.03), -8]])],
  heurt: [3, (v, r) => casque(mele([[frappe({ f0: 96, dur: 0.0034, d: 0.4, t60: 0.22, mat: 800, poids: 1, note: 58, r }), 0], [fois(bas(rose(0.16, r), 1500), chute(0.16, 0.09, 0.005)), -10]]), r, 0.2)],
  coeur: [1, (v, r) => bas(mele([[masse(48, 0.3, 0.14, 1.6), 0], [masse(58, 0.25, 0.1, 1.5), -4, 0.24]]), 220)],
  neon: [2, (v, r) => mele([[clic(r, 2300, 0.05), -5], [fois(haut(regime(0.3, 100, r, [[1, 0], [2, -1], [3, -4], [5, -6], [9, -11]]), 150), courbe(0.3, [[0, 1], [0.08, 0.15], [0.11, 0.8], [0.3, 0.01]])), -3]])],
  alarme: [1, (v, r) => { const d = 0.95, f = courbe(d, [[0, 300], [0.12, 410], [0.75, 410], [d, 260]]); let y = new Float64Array(N(d)), p = 0; for (let i = 0; i < y.length; i++) { p += f[i] / M.SR; y[i] = ((p % 1) < 0.32 ? 1 : -0.47); } return acier(fois(mele([[bande(y, 900, 1.2), 0], [bande(y, 1700, 2), -6], [bas(y, 420), -8]]), courbe(d, [[0, 0.02], [0.08, 1], [0.8, 0.9], [d, 0.01]])), r, 0.35, 1.1); }],
  courant: [1, (v, r) => acier(mele([[verrou(r, 0.55), 0], [fois(regime(3.4, 50, r, [[1, 0], [2, -1], [3, -7], [4, -8], [6, -14]]), courbe(3.4, [[0, 0.02], [0.5, 1], [2, 0.6], [3.4, 0.004]])), -8, 0.05], [turbineSn(2.6, r, 30, 120, [[0, 0.02], [0.6, 1], [1, 0]]), -7, 0.3], ...[0.5, 0.86, 1.1].map((t) => [clac(r, 500, 0.1), -9, t])]), r, 0.3, 1.1)],
  radio: [2, (v, r) => bande(mele([[clic(r, 1500, 0.02), 0], [fois(blanc(0.22, r), courbe(0.22, [[0, 0.02], [0.02, 1], [0.17, 0.8], [0.22, 0.01]])), -9, 0.02], [clic(r, 1200, 0.02), -4, 0.25]]), 1500, 0.8)],
  purge: [1, (v, r) => mele([[verrou(r, 0.6), -4], [masse(40, 0.8, 0.5), 0, 0.05], [fois(bas(haut(rose(3, r), 160), courbe(3, [[0, 6500], [1, 3000], [3, 400]])), courbe(3, [[0, 0.05], [0.07, 1], [1.2, 0.5], [3, 0.004]])), 0, 0.05], [debris(1.4, 10, r, { f: [200, 800] }), -15, 0.2]])],
  'fusee-main': [1, (v, r) => mele([[clac(r, 800, 0.05), -6], [souffle(1.4, r, 600, 5600, [[0, 0.05], [0.06, 1], [0.5, 0.5], [1.4, 0.02]]), 0, 0.07], [frotte(1.3, 65, r, { jeu: 1.2, dent: 0.0002 }), -17, 0.1]])],
  // L'arme en main.
  'tir-queue': [3, (v, r) => { const y = salle(detonation({ d: 0.3, onde: 0.0014, air: 0.06, clair: 3000, grave: 60, r }), { rt: 1.7, part: 1.6, clair: 2600, murs: [0.018, 0.031, 0.047, 0.07], r }); const n = N(0.02); for (let i = 0; i < n; i++) y[i] *= i / n; return y; }],
  douille: [6, (v, r) => { const l = []; let t = 0, p = 0.15 + r.u() * 0.05, a = 0; for (let k = 0; k < 5; k++) { l.push([resonne(contact(0.00016, r, { rebonds: 0 }), barre(2100 + v * 130, 0.09, 5200, r), 0.16), a, t]); t += p; p *= r.e(0.5, 0.72); a -= r.e(3, 6); } return bas(mele(l), 8500); }],
  'heros-mal': [5, (v, r) => casque(mele([[masse(92, 0.14, 0.08), -2], [fois(airMou(0.34, r, 0.95 + v * 0.04, [[[0, 640], [0.3, 520], [1, 360]], [[0, 1350], [1, 1050]]], [[0, 0], [0.09, 1], [0.4, 0.45], [1, 0]]), 1), 0, 0.03]]), r, 0.35)],
  'tir-vide': [2, (v, r) => mele([[clac(r, 1250, 0.05), 0], [clic(r, 2100, 0.03), -9, 0.03]])],
  'chargeur-sort': [2, (v, r) => mele([[clic(r, 1500, 0.04), -3], [fois(resonne(frotte(0.16, 170, r, { jeu: 0.5, dent: 0.0005 }), barre(620, 0.04, 2600, r), 0.2), courbe(0.24, [[0, 0.3], [0.14, 1], [0.24, 0.01]])), -5, 0.06], [clac(r, 700, 0.07), 0, 0.22]])],
  'chargeur-entre': [2, (v, r) => mele([[fois(resonne(frotte(0.1, 200, r, { jeu: 0.5, dent: 0.0005 }), barre(560, 0.04, 2400, r), 0.14), courbe(0.18, [[0, 0.3], [0.1, 1], [0.18, 0.01]])), -7], [clac(r, 560, 0.08, 0.0008), 0, 0.1], [masse(110, 0.1, 0.05), -4, 0.1], [clic(r, 1700, 0.03), -8, 0.16]])],
  culasse: [2, (v, r) => mele([[clac(r, 820, 0.06), -2], [fois(resonne(frotte(0.08, 260, r, { jeu: 0.4, dent: 0.0004 }), barre(900, 0.03, 3000, r), 0.1), 1), -9, 0.03], [clac(r, 640, 0.07), 0, 0.14]])],
  'impact-chair': [4, (v, r) => mele([[masse(104, 0.16, 0.08), 0], [mou(0.2, 9, r, 0.95), -2], [fois(bas(haut(blanc(0.05, r), 300), 3000), chute(0.05, 0.03, 0.0008)), -6]])],
  'impact-os': [3, (v, r) => mele([[resonne(contact(0.0004, r), corne(620 + v * 80, 0.06, r), 0.25), 0], [masse(100, 0.14, 0.07), -3], [mandibules(0.1, 4, r, 1.1), -10, 0.02]])],
  'impact-tole': [4, (v, r) => mele([[frappe({ f0: 150 + v * 22, dur: 0.00035, d: 0.5, t60: 0.34, mat: 2600, r }), 0], [masse(95, 0.12, 0.06), -6]])],
  ricochet: [4, (v, r) => { const d = 0.5, f = courbe(d, [[0, r.e(2100, 2900)], [d, r.e(900, 1300)]]); return mele([[frappe({ f0: 260, dur: 0.0002, d: 0.2, t60: 0.1, mat: 4200, r }), 0], [fois(bande(blanc(d, r), f, 9), courbe(d, [[0, 0.1], [0.03, 1], [d, 0.006]])), -9, 0.008]]); }],
  membre: [3, (v, r) => mele([[resonne(contact(0.0006, r), corne(420, 0.08, r), 0.25), 0], [mou(0.5, 18, r, 0.8), -3, 0.015], [frappe({ f0: 130, dur: 0.003, d: 0.4, t60: 0.18, mat: 900, poids: 1, r }), -7, r.e(0.42, 0.55)]])],
  esquive: [3, (v, r) => casque(mele([[fois(bas(haut(rose(0.3, r), 250), 2200), courbe(0.3, [[0, 0.01], [0.09, 1], [0.3, 0.01]])), -2], [frappe({ f0: 92, dur: 0.0032, d: 0.25, t60: 0.14, mat: 700, poids: 1.1, note: 60, r }), 0, 0.2]]), r, 0.15)],
  ralenti: [1, (v, r) => bas(mele([[masse(36, 1.3, 1, 2.6), 0], [fois(bas(brun(1.2, r), courbe(1.2, [[0, 900], [1.2, 90]])), chute(1.2, 0.9, 0.01)), -5]]), 1200)],
  leurre: [1, (v, r) => mele([[clac(r, 900, 0.05), -3], ...[0.4, 0.8, 1.2, 1.6].map((t) => [fois(bande(mele([[sinus(0.12, 690), 0], [sinus(0.12, 1380), -8]]), 900, 1), courbe(0.12, [[0, 0.02], [0.01, 1], [0.09, 0.9], [0.12, 0.01]])), -5, t])])],
  gaine: [2, (v, r) => salle(mele(Array.from({ length: 6 }, (_, k) => [mele([[frappe({ f0: 105 + k * 6, dur: 0.002, d: 0.5, t60: 0.3, mat: 1100, allonge: 2.4, r }), 0], [resonne(contact(0.0005, r), corne(760, 0.03, r), 0.1), -8]]), -Math.abs(k - 2) * 3, k * 0.17 + r.e(0, 0.07)])), { rt: 0.9, part: 0.45, clair: 1900, r })],
  // Rejeton : petit, sec, rapide. Carcasse : lourde, tout en plaques. Sentinelle : une machine.
  'rj-eveil': [2, bete('A', 'eveil', 1)], 'rj-menace': [3, bete('A', 'menace', 1)], 'rj-coup': [3, bete('A', 'coup', 1, 'B', -8)], 'rj-mal': [3, bete('A', 'mal', 1.05)], 'rj-mort': [2, bete('A', 'mort', 1)],
  'cc-eveil': [3, bete('C', 'eveil', 0.7, 'B', -6)], 'cc-menace': [3, bete('C', 'menace', 0.7, 'B', -5)], 'cc-coup': [3, bete('C', 'coup', 0.7)], 'cc-mal': [3, bete('C', 'mal', 0.72, 'B', -6)], 'cc-mort': [2, bete('C', 'mort', 0.66, 'B', -6)],
  'cc-pas': [3, (v, r) => mele([[masse(52, 0.35, 0.18), 0], [frappe({ f0: 66 + v * 5, dur: 0.004, d: 0.5, t60: 0.28, mat: 700, r }), -3], [plaques(0.25, r, 0.7, [[0, 40], [1, 20]], [[0, 0.4], [0.5, 1], [1, 0]]), -13, 0.05]])],
  'sn-menace': [1, (v, r) => mele([[turbineSn(1.2, r, 120, 420, [[0, 0.05], [0.8, 1], [1, 0]]), 0], [clac(r, 1000, 0.05), -5, 0.06], [clac(r, 1300, 0.05), -6, 0.95]])],
  'sn-mal': [2, (v, r) => mele([[frappe({ f0: 210, dur: 0.0004, d: 0.35, t60: 0.22, mat: 2600, r }), 0], [SONS.arc[1](0, r), -11]])],
  'sn-mort': [1, (v, r) => mele([[explose(r, { d: 1.3, grave: 52, clair: 4600, n: 14, t60: 0.7 }), 0], [fois(sinus(1.2, courbe(1.2, [[0, 380], [1.2, 40]])), courbe(1.2, [[0, 0.5], [0.1, 1], [1.2, 0.004]])), -11, 0.03], [frappe({ f0: 96, dur: 0.003, d: 0.6, t60: 0.35, mat: 1200, poids: 0.9, r }), -5, 0.95]])],
  // Autour de la tourelle.
  'essaim-touche': [4, touche('A', 0.85)], 'essaim-meurt': [4, eclate('A', 0.8)], 'essaim-passe': [4, passage('A', 0.75)], 'essaim-crache': [3, crache(0.8)], 'essaim-appel': [2, appel('A', 0.7)],
  'squatteurs-touche': [3, (v, r) => mele([[frappe({ f0: 120, dur: 0.0006, d: 0.35, t60: 0.2, mat: 1900, r }), 0], [masse(84, 0.18, 0.09), -2]])], 'squatteurs-meurt': [2, (v, r) => explose(r, { d: 1.7, grave: 44, clair: 3200, n: 20, t60: 1 })],
  'squatteurs-passe': [3, (v, r) => { const d = 1.3, e = etendre(d, [[0, 0.02], [0.45, 1], [1, 0.01]]), f = etendre(d, [[0, 96 + v * 8], [0.45, 90 + v * 8], [0.6, 74 + v * 6], [1, 70 + v * 6]]); return dehors(fois(mele([[sinus(d, f), -5], [sinus(d, fois(f, 2)), -8], [sinus(d, fois(f, 4.01)), -14], [bas(haut(rose(d, r), 70), 1500), 0]]), e)); }],
  'squatteurs-crache': [2, (v, r) => dehors(arme(v, r, { grave: 58, air: 0.03, clair: 2600, meca: 640, corps: 130 }), 3000)], 'squatteurs-appel': [1, (v, r) => salle(bande(mele([0, 0.5, 1].map((t) => [fois(mele([[sinus(0.36, 185), 0], [sinus(0.36, 370), -3], [sinus(0.36, 555), -7]]), courbe(0.36, [[0, 0.02], [0.05, 1], [0.3, 0.9], [0.36, 0.01]])), 0, t])), 600, 0.7), { rt: 1.4, part: 0.4, clair: 1500, r })],
  'abyssaux-touche': [3, touche('C', 0.6)], 'abyssaux-meurt': [2, eclate('C', 0.5)], 'abyssaux-passe': [3, passage('C', 0.5)], 'abyssaux-crache': [2, crache(0.5)], 'abyssaux-appel': [1, appel('C', 0.42)],
  'ombres-touche': [3, touche('B', 0.8)], 'ombres-meurt': [2, eclate('B', 0.62)], 'ombres-passe': [3, passage('B', 0.62)], 'ombres-crache': [2, crache(0.64)], 'ombres-appel': [1, appel('B', 0.5)],
  'coque-plie': [4, (v, r) => salle(mele([[grince(2.2, r, { f0: 32 + v * 5, t60: 1.1, taux: [[0, 4], [0.4, 14 + v * 2], [1, 3]] }), 0], [frappe({ f0: 42, dur: 0.005, d: 1.2, t60: 0.9, mat: 500, poids: 1, note: 38, r }), -3, r.e(0.5, 1.3)]]), { rt: 1.5, part: 0.35, clair: 1200, r })],
  jet: [3, (v, r) => dehors(mele([[clic(r, 900, 0.03, 0.0006), -8], [souffle(0.32, r, 200, 1900, [[0, 0.05], [0.02, 1], [0.22, 0.6], [0.32, 0.004]]), 0, 0.01]]), 2600)],
  contact: [2, (v, r) => mele([[clac(r, 480, 0.1, 0.0008), 0], [frappe({ f0: 100, dur: 0.002, d: 0.5, t60: 0.28, mat: 1000, r }), -5]])],
  'tracteur-clic': [2, (v, r) => mele([[verrou(r, 0.7), 0], [frappe({ f0: 72, dur: 0.003, d: 0.8, t60: 0.5, mat: 800, poids: 1, r }), -2, 0.06]])],
  'station-tic': [4, (v, r) => salle(v % 2 ? clac(r, 260 + v * 40, 0.16) : frappe({ f0: 88 + v * 9, dur: 0.003, d: 0.6, t60: 0.4, mat: 900, r }), { rt: 1.7, part: 0.6, clair: 1600, r })],
  // Interface : des boutons et des relais, pas des notes.
  survol: [2, (v, r) => clic(r, 1500 + v * 90, 0.012, 0.0006)],
  clic: [2, (v, r) => mele([[clic(r, 980 + v * 60, 0.028, 0.0007), 0], [masse(150, 0.05, 0.03), -6], [clic(r, 1500, 0.018, 0.0006), -10, 0.052]])],
  fenetre: [1, (v, r) => mele([[clac(r, 430, 0.06, 0.0009), 0], [fois(bas(haut(rose(0.16, r), 300), 1700), courbe(0.16, [[0, 0.01], [0.05, 1], [0.16, 0.01]])), -12, 0.03]])],
  achat: [1, (v, r) => mele([[clac(r, 700, 0.05), -3], [clac(r, 520, 0.08, 0.0008), 0, 0.13], [masse(90, 0.16, 0.09), -3, 0.13], [debris(0.35, 5, r, { f: [1500, 2600], t60: 0.05 }), -14, 0.22]])],
  refus: [1, (v, r) => mele([0, 0.14].map((t) => [mele([[masse(105, 0.1, 0.055, 1.3), 0], [clac(r, 330, 0.04, 0.0012), -7]]), t ? -1 : 0, t]))],
  crise: [1, (v, r) => mele([[SONS.alarme[1](0, r), 0], [SONS.alarme[1](0, r), 0, 1.0]])],
  indice: [1, (v, r) => mele([[clac(r, 760, 0.05), 0], [bande(fois(blanc(0.5, r), courbe(0.5, [[0, 0.02], [0.04, 1], [0.4, 0.5], [0.5, 0.01]])), 1400, 0.9), -15, 0.1], [clac(r, 560, 0.07), -2, 0.55], [masse(80, 0.3, 0.2), -4, 0.55]])],
  revelation: [1, (v, r) => salle(mele([[masse(34, 1.8, 1.4, 2), 0], [grince(1.8, r, { f0: 44, t60: 1.1 }), -9, 0.5], [clac(r, 320, 0.2, 0.001), -5, 1.9], [masse(30, 1.8, 1.4), -1, 1.9]]), { rt: 2, part: 0.35, clair: 1500, r })],
  faisceau: [1, (v, r) => salle(mele([[verrou(r, 0.5), 0], [SONS.courant[1](0, r), -2, 0.25], [masse(32, 2, 1.6, 2), 0, 1.6], [fois(bas(haut(brun(3.4, r), 40), courbe(3.4, [[0, 200], [1, 1300], [3.4, 200]])), courbe(3.4, [[0, 0.02], [0.6, 1], [3.4, 0.004]])), -4, 1.5]]), { rt: 1.8, part: 0.3, clair: 2000, r })],
};

// --- Ce qui tourne en fond ------------------------------------------------------------------------------------
const loin = (d, r, l, cadence) => { const y = []; let t = r.e(0.5, cadence); while (t < d - 2) { y.push([bas(r.c(l)(0, r), 900), -r.e(0, 9), t]); t += r.e(0.5, 1.6) * cadence; } return y.length ? salle(mele(y), { rt: 1.8, part: 0.7, clair: 900, r }) : new Float64Array(N(d)); };
const tenir = (x, d) => { const y = new Float64Array(N(d)); y.set(x.subarray(0, Math.min(x.length, y.length))); return y; };
// Crête des fonds sonores, quand ce n'est pas 0,7 : chacun garde la place qu'il avait dans le mélange.
export const CRETES = {'boucle-poussee': 0.56, 'boucle-laser': 0.46, 'boucle-roche': 0.95, 'boucle-epave': 0.56, 'boucle-nid': 0.6, 'boucle-porte': 0.38};
export const BOUCLES = {
  'boucle-reacteur': [7, MOTEUR.A.repos, 22050], 'boucle-poussee': [7, MOTEUR.A.poussee, 22050],
  'boucle-distorsion': [6, (d, r) => mele([[bas(haut(brun(d, r), 26), 240), 0], [regime(d, 41, r, [[1, 0], [2, -6], [3, -13]]), -4], [coqueTient(d, r, 38, 1), -7]]), 22050],
  'boucle-tracteur': [8, (d, r) => mele([[regime(d, 50, r, [[1, 0], [2, -2], [3, -9], [4, -11], [6, -17]]), 0], [bas(haut(brun(d, r), 40), 300), -6], [coqueTient(d, r, 88, 1), -12]]), 22050],
  'boucle-laser': [5, (d, r) => mele([[bas(haut(rose(d, r), 600), 4200), 0], [regime(d, 100, r, [[1, 0], [2, -3], [3, -6], [5, -11]]), -4], [bas(haut(brun(d, r), 60), 300), -5]])],
  'boucle-roche': [5, (d, r) => mele([[resonne(frotte(d, 90, r, { jeu: 1.1, dent: 0.0009 }), [...corne(260, 0.05, r), ...corne(430, 0.04, r)], d), 0], [bas(haut(rose(d, r), 300), 2200), -7]]), 32000],
  'boucle-station': [14, (d, r) => mele([[bas(haut(brun(d, r), 34), 190), 0], [regime(d, 50, r, [[1, 0], [2, -5], [3, -14]]), -9], [fois(bas(haut(rose(d, r), 260), 1100), derive(d, 2.5, 0.16, r)), -14], [tenir(loin(d, r, [SONS['station-tic'][1], SONS.heurt[1]], 4), d), -17]]), 22050],
  'boucle-epave': [16, (d, r) => mele([[fois(bas(haut(brun(d, r), 28), 130), derive(d, 3, 0.18, r)), 0], [fois(bas(haut(rose(d, r), 200), 620), derive(d, 3.4, 0.25, r)), -13], [tenir(loin(d, r, [SONS.grincement[1], SONS['coque-plie'][1]], 5), d), -10]]), 22050],
  'boucle-souffle': [9, (d, r) => { const l = []; for (let t = 0.1; t < d - 3; t += 4.5) l.push([airMou(1.5, r, 0.9, [[[0, 620], [1, 820]], [[0, 1900], [1, 2400]]], [[0, 0], [0.5, 1], [1, 0]]), -5, t], [airMou(1.9, r, 0.8, [[[0, 560], [1, 330]], [[0, 1500], [1, 950]]], [[0, 0], [0.22, 1], [1, 0]]), 0, t + 1.9]); return casque(tenir(mele(l), d + 0), r, 0.3).slice(0, N(d)); }, 22050],
  'boucle-nid': [13, (d, r) => mele([[bas(haut(brun(d, r), 30), 200), 0], [tenir(loin(d, r, [(v, q) => BETES.A.eveil(q, 0.6), (v, q) => mou(0.7, 20, q, 0.5)], 1.1), d), -3]]), 22050],
  'boucle-trounoir': [14, (d, r) => mele([[fois(bas(haut(brun(d, r), 24), 110), derive(d, 2.8, 0.22, r)), 0], [fois(sinus(d, 29), derive(d, 2.2, 0.2, r)), -3], [tenir(loin(d, r, [SONS['coque-plie'][1]], 3), d), -8]]), 22050],
  'boucle-faille': [11, (d, r) => mele([[bas(haut(brun(d, r), 34), 260), 0], [tenir(loin(d, r, [SONS.arc[1]], 0.9), d), -6], [fois(bas(haut(rose(d, r), 500), 1600), derive(d, 1.6, 0.3, r)), -15]]), 22050],
  'boucle-porte': [12, (d, r) => mele([[bas(haut(brun(d, r), 30), 160), 0], [regime(d, 37, r, [[1, 0], [2, -5], [3, -11]]), -4], [tenir(loin(d, r, [SONS['saut-porte'][1], SONS['tracteur-clic'][1]], 4), d), -9]]), 22050],
};

// --- À écouter et à choisir -----------------------------------------------------------------------------------
const moteurSuite = (k) => (v, r) => { const d = 7, m = MOTEUR[k], e = courbe(d, [[0, 0.004], [1.6, 0.004], [3, 1], [6.2, 1], [d, 0.15]]); return mele([[fois(m.repos(d, r), courbe(d, [[0, 0.02], [0.4, 1], [d, 0.6]])), -6], [fois(bas(m.poussee(d, r), courbe(d, [[0, 200], [1.6, 300], [3, 2600], [d, 900]])), e), 0], [m.boost(0, r), 1, 3.6]]); };
const sautSuite = (k) => (v, r) => mele([[SAUT[k].charge(0, r), -5], [SAUT[k].depart(0, r), 0, 1.86], [SAUT[k].fin(0, r), -3, 5.6]]);
const beteSuite = (k) => (v, r) => mele([[BETES[k].eveil(r, 0.95), -4], [BETES[k].menace(r, 0.95), -2, 1.9], [BETES[k].coup(r, 0.95), 0, 2.9], [BETES[k].mal(r, 1), -3, 3.5], [BETES[k].mort(r, 0.95), -1, 4.2], [BETES[k].eveil(r, 0.6), -3, 6.6], [BETES[k].menace(r, 0.6), -1, 8.4], [BETES[k].coup(r, 0.6), 0, 9.4], [BETES[k].mort(r, 0.6), 0, 10.1]]);
const rafale = (o) => (v, r) => mele([[salle(mele([0, 0.19, 0.38, 0.9, 1.09, 1.28].map((t, k) => [arme(k, r, o), -r.e(0, 1.5), t])), { rt: 1.1, part: 0.18, clair: 3200, r }), 0], ...[0.5, 0.72, 1.3, 1.6].map((t) => [SONS.douille[1](0, r), -24, t])]);
const porteSuite = (k) => (v, r) => (k === 'A' ? mele([...[0, 0.5, 1, 1.5].map((t, i) => [SONS.pas[1](i, r), -6, t]), [SONS.porte[1](0, r), 0, 2.1], ...[3.6, 4.1, 4.6].map((t, i) => [SONS.pas[1](i + 4, r), -6, t])]) : mele([...[0, 0.5, 1, 1.5].map((t, i) => [frappe({ f0: 130 + i * 6, dur: 0.0016, d: 0.4, t60: 0.28, mat: 1800, poids: 0.5, r }), -8, t]), [acier(mele([[frappe({ f0: 58, dur: 0.003, d: 1, t60: 0.8, mat: 1200, poids: 1, r }), -3], [grince(1.1, r, { f0: 60, t60: 0.5, taux: [[0, 14], [0.5, 40], [1, 10]] }), -5, 0.2], [frappe({ f0: 44, dur: 0.004, d: 1.4, t60: 1.1, mat: 900, poids: 1.2, r }), 0, 1.35]]), r, 0.35, 1.2), 0, 2.1], ...[4, 4.5, 5].map((t, i) => [frappe({ f0: 130 + i * 7, dur: 0.0016, d: 0.4, t60: 0.28, mat: 1800, poids: 0.5, r }), -8, t])]));
export const VERSIONS = {
  moteurs: { titre: 'Les propulseurs', quoi: 'Au ralenti, puis on pousse, puis le coup de boost.', A: ['La masse', 'Grave et immobile : on sent la poussée par la coque.', moteurSuite('A')], B: ['La turbine', 'On entend le régime du moteur et l’air autour.', moteurSuite('B')], C: ['La tuyère', 'Plus large et plus brut, la flamme crépite au loin.', moteurSuite('C')] },
  saut: { titre: 'Le départ en hyperespace', quoi: 'La charge, le départ, puis l’arrivée.', A: ['Le verrou', 'Des contacteurs qui claquent de plus en plus vite, un blanc, le coup.', sautSuite('A')], B: ['L’aspiration', 'L’air se retire, silence, et ça part sans prévenir.', sautSuite('B')], C: ['La catapulte', 'Un volant qui monte en tours, le crochet lâche, les câbles chantent.', sautSuite('C')] },
  betes: { titre: 'Les créatures', quoi: 'Une petite, puis une grosse : elle se réveille, menace, frappe, meurt.', A: ['L’insecte', 'Pas de voix : des pattes qui râpent, des mandibules qui claquent.', beteSuite('A')], B: ['Le souffle', 'De l’air poussé dans des conduits mous et humides.', beteSuite('B')], C: ['La carapace', 'Os contre os, des plaques qui glissent, des coups sourds.', beteSuite('C')] },
  arme: { titre: 'Le fusil', quoi: 'Deux rafales dans une coursive.', A: ['Le lourd', 'Court, grave, beaucoup de poids.', rafale({ grave: 58, air: 0.05, clair: 6200, meca: 900, corps: 150, rt: 0.5, part: 0.2 })], B: ['Le sec', 'Plus claquant, la mécanique ressort.', rafale({ grave: 84, air: 0.028, clair: 9500, meca: 1400, corps: 260, rt: 0.4, part: 0.2, poids: -8 })] },
  portes: { titre: 'Les pas et les portes', quoi: 'On marche, une porte s’ouvre, on repart.', A: ['Le vérin', 'Bottes sourdes, porte à vérin et gros verrou.', porteSuite('A')], B: ['La rouille', 'La tôle résonne sous les pas, la porte force et grince.', porteSuite('B')] },
};
