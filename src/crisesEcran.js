// Interface des crises de campagne (étape E10) : l'écran de crise et le suivi (Phare et
// console d'expédition). La logique est dans src/crises.js, les textes dans data/crises.js.
//
// - ouvrirCrise({ enExpedition, apres }) : écran de crise (fenêtre modale sobre, rouge sombre,
//   bandeau d'alerte) : récit, effet, puis trois choix côte à côte (remède par une quête,
//   attente payée dans les réserves du Phare, sacrifice définitif, qui demande une
//   confirmation). « Décider plus tard » ferme sans rien changer. apres(choix, resultat) est
//   appelé après un choix accepté (l'expédition y marque la cible de la quête). Sans crise
//   active : rien. Renvoie fermer() ou null.
// - ouvrirFinCrise(def, par, pertes) : courte fenêtre de fin (guérison ou sacrifice).
// - creerSuiviCrise(classe) -> { element, maj(etat) } : encart d'alerte (bouton) qui nomme la
//   crise, son effet ou l'objectif de la quête ; caché sans crise ; un clic ouvre l'écran.
//   L'expédition le pose sous la contamination, le Phare sous les réserves.
// - garderModule(id) : si une crise bloque ce module du Phare, ouvre une courte fenêtre qui le
//   dit (avec « Voir la crise ») et renvoie true ; sinon false. Le Phare, la préparation et la
//   Cartographie l'appellent avant d'ouvrir un module.
// Branche crises.js sur la partie chargée (bloque(action) sans argument).

import { el, svg, nombre } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import {
  brancherEtat, bloque, criseActive, choisir, prixAttente, manqueRessources, apercuSacrifice, objectif, nomModuleVaisseau,
} from './crises.js';
import { TEXTES_CRISES as T } from '../data/crises.js';
import { RESSOURCES } from '../data/ressources.js';

brancherEtat(() => partie.etat);

// « 1 donnée », « 3 données » (les noms de data/ressources.js sont au pluriel).
const SINGULIERS = { noyaux: 'noyau', echantillons: 'échantillon', donnees: 'donnée' };
const nomRes = (id, n) => {
  const nom = n === 1 && SINGULIERS[id] ? SINGULIERS[id] : RESSOURCES.find((r) => r.id === id)?.nom.toLowerCase() || id;
  return `${nombre(n)} ${nom}`;
};
export const listeRessources = (o) => Object.entries(o).map(([id, n]) => nomRes(id, n)).join(', ');

export function textePertes(pertes) {
  if (!pertes.length) return T.rien;
  return pertes.map((p) => (p.genre === 'niveau'
    ? T.perteNiveau.replace('{module}', nomModuleVaisseau(p.id)).replace('{de}', p.de).replace('{a}', p.a)
    : p.genre === 'balise' ? T.perteBalise.replace('{n}', p.n) : nomRes(p.id, p.n))).join(', ');
}

// Triangle d'alerte (traits).
const ALERTE = '<path d="M12 3 2.5 20h19z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9v5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17" r="1.3" fill="currentColor"/>';
export const iconeAlerte = (classe = 'icone') => svg(ALERTE, `viewBox="0 0 24 24" class="${classe}"`);

const texteDuree = (n) => (n <= 1 ? T.expeditionsUne : T.expeditionsN.replace('{n}', n));

export function ouvrirCrise({ enExpedition = false, apres = () => {} } = {}) {
  if (!criseActive(partie.etat)) return null;
  const corps = el('div', { class: 'crise' });
  let confirmerSacrifice = false;
  let fermer = null;

  const valider = (choix) => {
    let r = null;
    partie.modifier((e) => { r = choisir(e, choix, { enExpedition }); });
    if (!r?.ok) { rendre(); return; }
    partie.sauverMaintenant();
    fermer();
    apres(choix, r);
  };

  function carte(genre, titre, texte, details, bouton) {
    return el('section', { class: `crise-choix crise-choix-${genre}`, 'aria-label': `${T[genre]} : ${titre}` },
      el('span', { class: 'crise-choix-genre' }, T[genre]),
      el('h4', {}, titre),
      el('p', { class: 'crise-choix-texte' }, texte),
      el('div', { class: 'crise-choix-details' }, details),
      bouton);
  }

  function rendre() {
    const c = criseActive(partie.etat);
    if (!c) { fermer?.(); return; }
    const { def, a, statut } = c;
    const res = partie.etat.ressources;
    // Remède
    const R = def.remede;
    const enQuete = statut === 'quete';
    const bRemede = el('button', { class: 'bouton crise-bouton', type: 'button', disabled: enQuete, onclick: () => valider('remede') },
      enQuete ? T.queteEnCours : T.choisirRemede);
    const remede = carte('remede', R.titre, R.texte, [
      el('p', { class: 'crise-ligne' }, el('span', {}, T.recompense), el('strong', {}, listeRessources(R.recompense))),
      el('p', { class: 'crise-aide' }, enQuete ? (objectif(partie.etat) || '') : T.remedeAide),
    ], bRemede);
    // Attente
    const A = def.attente;
    const cout = prixAttente(partie.etat);
    const manque = manqueRessources(res, cout);
    const enAttente = statut === 'attente';
    const idManque = `crise-manque-${def.id}`;
    const bAttente = el('button', {
      class: 'bouton crise-bouton', type: 'button', disabled: enAttente || Object.keys(manque).length > 0,
      'aria-describedby': Object.keys(manque).length ? idManque : undefined, onclick: () => valider('attente'),
    }, enAttente ? T.enAttente : T.choisirAttente);
    const attente = carte('attente', A.titre, A.texte, [
      el('p', { class: 'crise-ligne' }, el('span', {}, T.cout), el('strong', {}, listeRessources(cout))),
      Object.keys(manque).length && !enAttente
        ? el('p', { class: 'crise-manque', id: idManque }, T.manque.replace('{liste}', listeRessources(manque)))
        : el('p', { class: 'crise-aide' }, enAttente
          ? T.attenteReste.replace('{n}', texteDuree(a.jusqua - (partie.etat.expeditions || 0) + (enExpedition ? 1 : 0)))
          : T.attenteAide.replace('{n}', A.expeditions)),
    ], bAttente);
    // Sacrifice
    const S = def.sacrifice;
    const pertes = apercuSacrifice(partie.etat);
    const bSacrifice = el('button', {
      class: `bouton crise-bouton crise-bouton-sacrifice${confirmerSacrifice ? ' confirmer' : ''}`, type: 'button',
      onclick: () => { if (!confirmerSacrifice) { confirmerSacrifice = true; rendre(); corps.querySelector('.crise-bouton-sacrifice')?.focus(); } else valider('sacrifice'); },
    }, confirmerSacrifice ? T.confirmerSacrifice : T.choisirSacrifice);
    const sacrifice = carte('sacrifice', S.titre, S.texte, [
      el('p', { class: 'crise-ligne' }, el('span', {}, T.perte), el('strong', {}, textePertes(pertes))),
      el('p', { class: 'crise-aide' }, T.sacrificeAide),
    ], bSacrifice);

    corps.replaceChildren(
      el('div', { class: 'crise-alerte', 'aria-hidden': 'true' }, iconeAlerte(), el('span', {}, `${T.alerte} · ${T.crise}`), el('i', { class: 'crise-hachures' })),
      el('div', { class: 'crise-tete' },
        el('h3', { class: 'crise-nom' }, def.nom),
        el('p', { class: 'crise-accroche' }, def.accroche)),
      el('p', { class: 'crise-recit' }, def.texte),
      el('div', { class: 'crise-effet' + (enAttente ? ' leve' : '') },
        el('span', { class: 'crise-effet-nom' }, enAttente ? T.enAttente : statut === 'revenue' ? T.revenue : T.gene),
        el('span', {}, def.gene.resume)),
      el('p', { class: 'crise-reserves texte-secondaire' }, T.vousAvez.replace('{liste}',
        RESSOURCES.filter((r) => !r.soute).map((r) => nomRes(r.id, res[r.id] || 0)).join(', '))),
      el('h4', { class: 'crise-choisir' }, T.choisir),
      el('div', { class: 'crise-choix-liste' }, remede, attente, sacrifice));
  }

  rendre();
  fermer = ecrans.fenetre({
    titre: T.titreEcran, contenu: corps, classe: 'fenetre-crise',
    actions: [{ texte: T.plusTard, principal: true }],
  });
  if (!partie.etat.crise.active.vue) partie.modifier((e) => { if (e.crise?.active) e.crise.active.vue = true; });
  return fermer;
}

export function ouvrirFinCrise(def, par, pertes = []) {
  const contenu = el('div', { class: 'crise crise-fin' },
    el('div', { class: `crise-alerte ${par === 'remede' ? 'apaisee' : ''}`, 'aria-hidden': 'true' }, iconeAlerte(), el('span', {}, T.crise), el('i', { class: 'crise-hachures' })),
    el('h3', { class: 'crise-nom' }, (par === 'remede' ? T.guerieTitre : T.sacrificeTitre).replace('{nom}', def.nom)),
    el('p', { class: 'crise-recit' }, par === 'remede' ? def.remede.fini : def.sacrifice.texte),
    el('p', { class: 'crise-ligne' }, el('span', {}, par === 'remede' ? T.recompense : T.perte),
      el('strong', {}, par === 'remede' ? listeRessources(def.remede.recompense) : textePertes(pertes))));
  return ecrans.fenetre({ titre: T.titreEcran, contenu, classe: 'fenetre-crise fenetre-crise-fin', actions: [{ texte: T.fermer, principal: true }] });
}

export function creerSuiviCrise(classe = '') {
  const nom = el('strong', { class: 'suivi-crise-nom' });
  const detail = el('span', { class: 'suivi-crise-detail' });
  let ouvrir = () => ouvrirCrise();
  const element = el('button', { class: `suivi-crise ${classe}`.trim(), type: 'button', hidden: true, onclick: () => ouvrir() },
    iconeAlerte('icone suivi-crise-icone'),
    el('span', { class: 'suivi-crise-textes' }, nom, detail),
    el('span', { class: 'suivi-crise-voir' }, T.suiviVoir));
  let dernier = '';
  return {
    element,
    definirOuverture(fn) { ouvrir = fn; },
    maj(etat = partie.etat) {
      const c = criseActive(etat);
      const cle = c ? `${c.def.id}|${c.statut}|${objectif(etat) || ''}` : '';
      if (cle === dernier) return;
      dernier = cle;
      element.hidden = !c;
      if (!c) return;
      element.dataset.statut = c.statut;
      nom.textContent = (c.statut === 'attente' ? T.suiviAttente : T.suivi).replace('{nom}', c.def.nom);
      detail.textContent = c.statut === 'quete' ? objectif(etat) || '' : c.statut === 'attente' ? T.suiviLeve : c.def.gene.resume;
      element.setAttribute('aria-label', `${nom.textContent}. ${detail.textContent} ${T.voirCrise}.`);
    },
  };
}

export function garderModule(id) {
  const texte = bloque(`module:${id}`, partie.etat);
  if (!texte) return false;
  const c = criseActive(partie.etat);
  ecrans.fenetre({
    titre: T.moduleBloque,
    classe: 'fenetre-crise fenetre-crise-bloque',
    contenu: el('div', { class: 'crise crise-fin' },
      el('div', { class: 'crise-alerte', 'aria-hidden': 'true' }, iconeAlerte(), el('span', {}, `${T.alerte} · ${c.def.nom}`), el('i', { class: 'crise-hachures' })),
      el('p', { class: 'crise-recit' }, texte)),
    actions: [
      { texte: T.fermer },
      { texte: T.voirCrise, principal: true, action: (fermer) => { fermer(); ouvrirCrise(); } },
    ],
  });
  return true;
}
