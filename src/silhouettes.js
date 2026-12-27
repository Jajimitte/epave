// Silhouettes 2D des vaisseaux vus de dessus (étape EV), au format de l'hologramme de la
// console (viewBox 0 0 140 74, nez à droite), tracées depuis les cotes de leur coque
// (art/blender/vaisseaux/coques.py).
//
// - silhouette(id) -> contenu SVG (traits en currentColor, quelques aplats à 30 %), pour
//   l'hologramme (console.js) et les cartes du hangar quand la 3D n'est pas là.

// Cotes du modèle 3D (x vers le nez, z sur le côté) -> repère de l'hologramme.
const K = 5.8, CX = 68, CY = 37;
const pt = ([x, z]) => `${(CX + x * K).toFixed(1)},${(CY + z * K).toFixed(1)}`;
const poly = (pts) => `<polygon points="${pts.map(pt).join(' ')}"/>`;
const miroir = (pts) => pts.map(([x, z]) => [x, -z]);
const rect = (x0, z0, x1, z1) => poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const trait = (a, b) => `<path d="M${pt(a)} L${pt(b)}"/>`;
const dessin = (traits, aplats = '') => `<g fill="none" stroke="currentColor" stroke-width="1.2">${traits}</g><g fill="currentColor" opacity=".3">${aplats}</g>`;

// Une forme et son reflet de l'autre bord.
const deux = (pts) => poly(pts) + poly(miroir(pts));
const paire = (x0, z0, x1, z1) => rect(x0, z0, x1, z1) + rect(x0, -z1, x1, -z0);

const SILHOUETTES = {
  canonniere: dessin(
    poly([[-5.2, -1.7], [1.2, -2], [4.3, -1.25], [6.8, -0.5], [6.8, 0.5], [4.3, 1.25], [1.2, 2], [-5.2, 1.7]])
    + paire(-5.9, 1.85, -1.2, 3.4) + paire(-6.7, 1.7, -5.9, 3.5) + deux([[-4.3, 3.4], [-1.6, 3.4], [-3.6, 6], [-5.4, 6]])
    + deux([[-1.2, 2], [1.2, 1.8], [0.6, 3], [-0.6, 3.7], [-1.2, 3.7]]) + deux([[0.5, 3.35], [3.7, 3.35], [3.7, 3.65], [0.5, 3.65]]),
    poly([[-1, -1.1], [1.9, -1], [3.1, -0.5], [3.1, 0.5], [1.9, 1], [-1, 1.1]]) + rect(-3.3, -0.85, -1.3, 0.85)),
  cargo: dessin(
    rect(-6.3, -3, -2.9, 3) + poly([[2.6, -2.7], [4.6, -2.7], [5.9, -1.7], [6.4, -1.7], [6.4, 1.7], [5.9, 1.7], [4.6, 2.7], [2.6, 2.7]])
    + paire(-2.7, 1.5, -0.3, 3.2) + paire(0, 1.5, 2.4, 3.2) + rect(-1.9, -0.85, 1.5, 0.85) + paire(-6.6, 3, -3.4, 4.4) + paire(-7.9, 0.25, -6.3, 2.5) + paire(-7.2, 3.1, -6.6, 4.3),
    poly([[3, -1.7], [4.9, -1.3], [4.9, 1.3], [3, 1.7]]) + paire(0, 1.5, 2.4, 3.2)),
  intercepteur: dessin(
    poly([[-4.7, -1.25], [0.6, -1.2], [5.2, -0.7], [9.3, 0], [5.2, 0.7], [0.6, 1.2], [-4.7, 1.25]])
    + deux([[-4.4, 1.2], [0.6, 1.2], [-1.5, 2.8], [-3.2, 4.9], [-3.9, 4.8], [-4.2, 2.8]]) + deux([[3.9, 0.8], [5, 0.7], [3.8, 1.75], [3.3, 1.75]])
    + paire(-5.4, 0.95, -4.7, 1.95) + rect(-5.9, -0.88, -4.7, 0.88) + trait([-1, -2.35], [3, -2.35]) + trait([-1, 2.35], [3, 2.35]),
    poly([[-0.2, -0.6], [2.2, -0.5], [3.3, 0], [2.2, 0.5], [-0.2, 0.6]]) + deux([[-4.2, 2.8], [-1.5, 2.8], [-3.2, 4.9], [-3.9, 4.8]])),
  minier: dessin(
    poly([[-5.6, -2.5], [2.6, -2.8], [4.4, -1.9], [4.4, 1.9], [2.6, 2.8], [-5.6, 2.5]]) + paire(-2.9, 2.6, 2.5, 4.35) + deux([[4.6, 1.35], [7.5, 0.95], [7.5, 1.35], [4.6, 1.9]])
    + rect(6.9, -1.15, 7.7, 1.15) + poly([[7.75, -0.95], [10.9, 0], [7.75, 0.95]]) + trait([8.4, -0.75], [9, 0.55]) + trait([9.3, -0.45], [9.8, 0.3]) + paire(-6.6, 0.75, -3.6, 2.65) + paire(-7.4, 0.8, -6.6, 2.6),
    poly([[-4.9, -1.5], [-2.2, -1.5], [-1.7, 0], [-2.2, 1.5], [-4.9, 1.5]]) + paire(-2.7, 2.9, 2.3, 4.1)),
  epave: dessin(
    poly([[1.9, -1.7], [3.8, -1.65], [5, -1], [5.8, -1], [5.8, 1], [5, 1], [3.8, 1.65], [1.9, 1.7]]) + trait([-5.8, -0.3], [1.9, -0.3]) + trait([-5.8, 0.3], [1.9, 0.3])
    + [-4.6, -3.6, -2.6, -1.6, -0.6, 0.4, 1.4].map((x) => trait([x, -1.7], [x, 1.7])).join('') + paire(-7.6, 0.55, -4.7, 2.1) + paire(-8.4, 0.4, -7.6, 2.2)
    + deux([[-6.4, 2.1], [-3.6, 2.1], [-5.3, 4.6], [-6.6, 4.6]]) + trait([5.8, -1], [6.9, -0.9]) + trait([5.8, 1], [6.9, 0.9]),
    poly([[2.2, -0.8], [3.7, -0.5], [3.7, 0.5], [2.2, 0.8]]) + rect(-5.7, -2, -1.8, -0.6)),
};

export function silhouette(id) {
  return SILHOUETTES[id] || SILHOUETTES.canonniere;
}
