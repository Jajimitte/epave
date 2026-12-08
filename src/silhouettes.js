// Silhouettes 2D des vaisseaux vus de dessus (étape EV), au format de l'hologramme de la
// console (viewBox 0 0 140 74, nez à droite) : la canonnière reprend le dessin d'E2f, les
// autres sont tracées depuis les mêmes cotes que leur modèle 3D (vaisseaux3d.js).
//
// - silhouette(id) -> contenu SVG (traits en currentColor, quelques aplats à 30 %), pour
//   l'hologramme (console.js) et les cartes du hangar quand la 3D n'est pas là.

const CANONNIERE = '<g fill="none" stroke="currentColor" stroke-width="1.2"><polygon points="16,29 51,25 96,29 132,37 96,45 51,49 16,45"/><polygon points="30,28 80,28 50,5 22,3"/><polygon points="30,46 80,46 50,69 22,71"/><rect x="10" y="18" width="38" height="10" rx="4"/><rect x="10" y="46" width="38" height="10" rx="4"/><polygon points="22,31 78,32 102,37 78,42 22,43"/><path d="M66 21 H100 M66 53 H100 M24 37 H34"/></g><g fill="currentColor" opacity=".3"><polygon points="85,34 99,35 106,37 99,39 85,40"/><circle cx="31" cy="37" r="5"/></g>';

// Cotes du modèle 3D (x vers le nez, z sur le côté) -> repère de l'hologramme.
const K = 5.8, CX = 68, CY = 37;
const pt = ([x, z]) => `${(CX + x * K).toFixed(1)},${(CY + z * K).toFixed(1)}`;
const poly = (pts) => `<polygon points="${pts.map(pt).join(' ')}"/>`;
const miroir = (pts) => pts.map(([x, z]) => [x, -z]);
const rect = (x0, z0, x1, z1) => poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const trait = (a, b) => `<path d="M${pt(a)} L${pt(b)}"/>`;
const dessin = (traits, aplats = '') => `<g fill="none" stroke="currentColor" stroke-width="1.2">${traits}</g><g fill="currentColor" opacity=".3">${aplats}</g>`;

const AILE_I = [[-4.4, -0.8], [-0.2, -0.8], [-3.0, -4.4], [-4.9, -4.5]];
const TREMIE = [[-2.6, -2.3], [3.0, -2.4], [2.6, -3.9], [-2.2, -3.9]];

const SILHOUETTES = {
  canonniere: CANONNIERE,
  cargo: dessin(
    poly([[-8.1, -3.9], [-6.6, -3.9], [-6.6, -2.4], [4.6, -2.4], [7.2, -1.9], [8.6, -0.8], [8.6, 0.8], [7.2, 1.9], [4.6, 2.4], [-6.6, 2.4], [-6.6, 3.9], [-8.1, 3.9]])
    + [2.4, -0.25, -2.9, -5.55].map((x) => rect(x - 1.2, -2.8, x + 1.2, -1.1) + (x === -2.9 ? '' : rect(x - 1.2, 1.1, x + 1.2, 2.8))).join('')
    + [-3, -1, 1, 3].map((z) => rect(-9.6, z - 0.7, -8.1, z + 0.7)).join('')
    + trait([-7.4, -3.0], [3.8, -3.0]) + trait([-7.4, 3.0], [3.8, 3.0]),
    poly([[6.0, -1.35], [7.2, -1.1], [7.75, 0], [7.2, 1.1], [6.0, 1.35]]) + rect(-3.5, 1.1, -2.3, 2.8)),
  intercepteur: dessin(
    poly([[-5.0, -0.95], [1.5, -0.9], [5.5, -0.45], [9.6, 0], [5.5, 0.45], [1.5, 0.9], [-5.0, 0.95]])
    + poly(AILE_I) + poly(miroir(AILE_I))
    + poly([[3.4, -0.5], [4.6, -0.5], [3.6, -1.6], [3.0, -1.6]]) + poly([[3.4, 0.5], [4.6, 0.5], [3.6, 1.6], [3.0, 1.6]])
    + rect(-6.2, -0.95, -4.4, 0.95) + rect(-5.6, -1.9, -4.2, -1.0) + rect(-5.6, 1.0, -4.2, 1.9)
    + trait([-1.6, -2.35], [3.0, -2.35]) + trait([-1.6, 2.35], [3.0, 2.35]),
    poly([[2.3, -0.42], [3.6, -0.38], [4.7, 0], [3.6, 0.38], [2.3, 0.42]])),
  minier: dessin(
    poly([[-5.4, -2.3], [2.8, -2.5], [4.6, -1.7], [4.6, 1.7], [2.8, 2.5], [-5.4, 2.3]])
    + poly(TREMIE) + poly(miroir(TREMIE))
    + rect(4.6, -1.15, 7.5, -0.75) + rect(4.6, 0.75, 7.5, 1.15)
    + poly([[7.85, -0.95], [11.3, 0], [7.85, 0.95]]) + trait([8.5, -0.6], [9.2, 0.5]) + trait([9.4, -0.4], [10.0, 0.3])
    + rect(-7.6, -2.6, -5.0, -0.8) + rect(-7.6, 0.8, -5.0, 2.6),
    poly([[-4.6, -1.3], [-2.0, -1.2], [-1.4, 0], [-2.0, 1.2], [-4.6, 1.3]]) + rect(-1.6, -3.6, 2.0, -2.6) + rect(-1.6, 2.6, 2.0, 3.6)),
  epave: dessin(
    poly([[-6.0, -1.6], [-1, -2.2], [4.0, -1.6], [6.4, -0.6], [6.4, 0.6], [4.0, 1.6], [-1, 2.2], [-6.0, 1.6]])
    + poly([[-4.2, -1.7], [1.6, -1.9], [-2.6, -6.0], [-5.4, -6.4]]) + poly([[-4.0, 1.7], [1.2, 1.9], [-0.6, 3.6], [-3.8, 3.9]])
    + poly([[4.6, -0.3], [9.8, -0.32], [8.3, -1.05], [4.3, -1.75]]) + poly([[4.6, 0.3], [9.8, 0.32], [8.3, 1.05], [4.3, 1.75]])
    + trait([-1.0, 3.6], [-0.2, 5.4]) + trait([-2.8, 3.8], [-1.8, 5.2])
    + rect(-8.0, -3.1, -5.2, -1.3) + rect(-8.0, 1.4, -5.6, 3.0)
    + [-4.6, -3.1, -1.6, -0.1, 1.4].map((x) => trait([x, -1.5], [x, 1.5])).join(''),
    poly([[2.6, -0.32], [4.3, -0.22], [4.8, 0], [4.3, 0.22], [2.6, 0.32]]) + rect(6.2, -0.3, 6.7, 0.3)),
};

export function silhouette(id) {
  return SILHOUETTES[id] || CANONNIERE;
}
