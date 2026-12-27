// Les vaisseaux du joueur (refonte du 27 déc. : blindage lourd, « moins IA polie »). Les coques sont
// sculptées et peintes sous Blender (art/blender/vaisseaux, chargées par coques3d.js) ; ici, ce qui
// vit : flammes, feux, tourelle, armes, foret.
//
// - construireVaisseau(id, O) -> Group (nez vers +x) pour 'canonniere', 'cargo', 'intercepteur',
//   'minier', 'epave' ; O = outils d'objets3d.js { THREE, glow, m }. Utilisable tout de suite, la coque
//   apparaît quand son fichier arrive (pret(id) de coques3d.js pour l'attendre). userData : corps
//   (Group incliné en virage), moteurs (sprites des flammes), feux [{ sprite, base, rythme }],
//   tourelle (Group qui pivote en y), bouches (bouts des canons dans le repère du corps, la dernière =
//   tourelle, dans le repère de la tourelle), rayon ; montures (un Group par emplacement d'arme, ses
//   enfants sont les canons ; le hangar les cache pour montrer une autre arme), tourne
//   [{ objet, axe, vitesse }] (foret du minier, anneau de l'épave).
// - REPERES[id] : où le hangar pose ses repères verts quand on désigne un module (moteurs,
//   radar, scanner, soute, bouclier), dans le repère du corps.
//
// Rien n'est créé à chaque image. Les cotes de PLANS suivent celles de coques.py.

import { piece, matiere, LUEUR } from './coques3d.js';

export const REPERES = {
  canonniere: {
    moteurs: [[-3.0, 0.3, -2.6, 1.3], [-3.0, 0.3, 2.6, 1.3], [-5.6, 0.3, -2.6, 1.3], [-5.6, 0.3, 2.6, 1.3]],
    radar: [[-4, 2.15, -0.55, 0.7], [-4, 2.15, -0.55, 1.2]],
    scanner: 7.3,
    soute: [[-0.3, 0.95, -2.4, 1.1], [-0.3, 0.95, 2.4, 1.1], [0.3, -1.0, 0, 1.6]],
    bouclier: [9, 3.6, 7.6, 0.4],
  },
  cargo: {
    moteurs: [[-7.4, 0.15, -1.35, 1.4], [-7.4, 0.15, 1.35, 1.4], [-6.7, 0, -3.7, 0.95], [-6.7, 0, 3.7, 0.95]],
    radar: [[3.3, 3.2, 1.1, 0.7], [3.3, 3.2, 1.1, 1.2]],
    scanner: 6.8,
    soute: [[-1.5, 1.15, -2.35, 1.4], [1.15, 1.15, -2.35, 1.4], [-1.5, 1.15, 2.35, 1.4], [1.15, 1.15, 2.35, 1.4]],
    bouclier: [9.4, 4.4, 7, -0.6],
  },
  intercepteur: {
    moteurs: [[-5.3, 0.25, 0, 1.2], [-5.0, 0, -1.45, 0.75], [-5.0, 0, 1.45, 0.75]],
    radar: [[-2.4, 2.0, 0, 0.6], [-2.4, 2.0, 0, 1.0]],
    scanner: 9.2,
    soute: [[-2.4, 0.5, -1.7, 0.8], [-2.4, 0.5, 1.7, 0.8]],
    bouclier: [9.8, 3.2, 6.6, 1.4],
  },
  minier: {
    moteurs: [[-6.8, 0.15, -1.7, 1.25], [-6.8, 0.15, 1.7, 1.25]],
    radar: [[-3.4, 3.5, 0.6, 0.6], [-3.4, 3.5, 0.6, 1.0]],
    scanner: 11,
    soute: [[-0.2, 1.0, -3.4, 1.5], [-0.2, 1.0, 3.4, 1.5]],
    bouclier: [11.2, 4.2, 7.6, 1.6],
  },
  epave: {
    moteurs: [[-7.9, 0.1, -1.3, 1.2], [-7.9, 0.1, 1.3, 1.2]],
    radar: [[-3.6, 2.1, 0, 0.9], [-3.6, 2.1, 0, 1.4]],
    scanner: 7,
    soute: [[-4.4, 1.2, 0, 1.6], [-1.7, 1.2, 0, 1.6]],
    bouclier: [10.6, 3.6, 7.2, -0.8],
  },
};

// moteurs [x (bout de la tuyère), y, z, rayon] ; armes [x, y, z, nombre de tubes] ; long : du pied du
// canon à sa bouche ; tourelle [x, y, z, échelle] ; nav : feux [x, y, z] (tribord ; miroir à bâbord) ;
// poupe : éclat blanc.
const PLANS = {
  canonniere: { moteurs: [[-6.7, 0.25, -2.6, 0.92], [-6.7, 0.25, 2.6, 0.92]], armes: [[0.4, -0.4, -3.5], [0.4, -0.4, 3.5]], long: 3.3, tourelle: [-2.3, 1.4, 0, 1], nav: [-4.6, -0.2, 6.05], poupe: [-5.5, 0.9, 0], rayon: 8 },
  cargo: { moteurs: [[-7.9, 0.15, -1.35, 1.2], [-7.9, 0.15, 1.35, 1.2], [-7.2, 0, -3.7, 0.68], [-7.2, 0, 3.7, 0.68]], armes: [[2.8, -1.35, 0, 2]], long: 3.3, tourelle: [3.5, 2.15, 0, 0.8], nav: [-3.5, 0.3, 4.4], poupe: [-6.4, 1.8, 0], rayon: 8.5 },
  intercepteur: { moteurs: [[-5.9, 0.25, 0, 0.88], [-5.4, 0, -1.45, 0.5], [-5.4, 0, 1.45, 0.5]], armes: [[-1.2, -0.3, -2.35], [-1.2, -0.3, 2.35]], long: 4.2, tourelle: [-1.0, 1.0, 0, 0.65], nav: [-3.6, -0.36, 4.85], poupe: [-4.9, 1.2, 0], rayon: 8 },
  minier: { moteurs: [[-7.4, 0.15, -1.7, 1], [-7.4, 0.15, 1.7, 1]], armes: [[1.4, -0.95, -3.2], [1.4, -0.95, 3.2]], long: 3.3, tourelle: [1.4, 1.15, 0, 0.85], nav: [-2.9, 0.95, 4.25], poupe: [-5.4, 1.6, 0], rayon: 9.5 },
  epave: { moteurs: [[-8.4, 0.1, -1.3, 0.95], [-8.4, 0.1, 1.3, 0.95]], armes: [[2.2, -0.75, -1.3], [2.2, -0.75, 1.3], [3.0, -1.0, 0]], long: 3.3, tourelle: [0.4, 1.25, 0, 0.9], nav: [-6.2, 0.1, 4.95], poupe: [-6.4, 1.2, 0], rayon: 9 },
};

export function construireVaisseau(id, O) {
  const { THREE, glow, m } = O;
  const D = PLANS[id] || PLANS[id = 'canonniere'], mat = matiere(id);
  const g = new THREE.Group(), corps = new THREE.Group();
  g.add(corps);
  const moteurs = [], feux = [], bouches = [], montures = [], tourne = [];
  const poser = (nom, ou) => { const p = piece(id, nom), c = new THREE.Mesh(p.geo, mat); ou.add(c); return c; };
  const lampe = (x, y, z, t, c, op) => { const l = glow(c, t, op); l.position.set(x, y, z); corps.add(l); return l; };

  poser('corps', corps); corps.add(new THREE.Mesh(piece(id, 'corps').lueurs, LUEUR));
  for (const [x, y, z, r] of D.moteurs) {
    const f = new THREE.Mesh(new THREE.CircleGeometry(r * 0.8, 16), m.tuyere); f.rotation.y = -Math.PI / 2; f.position.set(x - 0.06, y, z); corps.add(f);
    moteurs.push(lampe(x - 0.7 * r, y, z, 3.2 * r, 0xffa860, 0.8));
  }
  for (const [x, y, z, n = 1] of D.armes) {
    const mo = new THREE.Group(); mo.position.set(x, y, z); corps.add(mo); montures.push(mo);
    for (const dz of n > 1 ? [-0.42, 0.42] : [0]) { poser('canon', mo).position.z = dz; bouches.push(new THREE.Vector3(x + D.long, y, z + dz)); }
  }
  for (const s of [-1, 1]) feux.push({ sprite: lampe(D.nav[0], D.nav[1], s * D.nav[2], 1.9, s > 0 ? 0x40ff60 : 0xff3030, 0.9), base: 0.9, rythme: 0 });
  feux.push({ sprite: lampe(...D.poupe, 2.4, 0xffffff, 0), base: 1, rythme: 1 });
  const tour = new THREE.Group(); tour.position.set(...D.tourelle.slice(0, 3)); tour.scale.setScalar(D.tourelle[3]); poser('tourelle', tour); corps.add(tour);

  if (id === 'minier') {
    const foret = poser('foret', corps); foret.position.x = 7.75; tourne.push({ objet: foret, axe: 'x', vitesse: 2.2 });
    for (const s of [-1, 1]) lampe(3.95, 1.25, s * 1.75, 2.4, 0xffd9a0, 0.6);
  } else if (id === 'epave') {
    // La lanterne de proue : un faisceau froid qui fouille le noir ; sur l'échine, un anneau qui tourne.
    feux.push({ sprite: lampe(6.1, 0, 0, 5, 0xbfe2ff, 0.9), base: 0.9, rythme: 0 });
    const faisceau = new THREE.Mesh(new THREE.ConeGeometry(3, 15, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float h;varying vec3 n;varying vec3 w;void main(){h=uv.y;vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);w=normalize(-q.xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;varying vec3 n;varying vec3 w;void main(){gl_FragColor=vec4(vec3(.62,.86,1.)*pow(h,2.)*pow(abs(dot(n,w)),1.5)*.35,1.);}' }));
    faisceau.rotation.z = Math.PI / 2; faisceau.position.x = 13.6; faisceau.renderOrder = 20; corps.add(faisceau);
    const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 6, 24), m.noir); anneau.rotation.x = Math.PI / 2; anneau.position.set(-3.6, 2.05, 0); corps.add(anneau); tourne.push({ objet: anneau, axe: 'z', vitesse: 0.7 });
  }

  bouches.push(new THREE.Vector3(2.3, 0.62, 0)); // bout des tubes, repère de la tourelle
  // Combat : les canons tirent par les bouches 0 et 1 ; un emplacement unique et double en a deux.
  while (bouches.length < 3) bouches.unshift(bouches[0].clone());
  g.userData = { corps, moteurs, feux, tourelle: tour, bouches, rayon: D.rayon, montures, tourne, modele: id, reperes: REPERES[id] };
  return g;
}
