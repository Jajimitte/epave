// Écran de retour : résumé de la sortie qui vient de se terminer (temps passé,
// contamination atteinte, ressources rapportées, points d'intérêt visités).
// creerBilan({ continuer }) -> écran ; ecrans.afficher('bilan', bilan) avec le bilan
// fourni par expedition.js.
// E4 : après une chute (b.chute), le titre devient « Vaisseau perdu » et la cargaison perdue
// (b.perdu) est listée à la place des ressources rapportées ; b.coqueReparee : la coque,
// abîmée, a été réparée au Phare (gratuitement).

import { el, svg, nombre, duree } from './outils.js';
import { fond } from './fond.js';
import { partie } from './sauvegarde.js';
import { ICONES } from './icones.js';
import { RESSOURCES } from '../data/ressources.js';
import { TEXTES } from '../data/textes.js';
import { TYPES_POI } from '../data/galaxies.js';
import { TEXTES_PROFONDEUR } from '../data/textesProfondeur.js';
import { TEXTES_COMBAT as TC } from '../data/textesCombat.js';
import { greffe, synergies } from './greffes.js';
import { iconeGreffe } from './greffesExpedition.js';
import { TEXTES_GREFFES as TG } from '../data/greffes.js';

const T = TEXTES.bilan;

export function creerBilan({ continuer }) {
  const sousTitre = el('p', { class: 'bilan-galaxie' });
  const titre = el('h2', { id: 'bilan-titre' }, T.titre);
  const corps = el('div', { class: 'bilan-corps' });
  const portrait = el('canvas', {}); // Kael en transmission, sur PC
  const bContinuer = el('button', { class: 'bouton bouton-principal bouton-titre', type: 'button', 'data-focus-initial': '', onclick: continuer }, T.continuer);
  const element = el('section', { id: 'ecran-bilan', class: 'ecran', 'aria-labelledby': 'bilan-titre' },
    el('div', { class: 'bilan-cadre' },
      el('header', { class: 'bilan-tete' }, el('div', { class: 'bilan-portrait', 'aria-hidden': 'true' }, portrait),
        el('span', { class: 'bilan-sur' }, T.sousTitre),
        titre,
        sousTitre),
      corps,
      el('div', { class: 'bilan-actions' }, bContinuer)));

  function bloc(titre, ...contenu) {
    return el('section', { class: 'bilan-bloc' }, el('h3', {}, titre), ...contenu);
  }

  return {
    element,
    entrer(b) {
      fond.mode('titre');
      if (!b) { continuer(); return; }
      sousTitre.textContent = `${b.nom} · ${TEXTES.expedition.profondeur} ${b.profondeur}`;
      if (portrait.clientWidth) import('./heros3d.js').then((m) => m.animerPortrait(portrait, partie.etat?.heros?.equipement), () => {});
      titre.textContent = b.chute ? TC.bilanTitreChute : T.titre;
      element.classList.toggle('bilan-chute', Boolean(b.chute));
      const rapporte = RESSOURCES.filter((r) => b.cargaison[r.id] > 0);
      const perdus = b.chute ? RESSOURCES.filter((r) => b.perdu?.[r.id] > 0) : [];
      const visites = Object.entries(b.visites).sort((x, y) => y[1] - x[1]);
      corps.replaceChildren(...[
        el('div', { class: 'bilan-chiffres' },
          el('div', { class: 'bilan-chiffre' }, el('span', { class: 'texte-secondaire' }, T.temps), el('strong', {}, duree(b.dureeMs))),
          el('div', { class: 'bilan-chiffre' }, el('span', { class: 'texte-secondaire' }, T.contamination),
            el('strong', {}, `${b.contamination} %`), el('span', { class: 'bilan-note' }, T.retombee))),
        // E3 : parcours de l'expédition.
        el('div', { class: 'bilan-chiffres bilan-parcours' },
          el('div', { class: 'bilan-chiffre', 'data-id': 'galaxies' }, el('span', { class: 'texte-secondaire' }, TEXTES_PROFONDEUR.bilan.galaxies), el('strong', {}, String(b.galaxies ?? 1))),
          el('div', { class: 'bilan-chiffre', 'data-id': 'plus-profond' }, el('span', { class: 'texte-secondaire' }, TEXTES_PROFONDEUR.bilan.plusProfond), el('strong', {}, String(b.plusProfond ?? b.profondeur))),
          el('div', { class: 'bilan-chiffre', 'data-id': 'carburant' }, el('span', { class: 'texte-secondaire' }, TEXTES_PROFONDEUR.bilan.carburant), el('strong', {}, b.capacite ? `${b.carburant}/${b.capacite}` : String(b.carburant ?? 0)))),
        b.chute ? bloc(TC.bilanPerdu, perdus.length
          ? el('ul', { class: 'bilan-ressources bilan-perdu' }, perdus.map((r) => el('li', { class: `ressource-${r.id}` },
            svg(ICONES[r.id], 'viewBox="0 0 24 24" class="icone"'),
            el('span', {}, r.nom), el('strong', {}, `-${nombre(b.perdu[r.id])}`))))
          : el('p', { class: 'texte-secondaire' }, TC.chuteRien)) : null,
        b.coqueReparee || b.chute ? el('p', { class: 'texte-secondaire bilan-note-coque' }, TC.bilanCoque) : null,
        b.chute ? null : bloc(T.rapporte, rapporte.length
          ? el('ul', { class: 'bilan-ressources' }, rapporte.map((r) => el('li', { class: `ressource-${r.id}` },
            svg(ICONES[r.id], 'viewBox="0 0 24 24" class="icone"'),
            el('span', {}, r.nom), el('strong', {}, `+${nombre(b.cargaison[r.id])}`))))
          : el('p', { class: 'texte-secondaire' }, T.rien)),
        bloc(`${T.visites} (${b.nbVisites})`, visites.length
          ? el('ul', { class: 'bilan-visites' }, visites.map(([type, n]) =>
            el('li', {}, el('span', {}, n > 1 ? TYPES_POI[type].pluriel : TYPES_POI[type].nom), el('strong', {}, String(n)))))
          : el('p', { class: 'texte-secondaire' }, T.aucun)),
        // E6 : greffes de la sortie, perdues au retour comme à la chute (combos rappelés) ; au-delà
        // de 5, les noms restent dans les infobulles (et pour les lecteurs d'écran).
        b.greffes ? bloc(`${b.vasko ? TG.bilanTitreVasko : TG.bilanTitre} (${b.greffes.length})`, b.greffes.length
          ? el('div', { class: `bilan-greffes${b.greffes.length > 5 ? ' nombreuses' : ''}`, title: b.vasko ? TG.bilanNoteVasko : TG.bilanNote },
            el('ul', { class: 'bilan-greffes-icones' }, b.greffes.map(greffe).filter(Boolean).map((g) => el('li', { class: `rarete-${g.rarete}`, title: `${g.nom} : ${g.effet}` }, iconeGreffe(g)))),
            synergies(b.greffes).map((s) => el('span', { class: 'greffes-combo' }, s.nom)),
            el('p', { class: 'bilan-greffes-noms' }, b.greffes.map((id) => greffe(id)?.nom).filter(Boolean).join(' · ')))
          : el('p', { class: 'texte-secondaire' }, TG.bilanAucune)) : null].filter(Boolean));
    },
  };
}
