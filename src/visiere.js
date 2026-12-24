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
// visiere.liberer() : rend la mémoire de l'épave ; visiere.essai : pour les essais.
//
// Règles : src/visiereRegles.js (combat à temps figé) ; plan : src/visiereNiveau.js ;
// 3D : visiereMonde.js, visiereCreatures.js, visiereMatieres.js ; carte tactique :
// visiereTactique.js. Chiffres et textes : data/visiere.js.
// Aucun réflexe n'est demandé : quand on est repéré, le temps se fige et le joueur prépare sa
// réponse avec ce que l'épave offre (portes, purge, plancher électrifié, fusée, leurre).

import { tirer } from './pellicule.js';
import { audio } from './audio.js';
import { entree } from './entree.js';
import { surveillerContexte } from './contexte3d.js';
import { segmentEn } from './abordageGen.js';
import { creerNiveau, DIRS, cleArete } from './visiereNiveau.js';
import { creerRegles } from './visiereRegles.js';
import { creerMonde, CELL, HT } from './visiereMonde.js';
import { creerMatieres } from './visiereMatieres.js';
import { creerCreatures } from './visiereCreatures.js';
import { creerTactique } from './visiereTactique.js';
import { CSS, HTML } from './visiereVue.js';
import { creerAlea, deriver } from './alea.js';
import { COMBAT, SONDE, LAMPE_ALLUMEE, EQUIPEMENT_SORTIE, TEXTES_VISIERE as TV } from '../data/visiere.js';
import { ENNEMIS_ABORDAGE } from '../data/ennemisAbordage.js';
import { JOURNAUX } from '../data/textesAbordage.js';

const K = 'KAEL';
const FICHIERS = ['murs', 'baies', 'sols', 'portes', 'objets', 'arme', 'essaim', 'nid', 'equipement'];
const fenetreOuverte = () => Boolean(document.querySelector('dialog[open]'));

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
  { let n = 0; const ld = new GLTFLoader(), q = new URL(import.meta.url).search;
    await Promise.all(FICHIERS.map(async (f) => {
      const g = await ld.loadAsync(new URL(`../assets/modeles/decor/${f}.glb`, import.meta.url).href + q);
      for (const o of g.scene.children.slice()) {
        const parts = []; o.updateMatrixWorld(true);
        o.traverse((m) => {
          if (!m.isMesh) return; const k = m.material.name;
          if (!KM[k]) { const a = KM[k] = m.material; if (a.roughnessMap) { a.aoMap = a.roughnessMap; for (const t of [a.map, a.normalMap, a.roughnessMap]) if (t) t.anisotropy = 4; } }
          parts.push({ g: m.geometry, m: KM[k] });
        });
        KP[o.name] = parts;
      }
      progres(++n / FICHIERS.length);
    })); }
  KM.temoin.color.set(0x140a02); KM.temoin.emissive.set(0xffa030); KM.temoin.emissiveIntensity = 1.6;
  KM.neon.color.set(0x140a02); KM.oeil.color.set(0x140a02); KM.oeil.emissive.set(0xffb060); KM.oeil.emissiveIntensity = 5;

  // --- Rendu -------------------------------------------------------------------------------
// V3 : relief sans NaN. three r160 normalise dFdx(position) : nul sur certains pixels, il donne un NaN
// que le halo étale sur tout l'écran. Même calcul, protégé.
THREE.ShaderChunk.bumpmap_pars_fragment=THREE.ShaderChunk.bumpmap_pars_fragment
 .replace('vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );','vec3 vSigmaX = dFdx( surf_pos.xyz ); vSigmaX *= inversesqrt( max( dot( vSigmaX, vSigmaX ), 1e-20 ) );')
 .replace('vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );','vec3 vSigmaY = dFdy( surf_pos.xyz ); vSigmaY *= inversesqrt( max( dot( vSigmaY, vSigmaY ), 1e-20 ) );')
 .replace('return normalize( abs( fDet ) * surf_norm - vGrad );','vec3 nB = abs( fDet ) * surf_norm - vGrad; return dot( nB, nB ) > 1e-12 ? normalize( nB ) : surf_norm;');
  const canvas = $('gl');
tirer(THREE);
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});surveillerContexte(canvas);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color(0x020101);
scene.fog=new THREE.FogExp2(0x040302,0.052);
const camera=new THREE.PerspectiveCamera(72,1,0.05,80);scene.add(camera);
scene.add(new THREE.HemisphereLight(0x3a3040,0x0a0604,0.35));
const composer=new EffectComposer(renderer);
composer.addPass(new RenderPass(scene,camera));
// garde-fou : un pixel invalide (NaN) que le halo étalerait sur tout l'écran est remis au noir
composer.addPass(new ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);if(any(isnan(c))||any(isinf(c)))c=vec4(0.,0.,0.,1.);gl_FragColor=vec4(min(c.rgb,vec3(64.)),c.a);}`}));
const bloom=new UnrealBloomPass(new THREE.Vector2(512,512),0.7,0.55,0.72);composer.addPass(bloom);
composer.addPass(new OutputPass());
/* -------- V3 : passe de la visière (dernière passe, une seule) --------
   grain, légère aberration sur les bords, buée et givre, reflet qui glisse avec la tête,
   éclairs (fusée, grille), et l'effet « temps figé » (désaturé, froid, onde). */
const VISOR={uniforms:{tDiffuse:{value:null},uT:{value:0},uFreeze:{value:0},uRipple:{value:-1},uFlash:{value:0},uFlashCol:{value:new THREE.Color(1,1,1)},uBreath:{value:0},uFrost:{value:0},uYaw:{value:0},uRes:{value:new THREE.Vector2(1,1)},uGrain:{value:.04}},
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform float uT,uFreeze,uRipple,uFlash,uBreath,uFrost,uYaw,uGrain;uniform vec3 uFlashCol;uniform vec2 uRes;varying vec2 vUv;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n2(p);p*=2.03;a*=.5;}return v;}
 void main(){vec2 uv=vUv,c=uv-.5;float asp=uRes.x/uRes.y;float r=length(c*vec2(asp,1.));
  if(uRipple>=0.){float d=r-uRipple*1.3;float k=exp(-d*d*120.)*(1.-uRipple);uv+=c/(r+.001)*k*.03;}
  float fogM=uBreath*smoothstep(.62,.0,length((uv-vec2(.5,-.08))*vec2(1.,1.55)))*(.45+.55*fbm(uv*vec2(7.,5.)+vec2(0.,uT*.06)));
  fogM=max(fogM,uFrost*smoothstep(.22,.8,r)*(.55+.45*fbm(uv*vec2(9.,7.))));
  vec2 ab=c*(.0016+.006*uFreeze+.004*r*r);
  vec3 col=vec3(texture2D(tDiffuse,uv+ab).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-ab).b);
  if(fogM>.01){vec2 px=(2.+fogM*5.)/uRes;vec3 b=col+texture2D(tDiffuse,uv+vec2(px.x,0.)).rgb+texture2D(tDiffuse,uv-vec2(px.x,0.)).rgb+texture2D(tDiffuse,uv+vec2(0.,px.y)).rgb+texture2D(tDiffuse,uv-vec2(0.,px.y)).rgb;
   col=mix(col,b*.2,clamp(fogM*1.7,0.,1.));col=mix(col,vec3(.70,.72,.73),fogM*.3);}
  float l=dot(col,vec3(.299,.587,.114));vec3 fr=vec3(l)*vec3(.6,.86,1.18)+vec3(0.,.012,.03);
  fr*=.93+.07*sin(gl_FragCoord.y*1.2+uT*5.);col=mix(col,fr,uFreeze*.85);
  float s=fract(uv.x*.7+uv.y*.45+uYaw*.11);col+=vec3(1.,.9,.75)*smoothstep(.42,.47,s)*smoothstep(.56,.47,s)*.03*(1.-uFreeze);
  col+=uFlashCol*uFlash*(1.-r*.6);
  col+=(h(gl_FragCoord.xy+fract(uT*7.)*vec2(91.,37.))-.5)*uGrain*(1.+uFreeze*.8);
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
  function kit(n, sc = 1) { const g = new THREE.Group(); for (const q of KP[n]) { const o = new THREE.Mesh(q.g, q.m); o.castShadow = o.receiveShadow = true; o.scale.setScalar(sc); g.add(o); } return g; }
  const KA = KM.arme.clone(); KA.color.set(0xb4b4b4);

  // Quatre vraies lumières seulement (chacune coûte sur tout l'écran) : les plus proches ;
  // elles s'effacent avant de changer de place, donc rien ne saute.
  const VRAIES = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffffff, 0, 11, 1.6); scene.add(l); return l; });
  let TOUTES = [];
  function lumieres() {
    const o = camera.position; for (const l of TOUTES) l.d = Math.hypot(l.position.x - o.x, l.position.z - o.z);
    TOUTES.sort((a, b) => a.d - b.d); const lim = TOUTES[4] ? TOUTES[4].d : 99;
    VRAIES.forEach((v, i) => { const l = TOUTES[i]; if (!l) { v.intensity = 0; return; } v.position.copy(l.position); v.color.copy(l.color); v.distance = l.distance; v.intensity = l.intensity * Math.min(1, (lim - l.d) / 2.5); });
  }
/* -------- lampe du casque -------- */
const lampL=new THREE.SpotLight(0xfff1dc,16,26,.54,.6,.95);lampL.position.set(.12,-.04,-1.12);lampL.castShadow=true;lampL.shadow.mapSize.set(1024,1024);lampL.shadow.bias=-.0006;lampL.shadow.camera.near=.2;
camera.add(lampL);const lampT=new THREE.Object3D();lampT.position.set(0,-.2,-5);camera.add(lampT);lampL.target=lampT;
const fill=new THREE.PointLight(0xffd8a8,1.5,7,1.8);fill.position.set(0,0,0);camera.add(fill);

/* -------- arme (C-14) -------- */
const gun=new THREE.Group();camera.add(gun);gun.position.set(.235,-.215,-.5);gun.rotation.set(.03,.10,0);
{const a=kit('arme',.95/6);a.traverse(o=>{if(o.material===KM.arme)o.material=KA});gun.add(a)}
const muzzle=new THREE.PointLight(0xffc070,0,6,2);muzzle.position.set(0,.02,-.66);gun.add(muzzle);
const flashSprite=new THREE.Mesh(new THREE.PlaneGeometry(.16,.16),new THREE.MeshBasicMaterial({color:0xffd08a,map:(()=>{const[c,g]=cv(64,64);const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'#fff');r.addColorStop(.3,'rgba(255,200,120,.8)');r.addColorStop(1,'rgba(255,150,50,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})(),transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));flashSprite.position.set(0,.011,-.6);gun.add(flashSprite);
gun.traverse(o=>{if(o.isMesh)o.castShadow=false});
/* -------- poussière : fine, partout, et qui s'allume dans le faisceau de la lampe --------
   Tout se calcule dans le shader (dérive, retour autour du joueur) : rien à mettre à jour côté JS. */
const dustN=2400,dustG=new THREE.BufferGeometry(),dp=new Float32Array(dustN*3),dr=new Float32Array(dustN);
for(let i=0;i<dustN;i++){dp[i*3]=(Math.random()-.5)*14;dp[i*3+1]=Math.random()*HT;dp[i*3+2]=(Math.random()-.5)*14;dr[i]=Math.random()}
dustG.setAttribute('position',new THREE.BufferAttribute(dp,3));dustG.setAttribute('rnd',new THREE.BufferAttribute(dr,1));
const dustMat=new THREE.ShaderMaterial({uniforms:{uT:{value:0},uCam:{value:new THREE.Vector3()},uLamp:{value:1},uPx:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:`attribute float rnd;uniform float uT,uLamp,uPx;uniform vec3 uCam;varying float vA;
  void main(){vec3 p=position;p.y=mod(p.y+uT*(.015+.03*rnd),${HT.toFixed(1)});p.x+=sin(uT*.3+rnd*40.)*.18;p.z+=cos(uT*.23+rnd*30.)*.18;
   p.xz=uCam.xz+mod(p.xz-uCam.xz+7.,14.)-7.;
   vec4 mv=viewMatrix*vec4(p,1.);float dist=-mv.z;float c=dot(normalize(mv.xyz),vec3(-.04,-.02,-.999));
   float beam=smoothstep(.885,.985,c)*smoothstep(12.,.6,dist)*uLamp;
   vA=.03+beam*1.2;gl_PointSize=uPx*(1.+rnd*1.4)*(1.+beam*1.2)*2.2/max(dist,.25);gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`varying float vA;void main(){float a=smoothstep(.5,0.,length(gl_PointCoord-.5));gl_FragColor=vec4(vec3(1.,.92,.8)*a*vA,1.);}`});
const dust=new THREE.Points(dustG,dustMat);dust.frustumCulled=false;scene.add(dust);
/* -------- V3 : étincelles, ichor, débris : une seule réserve de particules, rien de créé en jeu -------- */
const PN=700,pG=new THREE.BufferGeometry(),pPos=new Float32Array(PN*3),pCol=new Float32Array(PN*3),pBase=new Float32Array(PN*3),pVel=new Float32Array(PN*3),pLife=new Float32Array(PN),pMax=new Float32Array(PN),pGrav=new Float32Array(PN),pDrag=new Float32Array(PN);
for(let i=0;i<PN;i++)pPos[i*3+1]=-50;
pG.setAttribute('position',new THREE.BufferAttribute(pPos,3));pG.setAttribute('color',new THREE.BufferAttribute(pCol,3));
const parts=new THREE.Points(pG,new THREE.PointsMaterial({size:.06,vertexColors:true,map:T.glow,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));parts.frustumCulled=false;scene.add(parts);
let pNext=0,pLive=0;const _pc=new THREE.Color();
function emit(x,y,z,n,col,spd,life,grav=-6,drag=1.5,vx=0,vy=0,vz=0){_pc.set(col);for(let k=0;k<n;k++){const i=pNext,j=i*3;pNext=(pNext+1)%PN;
  pPos[j]=x;pPos[j+1]=y;pPos[j+2]=z;const a=Math.random()*6.283,u=Math.random()*2-1,r=Math.sqrt(1-u*u),s=spd*(.3+Math.random()*.7);
  pVel[j]=vx+Math.cos(a)*r*s;pVel[j+1]=vy+u*s;pVel[j+2]=vz+Math.sin(a)*r*s;pLife[i]=pMax[i]=life*(.5+Math.random()*.5);pGrav[i]=grav;pDrag[i]=drag;
  pBase[j]=_pc.r;pBase[j+1]=_pc.g;pBase[j+2]=_pc.b}pLive=1}
function partTick(dt){if(!pLive)return;let any=0;for(let i=0;i<PN;i++){if(pLife[i]<=0)continue;pLife[i]-=dt;const j=i*3;if(pLife[i]<=0){pPos[j+1]=-50;pCol[j]=pCol[j+1]=pCol[j+2]=0;continue}any=1;
  const dg=Math.max(0,1-pDrag[i]*dt);pVel[j]*=dg;pVel[j+1]=pVel[j+1]*dg+pGrav[i]*dt;pVel[j+2]*=dg;pPos[j]+=pVel[j]*dt;pPos[j+1]+=pVel[j+1]*dt;pPos[j+2]+=pVel[j+2]*dt;
  if(pPos[j+1]<.01){pPos[j+1]=.01;pVel[j+1]*=-.3;pVel[j]*=.6;pVel[j+2]*=.6}const k=pLife[i]/pMax[i];pCol[j]=pBase[j]*k;pCol[j+1]=pBase[j+1]*k;pCol[j+2]=pBase[j+2]*k}
  pG.attributes.position.needsUpdate=true;pG.attributes.color.needsUpdate=true;if(!any)pLive=0}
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
function throwFlare(){FL.t=0;FL.from.set(camera.position.x,1.35,camera.position.z);FL.to.set(S.pos.x-Math.sin(S.yaw)*1.4,.07,S.pos.z-Math.cos(S.yaw)*1.4);flash(.9,0xfff0d8)}
function fxTick(dt,t){
  for(const tr of trPool)if(tr.a>0){tr.a-=dt*6;tr.tl.material.opacity=Math.max(0,tr.a)}
  if(FL.t>=0){FL.t+=dt;const k=Math.min(1,FL.t/.45);flareS.position.lerpVectors(FL.from,FL.to,k);flareS.position.y+=Math.sin(k*Math.PI)*.5;
    flareL.position.copy(flareS.position);flareL.position.y+=.25;const I=flareL.intensity/90;flareS.material.opacity=Math.min(1,I*1.6);flareS.scale.setScalar(.25+I*.6*(.8+Math.random()*.4));
    if(I>.06&&Math.random()<.8)emit(flareS.position.x,flareS.position.y,flareS.position.z,2,0xffd8a0,1.4,.45,-4,1);if(I<.01){FL.t=-1;flareS.material.opacity=0}}
  if(PURGE.t>0){PURGE.t-=dt;S.shake=Math.max(S.shake,.18);for(let k=0;k<5;k++)emit(PURGE.b.x0+Math.random()*(PURGE.b.x1-PURGE.b.x0),.1+Math.random()*2.6,PURGE.b.z0+Math.random()*(PURGE.b.z1-PURGE.b.z0),1,k%2?0x8a8070:0xc08a50,.6,.9,0,.2,0,0,-9-Math.random()*6)}
  partTick(dt)}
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
  let AC = null, master = null, breathG = null, souffle = null, heartT = 0;
  function sonPret() {
    if (AC || !audio.contexte) return;
    AC = audio.contexte; master = AC.createGain(); master.gain.value = 0.8; master.connect(audio.bus.effets);
  }
  function respirer(oui) {
    if (oui && !souffle && AC) {
      const wb = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate), wd = wb.getChannelData(0); for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
      souffle = AC.createBufferSource(); souffle.buffer = wb; souffle.loop = true;
      const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.7; breathG = AC.createGain(); breathG.gain.value = 0;
      souffle.connect(bp).connect(breathG).connect(audio.bus.ambiance); souffle.start();
    } else if (!oui && souffle) { souffle.stop(); breathG.disconnect(); souffle = null; breathG = null; }
  }
function env(g,a,peak,dur,t0=AC.currentTime){g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(peak,t0+a);g.gain.exponentialRampToValueAtTime(.0001,t0+dur)}
function tone(f,dur,type='sine',vol=.15,f2){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(f,AC.currentTime);if(f2)o.frequency.exponentialRampToValueAtTime(f2,AC.currentTime+dur);env(g,.01,vol,dur);o.connect(g).connect(master);o.start();o.stop(AC.currentTime+dur+.05)}
function nz(dur,f,q,vol,type='bandpass',f2){if(!AC)return;const b=AC.createBuffer(1,AC.sampleRate*dur,AC.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const s=AC.createBufferSource();s.buffer=b;const fl=AC.createBiquadFilter();fl.type=type;fl.frequency.setValueAtTime(f,AC.currentTime);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,AC.currentTime+dur);fl.Q.value=q;const g=AC.createGain();env(g,.005,vol,dur);s.connect(fl).connect(g).connect(master);s.start()}
const SFX={
 step:()=>{nz(.12,180,1,.25,'lowpass');tone(70,.1,'sine',.08)},
 bump:()=>{tone(90,.15,'square',.06);nz(.1,300,2,.15)},
 turn:()=>nz(.15,900,3,.03),
 blip:()=>tone(1400+Math.random()*200,.03,'square',.015),
 shot:()=>{nz(.18,1800,.8,.4,'lowpass',300);tone(120,.15,'sawtooth',.12,40)},
 crack:()=>{nz(.25,4000,1,.5,'highpass');tone(2400,.06,'square',.08,600);setTimeout(()=>nz(.4,2500,2,.12,'bandpass',800),60)},
 hit:()=>{nz(.12,600,2,.3);tone(200,.1,'sawtooth',.1,80)},
 screech:()=>{if(!AC)return;const o=AC.createOscillator(),g=AC.createGain(),f=AC.createBiquadFilter();o.type='sawtooth';o.frequency.setValueAtTime(900,AC.currentTime);o.frequency.linearRampToValueAtTime(1500,AC.currentTime+.15);o.frequency.linearRampToValueAtTime(700,AC.currentTime+.45);
   const l=AC.createOscillator(),lg=AC.createGain();l.frequency.value=38;lg.gain.value=180;l.connect(lg).connect(o.frequency);l.start();l.stop(AC.currentTime+.6);f.type='bandpass';f.frequency.value=1600;f.Q.value=3;env(g,.03,.18,.55);o.connect(f).connect(g).connect(master);o.start();o.stop(AC.currentTime+.6)},
 groan:()=>{tone(85,1.2,'sawtooth',.12,55);nz(1,300,4,.1)},
 die:()=>{nz(.6,800,1,.25,'lowpass',100);tone(300,.5,'sawtooth',.08,60)},
 door:()=>nz(.6,400,1.5,.15,'bandpass',1400),
 scan:()=>{if(!AC)return;tone(880,1.4,'sine',.14,440);const d=AC.createDelay();d.delayTime.value=.32;const fb=AC.createGain();fb.gain.value=.45;const o=AC.createOscillator(),g=AC.createGain();o.frequency.value=1320;env(g,.005,.1,.25);o.connect(g);g.connect(master);g.connect(d);d.connect(fb).connect(d);d.connect(master);o.start();o.stop(AC.currentTime+.3)},
 pick:()=>{tone(660,.08,'triangle',.1);setTimeout(()=>tone(990,.12,'triangle',.1),80)},
 power:()=>{tone(40,2.5,'sawtooth',.18,220);setTimeout(()=>nz(1.5,200,1,.2,'lowpass',3000),300);setTimeout(()=>tone(440,.6,'triangle',.1),2300)},
 radio:()=>{nz(.15,2500,5,.06);tone(1800,.05,'square',.02)},
 heart:()=>{tone(55,.12,'sine',.25);setTimeout(()=>tone(50,.12,'sine',.18),180)},
 buzz:()=>{nz(.09,3400,4,.06);setTimeout(()=>nz(.05,2600,4,.04),70)},
 alarm:()=>{tone(620,.18,'square',.05);setTimeout(()=>tone(620,.18,'square',.05),260)}};
  const buzz0 = SFX.buzz; SFX.buzz = () => { if (buzzT <= 0) { buzz0(); buzzT = 1.2; } };

  // --- État de l'abordage ----------------------------------------------------------------------
  let N = null, R = null, ab = null, cmd = null, stats = null, monde = null, epave = null, alea = null;
  let HOT = [], MOBS = [], blockers = [], DOORS = {}, courant = false, jeton = 0;
  let lab = () => '.';
  const L = { w: 0, h: 0, x: 0, y: 0 }; // zone d'affichage
  const S = {};
  const X = { THREE, M, T, G, KP, KM, kit, mesh, props, screenTex, decalTex, starMat, mergeGeometries, emit, SFX, S };
  const creatures = X.creatures = creerCreatures(X);
  const CB = { on: false, round: 0, pa: 0, plan: [], fermees: new Set(), aveugles: new Set(), phase: '', mode: null, hover: null, hk: null, hc: null, resiste: {}, mobs: [], heros: [0, 0] };
  const V = { get N() { return N; }, get R() { return R; }, CB, S };
  const tactique = creerTactique($('cmap'), V);
  const zoneDe = (id) => N.zones[id];
  // Attentes : abandonnées si l'épave est quittée entre-temps.
  const plusTard = (fn, ms) => { const j = jeton; setTimeout(() => { if (j === jeton && ab) fn(); }, ms); };
  const wait = (ms) => new Promise((r) => { plusTard(r, ms); });
  const gele = () => Boolean(S.doc || S.dead || S.fini || (CB.on && CB.phase === 'plan'));

const RQ=[];let RC=null,rTyped=0,rWait=0;
function say(who,text,choices){RQ.push({who,text,choices});if(!RC)nextRadio()}
function nextRadio(){RC=RQ.shift()||null;const r=$('radio');if(!RC){r.style.display='none';return}
  r.style.display='block';r.className='pe '+(RC.who===K?'k':RC.who.startsWith('???')||RC.who.includes('YS0')?'x':'');r.querySelector('.who').textContent=RC.who;r.querySelector('.txt').textContent='';r.querySelector('.ch').innerHTML='';r.querySelector('.more').textContent='';rTyped=0;rWait=0;if(RC.who!==K)SFX.radio()}
function radioTick(dt){if(!RC)return;const tx=RC.text;if(rTyped<tx.length){const prev=Math.floor(rTyped);rTyped=Math.min(tx.length,rTyped+dt*46);const n=Math.floor(rTyped);$('radio').querySelector('.txt').textContent=tx.slice(0,n);if(n>prev&&n%3===0&&RC.who!==K)SFX.blip();
    if(n===tx.length)radioDone();return}
  if(RC.choices)return;rWait+=dt;if(rWait>Math.max(3,tx.length*.05))nextRadio()}
function radioDone(){const r=$('radio');r.querySelector('.txt').textContent=RC.text;if(RC.choices){const ch=r.querySelector('.ch');ch.innerHTML='';RC.choices.forEach(([t,fn])=>{const b=document.createElement('button');b.textContent=t;b.onclick=e=>{e.stopPropagation();const f=fn;RC.choices=null;nextRadio();f&&f()};ch.appendChild(b)})}
  else r.querySelector('.more').textContent='clic pour passer'}
$('radio').addEventListener('click',()=>{if(!RC)return;if(rTyped<RC.text.length){rTyped=RC.text.length;radioDone()}else if(!RC.choices)nextRadio()});
  const ONCE = (k, fn) => { if (S.flags[k]) return; S.flags[k] = 1; fn(); };
  const auHasard = (l) => l[Math.floor(alea() * l.length)];

  // --- Interface -----------------------------------------------------------------------------
  function openDoc(t, m, ps) { S.doc = true; $('dt').textContent = t; $('dm').textContent = m; $('dx').replaceChildren(...ps.map((p) => { const e = document.createElement('p'); e.textContent = p; return e; })); $('docov').classList.add('on'); $('dclose').focus(); SFX.blip(); }
  function closeDoc() { if (!S.doc) return; $('docov').classList.remove('on'); S.doc = false; $('app').focus({ preventScroll: true }); }
  $('dclose').onclick = closeDoc;
  let toastT = 0; function toast(t) { const e = $('toast'); e.textContent = t; e.style.opacity = 1; toastT = 2.8; }
  const compte = { f: '', l: '', 1: '', 2: '' };
  function updInv() { for (const [i, v] of [[1, cmd.stimpaks()], [2, cmd.batteries()], ['f', S.fusees], ['l', S.leurres]]) if (compte[i] !== v) { compte[i] = v; $(`n${i}`).textContent = v; } }
  function setObj() {
    const reste = HOT.some((h) => !h.done && !h.hidden && h.pose.objet) || (N.verrou && !courant);
    $('obj').textContent = !reste ? TV.objectifFini : S.flags.verrou && N.verrou && !courant ? TV.objectifCourant.replace('{salle}', zoneDe(N.machines).nom) : TV.objectif;
  }
  function useItem(i) {
    if (gele() || CB.on) return;
    if (i === 1 && cmd.stimpak()) { repairCracks(); toast('Stimpak · la visière se referme'); }
    if (i === 2 && cmd.batterie()) { S.lamp = true; $('bLamp').classList.add('on'); toast('Batterie changée'); }
    updInv();
  }
  $('i1').onclick = () => useItem(1); $('i2').onclick = () => useItem(2);
  $('if').onclick = $('il').onclick = () => toast('S\'utilise pendant une embuscade');
  $('bScan').onclick = () => scan(); $('bLamp').onclick = () => toggleLamp(); $('bExit').onclick = () => versSas();
  function toggleLamp() { if (gele()) return; if (!S.lamp && ab.heros.batterie <= 0) { toast('Batterie vide'); return; } S.lamp = !S.lamp; $('bLamp').classList.toggle('on', S.lamp); SFX.turn(); }
/* compass */
{const L=['N','·','NE','·','E','·','SE','·','S','·','SO','·','O','·','NO','·'];let h='';for(let r=0;r<3;r++)L.forEach(l=>h+=l==='·'?'<i>·</i>':`<span>${l}</span>`);$('cstrip').innerHTML=h}
const ck=$('cracks'),cx=ck.getContext('2d');let cracks=[];
/* V3 : impact en toile d'araignée. Rayons qui s'amincissent, anneaux entre les rayons, éclats de verre
   autour du point d'impact, petits reflets ; chaque trait a une ombre et une arête claire (le verre réfracte). */
function addCrack(dirX){const sev=1+(100-visor())/90,ox=.5+dirX*.25+(Math.random()-.5)*.35,oy=.3+Math.random()*.45;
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
    if (gele() || CB.on) return;
    if (ab.heros.batterie < SONDE.cout) { toast('Batterie trop faible pour le résonateur'); return; }
    ab.main.user(SONDE.cout); SFX.scan(); scanT = 0;
    const res = [], muets = [], p = $('scanp');
    for (const id in monde.roomCells) { const d = Math.min(...monde.roomCells[id].map(([x, z]) => Math.hypot(x - S.x, z - S.z))); if (d <= SONDE.portee) { const r = reading(id); S.scanned[id] = r; if (r.k === 'vide') muets.push(zoneDe(id).nom); else res.push([zoneDe(id).nom, r, d]); } }
    res.sort((a, b) => (b[1].danger ? 1 : 0) - (a[1].danger ? 1 : 0) || a[2] - b[2]);
    const fiche = (classe, titre, detail, onde) => { const d = document.createElement('div'); d.className = `sr ${classe}`; d.innerHTML = '<b></b><span></span><canvas width="260" height="22"></canvas>'; d.querySelector('b').textContent = titre; d.querySelector('span').textContent = detail; wave(d.querySelector('canvas'), onde); return d; };
    const fiches = res.map(([nom, r]) => fiche(r.k + (r.danger ? ' danger' : ''), `${nom} · ${r.t}`, r.d, r.k));
    if (muets.length) fiches.push(fiche('vide', 'Silence', muets.join(', '), 'vide'));
    for (const h of HOT) if (h.hidden && h.secretCell && Math.hypot(h.secretCell[0] - S.x, h.secretCell[1] - S.z) <= SONDE.portee) { h.hidden = false; fiches.unshift(fiche('secret', `${zoneDe(h.zone).nom} · ${h.what}`, 'quelque chose est caché ici · va voir', 'meca')); toast('Ça sonne creux : une cache'); }
    p.replaceChildren(...fiches); p.style.display = 'block'; scanPanelT = 9;
    setObj();
  }
function wave(c,k){const g=c.getContext('2d'),w=c.width,h=c.height;g.strokeStyle=k==='orga'?'#c3cf86':k==='meca'?'#6fd6e0':k==='humain'?'#ffcf8a':'#8a7f6c';g.lineWidth=1.5;g.beginPath();
  for(let x=0;x<w;x++){let y=h/2;if(k==='orga')y+=Math.sin(x*.09)*5*Math.sin(x*.013)+(Math.random()-.5)*5;if(k==='meca')y+=((x%26)<4?-7:0)+Math.sin(x*.6)*1.5;if(k==='humain'){const p=x%65;y+=p<3?-9:p<6?6:0}if(k==='vide')y+=(Math.random()-.5)*1.2;x?g.lineTo(x,y):g.moveTo(x,y)}g.stroke()}

  // --- Minicarte ---------------------------------------------------------------------------------
  const mc = $('map'), mg = mc.getContext('2d'); let MS = 36, MX = 10, MZ = 10;
  const ROOMCOL = { orga: '#c3cf86', meca: '#6fd6e0', humain: '#ffcf8a', vide: '#7a6e5c' };
  function cadrerCarte() { MS = Math.min(48, Math.floor(360 / Math.max(N.L, N.H))); MX = (380 - MS * N.L) / 2; MZ = (380 - MS * N.H) / 2; }
function drawMap(){mg.clearRect(0,0,380,380);
  for(let z=0;z<N.H;z++)for(let x=0;x<N.L;x++){const id=lab(x,z),L=id;if(L==='.')continue;const seen=S.seenRooms.has(L),vis=S.visited.has(x+','+z),sc=S.scanned[L];if(!seen&&!sc)continue;
    const X=MX+x*MS,Z=MZ+z*MS;mg.fillStyle=seen?(vis?'rgba(255,179,71,.28)':'rgba(255,179,71,.12)'):'rgba(0,0,0,0)';mg.fillRect(X+1,Z+1,MS-2,MS-2);
    if(sc){mg.strokeStyle=ROOMCOL[sc.k];mg.lineWidth=seen?1:2;mg.setLineDash(seen?[]:[4,3]);mg.strokeRect(X+3,Z+3,MS-6,MS-6);mg.setLineDash([])}
    mg.strokeStyle='rgba(255,179,71,.75)';mg.lineWidth=2;
    for(let d=0;d<4;d++){const[dx,dz]=DIRS[d];const e=R.arete(x,z,x+dx,z+dz);if(e==='ouvert'||!seen)continue;const seg=[[X,Z,X+MS,Z],[X+MS,Z,X+MS,Z+MS],[X,Z+MS,X+MS,Z+MS],[X,Z,X,Z+MS]][d];
      if(e==='porte'){const D=DOORS[cleArete(x,z,x+dx,z+dz)];mg.strokeStyle=D.verrou?'#ff4a3a':'rgba(255,179,71,.75)';const mx=(seg[0]+seg[2])/2,my=(seg[1]+seg[3])/2,hx=(seg[2]-seg[0])*.3,hy=(seg[3]-seg[1])*.3;
        mg.beginPath();mg.moveTo(seg[0],seg[1]);mg.lineTo(mx-hx,my-hy);mg.moveTo(mx+hx,my+hy);mg.lineTo(seg[2],seg[3]);mg.stroke();if(D.verrou){mg.beginPath();mg.moveTo(mx-hx,my-hy);mg.lineTo(mx+hx,my+hy);mg.setLineDash([3,3]);mg.stroke();mg.setLineDash([])}mg.strokeStyle='rgba(255,179,71,.75)'}
      else{mg.beginPath();mg.moveTo(seg[0],seg[1]);mg.lineTo(seg[2],seg[3]);mg.stroke()}}}
  for(const L in S.scanned){if(S.seenRooms.has(L)&&S.scanned[L].k==='vide')continue;const cs=monde.roomCells[L],c=cs.reduce((a,v)=>[a[0]+v[0]/cs.length,a[1]+v[1]/cs.length],[0,0]);
    mg.fillStyle=ROOMCOL[S.scanned[L].k];mg.font='bold 22px "Chakra Petch",sans-serif';mg.textAlign='center';mg.textBaseline='middle';mg.fillText(S.scanned[L].k==='orga'?'≋':S.scanned[L].k==='meca'?'⚙':S.scanned[L].k==='humain'?'♥':'·',MX+c[0]*MS+MS/2,MZ+c[1]*MS+MS/2)}
  for(const h of HOT){if(h.done||h.hidden||!S.seenRooms.has(lab(...h.cell)))continue;mg.fillStyle='rgba(255,207,138,.9)';const p=h.o.position;mg.fillRect(MX+(p.x/CELL+.5)*MS-2,MZ+(p.z/CELL+.5)*MS-2,4,4)}
  if(scanT>=0&&scanT<1){mg.strokeStyle=`rgba(255,179,71,${1-scanT})`;mg.lineWidth=2;mg.beginPath();mg.arc(MX+(S.pos.x/CELL+.5)*MS,MZ+(S.pos.z/CELL+.5)*MS,scanT*3.2*MS,0,7);mg.stroke()}
  for(const h of HOT){if(!h.secretCell||h.hidden||h.done)continue;mg.fillStyle='#6fd6e0';mg.font='bold 22px "Chakra Petch",sans-serif';mg.textAlign='center';mg.textBaseline='middle';mg.fillText('?',MX+h.secretCell[0]*MS+MS/2,MZ+h.secretCell[1]*MS+MS/2)}
  const px=MX+(S.pos.x/CELL+.5)*MS,pz=MZ+(S.pos.z/CELL+.5)*MS;mg.save();mg.translate(px,pz);mg.rotate(-S.yaw);mg.fillStyle='#fff3dc';mg.shadowColor='#ffb347';mg.shadowBlur=8;mg.beginPath();mg.moveTo(0,-11);mg.lineTo(8,8);mg.lineTo(0,4);mg.lineTo(-8,8);mg.fill();mg.restore()}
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
  function turn(s) { if (gele() || CB.on) return; S.dir = (S.dir + (s > 0 ? 1 : 3)) % 4; S.yawT += s > 0 ? -Math.PI / 2 : Math.PI / 2; SFX.turn(); }
  function arrive() {
    const id = lab(S.x, S.z), neuve = !S.seenRooms.has(id);
    S.visited.add(`${S.x},${S.z}`); S.seenRooms.add(id);
    ab.main.arriver(N.segDe(S.x, S.z));
    if (id !== S.zone) { S.zone = id; $('room').textContent = zoneDe(id).nom; }
    if (neuve && zoneDe(id).t !== 'S' && !S.flags[`t${zoneDe(id).t}`]) { S.flags[`t${zoneDe(id).t}`] = 1; if (!CB.on) say(K, auHasard(TV.salles[zoneDe(id).t])); }
    cmd.changement();
    if (S.sortie && id === 'S') { S.sortie = false; quitter(); return; }
    if (!CB.on) ambushCheck(id);
  }
function followPath(){if(!S.path.length||busy()||gele()||CB.on)return;const[nx,nz]=S.path[0];const d=DIRS.findIndex(([dx,dz])=>dx===nx-S.x&&dz===nz-S.z);if(d<0){S.path=[];return}
  if(Math.abs(S.yaw-S.yawT)>.15)return;if(d!==S.dir){const diff=(d-S.dir+4)%4;turn(diff===3?-1:1);return}if(tryStep(false))S.path.shift();else S.path=[]}
  function versSas() {
    if (gele() || CB.on) return;
    if (lab(S.x, S.z) === 'S') { quitter(); return; }
    const [x, z] = N.zones.S.cases[0]; if (allerCase(x, z)) { S.sortie = true; toast('Retour au sas'); }
  }
  function quitter() { S.fini = true; SFX.door(); ab.main.arriver(epave.sas); ab.sortir(); }

  // --- Clavier : les touches de direction du jeu, les flèches, et R, L, 1, 2 ----------------------
  const FLECHES = { ArrowUp: 'f', ArrowDown: 'b', ArrowLeft: 'l', ArrowRight: 'r' };
  function direction(code) { return FLECHES[code] || { [entree.touche('haut')]: 'f', [entree.touche('bas')]: 'b', [entree.touche('gauche')]: 'l', [entree.touche('droite')]: 'r' }[code]; }
  window.addEventListener('keydown', (e) => {
    if (!ab || e.ctrlKey || e.metaKey || e.altKey || fenetreOuverte()) return;
    const c = e.code;
    if (S.doc) { if (['Escape', 'Enter', 'Space'].includes(c)) { e.preventDefault(); closeDoc(); } return; }
    if (CB.on) { if (CB.phase !== 'plan') return; if (c === 'Enter') {
      // Un autre bouton du panneau a le focus : Entrée l'actionne, sans lancer le tour.
      const f = racine.activeElement; if (!e.repeat && f?.tagName === 'BUTTON' && f.id !== 'cGo' && $('cpanel').contains(f)) return;
      e.preventDefault(); if (!e.repeat) execute();
    } if (c === 'Backspace' || c === 'Escape') { e.preventDefault(); undo(); } return; }
    const a = direction(c);
    if (a) { e.preventDefault(); S.path = []; S.sortie = false; if (a === 'f') tryStep(false); if (a === 'b') tryStep(true); if (!e.repeat) { if (a === 'l') turn(-1); if (a === 'r') turn(1); } return; }
    if (e.repeat) return;
    if (c === entree.touche('interagir')) $('bUse').click(); else if (c === 'KeyR') scan(); else if (c === 'KeyL') toggleLamp(); else if (c === 'Digit1') useItem(1); else if (c === 'Digit2') useItem(2);
    else if (c === 'Space' && RC) { e.preventDefault(); $('radio').click(); }
  });
  const bouger = (fn) => () => { S.path = []; S.sortie = false; fn(); };
  $('bF').onclick = bouger(() => tryStep(false)); $('bB').onclick = bouger(() => tryStep(true)); $('bL').onclick = bouger(() => turn(-1)); $('bR').onclick = bouger(() => turn(1));

  // --- Souris et visée --------------------------------------------------------------------------
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(0, 0); let mx = 0.5, my = 0.5;
  const viserSouris = (e) => { mx = (e.clientX - L.x) / L.w; my = (e.clientY - L.y) / L.h; mouse.set(mx * 2 - 1, -(my * 2 - 1)); };
  canvas.addEventListener('pointermove', viserSouris); canvas.addEventListener('pointerdown', viserSouris);
  const pickList = [], pickHits = [], occHits = [];
  function pick() {
    ray.setFromCamera(mouse, camera); ray.far = 12; pickList.length = 0;
    for (const b of blockers) pickList.push(b); for (const h of HOT) if (!h.hidden) pickList.push(h.o); for (const m of MOBS) if (m.state !== 'mort') pickList.push(m.mk.g);
    pickHits.length = 0; const hit = ray.intersectObjects(pickList, true, pickHits)[0]; if (!hit) return null;
    const o = hit.object; if (o.userData.mob) return { mob: o.userData.mob, dist: hit.distance }; if (o.userData.hot) return { hot: HOT.find((h) => h.id === o.userData.hot), dist: hit.distance }; return null;
  }
  canvas.addEventListener('click', () => {
    if (!ab || gele() || CB.on || fenetreOuverte()) return;
    const p = pick(); if (!p) return;
    if (p.mob) { if (p.mob.state === 'dort') startCombat('surprise', dormeurs(p.mob.zone)); return; }
    if (p.dist > 3.4) { toast('Trop loin · approche-toi'); return; }
    agir(p.hot);
  });
  const dormeurs = (zone) => MOBS.filter((m) => m.state === 'dort' && m.zone === zone);

  // Ce qu'on peut faire ici, sans viser : l'objet utile (ou la créature endormie) le plus proche
  // devant soi. Le regard s'incline vers lui et un bouton le propose (touche « Interagir »).
  let cible = null, tCible = 0, penche = 0;
  const utile = (h) => !h.hidden && !(h.done && ouvrable(h)) && !(h.done && ['grille', 'purge'].includes(h.pose.genre)) && (ouvrable(h) || ['sas', 'grille', 'purge'].includes(h.pose.genre));
  function visee(dt) {
    tCible -= dt;
    if (tCible <= 0) {
      tCible = 0.15; let mieux = null, score = 1e9; const fx = -Math.sin(S.yawT), fz = -Math.cos(S.yawT);
      const voir = (c, max, o) => {
        const dx = c.x - S.pos.x, dz = c.z - S.pos.z, d = Math.hypot(dx, dz); if (d > max || (dx * fx + dz * fz) < d * 0.5) return;
        const n = d * (1.6 - (dx * fx + dz * fz) / (d || 1)); if (n >= score) return;
        tmpD.set(dx, c.y - 1.62, dz); const l = tmpD.length(); ray.set(tmpC.set(S.pos.x, 1.62, S.pos.z), tmpD.normalize()); ray.far = l - 0.3; occHits.length = 0;
        if (ray.intersectObjects(blockers, false, occHits).length) return; score = n; mieux = o;
      };
      if (S.mt >= 1 && !CB.on && !gele()) {
        for (const h of HOT) if (utile(h)) voir(hotCenter(h), 3.3, { h });
        if (!mieux) for (const m of MOBS) if (m.state === 'dort') voir(tmpV.copy(m.pos).setY(0.8), 7, { m });
      }
      const b = $('bUse'), cle = mieux ? (mieux.h ? mieux.h.id : `m${mieux.m.n}`) : '';
      if (b.dataset.c !== cle) {
        b.dataset.c = cle; b.classList.toggle('on', Boolean(mieux)); b.classList.toggle('mob', Boolean(mieux?.m));
        if (mieux) { const t = document.createElement('small'); t.textContent = entree.nomTouche?.('interagir') || 'E'; b.replaceChildren(mieux.h ? `${mieux.h.verb} · ${mieux.h.label}` : `Frapper le premier · ${mieux.m.nom}`, t); }
      }
      cible = mieux;
    }
    let a = 0; if (cible?.h) { const c = hotCenter(cible.h); a = Math.max(-0.55, Math.min(0.15, Math.atan2(c.y - 1.62, Math.hypot(c.x - S.pos.x, c.z - S.pos.z)) * 0.75)); }
    penche += (a - penche) * Math.min(1, dt * 4);
  }
  $('bUse').onclick = () => { if (gele() || CB.on || !cible) return; tCible = 0; if (cible.m) startCombat('surprise', dormeurs(cible.m.zone)); else agir(cible.h); };

  // --- Fouille ---------------------------------------------------------------------------------------
  const ouvrable = (h) => Boolean(h.pose.objet) || h.pose.genre === 'courant'; // ne sert qu'une fois
  function agir(h) {
    if (h.done && ouvrable(h)) { toast(h.pose.genre === 'courant' ? 'Courant rétabli' : 'Déjà fouillé'); return; }
    const g = h.pose.genre, first = !h.done; h.done = true;
    if (h.pose.objet) {
      const cache = g.startsWith('cache'), r = ab.main.ouvrir(g === 'console' ? 'console' : 'caisse', h.pose.objet);
      if (!r) { toast('Déjà fouillé'); return; }
      const lignes = [];
      if (r.ferraille) lignes.push(['mat', `Ferraille ×${r.ferraille}`]);
      if (r.echantillons) lignes.push(['mat', `Échantillons ×${r.echantillons}`]);
      if (r.donnees) lignes.push(['plan', `Données ×${r.donnees}`]);
      if (r.stimpak) lignes.push(['obj', 'Stimpak']);
      for (const j of r.journaux) lignes.push(['obj', `Journal · ${JOURNAUX.find((v) => v.id === j)?.titre || j}`]);
      if (r.plans.length) lignes.push(['plan', 'Plan de vaisseau']);
      if (cache) { if (alea() < 0.5) { S.fusees++; lignes.push(['obj', 'Fusée éclairante']); } else { S.leurres++; lignes.push(['obj', 'Leurre sonore']); } monde.ouvrirVisuel(h); SFX.bump(); }
      lootCard(cache ? 'Cache secrète' : g === 'console' ? 'Console lue' : h.label, lignes);
      const j = r.journaux.map((id) => JOURNAUX.find((v) => v.id === id)).find(Boolean);
      if (j) plusTard(() => { if (!CB.on && !S.dead) openDoc(j.titre, 'Journal de bord · gardé pour le Phare', [j.texte]); }, 900);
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
      const sl = dormeurs(N.purge); S.purge = true;
      if (sl.length) {
        SFX.alarm(); plusTard(() => nz(2.2, 300, 1, 0.4, 'lowpass', 2000), 300); soufflePurge();
        for (const m of sl) { m.tpos.z -= 6; ab.main.tirer(m.e, m.e.pv); tomber(m); }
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
    const b = ab.butin, lignes = [['Ferraille', b.ferraille], ['Échantillons', b.echantillons], ['Données', b.donnees], ['Stimpaks', b.stimpak], ['Journaux', b.journaux.length], ['Plans', b.plans.length]].filter(([, n]) => n);
    const tot = HOT.filter((h) => h.pose.objet && !h.pose.genre.startsWith('cache')), h = `<div>${lignes.map(([n, v]) => `<span>${n} <b>${v}</b></span>`).join('') || '<span>Rien ramassé</span>'}</div><div class="col"><span>Fouillé <b>${tot.filter((o) => o.done).length}/${tot.length}</b></span></div>`;
    if (h !== bagH) { bagH = h; $('bag').innerHTML = h; }
  }
  function raise(zone, txt) { if (CB.on || !dormeurs(zone).length) return; plusTard(() => { if (CB.on || S.dead || S.fini) return; const l = dormeurs(zone); if (!l.length) return; say(K, txt); startCombat('reveil', l); }, 1200); }
  // Les suivants de la soute (renforts, pas encore visibles) partent dans le vide avec les autres.
  function purgerRenforts() { let n = 0; N.renforts = N.renforts.filter((r) => { if (r.zone !== N.purge) return true; ab.main.tirer(r.e, r.e.pv); n++; return false; }); return n; }
  function soufflePurge() { PURGE.t = 1.6; PURGE.b = monde.boites[N.purge]; }
  function tomber(m) { m.state = 'mort'; m.dieT = 0; SFX.die(); }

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
    if (CB.on || !ms.length || S.dead || S.fini) return;
    S.path = []; S.sortie = false; closeDoc();
    ms.forEach((m, i) => { m.state = 'combat'; m.lettre = 'ABCDEFGH'[i]; });
    Object.assign(CB, { on: true, round: 1, kind, pa: kind === 'embuscade' ? COMBAT.paEmbuscade : COMBAT.pa, plan: [], fermees: new Set(), aveugles: new Set(kind === 'surprise' ? ms.map((m) => m.id) : []), mode: null, phase: 'intro', resiste: {}, zone: ms[0].zone, tir: Math.max(1, Math.round(stats.degats)), degats: (t) => ab.main.degatsRecus(ENNEMIS_ABORDAGE[t].degats * COMBAT.degatsTour) });
    const near = ms.reduce((a, m) => (!a || m.pos.distanceTo(S.pos) < a.pos.distanceTo(S.pos) ? m : a), null); lookAt(near.pos);
    if (ms.some((m) => m.type === 'rejeton')) SFX.screech(); else if (ms.some((m) => m.type === 'carcasse')) SFX.groan(); else SFX.alarm();
    S.shake = 0.4; const b = $('cbtbar'); b.textContent = kind === 'embuscade' ? 'EMBUSCADE' : kind === 'surprise' ? 'ATTAQUE PAR SURPRISE' : 'ILS SE RÉVEILLENT'; b.dataset.sub = 'le temps se fige'; b.classList.remove('calm'); b.classList.add('on'); VU.uRipple.value = 0; flash(0.35, 0xff2a10);
    plusTard(() => { if (!CB.on) return; $('cbtbar').classList.remove('on'); CB.phase = 'plan'; showCombat(); }, 1300);
  }
  function showCombat() { preparer(); tactique.cadrer(); $('cbt').classList.add('on'); $('app').classList.add('frozen'); if (VU.uRipple.value < 0) VU.uRipple.value = 0; CB.mode = null; renderPanel(); tactique.dessiner(); }
  function addAct(a) { const st = sim(); if (st.sortie) { toast('Tu quittes déjà l\'épave · annule d\'abord la fuite'); SFX.bump(); return; } if (st.pa < a.cost) { toast('Plus assez de points d\'action'); SFX.bump(); return; } CB.plan.push(a); SFX.blip(); CB.mode = null; renderPanel(); }
  function renderPanel() {
    const st = sim(), P = $('cpanel'), pv = ab.heros.pv, max = ab.heros.pvMax, pct = (v) => Math.round(v / max * 100);
    const title = CB.round > 1 ? 'Combat' : CB.kind === 'embuscade' ? 'Embuscade' : CB.kind === 'surprise' ? 'Attaque par surprise' : 'Ils se réveillent';
    const pips = Array.from({ length: CB.pa }, (_, i) => `<i class="${i < CB.pa - st.pa ? 'used' : ''}"></i>`).join(''), reste = Math.max(0, pv - (st.sortie ? 0 : st.degats));
    let h = `<h2>${title} · tour ${CB.round}</h2><p class="hint">${CB.round === 1 && CB.kind === 'embuscade' ? `Ils t'ont pris de court : ${COMBAT.paEmbuscade} points d'action seulement. La prochaine fois, écoute la pièce avant d'entrer (R).` : CB.round === 1 && CB.kind === 'surprise' ? 'Ils dormaient : ils ne réagiront pas ce tour-ci.' : 'Le casque fige le temps. Prépare ta réponse, puis exécute.'}</p>`;
    h += `<div class="pa"><span>Points d'action</span>${pips}</div><div class="pred ${st.degats && !st.sortie ? 'bad' : ''}">Si tu exécutes : visière ${pct(pv)} % → <b>${pct(reste)} %</b>${reste <= 0 ? ' · elle cède !' : ''}</div>`;
    h += `<div class="go haut"><button id="cUndo" ${CB.plan.length || CB.mode ? '' : 'disabled'}>Annuler</button><button id="cGo" class="main">Exécuter</button></div>`;
    h += `<h3>Ce qu'ils vont faire</h3><ul class="ints">${st.intentions.length ? st.intentions.map((I) => `<li class="${I.atk ? 'atk' : I.lost || /^(aveug|suit|attend)/.test(I.txt) ? 'ok' : ''}">${I.m.nom} ${I.m.lettre} · ${I.txt}</li>`).join('') : '<li class="ok">Plus rien ne bouge.</li>'}</ul>`;
    h += `<h3>Ta réponse</h3><p class="hint">Sur la carte : touche une créature pour <b>tirer</b> (à ${COMBAT.portee} cases au plus), une porte proche pour la <b>fermer</b>, une case voisine pour <b>reculer</b>. Chaque geste coûte 1 point.</p><div class="btns">`;
    const b = (id, txt, ok, tip) => `<button data-a="${id}" ${ok ? '' : 'disabled'} title="${tip}">${txt}</button>`, ici = lab(st.px, st.pz), dans = (z) => alive().some((m) => lab(m.x, m.z) === z && !st.morts.has(m.id));
    h += b('fusee', `Fusée éclairante ×${st.fusees} · 1 PA`, st.fusees > 0 && st.pa >= 1, 'Aveugle ce qui est à 2 cases ou moins : ils ne font rien ce tour');
    h += b('leurre', `Leurre sonore ×${st.leurres} · 1 PA`, st.leurres > 0 && st.pa >= 1 && !st.leurre, 'Pose un leurre sur une case : ils iront vers le bruit');
    if (S.purge && dans(N.purge)) h += b('purge', 'Purger la soute · 2 PA', st.pa >= 2 && ici !== N.purge, 'Tout ce qui est dans la soute part dans le vide. Pas toi dedans.');
    for (const z of S.grilles) if (dans(z)) h += b(`arc:${z}`, 'Électrifier le plancher · 2 PA', st.pa >= 2 && ici !== z, 'Frappe tout ce qui est dans la salle des machines. Pas toi dessus.');
    if (ici === 'S') h += b('sas', 'Fuir par le sas · 1 PA', st.pa >= 1 && !st.sortie, 'Tu quittes l\'épave avec ce que tu as ramassé');
    h += `</div>${CB.mode === 'leurre' ? '<p class="hint mode">Touche la case où poser le leurre (2 à 5 cases de toi).</p>' : ''}<h3>Ton plan</h3><ol class="plan">${CB.plan.length ? CB.plan.map((a) => `<li>${a.lab}</li>`).join('') : '<li class="mute">rien encore</li>'}</ol>`;
    const defil = P.scrollTop; P.innerHTML = h; P.scrollTop = defil;
    P.querySelectorAll('[data-a]').forEach((e) => { e.onclick = () => {
      const a = e.dataset.a;
      if (a === 'fusee') addAct({ t: 'fusee', cost: 1, lab: 'Fusée éclairante' });
      if (a === 'leurre') { CB.mode = 'leurre'; renderPanel(); }
      if (a === 'purge') addAct({ t: 'purge', cost: 2, lab: 'Purger la soute' });
      if (a.startsWith('arc:')) addAct({ t: 'arc', zone: a.slice(4), cost: 2, lab: 'Électrifier le plancher' });
      if (a === 'sas') addAct({ t: 'sas', cost: 1, lab: 'Fuir par le sas' });
    }; });
    $('cUndo').onclick = undo; $('cGo').onclick = () => execute();
  }
  function undo() { if (CB.phase !== 'plan') return; if (CB.mode) CB.mode = null; else CB.plan.pop(); renderPanel(); }
  const cc = $('cmap');
  const survolCarte = (e) => { if (CB.on && CB.phase === 'plan') { const h = tactique.viser(e); CB.hover = h.m || null; CB.hk = h.k || null; CB.hc = h.cell || null; cc.style.cursor = h.m || h.k ? 'pointer' : 'default'; } };
  cc.addEventListener('pointermove', survolCarte);
  cc.addEventListener('pointerleave', () => { CB.hover = CB.hk = CB.hc = null; });
  cc.addEventListener('click', (e) => {
    if (!CB.on || CB.phase !== 'plan') return;
    const h = tactique.viser(e), st = sim(); CB.hover = CB.hk = null;
    if (CB.mode === 'leurre') {
      const [x, z] = h.cell || (h.m ? [h.m.x, h.m.z] : DOORS[h.k].a), d = Math.abs(x - st.px) + Math.abs(z - st.pz);
      if (lab(x, z) === '.' || d < 2 || d > 5) { toast('Pose-le entre 2 et 5 cases de toi'); return; }
      addAct({ t: 'leurre', cost: 1, x, z, lab: `Leurre sonore · ${zoneDe(lab(x, z)).nom}` }); return;
    }
    if (h.m) { if (!R.tirable(h.m, st)) { toast(st.morts.has(h.m.id) ? 'Déjà abattu dans ton plan' : 'Hors de portée ou derrière une porte fermée'); return; } addAct({ t: 'tir', cost: 1, m: h.m.id, lab: `Tirer sur ${h.m.nom} ${h.m.lettre}` }); return; }
    if (h.k) { if (!R.portePrete(h.k, st)) { toast(DOORS[h.k].casse ? 'Porte enfoncée, elle ne ferme plus' : 'Trop loin pour la fermer (une case au plus)'); return; } addAct({ t: 'porte', cost: 1, k: h.k, lab: `Fermer la porte · ${zoneDe(lab(...DOORS[h.k].a)).nom} / ${zoneDe(lab(...DOORS[h.k].b)).nom}` }); return; }
    const [x, z] = h.cell; if (R.reculs(CB, st).some((c) => c[0] === x && c[1] === z)) addAct({ t: 'recul', cost: 1, x, z, lab: `Reculer · ${zoneDe(lab(x, z)).nom}` });
  });
  function fx(m) {
    muzzle.intensity = 14; flashSprite.material.opacity = 1; flashSprite.rotation.z = Math.random() * 3; gun.position.z = -0.43;
    const tr = trPool[trN++ % trPool.length], a = tr.tl.geometry.attributes.position, y = creatures.hauteur(m); flashSprite.getWorldPosition(tmpF); a.setXYZ(0, tmpF.x, tmpF.y, tmpF.z); a.setXYZ(1, m.pos.x, y, m.pos.z); a.needsUpdate = true; tr.a = 1;
    emit(tmpF.x, tmpF.y, tmpF.z, 6, 0xffc070, 2.2, 0.18, 0, 4); emit(m.pos.x, y, m.pos.z, 18, m.type === 'sentinelle' ? 0xffb050 : 0xb05a20, 2.8, 0.7, -5, 2); m.hitT = 0.15;
  }
  const toucher = (m, n) => { ab.main.tirer(m.e, n); if (m.e.mort) tomber(m); };
  async function execute() {
    if (CB.phase !== 'plan') return;
    CB.phase = 'play'; VU.uRipple.value = 0; $('app').classList.remove('frozen'); CB.mode = null; $('cbt').classList.remove('on');
    const st = sim(), plan = CB.plan; CB.plan = [];
    for (const a of plan) {
      if (a.t === 'tir') { const m = MOBS.find((v) => v.id === a.m); if (m.state !== 'combat') continue; lookAt(m.pos); await wait(260); fx(m); toucher(m, CB.tir); await wait(300); }
      if (a.t === 'porte') { const D = DOORS[a.k]; D.shut = true; CB.fermees.add(a.k); lookAt(D.mid); SFX.door(); await wait(500); }
      if (a.t === 'recul') { S.from = S.pos.clone(); S.to = W2(a.x, a.z); S.mt = 0; S.x = a.x; S.z = a.z; SFX.step(); await wait(560); }
      if (a.t === 'fusee') { S.fusees--; flareL.color.set(0xfff4d0); flareL.position.set(S.pos.x, 1.5, S.pos.z); flareL.intensity = 24; throwFlare(); nz(0.8, 3000, 1, 0.3, 'highpass', 600); await wait(400); }
      if (a.t === 'leurre') { S.leurres--; const v = W2(a.x, a.z); flareL.position.set(v.x, 0.5, v.z); emit(v.x, 0.4, v.z, 30, 0x6fd6e0, 2.6, 0.9, 0, 2); tone(1200, 0.3, 'square', 0.05); plusTard(() => tone(1200, 0.3, 'square', 0.05), 350); await wait(400); }
      if (a.t === 'purge') { SFX.alarm(); await wait(300); nz(2, 300, 1, 0.45, 'lowpass', 2500); soufflePurge(); flash(0.25, 0xff3020); for (const m of alive()) if (lab(m.x, m.z) === N.purge) { m.tpos.z -= 8; toucher(m, m.e.pv); } purgerRenforts(); await wait(800); }
      if (a.t === 'arc') {
        const B = monde.boites[a.zone], tg = alive().filter((m) => lab(m.x, m.z) === a.zone);
        for (let i = 0; i < 5; i++) { flareL.color.set(0x88ccff); flareL.position.set((B.x0 + B.x1) / 2, 0.5, (B.z0 + B.z1) / 2); flareL.intensity = 24; boltGen(tg, B); bolts.material.opacity = 1; flash(0.3, 0x8ccfff); for (const m of tg) emit(m.pos.x, 0.4, m.pos.z, 12, 0x9fe0ff, 3, 0.4, -6, 2); nz(0.12, 5000, 2, 0.3, 'highpass'); await wait(90); flareL.intensity = 0; bolts.material.opacity = 0; await wait(60); }
        flareL.color.set(0xfff4d0); for (const m of tg) toucher(m, CB.tir * COMBAT.arc);
      }
      if (a.t === 'sas') { finCombat(); quitter(); return; }
    }
    updInv(); CB.aveugles = new Set();
    const cognees = new Set(); // une porte perd un tour de résistance par tour, pas un par créature
    for (const I of st.intentions) {
      const m = I.m; if (m.state !== 'combat') continue; if (S.dead) return;
      for (let i = 1; i < I.path.length; i++) { const [x, z] = I.path[i], prev = I.path[i - 1]; m.x = x; m.z = z; m.tpos = cellPos(m, x, z, prev); if (i === I.path.length - 1) lookAt(m.tpos); SFX.step(); await wait(m.type === 'rejeton' ? 300 : 520); }
      if (I.bang) {
        const D = DOORS[I.bang]; lookAt(D.mid); m.lunge = 0.35; SFX.hit(); S.shake = 0.2; if (!cognees.has(I.bang)) { cognees.add(I.bang); CB.resiste[I.bang] = (CB.resiste[I.bang] ?? COMBAT.porteTient) - 1; } await wait(350);
        if (CB.resiste[I.bang] <= 0 && !D.casse) { D.casse = true; D.shut = false; CB.fermees.delete(I.bang); nz(0.6, 500, 1, 0.5, 'lowpass', 100); toast('La porte cède'); } await wait(200);
      }
      if (I.atk) {
        lookAt(m.pos); await wait(200); m.lunge = 0.35; await wait(150);
        if (m.type === 'sentinelle') { const tr = trPool[trN++ % trPool.length], a = tr.tl.geometry.attributes.position; a.setXYZ(0, m.pos.x, 1.35, m.pos.z); a.setXYZ(1, S.pos.x, 1.5, S.pos.z); a.needsUpdate = true; tr.a = 1; flash(0.2, 0xff5030); }
        ab.main.subir(ENNEMIS_ABORDAGE[m.type].degats * COMBAT.degatsTour, m.e); hurt(m); await wait(450);
      }
    }
    if (S.dead) return;
    preparer(); cmd.changement();
    if (!CB.mobs.length) { endCombat('victoire'); return; }
    if (R.semes(CB)) { endCombat('semes'); return; }
    renfort(); CB.round++; CB.pa = COMBAT.pa; CB.phase = 'plan'; showCombat();
  }
  // Une salle très peuplée : les suivants arrivent quand il y a de la place.
  function renfort() {
    const i = N.renforts.findIndex((r) => r.zone === CB.zone); if (i < 0 || alive().length >= COMBAT.maxParSalle) return;
    const m = paraitre(i);
    m.state = 'combat'; m.lettre = 'ABCDEFGH'[MOBS.filter((v) => v.lettre && v.zone === CB.zone).length % 8]; toast('Un autre sort de l\'ombre');
  }
  function paraitre(i) { const r = N.renforts.splice(i, 1)[0], m = creatures.ajouter(monde.world, r, MOBS.length, ENNEMIS_ABORDAGE[r.e.type].nom); MOBS.push(m); return m; }
  function finCombat() { $('app').classList.remove('frozen'); CB.on = false; CB.phase = ''; S.look = null; $('cbt').classList.remove('on'); for (const k of CB.fermees) DOORS[k].shut = false; CB.fermees = new Set(); }
  function endCombat(k) {
    if (k === 'victoire' && N.renforts.some((r) => r.zone === CB.zone)) { renfort(); preparer(); CB.round++; CB.pa = COMBAT.pa; CB.phase = 'plan'; showCombat(); return; }
    finCombat(); VU.uRipple.value = 0; banner(k === 'victoire' ? 'MENACE ÉCARTÉE' : 'SEMÉS', 'retour au temps réel');
    if (k === 'victoire') S.scanned[CB.zone] = { k: 'vide', t: 'Silence', d: 'rien ne respire' };
    else { for (const m of alive()) { m.state = 'dort'; m.zone = lab(m.x, m.z); S.scanned[m.zone] = reading(m.zone); }
      // Ceux qui attendaient leur tour prennent la place, endormis, dans la salle d'origine.
      for (let i; dormeurs(CB.zone).length < COMBAT.maxParSalle && (i = N.renforts.findIndex((r) => r.zone === CB.zone)) >= 0;) paraitre(i);
      S.scanned[CB.zone] = reading(CB.zone); toast('Tu les as semés · ils se rendorment'); }
    const l = dormeurs(lab(S.x, S.z)); if (l.length) startCombat('reveil', l); // une autre salle s'est mêlée au combat
  }
  function hurt(m) {
    SFX.crack(); S.shake = 0.35;
    const v = new THREE.Vector3().subVectors(m.pos, S.pos), right = new THREE.Vector3(Math.cos(S.yaw), 0, -Math.sin(S.yaw)); addCrack(Math.max(-1, Math.min(1, v.normalize().dot(right))));
    const f = $('flash'); f.style.transition = 'none'; f.style.opacity = 0.9; requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; });
    $('hud').classList.remove('glitch'); void $('hud').offsetWidth; $('hud').classList.add('glitch');
    if (visor() < 35 && cmd.stimpaks() > 0) toast('Visière fendue · stimpak : touche 1, après le combat');
  }
  const visor = () => ab.heros.pv / ab.heros.pvMax * 100;
  function ambushCheck(id) {
    const sl = dormeurs(id); if (CB.on || !sl.length) return;
    if (S.scanned[id]?.danger) { ONCE(`furtif${id}`, () => toast('Ils ne t\'ont pas entendu · fouille sans bruit, ou frappe le premier')); return; }
    startCombat('embuscade', sl);
  }

  // --- Boucle ------------------------------------------------------------------------------------------
  function resize() {
    const r = hote.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height)); L.x = r.left; L.y = r.top;
    if (w === L.w && h === L.h && !S.redim) return; L.w = w; L.h = h; S.redim = false;
    renderer.setSize(w, h, false); composer.setSize(w, h); const pr = renderer.getPixelRatio(); VU.uRes.value.set(w * pr, h * pr); dustMat.uniforms.uPx.value = pr; camera.aspect = w / h; camera.updateProjectionMatrix(); drawCracks();
  }
  let mapT = 0, hudT = 0, lampK = 1, temps = 0; const tmpV = new THREE.Vector3(), tmpC = new THREE.Vector3(), tmpD = new THREE.Vector3(), tmpBox = new THREE.Box3();
// centre de chaque objet fouillable : calculé une fois (le drone, qui bouge, à chaque image)
function hotCenter(h){if(!h.ctr||h.dyn){h.ctr=h.ctr||new THREE.Vector3();tmpBox.setFromObject(h.o).getCenter(h.ctr)}return h.ctr}
const mkPool=[];function marker(i){if(!mkPool[i]){const d=document.createElement('div');d.className='mk';$('mks').appendChild(d);mkPool[i]=d}return mkPool[i]}
function update(dt,t){
  if(S.mt<1){S.mt=Math.min(1,S.mt+dt/.5);const k=S.mt<.5?2*S.mt*S.mt:1-(-2*S.mt+2)**2/2;S.pos.lerpVectors(S.from,S.to,k);if(S.mt>=1)arrive()}
  S.yaw+=((S.look??S.yawT)-S.yaw)*Math.min(1,dt*(S.look!=null?6:9));if(S.look==null&&!CB.on&&Math.abs(S.yawT-S.yaw)>Math.PI){S.yaw=S.yawT}
  if(!ab)return;followPath();
  visee(dt);
  const bob=S.mt<1?Math.sin(S.mt*Math.PI)*.05:Math.sin(t*1.4)*.008;S.shake=Math.max(0,S.shake-dt);const sh=S.shake*.12;
  camera.position.set(S.pos.x+(Math.random()-.5)*sh,1.62+bob+(Math.random()-.5)*sh,S.pos.z);
  camera.rotation.set((.5-my)*.5+(S.mt<1?-.02:0)+penche,S.yaw+(.5-mx)*.45,0,'YXZ');
  for(const k in DOORS){const D=DOORS[k];if(!D.pl)continue;const near=!D.verrou&&Math.hypot(D.mid.x-S.pos.x,D.mid.z-S.pos.z)<3.3;const tg=D.casse?1:D.shut?0:near?1:(CB.on?D.open>.5?1:0:0);if(Math.abs(D.open-tg)>.01){if(D.open<.02&&tg===1)SFX.door();D.open+=(tg-D.open)*Math.min(1,dt*6);D.pl.position.x=-.4-D.open*.78;D.pr.position.x=.4+D.open*.78}}
  monde.lotsMaj(S.x,S.z);const curL=lab(S.x,S.z);buzzT-=dt;
  for(const id in monde.roomLights){let r=1;const ty=zoneDe(id).t;monde.roomLights[id].forEach((l,i)=>{let b=l.base;if(!S.eclaire&&(ty==='c'||ty==='d'||ty==='S')){const n=Math.sin(t*13+i*7+l.position.x)*Math.sin(t*3.1+i);if(n>.85)b*=.1}if(PURGE.t>0&&id===N.purge)b*=1.4+Math.sin(t*22)*.6;l.intensity=b;if(i===0)r=b/l.base});
    // le néon suit sa lumière, et grésille de temps en temps
    const nm=monde.NEON[id],q=nm.userData;if(q.st>0){q.st-=dt;r*=Math.random()<.5?.15:1}else if(Math.random()<dt*.12){q.st=.1+Math.random()*.25;if(id===curL)SFX.buzz()}
    nm.emissiveIntensity=q.base*r}
  scene.fog.color.lerp(monde.FOGC[zoneDe(curL).t],Math.min(1,dt*1.5));
  camera.updateMatrixWorld();ray.set(camera.position,camera.getWorldDirection(tmpC));ray.far=9;occHits.length=0;ray.intersectObjects(blockers,false,occHits);
  {let d=occHits.length?occHits[0].distance:9;const pres=c=>{tmpD.copy(c).sub(camera.position);const q=tmpD.length();if(q<d&&tmpD.dot(tmpC)>q*.86)d=q};
   for(const h of HOT)if(!h.hidden)pres(hotCenter(h));for(const m of MOBS)if(m.state!=='mort')pres(m.mk.g.position);
   const k=Math.min(1,Math.max(.07,(d-1)/4.4));lampK+=(k-lampK)*Math.min(1,dt*7)}
  lampL.intensity=S.lamp?(ab.heros.batterie/ab.heros.batterieMax<.1?16*(Math.random()<.1?.2:1):16)*lampK:0;lumieres();
  if(S.lamp&&!CB.on){ab.main.user(dt*LAMPE_ALLUMEE);if(ab.heros.batterie<=0){if(cmd.batteries()>0&&cmd.batterie())toast('Batterie changée');else{S.lamp=false;$('bLamp').classList.remove('on');toast('Batterie vide · dans le noir, ils frappent plus fort')}updInv()}}
  muzzle.intensity*=.75;flashSprite.material.opacity*=.7;gun.position.z+=(-.5-gun.position.z)*Math.min(1,dt*12);
  gun.position.y=-.215+bob*.4;gun.rotation.z=S.mt<1?Math.sin(S.mt*Math.PI*2)*.03:0;
  for(const m of MOBS)creatures.animer(m,dt,t,S.pos);
  for(const f of monde.anim)f(t,dt,S.pos);
  dustMat.uniforms.uLamp.value=S.lamp?Math.max(.4,lampK):0;
  if(scanT>=0){scanT+=dt/1.4;scanSph.position.copy(camera.position);scanSph.scale.setScalar(.5+scanT*13);scanSph.material.opacity=Math.max(0,.12*(1-scanT));if(scanT>=1){scanT=-1;scanSph.material.opacity=0}}
  if(scanPanelT>0){scanPanelT-=dt;if(scanPanelT<=0)$('scanp').style.display='none'}
  if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').style.opacity=0}
  // survol
  const p=pick(),hv=$('hov'),tp=$('tip');
  if(p&&(p.hot||p.mob)){const o=p.hot?p.hot.o:p.mob.mk.g;const bx=tmpBox.setFromObject(o);let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for(let i=0;i<8;i++){tmpV.set(i&1?bx.max.x:bx.min.x,i&2?bx.max.y:bx.min.y,i&4?bx.max.z:bx.min.z).project(camera);const sx=(tmpV.x+1)/2*L.w,sy=(1-tmpV.y)/2*L.h;x0=Math.min(x0,sx);y0=Math.min(y0,sy);x1=Math.max(x1,sx);y1=Math.max(y1,sy)}
    x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(L.w,x1);y1=Math.min(L.h,y1);
    hv.style.display='block';hv.style.left=x0-6+'px';hv.style.top=y0-6+'px';hv.style.width=x1-x0+12+'px';hv.style.height=y1-y0+12+'px';hv.style.borderColor=p.mob?'#ff4a3a':'#ffb347';
    tp.style.display='block';tp.style.left=Math.min(L.w-240,mx*L.w+16)+'px';tp.style.top=my*L.h+16+'px';
    if(p.mob)tp.innerHTML=`${p.mob.nom}${p.mob.state==='dort'?(p.mob.type==='sentinelle'?' en veille':' · dort'):''}<small>${p.mob.state==='dort'?'clic : attaquer par surprise':''}</small>`;
    else{const h=p.hot;tp.textContent='';tp.append(h.label);const s=document.createElement('small');s.textContent=p.dist>3.4?'trop loin · approche-toi':(h.done&&ouvrable(h)?'déjà fouillé':'clic : '+h.verb);tp.append(s)}canvas.style.cursor='pointer'}
  else{hv.style.display='none';tp.style.display='none';canvas.style.cursor='crosshair'}
  // marqueurs des objets proches
  let mi=0;const L0=lab(S.x,S.z);
  for(const h of HOT){if(h.done||h.hidden||(!ouvrable(h)&&!['sas','grille','purge'].includes(h.pose.genre)))continue;const c=tmpC.copy(hotCenter(h));const d=c.distanceTo(camera.position);if(d>7.5)continue;if(lab(h.cell[0],h.cell[1])!==L0&&d>4.6)continue;
    tmpD.copy(c).sub(camera.position).normalize();ray.set(camera.position,tmpD);ray.far=d-.3;occHits.length=0;if(ray.intersectObjects(blockers,false,occHits).length)continue;
    c.project(camera);if(c.z>1||Math.abs(c.x)>1||Math.abs(c.y)>1)continue;const e=marker(mi++);e.style.display='block';e.style.left=(c.x+1)/2*L.w+'px';e.style.top=(1-c.y)/2*L.h+'px'}
  for(;mi<mkPool.length;mi++)mkPool[mi].style.display='none';
  radioTick(dt);
  if(breathG){const rate=visor()<30?2.6:S.mt<1?1.5:1;const br=Math.max(0,Math.sin(t*rate*1.6));breathG.gain.value=br*br*(visor()<30?.05:.025);VU.uBreath.value=br*br*(visor()<40?.9:.45)}
  heartT-=dt;if(visor()<30&&heartT<=0){SFX.heart();heartT=visor()<15?.6:.9}
  VU.uFrost.value+=((visor()<50?(50-visor())/50*.9:0)-VU.uFrost.value)*Math.min(1,dt);
}
  function hud() {
    const set = (id, pc, txt, low) => { $(`v${id}`).textContent = txt; $(`b${id}`).style.width = `${pc}%`; $(`s${id}`).classList.toggle('low', low); }, h = ab.heros, c = cmd.contamination(), pb = h.batterie / h.batterieMax * 100;
    set('v', visor(), `${Math.round(visor())} %`, visor() < 35); set('b', pb, `${Math.round(pb)} %`, pb < 20); set('o', c, `${Math.floor(c)} %`, c >= 67); updBag(); updInv();
    const deg = ((-S.yaw * 180 / Math.PI) % 360 + 360) % 360; $('cstrip').style.transform = `translateX(${-(deg / 22.5) * 60 - 16 * 60 + $('compass').clientWidth / 2 - 30}px)`;
  }
  // Qualité automatique : sous 38 images/s pendant 2 s, la définition baisse d'un cran.
const CRANS=[1.5,1.15,.85,.65];let cran=0,qT=0,qN=0,qP=0;
function qualite(){const n=performance.now();if(document.hidden||n-qP>1500){qP=n;qT=0;qN=0;return}qT+=n-qP;qP=n;qN++;if(qT<2000)return;const f=qN/qT*1000;qT=qN=0;
  if(f<38&&cran<CRANS.length-1){cran++;const d=Math.min(devicePixelRatio,CRANS[cran]);renderer.setPixelRatio(d);composer.setPixelRatio(d);if(cran===2){lampL.shadow.mapSize.set(512,512);if(lampL.shadow.map){lampL.shadow.map.dispose();lampL.shadow.map=null}}S.redim=true}}
  function lumiereCommune() {
    const power = S.eclaire = courant || S.eclaire;
    KM.neon.emissive.set(power ? 0xffb060 : 0xff3a12); KM.neon.emissiveIntensity = power ? 1.5 : 0.8;
    for (const k in KM) KM[k].envMapIntensity = power ? 0.75 : 0.42; for (const k in M) if ('envMapIntensity' in M[k]) M[k].envMapIntensity = power ? 0.6 : 0.3; KA.envMapIntensity = power ? 1.6 : 1.1;
  }

  const visiere = {
    charger({ epave: ep, ab: a, stats: s, reprise, memo, commandes }) {
      visiere.liberer(); jeton++; sonPret(); respirer(true);
      epave = ep; ab = a; stats = s; cmd = commandes; alea = creerAlea(deriver(ep.graine, 71, Date.now() & 0xffff));
      N = creerNiveau(ep, a.ennemis); R = creerRegles(N); lab = N.lab; DOORS = N.portes;
      courant = Boolean(N.verrou) && a.ouverts.has('k900');
      const eclaire = courant || (!N.verrou && creerAlea(deriver(ep.graine, 72))() < 0.35);
      monde = creerMonde(X, { niveau: N, regles: R, graine: ep.graine, ouverts: a.ouverts, courant }); scene.add(monde.world); monde.eclairage(eclaire);
      ({ HOT, MOBS, blockers } = monde); TOUTES = Object.values(monde.roomLights).flat();
      // Où : la case sauvegardée, sinon celle de la salle où était le héros, sinon le sas.
      const v = /^(\d+),(\d+),([0-3]),(\d+),(\d+)$/.exec(reprise || '')?.slice(1).map(Number);
      let { x, z, dir } = N.depart;
      if (v && lab(v[0], v[1]) !== '.') [x, z, dir] = v; else { const i = segmentEn(ep, a.heros.x, a.heros.y); if (i >= 0 && i !== ep.sas) { [x, z] = N.caseDe(i); dir = 2; } }
      // La vue en coupe ignore les verrous : repris derrière la porte sans courant, le héros serait
      // enfermé. Il repart du sas.
      if (!courant && lab(x, z) === N.verrou) { ({ x, z, dir } = N.depart); a.main.arriver(ep.sas); }
      const pos = W2(x, z);
      Object.assign(S, { x, z, dir, yaw: -dir * Math.PI / 2, yawT: -dir * Math.PI / 2, pos, from: pos.clone(), to: pos.clone(), mt: 1, look: null, lamp: a.heros.batterie > 0, fusees: v ? v[3] : EQUIPEMENT_SORTIE.fusee, leurres: v ? v[4] : EQUIPEMENT_SORTIE.leurre,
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
      Object.assign(CB, { on: false, phase: '', plan: [], fermees: new Set(), mobs: [], hover: null, hk: null, hc: null }); tactique.oublier();
      for (const c of ['docov', 'cbt', 'loot', 'cbtbar']) $(c).classList.remove('on'); $('app').classList.remove('frozen'); $('hud').classList.remove('dead'); $('scanp').style.display = 'none'; $('toast').style.opacity = 0; $('bLamp').classList.toggle('on', S.lamp);
      RQ.length = 0; RC = null; $('radio').style.display = 'none'; cracks = []; for (let k = 0; k < Math.floor((100 - visor()) / 22); k++) addCrack(Math.random() * 2 - 1);
      scanT = -1; FL.t = -1; PURGE.t = 0; flareL.intensity = 0; fzV = 0; bagH = ''; mapT = hudT = 0; pLife.fill(0); for (let i = 0; i < PN; i++) pPos[i * 3 + 1] = -50; pG.attributes.position.needsUpdate = true;
      scene.fog.color.copy(monde.FOGC[N.zones[S.zone].t]); lumiereCommune(); cadrerCarte(); monde.lotsMaj(x, z); setObj(); $('room').textContent = zoneDe(S.zone).nom; updInv();
      camera.position.set(pos.x, 1.62, pos.z); resize(); hud();
      if (!reprise) { say(K, TV.salles.S[0]); plusTard(() => { if (!CB.on) toast('Avant d\'ouvrir une porte, écoute : Résonance (R)'); }, 2500); }
      cmd.changement(); $('app').focus({ preventScroll: true });
      // Recharger la page ne rendort personne.
      if (combat) { const l = dormeurs(combat); startCombat('reveil', l.length ? l : dormeurs(S.zone)); }
    },
    image(dt, actif = true) {
      if (!ab) return; resize(); if (actif) qualite(); sonPret(); if (!souffle) respirer(true);
      const d = actif ? Math.min(0.1, dt) : 0; temps += d; if (d) avancer(d); composer.render();
    },
    get enJeu() { return Boolean(ab) && !gele() && !CB.on; },
    get enCombat() { return CB.on; },
    position: () => `${S.x},${S.z},${S.dir},${S.fusees},${S.leurres}`,
    memoire() { const eveil = new Set(CB.on ? alive().map((m) => m.zone) : []); return `${eveil.size ? CB.zone : ''}|${Object.keys(S.scanned).filter((id) => !eveil.has(id)).join(',')}|${[...S.grilles].join(',')}|${S.purge ? 1 : 0}`; },
    fin() { S.dead = true; $('hud').classList.add('dead'); $('cbt').classList.remove('on'); $('app').classList.remove('frozen'); },
    journal(texte, genre) { if (genre === 'alerte' && ab) toast(texte); },
    liberer() { jeton++; respirer(false); for (const h of HOT) h.tex?.dispose(); cible = null; penche = 0; monde?.liberer(); monde = null; ab = null; HOT = []; MOBS = []; blockers = []; TOUTES = []; closeDoc(); },
    essai: {
      get S() { return S; }, get CB() { return CB; }, get N() { return N; }, get R() { return R; }, get mobs() { return MOBS; }, get objets() { return HOT; }, get memoire() { return renderer.info.memory; }, racine,
      agir: (id) => agir(HOT.find((h) => h.id === id)), scan, allerCase, addAct, execute, sim, combat: (kind, zone) => startCombat(kind, dormeurs(zone)),
      regarder(x, z, dir) { Object.assign(S, { x, z, dir, yaw: -dir * Math.PI / 2, yawT: -dir * Math.PI / 2, mt: 1, path: [], pos: W2(x, z) }); arrive(); },
      avancer(s) { for (let t = 0; t < s && ab; t += 0.05) avancer(0.05); },
      set rendu(d) { renderer.setPixelRatio(d); composer.setPixelRatio(d); S.redim = true; },
    },
  };
  function avancer(dt) {
    const t = temps; if (!gele()) update(dt, t); else { radioTick(dt); if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.opacity = 0; } }
    mapT -= dt; if (mapT <= 0) { drawMap(); mapT = 0.08; } if (CB.on && CB.phase === 'plan') tactique.dessiner(); if (lootT > 0) { lootT -= dt; if (lootT <= 0) $('loot').classList.remove('on'); }
    fzV += ((CB.on ? (CB.phase === 'plan' ? 1 : CB.phase === 'intro' ? 0.5 : 0) : 0) - fzV) * Math.min(1, dt * 4); VU.uFreeze.value = fzV;
    if (VU.uRipple.value >= 0) { VU.uRipple.value += dt / 0.9; if (VU.uRipple.value > 1) VU.uRipple.value = -1; }
    const fov = 72 - fzV * 5; if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    flareL.intensity *= 0.25 ** dt; fxTick(dt, t); VU.uT.value = t; VU.uFlash.value *= 0.012 ** dt; VU.uYaw.value = S.yaw; dustMat.uniforms.uT.value = t; dustMat.uniforms.uCam.value.copy(camera.position);
    hudT -= dt; if (hudT <= 0 && ab) { hud(); hudT = 0.1; }
  }
  return visiere;
}
