// Poste de pilotage : l'intérieur du vaisseau (poste, carré, coursive, sas, soute, machines).
//
// const I = await creerInterieur(A, E, seed) ; A : visiere.atelier ; E : src/cockpitEspace.js.
// Le poste est la case (0, 0), nez vers -z ; le reste est bâti par le kit des épaves (src/visiereMonde.js)
// d'après data/cockpit.js (PLAN), propre et éclairé.
// I.scene, I.camera ; I.regles, I.lab, I.zone(x, z), I.portes, I.obstacles ;
// I.ecrans(etat) : redessine les trois écrans du pupitre ; I.image(dt, t, etat) : lumières, portes, écrans, feu ;
// I.butin(n) : caisses en vue dans la soute ; I.panne : { feux: [{ pos, force, nom }], allumer(), souffle } ;
// I.espace(E) : l'espace a changé (une autre épave). I.sasExterieur(k) : 0 fermé, 1 ouvert.

import { PLAN, TEXTES } from '../data/cockpit.js';
import { DIRS, cleArete } from './visiereNiveau.js';
import { habiller } from './cockpitMatieres.js';
import { creerCarre } from './cockpitCarre.js';
import { creerSoute } from './cockpitSoute.js';

const D_MOTEUR = { r: 0.754 / Math.cos(Math.PI / 8), h: 1.6, y: 1.22 }; // la braise du moteur, entre le fond de sa cage (0,739 m de l'axe) et les lames (0,78 m)
const Z0 = 2; // la cloison arrière du poste
// Coins des vitres, repère du modèle (art/blender/decor/poste.py) : x, y (avant), z (haut).
const S0 = [1.62, 0.1, 0.98], S1 = [1.5, 1.9, 0.96], S2 = [0.82, 3.25, 0.92], T0 = [1.18, 0.1, 2.52], T1 = [0.96, 1.55, 2.52], T2 = [0.52, 2.42, 2.4];
const g = (p) => [-p[0], p[1], p[2]];

const borne0 = (x, a, b) => Math.max(a, Math.min(b, x));
export async function creerInterieur(A, E, graine) {
  const { THREE, KM, kit, T, M } = A, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), du = ([x, y, z]) => V(x, z, Z0 - y);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(74, 1, 0.03, 60); scene.add(camera);
  scene.fog = new THREE.FogExp2(0x0a0806, 0.012); scene.environment = E.reflet;
  await Promise.all([A.pieces('verriere'), A.pieces('pupitre')]);

  // --- Le plan, au format des épaves : le même constructeur s'en charge.
  const cases = new Map(), zones = {}, portes = {};
  for (const id in PLAN.zones) { zones[id] = { id, seg: -1, ...PLAN.zones[id] }; for (const [x, z] of zones[id].cases) cases.set(`${x},${z}`, id); }
  cases.set(PLAN.poste.join(), 'poste'); cases.set(PLAN.dehors.join(), 'dehors');
  const lab = (x, z) => cases.get(`${x},${z}`) || '.';
  PLAN.portes.forEach(([a, b], i) => { portes[cleArete(...a, ...b)] = { a, b, verrou: false, dehors: i === PLAN.portes.length - 1 }; });
  const poses = [
    { genre: 'fauteuil', id: 'v1', x: 0, z: 0, libre: [0, 0.98] },
    { genre: 'couchette', id: 'v2', x: -1, z: 1, dir: 3, dl: 0 },
    { genre: 'generateur', id: 'v3', x: 1, z: 3, libre: [0.55, 0.35] },
    { genre: 'decorConsole', id: 'v4', x: 0, z: 3, dir: 3, dl: 0 },
  ];
  const niveau = { habite: 'vaisseau', L: 4, H: 4, lab, zones, noms: PLAN.noms, portes, poses, mobs: [], renforts: [], ecrits: [], murs: { '-1,1,2': 'mur_d' } /* derrière les photos */, baies: [[-1, 1]], verrou: null, purge: null, machines: null };
  const regles = A.creerNiveauRegles(niveau), rien = new THREE.MeshBasicMaterial({ visible: false });
  const X = Object.assign(Object.create(A.X), { S: { yaw: 0, pos: V() }, starMat: rien, SFX: Object.assign(Object.create(A.X.SFX), { buzz() {} }), emit() {} });
  const monde = A.creerMonde(X, { niveau, regles, graine, ouverts: new Set(), courant: true }); scene.add(monde.world); monde.lotsMaj(0, 2); monde.eclairage(true);
  for (const h of monde.HOT) if (h.id === 'sas') h.o.visible = true;

  // --- Le poste : verrière, pupitre, vitres, écrans.
  const poste = new THREE.Group(); poste.position.z = Z0; scene.add(poste); for (const n of ['verriere', 'pupitre']) poste.add(kit(n));
  { // l'arrière : de la cloison au premier arceau, et le dessus du poste
    const m = KM.murs; for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3, 0.16), m); b.position.set(s * 1.82, 1.5, Z0 - 0.10); b.castShadow = b.receiveShadow = true; scene.add(b); }
    const h = new THREE.Mesh(new THREE.BoxGeometry(4, 0.5, 0.2), m); h.position.set(0, 2.82, Z0 - 0.1); h.castShadow = true; scene.add(h); }
  // Les vitres : presque rien, sauf face au soleil où l'on voit la crasse, les rayures et le givre.
  const verre = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uS: { value: V(0, 0, -1) }, uF: { value: 1 }, uG: { value: 0 } },
    vertexShader: 'varying vec3 vP;varying vec2 vUv;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vP;varying vec2 vUv;uniform vec3 uS;uniform float uF,uG;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.7)*.15+n(p*11.)*.08;}
 void main(){vec3 d=normalize(vP-cameraPosition);float s=max(dot(d,uS),0.);vec2 q=vP.xy*1.6+vP.zz*vec2(1.1,.4);
  float sale=smoothstep(.42,.78,fb(q*2.2)),essuie=smoothstep(.35,.6,fb(vec2(length(q-vec2(.3,1.2))*9.,atan(q.y-1.2,q.x-.3)*1.5)));
  float ray=pow(1.-abs(n(vec2(q.x*38.+q.y*9.,q.y*2.))*2.-1.),26.)*step(.55,n(q*3.))+pow(1.-abs(n(vec2(q.y*52.-q.x*30.,q.x*3.))*2.-1.),30.)*step(.6,n(q*2.3+7.));
  float bord=1.-smoothstep(0.,.13,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y)));
  float l=.004+.018*pow(s,6.)+.30*pow(s,48.);vec3 c=vec3(1.,.80,.56)*l*uF*(.25+sale*.8+essuie*.35+ray*1.5+bord*1.1);
  float g=uG*smoothstep(.35,.0,min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y))-.12*fb(q*5.));c+=vec3(.55,.62,.62)*g*.10;
  gl_FragColor=vec4(c,.05+.10*sale*.5+bord*.25);}` });
  verre.blending = THREE.CustomBlending; verre.blendSrc = THREE.OneFactor; verre.blendDst = THREE.OneMinusSrcAlphaFactor;
  const pane = (a, b, c, d) => { const G = new THREE.BufferGeometry(), P = [a, b, c, d].map(du); G.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((p) => p.toArray()), 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); G.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.Mesh(G, verre); m.renderOrder = 5; scene.add(m); };
  for (const f of [(p) => p, g]) { pane(f(S0), f(S1), f(T1), f(T0)); pane(f(S1), f(S2), f(T2), f(T1)); }
  pane(S2, g(S2), g(T2), T2); pane(T1, T2, g(T2), g(T1));

  // Les écrans : de vieux tubes ambrés, dessinés dix fois par seconde.
  const ecran = (x, y, z, l, h, rz, W, H) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshStandardMaterial({ color: 0x050403, roughness: 0.75, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 1.05, envMapIntensity: 0.25 }));
    m.position.copy(du([x, y, z])); m.rotation.order = 'YXZ'; m.rotation.set(-16 * Math.PI / 180, rz * Math.PI / 180, 0); m.translateZ(0.012); scene.add(m); return { c, x: c.getContext('2d'), t, m };
  };
  const EC = { milieu: ecran(0, 2.42, 1.115, 0.56, 0.34, 0, 640, 388), gauche: ecran(-0.68, 2.2, 1.085, 0.4, 0.28, 34, 448, 314), droite: ecran(0.68, 2.2, 1.085, 0.4, 0.28, -34, 448, 314) };

  // --- Les lumières. Le soleil entre par la verrière et ses ombres glissent quand le vaisseau tourne.
  scene.add(new THREE.HemisphereLight(0x8a918a, 0x3a2c20, 0.55));
  const sol = new THREE.DirectionalLight(0xffd9ac, 3.9); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.012; Object.assign(sol.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 34 }); sol.shadow.autoUpdate = false; scene.add(sol, sol.target); sol.target.position.set(-1.2, 1.2, 2.4);
  const lueur = new THREE.PointLight(0xffa858, 0.9, 3.4, 1.7); lueur.position.set(0, 1.25, Z0 - 2.05); const veille = new THREE.PointLight(0xff5a30, 0.5, 4.5, 1.6); veille.position.set(0, 2.32, Z0 - 0.7); scene.add(lueur, veille);
  const salles = [0, 1].map(() => { const l = new THREE.SpotLight(0xffffff, 0, 7, 1.02, 0.8, 0.9); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.02; l.shadow.camera.near = 0.15; l.shadow.autoUpdate = false; scene.add(l, l.target); return l; });
  const douce = new THREE.PointLight(0xffdcb4, 0, 11, 0.6); scene.add(douce);
  const rouge = new THREE.PointLight(0xff3a18, 0, 14, 1.4), brasier = new THREE.PointLight(0xff8a30, 0, 9, 1.5); scene.add(rouge, brasier);

  // --- La soute se remplit, le carré est habité.
  const caisses = [], places = [[-1.1, 0.35, 0.1], [-1.2, 1.35, -0.25], [-0.1, 1.5, 0.2], [-1.12, 0.4, 0.35, 0.74], [1.0, 1.35, 0.1], [-0.15, 1.45, -0.2, 0.74]];
  for (const [x, z, r, y = 0] of places) { const c = kit('caisse'); c.userData.garde = true; /* sa peau de caisse, pas celle des murs */ c.position.set(-4 + x, y, 12 + z); c.rotation.y = r; c.visible = false; scene.add(c); caisses.push(c); }
  { const t = kit('table'); t.userData.garde = true; t.position.set(-0.9, 0, 4 - 1.2); t.rotation.y = 0.05; scene.add(t); monde.obstacles.push({ x: -0.9, z: 2.8, r: 0.55 }); }
  const carre = await creerCarre(A, scene, monde), soute = creerSoute(A, scene, monde, carre);

  // --- Le coeur du moteur : derrière les ailettes, un tambour de braise qui tourne ; il s'emballe avec les gaz.
  const braise = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0.3 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv;uniform float uT,uK;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 void main(){float a=vUv.x*24.+uT*3.,l=smoothstep(.30,.5,abs(fract(a)-.5));float b=n(vec2(vUv.x*30.+uT*3.,vUv.y*9.-uT*1.4))*.6+n(vec2(vUv.x*70.,vUv.y*22.-uT*3.))*.4;float e=smoothstep(0.,.18,vUv.y)*(1.-smoothstep(.82,1.,vUv.y));float f=(.25+.75*l)*(.35+b)*e*(.25+uK*1.5);gl_FragColor=vec4(mix(vec3(.55,.07,.01),vec3(1.,.55,.18),clamp(f,0.,1.))*f*1.9,1.);}` });
  const tambour = new THREE.Mesh(new THREE.CylinderGeometry(D_MOTEUR.r, D_MOTEUR.r, D_MOTEUR.h, 8, 1, true).rotateY(Math.PI / 8), braise); { const v = monde.HOT.find((h) => h.id === 'v3').o.position; tambour.position.set(v.x, D_MOTEUR.y, v.z); } scene.add(tambour); let tourM = 0, regime = 0.3;

  // --- L'avarie : deux foyers et une conduite qui fuit. La flamme est un plan qui fait face, creusé par du bruit.
  const flammeM = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uG: { value: Math.random() * 9 }, uF: { value: 0 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vUv;uniform float uT,uK,uG,uF;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.07+3.1;a*=.5;}return v;}
 void main(){vec2 u=vec2(vUv.x*2.-1.,vUv.y);float t=uT+uG;
  if(uF<.5){float y=u.y;vec2 q=vec2(u.x*2.6+uG,y*1.9-t*1.5);q.x+=(fb(q*1.3+4.)-.5)*1.1*y;float b=fb(q)*.62+fb(q*vec2(2.6,1.7)-vec2(0.,t*1.3))*.38;
   float haut=(1.-pow(abs(u.x),1.7))*(.55+.75*fb(vec2(u.x*2.3+uG*3.,t*.9)))*uK;float f=clamp((b-.30-y/max(haut,.05)*.34)*3.4,0.,1.)*(1.-smoothstep(.62,1.,abs(u.x)))*smoothstep(0.,.05,y);
   vec3 c=mix(vec3(.50,.05,.005),vec3(1.,.30,.035),smoothstep(.08,.45,f));c=mix(c,vec3(1.,.72,.34),smoothstep(.55,1.,f));gl_FragColor=vec4(c*f*1.9,f*.7);}
  else{float b=fb(vec2(u.x*1.6+uG,u.y*1.5-t*.55)),e=(1.-smoothstep(.2,.95,abs(u.x)))*smoothstep(0.,.25,u.y)*(1.-smoothstep(.55,1.,u.y));float a=e*smoothstep(.34,.75,b)*uK*.55;gl_FragColor=vec4(mix(vec3(.035,.03,.028),vec3(.42,.42,.40),step(1.5,uF))*a,a);}}`, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const plan = (l, h) => new THREE.PlaneGeometry(l, h).translate(0, h / 2, 0), foyers = [];
  const foyer = (nom, x, y, z, l, h, sorte) => { const G = new THREE.Group(), pl = []; G.position.set(x, y, z); for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(plan(l * (1.75 - i * 0.3), h * (1.25 - i * 0.2)), flammeM()); m.material.uniforms.uF.value = sorte === 'fuite' ? 2 : 0; m.position.set((i - 1) * l * 0.16, 0, i * 0.16 - 0.16); G.add(m); pl.push(m); } const f = new THREE.Mesh(plan(l * 1.5, sorte === 'fuite' ? 0.01 : 2.6), flammeM()); f.material.uniforms.uF.value = 1; f.position.y = h * 0.35; f.visible = sorte !== 'fuite'; G.add(f); pl.push(f); G.visible = false; scene.add(G); foyers.push({ nom, sorte, pos: V(x, y + 0.6, z), force: 0, G, pl }); };
  foyer('feu1', 1.15, 0, 13.2, 1.1, 1.35, 'feu'); foyer('feu2', 3.4, 0, 10.75, 0.9, 1.15, 'feu'); foyer('fuite', -1.35, 1.0, 13.3, 0.9, 1.5, 'fuite');
  const panne = { feux: foyers, on: false, allumer() { this.on = true; for (const f of foyers) f.force = 1; }, get reste() { return foyers.reduce((s, f) => s + f.force, 0); } };

  // --- Écrans ----------------------------------------------------------------------------------------------
  const AMB = '#ffb45a', PALE = '#ffe0ae', SOMBRE = 'rgba(255,170,80,.34)', R2 = '#ff6a48', TE = TEXTES.ecrans;
  const police = (n, gras = 600) => `${gras} ${n}px "Barlow Semi Condensed",sans-serif`;
  function fondEcran(e) { const { x, c } = e, w = c.width, h = c.height; const gr = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.7); gr.addColorStop(0, '#1c1007'); gr.addColorStop(1, '#070403'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.textBaseline = 'alphabetic'; x.lineWidth = 2; return [x, w, h]; }
  function lignes(e) { const { x, c } = e; x.fillStyle = 'rgba(0,0,0,.20)'; for (let y = 0; y < c.height; y += 4) x.fillRect(0, y, c.width, 2); e.t.needsUpdate = true; }
  // Un seul écran redessiné à la fois : les trois d'un coup faisaient un à-coup dix fois par seconde. quoi : 0, 1, 2, ou tous.
  function ecrans(s, quoi = -1) {
    if (quoi < 1) { // l'oreille : vue du dessus, le nez en haut
      const [x, w, h] = fondEcran(EC.milieu), cx = w / 2, cy = h * 0.93, R = h * 0.82; x.strokeStyle = SOMBRE;
      for (const k of [0.33, 0.66, 1]) { x.beginPath(); x.arc(cx, cy, R * k, Math.PI * 1.03, Math.PI * 1.97); x.stroke(); } for (let i = 0; i <= 6; i++) { const a = Math.PI * (1.03 + 0.94 * i / 6); x.beginPath(); x.moveTo(cx + Math.cos(a) * R * 0.1, cy + Math.sin(a) * R * 0.1); x.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); x.globalAlpha = 0.45; x.stroke(); x.globalAlpha = 1; }
      if (s.coupe) { x.fillStyle = R2; x.font = police(46, 700); x.textAlign = 'center'; x.fillText(TE.coupe, cx, h * 0.55); lignes(EC.milieu); } else {
        if (s.onde >= 0) { x.strokeStyle = PALE; x.globalAlpha = 1 - s.onde; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, R * Math.min(1, s.onde * 1.1), Math.PI * 1.03, Math.PI * 1.97); x.stroke(); x.globalAlpha = 1; x.lineWidth = 2; }
        for (const c of s.echos) { const der = Math.abs(c.cap) > 1.45, a = -Math.PI / 2 + Math.max(-1.46, Math.min(1.46, c.cap)), r = R * Math.min(1, Math.sqrt(c.d / 2000)), px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; x.globalAlpha = Math.max(0.25, Math.min(1, c.vif)); x.fillStyle = c.nom === 'ombre' ? R2 : AMB; const gr = x.createRadialGradient(px, py, 0, px, py, 34); gr.addColorStop(0, c.nom === 'ombre' ? 'rgba(255,90,50,.95)' : 'rgba(255,190,100,.95)'); gr.addColorStop(1, 'rgba(255,150,60,0)'); x.fillStyle = gr; x.fillRect(px - 34, py - 34, 68, 68); x.fillStyle = PALE; x.font = police(26, 700); x.textAlign = a > -Math.PI / 2 ? 'right' : 'left'; if (c.nom[0] !== 'x') /* un essaim : des points, pas dix étiquettes */ x.fillText(`${der ? '↓ ' : ''}${c.mot || TE[c.nom] || TE.inconnu} ${Math.round(c.d)} m`, px + (a > -Math.PI / 2 ? -26 : 26), py + 9); x.globalAlpha = 1; }
        x.fillStyle = AMB; x.beginPath(); x.moveTo(cx, cy - 20); x.lineTo(cx + 13, cy + 8); x.lineTo(cx - 13, cy + 8); x.fill();
        x.font = police(24, 700); x.textAlign = 'left'; x.fillText(TE.oreille, 18, 34); x.textAlign = 'right'; x.fillText(s.pretEcoute ? 'R' : '···', w - 18, 34); lignes(EC.milieu); }
    }
    if (quoi < 0 || quoi === 1) { // à gauche : le vaisseau
      const [x, w, h] = fondEcran(EC.gauche); x.textAlign = 'left'; const barre = (y, nom, v, alerte) => { x.fillStyle = alerte ? R2 : AMB; x.font = police(24); x.fillText(nom, 22, y); x.strokeStyle = SOMBRE; x.strokeRect(150, y - 19, w - 176, 22); x.fillRect(154, y - 15, (w - 184) * Math.max(0, Math.min(1, v)), 14); };
      x.fillStyle = PALE; x.font = police(92, 700); x.textAlign = 'right'; x.fillText(String(Math.round(Math.abs(s.vitesse))), 210, 104); x.textAlign = 'left'; x.font = police(26); x.fillStyle = AMB; x.fillText(TE.vitesse, 222, 104); barre(160, TE.gaz, s.gaz); barre(200, TE.coque, s.coque, s.coque < 0.4); barre(240, TE.air, s.air, s.air < 0.5);
      x.font = police(22); x.fillStyle = s.projecteur ? PALE : SOMBRE; x.fillText(TE.projecteur, 22, 288); x.textAlign = 'right'; x.fillStyle = s.coupe ? R2 : AMB; x.fillText(s.coupe ? TE.coupe : TE.marche, w - 22, 288); lignes(EC.gauche);
    }
    if (quoi < 0 || quoi === 2) { // à droite : quoi faire
      const [x, w, h] = fondEcran(EC.droite); x.textAlign = 'left'; if (s.dest?.length) { // où aller : la ligne claire est celle qu'on prendra
        x.fillStyle = AMB; x.font = police(30, 700); x.fillText(TE.ou, 24, 48); const nl = s.dest.length, h0 = nl > 4 ? borne0(s.choix - 1, 0, nl - 4) : 0; if (nl > 4) { x.textAlign = 'right'; x.font = police(26); x.fillText(`${s.choix + 1}/${nl}`, w - 26, 46); } s.dest.slice(h0, h0 + 4).forEach((c, i) => { const y = 66 + i * 56, oui = h0 + i === s.choix; if (oui) { x.fillStyle = 'rgba(255,170,80,.24)'; x.fillRect(14, y, w - 28, 50); x.fillStyle = PALE; x.fillRect(14, y, 6, 50); } x.fillStyle = oui ? PALE : AMB; x.font = police(36, oui ? 700 : 500); x.textAlign = 'left'; x.fillText(c.nom, 34, y + 37, w - 60 - (c.km || c.d !== undefined ? 150 : 0)); x.font = police(28); x.textAlign = 'right'; x.fillText(c.km ? `${Math.round(c.km)} km` : c.d === undefined ? '' : c.d > 999 ? `${(c.d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(c.d)} m`, w - 26, y + 36); }); x.textAlign = 'left';
        const note = s.dest[s.choix]?.note; if (note && s.dest.length < 3) { // ce qu'on en devine d'ici, sous la liste
          x.font = police(27, 500); x.fillStyle = AMB; let y = 66 + s.dest.length * 56 + 38, l = ''; for (const m of note.split(' ')) { const e = l ? `${l} ${m}` : m; if (l && x.measureText(e).width > w - 52) { x.fillText(l, 26, y); y += 35; l = m; } else l = e; } x.fillText(l, 26, y); }
        lignes(EC.droite); return; }
      x.fillStyle = s.alerte ? R2 : AMB; x.fillRect(22, 26, 8, 44); x.font = police(s.tache[0].length > 12 ? 38 : 48, 700); x.fillStyle = s.alerte ? R2 : PALE; x.fillText(s.tache[0], 44, 66); x.font = police(29, 500); x.fillStyle = AMB; x.fillText(s.tache[1] || '', 24, 126);
      if (s.but) { x.font = police(74, 700); x.fillStyle = PALE; const d = `${s.but.d > 999 ? (s.but.d / 1000).toFixed(1).replace('.', ',') : Math.round(s.but.d)}`; x.fillText(d, 24, 232); const l = x.measureText(d).width; x.font = police(30); x.fillStyle = AMB; x.fillText(s.but.d > 999 ? 'km' : 'm', 34 + l, 232); x.save(); x.translate(w - 84, 210); x.rotate(s.but.cap); x.fillStyle = PALE; x.beginPath(); x.moveTo(0, -42); x.lineTo(26, 30); x.lineTo(0, 14); x.lineTo(-26, 30); x.fill(); x.restore(); }
      lignes(EC.droite);
    }
  }

  habiller(THREE, scene, KM, ['murs', 'sols', 'portes', 'equipement', 'baies']); // notre peau, pas celle des épaves

  // --- Chaque image ------------------------------------------------------------------------------------------
  const inv = new THREE.Quaternion(), sl = V(), slOmbre = V(), D = Object.values(portes), dehors = D.find((d) => d.dehors), P = monde.plafonniers; let tE = 0, nE = 0, tO = 0, nS = 99, sasK = 0, alim = 1;
  function image(dt, t, s) {
    alim += ((s.coupe ? 0 : 1) - alim) * Math.min(1, dt * (s.coupe ? 7 : 2.2)); const vac = alim * (s.alerte && Math.sin(t * 31) > 0.86 ? 0.55 : 1), p = camera.position;
    sl.copy(E.soleil).applyQuaternion(inv.copy(E.vaisseau.quaternion).invert()); sol.position.copy(sol.target.position).addScaledVector(sl, 17);
    // L'ombre du soleil redessine tout le poste : seulement quand il a vraiment tourné. Une image sur deux, comme avant, donnait des à-coups dans les virages.
    if (++nS > 40 || (nS > 4 && slOmbre.distanceToSquared(sl) > 5e-5)) { nS = 0; slOmbre.copy(sl); sol.shadow.needsUpdate = true; } verre.uniforms.uS.value.copy(sl); verre.uniforms.uG.value = s.coupe ? Math.min(1, verre.uniforms.uG.value + dt * 0.12) : Math.max(0, verre.uniforms.uG.value - dt * 0.2);
    for (const e of Object.values(EC)) e.m.material.emissiveIntensity = 1.05 * (e === EC.gauche || !s.coupe ? 0.25 + 0.75 * vac : 0.2);
    sol.intensity = 5.2 * Math.max(0, Math.min(1, (6.9 - p.z) / 0.8)); lueur.intensity = 0.95 * vac + 0.05; veille.intensity = s.coupe ? 0.16 : 0.45; rouge.intensity = s.alerte ? 5 * (0.45 + 0.55 * Math.sin(t * 5)) : 0; if (s.alerte) rouge.position.set(p.x < 2 ? 0 : 3, 2.5, Math.max(4, Math.min(12, p.z + 1.5)));
    // les deux plafonniers les plus proches éclairent vraiment
    // (leurs ombres ne sont refaites que si l'on marche ou si une porte s'ouvre : assis, rien ne bouge derrière)
    const bouge = D.some((d) => d.open > 0.01 && d.open < 0.99);
    for (const l of P) l.d = Math.hypot(l.x - p.x, l.z - p.z); P.sort((a, b) => a.d - b.d); const l2 = P[2].d; tO ^= 1;
    salles.forEach((v, i) => { const l = P[i]; v.position.set(l.x, 2.72, l.z); v.target.position.set(l.x, 0, l.z); v.color.copy(l.color); v.intensity = 24 * vac * (s.alerte ? 0.35 : 1) * Math.min(1, (l2 - l.d) / 1.4); const la = l.x * 100 + l.z; if (v.la !== la || (tO === i && (!s.assis || bouge))) { v.la = la; v.shadow.needsUpdate = true; } });
    douce.position.set(p.x * 0.85, 2.1, Math.max(3.4, p.z)); douce.intensity = p.z > 1.8 ? (p.x < -2 && p.z > 6 ? 7.9 : 4.2) * vac * (s.alerte ? 0.3 : 1) : 0.33 * vac; /* faible décroissance : elle suit le joueur, rien ne doit brûler à bout portant */ for (const id in monde.NEON) monde.NEON[id].emissiveIntensity = 2.2 * vac * (s.alerte ? 0.3 : 1);
    KM.neon.emissive.set(0xffb060); KM.neon.emissiveIntensity = 1.3 * vac;
    for (const d of D) { const pres = d.dehors ? sasK : Math.hypot(d.mid.x - p.x, d.mid.z - p.z) < 2.1 || (d.b[1] === 0 && s.assis) ? 1 : 0, a = d.open; d.open += (pres - d.open) * Math.min(1, dt * 6); d.pl.position.x = -0.4 - 0.78 * d.open; d.pr.position.x = 0.4 + 0.78 * d.open; d.frame.material = d.dehors && !s.amarre ? M.redLed : M.amberLed; if (!d.dehors && pres && a < 0.05 && dt > 0 && s.jouer) s.jouer('porte', d.mid); }
    regime += ((s.coupe ? 0 : 0.28 + 0.72 * Math.min(1, s.gaz || 0)) - regime) * Math.min(1, dt * 1.2); tourM += dt * (0.1 + regime * 1.5); braise.uniforms.uT.value = tourM; braise.uniforms.uK.value = regime * (0.9 + 0.1 * Math.sin(t * 6.3));
    for (const f of monde.anim) f(t, dt, p); carre.image(dt, t, E.vaisseau.quaternion, s.secousse || 0, vac); soute.image(dt, t, regime, vac);
    let chaud = 0; for (const f of foyers) { f.G.visible = f.force > 0.02; if (!f.G.visible) continue; f.G.rotation.y = Math.atan2(p.x - f.G.position.x, p.z - f.G.position.z); for (const m of f.pl) { m.material.uniforms.uT.value = t; m.material.uniforms.uK.value = f.force; } if (f.sorte === 'feu') { const k = f.force / (0.6 + f.pos.distanceTo(p)); if (k > chaud) { chaud = k; brasier.position.copy(f.pos).setY(1.1); } } }
    brasier.intensity = chaud ? 14 * (0.75 + 0.25 * Math.sin(t * 17) * Math.sin(t * 7.3)) * Math.min(1, foyers.reduce((n, f) => n + (f.sorte === 'feu' ? f.force : 0), 0)) : 0;
    // Les écrans : l'un après l'autre, jamais l'image où l'ombre du soleil se refait, et pas du tout quand on est loin derrière.
    tE -= dt; if (tE <= 0 && p.z < 3.4 && !(nS === 0 && tE > -0.05)) { tE = 0.05; ecrans(s, nE = (nE + 1) % 3); }
  }
  ecrans({ echos: [], onde: -1, vitesse: 0, gaz: 0, coque: 1, air: 1, tache: ['', ''], pretEcoute: true });
  return { carre, soute, espace(n) { E = n; scene.environment = E.reflet; }, scene, camera, monde, regles, lab, zones, portes, dehors, obstacles: monde.obstacles, zone: (x, z) => zones[lab(x, z)] || null, image, ecrans, panne, EC, butin(n) { caisses.forEach((c, i) => { c.visible = i < n; }); }, get nButin() { return caisses.filter((c) => c.visible).length; }, sasExterieur(k) { sasK = k; }, DIRS };
}
