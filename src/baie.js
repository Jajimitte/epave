// Écran de la Baie d'expédition (étape E7b), façon Fallout Shelter : jusqu'à 3 récupérateurs
// non jouables, envoyés seuls en sortie (profondeur jusqu'au record, 30 min, 2 h ou 8 h en
// temps réel, un objet confié). Logique pure : src/baieEtat.js ; chiffres et textes :
// data/baie.js ; phrases du journal : data/journalBaie.js.
//
// - creerBaie({ retour }) -> écran { element, entrer(), sortir() } ; retour() ramène au Phare.
//   À gauche, le quai : une couchette par récupérateur (portrait, trait, état, barre de
//   progression) et les couchettes libres (recruter). À droite, le récupérateur choisi :
//   préparation de la sortie (au quai), journal horodaté (dehors ou au repos), rappel.
// - Veille (toujours active, même en expédition) : une fois par seconde, les sorties terminées
//   sont réglées (butin versé aux réserves, repos, signal noté) et annoncées. À l'ouverture du
//   jeu (horloge.rattraper 'ouverture'), tout est réglé d'un coup et une fenêtre résume les
//   retours et ceux qui sont encore dehors.
// - notesArchives(etat) -> élément « Signaux reçus » pour la fenêtre des Archives, ou null.
// - portraitRecrue(recrue) -> SVG du portrait (tiré de la graine de la recrue).
// - baieEssais.avancer(ms) : pour les essais, recule toutes les heures de la Baie de ms (comme
//   si ce temps avait passé), puis règle.

import { el, svg, nombre, duree as texteDuree } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { horloge } from './horloge.js';
import { fond } from './fond.js';
import { ICONES } from './icones.js';
import { nouvelleGraine, creerAlea } from './alea.js';
import { descente, palier } from './profondeur.js';
import { consommable } from './heros.js';
import {
  candidats, coutRecrutement, recruter, phase, finSortie, envoyer, rappeler, regler, journal,
  estimation, niveauRisque, prochaineFin, accorder, nomTrait, traitDe, dureeDe, objetDe,
} from './baieEtat.js';
import { BAIE, OBJETS_BAIE, TEXTES_BAIE as T } from '../data/baie.js';
import { serviceActif } from './phareVivant.js'; // Rhéa
import { TEXTES_PHARE_VIVANT } from '../data/phareVivant.js';
import { RESSOURCES } from '../data/ressources.js';

const RES = ['ferraille', 'minerai', 'echantillons', 'donnees'];
const nomRes = (id, q = 2) => {
  const n = RESSOURCES.find((r) => r.id === id)?.nom.toLowerCase() || id;
  return q === 1 && id === 'donnees' ? 'donnée' : q === 1 && id === 'echantillons' ? 'échantillon' : n;
};
const icone = (id, classe = 'icone') => svg(ICONES[id] || ICONES.baie, `viewBox="0 0 24 24" class="${classe}"`);
const remplir = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const prenom = (r) => r.nom.split(' ')[0];
const maintenant = () => horloge.maintenant();

// --- Heures -------------------------------------------------------------------------------
const FMT_H = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const FMT_J = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const jour = (t) => { const d = new Date(t); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
export function heure(t) {
  const h = FMT_H.format(new Date(t));
  const ecart = jour(t) - jour(maintenant());
  if (ecart === 0) return h;
  if (ecart === 1) return `${h} demain`;
  if (ecart === -1) return `${h} hier`;
  return `${FMT_J.format(new Date(t))} ${h}`;
}
const dans = (ms) => texteDuree(Math.max(0, ms) + 999);

export function texteButin(butin) {
  const l = RES.filter((id) => butin?.[id] > 0).map((id) => `+${nombre(butin[id])} ${nomRes(id, butin[id])}`);
  return l.join(', ');
}
function pastillesGains(gains, classe = 'ba-gains') {
  const ids = RES.filter((id) => gains?.[id] > 0);
  if (!ids.length) return null;
  return el('span', { class: classe }, ids.map((id) => el('span', { class: `ba-gain ba-g-${id}`, title: nomRes(id) },
    icone(id), `+${nombre(gains[id])}`, el('span', { class: 'visuellement-cache' }, ` ${nomRes(id, gains[id])}`))));
}

// --- Portrait (SVG tiré de la graine) ---------------------------------------------------------
const TENUES = ['#4a433b', '#434544', '#4b4034', '#3b3f39', '#47403c', '#3c3b3b'];
const PEAUX = ['#ac8f75', '#876c57', '#c5a68b', '#6c503e', '#9e7d65', '#795f4c'];
const LUEURS = ['#f4b761', '#9bd994', '#bed0d7', '#d94d3f', '#fbdaa2'];
let numeroPortrait = 0; // identifiants SVG uniques (un même portrait peut être affiché deux fois)
export function portraitRecrue(recrue, classe = 'ba-portrait') {
  const a = creerAlea((recrue.graine >>> 0) || 1);
  const tenue = a.choisir(TENUES), peau = a.choisir(PEAUX), lueur = a.choisir(LUEURS);
  const coiffe = Math.floor(a() * 4);
  const id = `bp${(recrue.graine >>> 0).toString(36)}n${(numeroPortrait += 1)}`;
  const yeux = (y, c = '#120f0d') => `<ellipse cx="42" cy="${y}" rx="3" ry="2" fill="${c}"/><ellipse cx="58" cy="${y}" rx="3" ry="2" fill="${c}"/>`;
  const tete = `<rect x="44" y="66" width="12" height="12" fill="${peau}" opacity=".85"/><ellipse cx="50" cy="52" rx="16" ry="20" fill="${peau}"/>
    <path d="M36 58c4 10 24 10 28 0" fill="none" stroke="#000000" stroke-opacity=".18" stroke-width="3"/>`;
  const coiffes = [
    // Casque fermé à visière.
    `<path d="M29 60c0-30 42-30 42 0v8c0 8-42 8-42 0z" fill="url(#${id}m)" stroke="#191512"/>
     <path d="M33 45h34v11c0 5-34 5-34 0z" fill="#0b0d0f"/>
     <path d="M35 47h30v6c0 3-30 3-30 0z" fill="${lueur}" opacity=".85" filter="url(#${id}f)"/>
     <path d="M31 62h38M50 30v6" stroke="#1d1916" stroke-width="2"/><circle cx="66" cy="38" r="2" fill="${lueur}"/>`,
    // Capuche, visage dans l'ombre, yeux qui luisent.
    `${tete}<path d="M22 74c-4-44 60-44 56 0-6-14-14-28-28-28S28 60 22 74z" fill="#1d1a18" stroke="#0e0c0b"/>
     <path d="M34 40c4-6 28-6 32 0v10H34z" fill="#000000" opacity=".55"/>${yeux(50, lueur)}`,
    // Casque ouvert et respirateur.
    `${tete}${yeux(48)}<path d="M31 50c0-26 38-26 38 0h-5c0-18-28-18-28 0z" fill="url(#${id}m)" stroke="#191512"/>
     <rect x="38" y="56" width="24" height="14" rx="5" fill="#2b2621" stroke="#15120f"/>
     <path d="M43 60v6M48 60v6M53 60v6M58 60v6" stroke="#4d453d" stroke-width="1.5"/><circle cx="62" cy="58" r="1.6" fill="${lueur}"/>`,
    // Crâne ras, cicatrice, lampe frontale.
    `${tete}${yeux(50)}<path d="M34 44c0-16 32-16 32 0-6-6-26-6-32 0z" fill="#29241f"/>
     <path d="M34 44h32" stroke="#3a332c" stroke-width="4"/><circle cx="50" cy="42" r="3.2" fill="${lueur}" filter="url(#${id}f)"/>
     <path d="M57 50l5 12" stroke="#763d26" stroke-width="1.6" opacity=".8"/>`,
  ];
  return svg(`
    <defs>
      <radialGradient id="${id}b" cx=".5" cy=".25" r=".85"><stop offset="0" stop-color="#393027"/><stop offset=".6" stop-color="#161818"/><stop offset="1" stop-color="#090b0d"/></radialGradient>
      <linearGradient id="${id}m" x1="0" x2="1"><stop offset="0" stop-color="#2a2520"/><stop offset=".45" stop-color="#6b6156"/><stop offset="1" stop-color="#221e1a"/></linearGradient>
      <filter id="${id}f" x="-50%" y="-80%" width="200%" height="260%"><feGaussianBlur stdDeviation="1.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <rect width="100" height="110" fill="url(#${id}b)"/>
    <path d="M0 18h100M0 40h100M0 62h100M0 84h100" stroke="#ffffff" stroke-opacity=".025"/>
    <path d="M6 110c2-22 20-32 44-32s42 10 44 32z" fill="${tenue}" stroke="#151210"/>
    <path d="M24 92l10 18M76 92l-10 18" stroke="#c26834" stroke-opacity=".7" stroke-width="3"/>
    <ellipse cx="50" cy="80" rx="19" ry="6" fill="#26221e" stroke="#120f0d"/>
    ${coiffes[coiffe]}
    <path d="M30 70c-6-20 2-40 18-46" fill="none" stroke="#f4b761" stroke-opacity=".35" stroke-width="1.5"/>`,
  `viewBox="0 0 100 110" class="${classe}"`);
}

// Navette amarrée à la couchette (cachée quand elle est dehors : pinces vides, feu ambre).
const NAVETTE = `
  <path d="M6 48h108M14 48v-6M106 48v-6" stroke="#46494a" stroke-width="2" fill="none"/>
  <path d="M30 44l-6 4M90 44l6 4" stroke="#646765" stroke-width="2.5"/>
  <g class="ba-nav-corps">
    <path d="M18 30c6-12 22-16 48-16h22c10 0 18 6 20 16-2 9-10 14-20 14H40c-12 0-20-6-22-14z" fill="#343635" stroke="#737572"/>
    <path d="M70 15h18c8 0 14 5 16 12H74z" fill="#f4b761" opacity=".75"/>
    <path d="M40 22h28M36 36h44" stroke="#515453" stroke-width="1.5"/>
    <path d="M24 26h10v10H24z" fill="#c26834" opacity=".8"/>
    <path d="M12 28h8v6h-8z" fill="#1f2120" stroke="#737572"/><path d="M4 29h8v4H4z" fill="#f4b761" opacity=".35"/>
  </g>
  <circle class="ba-nav-feu" cx="60" cy="52" r="2.6" fill="#f4b761"/>`;
const navette = () => svg(NAVETTE, 'viewBox="0 0 120 60" class="ba-navette"');

// --- Annonces ---------------------------------------------------------------------------
let derniereAnnonce = '', tAnnonce = 0;
function annoncer(t, d) {
  const m = performance.now();
  if (t === derniereAnnonce && m - tAnnonce < 3500) return;
  derniereAnnonce = t; tAnnonce = m;
  ecrans.message(t, d);
}
function texteRetour(x, avecButin = true) {
  const r = x.recrue;
  const l = [avecButin ? accorder(Object.keys(x.butin).length ? T.rentre : T.rentreRien, r, { butin: texteButin(x.butin) })
    : accorder(T.rentreDe, r, { p: x.sortie.profondeur })];
  if (x.blessure) l.push(accorder(T.rentreBlesse, r, { h: heure(x.reposJusqua) }));
  if (x.signal) l.push(T.signalRecu);
  return l.join(' ');
}

// --- Veille : règle les sorties terminées --------------------------------------------------
const abonnesRetours = new Set();
function reglerMaintenant() {
  const e = partie.etat;
  if (!e?.baie) return [];
  const t = maintenant();
  if (prochaineFin(e) > t) return [];
  let retours = [];
  partie.modifier((x) => { retours = regler(x, t); });
  partie.sauverMaintenant();
  for (const fn of [...abonnesRetours]) fn(retours);
  return retours;
}
let cumul = 0;
horloge.chaqueImage((dt) => {
  cumul += dt;
  if (cumul < 1) return;
  cumul = 0;
  for (const x of reglerMaintenant()) annoncer(texteRetour(x), 5000);
});
horloge.surRattrapage((ms, raison) => {
  if (raison !== 'ouverture' || !partie.etat?.baie) return;
  const retours = reglerMaintenant();
  if (retours.length) resumeOuverture(ms, retours);
});

function resumeOuverture(ms, retours) {
  const t = maintenant();
  const dehors = partie.etat.baie.recrues.filter((r) => r.sortie);
  const contenu = el('div', { class: 'ba-resume' },
    el('p', {}, remplir(T.resumeAbsence, { d: texteDuree(ms) })),
    el('ul', { class: 'ba-resume-liste' }, retours.map((x) => el('li', {},
      portraitRecrue(x.recrue, 'ba-portrait ba-portrait-mini'),
      el('div', {}, el('p', {}, texteRetour(x, false)), pastillesGains(x.butin))))),
    dehors.length ? el('p', { class: 'texte-secondaire' }, dehors.map((r) => accorder(T.resumeDehors, r,
      { etat: remplir(T.retourDans, { d: dans(finSortie(r.sortie) - t) }) })).join(' ')) : null);
  const actions = [{ texte: T.fermer }];
  if (!partie.etat.expedition && partie.etat.modules.baie?.construit) {
    actions.push({ texte: T.voirBaie, principal: true, action: (fermer) => { fermer(); ecrans.afficher('baie'); } });
  } else actions[0].principal = true;
  ecrans.fenetre({ titre: T.resumeTitre, contenu, actions, classe: 'fenetre-baie' });
}

export const baieEssais = {
  avancer(ms) {
    partie.modifier((e) => {
      for (const r of e.baie?.recrues || []) {
        if (r.reposJusqua) r.reposJusqua -= ms;
        for (const s of [r.sortie, r.derniere]) {
          if (!s) continue;
          s.departLe -= ms;
          if (s.rappelLe !== null) s.rappelLe -= ms;
          if (s.finLe) s.finLe -= ms;
        }
      }
    });
    return reglerMaintenant();
  },
  regler: reglerMaintenant,
};

// --- Archives : signaux reçus ---------------------------------------------------------------
const FMT_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
export function notesArchives(etat) {
  const s = etat?.baie?.signaux || [];
  if (!s.length) return null;
  return el('div', { class: 'ba-archives' },
    el('h3', { class: 'ch-sous-titre' }, T.signauxTitre),
    el('ul', { class: 'ba-signaux' }, [...s].reverse().slice(0, 4).map((x) => el('li', {},
      el('strong', {}, T.signalNote), ' ',
      el('span', { class: 'texte-secondaire' }, remplir(T.signalDetail, { nom: x.nom.split(' ')[0], p: x.profondeur, date: FMT_DATE.format(new Date(x.le)) }))))),
    s.length > 4 ? el('p', { class: 'texte-secondaire' }, `+ ${s.length - 4}`) : null);
}

// --- Journal (liste horodatée qui tient dans sa place) -----------------------------------------
function ligneJournal(l) {
  return el('li', { class: `ba-ligne ba-l-${l.type}` },
    el('time', { class: 'ba-heure', datetime: new Date(l.le).toISOString() }, FMT_H.format(new Date(l.le))),
    el('span', { class: 'ba-ligne-texte' }, l.texte, pastillesGains(l.gains)));
}
function ouvrirJournal(recrue, sortie) {
  const lignes = journal(recrue, sortie, maintenant());
  ecrans.fenetre({
    titre: accorder(T.journalDe, recrue),
    classe: 'fenetre-baie',
    contenu: el('ol', { class: 'ba-journal ba-journal-complet' }, lignes.map(ligneJournal)),
    actions: [{ texte: T.fermer, principal: true }],
  });
}
// Vrai si une ligne visible dépasse le bas de la liste.
function depasse(liste) {
  const bas = liste.getBoundingClientRect().bottom + 1;
  return [...liste.children].some((x) => !x.hidden && x.getBoundingClientRect().bottom > bas);
}
// Remplit la liste ; si elle déborde, cache les plus anciennes (sauf le départ) et propose
// de tout lire dans une fenêtre.
function remplirJournal(liste, recrue, sortie, lignes) {
  liste.replaceChildren(...lignes.map(ligneJournal));
  if (!depasse(liste)) return;
  const items = [...liste.children];
  let caches = 0;
  const plus = el('li', { class: 'ba-plus' }, el('button', { class: 'bouton ba-tout-lire', type: 'button', onclick: () => ouvrirJournal(recrue, sortie) }));
  liste.insertBefore(plus, items[1] || null);
  for (let i = 1; i < items.length - 1 && depasse(liste); i++) {
    items[i].hidden = true;
    caches += 1;
    plus.firstChild.textContent = `${remplir(T.plusAnciennes, { n: caches })} · ${T.toutLire}`;
  }
  if (depasse(liste)) { items[0].hidden = true; caches += 1; plus.firstChild.textContent = `${remplir(T.plusAnciennes, { n: caches })} · ${T.toutLire}`; }
}

// --- Écran -----------------------------------------------------------------------------------
export function creerBaie({ retour }) {
  const valeurs = {};
  const barre = el('div', { class: 'ch-ressources', role: 'group', 'aria-label': 'Réserves du Phare' },
    RES.map((id) => {
      valeurs[id] = el('span', { class: 'ch-res-valeur' }, '0');
      return el('span', { class: `ch-res ch-res-${id}`, title: RESSOURCES.find((r) => r.id === id).nom },
        icone(id), el('span', { class: 'ch-res-nom' }, RESSOURCES.find((r) => r.id === id).nom), valeurs[id]);
    }));
  const bRetour = el('button', { class: 'bouton ch-retour', type: 'button', title: T.retourAide, onclick: () => retour() },
    svg('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>', 'viewBox="0 0 24 24" class="icone"'),
    el('span', {}, T.retour));
  const sousTitre = el('span', { class: 'ch-sur' });
  const couchettes = el('div', { class: 'ba-couchettes', role: 'list' });
  const detail = el('section', { class: 'ch-baie ba-detail', 'aria-live': 'polite' });
  const element = el('section', { id: 'ecran-baie', class: 'ecran', 'aria-labelledby': 'ba-titre' },
    el('header', { class: 'ch-haut' }, bRetour,
      el('div', { class: 'ch-titres' }, el('h2', { id: 'ba-titre' }, T.titre), sousTitre), barre),
    el('div', { class: 'ba-corps' },
      el('section', { class: 'ch-baie ba-quai', 'aria-label': T.quai },
        el('h3', { class: 'ch-sous-titre' }, T.quai), couchettes),
      detail));
  element.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.querySelector('dialog[open]')) { e.preventDefault(); retour(); }
  });

  let choisi = null;          // id de la recrue désignée
  const reglages = new Map(); // id -> { profondeur, duree, objet } (mémorisés le temps de la partie)
  const cartes = new Map();   // id -> { carte, etat, barre }
  let signatureQuai = '', signatureDetail = '';
  let majDetail = null;       // mise à jour légère (comptes à rebours) du panneau de droite

  const recrues = () => partie.etat?.baie?.recrues || [];
  const recrue = (id) => recrues().find((r) => r.id === id) || null;

  function texteEtat(r, t) {
    const ph = phase(r, t);
    if (ph === 'sortie') return { ph, texte: remplir(accorder(T.enSortie, r), { p: r.sortie.profondeur }), sous: remplir(T.retourDans, { d: dans(finSortie(r.sortie) - t) }) };
    if (ph === 'rappel') return { ph, texte: accorder(T.enRappel, r), sous: remplir(T.retourDans, { d: dans(finSortie(r.sortie) - t) }) };
    if (ph === 'repos') return { ph, texte: r.blesse ? accorder(T.blesse, r) : T.auRepos, sous: accorder(remplir(T.pretDans, { d: dans(r.reposJusqua - t) }), r) };
    return { ph, texte: accorder(T.auQuai, r), sous: r.sorties ? remplir(r.sorties > 1 ? T.sortiesN : T.sortie1, { n: r.sorties }) : accorder(T.aucuneSortieCourt, r) };
  }
  function progression(r, t) {
    if (r.sortie) { const f = finSortie(r.sortie); return Math.min(1, Math.max(0, (t - r.sortie.departLe) / Math.max(1, f - r.sortie.departLe))); }
    if (r.reposJusqua > t && r.derniere) { const d = r.reposJusqua - r.derniere.finLe; return 1 - (r.reposJusqua - t) / Math.max(1, d); }
    return 0;
  }

  // --- Quai (cartes) --------------------------------------------------------------------
  function construireQuai() {
    cartes.clear();
    const liste = recrues();
    const elems = liste.map((r) => {
      const etat = el('span', { class: 'ba-etat' });
      const sous = el('span', { class: 'ba-sous' });
      const barreP = el('span', { class: 'ba-barre', 'aria-hidden': 'true' }, el('i'));
      const carte = el('button', { class: 'ba-carte', type: 'button', role: 'listitem', 'data-id': r.id, onclick: () => choisir(r.id) },
        el('span', { class: 'ba-cadre-portrait' }, portraitRecrue(r)),
        el('span', { class: 'ba-carte-texte' },
          el('strong', { class: 'ba-nom' }, r.nom),
          el('span', { class: 'ba-trait' }, nomTrait(r)),
          etat, sous, barreP),
        navette());
      cartes.set(r.id, { carte, etat, sous, barre: barreP.firstChild });
      return carte;
    });
    for (let i = liste.length; i < BAIE.max; i++) {
      const cout = coutRecrutement(partie.etat.baie);
      const prix = Object.keys(cout).length ? el('span', { class: 'ch-cout' }, Object.entries(cout).map(([id, q]) =>
        el('span', { class: `ch-pastille${(partie.etat.ressources[id] || 0) < q ? ' ch-manque' : ''}` }, icone(id), nombre(q), el('span', { class: 'visuellement-cache' }, ` ${nomRes(id)}`)))) : el('span', { class: 'ba-gratuit' }, T.recruterGratuit);
      elems.push(i === liste.length
        ? el('button', { class: 'ba-carte ba-libre', type: 'button', role: 'listitem', 'data-recruter': '', onclick: ouvrirRecrutement },
          el('span', { class: 'ba-cadre-portrait ba-vide', 'aria-hidden': 'true' }, svg('<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', 'viewBox="0 0 24 24" class="icone"')),
          el('span', { class: 'ba-carte-texte' }, el('strong', { class: 'ba-nom' }, T.couchetteLibre), el('span', { class: 'ba-trait' }, T.recruter), prix))
        : el('div', { class: 'ba-carte ba-libre ba-fermee', role: 'listitem', 'aria-hidden': 'true' },
          el('span', { class: 'ba-cadre-portrait ba-vide' }), el('span', { class: 'ba-carte-texte' }, el('span', { class: 'ba-nom' }, T.couchetteLibre))));
    }
    couchettes.replaceChildren(...elems);
  }
  function majQuai(t) {
    for (const r of recrues()) {
      const c = cartes.get(r.id);
      if (!c) continue;
      const e = texteEtat(r, t);
      if (c.etat.textContent !== e.texte) c.etat.textContent = e.texte;
      if (c.sous.textContent !== e.sous) c.sous.textContent = e.sous;
      c.carte.dataset.phase = e.ph;
      c.carte.setAttribute('aria-pressed', String(r.id === choisi));
      c.barre.style.transform = `scaleX(${progression(r, t).toFixed(4)})`;
    }
  }

  // --- Recrutement ------------------------------------------------------------------------
  // Juste après un engagement, un clic de plus tombe sur la couchette libre suivante : on
  // l'ignore un instant, pour qu'un double clic n'engage pas deux récupérateurs.
  let pauseRecrutement = 0;
  function ouvrirRecrutement() {
    const baie = partie.etat?.baie;
    if (!baie || performance.now() < pauseRecrutement) return;
    if (baie.recrues.length >= BAIE.max) { annoncer(T.plein); return; }
    const cout = coutRecrutement(baie);
    const liste = candidats(baie);
    let fermer = null;
    let engage = false; // un seul engagement par fenêtre (clics frénétiques)
    const contenu = el('div', { class: 'ba-recrutement' },
      el('p', {}, T.recruterTexte),
      el('div', { class: 'ba-candidats' }, liste.map((c, i) => el('div', { class: 'ba-candidat' },
        portraitRecrue(c),
        el('strong', { class: 'ba-nom' }, c.nom),
        el('span', { class: 'ba-trait' }, nomTrait(c)),
        el('span', { class: 'texte-secondaire ba-trait-texte' }, traitDe(c.trait).description),
        el('button', { class: 'bouton bouton-principal', type: 'button', 'data-candidat': i, 'data-focus-fenetre': i === 0 ? '' : undefined,
          onclick: () => { if (!engage && engager(i, () => fermer?.())) engage = true; } },
        Object.keys(cout).length ? `${T.engager} · ${Object.entries(cout).map(([id, q]) => `${q} ${nomRes(id, q)}`).join(', ')}` : T.engager)))));
    fermer = ecrans.fenetre({ titre: T.recruterTitre, contenu, actions: [{ texte: T.annuler }], classe: 'fenetre-baie fenetre-recrutement' });
  }
  function engager(i, fermer) {
    let r = { ok: false };
    if (!partie.etat) return false;
    const avant = partie.etat.baie.recrues.length;
    if (avant >= BAIE.max) { fermer(); return false; }
    partie.modifier((e) => { r = recruter(e, i); });
    if (r.ok) {
      partie.sauverMaintenant();
      pauseRecrutement = performance.now() + 800;
      fermer();
      choisi = r.recrue.id;
      annoncer(accorder(T.recrue, r.recrue));
      rafraichir(true);
      cartes.get(choisi)?.carte.focus({ preventScroll: true });
      return true;
    } else if (r.manque) {
      annoncer(`Pas assez de ressources : il manque ${Object.entries(r.manque).map(([id, q]) => `${q} ${nomRes(id, q)}`).join(' et ')}.`);
    }
    return false;
  }

  // --- Panneau de droite ----------------------------------------------------------------------
  function choisir(id) {
    choisi = id;
    signatureDetail = '';
    rafraichir(false);
  }

  function signature(t) {
    const r = recrue(choisi);
    if (!r) return `vide|${recrues().length}`;
    const ph = phase(r, t);
    const s = r.sortie || r.derniere;
    const n = s ? journal(r, s, t).length : 0;
    return `${r.id}|${ph}|${n}|${JSON.stringify(partie.etat.consommables || {})}|${descente(partie.etat).record}`;
  }

  function panneauVide() {
    majDetail = null;
    detail.replaceChildren(el('div', { class: 'ba-vide-detail' },
      el('div', { class: 'ba-silhouette', 'aria-hidden': 'true' }, icone('baie', 'icone ba-grande-icone')),
      el('h3', { class: 'ba-titre-detail' }, T.titre),
      el('p', {}, T.quaiVide),
      el('button', { class: 'bouton bouton-principal', type: 'button', onclick: ouvrirRecrutement }, T.recruter)));
  }

  function entete(r, ...apres) {
    return el('header', { class: 'ba-entete' },
      portraitRecrue(r, 'ba-portrait ba-portrait-entete'),
      el('div', { class: 'ba-entete-texte' },
        el('h3', { class: 'ba-titre-detail' }, r.nom),
        el('span', { class: 'ba-trait' }, `${nomTrait(r)} · `, el('span', { class: 'texte-secondaire' }, traitDe(r.trait).description))),
      ...apres);
  }

  function panneauPreparation(r) {
    const record = descente(partie.etat).record;
    const p0 = reglages.get(r.id) || { profondeur: Math.min(record, r.derniere?.profondeur || 1), duree: '30m', objet: null };
    const reg = { ...p0, profondeur: Math.min(Math.max(1, p0.profondeur), record) };
    if (reg.objet && !(partie.etat.consommables?.[reg.objet] > 0)) reg.objet = null;
    reglages.set(r.id, reg);

    const valP = el('output', { class: 'ba-prof-valeur' });
    const regionP = el('span', { class: 'ba-prof-region' });
    const bMoins = el('button', { class: 'bouton bouton-icone ba-pas', type: 'button', 'aria-label': T.moins, onclick: () => changerP(-1) }, '−');
    const bPlus = el('button', { class: 'bouton bouton-icone ba-pas', type: 'button', 'aria-label': T.plus, onclick: () => changerP(1) }, '+');
    const jauge = el('span', { class: 'ba-prof-jauge', 'aria-hidden': 'true' }, Array.from({ length: 20 }, (_, i) => el('i', { class: i < record ? 'atteint' : '' })));
    function changerP(d) {
      reg.profondeur = Math.min(record, Math.max(1, reg.profondeur + d));
      majForm();
    }
    const durees = BAIE.durees.map((d) => {
      const sous = el('span', { class: 'ba-choix-sous' });
      const b = el('button', { class: 'ba-choix', type: 'button', 'data-duree': d.id, onclick: () => { reg.duree = d.id; majForm(); } },
        el('strong', {}, d.nom), sous);
      b._sous = sous;
      return b;
    });
    const effetObjet = el('p', { class: 'ba-effet-objet texte-secondaire' });
    const objets = [null, ...OBJETS_BAIE.map((o) => o.id)].map((id) => {
      const n = id ? partie.etat.consommables?.[id] || 0 : null;
      const nom = id ? consommable(id)?.nom || id : T.aucun;
      return el('button', { class: 'ba-choix ba-objet', type: 'button', 'data-objet': id || 'rien', disabled: id && !n ? true : undefined,
        onclick: () => { reg.objet = id; majForm(); } },
      el('strong', {}, nom), el('span', { class: 'ba-choix-sous' }, id ? (n ? remplir(T.enStock, { n }) : T.epuise) : '—'));
    });
    const risqueNom = el('strong', { class: 'ba-risque-nom' });
    const risqueBarre = el('span', { class: 'ba-risque-barre', 'aria-hidden': 'true' }, el('i'));
    const signalVal = el('strong', {});
    const butinVal = el('span', { class: 'ba-butin-espere' });
    const retourVal = el('span', { class: 'ba-retour-prevu' });
    const bEnvoyer = el('button', { class: 'bouton bouton-principal ba-envoyer', type: 'button', onclick: lancer });

    function majForm() {
      const t = maintenant();
      valP.textContent = String(reg.profondeur);
      regionP.textContent = `${palier(reg.profondeur).nom} · ${remplir(T.jusquA, { n: record })}`;
      bMoins.disabled = reg.profondeur <= 1;
      bPlus.disabled = reg.profondeur >= record;
      [...jauge.children].forEach((x, i) => x.classList.toggle('choisi', i < reg.profondeur));
      for (const b of durees) {
        const d = dureeDe(b.dataset.duree);
        b.setAttribute('aria-pressed', String(d.id === reg.duree));
        b._sous.textContent = remplir(T.retourA, { h: heure(t + d.ms) });
      }
      for (const b of objets) b.setAttribute('aria-pressed', String((b.dataset.objet === 'rien' ? null : b.dataset.objet) === reg.objet));
      effetObjet.textContent = reg.objet ? objetDe(reg.objet).effet : T.aucunEffet;
      const est = estimation(r, { ...reg, escorte: serviceActif(partie.etat, 'escorte') }, t);
      const nr = niveauRisque(est.risque);
      risqueNom.textContent = `${nr.nom} · ${Math.round(est.risque * 100)} %`;
      risqueNom.className = `ba-risque-nom ba-r-${nr.classe}`;
      risqueBarre.firstChild.style.transform = `scaleX(${Math.min(1, est.risque / BAIE.risque.max).toFixed(3)})`;
      risqueBarre.className = `ba-risque-barre ba-r-${nr.classe}`;
      signalVal.textContent = `${Math.round(est.signal * 100)} %`;
      butinVal.replaceChildren(pastillesGains(est.butin, 'ba-gains ba-gains-grands') || '—');
      retourVal.textContent = remplir(T.retourPrevu, { h: heure(est.finLe) });
      bEnvoyer.textContent = accorder(T.envoyer, r);
    }
    function lancer() {
      const t = maintenant();
      const x = recrue(r.id);
      if (!x || !partie.etat) return;
      let res = { ok: false };
      partie.modifier((e) => { res = envoyer(e, r.id, reg, t, nouvelleGraine()); });
      if (res.ok) {
        partie.sauverMaintenant();
        annoncer(remplir(accorder(T.envoye, x), { d: dureeDe(reg.duree).nom }));
        signatureDetail = '';
        rafraichir(false);
        detail.querySelector('.ba-rappeler')?.focus({ preventScroll: true });
      } else if (res.raison === 'objet') annoncer(remplir(T.objetManque, { objet: consommable(reg.objet)?.nom.toLowerCase() || '' }));
      else if (res.raison === 'dehors') annoncer(accorder(T.dejaDehors, x));
    }

    const listeDerniere = el('ol', { class: 'ba-journal ba-journal-dernier' });
    const sd = r.derniere;
    detail.replaceChildren(
      entete(r),
      el('h4', { class: 'ch-sous-titre ba-section' }, T.preparer),
      serviceActif(partie.etat, 'escorte') ? el('p', { class: 'ba-escorte texte-secondaire' }, TEXTES_PHARE_VIVANT.escorteBaie) : null,
      el('div', { class: 'ba-form' },
        el('div', { class: 'ba-champ ba-champ-prof' },
          el('span', { class: 'ba-libelle' }, T.profondeur),
          el('div', { class: 'ba-prof' }, bMoins, valP, bPlus, el('div', { class: 'ba-prof-infos' }, regionP, jauge))),
        el('div', { class: 'ba-champ' }, el('span', { class: 'ba-libelle' }, T.duree), el('div', { class: 'ba-choix-ligne' }, durees)),
        el('div', { class: 'ba-champ' }, el('span', { class: 'ba-libelle' }, T.objet),
          el('div', { class: 'ba-objets' }, el('div', { class: 'ba-choix-ligne' }, objets), effetObjet))),
      el('div', { class: 'ba-estimation' },
        el('div', { class: 'ba-est' }, el('span', { class: 'ba-libelle' }, T.risque), risqueNom, risqueBarre),
        el('div', { class: 'ba-est' }, el('span', { class: 'ba-libelle' }, T.signal), signalVal),
        el('div', { class: 'ba-est ba-est-butin' }, el('span', { class: 'ba-libelle' }, T.butinEspere), butinVal)),
      el('h4', { class: 'ch-sous-titre ba-section' }, T.derniereSortie,
        sd ? el('p', { class: 'ba-info-sortie' }, remplir(T.enteteSortie, { p: sd.profondeur, d: dureeDe(sd.duree).nom, objet: sd.objet ? consommable(sd.objet)?.nom.toLowerCase() || sd.objet : T.sansObjet })) : null),
      listeDerniere,
      el('div', { class: 'ba-pied' }, retourVal, bEnvoyer));
    majForm(); // d'abord : le formulaire rempli fixe la place laissée au journal
    if (sd) remplirJournal(listeDerniere, r, sd, journal(r, sd, maintenant()));
    else listeDerniere.append(el('li', { class: 'ba-ligne ba-l-calme' }, el('span', { class: 'ba-heure' }, '--:--'), el('span', { class: 'ba-ligne-texte texte-secondaire' }, T.aucuneSortie)));
    let derniereMinute = Math.floor(maintenant() / 60000);
    majDetail = (t) => { const m = Math.floor(t / 60000); if (m !== derniereMinute) { derniereMinute = m; majForm(); } };
  }

  function panneauJournal(r, t) {
    const s = r.sortie || r.derniere;
    const ph = phase(r, t);
    const objet = s?.objet ? consommable(s.objet)?.nom.toLowerCase() || s.objet : T.sansObjet;
    const info = s ? el('p', { class: 'ba-info-sortie' }, remplir(T.enteteSortie, { p: s.profondeur, d: dureeDe(s.duree).nom, objet })) : null;
    const liste = el('ol', { class: 'ba-journal' });
    const pied = el('div', { class: 'ba-pied' });
    const compte = el('span', { class: 'ba-retour-prevu' });
    const barreP = el('span', { class: 'ba-barre ba-barre-large', 'aria-hidden': 'true' }, el('i'));
    if (ph === 'sortie' || ph === 'rappel') {
      const bRappel = ph === 'sortie' ? el('button', { class: 'bouton ba-rappeler', type: 'button', onclick: () => demanderRappel(r.id) }, T.rappeler) : null;
      pied.append(el('div', { class: 'ba-pied-texte' }, compte, barreP), bRappel);
    } else {
      pied.append(el('div', { class: 'ba-pied-texte' }, compte, barreP));
    }
    detail.replaceChildren(entete(r), el('h4', { class: 'ch-sous-titre ba-section' }, T.journal, info), liste, pied);
    majDetail = (t2) => {
      const x = recrue(r.id);
      if (!x) return;
      const p = phase(x, t2);
      let texte = '';
      if (p === 'sortie' || p === 'rappel') texte = `${remplir(T.retourPrevu, { h: heure(finSortie(x.sortie)) })} · ${remplir(T.retourDans, { d: dans(finSortie(x.sortie) - t2) })}`;
      else if (p === 'repos') texte = accorder(T.repos, x, { h: heure(x.reposJusqua), blesse: x.blesse ? accorder(T.reposBlesse, x) : '' });
      if (compte.textContent !== texte) compte.textContent = texte;
      barreP.firstChild.style.transform = `scaleX(${progression(x, t2).toFixed(4)})`;
    };
    majDetail(t); // d'abord : le pied rempli fixe la place laissée au journal
    if (s) remplirJournal(liste, r, s, journal(r, s, t));
    else liste.append(el('li', { class: 'ba-ligne ba-l-calme' }, el('span', { class: 'ba-ligne-texte texte-secondaire' }, T.aucuneSortie)));
  }

  function demanderRappel(id) {
    const r = recrue(id);
    if (!r?.sortie || r.sortie.rappelLe !== null) return;
    const t = maintenant();
    const retourDans = Math.round((t - r.sortie.departLe) / 2);
    ecrans.fenetre({
      titre: accorder(T.rappelTitre, r),
      classe: 'fenetre-baie',
      contenu: el('p', {}, accorder(T.rappelTexte, r, { d: dans(retourDans) })),
      actions: [{ texte: T.annuler }, { texte: T.rappelOui, principal: true, action: (fermer) => {
        fermer();
        let res = { ok: false };
        partie.modifier((e) => { res = rappeler(e, id, maintenant()); });
        if (res.ok) {
          partie.sauverMaintenant();
          annoncer(accorder(T.rappele, r, { h: heure(res.finLe) }));
          signatureDetail = '';
          rafraichir(false);
        }
      } }],
    });
  }

  // --- Rafraîchissement -----------------------------------------------------------------------
  function rafraichir(quaiAussi = true) {
    const e = partie.etat;
    if (!e?.baie || element.hidden) return;
    const t = maintenant();
    for (const id of RES) valeurs[id].textContent = nombre(e.ressources[id] || 0);
    sousTitre.textContent = remplir(T.sousTitre, { n: e.baie.recrues.length, max: BAIE.max });
    if (!recrue(choisi)) choisi = e.baie.recrues[0]?.id || null;
    const sq = `${e.baie.recrues.map((r) => r.id).join(',')}|${JSON.stringify(coutRecrutement(e.baie))}|${e.ressources.ferraille}`;
    if (quaiAussi || sq !== signatureQuai) {
      signatureQuai = sq;
      const focus = document.activeElement?.closest?.('.ba-carte')?.dataset.id;
      construireQuai();
      if (focus) cartes.get(focus)?.carte.focus({ preventScroll: true });
    }
    majQuai(t);
    const sd = signature(t);
    if (sd !== signatureDetail) {
      signatureDetail = sd;
      const r = recrue(choisi);
      if (!r) panneauVide();
      else if (phase(r, t) === 'quai') panneauPreparation(r);
      else panneauJournal(r, t);
    } else majDetail?.(t);
  }

  partie.surChangement(() => { if (!element.hidden) rafraichir(false); });
  abonnesRetours.add(() => { signatureDetail = ''; });
  let desabonner = null;
  let acc = 0;

  return {
    element,
    entrer() {
      fond.mode('titre');
      reglerMaintenant();
      signatureDetail = '';
      signatureQuai = '';
      rafraichir(true);
      (cartes.get(choisi)?.carte || couchettes.querySelector('[data-recruter]'))?.setAttribute('data-focus-initial', '');
      desabonner?.();
      acc = 0;
      desabonner = horloge.chaqueImage((dt) => {
        acc += dt;
        if (acc < 1) return;
        acc = 0;
        rafraichir(false);
      });
    },
    sortir() {
      desabonner?.();
      desabonner = null;
      for (const x of element.querySelectorAll('[data-focus-initial]')) x.removeAttribute('data-focus-initial');
    },
  };
}
