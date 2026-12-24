// Une seule matière pour tout un vaisseau (refonte visuelle, 23 déc.) : ses tôles, ses câbles et
// ses cuivres sont les couches d'une même texture à étages. Même dessin, mais un seul appel de
// dessin par morceau qui bouge au lieu d'un par matière.
//
// amalgamer(g, O) : à la fin de la construction d'un modèle (O : outils d'objets3d.js). Dans
// chaque groupe, les maillages opaques et sans lueur sont fondus en un seul. Exclus : ce qui a
// des enfants, les vitres et les lampes (elles changent de couleur).

const COTE = 512, COUCHES = 14;
const gardees = new WeakMap();

function creerPile(THREE) {
  const couleur = new Uint8Array(COTE * COTE * 4 * COUCHES), rugueux = new Uint8Array(COTE * COTE * COUCHES);
  const pile = (d, format, srgb) => {
    const t = new THREE.DataArrayTexture(d, COTE, COTE, COUCHES);
    t.format = format; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2;
    t.unpackAlignment = 1; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const tC = pile(couleur, THREE.RGBAFormat, true), tR = pile(rugueux, THREE.RedFormat, false);
  const teintes = Array.from({ length: COUCHES }, () => new THREE.Color(1, 1, 1)), regl = Array.from({ length: COUCHES }, () => new THREE.Vector3()); // rugosité, métal, relief
  const numeros = new Map(); // matière d'origine -> couche
  // Deux matières peuvent partager un dessin (relief) : il n'est lu qu'une fois.
  const lus = new WeakMap();
  const lire = (tex) => {
    const im = tex?.image;
    if (!im?.getContext) return null;
    if (!lus.has(im)) lus.set(im, im.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, im.width, im.height));
    return lus.get(im);
  };

  // Numéro de couche d'une matière ; -1 si elle ne peut pas y entrer.
  function couche(m) {
    if (numeros.has(m)) return numeros.get(m);
    let n = -1;
    const vif = m.emissiveMap || (m.emissive && m.emissive.getHex() && m.emissiveIntensity > 0);
    const c = lire(m.map), b = lire(m.bumpMap), r = lire(m.roughnessMap), bon = (i, t) => !t || (i && i.width === COTE && i.height === COTE);
    if (m.isMeshStandardMaterial && !m.transparent && !vif && !m.vertexColors && !m.normalMap && !m.metalnessMap && m.side === THREE.FrontSide && numeros.size < COUCHES && bon(c, m.map) && bon(b, m.bumpMap) && bon(r, m.roughnessMap)) {
      n = [...numeros.values()].filter((k) => k >= 0).length;
      const o = n * COTE * COTE;
      for (let y = 0; y < COTE; y++) for (let x = 0; x < COTE; x++) {
        const de = ((COTE - 1 - y) * COTE + x) * 4, vers = o + y * COTE + x; // les dessins sont lus de bas en haut
        for (let k = 0; k < 3; k++) couleur[vers * 4 + k] = c ? c.data[de + k] : 255;
        couleur[vers * 4 + 3] = b ? b.data[de] : 128;
        rugueux[vers] = r ? r.data[de + 1] : 255;
      }
      teintes[n].copy(m.color); regl[n].set(m.roughness, m.metalness, b ? m.bumpScale : 0);
      tC.needsUpdate = true; tR.needsUpdate = true;
    }
    numeros.set(m, n);
    return n;
  }

  const matiere = new THREE.MeshStandardMaterial();
  matiere.userData.couches = true;
  matiere.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uPile: { value: tC }, uPileR: { value: tR }, uTeintes: { value: teintes }, uRegl: { value: regl } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCouche;varying vec2 vPlan;flat varying int vCouche;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlan=uv;vCouche=int(aCouche+.5);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vPlan;flat varying int vCouche;uniform mediump sampler2DArray uPile;uniform mediump sampler2DArray uPileR;uniform vec3 uTeintes[${COUCHES}];uniform vec3 uRegl[${COUCHES}];vec4 gTole;
vec3 relief(vec3 vp,vec3 n,float k,float face){vec3 sx=dFdx(vp),sy=dFdy(vp);sx*=inversesqrt(max(dot(sx,sx),1e-20));sy*=inversesqrt(max(dot(sy,sy),1e-20));
vec2 d=vec2(dFdx(gTole.a),dFdy(gTole.a))*k;
vec3 r1=cross(sy,n),r2=cross(n,sx);float e=dot(sx,r1)*face;return normalize(abs(e)*n-sign(e)*(d.x*r1+d.y*r2));}`)
      .replace('#include <color_fragment>', 'gTole=texture(uPile,vec3(vPlan,float(vCouche)));diffuseColor.rgb*=gTole.rgb*uTeintes[vCouche];')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=uRegl[vCouche].x*texture(uPileR,vec3(vPlan,float(vCouche))).r;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=uRegl[vCouche].y;')
      .replace('#include <normal_fragment_maps>', 'if(uRegl[vCouche].z>0.)normal=relief(-vViewPosition,normal,uRegl[vCouche].z,faceDirection);');
  };
  return { couche, matiere };
}

export function amalgamer(g, { THREE, matiereMetal, fusion }) {
  if (!fusion) return;
  let pile = gardees.get(matiereMetal);
  if (!pile) gardees.set(matiereMetal, pile = creerPile(THREE));
  const groupes = [];
  g.traverse((o) => { if (o.children.length) groupes.push(o); });
  for (const p of groupes) {
    const liste = p.children.filter((c) => c.isMesh && !c.children.length && c.visible && (c.material === pile.matiere || pile.couche(c.material) >= 0));
    if (!liste.length || (liste.length === 1 && liste[0].material === pile.matiere)) continue;
    const geos = liste.map((c) => {
      c.updateMatrix();
      const s = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      s.applyMatrix4(c.matrix); s.clearGroups();
      const n = s.attributes.position.count;
      if (!s.attributes.uv) s.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
      for (const a of Object.keys(s.attributes)) if (!['position', 'normal', 'uv', 'aCouche'].includes(a)) s.deleteAttribute(a);
      // Un morceau déjà amalgamé garde ses couches.
      if (c.material !== pile.matiere) s.setAttribute('aCouche', new THREE.BufferAttribute(new Float32Array(n).fill(pile.couche(c.material)), 1));
      return s;
    });
    const f = fusion(geos, false);
    if (!f) continue;
    for (const c of liste) p.remove(c);
    p.add(new THREE.Mesh(f, pile.matiere));
  }
}
