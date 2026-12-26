// Les pièces de la base, préparées sous Blender (art/blender/base) : géométrie allégée et une
// image où la lumière est déjà calculée. Rien n'est éclairé ici : le jeu pose, et fait battre le coeur.
//
// - charger(nom, { ombre }) -> Promise<{ geo, tex, ombre, h }> (gardé en mémoire ; h : hauteur).
// - image(nom) -> Promise<Texture> ; matiere(tex, lumiere) : le matériau commun ; lumiere =
//   { uPouls, uTeinte } partagé (le coeur éclaire aussi les murs tournés vers lui).

import * as THREE from 'three';

const Q = new URL(import.meta.url).search, url = (f) => new URL(`../assets/modeles/base/${f}`, import.meta.url).href + Q;
const garde = new Map(), une = (k, f) => { if (!garde.has(k)) garde.set(k, f().catch((e) => { garde.delete(k); throw e; })); return garde.get(k); };
let douceur = 4;
export const reglerDouceur = (n) => { douceur = n; };

export const image = (nom) => une(`i:${nom}`, async () => {
  const t = await new THREE.TextureLoader().loadAsync(url(`${nom}.webp`)); // valeurs d'écran, posées telles quelles
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = douceur; return t;
});

export const forme = (nom) => une(`f:${nom}`, async () => {
  const r = await fetch(url(`${nom}.bin`)); if (!r.ok) throw new Error(`${nom} : ${r.status}`);
  const b = await r.arrayBuffer(), [nv, ni] = new Uint32Array(b, 0, 2), [ox, oy, oz, sx, sy, sz] = new Float32Array(b, 8, 6);
  const geo = new THREE.BufferGeometry(), p = new Uint16Array(b, 32, nv * 4), pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv; i++) { pos[i * 3] = ox + (p[i * 4] / 65535) * sx; pos[i * 3 + 1] = oy + (p[i * 4 + 1] / 65535) * sy; pos[i * 3 + 2] = oz + (p[i * 4 + 2] / 65535) * sz; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(b, 32 + nv * 8, nv * 2), 2, true));
  const d = 32 + nv * 12; geo.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(b, d, ni) : new Uint16Array(b, d, ni), 1));
  geo.computeBoundingSphere(); geo.userData.h = oy + sy; return geo;
});

export const charger = (nom, { ombre = false } = {}) => une(`c:${nom}`, async () => {
  const [geo, tex, o] = await Promise.all([forme(nom), image(nom), ombre ? image(`${nom}-o`) : null]);
  return { geo, tex, ombre: o, h: geo.userData.h };
});

// uBat : les nageoires de la reine (tout ce qui est loin de son axe) montent et descendent.
const VERT = 'uniform float uBat;varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vec3 p=position;float l=max(0.,abs(p.z)-2.);p.y+=uBat*l*l*.022;p.z*=1.-abs(uBat)*.012*l;vec4 m=modelMatrix*vec4(p,1.);vP=m.xyz;gl_Position=projectionMatrix*viewMatrix*m;}';
export const matiere = (tex, L) => new THREE.ShaderMaterial({ uniforms: { uT: { value: tex }, uBat: { value: 0 }, uPouls: L.uPouls, uTeinte: L.uTeinte, uCoeur: L.uCoeur }, vertexShader: VERT,
  fragmentShader: `uniform sampler2D uT;uniform float uPouls;uniform vec3 uTeinte,uCoeur;varying vec2 vUv;varying vec3 vP;
void main(){vec3 c=texture2D(uT,vUv).rgb;vec3 n=normalize(cross(dFdx(vP),dFdy(vP))),d=uCoeur-vP;float r=length(d);
float k=max(0.,dot(n,d/r))*uPouls*900./(400.+r*r);c+=uTeinte*k*(c*1.5+.05);gl_FragColor=vec4(c,1.);}` });
export const matiereOmbre = (tex) => new THREE.ShaderMaterial({ uniforms: { uT: { value: tex }, uBat: { value: 0 }, uK: { value: 1 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.MultiplyBlending, vertexShader: VERT, fragmentShader: 'uniform sampler2D uT;uniform float uK;varying vec2 vUv;void main(){gl_FragColor=vec4(mix(vec3(1.),texture2D(uT,vUv).rgb,uK),1.);}' });
