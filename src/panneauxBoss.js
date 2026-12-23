// Panneau d'un nid-mère ou d'un gardien (étape E9), ouvert par expedition.js (à l'approche du
// boss, une fois, ou en s'amarrant à son épave) au moyen de panneaux.js et
// panneauxProfondeur.js.
//
// ouvrirPanneauBoss(p, api) : nom, description (récit provisoire, data/textesBoss.js), état
// (endormi, blessé, éteint ou abattu), phases, récompense, conseil, et le bouton « Affronter »
// (api.affronter(p) : le combat s'engage, le vaisseau se place à portée). api : galaxie,
// etatBoss(i) -> { type, pv, pvMax, phase, phases, etat } (src/boss.js), affronter(p),
// marquerVisite(p), baliseDeja (balise déjà posée à cette profondeur).

import { el, svg } from './outils.js';
import { entete, panneau, boutons } from './panneaux.js';
import { ICONES } from './icones.js';
import { TEXTES_BOSS } from '../data/textesBoss.js';

const T = TEXTES_BOSS.panneau;

function vignetteBoss(type) {
  return el('span', { class: 'panneau-vignette vignette-icone vignette-boss', style: `color:${type === 'nidmere' ? '#ff4a4a' : type === 'source' ? '#c070ff' : '#ff7a3a'}`, 'aria-hidden': 'true' },
    svg(ICONES[type === 'nidmere' || type === 'source' ? type : 'gardien'], 'viewBox="0 0 24 24" class="icone"'));
}

export function ouvrirPanneauBoss(p, api) {
  const e = api.etatBoss(p.i);
  if (!e) return false;
  api.marquerVisite(p);
  const D = TEXTES_BOSS.types[e.type];
  const n = api.galaxie.profondeur;
  const mort = e.etat === 'mort';
  const part = Math.ceil((e.pv / e.pvMax) * 100);
  const etat = mort ? (e.type === 'nidmere' || e.type === 'source' ? T.mort : T.abattu)
    : e.etat === 'combat' ? T.combat.replace('{p}', part)
      : part < 100 ? T.blesse.replace('{p}', part) : e.type === 'source' ? T.endormiSource : T.endormi;
  const { montrer, fermer } = panneau(D.nom);
  const ligne = (a, b) => el('li', {}, el('span', { class: 'texte-secondaire' }, a), el('strong', {}, b));
  const phases = D.phases.map((nom, k) => `${k + 1}. ${nom}`).join(' · ');
  montrer([
    entete(vignetteBoss(e.type), D.nom, D.sousTitre.replace('{n}', n), mort ? { texte: etat, classe: 'etiquette-ok' } : null),
    el('p', { class: 'panneau-recit' }, mort ? (e.type === 'nidmere' ? T.texteMort : e.type === 'source' ? T.texteSource : T.texteAbattu) : D.texte),
  ], [
    el('ul', { class: 'liste-faits' },
      ligne(T.etat, etat),
      mort ? null : ligne(T.phases, phases),
      mort ? null : ligne(T.recompense, D.recompense.replace('{n}', n))),
    !mort && api.baliseDeja && e.type !== 'nidmere' ? el('p', { class: 'texte-secondaire' }, T.baliseDeja) : null,
    mort ? null : el('p', { class: 'texte-secondaire' }, e.type === 'source' ? T.aideSource : T.aide),
    boutons(mort ? [{ texte: T.fermer, principal: true, action: fermer }]
      : [{ texte: T.affronter, id: 'affronter', principal: true, touche: 'interagir', action: () => { fermer(); api.affronter(p); } }, { texte: T.plusTard, action: fermer }]),
  ]);
  return true;
}
