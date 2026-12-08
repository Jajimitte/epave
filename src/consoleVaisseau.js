// Visuels de la console d'exploration (étape EV) : l'hologramme montre le vaisseau piloté
// (silhouette vue de dessus, src/silhouettes.js) et le portrait du héros est le vrai héros en
// 3D (src/heros3d.js via dessinerPortraitHeros de la fiche du héros), qui suit son équipement.
//
// - majConsoleVaisseau(el) : el = ihm.el de la console (holo, portrait). Appelée à l'entrée de
//   chaque expédition par expedition.js ; ne refait rien si le vaisseau et l'équipement n'ont
//   pas changé. Les fissures de l'hologramme (combatHud.js) restent par-dessus.
// Rien à chaque image : le portrait se redessine quand l'équipement ou la taille change.

import { partie } from './sauvegarde.js';
import { modeleVaisseau } from './vaisseau.js';
import { silhouette } from './silhouettes.js';
import { dessinerPortraitHeros } from './ficheHeros.js';

const branches = new WeakMap();

function brancher(E) {
  const canvas = document.createElement('canvas');
  canvas.className = 'portrait-heros portrait-console';
  E.portrait?.querySelector('.portrait-svg')?.replaceWith(canvas);
  const b = { canvas, cle: '', taille: '' };
  const redessiner = (force) => {
    const eq = partie.etat?.heros?.equipement;
    if (!eq || !canvas.isConnected || !canvas.clientWidth) return;
    const cle = JSON.stringify(eq), taille = `${canvas.clientWidth}x${canvas.clientHeight}`;
    if (!force && cle === b.cle && taille === b.taille) return;
    b.cle = cle; b.taille = taille;
    dessinerPortraitHeros(canvas, eq);
  };
  b.redessiner = redessiner;
  partie.surChangement(() => redessiner(false));
  let attente = 0;
  window.addEventListener('resize', () => {
    if (attente) return;
    attente = requestAnimationFrame(() => { attente = 0; redessiner(false); });
  });
  branches.set(E, b);
  return b;
}

export function majConsoleVaisseau(E) {
  const b = branches.get(E) || brancher(E);
  // Hologramme : le vaisseau piloté.
  const svgHolo = E.holo?.querySelector('.hologramme');
  const id = modeleVaisseau();
  if (svgHolo && svgHolo.dataset.modele !== id) {
    for (const n of [...svgHolo.children]) if (!n.classList.contains('holo-fissures')) n.remove();
    svgHolo.insertAdjacentHTML('afterbegin', silhouette(id));
    svgHolo.dataset.modele = id;
  }
  // Portrait : une fois la console à sa taille.
  requestAnimationFrame(() => b.redessiner(false));
}
