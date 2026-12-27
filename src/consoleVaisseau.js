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
import { pret } from './coques3d.js';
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
    // Grand portrait de la console forgée : vivant ; sinon la photo fixe.
    if (E.consoleBas?.dataset.forge) import('./heros3d.js').then((m) => { vivant = m; m.animerPortrait(canvas, eq); }, () => dessinerPortraitHeros(canvas, eq));
    else dessinerPortraitHeros(canvas, eq);
  };
  b.redessiner = redessiner;
  partie.surChangement(() => redessiner(false));
  let attente = 0;
  window.addEventListener('resize', () => {
    // Le cadre se refait quand la fenêtre a fini de changer de taille.
    clearTimeout(attente);
    attente = setTimeout(() => forger(E, b).then(() => redessiner(false)), 180);
  });
  branches.set(E, b);
  return b;
}

// Le cadre en 3D (forgeConsole.js), refait quand la taille change ; b.apres : la scène se recentre.
async function forger(E, b) {
  const console_ = E.consoleBas, ecran = console_?.closest('#ecran-expedition');
  if (!ecran || !console_.clientWidth) return;
  try {
    const F = await import('./forgeConsole.js');
    const avant = console_.dataset.forge;
    // La classe change la mise en page : on mesure après elle.
    if (console_.clientWidth >= 1181) ecran.classList.add('forgee'); else { ecran.classList.remove('forgee'); delete console_.dataset.forge; }
    if (F.forgerConsole({ consoleEl: console_, ecran })) { F.forgerPlaque(ecran); poserHologramme(E, F); import('./iconesCommandes.js').then((m) => m.poserIcones(console_.querySelector('.cmd-grille')), () => {}); }
    if (avant !== console_.dataset.forge) b.apres?.();
    if (!console_.dataset.forge) replier(console_);
  } catch (e) { replier(console_); ecran.classList.remove('forgee'); delete console_.dataset.forge; console.warn('Console 3D indisponible', e); }
}
// Sans cadre 3D, il n'y aura pas d'icônes en relief : les dessins au trait servent.
function replier(c) { for (const x of c.querySelectorAll('.cmd-bouton svg')) x.classList.add('repli'); }
// Hologramme : le vrai vaisseau vu de dessus, dans le dessin existant (les fissures restent).
async function poserHologramme(E, F) {
  const svgHolo = E.holo?.querySelector('.hologramme'), id = modeleVaisseau();
  if (!svgHolo || svgHolo.dataset.photo === id) return;
  if (!await pret(id) || svgHolo.dataset.photo === id) return;
  const c = F.photoHologramme(id);
  if (!c) return;
  for (const n of [...svgHolo.children]) if (!n.classList.contains('holo-fissures') && !n.classList.contains('holo-bouclier')) n.remove();
  const im = document.createElementNS('http://www.w3.org/2000/svg', 'image');
  for (const [k, v] of Object.entries({ href: c.toDataURL('image/png'), x: 4, y: -4, width: 132, height: 82, class: 'holo-photo' })) im.setAttribute(k, v);
  svgHolo.prepend(im);
  svgHolo.dataset.photo = svgHolo.dataset.modele = id;
}

// Kael réagit (« parle », « douleur ») : seulement si le portrait vivant est chargé.
let vivant = null;
export function kaelReagit(nom, duree) { vivant?.reagir(nom, duree); }

export function majConsoleVaisseau(E, apres) {
  const b = branches.get(E) || brancher(E);
  if (apres) b.apres = apres;
  // Hologramme : le vaisseau piloté.
  const svgHolo = E.holo?.querySelector('.hologramme');
  const id = modeleVaisseau();
  // Sur PC, la photo du vrai vaisseau arrive avec le cadre : la silhouette ne sert que sans elle.
  const dessiner = () => {
    if (!svgHolo || svgHolo.dataset.modele === id || svgHolo.dataset.photo === id) return;
    for (const n of [...svgHolo.children]) if (!n.classList.contains('holo-fissures') && !n.classList.contains('holo-bouclier')) n.remove();
    delete svgHolo.dataset.photo;
    svgHolo.insertAdjacentHTML('afterbegin', silhouette(id));
    svgHolo.dataset.modele = id;
  };
  if (svgHolo && svgHolo.dataset.photo !== id) for (const n of [...svgHolo.children]) if (!n.classList.contains('holo-fissures') && !n.classList.contains('holo-bouclier')) n.remove();
  // Portrait : une fois la console à sa taille.
  requestAnimationFrame(() => forger(E, b).then(() => { dessiner(); b.redessiner(false); }));
}
