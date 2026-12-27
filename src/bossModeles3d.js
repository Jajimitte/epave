// Modèles des boss (refonte du 27 déc.) : sculptés et peints sous Blender (art/blender/vaisseaux/boss.py,
// chargés par coques3d.js), blindés par l'essaim avec ce qu'il a tué.
// - nid-mère : un cœur au fond d'un puits, douze plaques d'os par-dessus, un vaisseau avalé, des casques ;
// - vaisseau-ruche : un transport ouvert en deux par ce qu'il transportait ;
// - croiseur relevé : une carcasse de guerre cassée en cinq, recousue par la chair ;
// - entité d'écho : des coques entières, en lames, autour d'un vide ;
// - la Source : une lanterne sous quatre pétales, quarante casques dans la couronne.
//
// const F = creerModelesBoss(THREE, { outils, fusion }) (outils : creerModelesEnnemis) ;
// F[type]() -> modèle { g, etat, ... } animé par boss3d.js. etat = { uEtat, uAmp, uMort }
// (matiereFixe d'ennemis3d.js). 1 unité de modèle = S unités du monde. Les géométries sont partagées
// (une galaxie après l'autre). Ici : l'assemblage des pièces mobiles et ce qui n'est que lumière.

import { creerAlea } from './alea.js';
import { creature } from './coques3d.js';

const S = 30, TOUR = Math.PI * 2;
const TEINTES = {
  nidmere: { id: 'boss_mere', bord: [0.4, 0.05, 0.035], lueur: [2.5, 0.3, 0.1] },
  ruche: { id: 'boss_ruche', bord: [0.34, 0.1, 0.035], lueur: [2.5, 0.48, 0.1] },
  croiseur: { id: 'boss_croiseur', bord: [0.2, 0.28, 0.32], lueur: [2.2, 0.34, 0.1] },
  echo: { id: 'boss_echo', bord: [0.3, 0.5, 0.52], lueur: [0.8, 1.9, 2] },
  source: { id: 'boss_source', bord: [0.34, 0.08, 0.04], lueur: [2.2, 0.42, 0.1] },
};

export function creerModelesBoss(THREE, { outils, fusion }) {
  const V3 = THREE.Vector3;
  const gardes = new Map();
  const garder = (cle, faire) => { if (!gardes.has(cle)) gardes.set(cle, faire()); return gardes.get(cle); };
  const neuf = (amp) => ({ uEtat: { value: new V3(0, 0, 1) }, uAmp: { value: amp }, uMort: { value: 0 } });
  const additif = (c, op) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

  // Un boss : un groupe au repère du monde, un sous-groupe à l'échelle du modèle.
  function monter(type) {
    const E = TEINTES[type], etat = neuf(1), g = new THREE.Group(), m = new THREE.Group(); m.scale.setScalar(S); g.add(m);
    const mat = outils.matiereFixe(E, E.id, etat);
    const poser = (geo, matiere, parent = m) => { const x = new THREE.Mesh(geo, matiere); parent.add(x); return x; };
    const piece = (nom, parent = m, matiere = mat) => poser(creature(E.id, nom), matiere, parent);
    piece('corps');
    return { g, m, mat, etat, piece, poser };
  }

  function nidmere() {
    const M = monter('nidmere');
    // Le cœur : son état à lui (il bat plus fort que le reste).
    const etatCoeur = neuf(0), coeur = M.piece('coeur', M.m, outils.matiereFixe({ bord: [1.3, 0.2, 0.12], lueur: [4.2, 0.5, 0.16] }, TEINTES.nidmere.id, etatCoeur));
    coeur.position.y = 1.55;
    // Carapace : douze plaques qui tombent une à une.
    const plaques = [];
    for (let k = 0; k < 12; k++) {
      const dedans = k < 6, ang = (k / 6) * TOUR + (dedans ? 0 : 0.52), p = M.piece(dedans ? 'plaque1' : 'plaque2');
      p.position.set(Math.cos(ang) * (dedans ? 1.55 : 3.15), dedans ? 2.75 : 2.05, Math.sin(ang) * (dedans ? 1.55 : 3.15));
      p.rotation.y = -ang; p.userData.base = p.position.clone(); p.userData.ang = ang;
      plaques.push(p);
    }
    const events = [0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * TOUR; return new V3(Math.cos(a) * 125, 70, Math.sin(a) * 125); });
    return { ...M, coeur, etatCoeur, plaques, events, haut: 120 };
  }

  function ruche() {
    const M = monter('ruche');
    const hangars = [[-60, 80], [40, 80], [-60, -80], [40, -80]].map(([x, z]) => new V3(x, 8, z));
    return { ...M, hangars, proue: new V3(210, 10, 0), poupe: new V3(-248, 0, 0), haut: 70 };
  }

  function croiseur() {
    const M = monter('croiseur');
    const matReacteur = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 1.6, 1.8) });
    const reacteur = M.poser(garder('reacteur', () => new THREE.CylinderGeometry(1.15, 1.45, 0.8, 12)), matReacteur); reacteur.position.y = 1.45;
    const capots = [-1, 1].map((s) => { const c = M.piece('capot'); c.position.set(0, 2.35, s * 1.15); c.rotation.y = s < 0 ? Math.PI : 0; return c; });
    const tourelles = [-0.34, -0.12, 0.12, 0.34].map((f) => { const t = new THREE.Group(); t.position.set(f * 820 / S, 1.9, 0); M.m.add(t); return { t, tete: M.piece('tourelle', t) }; });
    return { ...M, reacteur, matReacteur, capots, tourelles, haut: 90 };
  }

  function echo() {
    const M = monter('echo');
    const noyau = M.poser(garder('noyau', () => new THREE.IcosahedronGeometry(1.2, 1)), new THREE.MeshBasicMaterial({ color: 0x020303 }));
    // Anneaux gradués, brisés : ce qu'il reste d'un balayage de radar.
    const matAnneau = additif([0.5, 0.95, 1], 0.9);
    const anneaux = [0, 1, 2].map((k) => {
      const a = M.poser(garder(`anneau${k}`, () => {
        const R = 3.7 + k * 0.9, L = [], al = creerAlea(140 + k);
        for (let i = 0; i < 9; i++) { const t0 = (i / 9) * TOUR + al() * 0.2, arc = 0.25 + al() * 0.42; const g = new THREE.TorusGeometry(R, 0.05, 4, 14, arc); g.rotateZ(t0); L.push(g.toNonIndexed()); }
        for (let i = 0; i < 72; i++) { if (al() < 0.35) continue; const g = new THREE.BoxGeometry(i % 6 ? 0.16 : 0.42, 0.035, 0.035); g.translate(R - 0.25, 0, 0); g.rotateZ((i / 72) * TOUR); L.push(g.toNonIndexed()); }
        return fusion(L, false);
      }), matAnneau);
      a.rotation.set(Math.PI / 2 + k * 0.5, k * 0.9, 0); return a;
    });
    return { ...M, noyau, anneaux, matAnneau, eclats: M.piece('eclats'), haut: 120 };
  }

  function source() {
    const M = monter('source');
    const lanterne = new THREE.Group(); lanterne.position.y = 0.55; M.m.add(lanterne); M.piece('lanterne', lanterne);
    const matVerre = additif([0.9, 0.5, 0.16], 0.3), verre = M.poser(garder('verre', () => new THREE.CylinderGeometry(2, 2, 2.9, 8, 1, true)), matVerre, lanterne); verre.position.y = 1.9;
    // Le cœur d'énergie : des disques empilés, taillés.
    const matCoeur = new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.2, 0.4) });
    const coeur = M.poser(garder('coeur', () => { const L = []; for (let i = -3; i <= 3; i++) { const r = 1.05 - Math.abs(i) * 0.2, g = new THREE.CylinderGeometry(r * 0.86, r, 0.2, 8); g.translate(0, i * 0.3, 0); L.push(g.toNonIndexed()); } return fusion(L, false); }), matCoeur, lanterne); coeur.position.y = 1.95;
    const valves = [0, 1, 2, 3].map((k) => { const pivot = new THREE.Group(); pivot.rotation.y = (k / 4) * TOUR; M.m.add(pivot); return M.piece('valve', pivot); });
    return { ...M, lanterne, matCoeur, matVerre, valves, ouvert: 0, haut: 150 };
  }

  return { nidmere, ruche, croiseur, echo, source };
}
