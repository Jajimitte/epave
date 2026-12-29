// Les ennemis de l'espace (refonte du 27 déc.) : sculptés et peints sous Blender
// (art/blender/vaisseaux/creatures.py, chargés par coques3d.js), une famille par secteur
// (data/especes.js) ; pour chacune, l'essaim (Rejetons) et le garde (Sentinelles) :
// - essaim : la meute, blindée avec la tôle de ce qu'elle a tué ; le garde est un drone de guerre
//   que la chair conduit ;
// - squatteurs : des crabes dans un morceau de coque ; le garde a gardé la tourelle ;
// - abyssaux : une cage d'os, une gueule, une lampe qui imite un phare ;
// - ombres : des lames noires, cernées d'un trait rouge.
//
// const M = creerModelesEnnemis(THREE, { scene }) ; M.lot(espece, 'essaim'|'garde', max)
// -> { mesh, poser(mat4, phase, flash, eveil), finir(epaisseur) } : maillage instancié
// (un appel de dessin, deux avec le contour). Fait à la première demande, jamais par image.
// M.preparer(espece) : charge ses deux modèles à l'avance.
// M.matiereFixe(teintes, id, etat) : la même matière pour un maillage seul (boss, bossModeles3d.js).
//
// Sommets : aV = (lampe, souplesse, 0, 0). Ce qui pend ondule dans le nuanceur : rien n'est calculé par
// le processeur pour cela.

import { ESPECES } from '../data/especes.js';
import { creature, images, pret } from './coques3d.js';

export function creerModelesEnnemis(THREE, { scene, copie = false }) { // copie : géométries à part (une seconde scène ; attendre pret() avant)
  // --- Matières ------------------------------------------------------------------------------
  const uT = { value: 0 }, uPouls = { value: 1 };
  const ondule = 'float od=sin(uT*7.+aI.x*6.28+transformed.x*1.5);transformed.z+=od*aV.y*.42;transformed.y+=cos(uT*5.3+aI.x*9.+transformed.x*1.2)*aV.y*.24;';
  const TETE = 'attribute vec4 aV;attribute vec3 aI;uniform float uT;';
  // Matière des modèles sculptés : la chair rougeoie dans ses fentes (rouge de la seconde image), les
  // lampes brillent, un liseré discret détache l'ennemi du noir. Sans reflets : trente à l'écran.
  // fixe (boss, bossModeles3d.js) : un maillage seul ; ses états viennent d'uniformes
  // { uEtat: (phase, coup, chaleur), uAmp: ondulation, uMort: 0 à 1 (gris, éteint) }.
  function matiereSculptee(E, id, fixe = null) {
    const tete = fixe ? 'attribute vec4 aV;uniform vec3 uEtat;uniform float uAmp;uniform float uT;\n#define aI uEtat\n' : TETE;
    const onde = fixe ? 'float od=uT*1.5+transformed.x*.45+transformed.z*.38,so=aV.y*uAmp;transformed.y+=sin(od)*so*.9;transformed.x+=cos(od*.8)*so*.6;transformed.z+=sin(od*.7+1.)*so*.6;' : ondule;
    const uLueurs = { value: null }, mat = new THREE.MeshPhongMaterial({ color: 0x141210, shininess: 22, specular: 0x3a3835 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, fixe || {}, { uT, uLueurs, uBord: { value: new THREE.Color(...E.bord) }, uLueur: { value: new THREE.Color(...E.lueur) } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${tete}varying vec4 vAv;varying vec3 vAi;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${onde}vAv=aV;vAi=aI;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vAv;varying vec3 vAi;uniform float uT;uniform sampler2D uLueurs;uniform vec3 uBord;uniform vec3 uLueur;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float fr=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),3.);
totalEmissiveRadiance+=uBord*fr*(.16+.3*vAi.z)+vec3(.62,.42,.3)*vAi.y+vec3(3.,1.7,.6)*vAv.x;
#ifdef USE_MAP
totalEmissiveRadiance+=uLueur*texture2D(uLueurs,vMapUv).r*(.3+.12*sin(uT*3.+vAi.x*6.28)+.35*vAi.z);
#endif${fixe ? '\ntotalEmissiveRadiance*=1.-uMort;' : ''}`);
      if (fixe) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uMort;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*.6,uMort);');
    };
    if (fixe) mat.customProgramCacheKey = () => 'boss';
    pret(id).then(function habiller(oui) {
      if (!oui) return setTimeout(() => pret(id).then(habiller), 5200);
      const [c, r, n] = images(id); mat.map = c; mat.normalMap = n; uLueurs.value = r; mat.color.set(E.contour ? 0xffffff : 0xffeedd); mat.needsUpdate = true;
    });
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
    const E = ESPECES[espece], geo = copie ? creature(`${espece}_${role}`).clone() : creature(`${espece}_${role}`);
    const aI = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aI', aI);
    const mesh = new THREE.InstancedMesh(geo, matiereSculptee(E, `${espece}_${role}`), max);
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
  return { lot, lots, matiereFixe: matiereSculptee, preparer: (e) => { for (const r of ['essaim', 'garde']) pret(`${e}_${r}`); }, temps(t) { uT.value = t % 10000; } };
}
