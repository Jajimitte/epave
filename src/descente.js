// La descente et la Cartographie (étape E3).
//
// La carte elle-même (route du Phare à la Source, régions, astres) : carteStellaire.js.
// - ouvrirDescente({ actuelle }) : fenêtre « La descente » (fil, légende, résumé). actuelle :
//   profondeur de l'expédition en cours, ou null au Phare.
// - ouvrirCartographie() : fenêtre de la Cartographie du Phare : choix du départ (profondeur 1
//   ou une balise posée), sur la carte (astres cliquables) ou par les cartes de choix ;
//   mémorisé dans partie.etat.depart ; un bouton ouvre La descente.

import { garderModule } from './crisesEcran.js';
import { el, svg } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { ICONES } from './icones.js';
import { descente, departsPossibles, profondeurDepart, palier } from './profondeur.js';
import { creerCarteStellaire } from './carteStellaire.js';
import { TEXTES_PROFONDEUR } from '../data/textesProfondeur.js';

const D = TEXTES_PROFONDEUR.descente;
const C = TEXTES_PROFONDEUR.cartographie;
const icone = (id) => svg(ICONES[id], 'viewBox="0 0 24 24" class="icone"');

// Cartouche en haut à gauche de la carte : « Position · Profondeur 5 · Abysses ».
function hud(titre, p) {
  return [el('span', { class: 'carte-hud-titre' }, titre),
    el('strong', {}, D.profondeur.replace('{n}', p)),
    el('span', { class: 'carte-hud-region' }, palier(p).nom)];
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
    creerCarteStellaire({ actuelle, record: Math.max(record, actuelle || 1), balises, depart: actuelle ? null : depart,
      hud: hud(actuelle ? D.hudPosition : D.hudRecord, actuelle || record) }),
    legende(),
    el('p', { class: 'texte-secondaire' }, balises.length ? D.balises.replace('{liste}', balises.map((b) => D.profondeur.replace('{n}', b).toLowerCase()).join(', ')) : D.aucuneBalise));
  return ecrans.fenetre({ titre: D.titre, contenu, classe: 'fenetre-descente', actions: [{ texte: C.fermer, principal: true }] });
}

export function ouvrirCartographie() {
  if (garderModule('cartographie')) return null; // E10 : le Passager peut bloquer la Cartographie
  const corps = el('div', { class: 'cartographie' });
  const fermer = ecrans.fenetre({ titre: C.titre, contenu: corps, classe: 'fenetre-descente fenetre-carto', actions: [{ texte: C.fermer, principal: true }] });
  function dessiner(focusSur) {
    const etat = partie.etat;
    const { record, balises } = descente(etat);
    const depart = profondeurDepart(etat);
    const choisir = (p) => {
      partie.modifier((e) => { e.depart = p; });
      partie.sauverMaintenant();
      dessiner(p);
    };
    const choix = departsPossibles(etat).map((p) => {
      const choisi = p === depart;
      return el('button', {
        class: `carto-choix${choisi ? ' choisi' : ''}`, type: 'button', 'aria-pressed': String(choisi), 'data-profondeur': String(p),
        onclick: () => choisir(p),
      },
      el('span', { class: 'carto-icone', 'aria-hidden': 'true' }, icone(p === 1 ? 'phare' : 'balise')),
      el('span', { class: 'carto-textes' },
        el('strong', {}, p === 1 ? C.profondeur1 : C.balise.replace('{n}', p)),
        el('span', { class: 'texte-secondaire' }, p === 1 ? C.profondeur1Aide : C.baliseAide)),
      el('span', { class: 'carto-etat' }, choisi ? C.choisi : ''));
    });
    corps.replaceChildren(...[
      el('p', {}, C.texte),
      creerCarteStellaire({ record, balises, depart, choisir, hud: hud(C.hudDepart, depart) }),
      el('h3', { class: 'carto-titre' }, C.choix),
      el('div', { class: 'carto-choix-liste', role: 'group', 'aria-label': C.choix }, choix,
        el('button', { class: 'bouton carto-voir', type: 'button', 'data-id': 'voir-descente', onclick: () => ouvrirDescente({ actuelle: null }) }, icone('balise'), C.voirDescente)),
      balises.length ? null : el('p', { class: 'texte-secondaire' }, D.aucuneBalise),
      etat?.expedition ? el('p', { class: 'texte-secondaire' }, C.enExpedition) : null,
    ].filter(Boolean));
    if (focusSur) corps.querySelector(`[data-profondeur="${focusSur}"]`)?.focus({ preventScroll: true });
    // (un clic sur un astre redonne le focus à la carte de choix correspondante : même effet)
  }
  dessiner(null);
  return fermer;
}
