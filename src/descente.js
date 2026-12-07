// La descente et la Cartographie (étape E3).
//
// - creerFil({ actuelle, record, balises, depart, compact }) -> élément : le fil des paliers
//   1 à profondeurMax(), qui part du Phare et descend. Gardiens (5, 10, 15) en losange,
//   la Source (20) en grand, paliers atteints (jusqu'au record) éclairés, balises posées
//   (drapeau), position actuelle (anneau qui pulse, « Vous êtes ici »), départ choisi.
// - ouvrirDescente({ actuelle }) : fenêtre « La descente » (fil, légende, résumé). actuelle :
//   profondeur de l'expédition en cours, ou null au Phare.
// - ouvrirCartographie() : fenêtre de la Cartographie du Phare : choix du départ (profondeur 1
//   ou une balise posée), mémorisé dans partie.etat.depart ; un bouton ouvre La descente.
// Tout est en DOM et CSS (texte net à toute taille), la ligne du fil en SVG.

import { el, svg } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { ICONES } from './icones.js';
import { profondeurMax, estGardien, estSource, descente, departsPossibles, profondeurDepart } from './profondeur.js';
import { TEXTES_PROFONDEUR } from '../data/textesProfondeur.js';

const D = TEXTES_PROFONDEUR.descente;
const C = TEXTES_PROFONDEUR.cartographie;
const icone = (id) => svg(ICONES[id], 'viewBox="0 0 24 24" class="icone"');
const NS = 'http://www.w3.org/2000/svg';

export function creerFil({ actuelle = null, record = 1, balises = [], depart = null, compact = false }) {
  const max = profondeurMax();
  const n = max + 1; // le Phare, puis les paliers
  const col = (i) => `${((i + 0.5) / n) * 100}%`;
  // Le fil descend ; la marge du haut laisse la place aux drapeaux et aux étiquettes.
  const haut = (i) => (compact ? 40 : 92) + (i / max) * (compact ? 46 : 80);
  const ligne = document.createElementNS(NS, 'svg');
  ligne.setAttribute('class', 'fil-ligne');
  ligne.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < max; i++) {
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', col(i)); l.setAttribute('x2', col(i + 1));
    l.setAttribute('y1', String(haut(i))); l.setAttribute('y2', String(haut(i + 1)));
    l.setAttribute('class', i < record ? 'atteint' : '');
    ligne.append(l);
  }
  const noeuds = [];
  noeuds.push(el('li', { class: 'fil-noeud fil-phare', style: `--y:${haut(0)}px` },
    el('span', { class: 'fil-pastille' }, icone('phare')), el('span', { class: 'fil-num' }, D.phare)));
  for (let p = 1; p <= max; p++) {
    const g = estGardien(p), s = estSource(p);
    const bord = p <= 2 ? 'bord-gauche' : p >= max - 1 ? 'bord-droit' : ''; // étiquettes gardées dans le cadre
    const classes = ['fil-noeud', bord, g ? 'fil-gardien' : '', s ? 'fil-source' : '', p <= record ? 'atteint' : '',
      p === actuelle ? 'ici' : '', balises.includes(p) ? 'balise' : '', p === depart ? 'depart' : ''].filter(Boolean).join(' ');
    const etats = [g ? D.gardien : '', s ? D.source : '', p === actuelle ? D.ici : '', p === record ? D.record : '',
      balises.includes(p) ? D.balise : '', p === depart ? D.depart : ''].filter(Boolean);
    noeuds.push(el('li', { class: classes, style: `--y:${haut(p)}px`, 'aria-label': `${D.profondeur.replace('{n}', p)}${etats.length ? ` : ${etats.join(', ')}` : ''}` },
      p === actuelle ? el('span', { class: 'fil-marque fil-marque-ici', 'aria-hidden': 'true' }, D.ici) : p === record && !compact ? el('span', { class: 'fil-marque', 'aria-hidden': 'true' }, D.record) : null,
      el('span', { class: 'fil-pastille', 'aria-hidden': 'true' }, g ? icone('gardien') : s ? icone('source') : null),
      balises.includes(p) ? el('span', { class: 'fil-drapeau', 'aria-hidden': 'true' }, icone('balise')) : null,
      el('span', { class: 'fil-num', 'aria-hidden': 'true' }, String(p)),
      (g || s) && !compact ? el('span', { class: 'fil-nom', 'aria-hidden': 'true' }, s ? D.source : D.gardien) : null));
  }
  return el('div', { class: `fil${compact ? ' fil-compact' : ''}`, style: `--n:${n}` }, ligne,
    el('ol', { class: 'fil-noeuds', 'aria-label': D.paliers }, noeuds));
}

function legende() {
  const item = (classe, contenu, texte) => el('li', {}, el('span', { class: `legende-pastille ${classe}`, 'aria-hidden': 'true' }, contenu), texte);
  return el('ul', { class: 'fil-legende' },
    item('ici', null, D.legendeIci),
    item('atteint', null, D.legendeRecord),
    item('balise', icone('balise'), D.legendeBalise),
    item('gardien', icone('gardien'), D.legendeGardien),
    item('source', icone('source'), D.legendeSource));
}

export function ouvrirDescente({ actuelle = null } = {}) {
  const etat = partie.etat;
  const { record, balises } = descente(etat);
  const depart = profondeurDepart(etat);
  const resume = actuelle
    ? D.resumeExpedition.replace('{n}', actuelle).replace('{r}', Math.max(record, actuelle))
    : D.resumePhare.replace('{r}', record);
  const contenu = el('div', { class: 'descente' },
    el('p', { class: 'descente-resume' }, resume),
    creerFil({ actuelle, record: Math.max(record, actuelle || 1), balises, depart: actuelle ? null : depart }),
    legende(),
    el('p', { class: 'texte-secondaire' }, balises.length ? D.balises.replace('{liste}', balises.map((b) => D.profondeur.replace('{n}', b).toLowerCase()).join(', ')) : D.aucuneBalise));
  return ecrans.fenetre({ titre: D.titre, contenu, classe: 'fenetre-descente', actions: [{ texte: C.fermer, principal: true }] });
}

export function ouvrirCartographie() {
  const corps = el('div', { class: 'cartographie' });
  const fermer = ecrans.fenetre({ titre: C.titre, contenu: corps, classe: 'fenetre-descente', actions: [{ texte: C.fermer, principal: true }] });
  function dessiner(focusSur) {
    const etat = partie.etat;
    const { record, balises } = descente(etat);
    const depart = profondeurDepart(etat);
    const choix = departsPossibles(etat).map((p) => {
      const choisi = p === depart;
      return el('button', {
        class: `carto-choix${choisi ? ' choisi' : ''}`, type: 'button', 'aria-pressed': String(choisi), 'data-profondeur': String(p),
        onclick: () => {
          partie.modifier((e) => { e.depart = p; });
          partie.sauverMaintenant();
          dessiner(p);
        },
      },
      el('span', { class: 'carto-icone', 'aria-hidden': 'true' }, icone(p === 1 ? 'phare' : 'balise')),
      el('span', { class: 'carto-textes' },
        el('strong', {}, p === 1 ? C.profondeur1 : C.balise.replace('{n}', p)),
        el('span', { class: 'texte-secondaire' }, p === 1 ? C.profondeur1Aide : C.baliseAide)),
      el('span', { class: 'carto-etat' }, choisi ? C.choisi : ''));
    });
    corps.replaceChildren(...[
      el('p', {}, C.texte),
      creerFil({ record, balises, depart, compact: true }),
      el('h3', { class: 'carto-titre' }, C.choix),
      el('div', { class: 'carto-choix-liste', role: 'group', 'aria-label': C.choix }, choix),
      balises.length ? null : el('p', { class: 'texte-secondaire' }, D.aucuneBalise),
      etat?.expedition ? el('p', { class: 'texte-secondaire' }, C.enExpedition) : null,
      el('div', { class: 'carto-bas' },
        el('button', { class: 'bouton', type: 'button', 'data-id': 'voir-descente', onclick: () => ouvrirDescente({ actuelle: null }) }, icone('balise'), C.voirDescente)),
    ].filter(Boolean));
    if (focusSur) corps.querySelector(`[data-profondeur="${focusSur}"]`)?.focus({ preventScroll: true });
  }
  dessiner(null);
  return fermer;
}
