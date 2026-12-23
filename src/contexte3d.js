// Perte du contexte WebGL (pilote graphique redémarré, mémoire vidéo pleine) : l'image devient
// noire. surveillerContexte(canvas) sauvegarde et ouvre une fenêtre, ce qui met le jeu en pause
// (expédition et abordage s'arrêtent tant qu'une fenêtre est ouverte). three.js redemande le
// contexte de lui-même : s'il revient, la fenêtre se ferme.

import { el } from './outils.js';
import { ecrans } from './ecrans.js';
import { partie } from './sauvegarde.js';
import { TEXTES } from '../data/textes.js';

const perdus = new Set();
let fermer = null;

export function surveillerContexte(canvas) {
  canvas.addEventListener('webglcontextlost', () => {
    perdus.add(canvas);
    if (fermer) return;
    const T = TEXTES.console;
    partie.sauverMaintenant();
    fermer = ecrans.fenetre({
      titre: T.contextePerduTitre, contenu: el('p', {}, T.contextePerduTexte), classe: 'fenetre-contexte',
      actions: [{ texte: T.contextePerduRecharger, principal: true, action: () => location.reload() }],
    });
  });
  canvas.addEventListener('webglcontextrestored', () => {
    perdus.delete(canvas);
    if (!perdus.size) { fermer?.(); fermer = null; }
  });
}
