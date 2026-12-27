// Les coques sculptées sous Blender (art/blender/vaisseaux) : géométrie allégée et trois images
// (couleur ; ombre, rugosité, métal ; relief). La lumière reste celle du jeu, coques et soleil tournent.
//
// - piece(id, nom) -> { geo, lueurs } : géométries données tout de suite, vides, remplies à l'arrivée du
//   fichier (lueurs : hublots et feux, couleur par sommet). Le chargement part au premier appel.
// - creature(id, nom) -> géométrie d'un seul tenant (ennemis ; boss, pièce par pièce), avec l'attribut aV = (lampe, souplesse, 0, 0).
// - images(id) -> [couleur, lueur-rugosité-métal, relief] une fois chargées, sinon null.
// - matiere(id, usage) -> le matériau de cette coque ; un exemplaire par usage (le hangar règle le sien) ;
//   usage « vivant » : la chair rougeoie, réglée par emissiveIntensity.
// - LUEUR : le matériau des hublots.
// - pret(id) -> Promise : à attendre avant de mesurer ou de photographier un modèle. Ne rejette jamais
//   (sans le fichier, la coque manque : on réessaie toutes les cinq secondes).

import * as THREE from 'three';

const Q = new URL(import.meta.url).search, url = (f) => new URL(`../assets/modeles/vaisseaux/${f}`, import.meta.url).href + Q;
const coques = new Map();
const coque = (id) => { let c = coques.get(id); if (!c) coques.set(id, c = { pieces: new Map(), matieres: new Map(), images: null, promesse: null }); return c; };
export const LUEUR = new THREE.MeshBasicMaterial({ vertexColors: true });

function remplir(p, nom, tetes, buf, debut) {
  for (const [geo, sorte] of p.lueurs ? [[p.geo, false], [p.lueurs, true]] : [[p.geo, null]]) {
    const L = tetes.filter((t) => (!p.nom || t.nom === p.nom) && (sorte === null || Boolean(t.lueur) === sorte)); if (!L.length) continue;
    const nv = L.reduce((s, t) => s + t.nv, 0), ni = L.reduce((s, t) => s + t.ni, 0);
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), col = sorte ? new Float32Array(nv * 3) : null, aV = sorte === null ? new Float32Array(nv * 4) : null, idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, k = 0;
    for (const t of L) {
      const o = debut + t.o, P = new Uint16Array(buf, o, t.nv * 8), N = new Int8Array(buf, o, t.nv * 16), I = new Uint16Array(buf, o + t.nv * 16, t.ni);
      for (let i = 0; i < t.nv; i++) {
        for (let a = 0; a < 3; a++) { pos[(v + i) * 3 + a] = t.min[a] + (P[i * 8 + a] / 65535) * t.taille[a]; nor[(v + i) * 4 + a] = N[i * 16 + 8 + a]; if (col) col[(v + i) * 3 + a] = t.lueur[a]; }
        if (aV) { aV[(v + i) * 4] = t.lueur ? 1 : 0; aV[(v + i) * 4 + 1] = P[i * 8 + 3] / 65535; }
        uv[(v + i) * 2] = P[i * 8 + 6]; uv[(v + i) * 2 + 1] = P[i * 8 + 7];
      }
      for (let i = 0; i < t.ni; i++) idx[k + i] = I[i] + v;
      v += t.nv; k += t.ni;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    else { geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); }
    if (aV) geo.setAttribute('aV', new THREE.BufferAttribute(aV, 4));
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingBox(); geo.computeBoundingSphere();
  }
}

// Chair : l'éclat ne vient que du rouge de la seconde image, à la couleur d'une braise ; un clone
// (chaque nid bat à son rythme) reçoit lui aussi ses images si elles arrivent après.
class Vivante extends THREE.MeshStandardMaterial {
  onBeforeCompile(sh) { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#ifdef USE_EMISSIVEMAP\ntotalEmissiveRadiance*=texture2D(emissiveMap,vEmissiveMapUv).r;\n#else\ntotalEmissiveRadiance*=0.;\n#endif'); }
  customProgramCacheKey() { return 'vivante'; }
  clone() { const m = super.clone(), c = coque(this.userData.coque); if (!c.images) c.matieres.set(m, m); return m; }
}

const habiller = (m, [c, r, n]) => { Object.assign(m, { map: c, [m instanceof Vivante ? 'emissiveMap' : 'aoMap']: r, roughnessMap: r, metalnessMap: r, normalMap: n, metalness: 1, roughness: 1 }); m.color.set(m.userData.teinte ?? 0xffffff); m.needsUpdate = true; };

async function charger(id, c) {
  const L = new THREE.TextureLoader(), image = async (s) => { const t = await L.loadAsync(url(`${id}-${s}.webp`)); t.anisotropy = 4; if (s === 'c') t.colorSpace = THREE.SRGBColorSpace; return t; };
  const [buf, ...images] = await Promise.all([fetch(url(`${id}.nef`)).then((r) => { if (!r.ok) throw new Error(`${id} : ${r.status}`); return r.arrayBuffer(); }), image('c'), image('r'), image('n')]);
  const h = new Uint32Array(buf, 0, 1)[0]; c.tetes = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, h))).pieces; c.buf = buf; c.debut = 4 + h; c.images = images;
  for (const [nom, p] of c.pieces) remplir(p, nom, c.tetes, buf, c.debut);
  for (const m of c.matieres.values()) habiller(m, images);
}

export function pret(id) {
  const c = coque(id);
  return c.promesse ||= charger(id, c).then(() => true, (e) => { console.warn('Coque', e); c.promesse = null; if (c.pieces.size) setTimeout(() => pret(id), 5000); return false; });
}

export const images = (id) => coque(id).images;
export const creature = (id, nom = '') => piece(id, `*${nom}`).geo;
export function piece(id, nom) {
  const c = coque(id), tout = nom[0] === '*'; let p = c.pieces.get(nom);
  if (!p) { c.pieces.set(nom, p = { nom: tout ? nom.slice(1) : nom, geo: new THREE.BufferGeometry(), lueurs: tout ? null : new THREE.BufferGeometry() }); if (c.images) remplir(p, nom, c.tetes, c.buf, c.debut); else pret(id); }
  return p;
}

export function matiere(id, usage = '') {
  const c = coque(id); let m = c.matieres.get(usage);
  if (!m) { m = usage === 'vivant' ? new Vivante({ color: 0x1a1a1a, roughness: 0.7, metalness: 0.3, emissive: new THREE.Color(2.4, 0.42, 0.1) }) : new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7, metalness: 0.3 }); m.userData.coque = id; c.matieres.set(usage, m); if (c.images) habiller(m, c.images); }
  return m;
}
