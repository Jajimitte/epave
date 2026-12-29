// Poste de pilotage : l'essaim vu de près depuis la tourelle (modèles : art/blender/decor/nuee.py).
//
// const N = creerNuee(A, racine, { essaim, garde }, espece) ; espece : 'essaim', ou 'ombres' (noires, cerclées de braise) ; A : visiere.atelier ; nombres : combien à l'écran au plus.
// await N.pret() ; N.debut() ; N.poser(e, quaternion, t, dt) pour chacun ; N.fin() : cache les autres ; N.liberer().
// e (src/cockpitTourelle.js) : p, garde, etat ('passe' : il attaque), phase, flash. Le quaternion place +z devant.
// Un battement part de l'épaule et gagne le coude, puis le poignet, avec du retard ; en piqué, les ailes se tendent.

import { creerArticule } from './visiereArticule.js';
import { creerGrain } from './visiereGrain.js';

const AILE = [[0, 0, 0], [0.42, -0.13, 0.1], [1.02, -0.06, 0.04], [1.3, 0.16, -0.05]], QUEUE = [[0, 0, 0], [0, 0.26, 0], [0, 0.54, -0.02], [0, 1.1, 0]];
const TAILLE = { essaim: 6.2, garde: 7.8 };

export function creerNuee(A, racine, nombres, espece = 'essaim') {
  const { THREE, KM } = A, articuler = creerArticule(THREE), ombre = espece === 'ombres', betes = { essaim: [], garde: [] }, compte = { essaim: 0, garde: 0 }; let peau = null, oeil = null;
  function matieres() {
    peau = KM.nuee.clone(); creerGrain(THREE)(peau, { maille: 11, force: 0.5 }); peau.envMapIntensity = ombre ? 0.25 : 1.7; if (ombre) peau.color.setRGB(0.1, 0.09, 0.1); const avant = peau.onBeforeCompile;
    // Dans le vide, tout ce qui n'est pas au soleil est noir : un liseré de poussière chaude détache la silhouette, et plus il est loin, plus il rougeoie : on doit toujours savoir où tirer.
    peau.onBeforeCompile = (sh) => { avant(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', ombre ? '#include <emissivemap_fragment>\n{ float fr = pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 3.4), loin = smoothstep(55., 210., length(vViewPosition)); totalEmissiveRadiance += vec3(.95, .13, .035) * fr * (.6 + 1.5 * loin) + vec3(.10, .014, .005) * loin; }' : '#include <emissivemap_fragment>\n{ float fr = pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 2.6); totalEmissiveRadiance += (vec3(.30, .13, .06) + diffuseColor.rgb * 1.1) * fr * .55 + diffuseColor.rgb * .10; float loin = smoothstep(55., 210., length(vViewPosition)); totalEmissiveRadiance += (vec3(.62, .24, .08) + diffuseColor.rgb * 2.2) * loin * (.30 + .75 * fr); }'); };
    peau.customProgramCacheKey = () => `nuee-${espece}`; oeil = KM.oeil.clone(); oeil.emissive.set(ombre ? 0xff2408 : 0xff5a1c); oeil.emissiveIntensity = 7;
  }
  function faire(sorte) {
    const g = new THREE.Group(), garde = sorte === 'garde', k = garde ? 1.25 : 1, K = (nom, p) => { const o = A.kit(nom, 0.4); for (const m of o.children) m.material = m.material === KM.oeil ? oeil : m.material === KM.nuee ? peau : m.material; p.add(o); return o; };
    const Gr = (p, x, y, z, e = 1) => { const o = new THREE.Group(); o.position.set(x, y, z); o.scale.setScalar(e); p.add(o); return o; };
    K(garde ? 'nu_garde' : 'nu_corps', g);
    const ailes = [-1, 1].map((s) => { const a = Gr(g, s * (garde ? 0.32 : 0.2), 0.03, 0.04, k); a.scale.x *= s; const [coude, poignet] = articuler(K('nu_aile', a), AILE, { flou: 0.13 }); return { a, coude, poignet, s }; });
    const q = Gr(g, 0, 0.03, -0.51, k), queue = articuler(K('nu_queue', q), QUEUE, { flou: 0.09 });
    if (garde) for (const s of [-1, 1]) { const c = Gr(g, s * 0.3, -0.12, 0.3); K('sn_canon', c); }
    g.scale.setScalar(TAILLE[sorte]); g.visible = false; racine.add(g); return { g, ailes, q, queue, pique: 0, n: Math.random() * 6 };
  }
  return {
    async pret() { if (!A.KP.nu_corps) await A.pieces('nuee'); if (!peau) matieres(); for (const s in betes) while (betes[s].length < nombres[s]) betes[s].push(faire(s)); },
    debut() { compte.essaim = compte.garde = 0; },
    poser(e, quat, t, dt) {
      const sorte = e.garde ? 'garde' : 'essaim', b = betes[sorte][compte[sorte]++]; if (!b) return; b.g.visible = true; b.g.position.copy(e.p); b.g.quaternion.copy(quat);
      const pique = e.etat === 'passe' ? 1 : 0; b.pique += (pique - b.pique) * Math.min(1, dt * 2.2); const v = e.garde ? 3.1 : 5.2, p = t * v + e.phase * 6.28 + b.n, amp = 0.62 - 0.34 * b.pique, mal = e.flash * Math.sin(t * 60) * 0.35;
      for (const { a, coude, poignet, s } of b.ailes) { // un tour vers l'arrière en piqué : la faux passe devant
        a.rotation.set(0, s * (0.10 + b.pique * 0.22), s * (Math.sin(p) * amp + 0.10 + mal)); coude.rotation.z = Math.sin(p - 0.75) * amp * 0.75 + 0.05; poignet.rotation.z = Math.sin(p - 1.5) * amp * 0.8; poignet.rotation.y = -0.25 * b.pique;
      }
      b.q.rotation.x = Math.sin(p * 0.5) * 0.12 - 0.10; b.queue.forEach((o, i) => { o.rotation.x = Math.sin(p * 0.5 - (i + 1) * 0.8) * 0.24 - b.pique * 0.10; o.rotation.y = Math.cos(p * 0.37 - i * 0.9) * 0.24 + mal; });
      b.g.position.y += Math.sin(p) * -0.12 * amp * TAILLE[sorte];
    },
    fin() { for (const s in betes) for (let i = compte[s]; i < betes[s].length; i++) betes[s][i].g.visible = false; },
    liberer() { articuler.liberer(); for (const s in betes) for (const b of betes[s]) b.g.removeFromParent(); peau?.dispose(); oeil?.dispose(); },
  };
}
