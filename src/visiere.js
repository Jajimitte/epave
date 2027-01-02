// Vue visière (abordage en 3D, à la première personne, dans le casque du héros).
//
// chargerVisiere(hote, progres) -> visiere : charge Three.js, le kit de décor et prépare le
//   rendu, une seule fois (gardé d'un abordage à l'autre). hote : élément qui l'accueille ;
//   tout son HTML et son CSS vivent dans un Shadow DOM (src/visiereVue.js).
// visiere.charger({ epave, ab, stats, reprise, commandes }) : bâtit l'épave et y pose le joueur.
//   ab : règles et butin (src/abordage.js), utilisés « à la main » (ab.main) ;
//   reprise : ex.abordage.vis d'une sauvegarde, ou null ;
//   commandes : { contamination(), stimpaks(), batteries(), stimpak(), batterie(), changement() }.
// visiere.image(dt, actif) : avance et dessine une image ; visiere.enJeu : le temps passe
//   (faux pendant le temps figé d'une embuscade ou la lecture d'un document).
// visiere.position() -> texte à sauvegarder ; visiere.fin() : le héros est tombé ;
// visiere.liberer() : rend la mémoire de l'épave ; visiere.essai : pour les essais ;
// visiere.atelier : le moteur et les pièces, prêtés au poste de pilotage.
//
// Règles : src/visiereRegles.js (combat à temps figé) ; plan : src/visiereNiveau.js ;
// 3D : visiereMonde.js, visiereCreatures.js, visiereMatieres.js.
// Chiffres et textes : data/visiere.js.
// Aucun réflexe n'est demandé : quand on est repéré, le temps s'arrête et le joueur joue ses
// gestes un par un, dans la vue, avec ce que l'épave offre (portes, purge, plancher électrifié, fusée, leurre).

import { DOIGT } from '../data/essais.js';
import { creerCompresseur } from './compresser.js';
import { tirer } from './pellicule.js';
import { jouerSon, sonContinu, sons } from './sons.js';
import { AMBIANCE, SALLES, VIE_A_BORD, DERRIERE } from '../data/sons.js';
import { entree } from './entree.js';
import { surveillerContexte } from './contexte3d.js';
import { segmentEn } from './abordageGen.js';
import { creerNiveau, DIRS, cleArete } from './visiereNiveau.js';
import { creerRegles } from './visiereRegles.js';
import { creerMonde, CELL, HT } from './visiereMonde.js';
import { creerBrume } from './visiereBrume.js';
import { creerMatieres } from './visiereMatieres.js';
import { creerPatine } from './visiereDestins.js';
import { DESTINS } from '../data/destins.js';
import { creerDialogue } from './vaisseauHabite.js';
import { lie } from './comptoir.js';
import { TEXTES_EQUIPAGES as TQ } from '../data/equipages.js';
import { creerCreatures } from './visiereCreatures.js';
import { creerDirect } from './visiereDirect.js';
import { reglages } from './reglages.js';
import { finesse, creerReglage } from './fluidite.js';
import { creerEclaboussures, creerTraits, flammeDeBouche } from './cockpitFeu.js';
import { ARMES, TEXTES_DIRECT as TD } from '../data/combatDirect.js';
import { CSS, HTML } from './visiereVue.js';
import { creerAlea, deriver } from './alea.js';
import { COMBAT, MARCHE, SONDE, LAMPE_ALLUMEE, EQUIPEMENT_SORTIE, TEXTES_VISIERE as TV } from '../data/visiere.js';
import { ENNEMIS_ABORDAGE } from '../data/ennemisAbordage.js';
import { JOURNAUX } from '../data/textesAbordage.js';

const K = 'KAEL';
const FICHIERS = ['murs', 'baies', 'sols', 'portes', 'objets', 'arme', 'essaim', 'nid', 'equipement'];
const fenetreOuverte = () => Boolean(document.querySelector('dialog[open],.base-panneau:not([hidden])')); // le panneau de la base se lit comme une fenêtre

export async function chargerVisiere(hote, progres = () => {}) {
  const [THREE, { EffectComposer }, { RenderPass }, { GLTFLoader }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }, { mergeGeometries }] = await Promise.all([
    import('three'), import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
    import('three/addons/loaders/GLTFLoader.js'), import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js'),
    import('three/addons/postprocessing/ShaderPass.js'), import('three/addons/utils/BufferGeometryUtils.js'),
  ]);
  const racine = hote.shadowRoot || hote.attachShadow({ mode: 'open' });
  racine.innerHTML = `<style>${CSS}</style>${HTML}`;
  const $ = (id) => racine.getElementById(id);

  // Pièces du kit « fonderie » (art/blender/decor/) : KP[nom] = [{ g, m }], KM[matière].
  const KP = {}, KM = {};
  const ld = new GLTFLoader(), q = new URL(import.meta.url).search;
  async function pieces(f) {
      const g = await ld.loadAsync(new URL(`../assets/modeles/decor/${f}.glb`, import.meta.url).href + q);
      for (const o of g.scene.children.slice()) {
        const parts = []; o.updateMatrixWorld(true);
        o.traverse((m) => {
          if (!m.isMesh) return; const k = m.material.name;
          if (!KM[k]) { const a = KM[k] = m.material; if (a.roughnessMap) { a.aoMap = a.roughnessMap; if (a.map) a.map.anisotropy = 8; for (const t of [a.normalMap, a.roughnessMap]) if (t) t.anisotropy = 2; // la couleur reste nette de biais, le reste n'en a pas besoin
             } }
          // Cheveux, barbes, fourrures (art/blender/decor/poils.py) : des rubans découpés selon leur transparence.
          if (k.startsWith('poil_')) { const h = KM[k]; h.alphaTest = 0.38; h.transparent = false; h.depthWrite = true; h.alphaToCoverage = false; if (/fourrure/.test(k)) h.color.setScalar(0.42); h.roughness = 1; h.side = THREE.DoubleSide; h.shadowSide = THREE.DoubleSide; if (h.map) h.map.anisotropy = 16; }
          // Fichier allégé (art/blender/alleger.py) : positions sur 16 bits, remises en mètres une fois pour toutes.
          const po = m.geometry.attributes.position;
          if (po.normalized) { const t = new Float32Array(po.count * 3), w = new THREE.Vector3(); for (let i = 0; i < po.count; i++) w.fromBufferAttribute(po, i).applyMatrix4(m.matrixWorld).toArray(t, i * 3); m.geometry.setAttribute('position', new THREE.BufferAttribute(t, 3)); m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); }
          parts.push({ g: m.geometry, m: KM[k] });
        });
        KP[o.name] = parts;
      }
      for (const n in KP) if (n.endsWith('~') && KP[n.slice(0, -1)]) { KP[n].forEach((q, i) => { const pres = KP[n.slice(0, -1)][i], l = new THREE.BufferGeometry(); for (const a in pres.g.attributes) l.setAttribute(a, pres.g.attributes[a]); l.setIndex(q.g.index); l.boundingSphere = pres.g.boundingSphere; l.boundingBox = pres.g.boundingBox; pres.loin = l; }); delete KP[n]; }
      await alleger();
  }
  // Grandes images compressées sur la carte (src/compresser.js), une à une, avant leur premier usage.
  let compresseur = null; const passees = new Map();
  async function alleger() {
    if (!compresseur) return;
    for (const k in KM) for (const c of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) {
      const t = KM[k][c]; if (!t || t.isCompressedTexture) continue;
      if (!passees.has(t)) { passees.set(t, compresseur.texture(t)); await new Promise((r) => { setTimeout(r); }); }
      KM[k][c] = passees.get(t);
    }
  }
  { let n = 0; await Promise.all(FICHIERS.map(async (f) => { await pieces(f); progres(++n / FICHIERS.length); })); }
  // Les gens des vaisseaux habités : chargés à la première visite.
  const gens = {};
  KM.temoin.color.set(0x140a02); KM.temoin.emissive.set(0xff7a1c); KM.temoin.emissiveIntensity = 1.15;
  // Un vrai verre de lampe : strié, sale, plus vif de face que de côté. Sinon, un rond orange tout plat.
  KM.temoin.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { vec3 vW = -vViewPosition * mat3(viewMatrix) + cameraPosition; float f = max(0., dot(normalize(vNormal), normalize(vViewPosition)));
      float st = abs(fract(vW.y * 58.) - .5) * 2., gr = fract(sin(dot(floor(vW.yy * 210. + (vW.x + vW.z) * 170.), vec2(12.9898, 78.233))) * 43758.5453);
      totalEmissiveRadiance *= (.16 + .84 * pow(f, 2.2)) * mix(.42, 1.25, smoothstep(.12, .85, st)) * (.82 + .18 * gr); }`); };
  const patine = creerPatine(THREE, KM); // givre, suie ou chair, selon l'épave
  KM.neon.color.set(0x140a02); KM.oeil.color.set(0x140a02); KM.oeil.emissive.set(0xffb060); KM.oeil.emissiveIntensity = 5;

  // --- Rendu -------------------------------------------------------------------------------
// V3 : relief sans NaN. three r160 normalise dFdx(position) : nul sur certains pixels, il donne un NaN
// que le halo étale sur tout l'écran. Même calcul, protégé.
THREE.ShaderChunk.bumpmap_pars_fragment=THREE.ShaderChunk.bumpmap_pars_fragment
 .replace('vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );','vec3 vSigmaX = dFdx( surf_pos.xyz ); vSigmaX *= inversesqrt( max( dot( vSigmaX, vSigmaX ), 1e-20 ) );')
 .replace('vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );','vec3 vSigmaY = dFdy( surf_pos.xyz ); vSigmaY *= inversesqrt( max( dot( vSigmaY, vSigmaY ), 1e-20 ) );')
 .replace('return normalize( abs( fDet ) * surf_norm - vGrad );','vec3 nB = abs( fDet ) * surf_norm - vGrad; return dot( nB, nB ) > 1e-12 ? normalize( nB ) : surf_norm;');
// Une lampe éteinte, trop loin ou hors de son cône ne se calcule plus : même image, bien moins de travail.
THREE.ShaderChunk.lights_fragment_begin=THREE.ShaderChunk.lights_fragment_begin.replace(/(\t+)RE_Direct\( directLight,/g,'$1if ( directLight.visible ) RE_Direct( directLight,');
  const canvas = $('gl');
tirer(THREE);
// Un reflet rasant sur le bord d'une pièce peut valoir cent fois l'image : lissé, il laissait un pointillé clair autour de l'arme.
{const c=THREE.ShaderChunk,k='reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(2.5));';if(!c.lights_fragment_end.includes(k))c.lights_fragment_end+='\n'+k+'\n'}
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});surveillerContexte(canvas);
compresseur=creerCompresseur(THREE,renderer,{force:/[?&]bc7/.test(location.search)});await alleger();
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x020101);
scene.fog=new THREE.FogExp2(0x040302,0.012);
const camera=new THREE.PerspectiveCamera(72,1,0.05,80);scene.add(camera);
const ambiance=new THREE.HemisphereLight(0x46504c,0x120d09,0.5);scene.add(ambiance);
// bords lissés (4 échantillons par pixel) : sans eux, chaque arête faisait des marches d'escalier
const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4}));composer.setPixelRatio(renderer.getPixelRatio());composer.renderTarget1.samples=0;
composer.addPass(new RenderPass(scene,camera));
// l'air : poussière, halos, faisceaux (src/visiereBrume.js) ; remet aussi au noir les pixels invalides
const brume=creerBrume(THREE,ShaderPass);composer.addPass(brume.passe);brume.brancher(composer);
const bloom=new UnrealBloomPass(new THREE.Vector2(512,512),0.4,0.4,0.9);composer.addPass(bloom);
composer.addPass(new OutputPass());
/* -------- V3 : passe de la visière (dernière passe, une seule) --------
   grain, légère aberration sur les bords, buée et givre, reflet qui glisse avec la tête,
   éclairs (fusée, grille), et l'effet « temps figé » (désaturé, froid, onde). */
const VISOR={uniforms:{tDiffuse:{value:null},uT:{value:0},uFreeze:{value:0},uRipple:{value:-1},uFlash:{value:0},uFlashCol:{value:new THREE.Color(1,1,1)},uBreath:{value:0},uFrost:{value:0},uYaw:{value:0},uRes:{value:new THREE.Vector2(1,1)},uGrain:{value:.012},uVie:{value:0}},
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform float uVie,uT,uFreeze,uRipple,uFlash,uBreath,uFrost,uYaw,uGrain;uniform vec3 uFlashCol;uniform vec2 uRes;varying vec2 vUv;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n2(p);p*=2.03;a*=.5;}return v;}
 void main(){vec2 uv=vUv,c=uv-.5;float asp=uRes.x/uRes.y;float r=length(c*vec2(asp,1.));
  if(uRipple>=0.){float d=r-uRipple*1.3;float k=exp(-d*d*120.)*(1.-uRipple);uv+=c/(r+.001)*k*.03;}
  float fogM=uBreath*smoothstep(.62,.0,length((uv-vec2(.5,-.08))*vec2(1.,1.55)))*(.45+.55*fbm(uv*vec2(7.,5.)+vec2(0.,uT*.06)));
  fogM=max(fogM,uFrost*smoothstep(.22,.8,r)*(.55+.45*fbm(uv*vec2(9.,7.))));
  vec2 ab=c*(.0008*uFreeze+.0012*r*r);
  vec3 col=vec3(texture2D(tDiffuse,uv+ab).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-ab).b);
  {vec2 e=1./uRes;vec3 v=(texture2D(tDiffuse,uv+vec2(e.x,0.)).rgb+texture2D(tDiffuse,uv-vec2(e.x,0.)).rgb+texture2D(tDiffuse,uv+vec2(0.,e.y)).rgb+texture2D(tDiffuse,uv-vec2(0.,e.y)).rgb)*.25;col=max(col+clamp((texture2D(tDiffuse,uv).rgb-v)*.5,-.1,.1),0.);}
  if(fogM>.01){vec2 px=(2.+fogM*5.)/uRes;vec3 b=col+texture2D(tDiffuse,uv+vec2(px.x,0.)).rgb+texture2D(tDiffuse,uv-vec2(px.x,0.)).rgb+texture2D(tDiffuse,uv+vec2(0.,px.y)).rgb+texture2D(tDiffuse,uv-vec2(0.,px.y)).rgb;
   col=mix(col,b*.2,clamp(fogM*1.7,0.,1.));col=mix(col,vec3(.70,.72,.73),fogM*.3);}
  float l=dot(col,vec3(.299,.587,.114));vec3 fr=vec3(l)*vec3(.6,.86,1.18)+vec3(0.,.012,.03);
  col=mix(col,fr,uFreeze*.32);
  float s=fract(uv.x*.7+uv.y*.45+uYaw*.11);col+=vec3(1.,.9,.75)*smoothstep(.42,.47,s)*smoothstep(.56,.47,s)*.03*(1.-uFreeze);
  col+=uFlashCol*uFlash*(1.-r*.6);
  col+=(h(gl_FragCoord.xy+fract(uT*7.)*vec2(91.,37.))-.5)*uGrain*(1.+uFreeze*.8);
  // étalonnage : couleurs retenues, ombres vert-de-gris, hautes lumières chaudes
  {float y=dot(col,vec3(.299,.587,.114));col=mix(vec3(y),col,mix(.74,1.02,uVie));col*=mix(mix(vec3(.90,1.05,.97),vec3(.95,.99,1.06),uVie),mix(vec3(1.05,1.0,.92),vec3(1.03,1.,.97),uVie),smoothstep(.05,.65,y)); // uVie : là où des gens vivent, les couleurs sont franches
  col=mix(col,col*col*(3.-2.*col),.35);col+=vec3(.010,.013,.011)*(1.-smoothstep(0.,.25,y));}
  gl_FragColor=vec4(col,1.);}`};
const visorPass=new ShaderPass(VISOR);composer.addPass(visorPass);const VU=visorPass.uniforms;
function flash(v,col){VU.uFlash.value=Math.max(VU.uFlash.value,v);VU.uFlashCol.value.set(col)}

/* -------- textures en code -------- */
  const { T, M, G, cv, screenTex, decalTex, starMat } = creerMatieres(THREE);
// ce que l'acier nu reflète : une petite boîte sombre avec quelques sources (H1 : refait si la
// carte graphique a perdu le contexte, sinon l'acier resterait noir)
function reflets(){const e=new THREE.Scene(),b=(x,y,z,sx,sy,sz,col,i)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),new THREE.MeshBasicMaterial({color:new THREE.Color(col).multiplyScalar(i),side:THREE.DoubleSide}));m.position.set(x,y,z);e.add(m)};
 b(0,0,0,12,8,30,0x1c1613,.55);for(const z of[-9,0,9])b(0,3.6,z,1.6,.1,4,0xffc890,6);b(5.5,0,4,.1,2,3,0x5a86a0,1.4);b(-5.5,0,-5,.1,2,3,0xff5a20,1.2);
 const pm=new THREE.PMREMGenerator(renderer);const r=pm.fromScene(e,.03),avant=scene.environment;scene.environment=r.texture;avant?.dispose();pm.dispose()}
reflets();canvas.addEventListener('webglcontextrestored',reflets);
  const W2 = (x, z) => new THREE.Vector3(x * CELL, 0, z * CELL);
  function mesh(g, m, x = 0, y = 0, z = 0, p = scene) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; }
  function kit(n, sc = 1) { const g = new THREE.Group(); for (const q of KP[n]) { const o = new THREE.Mesh(q.g, q.m); if (q.loin) o.userData.loin = q.loin; o.castShadow = o.receiveShadow = true; o.scale.setScalar(sc); g.add(o); } return g; }
  const KA = KM.arme.clone(); KA.color.set(0xb4b4b4);

  // Quatre vraies lumières seulement (chacune coûte sur tout l'écran) : les plus proches ;
  // elles s'effacent avant de changer de place, donc rien ne saute.
  const VRAIES = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffffff, 0, 11, 1.6); scene.add(l); return l; });
  let TOUTES = [];
  // Les plafonniers qui marchent encore : les cinq plus proches font un faisceau dans l'air, les deux
  // premiers éclairent vraiment, d'en haut, avec leurs ombres. Ils s'effacent avant de changer de place.
  const ZENITH = [0, 1].map(() => { const l = new THREE.SpotLight(0xffffff, 0, 5.5, 0.82, 0.75, 0.6); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.02; l.shadow.camera.near = 0.15; scene.add(l, l.target); return l; });
  let tourOmbre = 0; for (const l of ZENITH) l.shadow.autoUpdate = false;
  function plafonniers() {
    // Leurs ombres : l'une puis l'autre à chaque image si une créature bouge dessous, ou si une porte s'ouvre ; sinon presque jamais (une image sur quatre donnait des à-coups en tournant).
    const o = camera.position, vif = MOBS.some((m) => (m.state !== 'mort' || m.dieT < 2.5) && Math.hypot(m.pos.x - o.x, m.pos.z - o.z) < 9) || Object.values(DOORS).some((d) => d.pl && d.open > 0.01 && d.open < 0.99); tourOmbre = (tourOmbre + 1) % 64;
    if (vif) ZENITH[tourOmbre & 1].shadow.needsUpdate = true; else if (!(tourOmbre & 31)) ZENITH[tourOmbre >> 5].shadow.needsUpdate = true;
    const P = monde.plafonniers, fx = o.x - Math.sin(S.yaw) * 1.6, fz = o.z - Math.cos(S.yaw) * 1.6;
    for (const l of P) { l.d = Math.hypot(l.x - fx, l.z - fz); const n = monde.NEON[l.zone]; l.force = l.vif * n.emissiveIntensity / (n.userData.base || 1); }
    P.sort((a, b) => a.d - b.d); const l5 = P[5] ? P[5].d : 99, l2 = P[2] ? P[2].d : 99;
    for (let i = 0; i < P.length && i < 5; i++) P[i].force *= Math.min(1, (l5 - P[i].d) / 3) * 2.6;
    ZENITH.forEach((v, i) => { const l = P[i]; if (!l) { v.intensity = 0; return; } if (v.position.x !== l.x || v.position.z !== l.z) v.shadow.needsUpdate = true; v.position.set(l.x, 2.74, l.z); v.target.position.set(l.x, 0, l.z); v.target.updateMatrixWorld(); v.color.copy(l.color); v.intensity = l.force * 6.5 * Math.min(1, (l2 - l.d) / 1.6) * (1 - S.zoom * 0.93); });
  }
  function lumieres() {
    const o = camera.position; for (const l of TOUTES) l.d = Math.hypot(l.position.x - o.x, l.position.z - o.z);
    TOUTES.sort((a, b) => a.d - b.d); const lim = TOUTES[4] ? TOUTES[4].d : 99;
    VRAIES.forEach((v, i) => { const l = TOUTES[i]; if (!l) { v.intensity = 0; return; } v.position.copy(l.position); v.color.copy(l.color); v.distance = l.distance; v.intensity = l.intensity * Math.min(1, (lim - l.d) / 2.5) * (1 - S.zoom * 0.5); }); // en conversation, la salle baisse : le visage garde ses ombres
  }
/* -------- lampe du casque -------- */
const lampL=new THREE.SpotLight(0xfff1dc,16,26,.54,.6,.95);lampL.position.set(.12,-.04,-1.12);lampL.castShadow=true;lampL.shadow.mapSize.set(1024,1024);lampL.shadow.bias=-.0006;lampL.shadow.camera.near=.2;
camera.add(lampL);const lampT=new THREE.Object3D();lampT.position.set(0,-.2,-5);camera.add(lampT);lampL.target=lampT;
const fill=new THREE.PointLight(0xffd8a8,1.5,7,1.8);fill.position.set(0,0,0);fill.userData.f=1.5;camera.add(fill);

/* -------- arme (C-14) -------- */
const gun=new THREE.Group();camera.add(gun);gun.position.set(.235,-.215,-.5);gun.rotation.set(.03,.10,0);
// L'arme de l'atelier : son modèle (art/blender/decor/armes_tenues.py) se charge quand on la porte.
const enMain=new THREE.Group();gun.add(enMain);const armes={arme:Promise.resolve()};let mainVoulue='';
function chargerArme(id){const f=ARMES[id]?.modele||'arme';return armes[f]||=pieces(f).catch(e=>{delete armes[f];throw e})}
function prendreArme(id){const f=ARMES[id]?.modele||'arme';if(mainVoulue===f)return;mainVoulue=f;
 const poser=n=>{if(mainVoulue!==f)return;const a=kit(n,.95/6),q=n==='arme'?KA:KM[n].clone();q.color.set(0xb4b4b4);a.traverse(o=>{if(o.isMesh){o.castShadow=false;if(o.material===KM[n])o.material=q}});enMain.clear();enMain.add(a)};
 if(KP[f])poser(f);else{enMain.clear();chargerArme(id).then(()=>poser(f),()=>poser('arme'))}}
prendreArme('')
const muzzle=new THREE.PointLight(0xffc070,0,6,2);muzzle.position.set(0,.02,-.66);gun.add(muzzle);
const flashSprite=new THREE.Mesh(new THREE.PlaneGeometry(.36,.36),new THREE.MeshBasicMaterial({color:new THREE.Color(2.6,1.5,.55),map:flammeDeBouche(THREE),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));flashSprite.position.set(0,.011,-.6);gun.add(flashSprite);
gun.traverse(o=>{if(o.isMesh)o.castShadow=false});
/* -------- poussière : fine, partout, et qui s'allume dans le faisceau de la lampe --------
   Tout se calcule dans le shader (dérive, retour autour du joueur) : rien à mettre à jour côté JS. */
const dustN=2400,dustG=new THREE.BufferGeometry(),dp=new Float32Array(dustN*3),dr=new Float32Array(dustN);
for(let i=0;i<dustN;i++){dp[i*3]=(Math.random()-.5)*14;dp[i*3+1]=Math.random()*HT;dp[i*3+2]=(Math.random()-.5)*14;dr[i]=Math.random()}
dustG.setAttribute('position',new THREE.BufferAttribute(dp,3));dustG.setAttribute('rnd',new THREE.BufferAttribute(dr,1));
const dustMat=new THREE.ShaderMaterial({uniforms:{uT:{value:0},uCam:{value:new THREE.Vector3()},uLamp:{value:1},uPx:{value:1},uAir:{value:new THREE.Vector3(1,.92,.8)},uChute:{value:.03},uPres:{value:.03}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`attribute float rnd;uniform float uT,uLamp,uPx,uChute,uPres;uniform vec3 uCam;varying float vA;
  void main(){vec3 p=position;p.y=mod(p.y+uT*uChute*(.5+rnd),${HT.toFixed(1)});p.x+=sin(uT*.3+rnd*40.)*.18;p.z+=cos(uT*.23+rnd*30.)*.18;
   p.xz=uCam.xz+mod(p.xz-uCam.xz+7.,14.)-7.;
   vec4 mv=viewMatrix*vec4(p,1.);float dist=-mv.z;float c=dot(normalize(mv.xyz),vec3(-.04,-.02,-.999));
   float beam=smoothstep(.885,.985,c)*smoothstep(12.,.6,dist)*uLamp;
   vA=uPres+beam*1.2;gl_PointSize=uPx*(1.+rnd*1.4)*(1.+beam*1.2)*2.2/max(dist,.25);gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`uniform vec3 uAir;varying float vA;void main(){float a=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(uAir*a*vA,1.);}`});
const dust=new THREE.Points(dustG,dustMat);dust.frustumCulled=false;scene.add(dust);
/* -------- V3 : étincelles, ichor, débris : une seule réserve de particules, rien de créé en jeu -------- */
const PN=700,pPos=new Float32Array(PN*3),pCol=new Float32Array(PN*3),pBase=new Float32Array(PN*3),pVel=new Float32Array(PN*3),pLife=new Float32Array(PN),pMax=new Float32Array(PN),pGrav=new Float32Array(PN),pDrag=new Float32Array(PN);
for(let i=0;i<PN;i++)pPos[i*3+1]=-50;
const eclatsT=creerTraits(THREE,pPos,pVel,pCol);scene.add(eclatsT.objet);
const ichor=creerEclaboussures(THREE);scene.add(ichor.objet);
let pNext=0,pLive=0;const _pc=new THREE.Color();
function emit(x,y,z,n,col,spd,life,grav=-6,drag=1.5,vx=0,vy=0,vz=0){_pc.set(col);for(let k=0;k<n;k++){const i=pNext,j=i*3;pNext=(pNext+1)%PN;
  pPos[j]=x;pPos[j+1]=y;pPos[j+2]=z;const a=Math.random()*6.283,u=Math.random()*2-1,r=Math.sqrt(1-u*u),s=spd*(.3+Math.random()*.7);
  pVel[j]=vx+Math.cos(a)*r*s;pVel[j+1]=vy+u*s;pVel[j+2]=vz+Math.sin(a)*r*s;pLife[i]=pMax[i]=life*(.5+Math.random()*.5);pGrav[i]=grav;pDrag[i]=drag;
  pBase[j]=_pc.r;pBase[j+1]=_pc.g;pBase[j+2]=_pc.b}pLive=1}
function partTick(dt){if(!pLive)return;let any=0;for(let i=0;i<PN;i++){if(pLife[i]<=0)continue;pLife[i]-=dt;const j=i*3;if(pLife[i]<=0){pPos[j+1]=-50;pCol[j]=pCol[j+1]=pCol[j+2]=0;continue}any=1;
  const dg=Math.max(0,1-pDrag[i]*dt);pVel[j]*=dg;pVel[j+1]=pVel[j+1]*dg+pGrav[i]*dt;pVel[j+2]*=dg;pPos[j]+=pVel[j]*dt;pPos[j+1]+=pVel[j+1]*dt;pPos[j+2]+=pVel[j+2]*dt;
  if(pPos[j+1]<.01){pPos[j+1]=.01;pVel[j+1]*=-.3;pVel[j]*=.6;pVel[j+2]*=.6}const k=pLife[i]/pMax[i];pCol[j]=pBase[j]*k;pCol[j+1]=pBase[j+1]*k;pCol[j+2]=pBase[j+2]*k}
  eclatsT.changer();if(!any)pLive=0}
/* -------- V3 : traçantes réutilisées, fusée lancée, arcs de la grille, souffle de la purge -------- */
const trPool=[];let trN=0;for(let i=0;i<4;i++){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
  const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:0xffd08a,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));l.frustumCulled=false;scene.add(l);trPool.push({tl:l,a:0})}
const flareS=new THREE.Sprite(new THREE.SpriteMaterial({map:T.glow,color:0xfff0d0,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,opacity:0}));scene.add(flareS);
const FL={t:-1,from:new THREE.Vector3(),to:new THREE.Vector3()},PURGE={t:0},tmpF=new THREE.Vector3();
const BN=7,BS=9,bPos=new Float32Array(BN*BS*2*3),bG=new THREE.BufferGeometry();bG.setAttribute('position',new THREE.BufferAttribute(bPos,3));
const bolts=new THREE.LineSegments(bG,new THREE.LineBasicMaterial({color:0xa8e4ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));bolts.frustumCulled=false;scene.add(bolts);
  function boltGen(targets, B) {
    let o = 0;
    for (let b = 0; b < BN; b++) {
      let x = B.x0 + Math.random() * (B.x1 - B.x0), z = B.z0 + Math.random() * (B.z1 - B.z0), y = 0.02; const tg = targets.length && b % 2 === 0 ? targets[b / 2 % targets.length] : null;
      const ex = tg ? tg.pos.x : x + (Math.random() - 0.5) * 3, ez = tg ? tg.pos.z : z + (Math.random() - 0.5) * 3;
      for (let s = 0; s < BS; s++) {
        const k = (s + 1) / BS, nx = x + (ex - x) / (BS - s) + (Math.random() - 0.5) * 0.35, nz = z + (ez - z) / (BS - s) + (Math.random() - 0.5) * 0.35, ny = Math.sin(k * Math.PI) * (tg ? 0.9 : 0.45) + 0.02 + Math.random() * 0.1;
        bPos[o++] = x; bPos[o++] = y; bPos[o++] = z; bPos[o++] = nx; bPos[o++] = ny; bPos[o++] = nz; x = nx; y = ny; z = nz;
      }
    }
    bG.attributes.position.needsUpdate = true;
  }
  const flareL = new THREE.PointLight(0xfff4d0, 0, 16, 1.2); scene.add(flareL);
function throwFlare(loin=1.4){FL.t=0;FL.loin=loin;FL.from.set(camera.position.x,1.35,camera.position.z);FL.to.set(S.pos.x-Math.sin(S.yaw)*loin,.07,S.pos.z-Math.cos(S.yaw)*loin);flash(loin>2?.45:.9,0xfff0d8)}
function fxTick(dt,t){
  for(const tr of trPool)if(tr.a>0){tr.a-=dt*6;tr.tl.material.opacity=Math.max(0,tr.a)}
  if(FL.t>=0){FL.t+=dt;const k=Math.min(1,FL.t/.45);flareS.position.lerpVectors(FL.from,FL.to,k);flareS.position.y+=Math.sin(k*Math.PI)*.5;
    flareL.position.copy(flareS.position);flareL.position.y+=.25;flareL.distance=1+15*k*k; /* elle prend en vol : l'arme et la main ne blanchissent plus */const I=flareL.intensity/90;flareS.material.opacity=Math.min(1,I*1.6);flareS.scale.setScalar(.25+I*.6*(.8+Math.random()*.4));
    if(I>.06&&Math.random()<.8)emit(flareS.position.x,flareS.position.y,flareS.position.z,2,0xffd8a0,1.4,.45,-4,1);if(I<.01){FL.t=-1;flareS.material.opacity=0}}
  if(PURGE.t>0){PURGE.t-=dt;S.shake=Math.max(S.shake,.18);for(let k=0;k<5;k++)emit(PURGE.b.x0+Math.random()*(PURGE.b.x1-PURGE.b.x0),.1+Math.random()*2.6,PURGE.b.z0+Math.random()*(PURGE.b.z1-PURGE.b.z0),1,k%2?0x8a8070:0xc08a50,.6,.9,0,.2,0,0,-9-Math.random()*6)}
  partTick(dt);ichor.avancer(dt)}
  let buzzT = 0, fzV = 0;

  // --- Objets animés ou à écran -------------------------------------------------------------
  const props = {
    console(emissiveMap, jeter) {
      const g = kit('console'), sm = jeter(new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap, emissiveIntensity: 1.1 }));
      const s = mesh(ecranGeo, sm, 0, 1.08, 0.045, g); s.rotation.x = -0.5; s.castShadow = false; g.userData.screen = sm; return g;
    },
    cryo(jeter) {
      const g = kit('cryo'), gl = new THREE.Mesh(cryoGeo, M.glass); gl.position.set(0, 1.2, 0); g.add(gl);
      const sm = jeter(new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: jeter(screenTex(['CAISSON 4', 'OCCUPANT : ---', 'OUVERT DE', 'L\'INTÉRIEUR'], '#7fd6e0', '#03090b')) }));
      const e = mesh(etiquetteGeo, sm, 0, 0.53, 0.757, g); e.rotation.x = -0.175; e.castShadow = false;
      const n = mesh(anneauGeo, anneauMat, 0, 2.03, 0, g); n.castShadow = false; return g;
    },
    generateur(jeter) { const g = kit('generateur'), rm = jeter(KM.neon.clone()); rm.emissive.set(0x331100); rm.emissiveIntensity = 1; g.traverse((o) => { if (o.material === KM.neon) o.material = rm; }); g.userData.rings = rm; return g; },
    moniteur(anim, jeter) {
      const g = kit('moniteur'), [c, x] = cv(256, 128), t = jeter(new THREE.CanvasTexture(c)); let ph = 0;
      mesh(moniteurGeo, jeter(new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.2 })), 0, 1.4, 0.034, g).castShadow = false;
      anim.push((tt, dt) => { if (g.position.distanceTo(camera.position) > 14) return; ph += dt; x.fillStyle = 'rgba(0,8,4,.25)'; x.fillRect(0, 0, 256, 128); const X0 = (ph * 90) % 256, k = (ph * 52 / 60) % 1, y = 64 - (k < 0.05 ? Math.sin(k / 0.05 * Math.PI) * 50 : k < 0.08 ? -18 : 0); x.fillStyle = '#000'; x.fillRect(X0, 0, 12, 128); x.fillStyle = '#7fffa8'; x.fillRect(X0, y, 3, 3); t.needsUpdate = true; });
      return g;
    },
  };
  const ecranGeo = new THREE.PlaneGeometry(0.85, 0.53), etiquetteGeo = new THREE.PlaneGeometry(0.5, 0.32), moniteurGeo = new THREE.PlaneGeometry(0.6, 0.33);
  const cryoGeo = new THREE.CylinderGeometry(0.6, 0.6, 1.74, 8, 1, true, Math.PI / 8), anneauGeo = new THREE.TorusGeometry(0.44, 0.02, 4, 8).rotateX(Math.PI / 2), anneauMat = new THREE.MeshBasicMaterial({ color: 0xbfe8ff });

  // --- Sons : sur les bus du jeu (volumes et coupure des Options) ------------------------------
  let heartT = 0;
// Bruitages : ceux du jeu (data/sons.js). ou(v) les place à gauche ou à droite du regard.
  function ou(v) { if (!v) return {}; const dx = v.x - S.pos.x, dz = v.z - S.pos.z, d = Math.hypot(dx, dz) || 1; return { pan: Math.max(-0.85, Math.min(0.85, (dx * Math.cos(S.yaw) - dz * Math.sin(S.yaw)) / d)), volume: Math.max(0.3, 1.15 - d * 0.06), etouffe: cloison(v, d) }; }
  // Entre ce point et nous : rien, un coin de couloir, ou une porte fermée.
  function cloison(v, d) { if (!monde || d < 1.4) return 0; const x = Math.round(v.x / CELL), z = Math.round(v.z / CELL); return !monde.atteint.has(`${x},${z}`) ? 0.82 : lab(x, z) !== lab(S.x, S.z) ? 0.38 : Math.min(0.2, d * 0.015); }
  // Les petits bruits de la salle, et ce qui bouge derrière les portes.
  let salleT = 5; const unDe = (l) => l[Math.floor(Math.random() * l.length)]; // pas alea() : le son ne change pas la partie
  function bruitsDeSalle(dt) {
    if (CB.on || S.parle || (salleT -= dt) > 0) return; salleT = AMBIANCE.salle[0] + Math.random() * (AMBIANCE.salle[1] - AMBIANCE.salle[0]);
    const cache = N.habite ? [] : MOBS.filter((m) => m.state === 'dort' && !monde.atteint.has(`${m.x},${m.z}`) && Math.hypot(m.pos.x - S.pos.x, m.pos.z - S.pos.z) < 11);
    if (cache.length && Math.random() < 0.55) { const m = unDe(cache), w = ou(m.pos); for (const [n, h, v, t] of DERRIERE[m.type]) jouerSon(n, { ...w, hauteur: h, volume: w.volume * v, retard: t }); return; }
    // Six fois sur dix, c'est l'histoire de l'épave qu'on entend : la glace qui travaille, des douilles qui roulent…
    const propres = DESTINS[N.destin].bruits, a = Math.random() * 6.28, [n, h, v, coups = [0]] = unDe(N.habite ? VIE_A_BORD : propres && Math.random() < 0.6 ? propres : (SALLES[N.zones[S.zone].t] || SALLES.c).bruits), loin = 0.45 + Math.random() * 0.35;
    for (const retard of coups) jouerSon(n, { pan: Math.cos(a) * 0.8, volume: v * (retard ? 0.6 + Math.random() * 0.4 : 1), hauteur: h + (retard ? Math.random() * 2 - 1 : 0), etouffe: loin, retard });
  }
  const SFX = {
    step: () => jouerSon('pas'), pasMob: (v) => jouerSon('pas-creature', ou(v)), bump: () => jouerSon('heurt'), turn: () => {}, lampe: () => jouerSon('lampe'), blip: () => jouerSon('survol'),
    shot: () => { jouerSon('tir-pied'); SFX.queue(); },
    // Le tir ne sonne pas pareil dans un placard et dans une cale : la salle répond, puis la douille retombe.
    queue: (h = 0) => { const k = SALLES[N.zones[S.zone]?.t]?.retour ?? 1; jouerSon('tir-queue', { volume: Math.max(0.15, (k - 0.35) * 0.62), hauteur: h - (k - 1) * 2, retard: 0.015 }); jouerSon('douille', { pan: 0.25 + Math.random() * 0.4, retard: 0.34 + Math.random() * 0.2 }); }, crack: () => jouerSon('fissure'), hit: (v) => jouerSon('porte-coup', ou(v)),
    screech: (v) => jouerSon('rj-eveil', ou(v)), groan: (v) => jouerSon('cc-eveil', ou(v)), voix: (m, moment) => jouerSon(`${VOIX[m.type]}-${moment}`, ou(m.pos)), reveil: (v) => jouerSon('sentinelle-reveil', ou(v)),
    door: () => jouerSon('porte'), caisse: () => jouerSon('caisse'), scan: () => jouerSon('sonde'), pick: () => jouerSon('ramasse'), power: () => jouerSon('courant'), radio: () => jouerSon('radio'),
    heart: () => jouerSon('coeur'), buzz: () => jouerSon('neon'), alarm: () => jouerSon('alarme'), purge: () => jouerSon('purge'), fusee: () => jouerSon('fusee-main'), touche: () => jouerSon('impact-ennemi', { hauteur: -2 }),
  };
  const VOIX = { rejeton: 'rj', carcasse: 'cc', sentinelle: 'sn' }; // une voix par espèce (data/sons.js)
  const buzz0 = SFX.buzz; SFX.buzz = () => { if (buzzT <= 0) { buzz0(); buzzT = 1.2; } };

  // --- État de l'abordage ----------------------------------------------------------------------
  let N = null, R = null, ab = null, cmd = null, stats = null, monde = null, epave = null, alea = null;
  let HOT = [], MOBS = [], blockers = [], DOORS = {}, courant = false, jeton = 0;
  let lab = () => '.';
  const L = { w: 0, h: 0, x: 0, y: 0 }; // zone d'affichage
  const S = {};
  const X = { THREE, patine, M, T, G, KP, KM, kit, mesh, props, screenTex, decalTex, starMat, mergeGeometries, emit, SFX, S, gicle: (x, y, z) => { const p = new THREE.Vector3(x, y, z), d = camera.getWorldDirection(new THREE.Vector3()); ichor.gicler(p.addScaledVector(d, -0.25), 0.8 * Math.min(1, Math.max(0.3, camera.position.distanceTo(p) / 3.2)), d); } };
  const creatures = X.creatures = creerCreatures(X);
  const CB = { on: false, round: 0, pa: 0, plan: [], fermees: new Set(), aveugles: new Set(), phase: '', mode: null, hover: null, hk: null, hc: null, resiste: {}, mobs: [], heros: [0, 0] };
  const zoneDe = (id) => N.zones[id];
  // Attentes : abandonnées si l'épave est quittée entre-temps.
  const plusTard = (fn, ms) => { const j = jeton; setTimeout(() => { if (j === jeton && ab) fn(); }, ms); };
  const wait = (ms) => new Promise((r) => { plusTard(r, ms); });
  // Le temps figé (tour par tour) bloque tout ; en direct, on marche, on vise et on fouille en plein combat.
  const fige = () => CB.on && !CB.direct;
  const gele = () => Boolean(S.doc || S.dead || S.fini || (CB.on && CB.phase === 'plan'));

const RQ=[];let RC=null,rTyped=0,rWait=0;
// Pendant un combat, la radio ne garde que ce qui le concerne ; le reste attend qu'il soit fini (et ce qui le concernait se tait).
function say(who,text,choices){const m={who,text,choices,combat:Boolean(CB.direct)};if(m.combat){if(RC&&!RC.combat){RQ.unshift(RC);RC=null}RQ.unshift(m)}else RQ.push(m);if(!RC)nextRadio()}
function nextRadio(){do RC=RQ.shift()||null;while(RC?.combat&&!CB.direct);const r=$('radio');if(!RC){r.style.display='none';return}
  r.style.display=CB.direct&&!RC.combat?'none':'block';r.className='pe '+(RC.who===K?'k':RC.who.startsWith('???')||RC.who.includes('YS0')?'x':'');r.querySelector('.who').textContent=RC.who;r.querySelector('.txt').textContent='';r.querySelector('.ch').innerHTML='';r.querySelector('.more').textContent='';rTyped=0;rWait=0;if(RC.who!==K)SFX.radio()}
function radioTick(dt){if(!RC)return;const tait=fige()||(CB.direct&&(!RC.combat||direct.conseille));$('radio').style.display=tait?'none':'block';if(tait)return;const tx=RC.text;if(rTyped<tx.length){const prev=Math.floor(rTyped);rTyped=Math.min(tx.length,rTyped+dt*46);const n=Math.floor(rTyped);$('radio').querySelector('.txt').textContent=tx.slice(0,n);if(n>prev&&n%3===0&&RC.who!==K)SFX.blip();
    if(n===tx.length)radioDone();return}
  if(RC.choices)return;rWait+=dt;if(rWait>Math.max(3,tx.length*.05))nextRadio()}
function radioDone(){const r=$('radio');r.querySelector('.txt').textContent=RC.text;if(RC.choices){const ch=r.querySelector('.ch');ch.innerHTML='';RC.choices.forEach(([t,fn])=>{const b=document.createElement('button');b.textContent=t;b.onclick=e=>{e.stopPropagation();const f=fn;RC.choices=null;nextRadio();f&&f()};ch.appendChild(b)})}
  else r.querySelector('.more').textContent=doigt?DOIGT.mots.passer:'clic pour passer'}
$('radio').addEventListener('click',()=>{if(!RC)return;if(rTyped<RC.text.length){rTyped=RC.text.length;radioDone()}else if(!RC.choices)nextRadio()});
  const ONCE = (k, fn) => { if (S.flags[k]) return; S.flags[k] = 1; fn(); };
  const auHasard = (l) => l[Math.floor(alea() * l.length)];

  // --- Interface -----------------------------------------------------------------------------
  function openDoc(t, m, ps) { S.doc = true; $('dt').textContent = t; $('dm').textContent = m; $('dx').replaceChildren(...ps.map((p) => { const e = document.createElement('p'); e.textContent = p; return e; })); $('docov').classList.add('on'); $('dclose').focus(); SFX.blip(); }
  // H : toutes les touches, lisibles, sur un panneau qui arrête le temps.
  function touches() {
    if (S.doc) { closeDoc(); return; } if (S.dead || S.fini) return;
    const l = document.createElement('dl'); l.className = 'touches'; for (const [k, quoi] of N.habite ? N.habite.touches || TQ.touches : direct.actif ? TD.touches : TV.touches) { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = quoi; l.append(a, b); }
    openDoc(TV.aideTitre, TV.aideNote, []); $('dx').replaceChildren(l); tenues.clear(); direct.lacher();
  }
  function closeDoc() { if (!S.doc) return; $('docov').classList.remove('on'); S.doc = false; $('app').focus({ preventScroll: true }); }
  $('dclose').onclick = closeDoc;
  let toastT = 0; function toast(t) { const e = $('toast'); e.textContent = t; e.style.opacity = 1; toastT = 2.8; }
  const compte = { f: '', l: '', 1: '', 2: '' };
  function updInv() { for (const [i, v] of [[1, cmd.stimpaks()], [2, cmd.batteries()], ['f', S.fusees], ['l', S.leurres]]) if (compte[i] !== v) { compte[i] = v; $(`n${i}`).textContent = v; } }
  // L'objectif se montre quand il change, puis laisse la place ; il revient si on ne fait rien un moment.
  let objT = 0, calmeT = 0; function direObj(t) { const e = $('obj'); if (e.textContent === t && objT > 0) return; e.textContent = t; objT = 10; e.style.opacity = 1; }
  function objTick(dt) { calmeT = S.marche > 0.1 || S.mt < 1 ? 0 : calmeT + dt; if (calmeT > 12 && objT <= 0) { objT = 6; $('obj').style.opacity = 1; calmeT = 0; } if (objT > 0) { objT -= dt; if (objT <= 0) $('obj').style.opacity = 0; } }
  function setObj() {
    if (N.habite) { direObj(N.habite.objectif ? N.habite.objectif : N.habite.station ? TQ.station.objectif : TQ.objectif); return; }
    const reste = HOT.some((h) => !h.done && !h.hidden && h.pose.objet) || (N.verrou && !courant);
    direObj(!reste ? TV.objectifFini : S.flags.verrou && N.verrou && !courant ? TV.objectifCourant.replace('{salle}', zoneDe(N.machines).nom) : TV.objectif);
  }
  function useItem(i) {
    if (gele() || fige()) return;
    if (i === 1 && cmd.stimpak()) { if (direct.actif) direct.sortir('stimpak'); repairCracks(); toast('Stimpak · la visière se referme'); }
    if (i === 2 && cmd.batterie()) { if (direct.actif) direct.sortir('batterie'); S.lamp = true; $('bLamp').classList.add('on'); toast('Batterie changée'); }
    updInv();
  }
  $('i1').onclick = () => useItem(1); $('i2').onclick = () => useItem(2);
  $('if').onclick = $('il').onclick = () => (direct.actif ? null : toast('S\'utilise pendant une embuscade'));
  $('bScan').onclick = () => scan(); $('bLamp').onclick = () => toggleLamp(); $('bExit').onclick = () => versSas(); $('bFin').onclick = () => { $('bFin').blur(); finTour(); };
  function toggleLamp() { if (gele()) return; if (!S.lamp && ab.heros.batterie <= 0) { toast('Batterie vide'); return; } S.lamp = !S.lamp; $('bLamp').classList.toggle('on', S.lamp); SFX.lampe(); }
/* compass */
{const L=['N','·','NE','·','E','·','SE','·','S','·','SO','·','O','·','NO','·'];let h='';for(let r=0;r<3;r++)L.forEach(l=>h+=l==='·'?'<i>·</i>':`<span>${l}</span>`);$('cstrip').innerHTML=h}
const ck=$('cracks'),cx=ck.getContext('2d');let cracks=[];
/* V3 : impact en toile d'araignée. Rayons qui s'amincissent, anneaux entre les rayons, éclats de verre
   autour du point d'impact, petits reflets ; chaque trait a une ombre et une arête claire (le verre réfracte). */
function addCrack(dirX){const sev=1+(100-visor())/90,bord=direct.actif,ox=bord?.5+(Math.abs(dirX)>.25?Math.sign(dirX):Math.random()<.5?-1:1)*(.29+Math.random()*.13):.5+dirX*.25+(Math.random()-.5)*.35,oy=bord?(Math.random()<.5?.14+Math.random()*.2:.66+Math.random()*.2):.3+Math.random()*.45; // en direct, le centre reste lisible
  if(bord)while(cracks.length>3)cracks.shift();
  const rays=[],rings=[],chips=[],glints=[],nr=7+Math.floor(Math.random()*5),ang=[];
  for(let i=0;i<nr;i++)ang.push(i/nr*Math.PI*2+(Math.random()-.5)*.5);
  for(const a0 of ang){let a=a0,x=ox,y=oy;const len=(.05+Math.random()*.17)*sev,pts=[[x,y]],seg=10;
    for(let s=0;s<seg;s++){a+=(Math.random()-.5)*.5;const st=len/seg*(.6+Math.random()*.8);x+=Math.cos(a)*st;y+=Math.sin(a)*st*1.6;pts.push([x,y]);
      if(s>1&&Math.random()<.28){const q=[[x,y]];let a2=a+(Math.random()<.5?-1:1)*(.5+Math.random()*.7),x2=x,y2=y;for(let k=0;k<4;k++){a2+=(Math.random()-.5)*.5;x2+=Math.cos(a2)*len/14;y2+=Math.sin(a2)*len/14*1.6;q.push([x2,y2])}rays.push({p:q,w:.55})}
      if(Math.random()<.16)glints.push([x,y])}
    rays.push({p:pts,w:1})}
  for(let ri=1;ri<=3;ri++){const rr=(.01+ri*.016*sev)*(.8+Math.random()*.4);let ring=[];
    for(let i=0;i<=nr;i++){const k=i%nr;if(Math.random()<.22){if(ring.length>1)rings.push(ring);ring=[];continue}const a=ang[k],q=rr*(.8+Math.random()*.4);ring.push([ox+Math.cos(a)*q,oy+Math.sin(a)*q*1.6])}
    if(ring.length>1)rings.push(ring)}
  for(let i=0;i<16;i++){const a=Math.random()*Math.PI*2,d=Math.random()*.02,s=.003+Math.random()*.007,px=ox+Math.cos(a)*d,py=oy+Math.sin(a)*d*1.6,tri=[];
    for(let k=0;k<3;k++){const b=a+k*2.1+(Math.random()-.5);tri.push([px+Math.cos(b)*s,py+Math.sin(b)*s*1.6])}chips.push({tri,l:.15+Math.random()*.35})}
  cracks.push({rays,rings,chips,glints,o:[ox,oy]});drawCracks()}
function repairCracks(){const k=Math.max(1,Math.ceil(cracks.length*.45));cracks.splice(0,k);drawCracks()}
function drawCracks(){const dpr=Math.min(devicePixelRatio,2),w=ck.width=L.w*dpr,h=ck.height=L.h*dpr;cx.clearRect(0,0,w,h);cx.lineCap='round';cx.lineJoin='round';
  const line=(pts,lw,col,off)=>{cx.strokeStyle=col;for(let i=1;i<pts.length;i++){cx.lineWidth=Math.max(.4,lw*(1-i/pts.length*.75))*dpr;cx.beginPath();cx.moveTo(pts[i-1][0]*w+off,pts[i-1][1]*h+off);cx.lineTo(pts[i][0]*w+off,pts[i][1]*h+off);cx.stroke()}};
  for(const c of cracks){const X=c.o[0]*w,Y=c.o[1]*h,R=w*.065;
    const g=cx.createRadialGradient(X,Y,0,X,Y,R);g.addColorStop(0,'rgba(235,240,245,.34)');g.addColorStop(.3,'rgba(220,228,235,.1)');g.addColorStop(1,'rgba(220,228,235,0)');cx.fillStyle=g;cx.fillRect(X-R,Y-R,R*2,R*2);
    const all=c.rays.concat(c.rings.map(p=>({p,w:.7})));
    for(const L of all)line(L.p,2.6*L.w,'rgba(0,0,0,.5)',1.3*dpr);
    for(const L of all)line(L.p,1.25*L.w,'rgba(225,232,240,.72)',0);
    for(const L of all)line(L.p,.55*L.w,'rgba(255,255,255,.6)',-.8*dpr);
    for(const ch of c.chips){cx.beginPath();ch.tri.forEach(([x,y],i)=>i?cx.lineTo(x*w,y*h):cx.moveTo(x*w,y*h));cx.closePath();cx.fillStyle=`rgba(240,246,250,${ch.l})`;cx.fill();cx.strokeStyle='rgba(255,255,255,.55)';cx.lineWidth=.6*dpr;cx.stroke()}
    cx.fillStyle='rgba(255,255,255,.75)';cx.beginPath();cx.arc(X,Y,2.4*dpr,0,7);cx.fill();
    for(const[x,y]of c.glints){const gx=x*w,gy=y*h,r=4*dpr;const gg=cx.createRadialGradient(gx,gy,0,gx,gy,r);gg.addColorStop(0,'rgba(255,255,255,.9)');gg.addColorStop(1,'rgba(255,255,255,0)');cx.fillStyle=gg;cx.fillRect(gx-r,gy-r,r*2,r*2);
      cx.fillStyle='rgba(255,255,255,.4)';cx.fillRect(gx-r*1.6,gy-.5*dpr,r*3.2,dpr);cx.fillRect(gx-.5*dpr,gy-r*1.6,dpr,r*3.2)}}}

  // --- Résonateur ------------------------------------------------------------------------------
const scanSph=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),new THREE.MeshBasicMaterial({color:0xffa040,transparent:true,opacity:0,side:THREE.BackSide,depthWrite:false,blending:THREE.AdditiveBlending}));scene.add(scanSph);let scanT=-1,scanPanelT=0;
  function reading(id) {
    const ms = MOBS.filter((m) => m.state !== 'mort' && m.zone === id), org = ms.filter((m) => m.type !== 'sentinelle'), z = zoneDe(id);
    if (org.length) {
      const lourd = org.some((m) => m.type === 'carcasse');
      return { k: 'orga', danger: true, t: 'Écho organique', d: `${ms.length > 1 ? `${ms.length} présences · ` : 'une présence · '}${lourd ? 'lourd, ça traîne quelque chose' : 'lent et régulier, ça dort'}` };
    }
    if (ms.length) return { k: 'meca', danger: true, t: 'Moteur en veille', d: 'un rotor tourne à vide · il attend quelque chose' };
    if (N.poses.some((p) => p.genre === 'drone' && lab(p.x, p.z) === id)) return { k: 'meca', t: 'Résonance mécanique', d: 'faible · un petit moteur tourne en rond' };
    if (z.t === 'I') return { k: 'humain', t: 'Signal médical', d: '52 battements par minute · trop régulier' };
    return { k: 'vide', t: 'Silence', d: 'rien ne respire' };
  }
  function scan() {
    if (gele() || CB.on || S.parle || N.habite) return;
    if (ab.heros.batterie < SONDE.cout) { toast('Batterie trop faible pour le résonateur'); return; }
    ab.main.user(SONDE.cout); SFX.scan(); scanT = 0;
    const res = [], muets = [], p = $('scanp');
    for (const id in monde.roomCells) { const d = Math.min(...monde.roomCells[id].map(([x, z]) => Math.hypot(x - S.x, z - S.z))); if (d <= SONDE.portee) { const r = reading(id); S.scanned[id] = r; if (r.k === 'vide') muets.push(zoneDe(id).nom); else res.push([zoneDe(id).nom, r, d]); } }
    res.sort((a, b) => (b[1].danger ? 1 : 0) - (a[1].danger ? 1 : 0) || a[2] - b[2]);
    const fiche = (classe, titre, detail, onde) => { const d = document.createElement('div'); d.className = `sr ${classe}`; d.innerHTML = '<b></b><span></span><canvas width="260" height="22"></canvas>'; d.querySelector('b').textContent = titre; d.querySelector('span').textContent = detail; wave(d.querySelector('canvas'), onde); return d; };
    const fiches = res.map(([nom, r]) => fiche(r.k + (r.danger ? ' danger' : ''), `${nom} · ${r.t}`, r.d, r.k));
    if (muets.length) fiches.push(fiche('vide', 'Silence', muets.join(', '), 'vide'));
    for (const h of HOT) if (h.hidden && h.secretCell && Math.hypot(h.secretCell[0] - S.x, h.secretCell[1] - S.z) <= SONDE.portee) { h.hidden = false; fiches.splice(res.filter(([, q]) => q.danger).length, 0, fiche('secret', `${zoneDe(h.zone).nom} · ${h.what}`, 'quelque chose est caché ici · va voir', 'meca')); toast('Ça sonne creux : une cache'); }
    p.replaceChildren(...fiches); p.style.display = 'block'; scanPanelT = 9;
    while (p.children.length > 1 && p.scrollHeight > p.clientHeight + 1) p.lastChild.remove(); // le danger d'abord, puis ce qui tient en entier
    setObj();
  }
function wave(c,k){const g=c.getContext('2d'),w=c.width,h=c.height;g.strokeStyle=k==='orga'?'#c3cf86':k==='meca'?'#6fd6e0':k==='humain'?'#ffcf8a':'#8a7f6c';g.lineWidth=1.5;g.beginPath();
  for(let x=0;x<w;x++){let y=h/2;if(k==='orga')y+=Math.sin(x*.09)*5*Math.sin(x*.013)+(Math.random()-.5)*5;if(k==='meca')y+=((x%26)<4?-7:0)+Math.sin(x*.6)*1.5;if(k==='humain'){const p=x%65;y+=p<3?-9:p<6?6:0}if(k==='vide')y+=(Math.random()-.5)*1.2;x?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}

  // --- Minicarte ---------------------------------------------------------------------------------
  const mc = $('map'), mg = mc.getContext('2d'); let MS = 36, MX = 10, MZ = 10;
  const ROOMCOL = { orga: '#c3cf86', meca: '#6fd6e0', humain: '#ffcf8a', vide: '#7a6e5c' };
  function cadrerCarte() { MS = Math.min(48, Math.floor(360 / Math.max(N.L, N.H))); MX = (380 - MS * N.L) / 2; MZ = (380 - MS * N.H) / 2; }
  // Le plan ne se redessine que s'il a changé ; à chaque passage, on ne pose dessus que l'onde et la flèche.
  const plan = document.createElement('canvas'); plan.width = plan.height = 380; const pg = plan.getContext('2d'); let clePlan = '';
  const fleche = document.createElement('canvas'); fleche.width = fleche.height = 48; { const f = fleche.getContext('2d'); f.translate(24, 24); f.fillStyle = '#fff3dc'; f.shadowColor = '#ffb347'; f.shadowBlur = 8; f.beginPath(); f.moveTo(0, -11); f.lineTo(8, 8); f.lineTo(0, 4); f.lineTo(-8, 8); f.fill(); }
  function drawMap() {
    let c = `${N.L},${N.H},${MS},${S.seenRooms.size},${S.visited.size}`; for (const k in S.scanned) c += k + S.scanned[k].k; for (const k in DOORS) if (DOORS[k].verrou) c += k; for (const h of HOT) c += h.done ? 1 : h.hidden ? 2 : 0;
    if (c !== clePlan) { clePlan = c; dessinerPlan(pg); }
    mg.clearRect(0, 0, 380, 380); mg.drawImage(plan, 0, 0); const px = MX + (S.pos.x / CELL + 0.5) * MS, pz = MZ + (S.pos.z / CELL + 0.5) * MS;
    if (scanT >= 0 && scanT < 1) { mg.strokeStyle = `rgba(255,179,71,${1 - scanT})`; mg.lineWidth = 2; mg.beginPath(); mg.arc(px, pz, scanT * 3.2 * MS, 0, 7); mg.stroke(); }
    mg.save(); mg.translate(px, pz); mg.rotate(-S.yaw); mg.drawImage(fleche, -24, -24); mg.restore();
  }
function dessinerPlan(mg){mg.clearRect(0,0,380,380);
  for(let z=0;z<N.H;z++)for(let x=0;x<N.L;x++){const id=lab(x,z),L=id;if(L==='.')continue;const seen=S.seenRooms.has(L),vis=S.visited.has(x+','+z),sc=S.scanned[L];if(!seen&&!sc)continue;
    const X=MX+x*MS,Z=MZ+z*MS;mg.fillStyle=seen?(vis?'rgba(255,179,71,.28)':'rgba(255,179,71,.12)'):'rgba(0,0,0,0)';mg.fillRect(X+1,Z+1,MS-2,MS-2);
    if(sc){mg.strokeStyle=ROOMCOL[sc.k];mg.lineWidth=seen?1:2;mg.setLineDash(seen?[]:[4,3]);mg.strokeRect(X+3,Z+3,MS-6,MS-6);mg.setLineDash([])}
    mg.strokeStyle='rgba(255,179,71,.75)';mg.lineWidth=2;
    for(let d=0;d<4;d++){const[dx,dz]=DIRS[d];const e=R.arete(x,z,x+dx,z+dz);if(e==='ouvert'||!seen)continue;const seg=[[X,Z,X+MS,Z],[X+MS,Z,X+MS,Z+MS],[X,Z+MS,X+MS,Z+MS],[X,Z,X,Z+MS]][d];
      if(e==='porte'){const D=DOORS[cleArete(x,z,x+dx,z+dz)];mg.strokeStyle=D.verrou?'#ff4a3a':'rgba(255,179,71,.75)';const mx=(seg[0]+seg[2])/2,my=(seg[1]+seg[3])/2,hx=(seg[2]-seg[0])*.3,hy=(seg[3]-seg[1])*.3;
        mg.beginPath();mg.moveTo(seg[0],seg[1]);mg.lineTo(mx-hx,my-hy);mg.moveTo(mx+hx,my+hy);mg.lineTo(seg[2],seg[3]);mg.stroke();if(D.verrou){mg.beginPath();mg.moveTo(mx-hx,my-hy);mg.lineTo(mx+hx,my+hy);mg.setLineDash([3,3]);mg.stroke();mg.setLineDash([])}mg.strokeStyle='rgba(255,179,71,.75)'}
      else{mg.beginPath();mg.moveTo(seg[0],seg[1]);mg.lineTo(seg[2],seg[3]);mg.stroke()}}}
  for(const L in S.scanned){if(S.seenRooms.has(L)&&S.scanned[L].k==='vide')continue;const cs=monde.roomCells[L],c=cs.reduce((a,v)=>[a[0]+v[0]/cs.length,a[1]+v[1]/cs.length],[0,0]);
    mg.fillStyle=ROOMCOL[S.scanned[L].k];mg.font='bold 22px "Barlow Semi Condensed",sans-serif';mg.textAlign='center';mg.textBaseline='middle';mg.fillText(S.scanned[L].k==='orga'?'≋':S.scanned[L].k==='meca'?'⚙':S.scanned[L].k==='humain'?'♥':'·',MX+c[0]*MS+MS/2,MZ+c[1]*MS+MS/2)}
  for(const h of HOT){if(h.done||h.hidden||!S.seenRooms.has(lab(...h.cell)))continue;mg.fillStyle='rgba(255,207,138,.9)';const p=h.o.position;mg.fillRect(MX+(p.x/CELL+.5)*MS-2,MZ+(p.z/CELL+.5)*MS-2,4,4)}
  for(const h of HOT){if(!h.secretCell||h.hidden||h.done)continue;mg.fillStyle='#6fd6e0';mg.font='bold 22px "Barlow Semi Condensed",sans-serif';mg.textAlign='center';mg.textBaseline='middle';mg.fillText('?',MX+h.secretCell[0]*MS+MS/2,MZ+h.secretCell[1]*MS+MS/2)}}
  mc.addEventListener('click', (e) => {
    if (gele() || CB.on) return;
    const r = mc.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width * 380 - MX) / MS), z = Math.floor(((e.clientY - r.top) / r.height * 380 - MZ) / MS), id = lab(x, z);
    if (id === '.' || (!S.seenRooms.has(id) && !S.scanned[id])) { toast('Zone inconnue'); return; }
    allerCase(x, z);
  });
  function allerCase(x, z) { const p = R.chemin(S.x, S.z, x, z); if (!p) { toast('Aucun chemin ouvert'); return false; } S.path = p.slice(1); toast(`Trajet : ${zoneDe(lab(x, z)).nom}`); return true; }

  // --- Déplacement ---------------------------------------------------------------------------------
  const busy = () => S.mt < 1;
  function tryStep(back) {
    if (gele() || busy() || CB.on) return false;
    const d = back ? (S.dir + 2) % 4 : S.dir, [dx, dz] = DIRS[d], nx = S.x + dx, nz = S.z + dz, e = R.arete(S.x, S.z, nx, nz);
    if (e === 'mur') { SFX.bump(); S.shake = 0.15; return false; }
    if (e === 'porte' && DOORS[cleArete(S.x, S.z, nx, nz)].verrou) {
      SFX.alarm(); toast('Porte verrouillée · pas de courant');
      ONCE('verrou', () => { say(K, `Plus de jus dans cette porte. Le disjoncteur doit être quelque part : ${zoneDe(N.machines).nom.toLowerCase()}.`); setObj(); });
      return false;
    }
    S.from = S.pos.clone(); S.to = W2(nx, nz); S.mt = 0; S.x = nx; S.z = nz; SFX.step(); return true;
  }
  // Marche libre : le regard tourne de n'importe quel angle ; les pas d'une case à l'autre (trajet de
  // la carte, boutons tactiles) repartent du cap droit le plus proche.
  const quart = (y) => Math.round(y / (Math.PI / 2)) * (Math.PI / 2);
  function cap() { S.dir = ((Math.round(-S.yawT / (Math.PI / 2)) % 4) + 4) % 4; }
  function redresser() { const q = quart(S.yawT); if (Math.abs(q - S.yawT) > 0.001) { S.yawT = q; cap(); } }
  function turn(s) { if (gele() || CB.on) return; redresser(); S.dir = (S.dir + (s > 0 ? 1 : 3)) % 4; S.yawT += s > 0 ? -Math.PI / 2 : Math.PI / 2; SFX.turn(); }
  function arrive() {
    const id = lab(S.x, S.z), neuve = !S.seenRooms.has(id);
    S.visited.add(`${S.x},${S.z}`); S.seenRooms.add(id);
    ab.main.arriver(N.segDe(S.x, S.z));
    if (id !== S.zone) { S.zone = id; sons.salle(SALLES[zoneDe(id).t]?.retour); $('room').textContent = zoneDe(id).nom; }
    if (neuve && !N.habite && zoneDe(id).t !== 'S' && !S.flags[`t${zoneDe(id).t}`]) { S.flags[`t${zoneDe(id).t}`] = 1; if (!CB.on) say(K, auHasard(DESTINS[N.destin].salles?.[zoneDe(id).t] || TV.salles[zoneDe(id).t])); }
    cmd.changement();
    if (S.sortie && id === 'S') { S.sortie = false; quitter(); return; }
    if (!CB.on) ambushCheck(id);
  }
function followPath(){if(S.parle||!S.path.length||busy()||gele()||CB.on)return;redresser();const[nx,nz]=S.path[0];const d=DIRS.findIndex(([dx,dz])=>dx===nx-S.x&&dz===nz-S.z);if(d<0){S.path=[];return}
  if(Math.abs(S.yaw-S.yawT)>.15)return;if(d!==S.dir){const diff=(d-S.dir+4)%4;turn(diff===3?-1:1);return}if(tryStep(false))S.path.shift();else S.path=[]}
  function versSas() {
    if (gele() || fige() || S.parle) return;
    if (CB.on && lab(S.x, S.z) !== 'S') { toast(TD.sas); return; }
    if (lab(S.x, S.z) !== 'S' && temps > tSortie) { tSortie = temps + 4; toast(N.habite ? N.habite.sortir || TQ.sortir : doigt ? DOIGT.mots.sortir : 'Quitter l\'épave avec ton butin ? Appuie encore sur X'); $('bExit').classList.add('sur'); plusTard(() => $('bExit').classList.remove('sur'), 4000); return; }
    quitter();
  }
  function quitter() { if (cmd.depart) { cmd.depart(); return; } S.fini = true; S.pasFinal = lab(S.x, S.z) === 'S' ? 0 : 1; $('app').classList.add('part'); SFX.door(); ab.main.arriver(epave.sas); ab.sortir(); }

  // --- Clavier : les touches de direction du jeu, les flèches, et R, L, 1, 2 ----------------------
  const FLECHES = { ArrowUp: 'f', ArrowDown: 'b', ArrowLeft: 'l', ArrowRight: 'r' };
  function direction(code) { return FLECHES[code] || { [entree.touche('haut')]: 'f', [entree.touche('bas')]: 'b', [entree.touche('gauche')]: 'l', [entree.touche('droite')]: 'r' }[code]; }
  window.addEventListener('keydown', (e) => {
    if (!ab || e.ctrlKey || e.metaKey || e.altKey || fenetreOuverte()) return;
    const c = e.code;
    if (S.parle) { if (dialogue.touche(c)) e.preventDefault(); return; }
    if (S.doc) { if (['Escape', 'Enter', 'Space', 'KeyH'].includes(c)) { e.preventDefault(); closeDoc(); } return; }
    if (c === 'KeyH' && !e.repeat) { e.preventDefault(); touches(); return; }
    if (direct.actif && direct.touche(c, true)) { e.preventDefault(); return; }
    if (fige()) {
      if (CB.phase !== 'plan') return;
      if (c === 'ArrowLeft' || c === 'ArrowRight') { e.preventDefault(); S.look = (S.look ?? S.yaw) + (c === 'ArrowLeft' ? 0.5 : -0.5); return; }
      if (e.repeat) return;
      const f = racine.activeElement; if (f?.tagName === 'BUTTON' && (c === 'Enter' || c === 'Space')) return; // le bouton choisi s'actionne
      if (c === 'Space' || c === 'Enter') { e.preventDefault(); finTour(); return; }
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(c)?.[1]; if (n) { e.preventDefault(); $('gestes').children[n - 1]?.click(); }
      return;
    }
    const a = direction(c);
    if (a) { e.preventDefault(); S.path = []; S.sortie = false; tenues.set(c, c === 'ArrowLeft' ? 'tl' : c === 'ArrowRight' ? 'tr' : a); return; }
    if (e.repeat) return;
    if (c === entree.touche('interagir')) $('bUse').click(); else if (c === 'KeyX') $('bExit').click(); else if (c === 'KeyR') scan(); else if (c === 'KeyL') toggleLamp(); else if (c === 'Digit1') useItem(1); else if (c === 'Digit2') useItem(2);
    else if (c === 'Space' && RC) { e.preventDefault(); $('radio').click(); }
  });
  window.addEventListener('keyup', (e) => { tenues.delete(e.code); direct.touche(e.code, false); });
  window.addEventListener('blur', () => { tenues.clear(); direct.lacher(); });
  let tSortie = -1;
  const bouger = (fn) => () => { S.path = []; S.sortie = false; fn(); };
  $('bF').onclick = bouger(() => { redresser(); tryStep(false); }); $('bB').onclick = bouger(() => { redresser(); tryStep(true); }); $('bL').onclick = bouger(() => turn(-1)); $('bR').onclick = bouger(() => turn(1));

  // --- Souris et visée --------------------------------------------------------------------------
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(0, 0); let mx = 0.5, my = 0.5;
  // Souris capturée (comme dans un jeu de tir) : elle tourne la tête sans jamais sortir de la fenêtre.
  // Échap la rend ; un clic la reprend. Refusée par le navigateur : la visée suit le curseur, comme avant.
  let doigt = false, prise = false, voulue = false, // doigt : commandes tactiles (src/tactile.js), le regard est libre sans souris
    refusee = !canvas.requestPointerLock || !matchMedia('(pointer: fine)').matches;
  const occupe = () => !ab || gele() || fige() || S.parle || fenetreOuverte();
  function prendre() {
    if (refusee || prise || occupe()) return;
    voulue = true;
    try { canvas.requestPointerLock()?.catch?.(() => { voulue = false; }); } catch { refusee = true; }
  }
  const rendre = () => { if (document.pointerLockElement) document.exitPointerLock(); };
  document.addEventListener('pointerlockchange', () => {
    if (doigt) return;
    prise = racine.pointerLockElement === canvas;
    if (prise) { mx = my = 0.5; mouse.set(0, 0); S.tang = camera.rotation.x; S.yaw = S.yawT = camera.rotation.y; cap(); } else if (!occupe()) { voulue = false; S.yawT = S.yaw; }
    $('app').classList.toggle('prise', prise);
  });
  document.addEventListener('mousemove', (e) => { if (!doigt) tourner(e.movementX, e.movementY); });
  function tourner(dx, dy) {
    if (!prise || occupe()) return;
    const borne = (v) => Math.max(-220, Math.min(220, v)); // certains pilotes envoient des sauts
    S.path = []; S.yawT -= borne(dx) * MARCHE.souris * direct.sens; S.yaw = S.yawT; cap();
    S.tang = Math.max(-MARCHE.haut, Math.min(MARCHE.haut, S.tang - borne(dy) * MARCHE.souris * direct.sens));
  }
  // Le menu, un document ou l'écran de combat ont besoin du curseur ; ensuite la souris est reprise.
  function suivreSouris() {
    if (document.pointerLockElement && occupe()) rendre();   // y compris celle prise au clic sur « Aborder »
    else if (!prise && voulue && !occupe()) prendre();
    const inv = !refusee && !prise && !voulue && !occupe(); if ($('prise').classList.contains('on') !== inv) $('prise').classList.toggle('on', inv);
  }
  const viserSouris = (e) => { if (prise) return; mx = (e.clientX - L.x) / L.w; my = (e.clientY - L.y) / L.h; mouse.set(mx * 2 - 1, -(my * 2 - 1)); };
  canvas.addEventListener('pointermove', viserSouris); canvas.addEventListener('pointerdown', viserSouris);
  const pickList = [], pickHits = [], occHits = [];
  function pick() {
    ray.setFromCamera(mouse, camera); ray.far = 12; pickList.length = 0;
    for (const b of blockers) pickList.push(b); for (const h of HOT) if (!h.hidden) pickList.push(h.o); if (!direct.actif) for (const m of MOBS) if (m.state !== 'mort') pickList.push(m.mk.g); // en direct, on vise avec l'arme : inutile de chercher la créature sous la souris
    pickHits.length = 0; const hit = ray.intersectObjects(pickList, true, pickHits)[0]; if (!hit) return null;
    const o = hit.object; if (o.userData.mob) return { mob: o.userData.mob, dist: hit.distance }; if (o.userData.hot) return { hot: HOT.find((h) => h.id === o.userData.hot), dist: hit.distance }; return null;
  }
  // En direct : clic gauche tire, clic droit vise. Le premier clic prend la souris.
  canvas.addEventListener('mousedown', (e) => { if (direct.actif && !occupe() && (prise || refusee)) { e.preventDefault(); $('app').focus({ preventScroll: true }); direct.souris(e.button, true); } });
  window.addEventListener('mouseup', (e) => direct.souris(e.button, false));
  canvas.addEventListener('contextmenu', (e) => { if (direct.actif) e.preventDefault(); });
  canvas.addEventListener('click', () => {
    if (direct.actif) { if (!occupe() && !prise && !refusee) prendre(); return; }
    if (CB.on) { if (CB.phase === 'plan' && !fenetreOuverte()) { const p = pick(); if (p?.mob?.state === 'combat') tirerSur(p.mob); } return; }
    if (occupe()) return;
    if (!prise && !refusee) { prendre(); return; }
    const p = pick(); if (!p) { if (prise && cible) $('bUse').click(); return; }
    if (p.mob) { if (p.mob.state === 'dort') startCombat('surprise', dormeurs(p.mob.zone)); return; }
    if (p.dist > 3.4) { toast('Trop loin · approche-toi'); return; }
    agir(p.hot);
  });
  const dormeurs = (zone) => MOBS.filter((m) => m.state === 'dort' && m.zone === zone);

  // Ce qu'on peut faire ici, sans viser : l'objet utile (ou la créature endormie) le plus proche
  // devant soi. Le regard s'incline vers lui et un bouton le propose (touche « Interagir »).
  let cible = null, tCible = 0, penche = 0;
  const utile = (h) => !h.hidden && !(h.done && ouvrable(h)) && !(h.done && ['grille', 'purge'].includes(h.pose.genre)) && (ouvrable(h) || ['sas', 'grille', 'purge', 'personne', 'borne'].includes(h.pose.genre));
  function visee(dt) {
    tCible -= dt;
    if (tCible <= 0) {
      tCible = 0.15; let mieux = null, score = 1e9; const fx = -Math.sin(camera.rotation.y), fz = -Math.cos(camera.rotation.y);
      const voir = (c, max, o) => {
        const dx = c.x - S.pos.x, dz = c.z - S.pos.z, d = Math.hypot(dx, dz); if (d > max || (dx * fx + dz * fz) < d * 0.5) return;
        const n = d * (1.6 - (dx * fx + dz * fz) / (d || 1)); if (n >= score) return;
        tmpD.set(dx, c.y - 1.62, dz); const l = tmpD.length(); ray.set(tmpC.set(S.pos.x, 1.62, S.pos.z), tmpD.normalize()); ray.far = l - 0.3; occHits.length = 0;
        if (ray.intersectObjects(blockers, false, occHits).length) return; score = n; mieux = o;
      };
      if (S.mt >= 1 && !fige() && !gele() && !S.parle) {
        const pris = CB.direct && direct.presse && S.munitions > direct.chargeur; // une créature sur les bras : on ne propose de fouiller qu'à court de balles
        for (const h of HOT) if (utile(h) && !(pris && ouvrable(h))) voir(hotCenter(h), 3.3, { h });
        if (!mieux && direct.actif) for (const k in DOORS) { const D = DOORS[k]; if (D.pl && !D.verrou && !D.casse) voir(tmpV.copy(D.mid).setY(1.4), 2.7, { d: k, ferme: D.shut }); }
        if (!mieux && !direct.actif) for (const m of MOBS) if (m.state === 'dort') voir(tmpV.copy(m.pos).setY(0.8), 7, { m });
      }
      const b = $('bUse'), cle = mieux ? (mieux.h ? mieux.h.id : mieux.d ? `${mieux.d}${mieux.ferme}` : `m${mieux.m.n}`) : '';
      if (b.dataset.c !== cle) {
        b.dataset.c = cle; b.classList.toggle('on', Boolean(mieux)); b.classList.toggle('mob', Boolean(mieux?.m));
        if (mieux) { const t = document.createElement('small'); t.textContent = entree.nomTouche?.('interagir') || 'E'; b.replaceChildren(mieux.h ? `${mieux.h.verb} · ${mieux.h.label}` : mieux.d ? TD.porte[mieux.ferme ? 'ouvrir' : 'fermer'] : `Frapper le premier · ${mieux.m.nom}`, t); }
      }
      cible = mieux;
    }
    let a = 0; if (cible?.h && refusee) { const c = hotCenter(cible.h); a = Math.max(-0.55, Math.min(0.15, Math.atan2(c.y - 1.62, Math.hypot(c.x - S.pos.x, c.z - S.pos.z)) * 0.75)); }
    penche += (a - penche) * Math.min(1, dt * 4);
  }
  $('bUse').onclick = () => { if (gele() || fige() || S.parle || !cible) return; tCible = 0; if (cible.d) direct.basculerPorte(cible.d); else if (cible.m) startCombat('surprise', dormeurs(cible.m.zone)); else agir(cible.h); };

  // --- Marche libre -----------------------------------------------------------------------------
  const tenues = new Map(), vit = new THREE.Vector2(); let tVerrou = 0, foulee = 0;
  const RAYON = 0.42;
  // Une position permise : à distance des murs, dans l'axe des portes, hors des meubles.
  function contenir(p) {
    for (const o of monde.obstacles) {
      if (o.h && (o.h.hidden || (o.h.done && !o.h.o.visible))) continue;
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + 0.3;
      if (d < m) { const k = d > 0.01 ? m / d : 0; p.x = k ? o.x + dx * k : o.x + m; p.z = k ? o.z + dz * k : o.z; }
    }
    for (let d = 0; d < 4; d++) {
      const [dx, dz] = DIRS[d], e = R.arete(S.x, S.z, S.x + dx, S.z + dz); if (e === 'ouvert') continue;
      const cx = S.x * CELL, cz = S.z * CELL, vers = dx ? (p.x - cx) * dx : (p.z - cz) * dz, reste = CELL / 2 - vers;
      if (reste >= RAYON + 0.12) continue;
      const lat = dx ? p.z - cz : p.x - cx, D = e === 'porte' ? DOORS[cleArete(S.x, S.z, S.x + dx, S.z + dz)] : null;
      if (D && !D.verrou && !D.shut && Math.abs(lat) < 0.62) { const l = Math.max(-0.46, Math.min(0.46, lat)); if (dx) p.z = cz + l; else p.x = cx + l; continue; }
      if (D?.verrou && Math.abs(lat) < 0.7 && vit.lengthSq() > 0.5 && temps > tVerrou) { tVerrou = temps + 3; const dir = S.dir; S.dir = d; tryStep(false); S.dir = dir; }
      const v = CELL / 2 - RAYON - 0.12; if (dx) p.x = cx + dx * v; else p.z = cz + dz * v;
    }
    // Angles : le bout d'une cloison ne se traverse pas en diagonale.
    for (const ix of [-1, 1]) for (const iz of [-1, 1]) {
      const X2 = S.x + ix, Z2 = S.z + iz;
      if (R.arete(S.x, S.z, X2, S.z) !== 'ouvert' || R.arete(S.x, S.z, S.x, Z2) !== 'ouvert') continue;
      if (R.arete(X2, S.z, X2, Z2) === 'ouvert' && R.arete(S.x, Z2, X2, Z2) === 'ouvert') continue;
      const ax = S.x * CELL + ix * CELL / 2, az = S.z * CELL + iz * CELL / 2, dx = p.x - ax, dz = p.z - az, d = Math.hypot(dx, dz);
      if (d < RAYON && d > 0.001) { p.x = ax + dx / d * RAYON; p.z = az + dz / d * RAYON; }
    }
  }
  function marcher(dt) {
    let av = 0, cote = 0, tour = 0;
    if (!fige() && !gele() && !S.parle && !fenetreOuverte()) for (const a of tenues.values()) { if (a === 'f') av++; if (a === 'b') av--; if (a === 'r') cote++; if (a === 'l') cote--; if (a === 'tl') tour++; if (a === 'tr') tour--; }
    if (S.mt < 1 || fige() || S.path.length) { vit.set(0, 0); return; }
    if (tour) { S.yawT += Math.sign(tour) * MARCHE.rotation * dt; S.yaw = S.yawT; cap(); }
    const n = Math.hypot(av, cote) || 1, s = Math.sin(S.yawT), c = Math.cos(S.yawT); let vx = (-s * av + c * cote) / n * MARCHE.vitesse, vz = (-c * av - s * cote) / n * MARCHE.vitesse; const k = 1 - Math.exp(-dt * MARCHE.elan), mv = direct.actif ? direct.mouvement(vx, vz) : [vx, vz];
    if (mv) { [vx, vz] = mv; vit.x += (vx - vit.x) * k; vit.y += (vz - vit.y) * k; }
    if (vit.lengthSq() < 0.0004) { vit.set(0, 0); S.marche = 0; return; }
    // De petits pas : même à basse fréquence d'image, on ne passe pas au travers d'une cloison.
    const long = vit.length() * dt, pas = Math.max(1, Math.ceil(long / 0.15)), x0 = S.pos.x, z0 = S.pos.z;
    for (let i = 0; i < pas; i++) {
      S.pos.x += vit.x * dt / pas; S.pos.z += vit.y * dt / pas; contenir(S.pos);
      const x = Math.round(S.pos.x / CELL), z = Math.round(S.pos.z / CELL);
      if ((x !== S.x || z !== S.z) && lab(x, z) !== '.') { S.x = x; S.z = z; arrive(); if (!ab || fige() || S.fini) return; }
    }
    const fait = Math.hypot(S.pos.x - x0, S.pos.z - z0); S.marche = Math.min(1, fait / Math.max(1e-4, dt) / MARCHE.vitesse); foulee += fait;
    if (foulee > MARCHE.foulee) { foulee = 0; SFX.step(); }
  }

  // --- Fouille ---------------------------------------------------------------------------------------
  const ouvrable = (h) => Boolean(h.pose.objet) || h.pose.genre === 'courant'; // ne sert qu'une fois
  // Parler à quelqu'un : le regard se pose sur lui, la souris est rendue, le monde continue.
  const dialogue = creerDialogue({
    enStation: () => Boolean(N?.habite?.station),
    hote: $('app'), etat: () => cmd.etat(), fait: (id) => Boolean(ab?.ouverts.has(`k${id}`)), noter: (id) => ab?.main.noter(`k${id}`), echange: (c) => cmd.echange(c),
    soigner(part) { ab.soigner(part); repairCracks(); }, son: jouerSon,
    fini() { const h = S.parle; S.parle = null; if (h) h.ecoute = false; if (!ab) return; S.look = null; S.yawT = S.yaw; cap(); $('app').classList.remove('parle'); updInv(); updBag(); $('app').focus({ preventScroll: true }); voulue = !refusee; },
  });
  function parler(h) {
    if (S.parle) return; S.parle = h; h.ecoute = true; S.path = []; tenues.clear(); S.vu.add(h.id); $('app').classList.add('parle'); SFX.radio(); dialogue.ouvrir(h.pose.qui);
  }
  function agir(h) {
    if (h.pose.borne) { S.path = []; tenues.clear(); if (h.pose.genre === 'personne') SFX.radio(); else SFX.blip(); cmd.borne(h.pose.borne); return; } // à la base : le panneau s'ouvre
    if (h.pose.genre === 'personne') { parler(h); return; }
    if (h.done && ouvrable(h)) { toast(h.pose.genre === 'courant' ? 'Courant rétabli' : 'Déjà fouillé'); return; }
    const g = h.pose.genre, first = !h.done; h.done = true;
    if (h.pose.objet) {
      const cache = g.startsWith('cache'), r = ab.main.ouvrir(g === 'console' ? 'console' : 'caisse', h.pose.objet);
      if (!r) { toast('Déjà fouillé'); return; }
      const lignes = [];
      plusTard(SFX.pick, 700);
      if (r.chose) lignes.push(['obj', r.chose.nom]);
      if (r.ferraille) lignes.push(['mat', `Ferraille ×${r.ferraille}`]);
      if (r.minerai) lignes.push(['mat', `Minerai ×${r.minerai}`]);
      if (r.echantillons) lignes.push(['mat', `Échantillons ×${r.echantillons}`]);
      if (r.donnees) lignes.push(['plan', `Données ×${r.donnees}`]);
      if (r.stimpak) lignes.push(['obj', r.stimpak > 1 ? `Stimpak ×${r.stimpak}` : 'Stimpak']);
      if (r.batterie) lignes.push(['obj', 'Batterie']);
      for (const j of r.journaux) lignes.push(['obj', `Journal · ${JOURNAUX.find((v) => v.id === j)?.titre || j}`]);
      if (r.plans.length) lignes.push(['plan', 'Plan de vaisseau']);
      if (r.schema) lignes.push(['plan', r.schema.nom]); if (r.souvenir) lignes.push(['obj', r.souvenir.nom]);
      const mot = r.souvenir?.kael || r.schema?.kael || (r.chose?.neuve && r.chose.kael); if (mot) { plusTard(function dire() { if (CB.on || S.parle || S.doc) { plusTard(dire, 1500); return; } if (!S.dead) say(K, mot); }, 1400); }
      if (direct.actif && g !== 'console') lignes.push(['obj', direct.trouver().texte]);
      if (cache) { if (alea() < 0.5) { S.fusees++; lignes.push(['obj', 'Fusée éclairante']); } else { S.leurres++; lignes.push(['obj', 'Leurre sonore']); } SFX.bump(); }
      monde.ouvrirVisuel(h);
      lootCard(cache ? 'Cache secrète' : g === 'console' ? 'Console lue' : h.label, lignes);
      const j = r.journaux.map((id) => JOURNAUX.find((v) => v.id === id)).find(Boolean);
      if (j) plusTard(function lire() { if (CB.direct) { plusTard(lire, 1500); return; } if (!CB.on && !S.dead) openDoc(j.titre, 'Journal de bord · gardé pour la base', [j.texte]); }, 900);
      if (h.pose.scellee) raise(h.zone, 'Le métal hurle quand la caisse cède. Dans le noir, quelque chose se déplie.');
      updInv(); setObj(); return;
    }
    if (g === 'sas') { quitter(); return; }
    if (g === 'courant') {
      courant = true; ab.main.noter(h.id); monde.retablir(); lumiereCommune(); SFX.power();
      const ecran = h.o.userData.screen; if (ecran) { const t = screenTex(['DISJONCTEUR', 'ALIM. : 100 %', 'PORTES : OK', '> EN SERVICE'], '#8fe0b0'); h.tex?.dispose(); h.tex = t; ecran.emissiveMap = t; ecran.needsUpdate = true; }
      for (const o of HOT) if (o.o.userData.rings) { o.o.userData.rings.emissive.set(0xffa040); o.o.userData.rings.emissiveIntensity = 2.5; }
      toast('Courant rétabli · les portes sont ouvertes'); say(K, 'Les plafonniers claquent un par un. Le vaisseau respire de nouveau.'); setObj();
      raise(h.zone, 'Le vacarme résonne dans toute la salle. Quelque chose l\'a entendu aussi.'); return;
    }
    if (g === 'grille') {
      if (N.verrou && !courant) { h.done = false; say(K, 'La grille du plancher. Sans courant, elle ne sert à rien.'); return; }
      S.grilles.add(h.zone); toast('Grille armée · utilisable en cas d\'embuscade'); if (first) say(K, 'Ce plancher peut griller ce qui marche dessus. Bon à savoir.'); return;
    }
    if (g === 'purge') {
      const sl = direct.actif ? MOBS.filter((m) => m.state !== 'mort' && m.ia?.mode !== 'gaine' && lab(m.x, m.z) === N.purge) : dormeurs(N.purge); S.purge = true;
      if (sl.length) {
        SFX.alarm(); SFX.purge(); soufflePurge();
        for (const m of sl) { m.tpos.copy(m.pos); m.tpos.z -= 6; ab.main.tirer(m.e, m.e.pv); tomber(m); }
        const nb = sl.length + purgerRenforts();
        toast(`Soute purgée · ${nb} chose${nb > 1 ? 's' : ''} aspirée${nb > 1 ? 's' : ''} dans le vide`); S.scanned[N.purge] = { k: 'vide', t: 'Silence', d: 'rien ne respire' };
      } else { toast('Purge armée · utilisable en cas d\'embuscade'); if (first) say(K, 'Si ça tourne mal, je pourrai vider la soute dans le vide. À condition de ne pas être dedans.'); }
      return;
    }
    const T1 = TV.examens[g]; if (T1) say(K, g === 'generateur' ? T1[courant || !N.verrou ? 1 : 0] : auHasard(T1));
  }
  let lootT = 0;
  function lootCard(t, lines) {
    const e = $('loot'), h = document.createElement('b'); h.textContent = t;
    e.replaceChildren(h, ...(lines.length ? lines : [['mat', 'Rien d\'utile']]).map(([k, s]) => { const d = document.createElement('div'); d.className = `l ${k}`; d.textContent = lines.length ? `＋ ${s}` : s; return d; }));
    e.classList.add('on'); lootT = 4;
  }
  let bagH = '';
  function updBag() {
    if (N.habite?.base) return;
    if (N.habite) { const c = cmd.etat().expedition.cargaison, h = `<div><span>${TQ.cale}</span></div><div class="col">${['ferraille', 'echantillons', 'donnees'].map((id) => `<span>${TQ.noms[id]} <b>${Math.floor(c[id] || 0)}</b></span>`).join('')}</div>`; if (h !== bagH) { bagH = h; $('bag').innerHTML = h; } return; }
    const b = ab.butin, lignes = [['Ferraille', b.ferraille], ['Échantillons', b.echantillons], ['Données', b.donnees], ['Minerai', b.minerai || 0], ['Stimpaks', b.stimpak], ['Journaux', b.journaux.length], ['Plans', b.plans.length]].filter(([, n]) => n); if (direct.actif) lignes.push(['Munitions', S.munitions]);
    const tot = HOT.filter((h) => h.pose.objet && !h.pose.genre.startsWith('cache')), h = `<div>${lignes.length === (direct.actif ? 1 : 0) ? '<span>Rien ramassé</span>' : ''}${lignes.map(([n, v]) => `<span>${n} <b>${v}</b></span>`).join('')}</div><div class="col"><span>Fouillé <b>${tot.filter((o) => o.done).length}/${tot.length}</b></span></div>`;
    if (h !== bagH) { bagH = h; $('bag').innerHTML = h; }
  }
  function raise(zone, txt) { if (fige() || !dormeurs(zone).length) return; plusTard(() => { if (fige() || S.dead || S.fini) return; const l = dormeurs(zone); if (!l.length) return; say(K, txt); startCombat('reveil', l); }, 1200); }
  // Les suivants de la soute (renforts, pas encore visibles) partent dans le vide avec les autres.
  function purgerRenforts() { let n = 0; N.renforts = N.renforts.filter((r) => { if (r.zone !== N.purge) return true; ab.main.tirer(r.e, r.e.pv); n++; return false; }); return n; }
  function soufflePurge() { PURGE.t = 1.6; PURGE.b = monde.boites[N.purge]; }
  function tomber(m) { m.state = 'mort'; m.dieT = 0; SFX.voix(m, 'mort'); }

  // --- Combat : le temps figé ----------------------------------------------------------------------
  const alive = () => MOBS.filter((m) => m.state === 'combat');
  const preparer = () => { CB.heros = [S.x, S.z]; CB.mobs = alive(); CB.fusees = S.fusees; CB.leurres = S.leurres; };
  const sim = () => { preparer(); return R.simuler(CB); };
  function cellPos(m, x, z, from) {
    if (x === S.x && z === S.z) { const f = from ? W2(from[0], from[1]).sub(S.pos).setY(0) : new THREE.Vector3(Math.sin(m.n), 0, Math.cos(m.n)); if (f.lengthSq() < 0.01) f.set(Math.sin(m.n), 0, Math.cos(m.n)); f.normalize(); return S.pos.clone().addScaledVector(f, 2.25).add(new THREE.Vector3(-f.z, 0, f.x).multiplyScalar(((m.n % 3) - 1) * 0.8)).setY(0); }
    const o = [[-0.8, -0.6], [0.8, 0.6], [0.7, -0.7], [-0.7, 0.7], [0, 0]][m.n % 5]; return W2(x, z).add(new THREE.Vector3(o[0], 0, o[1]));
  }
function lookAt(v){const dx=v.x-S.pos.x,dz=v.z-S.pos.z;let a=Math.atan2(-dx,-dz);while(a-S.yaw>Math.PI)a-=Math.PI*2;while(a-S.yaw<-Math.PI)a+=Math.PI*2;S.look=a}
  let bannerT = 0;
  function banner(t, sub) { const b = $('cbtbar'); b.textContent = t; b.dataset.sub = sub; b.classList.add('calm', 'on'); clearTimeout(bannerT); bannerT = setTimeout(() => { if (!CB.on) b.classList.remove('on'); }, 1500); }
  function startCombat(kind, ms) {
    if (!ms.length || S.dead || S.fini) return;
    if (direct.actif) { S.path = []; closeDoc(); direct.reveiller(ms); return; }
    if (CB.on) return;
    S.path = []; S.sortie = false; closeDoc();
    ms.forEach((m, i) => { m.state = 'combat'; m.lettre = 'ABCDEFGH'[i]; });
    Object.assign(CB, { on: true, round: 1, kind, pa: kind === 'embuscade' ? COMBAT.paEmbuscade : COMBAT.pa, paTour: kind === 'embuscade' ? COMBAT.paEmbuscade : COMBAT.pa, leurre: null, recule: false, plan: [], fermees: new Set(), aveugles: new Set(kind === 'surprise' ? ms.map((m) => m.id) : []), mode: null, phase: 'intro', resiste: {}, zone: ms[0].zone, tir: Math.max(1, Math.round(stats.degats)), degats: (t) => ab.main.degatsRecus(ENNEMIS_ABORDAGE[t].degats * COMBAT.degatsTour) });
    const near = ms.reduce((a, m) => (!a || m.pos.distanceTo(S.pos) < a.pos.distanceTo(S.pos) ? m : a), null); lookAt(near.pos);
    for (const [t, f] of [['rejeton', SFX.screech], ['carcasse', SFX.groan], ['sentinelle', SFX.reveil]]) { const m = ms.find((v) => v.type === t); if (m) f(m.pos); }
    S.shake = 0.4; const b = $('cbtbar'); b.textContent = kind === 'embuscade' ? 'EMBUSCADE' : kind === 'surprise' ? 'ATTAQUE PAR SURPRISE' : 'ILS SE RÉVEILLENT'; b.dataset.sub = 'le temps se fige'; b.classList.remove('calm'); b.classList.add('on'); VU.uRipple.value = 0; flash(0.35, 0xff2a10);
    plusTard(() => { if (!CB.on) return; $('cbtbar').classList.remove('on'); montrerTour(); }, 1300);
  }
  // À toi : le temps est arrêté. Chaque geste se joue tout de suite ; quand il n'en reste plus (ou
  // sur « Finir mon tour »), c'est à eux.
  function montrerTour() {
    preparer(); CB.phase = 'plan'; $('app').classList.add('combat'); $('app').classList.remove('eux');
    if (VU.uRipple.value < 0) VU.uRipple.value = 0;
    cadrerCombat(); dessinerGestes(); etiquettes();
  }
  // Le regard se pose entre les créatures à portée ; sinon sur la plus proche.
  const mil = new THREE.Vector3();
  function cadrerCombat() {
    const st = sim(), l = alive().filter((m) => R.tirable(m, st)), v = l.length ? l : alive(); if (!v.length) return;
    v.sort((a, b) => a.pos.distanceToSquared(S.pos) - b.pos.distanceToSquared(S.pos));
    const p = v[0], a0 = Math.atan2(p.tpos.x - S.pos.x, p.tpos.z - S.pos.z); let n = 1; mil.copy(p.tpos);
    for (const m of v.slice(1)) { const a = Math.atan2(m.tpos.x - S.pos.x, m.tpos.z - S.pos.z) - a0; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 1.7) { mil.add(m.tpos); n++; } }
    lookAt(mil.multiplyScalar(1 / n));
  }
  const essayer = (a) => { CB.plan.push(a); const st = R.simuler(CB); CB.plan.pop(); return st; };
  const eloigne = (st) => Math.min(99, ...alive().map((m) => (R.chemin(m.x, m.z, st.px, st.pz, { fermees: st.fermees })?.length ?? 40)));
  // Le meilleur choix d'un même geste : le moins de coups reçus, puis le plus loin d'eux.
  const meilleur = (l) => l.map((a) => { const st = essayer(a); return { a, d: st.degats, e: eloigne(st) }; }).sort((x, y) => x.d - y.d || y.e - x.e)[0];
  // La cible proposée d'abord : celle qui va frapper.
  const danger = (m, st) => { const i = st.intentions.find((q) => q.m === m); return i?.atk ? i.degats || 1 : 0; };
  function gestes() {
    const st = sim(), l = [], pc = (v) => Math.round(v / ab.heros.pvMax * 100), g = TV.combat.gestes;
    const vises = alive().filter((m) => R.tirable(m, st)).sort((a, b) => danger(b, st) - danger(a, st) || a.pv - b.pv || a.pos.distanceToSquared(S.pos) - b.pos.distanceToSquared(S.pos));
    const effet = (d) => (d < st.degats - 0.5 ? (d < 1 ? g.aucun : g.moins.replace('{n}', pc(st.degats - d))) : '');
    if (vises.length) l.push({ id: 'tir', nom: g.tir, aide: g.tirAide.replace('{nom}', `${vises[0].nom} ${vises[0].lettre}`), fort: true, cout: 1, f: () => tirerSur(vises[0]) });
    const rec = meilleur(R.reculs(CB, st).map(([x, z]) => ({ t: 'recul', x, z, cost: 1 })));
    if (rec && (rec.d < st.degats - 0.5 || rec.e > eloigne(st))) l.push({ id: 'recul', nom: g.recul, aide: effet(rec.d) || g.reculAide, cout: 1, f: () => agirCombat(rec.a) });
    const por = meilleur(Object.keys(R.portes).filter((k) => R.portePrete(k, st)).map((k) => ({ t: 'porte', k, cost: 1 })));
    if (por && por.e > eloigne(st)) l.push({ id: 'porte', nom: g.porte, aide: g.porteAide, cout: 1, f: () => agirCombat(por.a) });
    if (st.fusees > 0) { const a = { t: 'fusee', cost: 1 }, d = essayer(a).degats; if (d < st.degats - 0.5) l.push({ id: 'fusee', nom: `${g.fusee} ×${st.fusees}`, aide: g.fuseeAide, cout: 1, f: () => agirCombat(a) }); }
    if (st.leurres > 0 && !st.leurre) {
      const c = []; for (const id in N.zones) for (const [x, z] of N.zones[id].cases) { const d = Math.abs(x - st.px) + Math.abs(z - st.pz); if (d >= 2 && d <= 5) c.push({ t: 'leurre', cost: 1, x, z }); }
      const b = meilleur(c); if (b && b.d < st.degats - 0.5) l.push({ id: 'leurre', nom: `${g.leurre} ×${st.leurres}`, aide: g.leurreAide, cout: 1, f: () => agirCombat(b.a) });
    }
    const ici = lab(st.px, st.pz), dans = (z) => alive().some((m) => lab(m.x, m.z) === z);
    if (S.purge && dans(N.purge) && ici !== N.purge) l.push({ id: 'purge', nom: g.purge, aide: g.purgeAide, cout: 2, fort: true, f: () => agirCombat({ t: 'purge', cost: 2 }) });
    for (const z of S.grilles) if (dans(z) && ici !== z) l.push({ id: 'arc', nom: g.arc, aide: g.arcAide, cout: 2, fort: true, f: () => agirCombat({ t: 'arc', zone: z, cost: 2 }) });
    if (cmd.stimpaks() > 0 && ab.heros.pv < ab.heros.pvMax * 0.8) l.push({ id: 'soin', nom: `${g.soin} ×${cmd.stimpaks()}`, aide: g.soinAide, cout: 1, f: () => agirCombat({ t: 'soin', cost: 1 }) });
    if (ici === 'S') l.push({ id: 'sas', nom: g.sas, aide: g.sasAide, cout: 1, f: () => agirCombat({ t: 'sas', cost: 1 }) });
    return l.slice(0, 9);
  }
  function dessinerGestes() {
    const st = sim(), l = gestes(), pv = visor(), reste = Math.max(0, Math.round((ab.heros.pv - st.degats) / ab.heros.pvMax * 100)), T = TV.combat;
    $('tourTitre').textContent = T.aToi; $('tourPa').innerHTML = Array.from({ length: Math.max(CB.pa, CB.paTour) }, (_, i) => `<i class="${i < CB.pa ? '' : 'used'}"></i>`).join('');
    $('tourNb').textContent = (CB.pa > 1 ? T.gestesRestants : T.gesteRestant).replace('{n}', CB.pa);
    $('tourAide').textContent = CB.round === 1 ? T.debut[CB.kind] || T.debut.reveil : '';
    const m = $('menace'), touche = st.degats >= 1; m.classList.toggle('calme', !touche); m.classList.toggle('mortel', touche && reste <= 0);
    m.textContent = !touche ? T.sansCoup : reste <= 0 ? T.mortel : T.coup.replace('{a}', Math.round(pv)).replace('{b}', reste);
    $('gestes').replaceChildren(...l.map((g, i) => {
      const b = document.createElement('button'); b.className = `${g.fort ? 'fort' : ''} g-${g.id}`; b.dataset.g = g.id; b.disabled = g.cout > CB.pa;
      const n = document.createElement('kbd'), t = document.createElement('b'), a = document.createElement('small'); n.textContent = i + 1; t.textContent = g.nom; a.textContent = g.cout > 1 ? `${g.aide} · ${T.cout.replace('{n}', g.cout)}` : g.aide;
      b.append(n, t, a); b.onclick = () => { b.blur(); if (CB.phase === 'plan') g.f(); }; return b;
    }));
  }
  function tirerSur(m) {
    if (CB.phase !== 'plan') return;
    if (!R.tirable(m, sim())) { toast(TV.combat.horsPortee); SFX.bump(); return; }
    agirCombat({ t: 'tir', cost: 1, m: m.id });
  }
  // Étiquettes : au-dessus de chaque créature, son nom, les tirs qu'il lui faut encore et ce
  // qu'elle s'apprête à faire. Hors champ, l'étiquette se colle au bord. Endormie : « dort ».
  const etiq = new Map(), pEt = new THREE.Vector3();
  function etiquettes() {
    if (direct.actif) return;
    const vus = new Set(), jeu = CB.on && CB.phase === 'plan', st = jeu ? sim() : null, L0 = lab(S.x, S.z);
    for (const m of MOBS) {
      if (m.state === 'mort' || (m.state === 'dort' && (CB.on || m.zone !== L0))) continue;
      let e = etiq.get(m.id);
      if (!e) { e = document.createElement('button'); e.className = 'etq'; e.innerHTML = '<b></b><span class="vies"></span><em></em>'; e.onclick = () => { e.blur(); if (CB.on) tirerSur(m); }; $('etqs').append(e); etiq.set(m.id, e); }
      vus.add(m.id);
      const tirs = Math.max(1, Math.ceil(m.pv / CB.tir)), total = Math.max(tirs, Math.ceil(m.e.pvMax / CB.tir)), I = st?.intentions.find((q) => q.m === m), cle = `${m.state}|${tirs}|${CB.phase}|${I?.txt || ''}|${st ? R.tirable(m, st) : ''}`;
      if (e.dataset.cle !== cle) {
        e.dataset.cle = cle; const dort = m.state === 'dort', T = TV.combat;
        e.className = `etq ${dort ? 'dort' : I?.atk ? 'atk' : ''} ${jeu && R.tirable(m, st) ? 'vise' : ''}`; e.tabIndex = dort ? -1 : 0;
        e.children[0].textContent = dort ? m.nom : `${m.nom} ${m.lettre}`;
        e.children[1].innerHTML = dort || total > 14 ? '' : Array.from({ length: total }, (_, i) => `<i class="${i < tirs ? '' : 'v'}"></i>`).join('');
        e.children[2].textContent = dort ? (m.type === 'sentinelle' ? T.veille : T.dort) : I ? I.txt.replace(/ · −\d+/, I.atk ? ` · −${Math.round(I.degats / ab.heros.pvMax * 100)} %` : '') : '';
      }
      pEt.copy(m.mk.g.position); pEt.y = (m.type === 'carcasse' ? 2.25 : m.type === 'sentinelle' ? 2.1 : 1.45) + (m.haut || 0) * 0.5; pEt.project(camera);
      const derriere = pEt.z > 1; let x = (pEt.x + 1) / 2, y = (1 - pEt.y) / 2; if (derriere) { x = x > 0.5 ? 0 : 1; y = 0.45; }
      const bord = CB.on && (derriere || x < 0.09 || x > 0.91); e.classList.toggle('bord', bord);
      e.style.display = !CB.on && derriere ? 'none' : 'block'; e.style.left = `${Math.max(0.09, Math.min(0.91, x)) * L.w}px`; e.style.top = `${Math.max(0.24, Math.min(0.62, y)) * L.h}px`;
    }
    // Deux étiquettes au même endroit : la seconde se décale.
    const pos = []; for (const id of vus) { const e = etiq.get(id); let x = parseFloat(e.style.left), y = parseFloat(e.style.top); while (pos.some((q) => Math.abs(q[0] - x) < 170 && Math.abs(q[1] - y) < 66)) y += 68; pos.push([x, y]); e.style.top = `${y}px`; }
    for (const [id, e] of etiq) if (!vus.has(id)) { e.remove(); etiq.delete(id); }
  }
  function chiffre(m, texte, classe = '') {
    const d = document.createElement('div'); d.className = `chif ${classe}`; d.textContent = texte;
    if (m) { pEt.copy(m.mk.g.position); pEt.y = 1.5; pEt.project(camera); d.style.left = `${(pEt.x + 1) / 2 * L.w}px`; d.style.top = `${(1 - pEt.y) / 2 * L.h}px`; } else { d.style.left = '50%'; d.style.top = '46%'; }
    $('etqs').append(d); setTimeout(() => d.remove(), 1100);
  }
  function fx(m) {
    muzzle.intensity = 14; flashSprite.material.opacity = 1; flashSprite.rotation.z = Math.random() * 6; flashSprite.scale.setScalar(0.7 + Math.random() * 0.6); gun.position.z = -0.43;
    const tr = trPool[trN++ % trPool.length], a = tr.tl.geometry.attributes.position, y = creatures.hauteur(m); flashSprite.getWorldPosition(tmpF); a.setXYZ(0, tmpF.x, tmpF.y, tmpF.z); a.setXYZ(1, m.pos.x, y, m.pos.z); a.needsUpdate = true; tr.a = 1;
    emit(tmpF.x, tmpF.y, tmpF.z, 6, 0xffc070, 2.2, 0.18, 0, 4); emit(m.pos.x, y, m.pos.z, 18, m.type === 'sentinelle' ? 0xffb050 : 0xb05a20, 2.8, 0.7, -5, 2); m.hitT = 0.15;
  }
  const toucher = (m, n) => { ab.main.tirer(m.e, n); if (m.e.mort) tomber(m); };
  // Un geste du joueur, joué aussitôt. Renvoie quand la main revient (ou que le combat finit).
  async function agirCombat(a) {
    if (CB.phase !== 'plan') return;
    if (a.cost > CB.pa) { toast(TV.combat.plusDeGeste); SFX.bump(); return; }
    const st = essayer(a); CB.phase = 'play'; CB.pa -= a.cost;
    await jouerGeste(a);
    if (!ab || S.dead || !CB.on) return;
    if (a.t === 'fusee') CB.aveugles = st.aveugles;
    if (a.t === 'leurre') CB.leurre = [a.x, a.z];
    if (a.t === 'recul') CB.recule = true;
    updInv(); preparer(); cmd.changement();
    if (!CB.mobs.length) { endCombat('victoire'); return; }
    if (CB.pa <= 0) { await tourEnnemi(); return; }
    montrerTour();
  }
  function finTour() { if (CB.on && CB.phase === 'plan') return tourEnnemi(); }
  async function jouerGeste(a) {
    if (a.t === 'tir') { const m = MOBS.find((v) => v.id === a.m); if (m.state !== 'combat') return; lookAt(m.pos); await wait(200); fx(m); jouerSon(m.type === 'sentinelle' ? 'impact-tole' : 'impact-chair', ou(m.pos)); const av = m.pv; toucher(m, CB.tir); chiffre(m, m.state === 'mort' ? TV.combat.abattu : `−${Math.round(av - m.pv)}`, m.state === 'mort' ? 'fin' : ''); await wait(m.state === 'mort' ? 750 : 380); }
    if (a.t === 'soin') { cmd.stimpak(); await wait(600); }
    if (a.t === 'porte') { const D = DOORS[a.k]; D.shut = true; CB.fermees.add(a.k); lookAt(D.mid); SFX.door(); await wait(650); }
    if (a.t === 'recul') { S.from = S.pos.clone(); S.to = W2(a.x, a.z); S.mt = 0; S.x = a.x; S.z = a.z; SFX.step(); await wait(280); SFX.step(); await wait(300); }
    if (a.t === 'fusee') { S.fusees--; flareL.color.set(0xfff4d0); flareL.position.set(S.pos.x, 1.5, S.pos.z); flareL.intensity = 24; throwFlare(); SFX.fusee(); await wait(500); }
    if (a.t === 'leurre') { S.leurres--; const v = W2(a.x, a.z); flareL.position.set(v.x, 0.5, v.z); emit(v.x, 0.4, v.z, 30, 0x6fd6e0, 2.6, 0.9, 0, 2); SFX.alarm(); await wait(700); }
    if (a.t === 'purge') { SFX.alarm(); await wait(300); SFX.purge(); soufflePurge(); flash(0.25, 0xff3020); for (const m of alive()) if (lab(m.x, m.z) === N.purge) { m.tpos.z -= 8; toucher(m, m.e.pv); } purgerRenforts(); await wait(900); }
    if (a.t === 'arc') {
      const B = monde.boites[a.zone], tg = alive().filter((m) => lab(m.x, m.z) === a.zone);
      for (let i = 0; i < 5; i++) { flareL.color.set(0x88ccff); flareL.position.set((B.x0 + B.x1) / 2, 0.5, (B.z0 + B.z1) / 2); flareL.intensity = 24; boltGen(tg, B); bolts.material.opacity = 1; flash(0.3, 0x8ccfff); for (const m of tg) emit(m.pos.x, 0.4, m.pos.z, 8, 0x9fdcff, 2.4, 0.4, 0, 2); jouerSon('arc'); await wait(140); }
      flareL.color.set(0xfff4d0); for (const m of tg) { toucher(m, CB.tir * COMBAT.arc); chiffre(m, `−${Math.round(CB.tir * COMBAT.arc)}`); } await wait(400);
    }
    if (a.t === 'sas') { finCombat(); quitter(); }
  }
  async function tourEnnemi() {
    CB.phase = 'play'; VU.uRipple.value = 0; $('app').classList.add('eux'); $('tourTitre').textContent = TV.combat.aEux; $('tourAide').textContent = ''; $('menace').textContent = '';
    const st = sim(); await wait(450);
    updInv(); CB.aveugles = new Set();
    const cognees = new Set(); // une porte perd un tour de résistance par tour, pas un par créature
    for (const I of st.intentions) {
      const m = I.m; if (m.state !== 'combat') continue; if (S.dead) return;
      for (let i = 1; i < I.path.length; i++) { const [x, z] = I.path[i], prev = I.path[i - 1]; m.x = x; m.z = z; m.tpos = cellPos(m, x, z, prev); if (i === I.path.length - 1) lookAt(m.tpos); SFX.pasMob(m.tpos); await wait(m.type === 'rejeton' ? 300 : 520); }
      if (I.bang) {
        const D = DOORS[I.bang]; lookAt(D.mid); m.lunge = 0.35; SFX.hit(D.mid); S.shake = 0.2; if (!cognees.has(I.bang)) { cognees.add(I.bang); CB.resiste[I.bang] = (CB.resiste[I.bang] ?? COMBAT.porteTient) - 1; } await wait(350);
        if (CB.resiste[I.bang] <= 0 && !D.casse) { D.casse = true; D.shut = false; CB.fermees.delete(I.bang); SFX.hit(D.mid); toast('La porte cède'); } await wait(200);
      }
      if (I.atk) {
        lookAt(m.pos); $('tourAide').textContent = TV.combat.frappe.replace('{nom}', `${m.nom} ${m.lettre}`); await wait(380); if (m.type === 'sentinelle') jouerSon('tir-sentinelle', ou(m.pos)); else SFX.voix(m, 'coup'); m.lunge = 0.35; await wait(170); const avant = visor();
        if (m.type === 'sentinelle') { const tr = trPool[trN++ % trPool.length], a = tr.tl.geometry.attributes.position; a.setXYZ(0, m.pos.x, 1.35, m.pos.z); a.setXYZ(1, S.pos.x, 1.5, S.pos.z); a.needsUpdate = true; tr.a = 1; flash(0.2, 0xff5030); }
        ab.main.subir(ENNEMIS_ABORDAGE[m.type].degats * COMBAT.degatsTour, m.e); hurt(m); chiffre(null, `−${Math.round(avant - visor())} %`, 'moi'); await wait(800); $('tourAide').textContent = '';
      }
    }
    if (S.dead) return;
    CB.leurre = null; CB.recule = false; preparer(); cmd.changement();
    if (!CB.mobs.length) { endCombat('victoire'); return; }
    if (R.semes(CB)) { endCombat('semes'); return; }
    renfort(); CB.round++; CB.pa = CB.paTour = COMBAT.pa; montrerTour();
  }
  // Une salle très peuplée : les suivants arrivent quand il y a de la place.
  function renfort() {
    const i = N.renforts.findIndex((r) => r.zone === CB.zone); if (i < 0 || alive().length >= COMBAT.maxParSalle) return;
    const m = paraitre(i);
    m.state = 'combat'; m.lettre = 'ABCDEFGH'[MOBS.filter((v) => v.lettre && v.zone === CB.zone).length % 8]; toast('Un autre sort de l\'ombre');
  }
  function paraitre(i) { const r = N.renforts.splice(i, 1)[0], m = creatures.ajouter(monde.world, r, MOBS.length, ENNEMIS_ABORDAGE[r.e.type].nom); MOBS.push(m); return m; }
  function finCombat() { $('app').classList.remove('combat', 'eux'); CB.on = false; CB.phase = ''; etiquettes(); S.look = null; S.yawT = S.yaw; cap(); for (const k of CB.fermees) DOORS[k].shut = false; CB.fermees = new Set(); }
  function endCombat(k) {
    if (k === 'victoire' && N.renforts.some((r) => r.zone === CB.zone)) { renfort(); CB.round++; CB.pa = CB.paTour = COMBAT.pa; montrerTour(); return; }
    finCombat(); VU.uRipple.value = 0; banner(k === 'victoire' ? 'MENACE ÉCARTÉE' : 'SEMÉS', 'retour au temps réel');
    if (k === 'victoire') S.scanned[CB.zone] = { k: 'vide', t: 'Silence', d: 'rien ne respire' };
    else { for (const m of alive()) { m.state = 'dort'; m.zone = lab(m.x, m.z); S.scanned[m.zone] = reading(m.zone); }
      // Ceux qui attendaient leur tour prennent la place, endormis, dans la salle d'origine.
      for (let i; dormeurs(CB.zone).length < COMBAT.maxParSalle && (i = N.renforts.findIndex((r) => r.zone === CB.zone)) >= 0;) paraitre(i);
      S.scanned[CB.zone] = reading(CB.zone); toast('Tu les as semés · ils se rendorment'); }
    const l = dormeurs(lab(S.x, S.z)); if (l.length) startCombat('reveil', l); // une autre salle s'est mêlée au combat
  }
  function hurt(m) {
    SFX.crack(); jouerSon('heros-mal', { retard: 0.05 }); S.shake = 0.35;
    const v = new THREE.Vector3().subVectors(m.pos, S.pos), right = new THREE.Vector3(Math.cos(S.yaw), 0, -Math.sin(S.yaw)); S.coupDe = Math.max(-1, Math.min(1, v.normalize().dot(right))); addCrack(S.coupDe);
    const f = $('flash'); f.style.transition = 'none'; f.style.opacity = 0.9; requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; });
    $('hud').classList.remove('glitch'); void $('hud').offsetWidth; $('hud').classList.add('glitch');
  }
  const visor = () => ab.heros.pv / ab.heros.pvMax * 100;
  function ambushCheck(id) {
    const sl = dormeurs(id); if (direct.actif) { if (sl.length) direct.entrer(id, S.scanned[id]?.danger); return; }
    if (CB.on || !sl.length) return;
    if (S.scanned[id]?.danger) { ONCE(`furtif${id}`, () => toast('Ils ne t\'ont pas entendu · fouille sans bruit, ou frappe le premier')); return; }
    startCombat('embuscade', sl);
  }

  // --- Combat en direct (src/visiereDirect.js) : tout ce qu'il emprunte à la visière -----------------
  const direct = creerDirect({ THREE, S, SFX, camera, gun, enMain, muzzle, flashSprite, trPool, emit, ichor, flash, scene, racine, jouerSon, sonContinu, ou, toast, X, vit, souris: mouse,
    N: () => N, R: () => R, lab: (x, z) => lab(x, z), ab: () => ab, mobs: () => MOBS, monde: () => monde, objets: () => HOT, portes: () => DOORS, murs: () => blockers, stats: () => stats, cmd: () => cmd, gele: () => !ab || gele() || fenetreOuverte(), prise: () => prise, radio: () => RC, trace: () => trN++,
    dire: (t) => say(K, t), blessure: hurt, chiffre, tomber, noter: () => { if (ab) { updInv(); cmd.changement(); } }, purgerRenforts, souffle: soufflePurge,
    eclat(x, z) { if (flareL.intensity > 2) return; flareL.color.set(0xff8a3c); flareL.position.set(x, 0.9, z); flareL.intensity = 26; }, // une explosion éclaire la salle
    lancerFusee(loin) { flareL.color.set(0xfff4d0); flareL.intensity = 24; throwFlare(loin); SFX.fusee(); },
    eclairs(l, zone) { const B = monde.boites[zone]; flareL.color.set(0x88ccff); flareL.position.set((B.x0 + B.x1) / 2, 0.5, (B.z0 + B.z1) / 2); flareL.intensity = 24; boltGen(l, B); bolts.material.opacity = 1; flash(0.3, 0x8ccfff); for (const m of l) emit(m.pos.x, 0.4, m.pos.z, 8, 0x9fdcff, 2.4, 0.4, 0, 2); },
    // Une salle très peuplée : le suivant arrive quand il y a de la place, jamais sous vos yeux.
    renfort(cache) { const i = N.renforts.findIndex((r) => MOBS.filter((m) => m.state !== 'mort' && m.zone === r.zone).length < COMBAT.maxParSalle && cache({ x: r.x * CELL + r.ox, z: r.z * CELL + r.oz })); return i < 0 ? null : paraitre(i); },
    finCombat(texte) { toast(texte); for (const id in N.zones) if (S.scanned[id]?.danger) S.scanned[id] = reading(id); cmd.changement(); },
  });

  // --- Boucle ------------------------------------------------------------------------------------------
  // Mesurer la page oblige le navigateur à tout recalculer : seulement quand sa taille change, et deux fois par seconde au cas où.
  let mesure = 0; new ResizeObserver(() => { mesure = 0; }).observe(hote);
  function resize() {
    const quand = performance.now(); if (mesure && quand - mesure < 500 && !S.redim) return; mesure = quand;
    const r = hote.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height)); L.x = r.left; L.y = r.top;
    if (w === L.w && h === L.h && !S.redim) return; L.w = w; L.h = h; L.comp = 0; S.redim = false;
    renderer.setSize(w, h, false); composer.setSize(w, h); const pr = renderer.getPixelRatio(); VU.uRes.value.set(w * pr, h * pr); dustMat.uniforms.uPx.value = pr; camera.aspect = w / h; camera.updateProjectionMatrix(); drawCracks();
  }
  let mapT = 0, hudT = 0, lampK = 1, temps = 0; const tmpV = new THREE.Vector3(), tmpC = new THREE.Vector3(), tmpD = new THREE.Vector3(), tmpBox = new THREE.Box3();
// centre de chaque objet fouillable : calculé une fois (le drone, qui bouge, à chaque image)
function hotCenter(h){if(!h.ctr||h.dyn){h.ctr=h.ctr||new THREE.Vector3();tmpBox.setFromObject(h.o).getCenter(h.ctr)}return h.ctr}
const mkPool=[];function marker(i){if(!mkPool[i]){const d=document.createElement('div');d.className='mk';$('mks').appendChild(d);mkPool[i]=d}return mkPool[i]}
// Conversation : la caméra s'avance jusqu'au visage, un peu décalée pour laisser la place au texte, et revient.
const PQ={pos:new THREE.Vector3(),yaw:0,yaw0:0,dyaw:0,tang:0,h:null},vQ=new THREE.Vector3();
// Celui qu'on a envoyé à bord s'en va dès qu'on ne le regarde plus.
function partirSeul(){if(N.habite||S.parle||!epave.rescape)return;const h=HOT.find(q=>q.pose.genre==='personne');if(!h||h.hidden||!cmd.etat||!lie(cmd.etat(),`${h.pose.qui}:sauve`))return;const dx=h.o.position.x-S.pos.x,dz=h.o.position.z-S.pos.z,d=Math.hypot(dx,dz)||1;if(d<9&&(-Math.sin(S.yaw)*dx-Math.cos(S.yaw)*dz)/d>.35)return;h.hidden=h.done=true;h.o.visible=false;const i=monde.obstacles.findIndex(q=>q.h===h);if(i>=0)monde.obstacles.splice(i,1);jouerSon('porte',ou(h.o.position))}
function regarderQui(dt){const h=S.parle;S.zoom+=((h?1:0)-S.zoom)*(1-Math.exp(-dt*(h?3.4:5)));if(h)PQ.h=h;if(S.zoom<.002&&!h){S.zoom=0;return}
  if(!h&&!PQ.h){S.zoom=0;return}const o=PQ.h.o.position,y=PQ.h.ctr.y;vQ.set(S.pos.x-o.x,0,S.pos.z-o.z);if(vQ.lengthSq()<.01)vQ.set(0,0,1);vQ.normalize();const d=Math.min(.92,Math.hypot(S.pos.x-o.x,S.pos.z-o.z));
  PQ.pos.set(o.x+vQ.x*d,y+.02,o.z+vQ.z*d);PQ.yaw=Math.atan2(vQ.x,vQ.z);PQ.tang=-.17;PQ.yaw0=S.yaw+(prise?0:(.5-mx)*.45*(h?0:1));PQ.dyaw=Math.atan2(Math.sin(PQ.yaw-PQ.yaw0),Math.cos(PQ.yaw-PQ.yaw0))}
// Lumière de portrait : la lampe du casque passe de côté, plus douce, avec ses ombres ; un filet froid détache l'épaule.
const LP=lampL.position.clone(),LT=lampT.position.clone(),vK=new THREE.Vector3();
function portrait(){const z=S.zoom,k=z*z*(3-2*z);if(k<=0){if(lampL.userData.p){lampL.userData.p=false;lampL.position.copy(LP);lampT.position.copy(LT);lampL.angle=.54;fill.intensity=fill.userData.f;flareL.intensity=0;flareL.distance=16}return}
  lampL.userData.p=true;lampL.position.lerpVectors(LP,vK.set(-.78,REGLAGE.haut,-.12),k);lampT.position.lerpVectors(LT,vK.set(0,.06,-.8),k);lampL.angle=.54+.12*k;lampL.intensity+=(REGLAGE.cle-lampL.intensity)*k;fill.intensity=fill.userData.f+(REGLAGE.appoint-fill.userData.f)*k;
  if(PQ.h){const o=PQ.h.o.position;flareL.position.set(o.x-Math.sin(PQ.yaw)*.75+Math.cos(PQ.yaw)*.7,PQ.h.ctr.y+.45,o.z-Math.cos(PQ.yaw)*.75-Math.sin(PQ.yaw)*.7);flareL.color.set(0xa9c8ff);flareL.distance=2.6;flareL.intensity=REGLAGE.contre*k}}
const REGLAGE={haut:.34,cle:2.1,appoint:.7,contre:2.6};
let procheK=1; // les lumières du casque baissent devant ce qui est collé
function update(dt,t){
  if(S.mt<1){S.mt=Math.min(1,S.mt+dt/.5);const k=S.mt<.5?2*S.mt*S.mt:1-(-2*S.mt+2)**2/2;S.pos.lerpVectors(S.from,S.to,k);if(S.mt>=1)arrive()}
  S.yaw+=((S.look??S.yawT)-S.yaw)*Math.min(1,dt*(S.look!=null?6:9));if(S.look==null&&!CB.on&&Math.abs(S.yawT-S.yaw)>Math.PI){S.yaw=S.yawT}
  if(!ab)return;followPath();marcher(dt*(direct.actif?direct.pas:1));if(!ab)return;
  visee(dt);
  const bob=S.mt<1?Math.sin(S.mt*Math.PI)*.05:S.marche>.1?Math.sin(foulee/MARCHE.foulee*Math.PI)*.045*S.marche:Math.sin(t*1.4)*.008;S.shake=Math.max(0,S.shake-dt);const sh=S.shake*.12;
  camera.position.set(S.pos.x+(Math.random()-.5)*sh,1.62-direct.yeux+bob+(Math.random()-.5)*sh,S.pos.z);
  dialogue.avancer(dt);regarderQui(dt);partirSeul();
  if(S.zoom>.001){const z=S.zoom*S.zoom*(3-2*S.zoom);camera.position.lerp(PQ.pos,z);camera.rotation.set((prise?S.tang:(.5-my)*.5+penche)*(1-z)+PQ.tang*z,PQ.yaw0+PQ.dyaw*z,0,'YXZ')}
  else if(prise)camera.rotation.set(S.tang*(fige()?.3:1),S.yaw,0,'YXZ');else camera.rotation.set((.5-my)*.5+(S.mt<1?-.02:0)+penche,S.yaw+(.5-mx)*.45,0,'YXZ');
  for(const k in DOORS){const D=DOORS[k];if(!D.pl)continue;const near=!D.verrou&&(Math.hypot(D.mid.x-S.pos.x,D.mid.z-S.pos.z)<3.3||(direct.actif&&direct.presPorte(D)));const tg=D.casse?1:D.shut?0:near?1:(fige()?D.open>.5?1:0:0);if(Math.abs(D.open-tg)>.01){if(D.open<.02&&tg===1)SFX.door();D.open+=(tg-D.open)*Math.min(1,dt*6);D.pl.position.x=-.4-D.open*.78;D.pr.position.x=.4+D.open*.78}}
  monde.lotsMaj(S.x,S.z,true);for(const m of MOBS)m.rang.visible=monde.atteint.has(`${Math.round(m.pos.x/CELL)},${Math.round(m.pos.z/CELL)}`)||Math.hypot(m.pos.x-S.pos.x,m.pos.z-S.pos.z)<2.5;const curL=lab(S.x,S.z);buzzT-=dt;
  for(const id in monde.roomLights){let r=1;const ty=zoneDe(id).t;monde.roomLights[id].forEach((l,i)=>{let b=l.base;if(!S.eclaire&&(ty==='c'||ty==='d'||ty==='S')){const n=Math.sin(t*13+i*7+l.position.x)*Math.sin(t*3.1+i);if(n>.85)b*=.1}if(PURGE.t>0&&id===N.purge)b*=1.4+Math.sin(t*22)*.6;l.intensity=b;if(i===0)r=b/l.base});
    // le néon suit sa lumière, et grésille de temps en temps
    const nm=monde.NEON[id],q=nm.userData;if(q.st>0){q.st-=dt;r*=Math.random()<.5?.15:1}else if(Math.random()<dt*.12){q.st=.1+Math.random()*.25;if(id===curL)SFX.buzz()}
    nm.emissiveIntensity=q.base*r}
  scene.fog.color.lerp(monde.FOGC[zoneDe(curL).t],Math.min(1,dt*1.5));
  camera.updateMatrixWorld();ray.set(camera.position,camera.getWorldDirection(tmpC));ray.far=9;occHits.length=0;ray.intersectObjects(blockers,false,occHits);
  {let d=occHits.length?occHits[0].distance:9;const pres=c=>{tmpD.copy(c).sub(camera.position);const q=tmpD.length();if(q<d&&tmpD.dot(tmpC)>q*.86)d=q};
   for(const h of HOT)if(!h.hidden)pres(hotCenter(h));
   // Une créature debout : à hauteur des yeux, et toujours prise en compte quand elle est collée. Visées aux pieds, les lumières du casque ne la voyaient plus de près et la brûlaient de blanc.
   let colle=9;for(const m of MOBS)if(m.state!=='mort'){const g=m.mk.g.position;const frappe=m.ia?.mode==='attaque'; /* elle se jette en avant : la tête est bien plus près que les pieds */ if(m.type==='rejeton'&&!frappe){pres(g);continue}const dx=g.x-camera.position.x,dz=g.z-camera.position.z,q=Math.max(.2,Math.hypot(dx,dz)-(frappe?1.05:.45));if(dx*tmpC.x+dz*tmpC.z>q*.4){colle=Math.min(colle,q);d=Math.min(d,q)}}
   procheK+=(Math.max(.05,Math.min(1,(colle/1.1)**2))-procheK)*Math.min(1,dt*14);fill.intensity=fill.userData.f*procheK;
   const k=Math.min(1,Math.max(colle<.5?.02:.07,(d-1)/4.4));lampK+=(k-lampK)*Math.min(1,dt*(k<lampK?20:7))}
  lampL.intensity=S.lamp?(ab.heros.batterie/ab.heros.batterieMax<.1?10*(Math.random()<.1?.2:1):10)*lampK:0;lumieres();plafonniers();portrait();brume.densite((N.habite?.016:.045)*(1-S.zoom*.65));brume.maj(camera,VRAIES,monde.plafonniers,(S.lamp?.5*Math.max(.3,lampK):0)*(1-S.zoom),scene.fog.color,t);
  if(S.lamp&&!fige()){ab.main.user(dt*LAMPE_ALLUMEE);if(ab.heros.batterie<=0){if(cmd.batteries()>0&&cmd.batterie())toast('Batterie changée');else{S.lamp=false;$('bLamp').classList.remove('on');toast('Batterie vide · dans le noir, ils frappent plus fort')}updInv()}}
  muzzle.intensity*=.75;flashSprite.material.opacity*=.7;gun.position.z+=(-.5-gun.position.z)*Math.min(1,dt*12);
  gun.position.y=-.215+bob*.4;gun.rotation.z=S.mt<1?Math.sin(S.mt*Math.PI*2)*.03:0;
  if(direct.actif)direct.maj(dt);if(!ab)return;
  for(const m of MOBS)creatures.animer(m,dt,t,S.pos);
  for(const f of monde.anim)f(t,dt,S.pos);
  dustMat.uniforms.uLamp.value=S.lamp?Math.max(.4,lampK):0;
  if(scanT>=0){scanT+=dt/1.4;scanSph.position.copy(camera.position);scanSph.scale.setScalar(.5+scanT*13);scanSph.material.opacity=Math.max(0,.12*(1-scanT));if(scanT>=1){scanT=-1;scanSph.material.opacity=0}}
  if(scanPanelT>0){scanPanelT-=dt;if(scanPanelT<=0)$('scanp').style.display='none'}
  objTick(dt);bruitsDeSalle(dt);
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').style.opacity=0}
  // survol
  const p=pick(),hv=$('hov'),tp=$('tip');
  if(p&&!S.parle&&!(p.hot&&CB.direct&&direct.presse)&&(p.hot||(p.mob&&!direct.actif))&&!(CB.on&&(p.hot||CB.phase!=='plan'))){const o=p.hot?p.hot.o:p.mob.mk.g;const bx=tmpBox.setFromObject(o);let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for(let i=0;i<8;i++){tmpV.set(i&1?bx.max.x:bx.min.x,i&2?bx.max.y:bx.min.y,i&4?bx.max.z:bx.min.z).project(camera);const sx=(tmpV.x+1)/2*L.w,sy=(1-tmpV.y)/2*L.h;x0=Math.min(x0,sx);y0=Math.min(y0,sy);x1=Math.max(x1,sx);y1=Math.max(y1,sy)}
    x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(L.w,x1);y1=Math.min(L.h,y1);
    hv.style.display='block';hv.style.left=x0-6+'px';hv.style.top=y0-6+'px';hv.style.width=x1-x0+12+'px';hv.style.height=y1-y0+12+'px';hv.style.borderColor=p.mob?'#ff4a3a':'#ffb347';
    tp.style.display=p.hot&&p.hot===cible?.h?'none':'block';/* le bouton du bas le dit déjà */tp.style.left=Math.min(L.w-240,mx*L.w+16)+'px';tp.style.top=my*L.h+16+'px';
    if(p.mob)tp.innerHTML=CB.on?`Tirer sur ${p.mob.nom} ${p.mob.lettre}`:`${p.mob.nom}${p.mob.state==='dort'?(p.mob.type==='sentinelle'?' en veille':' · dort'):''}<small>${p.mob.state==='dort'?'clic : attaquer par surprise':''}</small>`;
    else{const h=p.hot;tp.textContent='';tp.append(h.label);const s=document.createElement('small');s.textContent=h.done&&ouvrable(h)?'déjà fouillé, vide':p.dist>3.4?'approche-toi':(direct.actif?'E : ':'clic ou E : ')+h.verb;tp.append(s)}canvas.style.cursor='pointer'}
  else{hv.style.display='none';tp.style.display='none';canvas.style.cursor='crosshair'}
  etiquettes();
  // marqueurs des objets proches
  let mi=0;const L0=lab(S.x,S.z);
  for(const h of HOT){if(S.parle||h.done||h.hidden||(!ouvrable(h)&&!['sas','grille','purge','personne','borne'].includes(h.pose.genre)))continue;const c=tmpC.copy(hotCenter(h));const d=c.distanceTo(camera.position);if(d>7.5)continue;if(lab(h.cell[0],h.cell[1])!==L0&&d>4.6)continue;
    tmpD.copy(c).sub(camera.position).normalize();ray.set(camera.position,tmpD);ray.far=d-.3;occHits.length=0;if(ray.intersectObjects(blockers,false,occHits).length)continue;
    c.project(camera);if(c.z>1||Math.abs(c.x)>1||Math.abs(c.y)>1)continue;const e=marker(mi++);e.style.display='block';e.style.left=(c.x+1)/2*L.w+'px';e.style.top=(1-c.y)/2*L.h+'px'}
  for(;mi<mkPool.length;mi++)mkPool[mi].style.display='none';
  radioTick(dt);
  {const rate=visor()<30?2.6:S.mt<1||S.marche>.1?1.5:1;const br=Math.max(0,Math.sin(t*rate*1.6));VU.uBreath.value=br*br*Math.min(1,(visor()<40?.9:.45)+(DESTINS[N.destin].souffle||0));patine.temps(t)}
  heartT-=dt;if(visor()<30&&heartT<=0){SFX.heart();heartT=visor()<15?.6:.9}
  VU.uFrost.value+=((visor()<50?(50-visor())/50*.9:0)-VU.uFrost.value)*Math.min(1,dt);
}
  function hud() {
    const set = (id, pc, txt, low) => { $(`v${id}`).textContent = txt; $(`b${id}`).style.width = `${pc}%`; $(`s${id}`).classList.toggle('low', low); $(`s${id}`).classList.toggle('calme', id !== 'o' ? pc > 99 : pc < 1); }, h = ab.heros, c = cmd.contamination(), pb = h.batterie / h.batterieMax * 100;
    set('v', visor(), `${Math.round(visor())} %`, visor() < 35); set('b', pb, `${Math.round(pb)} %`, pb < 20); set('o', c, `${Math.floor(c)} %`, c >= 67); updBag(); updInv();
  }
  // La boussole suit le regard à chaque image : dix fois par seconde, elle sautait quand on tournait. Sa largeur n'est relue que si la fenêtre change.
  let capVu = 9e9;
  function boussole() { if (Math.abs(S.yaw - capVu) < 5e-4 && L.comp) return; capVu = S.yaw; L.comp ||= $('compass').clientWidth; const deg = ((-S.yaw * 180 / Math.PI) % 360 + 360) % 360; $('cstrip').style.transform = `translate3d(${(-(deg / 22.5) * 60 - 16 * 60 + L.comp / 2 - 30).toFixed(1)}px,0,0)`; }
  // Finesse automatique : la règle est dans src/fluidite.js (creerReglage).
const CRANS=[1.5,1.3,1.1,.95,.8,.65];let cran=0,qP=0,qVu=null;
function definir(){const d=Math.min(devicePixelRatio,CRANS[cran]);renderer.setPixelRatio(d);composer.setPixelRatio(d);S.redim=true;
  {const n=[4,4,4,2,2,0][cran];if(composer.renderTarget2.samples!==n){composer.renderTarget2.dispose();composer.renderTarget2.samples=n}} // dans les deux sens : rendre la netteté, c'est aussi rendre le lissage et les ombres
  {const n=cran<4?1024:512;if(lampL.shadow.mapSize.x!==n){lampL.shadow.mapSize.setScalar(n);if(lampL.shadow.map){lampL.shadow.map.dispose();lampL.shadow.map=null}}}
  // Couper les ombres du plafond change toutes les matières, et l'image se fige le temps de les refaire : au dernier cran seulement.
  {const o=cran<5;if(ZENITH[0].castShadow!==o)ZENITH.forEach(l=>{l.castShadow=o;l.shadow.needsUpdate=o})}}
  // La finesse qui convient à cet ordinateur est gardée (src/fluidite.js) : on ne la recherche plus, par à-coups, à chaque visite.
  cran=Math.min(CRANS.length-1,finesse.lire());if(cran)definir();
const reglage=creerReglage({crans:CRANS,cran,densite:()=>devicePixelRatio});
function qualite(){const n=performance.now(),ms=n-qP;qP=n;if(document.hidden)return;const c=reglage.image(ms);if(reglage.ips!==qVu)compter(qVu=reglage.ips);if(c!=null){cran=c;definir();finesse.garder(c);compter(reglage.ips)}}
  // Compteur d'images (Options) : le même que sur la carte, avec la définition du moment.
  let compteur=null;function compter(f){const oui=Boolean(reglages.valeurs.ips);if(!oui&&!compteur)return;if(!compteur){compteur=document.createElement('div');compteur.id='ips';compteur.setAttribute('aria-hidden','true');racine.append(compteur)}
    compteur.hidden=!oui;compteur.textContent=TV.ips.replace('{n}',Math.round(f)).replace('{d}',Math.round(renderer.getPixelRatio()*100))}
  // Tout préparer avant d'entrer (matières, images des créatures) : sinon, la première rencontre faisait un à-coup.
  // Les créatures et les pièces en série ont leur propre matière d'ombre : partagée avec les murs, elle changeait de version selon ce qui passait.
  const [OMBRE_VIVANTS, OMBRE_SERIES] = [0, 1].map(() => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
  function prechauffer() {
    // Toute la scène, impacts et éclats compris. Une lampe éteinte le reste : leur nombre fait partie des matières.
    const remis = [], eteintes = []; scene.traverse((o) => { if (!o.isLight) return; for (let q = o; q; q = q.parent) if (!q.visible) { eteintes.push(o); break; } });
    scene.traverse((o) => { if (o.isInstancedMesh) o.customDepthMaterial ||= OMBRE_SERIES; if (o.isSkinnedMesh) o.customDepthMaterial ||= OMBRE_VIVANTS; remis.push([o, o.visible, o.frustumCulled]); if (!blockers.includes(o)) o.visible = true; o.frustumCulled = false; });
    for (const l of eteintes) l.visible = false;
    // Deux images : Three prépare les ombres avec le compte de lumières de l'image d'avant. À la première, il est faux :
    // la bonne version se compilait plus tard, en pleine partie. Celle-ci est minuscule, elle ne coûte presque rien.
    const petite = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); for (const l of ZENITH) l.shadow.needsUpdate = true;
    renderer.setRenderTarget(petite); renderer.render(scene, camera); renderer.setRenderTarget(null); petite.dispose(); for (const l of ZENITH) l.shadow.needsUpdate = true;
    composer.readBuffer = composer.renderTarget2; composer.writeBuffer = composer.renderTarget1; composer.render();
    for (const [o, v, f] of remis.reverse()) { o.visible = v; o.frustumCulled = f; }
  }
  function lumiereCommune() {
    const power = S.eclaire = courant || S.eclaire;
    KM.neon.emissive.set(power ? 0xffb060 : 0xff3a12); KM.neon.emissiveIntensity = power ? 1.5 : 0.8;
    for (const k in KM) KM[k].envMapIntensity = power ? 0.75 : 0.42; for (const k in M) if ('envMapIntensity' in M[k]) M[k].envMapIntensity = power ? 0.6 : 0.3; KA.envMapIntensity = power ? 1.6 : 1.1;
  }

  const visiere = {
    // Le même moteur prêté au poste de pilotage (src/essaiCockpit.js) : ni second écran, ni second chargement du décor.
    atelier: { THREE, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass, VISOR, renderer, canvas, racine, scene, X, KM, KP, M, T, G, kit, mesh, pieces, chargerArme, qualite, creerMonde, creerNiveauRegles: creerRegles, CELL, HT },
    chargerArme,
    chargerGens(nef) { gens[nef] ||= pieces(`equipage-${nef}`).catch((e) => { delete gens[nef]; throw e; }); return gens[nef]; },
    charger({ epave: ep, ab: a, stats: s, reprise, memo, commandes, arme = '', niveau = null }) {
      visiere.liberer(true); jeton++;
      epave = ep; ab = a; stats = s; cmd = commandes; alea = creerAlea(deriver(ep.graine, 71, Date.now() & 0xffff));
      N = niveau || creerNiveau(ep, a.ennemis); R = creerRegles(N); lab = N.lab; DOORS = N.portes;
      courant = Boolean(N.verrou) && a.ouverts.has('k900');
      const habite = Boolean(N.habite); VU.uVie.value = habite ? 1 : 0; ambiance.color.set(habite ? 0x8fa3b4 : 0x46504c); ambiance.intensity = habite ? 1.05 : 0.5; fill.color.set(habite ? 0xfff0e0 : 0xffd8a8); fill.userData.f = habite ? 0.35 : 1.5; $('app').classList.toggle('paisible', habite); $('app').classList.toggle('chez-nous', Boolean(N.habite?.base)); $('bExit').firstChild.textContent = N.habite?.partir || 'Retour au vaisseau'; const eclaire = habite || courant || (!N.verrou && creerAlea(deriver(ep.graine, 72))() < 0.35);
      monde = creerMonde(X, { niveau: N, regles: R, graine: ep.graine, ouverts: a.ouverts, courant }); scene.add(monde.world); monde.eclairage(eclaire);
      { const D = DESTINS[N.destin], A = D.air, U = dustMat.uniforms; patine.regler(D.patine); U.uAir.value.set(...(A?.couleur || [1, 0.92, 0.8])); U.uChute.value = A?.chute ?? 0.03; U.uPres.value = A?.presence ?? 0.03; }
      ({ HOT, MOBS, blockers } = monde); TOUTES = Object.values(monde.roomLights).flat();
      // Où : la case sauvegardée, sinon celle de la salle où était le héros, sinon le sas.
      const v = /^(\d+),(\d+),([0-3]),(\d+),(\d+)(?:,(\d+))?$/.exec(reprise || '')?.slice(1).map((q) => (q === undefined ? null : Number(q)));
      let { x, z, dir } = N.depart;
      if (v && lab(v[0], v[1]) !== '.') [x, z, dir] = v; else if (!niveau) { const i = segmentEn(ep, a.heros.x, a.heros.y); if (i >= 0 && i !== ep.sas) { [x, z] = N.caseDe(i); dir = 2; } }
      // La vue en coupe ignore les verrous : repris derrière la porte sans courant, le héros serait
      // enfermé. Il repart du sas.
      if (!courant && lab(x, z) === N.verrou) { ({ x, z, dir } = N.depart); a.main.arriver(ep.sas); }
      const pos = W2(x, z);
      Object.assign(S, { x, z, dir, yaw: -dir * Math.PI / 2, yawT: -dir * Math.PI / 2, pos, from: pos.clone(), to: pos.clone(), mt: 1, look: null, tang: 0, marche: 0, lamp: !habite && a.heros.batterie > 0, parle: null, zoom: 0, vu: new Set(), fusees: v ? v[3] : EQUIPEMENT_SORTIE.fusee, leurres: v ? v[4] : EQUIPEMENT_SORTIE.leurre, munitions: v ? v[5] : null,
        flags: {}, visited: new Set([`${x},${z}`]), seenRooms: new Set([lab(x, z)]), scanned: {}, grilles: new Set(), purge: false, path: [], shake: 0, doc: false, dead: false, fini: false, sortie: false, zone: lab(x, z), eclaire, redim: true });
      for (const id in N.zones) for (const [cx, cz] of N.zones[id].cases) { const i = N.segDe(cx, cz); if (i >= 0 && a.visitees.has(i)) { S.visited.add(`${cx},${cz}`); S.seenRooms.add(id); if (!dormeurs(id).length) S.flags[`t${N.zones[id].t}`] = 1; } }
      // Devant une salle, la coursive n'est à aucun segment : vue si la salle l'est.
      for (const k in DOORS) { const c = [lab(...DOORS[k].a), lab(...DOORS[k].b)]; for (const [i, j] of [[0, 1], [1, 0]]) if (N.zones[c[i]]?.t === 'c' && c[j][0] === 'r' && S.seenRooms.has(c[j])) S.seenRooms.add(c[i]); }
      // Ce qui était écouté et armé, et la salle d'un combat interrompu.
      const [combat = '', ecoutees = '', grilles = '', purge = ''] = (memo || '').split('|');
      for (const id of ecoutees.split(',')) if (N.zones[id]) S.scanned[id] = reading(id);
      for (const id of grilles.split(',')) if (N.zones[id]) S.grilles.add(id);
      S.purge = purge === '1';
      // Reprise dans une salle encore occupée : on savait qu'ils étaient là.
      if (dormeurs(S.zone).length) S.scanned[S.zone] = reading(S.zone);
      Object.assign(CB, { on: false, phase: '', plan: [], fermees: new Set(), mobs: [], hover: null, hk: null, hc: null });
      for (const c of ['docov', 'loot', 'cbtbar']) $(c).classList.remove('on'); $('app').classList.remove('combat', 'eux'); $('etqs').replaceChildren(); etiq.clear(); $('hud').classList.remove('dead'); $('noir').style.opacity = 0; $('app').classList.remove('tombe', 'part', 'arrive'); void $('noir').offsetWidth; $('app').classList.add('arrive'); enMain.visible = true; $('scanp').style.display = 'none'; $('toast').style.opacity = 0; $('bLamp').classList.toggle('on', S.lamp);
      RQ.length = 0; RC = null; $('radio').style.display = 'none'; cracks = []; for (let k = 0; k < Math.floor((100 - visor()) / 22); k++) addCrack(Math.random() * 2 - 1);
      scanT = -1; FL.t = -1; PURGE.t = 0; flareL.intensity = 0; flareL.distance = 16; fzV = 0; bagH = ''; mapT = hudT = 0; pLife.fill(0); for (let i = 0; i < PN; i++) pPos[i * 3 + 1] = -50; pCol.fill(0); eclatsT.changer(); ichor.vider();
      scene.fog.color.copy(monde.FOGC[N.zones[S.zone].t]); lumiereCommune(); cadrerCarte(); monde.lotsMaj(x, z, true); setObj(); $('room').textContent = zoneDe(S.zone).nom; sons.salle(SALLES[zoneDe(S.zone).t]?.retour); updInv();
      camera.position.set(pos.x, 1.62, pos.z); mesure = 0; resize(); hud(); boussole();
      dialogue.fermer(); PQ.h = null; gun.visible = !habite; prendreArme(arme); direct.charger(habite ? 'tour' : reglages.valeurs.combatEpave, CB, arme); $('app').classList.remove('parle'); $('app').classList.toggle('habite', habite);
      if (habite) { if (!reprise && N.habite.accueil) say(...N.habite.accueil); } else if (!reprise) { say(K, auHasard(DESTINS[N.destin].arrivee || TV.salles.S)); plusTard(function ecoute() { if (CB.direct || direct.conseille) { plusTard(ecoute, 1500); return; } if (!CB.on) toast(doigt ? DOIGT.mots.ecoute : 'Avant d\'ouvrir une porte, écoute : Résonance (R)'); }, 2500); }
      prechauffer(); cmd.changement(); $('app').focus({ preventScroll: true });
      // La souris a été prise dès le clic sur « Aborder » (ecranAbordage.js) : la visière la garde, on regarde tout de suite librement.
      voulue = Boolean(document.pointerLockElement);
      // Recharger la page ne rendort personne.
      if (combat) { const l = dormeurs(combat); startCombat('reveil', l.length ? l : dormeurs(S.zone)); }
    },
    image(dt, actif = true) {
      if (!ab) return; resize(); suivreSouris(); if (actif) qualite();
      const vrai = actif ? Math.min(0.1, dt) : 0, d = vrai * direct.rythme(vrai); temps += d; if (d) avancer(d);
      composer.readBuffer = composer.renderTarget2; composer.writeBuffer = composer.renderTarget1; // la scène toujours dans la cible qui porte la profondeur (sinon une image sur deux est noire)
      composer.render();
    },
    get enJeu() { return Boolean(ab) && !gele() && !fige(); },
    get enCombat() { return CB.on; },
    get arme() { return Boolean(ab) && direct.actif && !occupe(); }, get direct() { return direct; }, tourner,
    auDoigt(oui) { doigt = prise = oui; mx = my = 0.5; mouse.set(0, 0); for (const c of ['prise', 'doigt']) $('app').classList.toggle(c, oui); },
    position: () => `${S.x},${S.z},${S.dir},${S.fusees},${S.leurres}${S.munitions == null ? '' : `,${Math.min(999, S.munitions)}`}`,
    memoire() { const eveil = new Set(CB.on ? alive().map((m) => m.zone) : []); return `${eveil.size ? CB.zone : ''}|${Object.keys(S.scanned).filter((id) => !eveil.has(id)).join(',')}|${[...S.grilles].join(',')}|${S.purge ? 1 : 0}`; },
    fin() { S.dead = true; S.tombe = { t: 0, y: camera.position.y, x: camera.rotation.x, pose: gun.position.clone(), rz: gun.rotation.z, sol: false, lampe: lampL.intensity, plein: fill.intensity, cote: S.coupDe < 0 ? 1 : -1 }; $('flash').style.opacity = 0; $('hud').classList.add('dead'); $('app').classList.add('tombe'); $('app').classList.remove('combat', 'eux'); },
    journal(texte, genre) { if (genre !== 'alerte' || !ab) return; if (CB.direct && direct.blesse(texte)) return; toast(texte); },
    liberer(garderSouris) { patine.regler(null); sons.salle(); dialogue.fermer(); direct.liberer(); if (!garderSouris) rendre(); voulue = false; tenues.clear(); vit.set(0, 0); jeton++; for (const h of HOT) h.tex?.dispose(); cible = null; penche = 0; monde?.liberer(); creatures.liberer(); monde = null; ab = null; HOT = []; MOBS = []; blockers = []; TOUTES = []; closeDoc(); },
    essai: {
      get S() { return S; }, get CB() { return CB; }, get N() { return N; }, get R() { return R; }, get mobs() { return MOBS; }, get objets() { return HOT; }, get memoire() { return renderer.info.memory; }, racine,
      agir: (id) => agir(HOT.find((h) => h.id === id)), scan, allerCase, agirCombat, finTour, sim, gestes, vue: (o = {}) => { if ('tang' in o) S.tang = o.tang; }, combat: (kind, zone) => startCombat(kind, dormeurs(zone)),
      ou, bruitsDeSalle,
      regarder(x, z, dir) { Object.assign(S, { x, z, dir, yaw: -dir * Math.PI / 2, yawT: -dir * Math.PI / 2, mt: 1, tang: 0, path: [], pos: W2(x, z) }); arrive(); },
      get direct() { return direct; }, get creatures() { return creatures; }, patine, get monde() { return monde; }, get dialogue() { return dialogue; }, REGLAGE, parler: (qui) => parler(HOT.find((h) => h.pose.qui === qui)), get prise() { return prise; }, tenir(a, oui = true) { if (oui) tenues.set(a, a); else tenues.delete(a); },
      avancer(s) { for (let t = 0; t < s && ab; t += 0.05) avancer(0.05); },
      avancer1(d) { const k = d * direct.rythme(d); temps += k; if (ab) avancer(k); }, // une image, au rythme du combat en direct
      get moteur() { return { THREE, renderer, composer, scene, camera, brume, bloom, visorPass, KM, VU }; },
      set rendu(d) { renderer.setPixelRatio(d); composer.setPixelRatio(d); S.redim = true; },
    },
  };
  // À zéro, on tombe : les genoux lâchent, l'arme échappe, le casque cogne le sol du côté opposé au coup, et le noir gagne par les bords. Ce qui vous a eu est toujours là.
  const CHUTE = { duree: 0.62, sol: 0.3, roule: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.12 : 0.95, noir: 1.25 };
  function tomberHeros(dt, t) {
    const c = S.tombe; c.t += dt; const k = Math.min(1, c.t / CHUTE.duree), q = k * k, r = c.t - CHUTE.duree, rebond = r > 0 && r < 0.26 ? Math.sin(r / 0.26 * Math.PI) * 0.045 : 0;
    camera.position.y = c.y + (CHUTE.sol - c.y) * q + rebond; camera.rotation.set(c.x + (0.16 - c.x) * q, camera.rotation.y, c.cote * CHUTE.roule * q * (1 - rebond * 1.5), 'YXZ');
    gun.position.set(c.pose.x + 0.1 * q, c.pose.y - 0.5 * q, c.pose.z - 0.06 * q); gun.rotation.z = c.rz - 0.9 * q; enMain.visible = k < 0.5;
    if (k >= 1 && !c.sol) { c.sol = true; SFX.bump(); SFX.crack(); addCrack(c.cote * 0.5); $('hud').classList.remove('glitch'); void $('hud').offsetWidth; $('hud').classList.add('glitch'); }
    const l = c.t < CHUTE.duree ? 1 - 0.88 * Math.min(1, k * 2.5) : 0.35 * (Math.random() < 0.12 ? 0.3 : 1); lampL.intensity = Math.min(3.5, c.lampe) * l; fill.intensity = c.plein * l; // la lampe flanche, puis grésille
    const n = Math.max(0, Math.min(1, (c.t - 0.35) / CHUTE.noir)); $('noir').style.opacity = n * n * (3 - 2 * n);
    for (const m of MOBS) creatures.animer(m, dt, t, S.pos); for (const f of monde.anim) f(t, dt, S.pos);
  }
  function avancer(dt) {
    const t = temps; if (!gele()) update(dt, t); else if (S.dead && S.tombe) tomberHeros(dt, t); else { if (S.fini && S.pasFinal < 0.45) { S.pasFinal += dt; camera.translateZ(-dt * 1.3); } // on franchit le sas pendant que le noir se ferme
      radioTick(dt); if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0; } }
    mapT -= dt; if (mapT <= 0) { drawMap(); mapT = 0.033; } if (lootT > 0) { lootT -= dt; if (lootT <= 0) $('loot').classList.remove('on'); }
    fzV += ((direct.actif ? direct.ralenti * 0.8 : CB.on ? (CB.phase === 'plan' ? 1 : CB.phase === 'intro' ? 0.5 : 0) : 0) - fzV) * Math.min(1, dt * 4); VU.uFreeze.value = fzV;
    if (VU.uRipple.value >= 0) { VU.uRipple.value += dt / 0.9; if (VU.uRipple.value > 1) VU.uRipple.value = -1; }
    const fov = 72 - fzV * 5 - direct.zoom * 24 - (S.zoom || 0) * 24; if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    flareL.intensity *= 0.25 ** dt; fxTick(dt, t); VU.uT.value = t; VU.uFlash.value *= 0.012 ** dt; VU.uYaw.value = S.yaw; dustMat.uniforms.uT.value = t; dustMat.uniforms.uCam.value.copy(camera.position);
    boussole(); hudT -= dt; if (hudT <= 0 && ab) { hud(); hudT = 0.1; }
  }
  return visiere;
}
