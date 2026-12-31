// Ce qui est arrivé à l'épave, visible partout (textes et chiffres : data/destins.js).
//
// destinDe(epave) -> 'froid' | 'feu' | 'lutte' | 'chair' | 'abandon' : tiré de la graine, sauf si epave.destin le fixe.
// creerPatine(THREE, KM) -> { regler(genre), temps(t) } : givre, suie ou chair par-dessus les matières du décor. Les mêmes
//   matières pour toutes les épaves, le même programme : seul un nombre change, rien n'est recompilé.
// garnir(X) : ce qui est posé en plus (glaçons, impacts, douilles, barricades), fondu avec le reste du décor.

import { DESTINS } from '../data/destins.js';
import { creerAlea, deriver } from './alea.js';

export function destinDe(epave) {
  if (epave.habite) return 'abandon'; if (DESTINS[epave.destin]) return epave.destin;
  return creerAlea(deriver(epave.graine, 97)).pondere(Object.entries(DESTINS).map(([id, d]) => ({ id, poids: d.poids }))).id;
}

const BRUIT = `
varying vec3 vWd, vNd; uniform vec4 uPat; uniform float uSouffle;
uniform highp sampler3D tBruit; // 32 cases de côté, qui se répètent : une seule lecture par valeur
float nD(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return texture(tBruit, (i + f + .5) / 32.).r; }
float fD(vec3 p){ return nD(p) * .55 + nD(p * 2.3 + 11.) * .3 + nD(p * 5.1 + 5.) * .15; }
float dM = 0., dCrete = 0., dNoir = 0.; vec3 dLueur = vec3(0.);`;

// uPat : givre, suie, chair, temps.
const COUVRIR = `#include <metalnessmap_fragment>
if (uSouffle > 0.) { // des grenades : un souffle noir, étoilé, au sol ou contre un mur
  vec3 w = vWd; vec2 c = floor((w.xz + 2.) / 4.); float noir = 0.; // une case du plan : 4 m, centrée sur ses multiples
  for (int i = 0; i < 2; i++) { vec3 g = vec3(c.x * 3. + 1.5, float(i) * 5. + .5, c.y * 3. + 2.5), h = vec3(nD(floor(g) + .001), nD(floor(g) + vec3(1.001, .001, .001)), nD(floor(g) + vec3(.001, .001, 1.001))); if (h.z < .22) continue;
    vec2 o = (h.xy - .5) * 1.3; if (i == 1) o = fract(h.z * 7.) < .5 ? vec2(h.x < .5 ? -1.72 : 1.72, o.y) : vec2(o.x, h.y < .5 ? -1.72 : 1.72); // au sol, puis contre un mur
    vec3 e = w - vec3(c.x * 4. + o.x, i == 0 ? .05 : .9 + h.y * .9, c.y * 4. + o.y); float d = length(e), raie = nD(normalize(e + 1e-4) * 8. + vec3(c * 3., 2.)); noir = max(noir, smoothstep(1., .5, d / ((.95 + .3 * h.z) * (.5 + .75 * raie)))); }
  noir *= .75 + .25 * nD(w * 11.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.022, .018, .016), noir * .93 * uSouffle); roughnessFactor = mix(roughnessFactor, .9, noir); metalnessFactor *= 1. - noir * .85; dNoir = noir * uSouffle; // sous la lampe, une tôle sombre et un vrai noir se ressemblent : il faut aussi éteindre ce qu'il renvoie
}
if (uPat.x + uPat.y + uPat.z > 0.) {
  vec3 w = vWd, nw = normalize(vNd); float g = fD(w * 1.25 + 3.), fin = nD(w * 21.), haut = smoothstep(1.9, 3., w.y), bas = smoothstep(1.1, 0., w.y);
  if (uPat.x > 0.) { // le givre : il part des coins, du sol et de tout ce qui est à plat, en aiguilles
    float a = nD(w * vec3(7., 2.6, 7.) + g * 5.), aig = 1. - abs(a * 2. - 1.);
    dM = smoothstep(.62, .92, g * .95 + max(nw.y, 0.) * .10 + bas * .16 + haut * .30 + aig * .18) * uPat.x;
    diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.60, .76, .90), vec3(.150, .205, .245) * (.40 + .55 * fin + .45 * aig) * (1. - .45 * max(nw.y, 0.)), dM * .9);
    roughnessFactor = mix(roughnessFactor * .85, .62 - .30 * fin, dM); metalnessFactor *= 1. - dM; dCrete = dM * .5; }
  if (uPat.y > 0.) { // la suie : elle monte. En bas, on voit encore la peinture ; au bord, elle a cloqué et bruni
    float s = g * 1.05 + smoothstep(.5, 2.5, w.y) * .42 - max(nw.y, 0.) * .10; dM = smoothstep(.60, .86, s) * uPat.y; float bord = smoothstep(.50, .64, s) * (1. - dM);
    float cloque = smoothstep(.45, .75, nD(w * 15.)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.115, .050, .022), vec3(.34, .27, .20), cloque), bord * .85); // la peinture brunit, cloque, s'écaille
    float cendre = smoothstep(.45, .72, g + bas * .12) * smoothstep(.6, .95, nw.y) * uPat.y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.034, .029, .026) * (.4 + 1.3 * fin), dM * .93);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21, .195, .18) * (.55 + .7 * fin), cendre * .85); // la cendre retombée, grise, sur tout ce qui est à plat
    roughnessFactor = mix(roughnessFactor, .93 - .25 * nD(w * 6.), max(max(dM, cendre), bord * .6)); metalnessFactor *= 1. - dM * .9; dCrete = max(dM, bord) * .55;
    float fis = 1. - abs(nD(w * 9. + g * 3.) * 2. - 1.); dLueur = vec3(.55, .085, .008) * smoothstep(.90, 1., fis) * smoothstep(.45, .8, fin) * smoothstep(.55, .8, nD(w * 4.3 + 2.)) * smoothstep(.74, .9, nD(w * .8 + 7.)) * dM * (.55 + .45 * sin(uPat.w * 1.3 + w.x * 3. + w.z * 2.)); }
  if (uPat.z > 0.) { // la chair : une nappe dans les angles, des veines qui partent devant
    float r = 1. - abs(fD(w * .95 + 20.) * 2. - 1.), n0 = g * .85 + bas * .20 + haut * .30, nappe = smoothstep(.62, .74, n0), veine = smoothstep(.86, .97, r) * smoothstep(.40, .58, n0);
    dM = max(nappe, veine) * uPat.z; float ridules = 1. - abs(nD(w * vec3(16., 9., 16.) + g * 6.) * 2. - 1.), pouls = .86 + .14 * sin(uPat.w * 1.1 - w.x * .8 - w.z * .8);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.050, .010, .008), vec3(.21, .060, .040), ridules * .75 + fin * .25) * pouls, dM * .96);
    diffuseColor.rgb *= 1. - .55 * smoothstep(.0, .5, dM) * (1. - smoothstep(.5, 1., dM)); // le bord fait de l'ombre : c'est épais
    roughnessFactor = mix(roughnessFactor, .24 + .3 * ridules, dM); metalnessFactor *= 1. - dM; dCrete = dM; }
}`;
const RELIEF = `#include <normal_fragment_maps>
if (dCrete > .02) { vec3 q = vWd * (uPat.z > 0. ? 13. : uPat.x > 0. ? 26. : 18.); float n0 = nD(q); vec3 pente = vec3(nD(q + vec3(.35,0.,0.)), nD(q + vec3(0.,.35,0.)), nD(q + vec3(0.,0.,.35))) - n0;
  normal = normalize(normal - (viewMatrix * vec4(pente, 0.)).xyz * dCrete * 2.4 * smoothstep(9., 2., length(vViewPosition))); }`;

export function creerPatine(THREE, KM) {
  const uPat = { value: new THREE.Vector4() }, al = creerAlea(7319), d = new Uint8Array(32 ** 3); for (let i = 0; i < d.length; i++) d[i] = al() * 256;
  const b = new THREE.Data3DTexture(d, 32, 32, 32); b.format = THREE.RedFormat; b.minFilter = b.magFilter = THREE.LinearFilter; b.wrapS = b.wrapT = b.wrapR = THREE.RepeatWrapping; b.unpackAlignment = 1; b.needsUpdate = true; const tBruit = { value: b }, uSouffle = { value: 0 };
  for (const k of ['murs', 'baies', 'sols', 'portes', 'objets', 'equipement']) {
    if (!KM[k]) continue;
    KM[k].onBeforeCompile = (sh) => {
      sh.uniforms.uPat = uPat; sh.uniforms.tBruit = tBruit; sh.uniforms.uSouffle = uSouffle;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWd, vNd;').replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 wd = vec4(transformed, 1.); vec3 nd = objectNormal;
  #ifdef USE_INSTANCING
    wd = instanceMatrix * wd; nd = mat3(instanceMatrix) * nd;
  #endif
  ${k === 'portes' ? 'vWd = transformed; vNd = objectNormal;' : 'vWd = (modelMatrix * wd).xyz; vNd = mat3(modelMatrix) * nd;'} }`); // un battant coulisse : son givre part avec lui
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${BRUIT}`).replace('#include <metalnessmap_fragment>', COUVRIR).replace('#include <normal_fragment_maps>', RELIEF)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += dLueur;').replace('#include <opaque_fragment>', 'outgoingLight *= 1. - dNoir * .8;\n#include <opaque_fragment>');
    };
    KM[k].customProgramCacheKey = () => (k === 'portes' ? 'patine-porte' : 'patine'); KM[k].needsUpdate = true;
  }
  return {
    regler(genre) { uPat.value.set(genre === 'gel' ? 1 : 0, genre === 'suie' ? 1 : 0, genre === 'chair' ? 1 : 0, 0); uSouffle.value = genre === 'souffle' ? 1 : 0; },
    temps(t) { uPat.value.w = t % 6283; }, etat: uPat, // etat : les créatures le portent aussi (src/visiereGrain.js)
    get valeur() { return [...uPat.value.toArray(), uSouffle.value]; },
  };
}

// Un impact de balle : le métal ouvert en étoile, le trou noir, la peinture partie autour.
function impactTex(THREE) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), al = creerAlea(612);
  for (let q = 0; q < 4; q++) {
    const x = (q % 2) * 128 + 64, y = (q >> 1) * 128 + 64, rayon = (r0, amp, n) => { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * 6.283, r = r0 * (1 + (al() - 0.5) * amp); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); };
    g.fillStyle = 'rgba(20,14,10,.45)'; rayon(34 + al() * 8, 0.5, 26); g.fill(); g.fillStyle = 'rgba(126,118,104,.95)'; rayon(21 + al() * 4, 0.55, 18); g.fill(); g.fillStyle = 'rgba(58,50,42,1)'; rayon(14, 0.35, 16); g.fill(); g.fillStyle = '#030202'; rayon(9.5, 0.3, 14); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// X : { THREE, KP, destin, graine, dm, deco, jeter, WALLS, occ, free, obstacles, zones, portes, anim, emit, CELL, HT } ; rend { poses: { … } } (combien de chaque, pour les essais).
export function garnir({ THREE, KP, destin, graine, dm, deco, jeter, WALLS, occ, free, obstacles, zones, portes, anim, emit, CELL, HT }) {
  const D = DESTINS[destin], R = creerAlea(deriver(graine, 98)), poses = { glacons: 0, impacts: 0, douilles: 0, barricades: 0, casiers: 0, lieux: [] }, std = (o) => jeter(new THREE.MeshStandardMaterial(o));
  const compter = (k, n = 1) => { poses[k] += n; };
  // Où est vraiment la surface d'un mur : un rayon sur sa pièce, dans le repère du mur (z vers la salle).
  const pieces = {}, ray = new THREE.Raycaster(), de = new THREE.Vector3(), vers = new THREE.Vector3(0, 0, -1);
  const surface = (mur, x, y) => { const o = pieces[mur] ||= (() => { const g = new THREE.Group(); for (const q of KP[mur] || []) g.add(new THREE.Mesh(q.g, q.m)); g.updateMatrixWorld(true); return g; })(); ray.set(de.set(x, y, 1.4), vers); ray.near = 0; ray.far = 2.2; const h = ray.intersectObject(o, true)[0]; return h ? { p: h.point, n: h.face.normal } : null; };

  if (destin === 'froid') {
    const glace = std({ color: 0xa8c4d0, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.72 }), cones = [0, 1, 2].map((k) => { const g = jeter(new THREE.CylinderGeometry(1, 0.06, 1, 7, 4)), Q = g.attributes.position; for (let i = 0; i < Q.count; i++) { const y = Q.getY(i), b = 1 + 0.22 * Math.sin(y * 13 + k * 2); Q.setX(i, Q.getX(i) * b + 0.12 * Math.sin(y * 5 + k)); Q.setZ(i, Q.getZ(i) * b); } g.translate(0, -0.5, 0); g.computeVertexNormals(); return g; });
    const pendre = (p, x, y, z, l) => { dm(cones[Math.floor(R() * 3)], glace, x, y, z, p, 0.012 + l * 0.055, l, 0.012 + l * 0.055, 0, R() * 6, 0, 1); compter('glacons'); };
    for (const w of WALLS) {
      if (R() < 0.62) { const x0 = (R() - 0.5) * 2.6, n = 4 + Math.floor(R() * 7); for (let i = 0; i < n; i++) pendre(w.dg, x0 + (i - n / 2) * (0.07 + R() * 0.07), HT - 0.12, 0.62 + R() * 0.16, 0.08 + R() ** 2.2 * 0.62); }
      if (R() < 0.5) { const x0 = (R() - 0.5) * 2.4, s = surface(w.mur, x0, 1.02), n = 5 + Math.floor(R() * 8); if (s) for (let i = 0; i < n; i++) pendre(w.dg, x0 + (i - n / 2) * 0.055, 0.985, s.p.z - 0.03, 0.03 + R() ** 2 * 0.17); }
    }
  }

  if (D.combat) {
    const im = std({ map: jeter(impactTex(THREE)), transparent: true, depthWrite: false, roughness: 0.55, metalness: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), laiton = std({ color: 0x9a7434, roughness: 0.34, metalness: 0.9 }), gD = jeter(new THREE.CylinderGeometry(0.008, 0.0085, 0.05, 8).rotateZ(Math.PI / 2));
    const gI = [0, 1, 2, 3].map((k) => { const g = jeter(new THREE.PlaneGeometry(0.22, 0.22)), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.5 + (k % 2) * 0.5, uv.getY(i) * 0.5 + (k >> 1) * 0.5); return g; });
    const z1 = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion();
    // Des rafales : une ligne qui monte en s'écartant.
    for (const w of WALLS) for (let k = R() < (w.L === 'c' ? 0.75 : 0.55) ? 1 + Math.floor(R() * 2) : 0; k > 0; k--) {
      let x = (R() - 0.5) * 2.6, y = 0.9 + R() * 0.7; const px = (R() - 0.5) * 0.36, py = 0.02 + R() * 0.12;
      for (let i = 3 + Math.floor(R() * 6); i > 0; i--) { x += px * 1.3 + (R() - 0.5) * 0.12; y += py * (R() + 0.3); if (Math.abs(x) > 1.6 || y > 2.5) break; const s = surface(w.mur, x, y); if (!s || s.n.z < 0.55) continue; const e = 0.7 + R() * 0.6, o = dm(gI[Math.floor(R() * 4)], im, s.p.x, s.p.y, s.p.z + 0.004, w.dg, e, e, 1, 0, 0, 0, 1); o.quaternion.copy(q.setFromUnitVectors(z1, s.n)); compter('impacts'); if (i === 1) poses.lieux.push(['impacts', w.x, w.z, w.d, s.p.x, s.p.y]); }
    }
    const douilles = (x, z, n) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, r = R() ** 0.6 * 0.75; dm(gD, laiton, x + Math.cos(a) * r, 0.02, z + Math.sin(a) * r, null, 1, 1, 1, 0, R() * 6, 0, 1); compter('douilles'); } };
    // Dans les coursives, des casiers jetés contre le mur : on s'abritait derrière, le passage reste libre.
    for (const w of WALLS) if ((w.L === 'c' || w.L === 'd') && R() < 0.75) {
      const lx = (R() - 0.5) * 1.6, a = w.dg.rotation.y, pt = (l, f) => [w.dg.position.x + l * Math.cos(a) + f * Math.sin(a), w.dg.position.z - l * Math.sin(a) + f * Math.cos(a)], B = [-0.65, 0, 0.65].map((l) => pt(lx + l, 0.62)); if (!B.every(([x, z]) => free(x, z, 0.25))) continue;
      const g = new THREE.Group(); g.position.set(lx, 0, 0.6); g.rotation.y = (R() - 0.5) * 0.16; w.dg.add(g); const dos = R() < 0.5; for (const u of KP.casier) dm(u.g, u.m, 0.96, 0.33, 0, g, 1, 1, 1, dos ? Math.PI : 0, 0, Math.PI / 2 * (dos ? -1 : 1));
      if (dos) g.children.forEach((o) => { o.position.x = 0.96; }); for (const [x, z] of B) { occ.push([x, z, 0.4]); obstacles.push({ x, z, r: 0.33 }); } compter('casiers');
    }
    // Une barricade par salle, face à la porte, et les douilles de ceux qui tiraient derrière.
    for (const id in zones) {
      const Z = zones[id]; if (id[0] !== 'r') { for (const [x, z] of Z.cases) if (R() < 0.5) douilles(x * CELL + (R() - 0.5) * 2.6, z * CELL + (R() - 0.5) * 2.6, 6 + Math.floor(R() * 10)); continue; }
      const p = Object.values(portes).find((d) => Z.cases.some(([x, z]) => (d.a[0] === x && d.a[1] === z) || (d.b[0] === x && d.b[1] === z))); if (!p) continue;
      const mx = p.mid.x, mz = p.mid.z, lieux = Z.cases.flatMap(([x, z]) => [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].map(([i, j]) => [x * CELL + i, z * CELL + j])).filter(([x, z]) => Math.hypot(x - mx, z - mz) > 2.9).sort((a, b) => Math.hypot(a[0] - mx, a[1] - mz) - Math.hypot(b[0] - mx, b[1] - mz));
      for (const [cx, cz] of lieux) {
        const f = Math.atan2(mx - cx, mz - cz), at = (a, b) => [cx + Math.cos(f) * a + Math.sin(f) * b, cz - Math.sin(f) * a + Math.cos(f) * b], T = [-0.7, 0, 0.7].map((a) => at(a, 0)), C = at(0.35, -0.75);
        if (![...T, C].every(([x, z]) => free(x, z, 0.42))) continue;
        const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = f; deco.add(g);
        // un casier couché en travers, une table basculée contre lui, une caisse pour s'appuyer
        for (const u of KP.casier) dm(u.g, u.m, 0.96, 0.33, 0, g, 1, 1, 1, 0, 0, Math.PI / 2);
        for (const u of KP.table) dm(u.g, u.m, -0.62, 0.3, -0.62, g, 1, 1, 1, Math.PI / 2 - 0.12, 0, 0);
        for (const u of KP.caisse) if (u.m.name !== 'temoin') dm(u.g, u.m, 0.35, 0, -0.75, g, 0.7, 0.7, 0.7, 0, 0.3, 0);
        for (const [x, z] of T) { occ.push([x, z, 0.45]); obstacles.push({ x, z, r: 0.37 }); } occ.push([C[0], C[1], 0.5]); obstacles.push({ x: C[0], z: C[1], r: 0.42 });
        douilles(...at(0, -0.9), 14 + Math.floor(R() * 12)); compter('barricades'); poses.lieux.push(['barricade', cx, cz, f]); break;
      }
    }
  }

  // Des braises montent encore, ici et là, autour de celui qui passe.
  if (D.braises) { let k = 0; anim.push((t, dt, pos) => { k -= dt; if (k > 0) return; k = 0.10 + Math.random() * 0.22; const a = Math.random() * 6.28, r = 1.5 + Math.random() * 5; emit(pos.x + Math.cos(a) * r, 0.1 + Math.random() * 1.2, pos.z + Math.sin(a) * r, 1, 0xff7a24, 0.35, 2.6, 0.45, 0.5, 0, 0.25, 0); }); }
  return poses;
}
