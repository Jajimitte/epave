// Poste de pilotage : ce qu'on voit dehors (ciel, soleil, rochers, balise, épave, poussière, projecteur).
//
// const E = await creerEspace(A, { graine, sorte }) ; A : visiere.atelier ; sorte : 0 à 2, le modèle de l'épave.
// coque : le modèle du vaisseau du joueur. E.vide : la sortie à pied (porte, butins, montrer, tendre, lampe).
// Sans graine : l'espace de l'essai (la balise, puis l'épave). E.arrivee : { pos, yaw, tang } en vue de l'épave ; E.liberer().
// E.scene, E.camera ; E.reflet : le ciel tel que le métal du poste le reflète ; E.soleil : direction (vers lui) ;
// E.vaisseau : Group à placer (le poste de pilotage est à son origine, nez vers -z) ;
// E.image(dt, t, { projecteur, px, pres : distance de ce qu'on éclaire, vers : où, large : son rayon }) : après avoir placé vaisseau et camera ;
// E.passer(dt, t) : fait avancer le grand passage ; E.croiseurs : ceux qui croisent notre route (src/cockpitCroiseurs.js), ou null ;
// E.contacts : { balise, epave } -> { pos, r } ; E.obstacle(p, d, portee) -> distance devant, ou Infinity ;
// E.prendre() : la balise n'est plus là ; E.quai : { pos, quat } du vaisseau arrimé, { approche } juste avant ;
// signal : l'espace d'un signal (src/cockpitSignal.js) : ni épave ni balise ; E.outils, E.degager(u, v, large, bout), E.bancs.
// E.ombre : le grand passage, { lancer(p, q), t (0 à 1, -1 au repos), regard (0 à 1) }.

import { piece, matiere, pret, LUEUR } from './coques3d.js';
import { creerLieux } from './lieux3d.js';
import { creerCroiseurs } from './cockpitCroiseurs.js';
import { creerAlea, deriver } from './alea.js';
import { LIEUX, PASSAGE, PARTIE, VIDE } from '../data/cockpit.js';

const BRUIT = `float h3(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float br(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float v=0.,a=.5;for(int i=0;i<7;i++){v+=a*br(p);p=p*2.03+vec3(1.7,-3.1,2.3);a*=.5;}return v;}`;

const VIDE_ECH = 2.3; // le vaisseau du joueur, à la taille de ses pièces

export async function creerEspace(A, { graine = LIEUX.graine, sorte = 0, coque: coqueV = 'canonniere', signal = '', station = '', dehors = '' } = {}) {
  const { THREE, renderer, T } = A, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(74, 1, 0.4, 12000), al = creerAlea(graine), modele = station ? 'marchand' : `epave${sorte}`, aussi = graine !== LIEUX.graine, hv = creerAlea(deriver(graine, 17));
  // Chaque épave a son coin d'espace : le soleil tourne un peu, la nébuleuse n'est jamais la même.
  const ciel0 = aussi ? V(hv() * 40, hv() * 40, hv() * 40) : V(), soleil = V(...LIEUX.soleil).applyAxisAngle(V(0, 1, 0), aussi ? (hv() - 0.5) * 1.5 : 0).normalize(), astre = V(-0.62, -0.34, -0.7).normalize();
  scene.fog = new THREE.FogExp2(0x0b0d0c, 0.00088);
  await Promise.all(['rocher', ...(signal ? [] : ['debris0']), modele, 'gardien', coqueV].map(pret));

  // --- Le ciel : peint une fois sur six faces. Voiles de poussière éclairés par le soleil, bancs noirs
  // devant, et une grosse planète éteinte dont on ne voit que le croissant.
  const ciel = new THREE.WebGLCubeRenderTarget(1536, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
  {
    const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthTest: false, uniforms: { uS: { value: soleil }, uP: { value: astre }, uO: { value: ciel0 } },
      vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 vD;uniform vec3 uS,uP,uO;${BRUIT}
 void main(){vec3 d=normalize(vD);float s=max(dot(d,uS),0.);
  vec3 q=d*2.1+vec3(3.1,7.7,1.3)+uO;vec3 w=vec3(fbm(q),fbm(q+5.2),fbm(q+9.7))-.5;float n=fbm(q+w*2.4),n2=fbm(q*2.3-w*1.7+4.);
  float bande=exp(-pow((d.y*1.0+d.x*.42-.10+(n-.5)*.7)*1.55,2.));
  float voile=smoothstep(.36,.82,n)*bande,filet=pow(1.-abs(n2*2.-1.),7.)*bande;
  vec3 froid=vec3(.030,.060,.066),rouille=vec3(.30,.115,.042),ocre=vec3(.62,.36,.16);
  vec3 c=vec3(.0028,.0040,.0046)+froid*(.35*bande+.9*voile*(1.-s));
  c+=mix(rouille,ocre,clamp(s*1.25-.35+filet*.35,0.,1.))*voile*voile*(.14+.62*pow(s,3.2));
  c+=ocre*filet*(.03+.22*pow(s,4.));
  c+=vec3(1.,.56,.26)*(.045*pow(s,10.)+.22*pow(s,90.));
  float noir=smoothstep(.50,.70,fbm(q*1.45+w*1.8+vec3(8.,1.,3.)))*smoothstep(.0,.55,bande);c*=1.-.90*noir;
  float b=dot(d,uP),R=.40,cR=cos(R);
  float dist=sqrt(max(0.,1.-b*b))/sin(R);
  if(b>0.&&dist<1.){float z=sqrt(1.-dist*dist);vec3 N=normalize((d-uP*b)/sin(R)-uP*z);float l=dot(N,uS);
   float y=N.y*5.+fbm(N*4.)*1.5;float bd=fbm(vec3(y*1.6,N.x*1.2,N.z*1.2));vec3 sol=mix(vec3(.085,.036,.018),vec3(.30,.175,.10),smoothstep(.25,.75,bd));
   c=sol*smoothstep(-.05,.75,l)*.62+vec3(.62,.34,.17)*pow(1.-z,3.2)*smoothstep(-.22,.35,l)*.8+vec3(.0016);}
  else if(b>0.){float l=dot(normalize(d-uP*b),uS);c+=vec3(.55,.30,.16)*exp(-(dist-1.)*46.)*smoothstep(-.35,.6,l)*.7;}
  c+=(h3(d*911.)-.5)*.0016;gl_FragColor=vec4(max(c,0.),1.);}` });
    const boule = new THREE.SphereGeometry(10, 32, 24); s.add(new THREE.Mesh(boule, m)); const cc = new THREE.CubeCamera(0.1, 50, ciel), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cc.update(renderer, s); renderer.toneMapping = tm; boule.dispose(); m.dispose();
  }
  scene.background = ciel.texture;
  const pm = new THREE.PMREMGenerator(renderer), cibleReflet = pm.fromCubemap(ciel.texture), reflet = cibleReflet.texture; pm.dispose(); scene.environment = reflet;

  // Les étoiles : des points nets, jamais devant la planète. Peu de grosses, beaucoup de petites.
  {
    const p = [], c = [], n = 5200; while (p.length < n * 3) { const u = al() * 2 - 1, a = al() * 6.283, r = Math.sqrt(1 - u * u), d = V(r * Math.cos(a), u, r * Math.sin(a)); if (d.dot(astre) > Math.cos(0.41)) continue; p.push(d.x * 9000, d.y * 9000, d.z * 9000); const m = Math.pow(al(), 7) * 1.5 + 0.10, t = al(); c.push(m * (t < 0.3 ? 1 : 0.86), m * 0.9, m * (t < 0.3 ? 0.72 : 1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    const e = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPx: { value: 1 } }, vertexShader: 'attribute vec3 color;varying vec3 vC;uniform float uPx;void main(){vC=color;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_PointSize=uPx*(1.6+1.6*color.g);}', fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC*pow(max(0.,1.-r),1.6)*1.7,1.);}' }));
    e.frustumCulled = false; scene.add(e); scene.userData.etoiles = e;
  }

  // --- La lumière : un soleil dur, un peu de rebond de la nébuleuse.
  const lum = new THREE.DirectionalLight(0xffe2be, 4.4); lum.position.copy(soleil).multiplyScalar(100); scene.add(lum, new THREE.HemisphereLight(0x5b6a68, 0x3a2416, 0.42));
  const glow = (couleur, taille, opacite) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.glow, color: couleur, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: opacite, fog: false })); s.scale.setScalar(taille); return s; };
  const disque = new THREE.Group(); scene.add(disque);
  { const s = glow(0xfff2dc, 620, 1); s.material.color.multiplyScalar(26); const h = glow(0xffa860, 2600, 0.34), h2 = glow(0xff8a40, 8000, 0.07); disque.add(h2, h, s); }

  // --- Détail de coque : la texture des épaves est faite pour être vue de loin. De près, des tôles, des
  // joints, des rivets et de la crasse sont calculés dans le matériau, à l'échelle du mètre.
  const detail = (m, ech, tole = 1) => {
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPm;varying vec3 vNm;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvPm=position*${ech.toFixed(3)};vNm=normal;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPm;varying vec3 vNm;${BRUIT}
 vec3 dtl(){vec3 a=abs(vNm);vec2 q=a.y>max(a.x,a.z)?vPm.xz:a.x>a.z?vPm.zy:vPm.xy;float fw=max(length(fwidth(q)),1e-4),pres=1.-smoothstep(.10,.55,fw);
  float g=br(vPm*1.3)*.5+br(vPm*4.7)*.3+br(vPm*17.)*.2;vec2 t=vec2(13.,7.);vec2 u=q/t+vec2(h3(vec3(floor(q.y/t.y),1.,7.))*.35,0.);vec2 id=floor(u),f=fract(u);float k=h3(vec3(id,9.));
  if(k<.38){f.x*=2.;id.x+=floor(f.x)*.5;f.x=fract(f.x);t.x*=.5;}else if(k<.66){float c=.3;if(f.y<c){f.y/=c;t.y*=c;id.y+=.3;}else{f.y=(f.y-c)/(1.-c);t.y*=1.-c;}}f*=t;
  float r=h3(vec3(id*2.+.5,3.)),j=min(min(f.x,t.x-f.x),min(f.y,t.y-f.y));float joint=1.-smoothstep(.02,.055+fw,j);vec2 rv=abs(fract(f/vec2(.52,.42))-.5)*vec2(.52,.42);float bord=step(j,.17)*step(.08,j);
  float riv=bord*(1.-smoothstep(.018,.03+fw,length(rv)));float ${tole ? 'tl=1.' : 'tl=0.'};
  float coul=mix(1.,.72+.46*r,tl)*(1.-.5*joint*tl)*(1.+.35*riv*tl)*(.62+.76*g);return vec3(mix(1.,coul,pres),mix(0.,(g-.5)*.5+joint*.2*tl,pres),pres);}`)
        .replace('#include <map_fragment>', '#include <map_fragment>\nvec3 dt=dtl();diffuseColor.rgb*=dt.x;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+dt.y,.12,1.);');
    };
    m.customProgramCacheKey = () => `detail${ech}${tole}`; return m;
  };

  // --- Les rochers : une seule géométrie, étirée et tournée ; une ceinture, avec un couloir où passer.
  const rochers = [], B = V(...LIEUX.balise.pos), W = V(...LIEUX.epave.pos);
  {
    const mat = detail(matiere('rocher', 'cockpit'), 9, 0); mat.color.set(0xb9aa98); const D = LIEUX.rochers, im = new THREE.InstancedMesh(piece('rocher', 'corps').geo, mat, D.n), o = new THREE.Object3D();
    for (let i = 0; i < D.n;) {
      const a = al() * 6.283, d = D.proche + Math.pow(al(), 0.8) * D.loin, p = V(Math.cos(a) * d * 0.9 - 340, (al() - 0.5) * (90 + d * 0.42), Math.sin(a) * d - 520), r = D.taille[0] + Math.pow(al(), 3.4) * (D.taille[1] - D.taille[0]);
      const seg = (u, v) => { const w = v.clone().sub(u), t = Math.max(0, Math.min(1, p.clone().sub(u).dot(w) / w.lengthSq())); return p.distanceTo(u.clone().addScaledVector(w, t)); };
      if (seg(V(), B) < 34 + r || seg(B, W) < 40 + r || p.distanceTo(W) < 215 + r || p.length() < 60 + r) continue;
      o.position.copy(p); o.rotation.set(al() * 6, al() * 6, al() * 6); o.scale.set(r * (0.8 + al() * 0.5), r * (0.7 + al() * 0.4), r * (0.8 + al() * 0.5)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); const g = 0.7 + al() * 0.45; im.setColorAt(i, new THREE.Color(g, g * (0.92 + al() * 0.08), g * (0.82 + al() * 0.12))); rochers.push({ p, r: r * 1.0, i }); i++;
    }
    im.frustumCulled = false; scene.add(im); scene.userData.rochers = im;
  }

  // --- La balise : une caisse de la Régie prise dans son armature, et son feu qui bat.
  const balise = new THREE.Group(); balise.position.copy(B); scene.add(balise);
  {
    const c = A.kit('coffre', 2.2); balise.add(c); c.position.y = -0.8; for (const x of [-1.7, 1.7]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 0.12), A.M.metal); t.position.set(x, 0.3, 0); balise.add(t); }
    const h = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 0.12), A.M.metal); h.position.y = 2; balise.add(h); const mt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), A.M.metal); mt.position.y = 2.8; balise.add(mt);
  }
  balise.scale.setScalar(1.7);
  const feu = glow(0xffa040, 9, 1), feuL = new THREE.PointLight(0xffa040, 0, 60, 1.4); feu.position.y = feuL.position.y = 3.7; balise.add(feu, feuL);

  // --- L'épave, et son collier d'amarrage : le même métal que ses coursives.
  const Dw = station ? { ...LIEUX.epave, ...LIEUX.station } : LIEUX.epave, epave = new THREE.Group(); epave.position.copy(W); epave.rotation.set(station ? 0 : 0.10, Dw.cap, station ? 0 : -0.12); scene.add(epave);
  const lieu = creerLieux({ THREE, glow })[station ? 'marchand' : 'epave'](station ? dehors : sorte); lieu.rotation.set(0, 0, 0); lieu.scale.setScalar(Dw.echelle); epave.add(lieu);
  const coque = new THREE.Mesh(piece(modele, 'corps').geo, detail(matiere(modele, 'cockpit'), Dw.echelle)); { const v = lieu.children[0]; coque.add(...v.children); lieu.remove(v); lieu.add(coque); }
  for (const l of lieu.userData.lampes) { l.sprite.scale.multiplyScalar(0.42); l.base *= 0.5; }
  epave.updateMatrixWorld(true);
  const collier = new THREE.Group(), quai = {}; {
    // Où l'accrocher : le premier flanc plein qu'un rayon rencontre, vers le milieu de la coque.
    const rc = new THREE.Raycaster(); let ok = null; for (const [x, y] of [[-6, 0.6], [-2, 0.6], [2, 0.5], [8, 0.5], [-10, 1], [12, 0.5]]) { const o = V(x, y, 26), d = V(0, 0, -1); rc.set(coque.localToWorld(o), d.transformDirection(coque.matrixWorld)); const h = rc.intersectObject(coque, false)[0]; if (h && (!ok || h.distance < ok.distance)) ok = h; }
    const p = epave.worldToLocal((ok ? ok.point : coque.localToWorld(V(0, 0, 10))).clone()); collier.position.copy(p); epave.add(collier); // le collier regarde vers +z (dans le repère de l'épave)
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.9, 9, 12, 1, false).rotateX(Math.PI / 2), detail(new THREE.MeshStandardMaterial({ color: 0x4a443c, roughness: 0.6, metalness: 0.7 }), 1)); tube.position.z = 1.5; collier.add(tube);
    for (const z of [1.5, 3.6, 5.7]) { const a = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.2, 8, 24), A.M.metal); a.position.z = z; collier.add(a); }
    const f = A.kit('cadre'); f.position.set(0, -1.45, 5.95); f.scale.setScalar(0.98); collier.add(f); for (const [n, x] of [['vantail_g', -0.4], ['vantail_d', 0.4]]) { const v = A.kit(n); v.position.set(x, -1.45, 5.95); collier.add(v); }
    const feux = [-1.9, 1.9].map((x) => { const s = glow(station ? 0x62e36c : 0xff4a2a, 2.4, 0.9); // rouge : rien ne répond ; vert : quai libre
      s.position.set(x, 1.9, 6.1); collier.add(s); return s; }); const l = station ? new THREE.PointLight(0xffc98a, 240, 120, 1.45) : new THREE.PointLight(0xffb060, 26, 26, 1.7); l.position.set(0, station ? 7 : 2.2, station ? 17 : 8); if (station) for (const [x, y] of [[-8, 8], [8, 8], [0, 12]]) { const s = glow(0xffe0b0, 5, 0.9), m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0x3a332a, roughness: 0.8, metalness: 0.5 })); s.position.set(x, y, 12); m.position.set(x, y, 5.8); collier.add(s, m); } /* un chantier éclaire son quai */ collier.add(l); quai.feux = feux; quai.lampe = l;
  }
  collier.updateMatrixWorld(true);
  // Le vaisseau arrimé : son flanc droit (le sas, +x) contre la porte du collier.
  { const n = V(0, 0, 1).transformDirection(collier.matrixWorld), porte = collier.localToWorld(V(0, 0, 6.2)), haut = V(0, 1, 0).transformDirection(collier.matrixWorld), droite = n.clone().negate(), arriere = droite.clone().cross(haut).normalize();
    quai.quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(droite, haut, arriere)); const sas = V(6, 1.45, 8).applyQuaternion(quai.quat); quai.pos = porte.clone().sub(sas); quai.approche = quai.pos.clone().addScaledVector(n, 22).addScaledVector(arriere, 14); quai.porte = porte; quai.normale = n; }

  // Par où l'on arrive dans la vraie partie : le couloir devant le collier est dégagé de ses rochers.
  const arrivee = {}; if (aussi) {
    const cote = V(0, 1, 0).cross(quai.normale).normalize(); arrivee.pos = quai.approche.clone().addScaledVector(quai.normale, PARTIE.distance).addScaledVector(cote, (hv() - 0.5) * 260).add(V(0, (hv() - 0.3) * 90, 0));
    const vers = W.clone().sub(arrivee.pos), im = scene.userData.rochers, zero = new THREE.Matrix4().makeScale(0, 0, 0), u = arrivee.pos.clone().addScaledVector(vers, -0.12), w = quai.approche.clone().sub(u); arrivee.yaw = Math.atan2(-vers.x, -vers.z); arrivee.tang = Math.atan2(vers.y, Math.hypot(vers.x, vers.z));
    for (let i = rochers.length - 1; i >= 0; i--) { const r = rochers[i], t = Math.max(0, Math.min(1, r.p.clone().sub(u).dot(w) / w.lengthSq())); if (r.p.distanceTo(u.clone().addScaledVector(w, t)) < 42 + r.r) { im.setMatrixAt(r.i, zero); rochers.splice(i, 1); } } im.instanceMatrix.needsUpdate = true;
  }

  // --- Ce que l'épave a perdu : tôles arrachées, poutrelles, et quelques gros morceaux, tout autour. C'est ce qu'on traverse en arrivant.
  const semis = []; if (!signal) {
    const h = creerAlea(deriver(graine, 61)), D = LIEUX.debris, o = new THREE.Object3D(), couloirs = [[quai.approche, quai.porte], [B, quai.approche]]; if (aussi) couloirs[1] = [arrivee.pos, quai.approche];
    const libre = (p, r) => couloirs.every(([u, v]) => { const w = v.clone().sub(u), k = Math.max(0, Math.min(1, p.clone().sub(u).dot(w) / w.lengthSq())); return p.distanceTo(u.clone().addScaledVector(w, k)) > D.couloir + r; });
    const place = (r, pres, loin) => { const long = h() < 0.62; for (let i = 0; i < 40; i++) {
        if (long) { // le long de l'arrivée : ils défilent de chaque côté
          const [u0, v0] = couloirs[1], w = v0.clone().sub(u0), l = w.length(); w.divideScalar(l); const n = V(h() - 0.5, (h() - 0.5) * 0.8, h() - 0.5); n.addScaledVector(w, -n.dot(w)).normalize(); const p = v0.clone().addScaledVector(w, 40 - h() * Math.min(l + 40, 620)).addScaledVector(n, D.couloir + r + Math.pow(h(), 1.6) * 85); if (libre(p, r) && p.distanceTo(W) > pres) return p; continue; }
        const k = h(), u = couloirs[1][0].clone().sub(W).normalize(), d = pres + Math.pow(h(), 1.5) * (loin - pres), p = V(h() - 0.5, (h() - 0.5) * 0.7, h() - 0.5).normalize().addScaledVector(u, k * 1.6).normalize().multiplyScalar(d).add(W); if (libre(p, r)) return p; } return null; };
    const semer = (geo, mat, n, taille, pres, loin, plein) => {
      const im = new THREE.InstancedMesh(geo, mat, n), c = new THREE.Color(); let m = 0; for (let i = 0; i < n; i++) { const e = taille[0] + Math.pow(h(), 2.2) * (taille[1] - taille[0]), p = place(e * (plein || 1), pres, loin); if (!p) continue; o.position.copy(p); o.rotation.set(h() * 6.28, h() * 6.28, h() * 6.28); o.scale.setScalar(e); o.updateMatrix(); im.setMatrixAt(m, o.matrix); const g = 0.6 + h() * 0.7; im.setColorAt(m++, c.setRGB(g, g * 0.95, g * 0.88)); if (plein) rochers.push({ p, r: e * plein, i: -1 }); }
      im.count = m; im.frustumCulled = false; scene.add(im); semis.push(im);
    };
    // Une plaque de coque : deux bords droits, coupés aux joints ; les deux autres arrachés, et le coin qui a plié.
    const tole = (nx, ny, barres) => {
      const P = [], N = [], tri = (...q) => { const n = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).normalize(); for (const v of q) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); } }, g = [], b = 0.12 + h() * 0.25, mord = [ny, nx].map((n) => { let m = h() * 0.1; return Array.from({ length: n + 1 }, () => { m = Math.max(0, Math.min(0.24, m + (h() - 0.5) * 0.16)); return m; }); });
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const x = i / nx - 0.5, y = j / ny - 0.5, tx = i === nx ? mord[0][j] : 0, ty = j === ny ? mord[1][i] : 0, pli = Math.max(0, x + y * 0.4 - 0.22); g.push(V((x - tx) * 2, (y - ty) * 1.3, x * x * b * 4 + pli * pli * b * 9 + (tx + ty) * 0.25)); }
      const G = (i, j) => g[j * (nx + 1) + i]; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (i === nx - 1 && j === ny - 1) continue; tri(G(i, j), G(i + 1, j), G(i + 1, j + 1)); tri(G(i, j), G(i + 1, j + 1), G(i, j + 1)); }
      for (const [x, y, z, l, k, m] of barres) { const q = new THREE.BoxGeometry(l, k, m).toNonIndexed(); q.translate(x, y, z); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); q.dispose(); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return geo;
    };
    const met = (c) => detail(new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.55, side: THREE.DoubleSide }), 3);
    if (!station) { // autour d'un chantier qui travaille, on ramasse
    semer(tole(7, 5, [[0, 0.3, -0.05, 1.7, 0.05, 0.12], [0, -0.3, -0.05, 1.5, 0.05, 0.12]]), met(0xa89a86), D.toles >> 1, [0.7, 7], 60, D.loin);
    semer(tole(9, 3, [[0, 0, -0.05, 1.6, 0.05, 0.12]]), met(0x8f8778), D.toles >> 1, [0.7, 7], 60, D.loin);
    semer(tole(4, 6, [[0.1, 0, -0.06, 0.06, 1.5, 0.14]]), met(0x94604a), D.toles >> 1, [0.6, 5], 60, D.loin);
    semer(tole(1, 1, [[0, 0, 0, 3.4, 0.07, 0.07], [0.2, 0.4, 0, 3, 0.07, 0.07], ...[-1.2, -0.6, 0, 0.6, 1.2].map((x) => [x, 0.2, 0, 0.05, 0.46, 0.05])]), met(0x8a8174), D.toles >> 1, [0.8, 5], 60, D.loin);
    }
    semer(piece('debris0', 'corps').geo, matiere('debris0', 'cockpit'), D.gros, [0.35, 0.95], 150, D.loin, 22);
  }

  // --- Dehors, à pied : le vaisseau du joueur vu de l'extérieur, son sas éclairé, le câble, des caisses à la dérive.
  const vaisseauHors = new THREE.Group(), porteV = V(), vide = { porte: porteV, butins: [], pres: 9, hors: vaisseauHors, montrer(oui) { vaisseauHors.visible = cable.visible = oui; }, lampe: 0 };
  {
    const c = new THREE.Mesh(piece(coqueV, 'corps').geo, detail(matiere(coqueV, 'cockpit'), VIDE_ECH)); c.add(new THREE.Mesh(piece(coqueV, 'corps').lueurs, LUEUR)); c.scale.setScalar(VIDE_ECH); c.rotation.y = Math.PI / 2; c.position.set(0, -0.6, 9.5); vaisseauHors.add(c); vaisseauHors.updateMatrixWorld(true);
    // Le sas du plan est à x = 6 : son tube va jusqu'au-delà du flanc de cette coque.
    const rc = new THREE.Raycaster(V(40, 1.45, 8), V(-1, 0, 0)), h = rc.intersectObject(c, false)[0], x1 = Math.max(6.5, Math.min(14, (h ? h.point.x : 7) + 1.4)); porteV.set(x1, 1.45, 8);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, x1 - 3, 12).rotateZ(Math.PI / 2), detail(new THREE.MeshStandardMaterial({ color: 0x6a6054, roughness: 0.55, metalness: 0.7 }), 1)); tube.position.set((x1 + 3) / 2, 1.45, 8); vaisseauHors.add(tube);
    const f = A.kit('cadre'); f.position.set(x1 - 0.15, 0, 8); f.rotation.y = Math.PI / 2; vaisseauHors.add(f); for (const [n, z] of [['vantail_g', 0.4], ['vantail_d', -0.4]]) { const v = A.kit(n); v.position.set(x1 - 0.15, 0, 8 + z); v.rotation.y = Math.PI / 2; vaisseauHors.add(v); }
    for (const z of [-1.9, 1.9]) { const s = glow(0xffb060, 2, 0.8); s.position.set(x1 + 0.1, 3.2, 8 + z); vaisseauHors.add(s); } vaisseauHors.visible = false;
  }
  const NC = 28, NR = 5, cg = new THREE.BufferGeometry(), cp = new Float32Array((NC + 1) * NR * 3), cn = new Float32Array((NC + 1) * NR * 3); { const ix = []; for (let i = 0; i < NC; i++) for (let j = 0; j < NR; j++) { const a0 = i * NR + j, b0 = i * NR + (j + 1) % NR; ix.push(a0, b0, a0 + NR, b0, b0 + NR, a0 + NR); } cg.setIndex(ix); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cg.setAttribute('normal', new THREE.BufferAttribute(cn, 3)); }
  const cable = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xd8a24a, roughness: 0.6, metalness: 0.1 })); cable.frustumCulled = false; cable.visible = false; scene.add(cable);
  // Le câble : de la porte du vaisseau à la ceinture, avec du mou qui ondule lentement.
  vide.vaisseau = (oui) => { vaisseauHors.visible = oui; };
  vide.tendre = (p, q, t) => {
    const L = p.distanceTo(q), mou = Math.min(5, 1.2 + L * 0.09), u = q.clone().sub(p).normalize(), n1 = V(0, 1, 0).cross(u).normalize(), n2 = u.clone().cross(n1), c = V();
    for (let i = 0; i <= NC; i++) { const k = i / NC, e = Math.sin(k * Math.PI); c.lerpVectors(p, q, k).addScaledVector(n1, e * mou * Math.sin(k * 4 + t * 0.35) * 0.6).addScaledVector(n2, -e * mou * (0.7 + 0.3 * Math.sin(k * 6 - t * 0.27))); for (let j = 0; j < NR; j++) { const w = j / NR * 6.283, o = (i * NR + j) * 3, x = Math.cos(w), y = Math.sin(w); for (let m = 0; m < 3; m++) { const d = n1.getComponent(m) * x + n2.getComponent(m) * y; cn[o + m] = d; cp[o + m] = c.getComponent(m) + d * 0.028; } } }
    cg.attributes.position.needsUpdate = cg.attributes.normal.needsUpdate = true;
  };
  { // Les caisses, échappées par la déchirure, le long du flanc.
    const cote = V(0, 1, 0).cross(quai.normale).normalize(), h = creerAlea(deriver(graine, 23)); for (let i = 0; i < VIDE.caisses; i++) { const o = A.kit('coffre', 1), s = i % 2 ? 1 : -1; o.position.copy(quai.porte).addScaledVector(cote, s * (7 + h() * 9 + i * 2)).addScaledVector(quai.normale, 4 + h() * 9).add(V(0, (h() - 0.4) * 11, 0)); o.rotation.set(h() * 6, h() * 6, h() * 6); o.visible = false; scene.add(o); vide.butins.push({ o, pos: o.position, tour: V(h() - 0.5, h() - 0.5, h() - 0.5).multiplyScalar(0.3), n: VIDE.ferraille[0] + Math.floor(h() * (VIDE.ferraille[1] - VIDE.ferraille[0] + 1)), pris: false }); }
  }

  // --- Des bancs de poussière autour de l'épave : on la devine avant de la voir.
  const bancs = [];
  {
    const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N), g = Array.from({ length: 33 * 33 }, () => al()), n = (u, v) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, G = (p, q) => g[(q & 31) * 33 + (p & 31)]; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = 0, a = 0.5, f = 4 / N; for (let k = 0; k < 5; k++) { v += a * n(i * f, j * f); a *= 0.5; f *= 2; } const r = Math.hypot(i - N / 2, j - N / 2) / (N / 2), o = (j * N + i) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = Math.max(0, Math.min(1, (v - 0.28) * 2.2)) * Math.pow(Math.max(0, 1 - r), 1.3) * 255; }
    x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c);
    for (let i = 0; i < 15; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: i % 3 ? 0x8a6a4a : 0x4c5a58, transparent: true, depthWrite: false, opacity: 0.2, rotation: al() * 6, fog: false })); const a = al() * 6.28, d = 70 + al() * 190; s.position.set(W.x + Math.cos(a) * d, W.y + (al() - 0.5) * 120, W.z + Math.sin(a) * d); s.scale.setScalar(150 + al() * 190); scene.add(s); bancs.push(s); }
  }

  // --- Le vaisseau (on est dedans) : son projecteur, et le faisceau dans la poussière.
  const vaisseau = new THREE.Group(); scene.add(vaisseau); vaisseau.add(vaisseauHors);
  // Le verre du projecteur : un cœur, des anneaux, des salissures ; sans lui, c'est une tache ronde.
  const cookie = (() => { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), h = creerAlea(5), g = Array.from({ length: 256 }, () => h()), br = (u, v) => { const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, G = (p, q) => g[((q & 15) << 4) + (p & 15)]; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1, v = (j + 0.5) / n * 2 - 1, r = Math.hypot(u, v), w = Math.atan2(v, u) * 2.55, l = (0.30 + 0.70 * Math.exp(-r * r * 5)) * (0.9 + 0.1 * Math.cos(r * 38)) * (0.72 + 0.28 * br(w + 8, r * 3)) * (0.8 + 0.4 * br(u * 5 + 9, v * 5 + 9)), o = (j * n + i) * 4; im.data[o] = 255 * Math.min(1, l); im.data[o + 1] = 246 * Math.min(1, l); im.data[o + 2] = 228 * Math.min(1, l); im.data[o + 3] = 255; }
    x.putImageData(im, 0, 0); return new THREE.CanvasTexture(c); })();
  const proj = new THREE.SpotLight(0xfff0d8, 0, 480, 0.2, 0.75, 1.15), but = new THREE.Object3D(); proj.position.set(0.5, 0.3, -3.4); but.position.set(0, 0, -100); vaisseau.add(proj, but); proj.target = but; proj.map = cookie;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(17, 90, 32, 1, true).translate(0, -45, 0).rotateX(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } },
    vertexShader: 'varying vec3 vN,vV;varying float vL;void main(){vL=-position.z/90.;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying vec3 vN,vV;varying float vL;uniform float uK;void main(){float f=abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(vec3(1.,.93,.80)*uK*.085*pow(f,1.6)*pow(1.-vL,2.2)*smoothstep(0.,.03,vL),1.);}' }));
  cone.position.copy(proj.position); vaisseau.add(cone);

  // --- La poussière qui défile : c'est elle qui dit la vitesse. Tout se calcule dans le shader.
  const N_P = 2600, pg = new THREE.BufferGeometry(), pp = new Float32Array(N_P * 3), pr = new Float32Array(N_P); for (let i = 0; i < N_P; i++) { pp[i * 3] = al() * 160; pp[i * 3 + 1] = al() * 160; pp[i * 3 + 2] = al() * 160; pr[i] = al(); }
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('rnd', new THREE.BufferAttribute(pr, 1));
  const pou = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uO: { value: V() }, uA: { value: V(0, 0, -1) }, uK: { value: 0 }, uS: { value: soleil }, uPx: { value: 1 } },
    vertexShader: `attribute float rnd;uniform vec3 uO,uA,uS;uniform float uK,uPx;varying vec3 vC;void main(){vec3 p=uO+mod(position-uO+80.,160.)-80.;vec3 r=p-uO;float d=length(r);vec3 n=r/max(d,.01);
     float s=.10+1.5*pow(max(dot(n,uS),0.),10.);float c=smoothstep(.965,.992,dot(n,uA))*uK*smoothstep(110.,8.,d)*2.2;vC=vec3(1.,.80,.58)*s+vec3(1.,.93,.82)*c;vC*=smoothstep(80.,45.,d)*smoothstep(2.,6.,d)*(.4+rnd);
     vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=uPx*clamp((26.+50.*rnd*rnd)/max(-m.z,1.),1.1,5.);}`,
    fragmentShader: 'varying vec3 vC;void main(){float a=smoothstep(.5,.05,length(gl_PointCoord-.5));gl_FragColor=vec4(vC*a*.55,1.);}' });
  const poussiere = new THREE.Points(pg, pou); poussiere.frustumCulled = false; scene.add(poussiere);

  // --- Le grand passage : plus long que l'épave, il longe le vaisseau, presque noir devant la nébuleuse.
  const G = creerLieux({ THREE, glow }).gardien(), geant = new THREE.Group(); geant.add(G); G.scale.setScalar(12); if (G.userData.onde) G.userData.onde.visible = false; geant.visible = false; scene.add(geant);
  for (const l of G.userData.lampes) { l.sprite.material.opacity = l.base = l.base * 0.35; l.sprite.material.fog = false; }
  const mg = G.userData.pulse[0].materiau; mg.color.set(0x6a625c);
  const ombre = { t: -1, regard: 0, de: V(), vers: V(), face: V(), cap: 0, G: geant,
    lancer(p, q) { const av = V(0, 0, -1).applyQuaternion(q).setY(0).normalize(), dr = V(-av.z, 0, av.x); this.de.copy(p).addScaledVector(av, 60).addScaledVector(dr, -760).add(V(0, 60, 0)); this.vers.copy(p).addScaledVector(av, 420).addScaledVector(dr, 900).add(V(0, 130, 0)); this.t = 0; this.regard = 0; geant.visible = true; } };

  const croiseurs = signal ? null : await creerCroiseurs({ THREE, scene, glow, detail, graine });
  const contacts = { balise: { nom: 'balise', pos: B, r: 3, la: true }, epave: { nom: 'epave', mot: station.toUpperCase(), pos: W, r: 60, la: true } };
  const rc = new THREE.Raycaster(), a = V(), b = V(), ax = V(), sphere = new THREE.Sphere(); let tr = 0, dCoque = Infinity;
  // Ce qu'il y a devant : la sphère d'un rocher, ou la coque de l'épave (un rayon, une image sur trois).
  function obstacle(p, d, portee) {
    let m = Infinity; for (const r of rochers) { a.copy(r.p).sub(p); const l = a.length() - r.r; if (l > portee) continue; const k = a.dot(d); if (l < 3) { m = Math.min(m, k > 0 ? Math.max(0, l) : m); continue; } if (k < 0) continue; const e = Math.sqrt(Math.max(0, a.lengthSq() - k * k)); if (e < r.r + 5) m = Math.min(m, Math.max(0, k - Math.sqrt(Math.max(0, (r.r + 5) ** 2 - e * e)))); }
    if (epave.visible && p.distanceTo(W) < 340) { if (++tr % 3 === 0) { rc.set(p, d); rc.far = portee + 20; const h = rc.intersectObjects([coque], false)[0]; dCoque = h ? Math.max(0, h.distance - 6) : Infinity; } } else dCoque = Infinity;
    return Math.min(m, dCoque);
  }
  // À pied dans le vide : la normale de la coque juste devant (l'épave, ou le flanc du vaisseau), ou null.
  const rv = new THREE.Raycaster(), solides = [...(signal ? [] : [coque]), ...vaisseauHors.children.filter((x) => x.isMesh)]; if (!signal) collier.traverse((x) => { if (x.isMesh && x.geometry.type === 'CylinderGeometry') solides.push(x); });
  // vide.voir(p, d) : à quelle distance est ce qu'on regarde ; la lampe se règle dessus, comme un œil.
  vide.voir = (p, d) => { rv.set(p, d); rv.far = 60; const h = rv.intersectObjects(solides, false)[0]; let m = h ? h.distance : 60; m = Math.min(m, p.distanceTo(vide.vise || quai.porte)); for (const l of [vide.butins, vide.proches || []]) for (const c of l) if (c.o.visible) m = Math.min(m, p.distanceTo(c.pos)); vide.pres = Math.max(1.5, m); };
  vide.solides = solides;
  vide.mur = (p, d, l) => { rv.set(p, d); rv.far = l; const h = rv.intersectObjects(solides, false)[0]; return h ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null; };
  // Rester hors des rochers même en glissant de côté ou en reculant.
  function repousser(p) { let n = false; for (const r of rochers) { a.copy(p).sub(r.p); const l = a.length(), m = r.r + 5; if (l < m) { p.copy(r.p).addScaledVector(a, m / Math.max(l, 0.01)); n = true; } } return n; }

  // Un couloir sans rocher de u à v, plus large au bout.
  function degager(u, v, large, bout = large) {
    const im = scene.userData.rochers, zero = new THREE.Matrix4().makeScale(0, 0, 0), w = v.clone().sub(u), l = w.lengthSq();
    for (let i = rochers.length - 1; i >= 0; i--) { const r = rochers[i]; if (r.i < 0) continue; const k = Math.max(0, Math.min(1, r.p.clone().sub(u).dot(w) / l)); if (r.p.distanceTo(u.clone().addScaledVector(w, k)) < large + r.r || r.p.distanceTo(v) < bout + r.r) { im.setMatrixAt(r.i, zero); rochers.splice(i, 1); } } im.instanceMatrix.needsUpdate = true;
  }
  if (signal) { epave.visible = balise.visible = false; contacts.balise.la = contacts.epave.la = false; }

  // De près, le projecteur pivote vers ce qui est devant et s'ouvre assez pour le couvrir.
  function viserProj(vers, pres, large) {
    if (!vers || pres > 160) return; vaisseau.updateMatrixWorld(); vaisseau.worldToLocal(a.copy(vers)); if (a.z > -5 || Math.hypot(a.x, a.y) > -a.z) return;
    a.normalize(); b.set(0, 0, -1).lerp(a, Math.min(1, (160 - pres) / 60)).normalize(); but.position.copy(b).multiplyScalar(100); cone.quaternion.setFromUnitVectors(ax.set(0, 0, -1), b); proj.angle = Math.min(0.75, Math.max(0.2, Math.atan2(large * 1.15, Math.max(4, pres))));
  }
  function image(dt, t, { projecteur = 0, px = 1, pres = 0, vers = null, large = 0 } = {}) {
    disque.position.copy(camera.position).addScaledVector(soleil, 8600);
    const oeil = vaisseau.position; pou.uniforms.uO.value.copy(camera.position); pou.uniforms.uA.value.set(0, 0, -1).applyQuaternion(vaisseau.quaternion); pou.uniforms.uK.value = projecteur; pou.uniforms.uPx.value = px; scene.userData.etoiles.material.uniforms.uPx.value = px;
    proj.intensity = projecteur * (pres ? Math.min(5200, 13 * Math.pow(Math.max(6, pres), 1.15)) : 5200); // de près, le projecteur se règle seul
    cone.material.uniforms.uK.value = projecteur; cone.visible = projecteur > 0.01;
    // Dans le vide, le projecteur est la lampe du casque : il part de l'oeil.
    if (vide.lampe) { vaisseau.updateMatrixWorld(); proj.position.copy(vaisseau.worldToLocal(a.copy(camera.position))); but.position.copy(vaisseau.worldToLocal(b.set(0.15, -0.1, -30).applyQuaternion(camera.quaternion).add(camera.position))); proj.intensity += (vide.lampe * Math.max(9, Math.min(230, 3.1 * vide.pres * vide.pres)) - proj.intensity) * Math.min(1, dt * 5 + (proj.intensity > 400 ? 1 : 0)); cone.visible = false; proj.angle = 0.42; pou.uniforms.uK.value = 0.25; pou.uniforms.uA.value.set(0, 0, -1).applyQuaternion(camera.quaternion); } else { proj.position.set(0.5, 0.3, -3.4); but.position.set(0, 0, -100); proj.angle = 0.2; cone.quaternion.identity(); viserProj(vers, pres, large); }
    for (const c of vide.butins) if (c.o.visible) { c.o.rotation.x += c.tour.x * dt; c.o.rotation.y += c.tour.y * dt; c.o.rotation.z += c.tour.z * dt; }
    // Deux éclats, un silence : on la repère de loin, son feu ne rapetisse pas tout à fait.
    const u = t % 1.9, coup = (a) => (u < a ? 0 : Math.exp(-(u - a) * 9)), bat = Math.min(1, coup(0) + coup(0.28) * 0.8); feu.material.opacity = 0.16 + bat * 0.84; feu.scale.setScalar(Math.max(6, camera.position.distanceTo(balise.position) * 0.045) * (0.7 + 0.5 * bat)); feuL.intensity = 26 + bat * 150; if (balise.visible) balise.rotation.set(Math.sin(t * 0.11) * 0.4, t * 0.13, 0.3);
    for (const l of lieu.userData.lampes) l.sprite.material.opacity = l.base * (station || Math.sin(t * 9 + l.ph * 7) * Math.sin(t * 2.3 + l.ph) > -0.55 ? 1 : 0.1);
    for (const s of quai.feux) s.material.opacity = 0.35 + 0.65 * (Math.sin(t * 3.2) > 0 ? 1 : 0);
    for (const s of bancs) { s.position.x += dt * 0.35; s.material.opacity = 0.2 * Math.min(1, Math.max(0, (s.position.distanceTo(oeil) - 45) / 130)); }
  }
  function passer(dt, t) {
    const oeil = vaisseau.position;
    if (ombre.t >= 0) {
      ombre.t += dt / PASSAGE.duree; const k = ombre.t; a.lerpVectors(ombre.de, ombre.vers, k); a.addScaledVector(b.copy(oeil).sub(a), 0.45 * ombre.regard * Math.sin(Math.min(1, k) * Math.PI)); geant.position.copy(a); geant.position.y += Math.sin(t * 0.5) * 5;
      ax.copy(ombre.vers).sub(ombre.de).normalize().lerp(b.copy(oeil).sub(geant.position).normalize(), 0.7 * ombre.regard); geant.rotation.set(0, Math.atan2(-ax.z, ax.x), Math.sin(t * 0.37) * 0.06 + ax.y); mg.emissiveIntensity = 0.07 + 0.05 * Math.sin(t * 1.1) + 1.6 * ombre.regard;
      if (k >= 1) { ombre.t = -1; geant.visible = false; }
    }
  }
  // Une autre épave prend la place : ce qui n'appartient qu'à cet espace est rendu (les modèles restent en cache).
  function liberer() {
    croiseurs?.liberer(); ciel.dispose(); cibleReflet.dispose(); scene.userData.rochers.dispose(); cg.dispose(); scene.userData.etoiles.geometry.dispose(); scene.userData.etoiles.material.dispose(); pg.dispose(); pou.dispose(); cone.geometry.dispose(); cone.material.dispose(); bancs[0].material.map.dispose(); semis.forEach((m) => { m.dispose(); if (m.geometry !== piece('debris0', 'corps').geo) { m.geometry.dispose(); m.material.dispose(); } }); cookie.dispose(); for (const b of bancs) b.material.dispose(); proj.dispose(); scene.clear();
  }
  return { scene, camera, reflet, soleil, vaisseau, contacts, quai, ombre, croiseurs, vide, obstacle, repousser, rochers, balise, epave, coque, arrivee, bancs, degager, outils: { glow, detail }, image, passer, liberer, prendre() { balise.visible = false; contacts.balise.la = false; } };
}
