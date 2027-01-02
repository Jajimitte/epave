// Journal du chapitre (étape EC) : touche J (à la base et en expédition), bouton « Journal »
// de la base et onglet « Journal » de l'expédition.
//
// ouvrirJournal({ secteurVu }) : le secteur en cours (celui de l'expédition, sinon celui du
// départ), ou secteurVu. En tête : le chapitre, son récit et sa menace. À gauche, les
// galaxies principales, chacune avec ses objectifs (fait ou pas, comment, récompense). À
// droite : les indices vers le gardien, le gardien, les galaxies secrètes (« ? » tant
// qu'inconnues) et ce que l'on sait (les questions du mystère et leurs réponses
// provisoires, une par secteur repris). Des onglets passent d'un secteur ouvert à l'autre.

import { boucle } from './coeur.js';
import { el, svg } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { entree } from './entree.js';
import { ICONES } from './icones.js';
import { SECTEURS_LISTE, progression, secteurCourant, recompense, lieuParGraine, gardienBattu } from './secteurs.js';
import { ouvrirCartographie } from './cartographie.js';
import { RESSOURCES } from '../data/ressources.js';
import { TEXTES_SECTEURS } from '../data/textesSecteurs.js';

const T = TEXTES_SECTEURS.journal;
const TO = TEXTES_SECTEURS.objectifs;
const icone = (id, classe = 'icone') => svg(ICONES[id], `viewBox="0 0 24 24" class="${classe}"`);
const nomRes = (id) => RESSOURCES.find((x) => x.id === id)?.nom.toLowerCase() || id;
const ICONE_OBJECTIF = { epave: 'epave', signal: 'signal', nidmere: 'nidmere', nid: 'nid', survivant: 'planete', debris: 'anomalie' };

let ouvert = null; // fermer() de la fenêtre ouverte

export function ouvrirJournal({ secteurVu = null } = {}) {
  if (ouvert) return ouvert;
  const etat = partie.etat;
  if (!etat) return null;
  let sid = Number(secteurVu) || secteurCourant(etat).id;
  const ici = lieuParGraine(etat.expedition?.graine);
  const corps = el('div', { class: 'journal-chapitre' });
  const fermer = ecrans.fenetre({ titre: T.titre, contenu: corps, classe: 'fenetre-journal', actions: [
    { texte: T.carte, action: (f) => { f(); ouvrirCartographie({ actuelle: etat.expedition?.graine || null, secteurVu: sid }); } },
    { texte: T.fermer, principal: true }] });
  ouvert = fermer;
  const obs = new MutationObserver(() => { if (!corps.isConnected) { obs.disconnect(); ouvert = null; } });
  obs.observe(document.body, { childList: true });

  function dessiner() {
    const p = progression(partie.etat, sid);
    const S = p.secteur;
    const ouverts = SECTEURS_LISTE.filter((X) => progression(partie.etat, X.id).ouvert);
    const onglets = ouverts.length < 2 ? null : el('div', { class: 'secteurs-onglets journal-onglets', role: 'tablist' },
      ouverts.map((X) => el('button', {
        class: `secteur-onglet${X.id === sid ? ' actif' : ''}${gardienBattu(partie.etat, X.id) ? ' repris' : ''}`, type: 'button', role: 'tab',
        'aria-selected': String(X.id === sid), 'data-secteur': String(X.id), style: `--secteur:${X.couleur}`,
        onclick: () => { sid = X.id; dessiner(); corps.querySelector(`[data-secteur="${X.id}"]`)?.focus({ preventScroll: true }); },
      }, el('span', { class: 'secteur-num' }, String(X.id)), el('span', { class: 'secteur-textes' }, el('strong', {}, X.nom)))));

    const tete = el('header', { class: 'journal-tete' },
      el('span', { class: 'detail-genre' }, T.chapitre.replace('{n}', S.id)),
      el('h3', {}, S.nom, el('span', { class: 'journal-tete-aide' }, T.galaxiesAide)),
      el('p', { class: 'journal-recit' }, S.recit),
      el('p', { class: 'journal-menace' }, el('strong', {}, `${T.menace} · ${S.menace.nom}. `), S.menace.texte));

    const carte = (g) => {
      const termine = g.objectifs.length && g.faits === g.objectifs.length;
      return el('article', { class: `journal-galaxie${termine ? ' terminee' : ''}${ici?.id === g.id ? ' ici' : ''}`, 'data-lieu': g.id },
        el('header', {},
          el('h4', {}, g.nom),
          el('span', { class: 'journal-galaxie-compte' }, `${g.faits}/${g.objectifs.length}`),
          el('span', { class: 'journal-galaxie-etat' }, ici?.id === g.id ? T.ici : termine ? T.terminee : g.visitee ? T.visitee : T.nonVisitee)),
        el('ul', { class: 'journal-objectifs' }, g.objectifs.map((o) => el('li', { class: `journal-objectif${o.fait ? ' fait' : ''}`, 'data-objectif': o.id, title: o.fait ? o.recit : TO[o.type].aide },
          el('span', { class: 'objectif-coche', 'aria-hidden': 'true' }, o.fait ? '✓' : icone(ICONE_OBJECTIF[o.type] || 'inconnu')),
          el('span', { class: 'objectif-textes' },
            el('strong', {}, o.titre),
            el('span', { class: 'journal-type' }, TO[o.type].nom, ' · ',
              el('span', { class: 'objectif-etat' }, o.fait ? T.fait : Object.entries(recompense(o.id)).map(([k, q]) => `+${q} ${nomRes(k)}`).join(' · '))),
            o.fait ? null : el('span', { class: 'texte-secondaire journal-aide' }, TO[o.type].aide))))));
    };

    const crans = Array.from({ length: p.requis }, (_, k) => el('i', { class: k < p.indices ? 'plein' : '' }));
    const gardienTxt = p.libere ? (S.repaire.source ? T.sourceTue : T.gardienAbattu) : p.gardienRevele ? (S.repaire.source ? T.source : T.gardienRevele).replace('{nom}', S.repaire.nom) : T.gardienInconnu;
    const reponses = SECTEURS_LISTE.filter((X) => X.id <= Math.max(sid, ...partie.etat.secteurs.gardiens, 1, boucle(partie.etat) ? 4 : 1)).map((X) => {
      const libre = gardienBattu(partie.etat, X.id) || boucle(partie.etat) > 0; // une réponse connue le reste
      // Les réponses des secteurs déjà repris se replient (un clic les relit) ; celle du
      // secteur affiché reste ouverte.
      if (!libre) return el('li', { style: `--secteur:${X.couleur}` }, el('strong', {}, X.question.texte), el('span', { class: 'texte-secondaire' }, T.pasDeReponse));
      return el('li', { class: 'repondue', style: `--secteur:${X.couleur}` },
        el('details', { open: X.id === sid || undefined }, el('summary', {}, X.question.texte), el('p', {}, X.question.reponse)));
    });
    const cote = el('aside', { class: 'journal-cote', style: `--secteur:${S.couleur}` },
      el('section', { class: `journal-gardien${p.gardienRevele ? ' revele' : ''}${p.libere ? ' abattu' : ''}` },
        el('h4', {}, icone(S.repaire.source ? 'source' : 'gardien'), S.repaire.source ? TEXTES_SECTEURS.carto.source : T.gardien),
        el('span', { class: 'bilan-crans', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': String(p.requis), 'aria-valuenow': String(Math.min(p.indices, p.requis)), 'aria-label': T.indices }, crans),
        el('p', { class: 'texte-secondaire' }, T.indicesTexte.replace('{n}', p.indices).replace('{requis}', p.requis).replace('{t}', p.disponibles)),
        el('p', {}, gardienTxt)),
      el('section', {},
        el('h4', {}, T.secrets),
        el('ul', { class: 'journal-secrets' }, p.secrets.map((x) => el('li', { class: x.connu ? 'connu' : '' },
          el('strong', {}, x.connu ? x.nom : '?'),
          el('span', { class: 'texte-secondaire' }, x.connu ? (x.objectifs.length ? `${T.secretConnu} · ${x.faits}/${x.objectifs.length}` : T.secretConnu) : T.secretInconnu))))),
      el('section', {}, el('h4', {}, T.mysteres), el('ul', { class: 'journal-mysteres' }, reponses)));

    corps.replaceChildren(...[onglets, tete].filter(Boolean), el('div', { class: 'journal-corps' },
      el('div', { class: 'journal-galaxies', style: `--cols:${p.galaxies.length}` },
        p.galaxies.map(carte)),
      cote));
  }
  dessiner();
  return fermer;
}

// Touche J : à la base et en expédition (pas pendant un abordage ni sur les autres écrans).
entree.surAction('journal', (e) => {
  if (!['phare', 'expedition'].includes(ecrans.actuel) || document.querySelector('dialog[open]')) return;
  e?.preventDefault?.();
  ouvrirJournal();
});
