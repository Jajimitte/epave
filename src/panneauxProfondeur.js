// Panneaux de l'étape E3, ouverts par expedition.js : sortie (saut), gardien, Source.
//
// - ouvrirPanneauSortie(s, api) : ce que le scanner lit de la destination (nom, profondeur,
//   taille, particularité), le coût du saut et le bouton « Sauter » (touche Interagir). Si
//   l'on ne peut pas payer, le bouton est grisé et le panneau dit ce qui manque. « Sauter »
//   demande une confirmation simple (coût, destination, points repérés non visités laissés
//   derrière) ; la confirmation appelle api.sauter(s), qui ferme le panneau et lance le saut.
// - ouvrirPanneauProfondeur(p, api) : Source (E11 : son combat passe par panneauxBoss). Le gardien s'ouvre depuis E9 par
//   panneauxBoss.js (sa branche ici ne sert plus que de repli).
// api (expedition.js) : galaxie, carburant, donnees, nonVisites(), sauter(s), marquerVisite(p),
// bloqueSaut() (E10 : texte de la crise qui bloque le saut, ou null ; « Sauter » est alors grisé).

import { el, svg } from './outils.js';
import { vignette, entete, panneau, boutons } from './panneaux.js';
import { creerSprites, dessinerSortie } from './dessins.js';
import { ICONES } from './icones.js';
import { coutSaut, manqueSaut, estGardien, estSource, profondeurMax } from './profondeur.js';
import { deriver } from './alea.js';
import { vueEpave, PASSAGES_ORDRE } from './ecranAbordage.js';
import { lieu, secteur } from './secteurs.js'; // EC
import { SORTIES } from '../data/galaxies.js';
import { SORTIES_TEXTES } from '../data/evenements.js';
import { TEXTES_PROFONDEUR } from '../data/textesProfondeur.js';

const T = TEXTES_PROFONDEUR.sortie;
const R = TEXTES_PROFONDEUR.ressources;
let sprites = null;

const quantite = (id, n) => `${n} ${R[id][n > 1 ? 1 : 0]}`;
export const texteCout = (cout) => Object.entries(cout).map(([id, n]) => quantite(id, n)).join(' et ');

function ligne(a, b) {
  return el('li', {}, el('span', { class: 'texte-secondaire' }, a), el('strong', {}, b));
}

export function ouvrirPanneauSortie(s, api) {
  const type = SORTIES.types[s.type];
  const dest = s.destination;
  const { montrer, fermer } = panneau(type.nom);
  sprites ??= creerSprites(Math.min(window.devicePixelRatio || 1, 2));
  const vig = () => vignette((x) => dessinerSortie(x, sprites, s.type, 32, 32, 22, 1.3));
  const cout = coutSaut(s.type);
  let envoye = false;

  function lecture() {
    const ecart = dest.profondeur - api.galaxie.profondeur;
    const note = ecart > 1 ? ` (${T.sautDouble})` : type.saut > ecart ? ` (${T.sautLimite})` : '';
    // EC : une galaxie d'un secteur montre son secteur (la profondeur ne s'affiche plus) ;
    // inconnue (secret, gardien pas localisé), le scanner n'en lit rien.
    const L = dest.lieu ? lieu(dest.lieu) : null;
    const inconnue = api.nomDestination?.(s) || null;
    return [
      el('p', { class: 'panneau-lecture' }, T.lectureScanner),
      el('ul', { class: 'liste-faits' },
        ligne(T.destination, inconnue || dest.nom),
        L ? ligne(T.secteur, secteur(L.secteur).nom) : ligne(T.profondeur, `${dest.profondeur}${note}`),
        ligne(T.taille, inconnue ? '?' : dest.taille.nom),
        ligne(T.particularite, inconnue ? '?' : dest.particularite.nom)),
      inconnue ? null : el('p', { class: 'texte-secondaire' }, dest.particularite.resume),
      estGardien(dest.profondeur) ? el('p', { class: 'saut-alerte' }, svg(ICONES.gardien, 'viewBox="0 0 24 24" class="icone"'), T.gardien) : null,
      dest.profondeur >= profondeurMax() ? el('p', { class: 'saut-alerte' }, svg(ICONES.source, 'viewBox="0 0 24 24" class="icone"'), T.source) : null,
    ];
  }

  function accueil() {
    const manque = manqueSaut(s.type, { carburant: api.carburant, donnees: api.donnees });
    const crise = api.bloqueSaut?.(s) || null; // E10 : une crise (Nécrose) bloque le saut ; EC : sortie verrouillée
    const bloque = manque.length > 0 || Boolean(crise);
    const idManque = `manque-${s.i}`;
    montrer([
      entete(vig(), T.versProfondeur.replace('{n}', dest.profondeur), T.sortie, null),
      el('p', {}, SORTIES_TEXTES[s.type]),
      el('div', { class: `encart saut-cout${bloque ? ' saut-cout-manque' : ''}` },
        el('p', {}, el('strong', {}, `${T.cout} : `), texteCout(cout), '.'),
        el('p', { class: 'texte-secondaire' }, T.vousAvez.replace('{carburant}', api.carburant).replace('{donnees}', api.donnees)),
        manque.length ? el('p', { id: crise ? undefined : idManque, class: 'saut-manque' }, T.manque.replace('{liste}', manque.map((m) => quantite(m.id, m.manque)).join(' et '))) : null,
        crise ? el('p', { id: idManque, class: 'saut-manque saut-crise' }, crise) : null),
    ], [
      ...lecture(),
      boutons([
        { texte: T.fermer, principal: bloque, action: fermer },
        { texte: T.sauter, id: 'sauter', principal: !bloque, touche: bloque ? undefined : 'interagir', desactive: bloque, decrit: bloque ? idManque : undefined, action: confirmer },
      ], 'saut-boutons'),
    ]);
  }

  function confirmer() {
    if (envoye) return;
    if (manqueSaut(s.type, { carburant: api.carburant, donnees: api.donnees }).length || api.bloqueSaut?.(s)) { accueil(); return; }
    const laisses = api.nonVisites();
    montrer([
      entete(vig(), T.confirmerTitre, T.versProfondeur.replace('{n}', dest.profondeur), null),
      el('p', {}, T.confirmerTexte),
    ], [
      el('ul', { class: 'liste-faits' },
        ligne(T.ligneCout, texteCout(cout)),
        ligne(T.ligneDestination, dest.lieu ? dest.nom : `${dest.nom} · ${T.profondeur.toLowerCase()} ${dest.profondeur}`),
        ligne(T.ligneLaisses, laisses ? String(laisses) : T.laissesAucun)),
      boutons([
        { texte: T.annuler, action: accueil },
        ...(api.aborder && !api.barre && vueEpave() === 'visiere' ? [{ texte: T.piloter, id: 'piloter', action: () => { if (envoye) return; envoye = true; fermer(); api.aborder({ i: s.i, graine: deriver(api.galaxie.graine, 5100 + s.i) }, { poste: true, passage: PASSAGES_ORDRE.indexOf(s.type) + 1 }); } }] : []),
        { texte: T.confirmer, id: 'confirmer', principal: true, action: () => {
          if (envoye) return; // clics frénétiques : un seul saut
          envoye = true;
          fermer();
          if (api.barre) api.aborder({ i: s.i, graine: deriver(api.galaxie.graine, 5100 + s.i) }, { poste: true, passage: PASSAGES_ORDRE.indexOf(s.type) + 1 }); else api.sauter(s);
        } },
      ], 'saut-boutons'),
    ]);
  }

  accueil();
}

// --- Gardien et Source -------------------------------------------------------------------

function vignetteIcone(type, couleur) {
  return el('span', { class: 'panneau-vignette vignette-icone', style: `color:${couleur}`, 'aria-hidden': 'true' },
    svg(ICONES[type], 'viewBox="0 0 24 24" class="icone"'));
}

export function ouvrirPanneauProfondeur(p, api) {
  const g = api.galaxie;
  api.marquerVisite(p);
  if (p.type === 'source' || estSource(g.profondeur)) {
    const S = TEXTES_PROFONDEUR.source;
    const { montrer, fermer } = panneau(S.titre);
    montrer([entete(vignetteIcone('source', '#c2b85c'), S.titre, S.sousTitre, null), el('p', {}, S.texte)], [
      boutons([{ texte: T.fermer, principal: true, action: fermer }])]);
    return;
  }
  const G = TEXTES_PROFONDEUR.gardien;
  const { montrer, fermer } = panneau(G.titre);
  montrer([entete(vignetteIcone('gardien', '#f77f44'), G.titre, G.sousTitre, null), el('p', {}, G.texte)], [
    el('div', { class: 'encart' }, el('p', {}, el('strong', {}, G.aVenir))),
    el('p', { class: 'texte-secondaire saut-balise' }, svg(ICONES.balise, 'viewBox="0 0 24 24" class="icone"'), G.balise.replace('{n}', g.profondeur)),
    boutons([{ texte: T.fermer, principal: true, action: fermer }])]);
}
