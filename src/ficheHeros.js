// Fiche du héros (étape E8) : portrait, niveau et XP, statistiques, voies de compétences,
// équipement et consommables. Ouverte depuis le Phare (Atelier, et le module lui-même) et
// depuis la console de l'expédition (portrait du héros). Les morceaux servent aussi à l'Atelier.
//
// - ouvrirFicheHeros({ atelier }) : fenêtre ; atelier() (facultatif) ouvre l'Atelier (bouton).
// - dessinerPortraitHeros(canvas, equipement) : portrait. EV : le vrai héros en 3D
//   (src/heros3d.js, chargé à la demande avec Three.js) ; en attendant le chargement, ou sans
//   WebGL, la silhouette provisoire dessinée en canvas (casque, visière, épaules selon
//   l'armure, halo selon la lampe, arme à l'épaule).
// - blocNiveau(etat), blocStats(etat, apercu), blocVoies(etat, { depenser }) : éléments DOM.
//   apercu : statsHeros d'un équipement envisagé (flèches « 12 → 18 »).
// - investir(voie) : dépense un point (partie.modifier), annonce la compétence acquise.

import { el, nombre } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { statsHeros, xpPourNiveau, pointsLibres, depenserPoint, objetHeros } from './heros.js';
import { VOIES, RANG_MAX_VOIE, NIVEAUX, NOMS_BONUS, EMPLACEMENTS_HEROS, CONSOMMABLES, TEXTES_HEROS as T } from '../data/heros.js';

const remplir = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const signe = (n) => `${n > 0 ? '+' : '−'}${Math.abs(n)} %`;
export const texteBonus = (b) => Object.entries(b || {}).map(([k, q]) => `${NOMS_BONUS[k] || k} ${signe(q)}`).join(', ');

// --- Portrait (provisoire, en attendant heros3d.js d'EV) -------------------------------------
const LAMPES = {
  frontale: { r: 0.5, a: 0.35, c: '255,217,154' },
  torche: { r: 0.7, a: 0.45, c: '255,217,154' },
  projecteur: { r: 0.85, a: 0.55, c: '255,179,71' },
  phareportatif: { r: 1.1, a: 0.65, c: '255,190,110' },
};
const ARMURES = {
  combinaison: { epaule: 0.0, teinte: ['#606260', '#2a2c2b'], plaques: 0 },
  gilet: { epaule: 0.04, teinte: ['#6b6156', '#2c2722'], plaques: 2 },
  plaques: { epaule: 0.07, teinte: ['#825336', '#372519'], plaques: 4 },
  exo: { epaule: 0.12, teinte: ['#858682', '#242626'], plaques: 6 },
};
// EV : portrait 3D chargé une fois ; chaque appel en attente est redessiné à l'arrivée.
let portrait3d = null, chargement3d = null;
// La gueule de Kael en gros plan (fiche) ; en attendant ou sans WebGL : son portrait en combinaison.
export function dessinerVisageHeros(canvas, equipement) {
  import('./heros3d.js').then((m) => { if (canvas.isConnected) m.dessinerVisage(canvas, equipement); }, () => dessinerPortraitHeros(canvas, equipement));
}
export function dessinerPortraitHeros(canvas, equipement = {}) {
  if (portrait3d) {
    try { portrait3d(canvas, equipement); return; } catch { /* dessin 2D ci-dessous */ }
  } else if (chargement3d !== false) {
    chargement3d ||= import('./heros3d.js').then((m) => { portrait3d = m.dessinerPortrait; }, () => { chargement3d = false; });
    chargement3d.then?.(() => { if (portrait3d && canvas.isConnected) dessinerPortraitHeros(canvas, equipement); });
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || Number(canvas.getAttribute('width')) || 160;
  const h = canvas.clientHeight || Number(canvas.getAttribute('height')) || 200;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  const x = canvas.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const L = LAMPES[equipement.lampe] || LAMPES.frontale;
  const A = ARMURES[equipement.armure] || ARMURES.combinaison;
  // Fond : pénombre chaude, halo de la lampe.
  const f = x.createRadialGradient(w * 0.5, h * 0.3, 2, w * 0.5, h * 0.4, h * 0.9);
  f.addColorStop(0, '#281b10'); f.addColorStop(1, '#030303');
  x.fillStyle = f; x.fillRect(0, 0, w, h);
  const halo = x.createRadialGradient(w * 0.5, h * 0.3, 1, w * 0.5, h * 0.3, h * 0.55 * L.r);
  halo.addColorStop(0, `rgba(${L.c},${L.a})`); halo.addColorStop(1, `rgba(${L.c},0)`);
  x.fillStyle = halo; x.fillRect(0, 0, w, h);
  // Arme à l'épaule (derrière le corps).
  const arme = equipement.arme || 'pistolet';
  x.save();
  x.translate(w * 0.78, h * 0.95); x.rotate(-0.42);
  x.fillStyle = '#1c1d1c'; x.strokeStyle = '#000000';
  const lg = { pistolet: 0.22, cloueur: 0.38, decoupeuse: 0.5, lancearc: 0.62 }[arme] || 0.22;
  x.fillRect(-w * 0.035, -h * lg, w * 0.07, h * lg);
  if (arme === 'decoupeuse' || arme === 'lancearc') { x.fillStyle = arme === 'lancearc' ? '#a2b7ca' : '#ef9353'; x.fillRect(-w * 0.02, -h * lg - 4, w * 0.04, 5); }
  x.restore();
  // Épaules et torse.
  const e = A.epaule;
  const corps = x.createLinearGradient(0, h * 0.7, w, h);
  corps.addColorStop(0, A.teinte[0]); corps.addColorStop(1, A.teinte[1]);
  x.beginPath();
  x.moveTo(w * (0.05 - e), h); x.lineTo(w * (0.13 - e), h * (0.74 - e));
  x.quadraticCurveTo(w * 0.5, h * (0.62 - e), w * (0.87 + e), h * (0.74 - e)); x.lineTo(w * (0.95 + e), h); x.closePath();
  x.fillStyle = corps; x.fill(); x.strokeStyle = '#000000'; x.stroke();
  x.strokeStyle = 'rgba(0, 0, 0,.6)'; x.lineWidth = 1.5;
  for (let i = 0; i < A.plaques; i++) {
    const t = (i + 1) / (A.plaques + 1);
    x.beginPath(); x.moveTo(w * (0.15 + 0.7 * t), h * 0.75); x.lineTo(w * (0.15 + 0.7 * t), h); x.stroke();
  }
  x.lineWidth = 1;
  // Casque.
  const casque = x.createLinearGradient(w * 0.25, h * 0.1, w * 0.75, h * 0.7);
  casque.addColorStop(0, '#93948f'); casque.addColorStop(0.5, '#3f4141'); casque.addColorStop(1, '#0f1010');
  x.beginPath();
  x.moveTo(w * 0.22, h * 0.47); x.quadraticCurveTo(w * 0.22, h * 0.12, w * 0.5, h * 0.11);
  x.quadraticCurveTo(w * 0.78, h * 0.12, w * 0.78, h * 0.47); x.lineTo(w * 0.73, h * 0.65);
  x.quadraticCurveTo(w * 0.5, h * 0.75, w * 0.27, h * 0.65); x.closePath();
  x.fillStyle = casque; x.fill(); x.strokeStyle = '#000000'; x.stroke();
  // Visière ambre et reflet.
  x.beginPath();
  x.moveTo(w * 0.29, h * 0.36); x.lineTo(w * 0.71, h * 0.36); x.lineTo(w * 0.66, h * 0.48); x.lineTo(w * 0.34, h * 0.48); x.closePath();
  const vis = x.createLinearGradient(0, h * 0.36, 0, h * 0.48);
  vis.addColorStop(0, '#fbdaa2'); vis.addColorStop(1, '#ad6e34');
  x.fillStyle = vis; x.fill();
  x.fillStyle = 'rgba(255, 255, 255,.35)'; x.fillRect(w * 0.33, h * 0.375, w * 0.12, h * 0.012);
  // Lampe sur le casque.
  x.beginPath(); x.arc(w * 0.5, h * 0.2, w * 0.035 * (0.8 + L.r * 0.4), 0, Math.PI * 2);
  x.fillStyle = `rgb(${L.c})`; x.fill();
  // Grille du respirateur.
  x.strokeStyle = '#643d25'; x.lineWidth = 2.5;
  x.beginPath(); x.moveTo(w * 0.36, h * 0.57); x.lineTo(w * 0.44, h * 0.57); x.moveTo(w * 0.56, h * 0.57); x.lineTo(w * 0.64, h * 0.57); x.stroke();
  x.lineWidth = 1;
}

// --- Morceaux réutilisés ---------------------------------------------------------------------
export function blocNiveau(etat) {
  const h = etat.heros;
  const max = h.niveau >= NIVEAUX.max;
  const seuil = xpPourNiveau(h.niveau);
  const part = max ? 1 : h.experience / seuil;
  const libres = pointsLibres(etat);
  return el('div', { class: 'hr-niveau' },
    el('div', { class: 'hr-niveau-ligne' },
      el('strong', { class: 'hr-niveau-n' }, remplir(T.niveau, { n: h.niveau })),
      el('span', { class: 'hr-xp-texte' }, max ? T.niveauMax : remplir(T.xp, { x: nombre(h.experience), max: nombre(seuil) }))),
    el('div', { class: 'hr-xp', role: 'meter', 'aria-label': 'Expérience', 'aria-valuemin': '0', 'aria-valuemax': String(max ? 1 : seuil), 'aria-valuenow': String(max ? 1 : h.experience) },
      el('span', { class: 'hr-xp-rempli', style: `width:${(part * 100).toFixed(1)}%` })),
    el('span', { class: `hr-points${libres ? ' hr-points-libres' : ''}` }, libres ? remplir(T.points, { n: libres }) : T.aucunPoint));
}

const UNITES = { porteeLampe: ' m', vitesse: ' %' };
const fmt = (k, v) => `${String(v).replace('.', ',')}${UNITES[k] || ''}`;
export function blocStats(etat, apercu = null) {
  const s = statsHeros(etat);
  return el('dl', { class: 'hr-stats' }, Object.entries(T.statsNoms).map(([k, nom]) => {
    const a = apercu?.[k];
    const change = a !== undefined && a !== s[k];
    return el('div', { class: change ? (a > s[k] ? 'hr-mieux' : 'hr-moins') : '' },
      el('dt', {}, nom),
      el('dd', { 'data-stat': k }, fmt(k, s[k]), change ? el('span', { class: 'hr-apercu' }, ` → ${fmt(k, a)}`) : null));
  }));
}

export function blocVoies(etat, { depenser } = {}) {
  const libres = pointsLibres(etat);
  return el('div', { class: 'hr-voies' }, VOIES.map((v) => {
    const rang = etat.heros.voies[v.id];
    const plein = rang >= RANG_MAX_VOIE;
    return el('section', { class: 'hr-voie', 'data-voie': v.id, style: `--voie:${v.couleur}`, 'aria-label': v.nom },
      el('header', { class: 'hr-voie-tete' },
        el('h3', { class: 'hr-voie-nom' }, v.nom),
        el('span', { class: 'hr-voie-rang' }, remplir(T.rang, { n: rang, max: RANG_MAX_VOIE })),
        depenser ? el('button', {
          class: `bouton hr-investir${libres && !plein ? ' bouton-principal' : ''}`, type: 'button', 'data-voie': v.id,
          disabled: !libres || plein || undefined, 'aria-label': remplir(T.depenserAide, { voie: v.nom }),
          onclick: () => depenser(v.id),
        }, plein ? T.voieMax : `+1`) : null),
      el('ol', { class: 'hr-competences' }, v.competences.map((c) => el('li', {
        class: `hr-comp${rang >= c.rang ? ' hr-acquise' : rang + 1 === c.rang ? ' hr-suivante' : ''}${c.active ? ' hr-active' : ''}`, 'data-comp': c.id,
        title: c.active ? c.description : texteBonus(c.bonus),
      },
      el('span', { class: 'hr-comp-rang', 'aria-hidden': 'true' }, String(c.rang)),
      el('span', { class: 'hr-comp-nom' }, c.nom),
      el('span', { class: 'hr-comp-effet' }, c.active ? `${T.active} · ${remplir(T.recharge, { n: c.recharge })}` : texteBonus(c.bonus))))));
  }));
}

// Dépense d'un point (fiche, Atelier) ; renvoie le résultat de depenserPoint.
export function investir(voie) {
  let r = { ok: false };
  partie.modifier((e) => { r = depenserPoint(e, voie); });
  if (!r.ok) return r;
  partie.sauverMaintenant();
  const v = VOIES.find((x) => x.id === voie);
  ecrans.message(r.competence ? remplir(T.competenceAcquise, { nom: r.competence.nom }) : remplir(T.pointDepense, { voie: v.nom, n: r.rang }));
  return r;
}

export function blocEquipement(etat) {
  return el('ul', { class: 'hr-equipement' }, EMPLACEMENTS_HEROS.map((e) => {
    const o = objetHeros(etat.heros.equipement[e.id]);
    return el('li', { 'data-empl': e.id }, o?.tir ? el('img', { class: 'hr-arme-image', src: new URL(`../assets/armes/${o.id}.webp`, import.meta.url).href, width: 640, height: 280, alt: '' }) : null, el('span', { class: 'texte-secondaire' }, e.nom), el('strong', {}, o?.nom || '—'));
  }));
}
function blocConsommables(etat) {
  return el('ul', { class: 'hr-conso-liste' }, CONSOMMABLES.map((c) =>
    el('li', {}, el('span', {}, c.nom), el('strong', { 'data-conso': c.id }, `${etat.consommables[c.id] || 0}`))));
}

// --- Fenêtre ---------------------------------------------------------------------------------
export function ouvrirFicheHeros({ atelier } = {}) {
  const etat = partie.etat;
  if (!etat) return () => {};
  const portrait = el('canvas', { class: 'hr-portrait', width: 150, height: 188, 'aria-hidden': 'true' });
  const corps = el('div', { class: 'hr-fiche' });
  let fermer = () => {};
  const dessiner = () => {
    const e = partie.etat;
    if (!e) return;
    const focus = document.activeElement?.dataset?.voie;
    corps.replaceChildren(
      el('div', { class: 'hr-fiche-g' },
        el('div', { class: 'hr-identite' }, portrait,
          el('div', { class: 'hr-identite-texte' },
            el('h3', { class: 'hr-nom' }, T.nom), el('span', { class: 'hr-metier' }, T.metier), blocNiveau(e))),
        el('h4', { class: 'hr-sous-titre' }, T.stats), blocStats(e),
        el('h4', { class: 'hr-sous-titre' }, T.consommables), blocConsommables(e),
        el('p', { class: 'hr-histoire' }, T.histoire)),
      el('div', { class: 'hr-fiche-d' }, blocVoies(e, { depenser: (v) => investir(v) }), blocEquipement(e)));
    if (portrait.dataset.fait) dessinerVisageHeros(portrait, e.heros.equipement);
    if (focus) corps.querySelector(`.hr-investir[data-voie="${focus}"]`)?.focus({ preventScroll: true });
  };
  const retirer = partie.surChangement(() => { if (corps.isConnected) dessiner(); });
  const actions = [{ texte: T.fermer, principal: !atelier }];
  if (atelier) actions.unshift({ texte: T.ouvrirAtelier, principal: true, action: (f) => { f(); atelier(); } });
  fermer = ecrans.fenetre({ titre: T.ficheTitre, contenu: corps, classe: 'fenetre-heros', actions });
  corps.closest('dialog')?.addEventListener('close', retirer, { once: true });
  dessiner();
  // Le canvas n'a sa taille CSS qu'une fois la fenêtre ouverte.
  requestAnimationFrame(() => { portrait.dataset.fait = '1'; dessinerVisageHeros(portrait, partie.etat?.heros.equipement || {}); });
  return () => { retirer(); fermer(); };
}
