// Icônes des commandes en relief (24 déc., « plus proche de StarCraft ») : chaque touche montre un
// petit objet 3D photographié à l'avance (art/blender/vaisseaux/icones.py, assets/commandes).
// - poserIcones(grille) : remplace les traits des boutons [data-id] par leur image ; le trait reste
//   si l'image manque.
const DOSSIER = new URL('../assets/commandes/', import.meta.url);

export function poserIcones(grille) {
  if (!grille || grille.dataset.relief) return;
  grille.dataset.relief = '1';
  for (const b of grille.querySelectorAll('.cmd-bouton')) {
    const s = b.querySelector('svg'), i = new Image();
    if (!s) continue;
    i.alt = ''; i.className = 'cmd-relief'; i.draggable = false;
    i.src = new URL(`${b.dataset.id}.webp`, DOSSIER).href;
    s.style.visibility = 'hidden'; // jamais l'ancien trait avant l'image
    i.decode().then(() => s.replaceWith(i), () => { s.style.visibility = ''; s.classList.add('repli'); });
  }
}
