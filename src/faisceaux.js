// Les faisceaux rallumés de la base (étape EC), et les fenêtres d'arrivée à la base qui vont
// avec.
//
// - creerFaisceaux() -> { element, entrer(lanterne), sortir(), allumer(sid) } : un canvas
//   par-dessus le ciel (sous l'interface), où chaque secteur repris envoie depuis la lanterne
//   un faisceau fixe à sa couleur, qui respire doucement. Dessiné à 20 images/s au plus,
//   seulement quand la base est affiché et qu'un faisceau est rallumé (sinon rien ne tourne). allumer(sid) : le faisceau d'un secteur qu'on vient
//   de reprendre apparaît en fondu, une fois les fenêtres fermées.
// - fenetresSecteurs({ faisceaux }) : à l'entrée à la base, montre ce qui attend : le message
//   de migration (etat.secteurs.annonce, une seule fois), puis pour chaque gardien abattu dont
//   le faisceau n'a pas été montré (etat.secteurs.faisceaux), « La base rallume un
//   faisceau » avec la réponse provisoire à la question du secteur et le secteur suivant.
//   Renvoie true si une fenêtre s'ouvre (ou attend) : apres() est appelé quand tout est vu
//   (la base y vérifie sa crise).
// - texteSecteurPhare(etat) -> { long, court, depart } : la ligne sous les réserves.

import { derniersMots } from './coeur.js';
import { el } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { secteur, secteurCourant, progression, lieuDepart, tousObjectifs, LIEUX_LISTE } from './secteurs.js';
import { ouvrirCartographie } from './cartographie.js';
import { quais } from './tracteur.js';
import { LISTE_SURVIVANTS, etatSurvivant } from './phareVivant.js';
import { LEGENDES } from '../data/tracteur.js';
import { TEXTES_SECTEURS } from '../data/textesSecteurs.js';

const T = TEXTES_SECTEURS.phare;
const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
const moinsAnim = window.matchMedia('(prefers-reduced-motion: reduce)');
// Direction de chaque faisceau (radians, 0 = droite, -π/2 = haut) : presque à l'horizontale,
// de part et d'autre de la lanterne, pour passer dans le ciel entre les réserves et les modules.
export const ANGLES = { 1: -2.96, 2: -0.18, 3: -2.72, 4: -0.42 };
const DUREE_FONDU = 2600;

export function creerFaisceaux() {
  const c = el('canvas', { class: 'phare-faisceaux', 'aria-hidden': 'true' });
  const x = c.getContext('2d');
  let lanterne = null, actif = false, raf = 0, dernier = 0, t0 = performance.now();
  const fondus = new Map(); // sid -> instant du début du fondu (null : attend la fermeture des fenêtres)

  function taille() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const l = window.innerWidth, h = window.innerHeight;
    if (c.width !== Math.round(l * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(l * dpr); c.height = Math.round(h * dpr); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [l, h];
  }
  let vide = true; // rien de dessiné : rien à effacer
  function dessiner(t) {
    const s = partie.etat?.secteurs;
    // Aucun faisceau rallumé : la boucle s'arrête (allumer() la relance).
    if (!s?.faisceaux?.length) { if (!vide) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); vide = true; } raf = 0; return; }
    raf = actif ? requestAnimationFrame(dessiner) : 0;
    if (t - dernier < 48) return; // 20 images/s suffisent à une lumière qui respire
    dernier = t;
    const [l, h] = taille();
    x.clearRect(0, 0, l, h);
    vide = false;
    if (!lanterne) return;
    const r = lanterne.getBoundingClientRect();
    if (!r.width) return;
    const ox = r.left + r.width / 2, oy = r.top + r.height * (63 / 140);
    const fenetre = Boolean(document.querySelector('dialog[open]'));
    const sec = (t - t0) / 1000;
    const longueur = Math.hypot(l, h);
    x.globalCompositeOperation = 'lighter';
    for (const sid of s.faisceaux) {
      const S = secteur(sid);
      if (!S) continue;
      let k = 1;
      if (fondus.has(sid)) {
        if (fondus.get(sid) === null && !fenetre) fondus.set(sid, t);
        const d = fondus.get(sid);
        k = d === null ? 0 : Math.min(1, (t - d) / DUREE_FONDU);
        if (k >= 1) fondus.delete(sid);
        k = k * k * (3 - 2 * k);
      }
      if (k <= 0) continue;
      const [cr, cg, cb] = rgb(S.couleur);
      const souffle = moinsAnim.matches ? 1 : 0.82 + 0.18 * Math.sin(sec * 0.9 + sid * 1.7);
      const a = (ANGLES[sid] ?? -1.57) + (moinsAnim.matches ? 0 : Math.sin(sec * 0.12 + sid) * 0.03);
      const ouv = 0.055;
      const g = x.createRadialGradient(ox, oy, 2, ox, oy, longueur * 0.9);
      g.addColorStop(0, `rgba(${cr},${cg},${cb},${(0.7 * k * souffle).toFixed(3)})`);
      g.addColorStop(0.35, `rgba(${cr},${cg},${cb},${(0.24 * k * souffle).toFixed(3)})`);
      g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(ox, oy);
      x.lineTo(ox + Math.cos(a - ouv) * longueur, oy + Math.sin(a - ouv) * longueur);
      x.lineTo(ox + Math.cos(a + ouv) * longueur, oy + Math.sin(a + ouv) * longueur);
      x.closePath(); x.fill();
      // Le cœur du faisceau, plus fin et plus vif.
      x.strokeStyle = `rgba(${Math.min(255, cr + 60)},${Math.min(255, cg + 60)},${Math.min(255, cb + 60)},${(0.5 * k * souffle).toFixed(3)})`;
      x.lineWidth = 2;
      x.beginPath(); x.moveTo(ox, oy); x.lineTo(ox + Math.cos(a) * longueur * 0.7, oy + Math.sin(a) * longueur * 0.7); x.stroke();
    }
    x.globalCompositeOperation = 'source-over';
  }
  return {
    element: c,
    entrer(l) { lanterne = l; actif = true; if (!raf) raf = requestAnimationFrame(dessiner); },
    sortir() { actif = false; cancelAnimationFrame(raf); raf = 0; x.clearRect(0, 0, c.width, c.height); },
    allumer(sid) { fondus.set(Number(sid), null); if (actif && !raf) raf = requestAnimationFrame(dessiner); },
  };
}

// Appelle fn quand l'élément (le contenu d'une fenêtre) quitte la page.
function apresFermeture(contenu, fn) {
  const obs = new MutationObserver(() => { if (!contenu.isConnected) { obs.disconnect(); fn(); } });
  obs.observe(document.body, { childList: true });
}

// E11 : le voyage en quelques chiffres, sous la réponse à la dernière question.
function bilanFin(etat) {
  const min = Math.floor((etat.tempsJeuMs || 0) / 60000), h = Math.floor(min / 60);
  const cas = (nom, val) => el('li', {}, el('span', { class: 'bilan-titre' }, nom), el('strong', {}, val));
  return el('div', { class: 'secteurs-fin' }, el('span', { class: 'bilan-titre' }, T.finBilan),
    el('ul', {},
      cas(T.finTemps, h ? `${h} h ${String(min % 60).padStart(2, '0')}` : `${min} min`),
      cas(T.finExpeditions, String(etat.expeditions || 0)),
      cas(T.finGalaxies, `${etat.secteurs.visites.length} / ${LIEUX_LISTE.length}`),
      cas(T.finSurvivants, `${LISTE_SURVIVANTS.filter((s) => etatSurvivant(etat, s.id) !== 'inconnu').length} / ${LISTE_SURVIVANTS.length}`),
      cas(T.finIndices, `${etat.secteurs.objectifs.length} / ${tousObjectifs().length}`),
      cas(T.finEpaves, `${quais(etat).length} / ${LEGENDES.length}`)));
}

export function fenetresSecteurs({ faisceaux, apres = () => {} }) {
  const s = partie.etat?.secteurs;
  if (!s || (!s.annonce && !s.gardiens.some((g) => !s.faisceaux.includes(g)))) return false;
  // Une fenêtre est déjà ouverte (le bilan de l'expédition, par exemple) : on attend.
  if (document.querySelector('dialog[open]')) {
    setTimeout(() => { if (ecrans.actuel === 'phare' && !fenetresSecteurs({ faisceaux, apres })) apres(); }, 500);
    return true;
  }
  const ensuite = (contenu) => apresFermeture(contenu, () => setTimeout(() => {
    if (ecrans.actuel === 'phare' && !fenetresSecteurs({ faisceaux, apres })) apres();
  }, 400));
  if (s.annonce) {
    const a = s.annonce;
    partie.modifier((e) => { e.secteurs.annonce = null; });
    partie.sauverMaintenant();
    const noms = a.gardiens.map((sid) => secteur(sid)?.nom).filter(Boolean);
    const contenu = el('div', { class: 'secteurs-annonce' },
      el('p', {}, T.migrationTexte),
      el('p', {}, T.migrationRecord.replace('{record}', a.record).replace('{visites}', a.visites)),
      el('p', {}, noms.length ? T.migrationGardiens.replace('{liste}', noms.join(', ')) : T.migrationRien),
      el('p', { class: 'texte-secondaire' }, T.migrationGarde));
    ecrans.fenetre({ titre: T.migrationTitre, contenu, classe: 'fenetre-annonce-secteurs', actions: [
      { texte: T.migrationPlusTard },
      { texte: T.migrationOk, principal: true, action: (f) => { f(); ouvrirCartographie(); } }] });
    ensuite(contenu);
    return true;
  }
  const sid = s.gardiens.find((g) => !s.faisceaux.includes(g));
  if (sid === undefined) return false;
  const S = secteur(sid), suivant = secteur(sid + 1);
  partie.modifier((e) => { e.secteurs.faisceaux.push(sid); });
  partie.sauverMaintenant();
  faisceaux.allumer(sid);
  const fin = S.repaire.source ? bilanFin(partie.etat) : null; // E11
  const contenu = el('div', { class: 'secteurs-faisceau', style: `--secteur:${S.couleur}` },
    el('p', { class: 'faisceau-texte' }, (S.repaire.source ? T.finTexte : T.faisceauTexte).replace('{nom}', S.nom).replace('{couleur}', T.couleurs[sid] || '')),
    el('div', { class: 'faisceau-question' },
      el('span', { class: 'bilan-titre' }, T.question),
      el('strong', {}, S.question.texte),
      el('span', { class: 'bilan-titre' }, T.reponseProvisoire),
      el('p', {}, S.question.reponse)),
    el('p', { class: 'faisceau-mots' }, derniersMots(partie.etat, sid)), // ce que gardait le gardien
    fin,
    el('p', { class: 'faisceau-suivant' }, suivant
      ? T.suivant.replace('{nom}', suivant.nom).replace('{entree}', suivant.galaxies[0].nom) : T.dernier));
  ecrans.fenetre({ titre: fin ? T.finTitre : T.faisceauTitre, contenu, classe: 'fenetre-faisceau', actions: [
    { texte: T.continuer },
    { texte: T.voirCarto, principal: true, action: (f) => { f(); ouvrirCartographie({ secteurVu: suivant?.id || sid }); } }] });
  ensuite(contenu); // un autre faisceau (ou la crise) après celui-ci
  return true;
}

export function texteSecteurPhare(etat) {
  const S = secteurCourant(etat);
  const p = progression(etat, S.id);
  const rempl = (t) => t.replace('{n}', S.id).replace('{nom}', S.nom).replace('{i}', Math.min(p.indices, p.requis)).replace('{r}', p.requis);
  return {
    long: rempl(p.libere ? T.secteurRepris : T.secteur),
    court: rempl(T.secteurCourt),
    depart: T.depart.replace('{nom}', lieuDepart(etat).nom),
  };
}
