// Modèles des ennemis de l'espace (refonte visuelle, 23 déc.), une famille par secteur
// (data/especes.js) ; pour chacune, l'essaim (Rejetons) et le garde (Sentinelles) :
// - essaim : la meute de chair (carapaces en écailles, faux d'os, filaments) ; le garde est un
//   vieux drone de sécurité que la chair a pris (l'équipage perdu, lui, est dans les épaves) ;
// - squatteurs : une bête qui vit dans un morceau de coque ; le garde a pris une tourelle ;
// - abyssaux : peau translucide, squelette visible, une lampe qui imite un phare ;
// - ombres : noires, cernées d'un contour rouge violacé.
//
// const M = creerModelesEnnemis(THREE, { fusion, scene, chair, metal }) (chair, metal : matières
//   d'objets3d.js et de tolerie.js, dont les textures donnent le grain, les veines et le relief) ; M.lot(espece, 'essaim'|'garde', max)
// -> { mesh, poser(i, mat4, phase, flash, eveil), finir(n, t, epaisseur) } : maillage instancié
// (un appel de dessin, deux avec le contour). Fait à la première demande, jamais par image.
//
// Sommets : couleur, et aV = (lueur, souplesse, transparence, métal). Les filaments ondulent dans le
// nuanceur : rien n'est calculé par le processeur pour eux.

import { creerAlea } from './alea.js';
import { ESPECES } from '../data/especes.js';

const CARAPACE = [0.17, 0.075, 0.07], CHAIR = [0.36, 0.05, 0.05], NOIR = [0.03, 0.032, 0.035], ACIER = [0.3, 0.31, 0.32], ROUILLE = [0.34, 0.15, 0.06], ORANGE = [0.68, 0.25, 0.07], OS = [0.62, 0.55, 0.42], PEAU = [0.05, 0.16, 0.2], OMBRE = [0.012, 0.01, 0.016];

const DURS = new Set([NOIR, ACIER, ROUILLE, ORANGE]);

// Range les facettes de haut en bas : la caméra est au-dessus, la carte graphique saute alors tout ce
// qui est caché dessous au lieu de le peindre pour rien.
function dessusDAbord(g) {
  const p = g.attributes.position, idx = g.index, n = (idx ? idx.count : p.count) / 3, s = (k) => (idx ? idx.getX(k) : k);
  const y = new Float32Array(n), ordre = new Uint32Array(n);
  for (let f = 0; f < n; f++) { ordre[f] = f; y[f] = p.getY(s(f * 3)) + p.getY(s(f * 3 + 1)) + p.getY(s(f * 3 + 2)); }
  ordre.sort((a, b) => y[b] - y[a] || a - b);
  if (idx) {
    const v = idx.array.slice(); ordre.forEach((f, i) => { for (let k = 0; k < 3; k++) idx.array[i * 3 + k] = v[f * 3 + k]; });
  } else {
    for (const a of Object.values(g.attributes)) { const v = a.array.slice(), t = a.itemSize * 3; ordre.forEach((f, i) => a.array.set(v.subarray(f * t, f * t + t), i * t)); }
  }
  return g;
}

export function creerModelesEnnemis(THREE, { fusion, scene, chair, metal }) {
  const V3 = THREE.Vector3;
  // Sommets identiques partagés : la carte en calcule quatre fois moins.
  function souder(geo) {
    const noms = Object.keys(geo.attributes), n = geo.attributes.position.count, vus = new Map(), garde = [], idx = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      let cle = '';
      for (const a of noms) { const t = geo.attributes[a], k = t.itemSize; for (let j = 0; j < k; j++) cle += `${Math.round(t.array[i * k + j] * (a === 'normal' ? 40 : 800))},`; }
      let v = vus.get(cle);
      if (v === undefined) { v = garde.length; vus.set(cle, v); garde.push(i); }
      idx[i] = v;
    }
    const g = new THREE.BufferGeometry();
    for (const a of noms) { const t = geo.attributes[a], k = t.itemSize, d = new Float32Array(garde.length * k); garde.forEach((i, v) => { for (let j = 0; j < k; j++) d[v * k + j] = t.array[i * k + j]; }); g.setAttribute(a, new THREE.BufferAttribute(d, k)); }
    g.setIndex(new THREE.BufferAttribute(garde.length < 65536 ? new Uint16Array(idx) : idx, 1));
    return g;
  }
  // --- Atelier : des pièces simples, fondues en une géométrie ------------------------------
  function atelier(graine) {
    const pieces = [], a = creerAlea(graine);
    // couleur salie sommet par sommet ; souple : 0 à 1, ou fonction du sommet.
    function piece(geo, couleur, { lueur = 0, souple = 0, voile = 0, sale = 0.35, metal = DURS.has(couleur) ? 1 : 0 } = {}) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      const p = g.attributes.position, c = new Float32Array(p.count * 3), v = new Float32Array(p.count * 4), q = new V3();
      for (let i = 0; i < p.count; i++) {
        q.fromBufferAttribute(p, i);
        const tache = 0.5 + 0.5 * Math.sin(q.x * 7.3 + q.z * 5.1 + graine) * Math.sin(q.z * 9.7 - q.x * 3.3 + q.y * 6);
        const k = 1 - sale * tache;
        c[i * 3] = couleur[0] * k; c[i * 3 + 1] = couleur[1] * k; c[i * 3 + 2] = couleur[2] * k;
        v[i * 4] = typeof lueur === 'function' ? lueur(q) : lueur; v[i * 4 + 1] = typeof souple === 'function' ? souple(q) : souple; v[i * 4 + 2] = voile; v[i * 4 + 3] = metal;
      }
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.setAttribute('aV', new THREE.BufferAttribute(v, 4));
      pieces.push(g);
    }
    const poser = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => { geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); geo.translate(x, y, z); return geo; };
    const boite = (l, h, p, c, x, y, z, ry = 0, rz = 0, o) => piece(poser(new THREE.BoxGeometry(l, h, p), x, y, z, 0, ry, rz), c, o);
    const boule = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, o, n = 12) => { const g = new THREE.SphereGeometry(r, n, Math.max(5, Math.round(n * 0.65))); g.scale(sx, sy, sz); piece(poser(g, x, y, z), c, o); };
    const cylX = (r1, r2, l, c, x, y, z, n = 9, o) => piece(poser(new THREE.CylinderGeometry(r1, r2, l, n), x, y, z, 0, 0, Math.PI / 2), c, o);
    const anneau = (r, e, c, x, y, z, arc = Math.PI * 2, o) => piece(poser(new THREE.TorusGeometry(r, e, 4, 14, arc), x, y, z, 0, Math.PI / 2, 0), c, o);
    // Tube de rayon r0 à r1 ; les filaments sont de plus en plus souples vers la pointe.
    function tube(pts, r0, r1, c, o = {}, pas = 7, cote = 5, forme = null) {
      const courbe = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), g = new THREE.TubeGeometry(courbe, pas, 1, cote);
      const p = g.attributes.position, q = new V3(), v = new V3(), fil = new Float32Array(p.count);
      for (let i = 0; i <= pas; i++) {
        courbe.getPointAt(i / pas, q); const r = (r0 + (r1 - r0) * (i / pas)) * (forme ? forme(i / pas) : 1);
        for (let j = 0; j <= cote; j++) { const k = i * (cote + 1) + j; v.fromBufferAttribute(p, k).sub(q).multiplyScalar(r).add(q); p.setXYZ(k, v.x, v.y, v.z); fil[k] = i / pas; }
      }
      const idx = g.index.array; let n = 0;
      const souplesse = o.souple ? () => { const f = fil[idx[n++]]; return o.souple * f * f; } : 0;
      piece(g, c, { ...o, souple: souplesse });
    }
    // Plaque découpée, à plat (vue du dessus), un peu épaisse.
    function plaque(pts, h, c, y, o) {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((q) => new THREE.Vector2(q[0], -q[1]))), { depth: h, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
      g.rotateX(-Math.PI / 2); g.translate(0, y, 0); piece(g, c, o);
    }
    function ovoide(c, f, o, n = 18) {
      const g = new THREE.SphereGeometry(1, n, Math.round(n * 0.6)), p = g.attributes.position, v = new V3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); }
      g.computeVertexNormals(); piece(g, c, o);
    }
    // Patte d'un seul tenant : renflée aux articulations, une épine à chacune, une griffe au bout.
    function patte(pts, r, c, o) {
      const n = pts.length - 1;
      tube(pts, r, 0.02, c, o, n * 4, 6, (t) => 0.72 + 0.55 * Math.pow(Math.abs(Math.cos(t * n * Math.PI)), 6));
      for (let i = 1; i < n; i++) { const [x, y, z] = pts[i], q = new THREE.ConeGeometry(r * 0.42, r * 3.2, 4); q.rotateZ(0.9); q.translate(x - r * 0.9, y + r * 1.1, z); piece(q, OS); }
    }
    const fil = (pts, r, l = 0.55, s = 1) => tube(pts, r, 0.015, CHAIR, { lueur: l, souple: s });
    return { a, piece, boite, boule, cylX, anneau, tube, plaque, ovoide, patte, fil, fin: (soude = true) => { const g = fusion(pieces, false); return dessusDAbord(soude ? souder(g) : g); } };
  }

  const MODELES = {
    essaim: {
      essaim() {
        const A = atelier(11);
        A.ovoide(CHAIR, (v) => { const k = (v.x + 1) / 2; v.x *= 1.9; v.y = v.y * (0.3 + Math.sin(k * 2.6) * 0.42); v.z *= 0.3 + Math.sin(k * 2.7) * 0.66; }, { lueur: 0.32 }, 16);
        // Dos : écailles qui se recouvrent, arêtes d'os, la chair brûle entre elles.
        for (let i = 0; i < 6; i++) {
          const x = 1.05 - i * 0.52, l = 0.95 - Math.abs(i - 1.5) * 0.13, g = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, 1.15); g.scale(0.52, 0.5, l); g.rotateZ(0.32); g.translate(x, 0.24, 0); A.piece(g, CARAPACE, { sale: 0.5 });
          const e = new THREE.ConeGeometry(0.1, 0.62 - i * 0.05, 5); e.rotateZ(0.75); e.translate(x - 0.35, 0.86 - i * 0.05, 0); A.piece(e, OS);
          for (const s of [-1, 1]) { const q = new THREE.ConeGeometry(0.08, 0.5, 4); q.rotateX(s * 1.25); q.rotateY(s * 0.4); q.translate(x - 0.25, 0.42, s * (l * 0.9)); A.piece(q, OS); }
        }
        // Tête basse : bouclier, mandibules, gueule allumée.
        A.plaque([[1.1, -0.75], [2.1, -0.5], [2.65, 0], [2.1, 0.5], [1.1, 0.75], [0.8, 0]], 0.16, CARAPACE, 0.4, { sale: 0.5 }); A.boule(0.42, CHAIR, 1.95, 0.12, 0, 1.2, 0.7, 1.1, { lueur: 1 }, 8);
        for (const s of [-1, 1]) {
          A.patte([[1.9, 0.1, s * 0.45], [2.75, 0.15, s * 0.85], [3.45, 0, s * 0.18]], 0.16, OS);
          // Faux : levées devant, longues.
          A.patte([[0.9, 0.15, s * 0.7], [1.1, 0.85, s * 1.7], [2.2, 0.75, s * 2.15]], 0.2, CARAPACE); A.tube([[2.2, 0.75, s * 2.15], [3.1, 0.35, s * 1.95], [3.75, -0.1, s * 1.35]], 0.19, 0.02, OS, {}, 5, 4);
          for (let i = 0; i < 3; i++) A.patte([[0.2 - i * 0.55, 0.1, s * 0.75], [-0.1 - i * 0.75, 0.65, s * (1.65 - i * 0.15)], [-0.7 - i * 0.95, -0.35, s * (2.25 - i * 0.25)]], 0.15, i % 2 ? OS : CARAPACE);
        }
        for (let i = 0; i < 6; i++) { const w = i - 2.5; A.fil([[-1.6, 0.05, w * 0.12], [-2.8, 0.15, w * 0.3], [-4 - (i % 2) * 0.9, 0, w * 0.5]], 0.17, 0.6); }
        return A.fin();
      },
      // Un vieux drone de sécurité que la chair a pris.
      garde() {
        const A = atelier(12);
        A.piece(new THREE.OctahedronGeometry(1.4, 0).scale(1.25, 0.8, 1), ACIER); A.boite(1.7, 0.4, 0.5, ROUILLE, -0.2, 0.9, 0.6, 0.3); A.boite(0.7, 0.35, 0.9, NOIR, -0.4, 1.05, -0.5, -0.2);
        A.cylX(0.26, 0.34, 3, NOIR, 2, 0.2, 0, 10); for (let i = 0; i < 4; i++) A.cylX(0.44, 0.44, 0.13, i % 2 ? ROUILLE : ACIER, 1.4 + i * 0.4, 0.2, 0, 10); A.cylX(0.42, 0.36, 0.4, ACIER, 3.3, 0.2, 0, 10);
        // L'anneau du drone, arraché sur un quart.
        const an = new THREE.TorusGeometry(2.5, 0.16, 5, 26, Math.PI * 1.45); an.rotateX(Math.PI / 2); an.rotateY(0.9); A.piece(an, ACIER);
        for (const t of [2.4, 3.5, 4.6]) { A.boite(0.9, 0.3, 0.6, ORANGE, Math.cos(t) * 2.5, 0, Math.sin(t) * 2.5, -t); A.boite(2.4, 0.14, 0.2, NOIR, Math.cos(t) * 1.3, 0, Math.sin(t) * 1.3, -t); }
        for (let i = 0; i < 9; i++) A.boite(0.25 + A.a() * 0.4, 0.2, 0.2 + A.a() * 0.3, i % 2 ? NOIR : ACIER, -1 + A.a() * 1.5, 0.75, -0.8 + A.a() * 1.6, A.a());
        A.boule(1.1, CHAIR, -0.9, 0.3, 0.2, 1.5, 0.75, 1.5, { lueur: 0.5 }, 14);
        for (let i = 0; i < 5; i++) { const g = new THREE.ConeGeometry(0.16, 1.1, 5); g.rotateZ(0.9); g.translate(-0.4 - i * 0.42, 1.15 - i * 0.08, 0.25); A.piece(g, OS); }
        for (const s of [-1, 1]) {
          A.fil([[0, 0.5, s * 0.8], [0.9, 0.9, s * 1.7], [0.4, 0.4, s * 2.5]], 0.17, 0.5, 0.3); A.fil([[-0.6, 0.5, s], [-1.2, 0.9, s * 1.8], [-0.9, 0.3, s * 2.6]], 0.2, 0.5, 0.2); A.fil([[1, 0.4, s * 0.4], [2, 0.65, s * 0.4], [2.9, 0.3, s * 0.3]], 0.13, 0.6, 0);
          A.tube([[-0.4, 0.2, s * 1.6], [0.9, 0.9, s * 3], [2.3, 0.2, s * 2.7], [3.1, -0.2, s * 1.9]], 0.26, 0.03, OS, {}, 8, 5);
        }
        for (let i = 0; i < 7; i++) A.fil([[-1.8, 0, (i - 3) * 0.35], [-3.2, 0.1, (i - 3) * 0.6], [-4.8 - (i % 2) * 0.9, 0, (i - 3) * 0.8]], 0.22);
        return A.fin();
      },
    },
    squatteurs: {
      essaim() {
        const A = atelier(21);
        A.plaque([[-1.6, -1.1], [0.5, -1.45], [1.3, -0.4], [1, 0.9], [-0.6, 1.3], [-1.9, 0.6]], 0.45, ROUILLE, 0.5, { sale: 0.6 });
        A.boite(1.7, 0.14, 1.1, ORANGE, -0.3, 1.1, 0.15, 0.3, 0, { sale: 0.6 }); A.boite(1.1, 0.45, 0.7, ACIER, -0.9, 1.2, -0.45, -0.2); A.cylX(0.4, 0.5, 1.2, NOIR, -1.8, 0.85, 0.55);
        for (let i = 0; i < 6; i++) A.boite(0.25 + A.a() * 0.4, 0.14, 0.2 + A.a() * 0.3, i % 2 ? NOIR : ACIER, -1 + A.a() * 1.7, 1.1, -0.8 + A.a() * 1.6, A.a());
        for (let i = 0; i < 4; i++) A.tube([[-1.4, 0.85, -0.6 + i * 0.4], [-2.4, 0.65, -0.9 + i * 0.6], [-3.1 - i * 0.2, 0.3, -1 + i * 0.7]], 0.06, 0.04, i % 2 ? NOIR : ROUILLE, { souple: 0.6 }, 5, 4);
        A.ovoide(CHAIR, (v) => { v.x = v.x * 1.4 + 0.35; v.y = v.y * 0.5 + 0.2; v.z *= 1.05; }, { lueur: 0.45 }, 12);
        for (const s of [-1, 1]) {
          for (let i = 0; i < 4; i++) { const x = 0.9 - i * 0.65; A.patte([[x, 0.2, s * 0.8], [x + 0.5 - i * 0.25, 1, s * 1.75], [x + 0.9 - i * 0.55, 0.1, s * 2.5], [x + 1 - i * 0.65, -0.6, s * 2.95]], 0.22, i % 2 ? OS : CHAIR, i % 2 ? {} : { lueur: 0.3 }); }
          A.patte([[1.3, 0.2, s * 0.5], [2.1, 0.45, s * 1], [3, 0.1, s * 0.35]], 0.27, OS);
        }
        return A.fin();
      },
      garde() {
        const A = atelier(22);
        A.plaque([[-2.4, -1.5], [0.8, -1.9], [2.1, -0.8], [1.9, 1], [0.2, 1.9], [-2.6, 1.3]], 0.7, ACIER, 0.4, { sale: 0.6 }); A.plaque([[-2.2, -0.6], [0.4, -1.2], [1.2, 0.2], [-0.6, 1.3], [-2.3, 0.9]], 0.3, ROUILLE, 1.15, { sale: 0.6 });
        A.boite(2.2, 0.12, 0.7, ORANGE, -0.6, 1.2, -1.2, 0.12, 0, { sale: 0.6 }); for (let i = 0; i < 5; i++) A.boite(0.12, 0.9, 0.14, NOIR, -2.3 + i * 0.35, 0.8, 1.35, 0.1);
        for (let i = 0; i < 12; i++) A.boite(0.25 + A.a() * 0.6, 0.18, 0.2 + A.a() * 0.4, i % 3 ? NOIR : ACIER, -2.2 + A.a() * 3.4, 1.25, -1.2 + A.a() * 2.4, A.a());
        // Tourelle volée à une épave.
        A.piece(new THREE.CylinderGeometry(0.85, 1.05, 0.5, 10).translate(0.1, 1.5, 0), NOIR); A.boite(1.6, 0.65, 1.3, ORANGE, 0.2, 1.8, 0, 0, 0, { sale: 0.7 });
        for (const z of [-0.3, 0.3]) { A.cylX(0.14, 0.17, 2.3, NOIR, 2, 1.8, z, 8); A.cylX(0.24, 0.24, 0.4, ACIER, 3.05, 1.8, z, 8); }
        A.cylX(0.55, 0.7, 1.5, NOIR, -2.6, 0.8, -0.6, 10); A.anneau(0.72, 0.09, ORANGE, -3.35, 0.8, -0.6);
        A.ovoide(CHAIR, (v) => { v.x = v.x * 2.1 + 0.3; v.y = v.y * 0.6 + 0.1; v.z *= 1.5; }, { lueur: 0.45 }, 14);
        for (const s of [-1, 1]) {
          for (let i = 0; i < 4; i++) { const x = 1.3 - i * 0.9; A.patte([[x, 0.2, s * 1.2], [x + 0.6 - i * 0.35, 1.3, s * 2.4], [x + 1 - i * 0.7, 0.1, s * 3.4], [x + 1.1 - i * 0.85, -0.8, s * 3.9]], 0.3, i % 2 ? OS : CHAIR, i % 2 ? {} : { lueur: 0.3 }); }
          A.patte([[1.8, 0.2, s * 0.8], [2.8, 0.5, s * 1.5], [3.9, 0.1, s * 0.6]], 0.36, OS);
        }
        return A.fin();
      },
    },
    abyssaux: {
      essaim: () => poisson(31, 1),
      garde: () => poisson(32, 2),
    },
    ombres: {
      essaim: () => ombre(41, 1),
      garde: () => ombre(42, 2),
    },
  };

  // Le poisson des fonds : les os d'abord, la peau translucide par-dessus.
  function poisson(graine, rang) {
    const A = atelier(graine), n = rang > 1 ? 11 : 8;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), k = 0.34 + t * 0.5; A.anneau(k, 0.055, OS, -1.6 + t * 2.6, 0.05, 0, Math.PI * 2, { lueur: 0.12 }); }
    A.cylX(0.08, 0.1, 3.5, OS, -0.4, 0.42, 0, 6); A.boule(0.55, OS, 1.3, 0.2, 0, 1.1, 0.7, 1.1);
    for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { const t = -1.1 + i * 0.22, l = 0.55 + (i % 3) * 0.25, g = new THREE.ConeGeometry(0.08, l, 5); if (s > 0) g.rotateX(Math.PI); g.translate(1.6 + Math.cos(t) * 0.65, s * (0.42 - l * 0.4), Math.sin(t) * 0.98); A.piece(g, OS, { sale: 0.1 }); }
    // La lampe au bout de sa tige : de loin, un feu d'épave.
    A.tube([[0.6, 0.8, 0], [1.6, 1.9, 0], [3, 1.4, 0]], 0.1, 0.05, NOIR, { souple: 0.25 }, 7, 4); A.boule(0.2, [1, 0.7, 0.3], 3, 1.35, 0, 1, 1, 1, { souple: 0.25, sale: 0 }, 8);
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) A.boule(0.075, PEAU, -1.7 + i * 0.4, 0.25, s * (0.5 + i * 0.05), 1, 1, 1, { lueur: 1 }, 5);
    const voile = 0.5;
    for (const s of [-1, 1]) {
      const l = rang > 1 ? 3.4 : 2.4;
      for (let i = 0; i < 4; i++) A.tube([[0.2 - i * 0.3, 0.05, s * 0.7], [-0.4 - i * 0.4, 0.05, s * (l * 0.75 - i * 0.12)]], 0.05, 0.03, OS, { souple: 0.12 }, 2, 4);
      A.plaque([[-0.9, s * 0.6], [0.5, s * 0.8], [-0.4, s * l * 0.82], [-1.9, s * l]], 0.05, PEAU, 0, { voile: 0.62, lueur: 0.16, souple: (q) => Math.max(0, Math.abs(q.z) - 0.7) * 0.16 });
      if (rang > 1) A.plaque([[-1.6, s * 0.4], [-0.9, s * 0.6], [-2, s * 1.8], [-2.8, s * 2]], 0.05, PEAU, 0.05, { voile: 0.62, lueur: 0.16, souple: 0.12 });
    }
    for (let i = 0; i < (rang > 1 ? 9 : 5); i++) { const w = i - (rang > 1 ? 4 : 2); A.tube([[-1.9, 0, 0], [-3, 0.1, w * 0.3], [-4.3 - (i % 2) * 0.8, 0, w * 0.6]], 0.12, 0.015, PEAU, { souple: 1, lueur: 0.5 }); }
    A.ovoide(PEAU, (v) => { const k = (v.x + 1) / 2; v.x *= 2.1; v.y *= 0.5 + k * 0.45; v.z *= 0.42 + k * 0.76; }, { voile, lueur: 0.06, sale: 0.5 }, 22);
    return A.fin();
  }

  // L'ombre : une raie noire, des cornes, des lambeaux. Le contour fait le reste.
  function ombre(graine, rang) {
    const A = atelier(graine), L = rang > 1 ? 1.25 : 1;
    A.ovoide(OMBRE, (v) => { const k = (v.x + 1) / 2; v.x *= 2.4; v.y *= 0.28 + k * 0.32; v.z *= 0.28 + Math.sin(k * 3) * 0.6; }, {}, 20);
    for (const s of [-1, 1]) {
      const aile = (q) => Math.max(0, Math.abs(q.z) - 0.6) * 0.14;
      A.plaque([[1.6, s * 0.3], [0.5, s * 2.3 * L], [-1.5, s * 3.3 * L], [-1, s * 2 * L], [-1.7, s * 1.5 * L], [-0.6, s * 0.5]], 0.08, OMBRE, 0.05, { souple: aile });
      A.plaque([[-0.6, s * 0.4], [-2, s * 1.6 * L], [-3.6, s * 2.2 * L], [-2.6, s * 1.1], [-1.8, s * 0.3]], 0.07, OMBRE, 0, { souple: aile });
      A.patte([[1.9, 0, s * 0.35], [2.8, 0.1, s * 0.85 * L], [3.8, -0.1, s * 0.35]], 0.16, OMBRE);
      if (rang > 1) { A.patte([[1.4, 0.4, s * 0.6], [1.7, 1, s * 1.5], [0.6, 1.3, s * 2.1]], 0.16, OMBRE); A.patte([[0.6, 0.4, s * 0.5], [0.3, 1.2, s * 1.1], [-0.9, 1.5, s * 1.3]], 0.14, OMBRE); }
    }
    for (let i = 0; i < (rang > 1 ? 7 : 5); i++) { const w = i - (rang > 1 ? 3 : 2); A.tube([[-2, 0, 0], [-3.2, 0.1, w * 0.28], [-4.9 - (i % 2), 0, w * 0.7]], 0.17, 0.02, OMBRE, { souple: 1 }); }
    return A.fin();
  }

  // --- Matières ------------------------------------------------------------------------------
  const uT = { value: 0 }, uPouls = { value: 1 };
  const ondule = 'float od=sin(uT*7.+aI.x*6.28+transformed.x*1.5);transformed.z+=od*aV.y*.42;transformed.y+=cos(uT*5.3+aI.x*9.+transformed.x*1.2)*aV.y*.24;';
  const TETE = 'attribute vec4 aV;attribute vec3 aI;uniform float uT;';
  const uChair = { value: chair.map }, uVeines = { value: chair.emissiveMap }, uGrain = { value: chair.bumpMap }, uTole = { value: metal.map }, uToleB = { value: metal.bumpMap };
  // fixe (boss, bossModeles3d.js) : un maillage seul ; ses états viennent d'uniformes
  // { uEtat: (phase, coup, chaleur), uAmp: ondulation, uMort: 0 à 1 (gris, éteint) }.
  function matiere(E, transparente, fixe = null) {
    const tete = fixe ? 'attribute vec4 aV;uniform vec3 uEtat;uniform float uAmp;uniform float uT;\n#define aI uEtat\n' : TETE;
    const onde = fixe ? 'float od=uT*1.5+transformed.x*.45+transformed.z*.38;transformed.y+=sin(od)*aV.y*uAmp*.5;transformed.x+=cos(od*.8)*aV.y*uAmp*.35;transformed.z+=sin(od*.7+1.)*aV.y*uAmp*.35;' : ondule;
    const mat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 26, specular: 0x4a4a50, transparent: transparente }) /* sans reflets d'environnement : trente à l'écran */;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, fixe || {}, { uT, uChair, uVeines, uGrain, uTole, uToleB, uFin: { value: E.contour ? 5 : 3 }, uBord: { value: new THREE.Color(...E.bord) }, uLueur: { value: new THREE.Color(...E.lueur) } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${tete}varying vec4 vAv;varying vec3 vAi;varying vec3 vPo;varying vec3 vNo;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPo=position;vNo=normal;${onde}vAv=aV;vAi=aI;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vAv;varying vec3 vAi;varying vec3 vPo;varying vec3 vNo;uniform float uT;uniform float uFin;uniform vec3 uBord;uniform vec3 uLueur;
uniform sampler2D uChair,uVeines,uGrain,uTole,uToleB;vec2 gUv;float gM;
vec2 plan3(){vec3 a=abs(vNo);return a.y>=a.x&&a.y>=a.z?vPo.xz:(a.x>=a.z?vPo.zy:vPo.xy);}
float haut(vec2 u){return gM>.5?texture2D(uToleB,u*.24).r:texture2D(uGrain,u*.42).r;}
vec3 relief(vec3 vp,vec3 n,float k){vec3 sx=normalize(dFdx(vp)),sy=normalize(dFdy(vp));float h=haut(gUv),hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);vec3 g=sign(d)*(hx*r1+hy*r2)*k;return normalize(abs(d)*n-g);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
gUv=plan3();gM=step(.5,vAv.w);vec3 tx=gM>.5?texture2D(uTole,gUv*.24).rgb*3.4:texture2D(uChair,gUv*.42).rgb*4.2+.18;diffuseColor.rgb*=tx;diffuseColor.a*=1.-vAv.z;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal=relief(-vViewPosition,normal,1.7);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float fr=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),uFin);float ve=texture2D(uVeines,gUv*.42).r;
totalEmissiveRadiance+=uBord*fr*(.5+.6*vAi.z)+uLueur*vAv.x*(.07+ve*1.5)*(.55+.25*sin(uT*3.+vAi.x*6.28)+.5*vAi.z)+vec3(.62,.42,.3)*vAi.y;${fixe ? 'totalEmissiveRadiance*=1.-uMort;' : ''}`);
      if (fixe) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uMort;').replace('diffuseColor.a*=1.-vAv.z;', 'diffuseColor.a*=1.-vAv.z;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*.6,uMort);');
    };
    if (fixe) mat.customProgramCacheKey = () => 'boss';
    return mat;
  }
  function matiereContour(E, uEp) {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...E.contour), side: THREE.BackSide });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uT, uEp });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${TETE}uniform float uEp;varying float vE;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${ondule}transformed+=normal*uEp;vE=aI.z;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vE;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.42+.58*vE;');
    };
    return mat;
  }

  const lots = new Map();
  function lot(espece, role, max) {
    const cle = `${espece}/${role}`;
    if (lots.has(cle)) return lots.get(cle);
    const E = ESPECES[espece], geo = MODELES[espece][role]();
    const aI = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aI', aI);
    const mesh = new THREE.InstancedMesh(geo, matiere(E, espece === 'abyssaux'), max);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; mesh.count = 0; mesh.renderOrder = 30;
    scene.add(mesh);
    const uEp = { value: 0.06 };
    let contour = null;
    if (E.contour) {
      contour = new THREE.InstancedMesh(geo, matiereContour(E, uEp), max);
      contour.instanceMatrix = mesh.instanceMatrix; contour.frustumCulled = false; contour.count = 0; contour.renderOrder = 29;
      scene.add(contour);
    }
    const L = {
      espece: E, reglages: E[role], mesh, n: 0,
      poser(mat4, phase, flash, eveil) {
        if (L.n >= max) return false;
        mesh.setMatrixAt(L.n, mat4); aI.setXYZ(L.n, phase, flash, eveil); L.n++;
        return true;
      },
      // epaisseur : du contour, dans le repère du modèle.
      finir(epaisseur) {
        mesh.count = L.n; if (contour) { contour.count = L.n; uEp.value = epaisseur; }
        if (L.n) { mesh.instanceMatrix.needsUpdate = true; aI.needsUpdate = true; }
        L.n = 0;
      },
    };
    lots.set(cle, L);
    return L;
  }
  return { lot, lots, atelier, matiere, temps(t) { uT.value = t % 10000; }, geometrie: (e, r) => MODELES[e][r]() };
}
