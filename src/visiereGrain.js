// Vue visière : le grain des créatures, vu de près.
//
// creerGrain(THREE) -> grain(materiau, { maille, force }) : ajoute au matériau un relief fin (pores,
// écailles, craquelures) que ses images cuites, étalées sur tout le corps, ne peuvent pas porter.
// Il sert aussi à casser la brillance : la chair à vif reste mouillée par plaques, la chitine sèche
// dans ses creux, la toile et la peinture s'usent. Une seule petite image, calculée ici, pour toutes.
// maille : répétitions du motif sur l'image du modèle ; force : profondeur du relief ; lisere : lumière accrochée par le contour (0 : aucune) ; loin : 1 pour rester visible au bout d'une coursive.
// etat : { value: Vector4 } partagé, givre et suie de l'épave (uPat de src/visiereDestins.js) ; absent, la peau reste telle quelle.
// Un clone de matériau n'emporte pas cette retouche : la redemander pour lui.

import { creerAlea } from './alea.js';

const N = 512;

// Relief qui se répète sans couture : des écailles (cellules), des écailles plus petites dedans, un grain.
function image(THREE) {
  const al = creerAlea(4711), h = new Float32Array(N * N), fissure = new Float32Array(N * N);
  const cellules = (n, poids, creux) => {
    const px = new Float32Array(n * n), py = new Float32Array(n * n), ht = new Float32Array(n * n); for (let i = 0; i < n * n; i++) { px[i] = al(); py[i] = al(); ht[i] = al(); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * n, v = y / N * n, cx = Math.floor(u), cy = Math.floor(v); let a = 9, b = 9, k = 0;
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const q = ((cy + j + n) % n) * n + (cx + i + n) % n, dx = cx + i + px[q] - u, dy = cy + j + py[q] - v, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; k = q; } else if (d < b) b = d; }
      const bord = Math.min(1, (b - a) / creux); h[y * N + x] += poids * (bord * (2 - bord) * (0.75 + 0.25 * ht[k])); fissure[y * N + x] = Math.max(fissure[y * N + x], (1 - bord) * poids);
    }
  };
  cellules(11, 1, 0.28); cellules(31, 0.5, 0.45); cellules(83, 0.2, 0.7);
  const d = new Uint8Array(N * N * 4), at = (x, y) => h[((y + N) % N) * N + (x + N) % N];
  // Une tache lente et répétable : ce qui est mouillé, ce qui a séché.
const grille = [5, 11, 23, 47].map((n) => ({ n, v: Float32Array.from({ length: n * n }, () => al()) }));
  const tache = (x, y) => { let s = 0, p = 0.5; for (const { n, v } of grille) { const u = x / N * n, w = y / N * n, i = Math.floor(u), j = Math.floor(w), a = (u - i) ** 2 * (3 - 2 * (u - i)), b = (w - j) ** 2 * (3 - 2 * (w - j)), q = (k, l) => v[((j + l) % n) * n + (i + k) % n]; s += p * ((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b); p *= 0.55; } return (s / 0.92 - 0.5) * 1.7 + 0.5; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; d[i] = 128 + Math.max(-1, Math.min(1, (at(x - 1, y) - at(x + 1, y)) * 2.2)) * 127; d[i + 1] = 128 + Math.max(-1, Math.min(1, (at(x, y - 1) - at(x, y + 1)) * 2.2)) * 127; d[i + 2] = Math.min(255, fissure[y * N + x] * 255); d[i + 3] = Math.max(0, Math.min(1, tache(x, y))) * 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export function creerGrain(THREE) {
  let t = null;
  return function grain(mat, { maille = 14, force = 0.55, lisere = 0, loin = 0, etat = null } = {}) {
    t ||= image(THREE); const gT = { value: t }, gP = { value: new THREE.Vector2(maille, force) }, gL = { value: lisere }, gN = { value: loin }, gE = etat || { value: new THREE.Vector4() };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.gT = gT; sh.uniforms.gP = gP; sh.uniforms.gL = gL; sh.uniforms.gN = gN; sh.uniforms.gE = gE;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D gT; uniform vec2 gP; uniform float gL, gN; uniform vec4 gE;')
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
  // Vivant ou fabriqué ? À la cuisson, la chair et la chitine sont lisses ; la toile, la peinture et l'os, rugueux.
  float gM = metalnessFactor, gV = (1. - smoothstep(.42, .6, roughnessFactor)) * (1. - smoothstep(.1, .5, gM));
  gV *= 1. - smoothstep(.1, .3, diffuseColor.b);
  vec4 gG = mix(texture2D(gT, vMapUv * gP.x * vec2(3.1, 2.3)), texture2D(gT, vMapUv * gP.x), gV); float gS = texture2D(gT, vMapUv * gP.x * .19).a, gF = gP.y * mix(.16, 1., gV);
  float gRouge = clamp((diffuseColor.r - diffuseColor.g) * 5. / (diffuseColor.r + .06), 0., 1.) * gV;
  // la chitine sèche, la chair à vif mouillée par plaques, les fissures mates ; sur le fabriqué, de l'usure
  roughnessFactor = clamp(roughnessFactor + gV * (mix(.22, -.02, gRouge) + gG.b * .3) + (gS - .45) * mix(.3, .5, gV), .16, 1.);
  diffuseColor.rgb *= (1. - gG.b * mix(.1, .5, gV)) * (.84 + gS * .32);
  // crasse et sang séché, par coulures irrégulières, sur le casque, la toile et la tôle
  { float gA = texture2D(gT, vMapUv * gP.x * vec2(.55, .4) + .37).a, gB = texture2D(gT, vMapUv * gP.x * vec2(2.3, 1.7)).a, gU = (1. - gV) * smoothstep(.43, .66, gA * .7 + gB * .3); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.30, .19, .13) + vec3(.006, .003, .002), gU * .8); roughnessFactor = mix(roughnessFactor, .8, gU * .7); }
  // Elles ont vécu ce que l'épave a vécu : le givre a pris sur leur dos ; le feu les a cuites, et couve encore dans les fissures.
  float gBraise = 0.;
  if (gE.x + gE.y > 0.) {
    float gHaut = dot(normalize(vNormal), normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz)), gA = texture2D(gT, vMapUv * gP.x * .7 + .21).a, gB = texture2D(gT, vMapUv * gP.x * 3.7).a;
    if (gE.x > 0.) { float gGel = smoothstep(.42, .70, gA * .5 + gB * .3 + gHaut * .30 + gG.b * .14) * gE.x; diffuseColor.rgb = mix(diffuseColor.rgb * vec3(.80, .92, 1.), vec3(.27, .335, .375) * (.45 + .8 * gB), gGel * .85); roughnessFactor = mix(roughnessFactor, .5 + .3 * gB, gGel); metalnessFactor *= 1. - gGel; }
    if (gE.y > 0.) { float gCuit = smoothstep(.18, .52, gA * .7 + gB * .3) * gE.y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.060, .052, .047) * (.35 + 1.4 * gB), gCuit * .9); roughnessFactor = mix(roughnessFactor, .88, gCuit); metalnessFactor *= 1. - gCuit * .8;
      float gFoyer = texture2D(gT, vMapUv * gP.x * .33 + .63).a; // des braises rares, qui meurent en s'éloignant du foyer et respirent lentement
      gBraise = smoothstep(.40, .95, gG.b) * smoothstep(.50, .78, gFoyer) * smoothstep(.25, .6, gB) * gCuit * (.6 + .4 * sin(gE.w * 1.1 + gFoyer * 30.)); }
  }`)
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; mapN.xy += (gG.xy * 2. - 1.) * gF;'))
        // le contour accroche un peu de lumière : une silhouette noire sur fond noir ne prévient de rien
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vec3(.80, .125, .014) * gBraise * gL * 1.8;\n  float gD = length(vViewPosition), gLoin = smoothstep(4., 11., gD) * gN;\n  totalEmissiveRadiance += (diffuseColor.rgb + vec3(.05, .03, .02)) * gL * (1. + gLoin * 3.2) * pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), mix(2.2, 1.3, gLoin));')
        // l'air mange les formes avec la distance (src/visiereBrume.js) : une créature en vie lui résiste, pour qu'on la voie venir du bout d'une coursive
        .replace('#include <opaque_fragment>', 'outgoingLight *= 1. + gLoin * (exp(min(gD, 18.) * .06) - 1.);\n#include <opaque_fragment>');
    };
    mat.needsUpdate = true; return mat;
  };
}
