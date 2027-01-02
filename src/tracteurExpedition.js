// Le rayon tracteur en expédition (étape RT) : débris ramassés par le grappin de bord, épave
// légendaire repérée, panneau, remorquage jusqu'au faisceau de la base. expedition.js crée cet
// objet et l'appelle à quelques moments précis (comme chapitreExpedition.js) ; les règles sont
// dans src/tracteur.js, les nombres et les textes dans data/tracteur.js.
//
// const t = creerTracteurExpedition(hote) ; hote (expedition.js) :
//   galaxie(), expedition(), vaisseau(), api (celle des panneaux), etatPoi(i),
//   journal(texte, genre), annoncer(titre, texte, ms, danger),
//   encartChange() (l'encart apparaît ou disparaît),
//   viser(x, y) (destination du pilote automatique), arreterDistorsion(), renfort(k, n, d).
// - t.arrivee() : après le chargement d'une galaxie (débris, épave remise où on l'a lâchée,
//   épave déjà à la base retirée). t.maj(dt, { distorsion }) : à chaque pas de jeu.
// - t.exporter(ex) : recopie l'état dans l'expédition, avant chaque écriture.
// - t.ouvrir(p) -> true si p est l'épave légendaire (son panneau s'ouvre).
// - t.bloque(action) -> texte si la remorque empêche 'distorsion' ou 'saut', sinon null.
// - t.vitesse : multiplicateur de vitesse (1 sans remorque) ; t.enRemorque.
// - t.cible : { ref, nom, type } du repère au bord de l'écran (faisceau, ou épave
//   légendaire quand le rayon tracteur est construit), ou null.
// - t.element : encart « en remorque », avec le bouton Lâcher.
// - t.scene : ce que dessine src/tracteur3d.js (tableaux fixes, rien de créé par image) :
//   { debris, tenus, remorque, faisceau, prise, legende }.

import { el, nombre, svg } from './outils.js';
import { partie } from './sauvegarde.js';
import { panneau, entete, vignette, boutons } from './panneaux.js';
import { creerSprites } from './dessins.js';
import { ICONES } from './icones.js';
import { jouer } from './chapitreExpedition.js';
import { etatPlan, plan } from './phareVivant.js';
import { legende, etatLegende, acquise, debrisDe, trajetPhare, voir, amarrer } from './tracteur.js';
import { TEXTES } from '../data/textes.js';
import { TEXTES_ABORDAGE as TA } from '../data/textesAbordage.js';
import { TEXTES_TRACTEUR as T, GRAPPIN, REMORQUAGE as R } from '../data/tracteur.js';

const PLAN = 'rayon-tracteur';
const TENUS = 4; // débris tirés en même temps, au plus
const km = (d) => `${nombre(Math.round(d / 100) * 100)} km`;

export function creerTracteurExpedition(hote) {
  let g = null, p = null, D = null; // l'épave légendaire de la galaxie et sa fiche
  let etat = null;                  // null | { id, x, y, actif, vagues }
  let faisceau = null, prise = null, tVoir = 0, tTexte = 0, resteAffiche = '', dernier = null;
  let ramasses = new Set(), chaine = '';
  const tenus = Array.from({ length: TENUS }, () => ({ d: null, t: 0, x: 0, y: 0, h: 0 }));
  const scene = { debris: [], tenus, remorque: null, faisceau: null, prise: null, legende: null };
  const cible = { ref: null, nom: '', type: '' };
  let sprites = null;

  const pret = () => etatPlan(partie.etat, PLAN) === 'construit';
  const reste = () => (faisceau && p ? Math.max(0, Math.hypot(faisceau.x - p.x, faisceau.y - p.y)) : 0);

  // --- Encart ---------------------------------------------------------------------------
  const nomSuivi = el('strong', { class: 'suivi-crise-nom' }), detail = el('span', { class: 'suivi-crise-detail' });
  const element = el('div', { class: 'suivi-crise suivi-tracteur', 'data-statut': 'attente', role: 'status', hidden: true },
    svg(ICONES.phare, 'viewBox="0 0 24 24" class="icone suivi-crise-icone"'),
    el('span', { class: 'suivi-crise-textes' }, nomSuivi, detail),
    el('button', { class: 'suivi-crise-voir', type: 'button', 'data-lacher': '', onclick: () => lacher() }, T.lacher));
  function majEncart() {
    const oui = Boolean(etat?.actif);
    if (element.hidden === oui) { element.hidden = !oui; hote.encartChange(); }
    if (!oui) { resteAffiche = ''; return; }
    const r = T.suiviReste.replace('{d}', km(reste()));
    if (r === resteAffiche) return;
    resteAffiche = r;
    nomSuivi.textContent = T.suivi.replace('{nom}', D.nom);
    detail.textContent = r;
  }

  // --- Remorque -------------------------------------------------------------------------
  function placer(x, y) { p.x = x; p.y = y; etat.x = x; etat.y = y; }
  function accrocher() {
    if (!p || p.absente || !pret() || etat?.actif) return;
    if (!etat) etat = { id: D.id, x: p.x, y: p.y, actif: true, vagues: 0 };
    etat.actif = true;
    if (hote.remorquer?.()) return; // depuis le poste : le trajet se fait d'un trait
    hote.arreterDistorsion();
    scene.remorque = p; scene.faisceau = faisceau;
    hote.viser(faisceau.x, faisceau.y); // le pilote automatique y mène ; on peut reprendre la main
    jouer('faisceau', { volume: 0.7 });
    hote.annoncer(T.accrocheeTitre, T.accrochee.replace('{nom}', D.nom).replace('{d}', km(reste())), 5000);
    partie.modifier(() => exporter(hote.expedition()));
    partie.sauverMaintenant();
    majEncart();
  }
  function lacher() {
    if (!etat?.actif) return;
    etat.actif = false;
    scene.remorque = null; scene.faisceau = null;
    hote.journal(T.lachee.replace('{nom}', D.nom), 'info');
    jouer('distorsion-fin', { volume: 0.5 });
    partie.modifier(() => exporter(hote.expedition()));
    majEncart();
  }
  function prendre() {
    const id = D.id, nom = D.nom;
    etat = null;
    scene.remorque = null;
    prise = scene.prise = { p, t: 0 };
    p.emportee = true; // plus rien à examiner
    partie.modifier((e) => { amarrer(e, id); exporter(e.expedition); });
    partie.sauverMaintenant();
    jouer('revelation');
    hote.annoncer(T.priseTitre.replace('{nom}', nom), T.prise, 6500);
    hote.journal(T.journalPrise.replace('{nom}', nom), 'gain');
    majEncart();
  }
  function majRemorque(dt) {
    const v = hote.vaisseau();
    const dx = v.x - p.x, dy = v.y - p.y, d = Math.hypot(dx, dy);
    if (d > R.longe) { const k = ((d - R.longe) / d) * Math.min(1, dt * 3); placer(p.x + dx * k, p.y + dy * k); }
    const fait = 1 - reste() / R.trajet;
    const w = R.vagues[etat.vagues];
    if (w && fait >= w.a) {
      hote.renfort(etat.vagues, w.n, R.distanceVague);
      etat.vagues++;
      jouer('nid-vague');
      hote.annoncer(T.vagueTitre, T.vague, 3500, true);
      partie.modifier(() => exporter(hote.expedition()));
    }
    if (Math.hypot(faisceau.x - v.x, faisceau.y - v.y) < R.arrivee) prendre();
  }
  function majPrise(dt) {
    prise.t += dt / R.depart;
    const k = Math.min(1, prise.t);
    p.x += (faisceau.x - p.x) * Math.min(1, dt * 1.6); p.y += (faisceau.y - p.y) * Math.min(1, dt * 1.6);
    p.leve = k * k * 520; p.part = 1 - k * k * 0.85;
    if (k < 1) return;
    p.absente = 'maintenant';
    prise = scene.prise = null; scene.faisceau = null; scene.legende = null;
  }

  // --- Débris ---------------------------------------------------------------------------
  function majDebris(dt, distorsion) {
    const v = hote.vaisseau();
    for (const s of tenus) {
      if (!s.d) continue;
      s.t += dt / GRAPPIN.duree;
      if (s.t >= 1) {
        const d = s.d;
        s.d = null;
        ramasses.add(d.id); chaine = chaine ? `${chaine};${d.id}` : d.id;
        hote.api.ajouterCargaison({ [d.res]: d.n });
        jouer('caisse', { volume: 0.45 });
        continue;
      }
      const k = s.t * s.t * (3 - 2 * s.t);
      s.x = s.d.x + (v.x - s.d.x) * k; s.y = s.d.y + (v.y - s.d.y) * k; s.h = s.d.h * (1 - k);
    }
    if (distorsion) return;
    const portee = pret2 ? GRAPPIN.porteeTracteur : GRAPPIN.portee;
    for (const d of scene.debris) {
      if (d.pris || Math.abs(d.x - v.x) > portee || Math.abs(d.y - v.y) > portee) continue;
      if (Math.hypot(d.x - v.x, d.y - v.y) > portee || hote.etatPoi(d.poi) < 2) continue;
      const s = tenus.find((q) => !q.d);
      if (!s) return;
      if (!ramasses.size) hote.journal(T.grappin, 'info');
      d.pris = true; s.d = d; s.t = 0; s.x = d.x; s.y = d.y; s.h = d.h;
    }
  }
  let pret2 = false; // relu deux fois par seconde

  function exporter(ex) {
    if (!ex) return;
    ex.tracteur = etat ? { ...etat, x: Math.round(etat.x * 10) / 10, y: Math.round(etat.y * 10) / 10 } : null;
    ex.debris = chaine;
  }

  // --- Panneau --------------------------------------------------------------------------
  function ouvrir(q) {
    if (!q.legende || q !== p || p.absente || p.emportee) return false;
    const api = hote.api;
    api.marquerVisite(q);
    noterVue(false);
    sprites ??= creerSprites(Math.min(window.devicePixelRatio || 1, 2));
    const vig = vignette((x) => { const s = sprites.epave, t = s.taille * 1.55; x.drawImage(s, 32 - t / 2, 32 - t / 2, t, t); });
    const { montrer, fermer } = panneau(D.nom);
    const P = plan(PLAN), ep = etatPlan(partie.etat, PLAN), actif = Boolean(etat?.actif), fouillee = Boolean(api.etatEpave(q)?.f);
    const aide = actif ? T.accrochee.replace('{nom}', D.nom).replace('{d}', km(reste()))
      : ep === 'construit' ? T.aide.replace('{d}', km(reste()))
        : `${T.tropLourde} ${ep === 'trouve' ? T.planAConstruire : T.planInconnu.replace('{indice}', P.indice)}`;
    const abord = { texte: TA.aborder, principal: ep !== 'construit' && !fouillee, touche: ep !== 'construit' && !fouillee ? 'interagir' : undefined, desactive: fouillee, id: 'aborder', action: () => { fermer(); api.aborder(q); } };
    montrer([
      entete(vig, D.nom, `${T.type} · ${D.classe}`, { texte: actif ? T.enRemorque : T.type, classe: 'etiquette-indice' }),
      el('p', { class: 'panneau-recit' }, D.recit),
    ], [
      el('div', { class: 'encart encart-indice' }, el('p', {}, aide)),
      el('p', { class: 'texte-secondaire' }, `${T.auQuai} : ${D.effet}`),
      boutons(actif
        ? [{ texte: TEXTES.panneaux.continuer, principal: true, action: fermer }, { texte: T.lacher, id: 'lacher', action: () => { fermer(); lacher(); } }]
        : [ep === 'construit' ? { texte: etat ? T.reprendre : T.remorquer, principal: true, touche: 'interagir', id: 'remorquer', action: () => { fermer(); accrocher(); } } : null,
          abord, { texte: TEXTES.panneaux.plusTard, action: fermer }].filter(Boolean)),
    ]);
    return true;
  }
  function noterVue(annonce) {
    if (etatLegende(partie.etat, D.id) !== 'inconnue') return;
    partie.modifier((e) => { voir(e, D.id); });
    hote.journal(T.journalVue.replace('{nom}', D.nom), 'gain');
    if (annonce) { jouer('indice'); hote.annoncer(T.vueTitre.replace('{nom}', D.nom), pret() ? T.vuePrete : T.vue, 5000); }
  }

  return {
    element, scene, ouvrir, lacher, exporter,
    get enRemorque() { return Boolean(etat?.actif); },
    get vitesse() { return etat?.actif ? R.vitesse : 1; },
    get nom() { return D?.nom || ''; },
    get cible() {
      if (!p || p.absente || prise) return null;
      if (etat?.actif) { cible.ref = faisceau; cible.nom = T.repereFaisceau; cible.type = 'phare'; return cible; }
      if (!pret2 && !etat) return null;
      cible.ref = p; cible.type = 'epave';
      cible.nom = etatLegende(partie.etat, D.id) === 'inconnue' ? T.repereInconnue : T.repere;
      return cible;
    },
    // Depuis le poste : ce que la liste des lieux en montre, et l'arrivée au faisceau.
    get bord() { if (!p || p.absente || p.emportee || (!pret() && hote.etatPoi(p.i) < 2)) return null; const vue = etatLegende(partie.etat, D.id) !== 'inconnue', f = Boolean(hote.api.etatEpave(p)?.f); if (f && !pret()) return null; return { p, nom: vue ? D.nom : T.repereInconnue, pret: pret() && vue }; },
    livrer() { prendre(); p.absente = 'maintenant'; prise = scene.prise = null; },
    bloque(action) {
      if (!etat?.actif) return null;
      return action === 'saut' ? T.bloqueSaut.replace('{nom}', D.nom) : T.bloqueDistorsion;
    },

    arrivee() {
      g = hote.galaxie();
      const ex = hote.expedition();
      prise = null; etat = null; faisceau = null; dernier = null;
      for (const s of tenus) s.d = null;
      chaine = typeof ex.debris === 'string' ? ex.debris : '';
      ramasses = new Set(chaine ? chaine.split(';') : []);
      // La galaxie peut être la même qu'avant un abordage : on repart de la place d'origine.
      p = g.pois.find((q) => q.legende) || null;
      D = p ? legende(p.legende) : null;
      if (p) { if (p.origine) { p.x = p.origine.x; p.y = p.origine.y; } else p.origine = { x: p.x, y: p.y }; p.leve = 0; p.part = 1; p.absente = null; p.emportee = false; }
      scene.debris = [];
      for (const q of g.pois) if (q.type === 'epave') for (const d of debrisDe(q)) if (!ramasses.has(d.id)) { d.poi = q.i; d.pris = false; scene.debris.push(d); }
      scene.remorque = scene.faisceau = scene.prise = scene.legende = null;
      pret2 = pret();
      if (!p) { majEncart(); return; }
      faisceau = { ...trajetPhare(p.origine, g.depart), i: -1 };
      if (acquise(partie.etat, D.id)) { p.absente = 'avant'; majEncart(); return; }
      scene.legende = { p, couleur: D.couleur };
      if (ex.tracteur?.id === D.id) {
        etat = { ...ex.tracteur };
        p.x = etat.x; p.y = etat.y;
        if (etat.actif) { scene.remorque = p; scene.faisceau = faisceau; }
      }
      majEncart();
    },

    maj(dt, { distorsion }) {
      if (!g) return;
      majDebris(dt, distorsion);
      if (prise) { majPrise(dt); return; }
      if (!p || p.absente) return;
      if (etat?.actif) majRemorque(dt);
      tTexte += dt;
      if (tTexte > 0.25) { tTexte = 0; majEncart(); }
      tVoir += dt;
      if (tVoir < 0.5) return;
      tVoir = 0;
      pret2 = pret();
      if (dernier !== hote.etatPoi(p.i)) { dernier = hote.etatPoi(p.i); if (dernier >= 2 && !distorsion) noterVue(true); else if (distorsion) dernier = null; }
    },

    // Essais.
    get etatEssai() {
      return { legende: p ? { id: D.id, i: p.i, x: p.x, y: p.y, absente: p.absente || null, origine: { ...p.origine } } : null, remorque: etat ? { ...etat } : null,
        faisceau: faisceau ? { ...faisceau } : null, prise: Boolean(prise), debris: scene.debris.length, ramasses: ramasses.size, tenus: tenus.filter((s) => s.d).length };
    },
  };
}
