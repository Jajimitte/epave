// Panneau d'une épave (E5) : sa taille (tirée de sa graine), son état (jamais abordée,
// entamée, fouillée) et le bouton « Aborder » (touche Interagir), qui appelle api.aborder(p)
// (expedition.js : l'abordage commence, écran ecranAbordage.js). Une épave fouillée le reste :
// le bouton est alors grisé.

import { el } from './outils.js';
import { panneau, entete, vignette, boutons } from './panneaux.js';
import { tailleEpave } from './abordageGen.js';
import { statsHeros } from './heros.js';
import { partie } from './sauvegarde.js';
import { creerSprites } from './dessins.js';
import { deriver } from './alea.js';
import { TEXTES } from '../data/textes.js';
import { DESCRIPTIONS } from '../data/evenements.js';
import { TYPES_POI } from '../data/galaxies.js';
import { TEXTES_ABORDAGE as TA } from '../data/textesAbordage.js';
import { vueEpave } from './ecranAbordage.js';
import { LAMPE } from '../data/abordage.js';
import { DESTINS } from '../data/destins.js';
import { destinDe } from './visiereDestins.js';
import { rescapeIci } from './rescapes.js';
import { TEXTES_EQUIPAGES } from '../data/equipages.js';

const T = TEXTES.panneaux;
let sprites = null;

export function panneauEpave(p, api) {
  sprites ??= creerSprites(Math.min(window.devicePixelRatio || 1, 2));
  const vig = vignette((x) => { const s = sprites.epave; const t = s.taille * 1.3; x.drawImage(s, 32 - t / 2, 32 - t / 2, t, t); });
  const etat = api.etatEpave(p);
  api.marquerVisite(p); // visitée à l'approche, comme avant E5 (compte des épaves des crises E10)
  const fouillee = Boolean(etat?.f);
  const entamee = Boolean(etat) && !fouillee;
  const taille = tailleEpave(p.graine, api.galaxie.profondeur);
  const { montrer, fermer } = panneau(TYPES_POI.epave.nom);
  const etiquette = fouillee ? { texte: TA.fouillee, classe: 'etiquette-ok' } : entamee ? { texte: TA.entamee, classe: 'etiquette-verrou' } : null;
  const description = DESCRIPTIONS.epave[deriver(p.graine, 1) % DESCRIPTIONS.epave.length];
  const releve = DESTINS[destinDe(p)].releve; // ce que le vaisseau en devine d'ici
  const batteries = Math.round(statsHeros(partie.etat).batteries * LAMPE.secondesParCharge); // charges (E8) -> secondes
  montrer([
    entete(vig, T.sousTitres.epave, null, etiquette),
    el('p', {}, description), releve && el('p', {}, releve), !fouillee && vueEpave() === 'visiere' && rescapeIci(p.graine, partie.etat) && el('p', {}, TEXTES_EQUIPAGES.rescape)].filter(Boolean), [
    el('p', { class: 'texte-secondaire' }, TA.tailleEpave.replace('{taille}', taille.nom).replace('{ponts}', taille.ponts), ' ',
      fouillee ? TA.fouilleeTexte : entamee ? TA.entameeTexte : TA.aborderAide.replace('{s}', batteries)),
    boutons([
      { texte: TA.aborder, principal: true, touche: fouillee ? undefined : 'interagir', desactive: fouillee, id: 'aborder', action: () => { fermer(); api.aborder(p); } },
      vueEpave() === 'visiere' && !fouillee ? { texte: TA.piloter, id: 'piloter', action: () => { fermer(); api.aborder(p, { poste: true }); } } : null,
      { texte: T.plusTard, action: fermer },
    ].filter(Boolean))]);
}
