// Ce qui brûle dehors, vu de la tourelle : feux, fumée, étincelles, crachats. Trois appels de dessin en tout.
//
// const F = creerFeu(THREE, parent, espece) ;
// F.flamme(p, rayon, duree, vitesse, fumee) : une boule de feu qui se déchire ; fumee (0 à 1) : ce qu'il en reste de noir.
// F.gerbe(p, vitesse, combien, force) : des étincelles, en traits qui refroidissent.
// F.crachat(i, p, v) : le crachat n° i est là (à redire à chaque image) ; F.sans(i) : il n'y est plus.
// F.avancer(dt, t) ; F.vider() ; F.liberer(). GENRES : la forme du crachat de chaque famille.

const NF = 48, NE = 220, NC = 24, GENRES = { essaim: 0, squatteurs: 1, abyssaux: 2, ombres: 3 };

const BRUIT = `
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v/.94;}`;

// Le même bruit, dessiné une fois pour toutes dans une image qui se répète (tous les 8) : une lecture au lieu de seize calculs par point.
let nuage = null;
function bruitCuit(THREE) {
  if (nuage) return nuage; const N = 256, v = new Float32Array(N * N), h = (x, y, o) => { const s = Math.sin(x * 127.1 + y * 311.7 + o * 74.7) * 43758.5453; return s - Math.floor(s); };
  for (let o = 0, a = 0.5, m = 8; o < 4; o++, a /= 2, m *= 2) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const X = x * m / N, Y = y * m / N, i = Math.floor(X), j = Math.floor(Y), l = (t) => t * t * (3 - 2 * t), f = l(X - i), g = l(Y - j), i1 = (i + 1) % m, j1 = (j + 1) % m;
    v[y * N + x] += a * ((h(i, j, o) * (1 - f) + h(i1, j, o) * f) * (1 - g) + (h(i, j1, o) * (1 - f) + h(i1, j1, o) * f) * g);
  }
  nuage = new THREE.DataTexture(Uint8Array.from(v, (x) => Math.min(255, x / 0.94 * 255)), N, N, THREE.RedFormat); nuage.wrapS = nuage.wrapT = THREE.RepeatWrapping; nuage.magFilter = THREE.LinearFilter; nuage.minFilter = THREE.LinearMipmapLinearFilter; nuage.generateMipmaps = true; nuage.needsUpdate = true; return nuage;
}

export function creerFeu(THREE, parent, espece = 'essaim') {
  const genre = GENRES[espece] ?? 0, objets = [];
  // Couleur déjà multipliée par l'opacité : le même dessin peut éclairer (feu) ou cacher (fumée).
  const lot = (n, champs, vertexShader, fragmentShader) => {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    const A = {}; for (const [k, t] of Object.entries(champs)) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * t), t); A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); }
    const m = new THREE.ShaderMaterial({ vertexShader, fragmentShader: BRUIT + fragmentShader, uniforms: { uT: { value: 0 }, uB: { value: bruitCuit(THREE) } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; parent.add(o); objets.push(o); return { A, m, o };
  };

  const feux = lot(NF, { iP: 3, iV: 4 }, `
    attribute vec3 iP; attribute vec4 iV; varying vec2 vU; varying vec3 vI; // iV : rayon, âge (0 à 1), graine, fumée
    void main(){vU=position.xy;vI=iV.yzw;vec4 m=modelViewMatrix*vec4(iP,1.);float a=iV.z*6.283,c=cos(a),s=sin(a);m.xy+=mat2(c,s,-s,c)*position.xy*(iV.y>=1.?0.:iV.x);gl_Position=projectionMatrix*m;}`, `
    varying vec2 vU; varying vec3 vI; uniform sampler2D uB;
    float nu(vec2 p){return texture2D(uB,p*.125).r;}
    void main(){float t=vI.x,r=length(vU);float ouvre=.42+.55*sqrt(t);if(r>1.||t>=1.||r>ouvre+.375)discard;vec2 g=vU*1.7+vI.y*37.; // rien à y voir : on n'y calcule rien
     float w=nu(g*1.3+vec2(0.,t*1.1)),n=nu(g*2.+w*1.7-vU*t*1.4);
     float corps=smoothstep(ouvre,ouvre*.25,r+(n-.5)*.75);           // ce qu'il occupe
     float mange=smoothstep(t*1.05-.4,t*1.05+.02,n+.12*(1.-r));                              // se déchire en vieillissant
     float d=corps*mange,vieux=t*mix(1.,3.1,vI.z);if(d<.004)discard;float veine=vieux<1.?smoothstep(.25,.75,nu(g*3.1-w*1.2+5.)):0.;
     float jeune=1.-smoothstep(.0,.16,t),chaud=clamp(1.15*(1.-r*.8)*(.35+.95*veine)*(1.-vieux)*(1.-.34*jeune)+.30*jeune*(veine-.35)*(1.-r),0.,1.); // un éclair, puis des veines de feu dans la suie
     vec3 feu=vec3(1.5,.17,.012)*smoothstep(.03,.4,chaud)+vec3(1.3,.95,.16)*smoothstep(.38,.72,chaud)+vec3(1.4,1.9,1.5)*smoothstep(.78,1.,chaud);
     float a=d*mix(.55,.94,vI.z)*(1.-smoothstep(.55,1.,t));
     vec3 suie=mix(vec3(.012,.010,.009),vec3(.105,.084,.066),n*n*1.6);
     gl_FragColor=vec4((feu*(1.-smoothstep(.7,1.,t))+suie)*a,a);}`);

  // Un trait : de la tête (x = 0) vers la queue (x < 0), en épaisseurs. Il garde une épaisseur visible de loin.
  const TRAIT = (mini) => `
    attribute vec3 iP,iD; attribute vec4 iV; varying vec2 vU; varying vec3 vI; varying float vL; // iD : direction ; iV : épaisseur, longueur, âge, graine
    void main(){vec4 m=modelViewMatrix*vec4(iP,1.);vec3 d=(modelViewMatrix*vec4(iD,0.)).xyz;float w=max(iV.x,-m.z*${mini}),l=length(d.xy);vec2 u=l>1e-4?d.xy/l:vec2(0.,1.);float L=iV.y*l;
     vL=L/w;vU=vec2(mix(-vL-1.,1.,position.x*.5+.5),position.y);vI=vec3(iV.z,iV.w,genreV());m.xy+=(u*vU.x+vec2(-u.y,u.x)*vU.y)*w*(iV.z>=1.?0.:1.);gl_Position=projectionMatrix*m;}`.replace('genreV()', `${genre}.`);

  const etincelles = lot(NE, { iP: 3, iD: 3, iV: 4 }, TRAIT('.0019'), `
    varying vec2 vU; varying vec3 vI; varying float vL;
    void main(){float x=vU.x>0.?vU.x:0.,q=clamp(-vU.x/max(vL,.01),0.,1.),d=length(vec2(x,vU.y)),t=vI.x;float k=smoothstep(1.,.15,d)*(1.-q)*(1.-q);
     vec3 c=mix(vec3(6.,4.6,2.6),vec3(5.,1.6,.22),smoothstep(0.,.35,t));c=mix(c,vec3(1.6,.16,.02),smoothstep(.4,1.,t));
     gl_FragColor=vec4(c*k*(1.-t*t),0.);}`);

  // Quatre crachats. Tous ont un cœur très clair, cerné de sombre : on doit les voir venir, sur un ciel noir ou brillant.
  const crachats = lot(NC, { iP: 3, iD: 3, iV: 4 }, TRAIT('.011'), `
    uniform float uT; varying vec2 vU; varying vec3 vI; varying float vL;
    void main(){float x=vU.x,y=vU.y,q=clamp(-x/max(vL,.01),0.,1.),s=vI.y*17.,r=length(vec2(x,y));vec3 c=vec3(0.);float a=0.;
     float n=fb(vec2(x*.9+uT*7.,y*1.6)+s);
     if(vI.z<.5){ // glaire : une goutte qui se déforme et laisse des gouttes
      float b=smoothstep(.74,.56,r+(n-.5)*.95),fil=smoothstep(.52*(1.-q)+.08,.0,abs(y+(n-.5)*.7))*step(x,0.)*smoothstep(.38+.35*q,.6+.3*q,n+.25*(1.-q));
      float k=max(b,fil*.9);c=mix(vec3(.42,.035,.004),vec3(1.5,.55,.06),smoothstep(.75,.2,r+(n-.5)*.9))*k+vec3(2.6,1.9,.9)*smoothstep(.34,.08,length(vec2(x-.1,y-.1))+(n-.5)*.25);a=k*.92;
     }else if(vI.z<1.5){ // ferraille : un éclat anguleux, chauffé à blanc, qui tourne
      float an=uT*9.+s;vec2 p=mat2(cos(an),sin(an),-sin(an),cos(an))*vec2(x,y);float e=max(max(abs(p.x)*.9+p.y*.35,abs(p.y)*1.25-p.x*.2),-p.x*.6-p.y*.95)-.5,b=smoothstep(.05,-.03,e);
      float tr=smoothstep(.34*(1.-q)+.04,0.,abs(y))*step(x,.1)*pow(1.-q,1.6)*(.45+.9*n);
      c=vec3(1.7,.42,.05)*tr*smoothstep(.3,.62,n+.25*(1.-q))+mix(vec3(2.9,1.7,.6),vec3(.35,.035,.006),smoothstep(-.42,-.05,e+(n-.5)*.6))*b;a=max(b,tr*.3);
     }else if(vI.z<2.5){ // bulle : une peau froide, un cœur pâle, des petites derrière
      float R=.68+.05*sin(uT*11.+s+atan(y,x)*3.),an=smoothstep(.16,.02,abs(r-R))*(.3+1.1*smoothstep(-.4,.7,y-x*.4))*.6,co=smoothstep(.42,.05,r+(n-.5)*.2);
float pe=0.;for(int i=1;i<5;i++){float f=float(i),z=.26-.04*f;vec2 o=vec2(-1.1*f-.25*sin(s+f*2.),.34*sin(uT*6.+f*2.4+s));pe+=smoothstep(.07,.015,abs(length(vec2(x,y)-o)-z))*step(1.05*f,vL+.4)*(1.-f*.18);}
      c=vec3(.16,.75,.68)*an+vec3(1.2,2.3,2.1)*co+vec3(.03,.13,.13)*(n+.4)*smoothstep(R,R-.1,r)+vec3(.12,.5,.47)*pe;a=max(smoothstep(R+.05,R-.05,r)*.55,pe*.3);
     }else{ // ombre : une fumée noire qui avance, une braise rouge dedans
      float f=smoothstep(.95,.35,abs(y)*(1.+q)+max(x,0.)+(n-.5)*1.1)*(1.-q);a=f*.92;
      c=vec3(.03,.012,.012)*f+vec3(.7,.04,.015)*smoothstep(.55,.72,n)*f+vec3(2.6,.26,.09)*smoothstep(.5,.16,r+(n-.5)*.5)+vec3(1.6,1.2,.9)*smoothstep(.2,.04,r);
     }
     float bord=smoothstep(1.,.8,abs(y))*smoothstep(1.,.8,x)*smoothstep(0.,.12,1.-q);gl_FragColor=vec4(c*bord,a*bord);}`);

  const F = Array.from({ length: NF }, () => ({ t: 1, d: 1, r: 0, g: 0, f: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })), E = Array.from({ length: NE }, () => ({ t: 1, d: 1, g: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })); let ie = 0, temps = 0;
  const h = (a, b) => a + Math.random() * (b - a);
  for (let i = 0; i < NC; i++) crachats.A.iV.setXYZW(i, 0, 0, 1, i * 0.37);
  return {
    flamme(p, r, d, v = null, fumee = 0) {
      let f = F[0]; for (const x of F) { if (x.t >= 1) { f = x; break; } if (x.t > f.t) f = x; }
      f.p.copy(p); if (v) f.v.copy(v); else f.v.set(0, 0, 0); f.t = 0; f.d = d; f.r = r; f.g = Math.random(); f.f = fumee;
    },
    gerbe(p, v, n, force) { for (let i = 0; i < n; i++) { const e = E[ie = (ie + 1) % NE]; e.p.copy(p); e.v.set(h(-1, 1), h(-1, 1), h(-1, 1)).multiplyScalar(force * h(0.35, 1.25)).add(v); e.t = 0; e.d = h(0.5, 1.9); e.g = Math.random(); } },
    crachat(i, p, v) { const { iP, iD, iV } = crachats.A, l = v.length() || 1; iP.setXYZ(i, p.x, p.y, p.z); iD.setXYZ(i, v.x / l, v.y / l, v.z / l); iV.setXYZW(i, 1.5, 9, 0, i * 0.37); },
    sans(i) { crachats.A.iV.setZ(i, 1); },
    get feux() { return F.filter((f) => f.t < 1).length; }, get etincelles() { return E.filter((e) => e.t < 1).length; },
    avancer(dt, t = 0) {
      temps = t % 1000; crachats.m.uniforms.uT.value = temps;
      F.forEach((f, i) => { if (f.t < 1) { f.t = Math.min(1, f.t + dt / f.d); f.p.addScaledVector(f.v, dt); f.v.multiplyScalar(Math.exp(-dt * 0.7)); } feux.A.iP.setXYZ(i, f.p.x, f.p.y, f.p.z); feux.A.iV.setXYZW(i, f.r * 1.15, f.t, f.g, f.f); });
      E.forEach((e, i) => { if (e.t < 1) { e.t = Math.min(1, e.t + dt / e.d); e.p.addScaledVector(e.v, dt); e.v.multiplyScalar(Math.exp(-dt * 0.9)); } const l = e.v.length() || 1; etincelles.A.iP.setXYZ(i, e.p.x, e.p.y, e.p.z); etincelles.A.iD.setXYZ(i, e.v.x / l, e.v.y / l, e.v.z / l); etincelles.A.iV.setXYZW(i, 0.07 + 0.09 * e.g, l * 0.13, e.t, e.g); });
      for (const L of [feux, etincelles, crachats]) for (const k in L.A) L.A[k].needsUpdate = true;
    },
    vider() { for (const x of [...F, ...E]) x.t = 1; for (let i = 0; i < NC; i++) crachats.A.iV.setZ(i, 1); this.avancer(0); },
    liberer() { for (const o of objets) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } },
  };
}

// La flamme d'un canon : des langues inégales autour d'un cœur blanc (une boule floue faisait lampe de poche).
export function flammeDeBouche(THREE) {
  const N = 160, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), I = g.createImageData(N, N), M = Math;
  const h = (x, y) => { const v = M.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - M.floor(v); }, L = (t) => t * t * (3 - 2 * t);
  const n = (x, y) => { const a = M.floor(x), b = M.floor(y), u = L(x - a), v = L(y - b); return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - v) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * v; };
  const jets = [[0.2, 1], [1.35, 0.55], [2.3, 0.85], [3.6, 0.95], [4.5, 0.5], [5.5, 0.7]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1; u += (n(x * 0.07, y * 0.07) - 0.5) * 0.22; v += (n(x * 0.07 + 40, y * 0.07) - 0.5) * 0.22; // le feu ondule
    const r = M.hypot(u, v), a = M.atan2(v, u); let f = 0; for (const [t, l] of jets) { const d = M.abs(M.atan2(M.sin(a - t), M.cos(a - t))) * r; f += M.exp(-((d / (0.05 + 0.10 * r)) ** 2)) * M.max(0, 1 - r / (0.92 * l)) ** 1.4; }
    const trou = 0.35 + 0.95 * n(x * 0.13 + 9, y * 0.13) * (0.5 + n(x * 0.3, y * 0.3 + 7)), k = M.min(1, f * trou * 0.75 + M.exp(-((r / 0.17) ** 2)) + 0.2 * M.exp(-((r / 0.42) ** 2)) * trou) * M.min(1, M.max(0, (1 - r) * 5)), i = (y * N + x) * 4;
    I.data[i] = 255 * M.min(1, k * 1.5); I.data[i + 1] = 255 * M.min(1, k ** 1.5 * 1.15); I.data[i + 2] = 255 * M.min(1, k ** 2.6); I.data[i + 3] = 255 * k;
  }
  g.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Les étincelles d'une épave : la réserve de src/visiere.js (positions, vitesses, couleurs), dessinée en traits
// étirés par la vitesse. Lente, une étincelle redevient un point ; rapide, elle file.
export function creerTraits(THREE, position, vitesse, couleur) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = position.length / 3;
  const lots = Object.entries({ iP: position, iD: vitesse, iC: couleur }).map(([k, t]) => { const a = new THREE.InstancedBufferAttribute(t, 3); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `
    attribute vec3 iP,iD,iC; varying vec2 vU; varying vec3 vC; varying float vL;
    void main(){vec4 m=viewMatrix*vec4(iP,1.);vec3 d=(viewMatrix*vec4(iD,0.)).xyz;float w=max(min(.009,-m.z*.004),-m.z*.0016),l=length(d.xy);vec2 u=l>1e-4?d.xy/l:vec2(0.,1.);vL=min(l*.034,.3)/w;
     float vif=max(iC.r,max(iC.g,iC.b));vC=iC;vU=vec2(mix(-vL-1.,1.,position.x*.5+.5),position.y);m.xy+=(u*vU.x+vec2(-u.y,u.x)*vU.y)*w*(vif>0.?1.:0.);gl_Position=projectionMatrix*m;}`, fragmentShader: `
    varying vec2 vU; varying vec3 vC; varying float vL;
    void main(){float x=max(vU.x,0.),q=clamp(-vU.x/max(vL,.01),0.,1.),k=smoothstep(1.,.1,length(vec2(x+max(-vU.x-vL,0.),vU.y)))*(1.-q*.92);gl_FragColor=vec4(vC*k*(2.4+2.6*(1.-q)),1.);}` });
  const objet = new THREE.Mesh(g, m); objet.frustumCulled = false; return { objet, changer() { for (const a of lots) a.needsUpdate = true; } };
}

// L'ichor : une giclure sombre et luisante, des filets qui s'étirent puis retombent. const I = creerEclaboussures(THREE) ;
// I.gicler(point, rayon, direction du coup) ; I.avancer(dt) ; I.vider(). Le coup de feu l'éclaire un instant.
export function creerEclaboussures(THREE, n = 14) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
  const iP = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3), iV = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); for (const [k, a] of [['iP', iP], ['iV', iV]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `
    attribute vec3 iP,iV; varying vec2 vU; varying vec2 vI; // iV : rayon, âge (0 à 1), graine
    void main(){vU=position.xy;vI=iV.yz;vec4 m=viewMatrix*vec4(iP,1.);m.xy+=position.xy*(iV.y>=1.?0.:iV.x);gl_Position=projectionMatrix*m;}`, fragmentShader: BRUIT + `
    varying vec2 vU; varying vec2 vI;
    void main(){float t=vI.x,s=vI.y*53.;float o=.22+.78*(1.-pow(1.-t,3.));vec2 p=vU;p.y+=.38*t*t;            // tout retombe
     p+=(vec2(n2(p*3.1+s),n2(p*3.1+s+31.))-.5)*.34;float r=length(p)/o;vec2 u=p/max(length(p),.001);
     float cote=.62+.75*n2(u*1.3+s*1.7);r/=cote;                                                             // plus d'un côté que de l'autre
     float jet=fb(u*7.5+s+r*.5),nap=jet-(.36+.36*r+.26*t)-max(0.,n2(p*21.+s)-.42)*(.25+1.1*r)*(.35+t);                                                  // une nappe qui se déchire en filets
     float m=smoothstep(0.,.03,nap);
     vec2 g=p*13./(.45+.55*o)+s,c=floor(g),f=fract(g)-.5;float h=h2(c),d=length(f-(vec2(h2(c+7.),h2(c+13.))-.5)*.55)-(.05+.17*h*h);
     m=max(m,smoothstep(.05,-.03,d)*step(.42,h2(c+3.))*smoothstep(1.02,.8,r)*smoothstep(.25,.5,r));          // des gouttes autour
     float brume=smoothstep(.9,.1,r+(jet-.5))*(1.-t)*(1.-t)*.30,fin=1.-smoothstep(.55,1.,t),lu=.85+1.5*exp(-t*8.);
     float bord=smoothstep(.10,.0,nap)*m;vec3 k=mix(vec3(.075,.013,.006),vec3(.21,.045,.014),bord)*lu+vec3(.55,.30,.16)*smoothstep(.70,.80,fb(p*16.+s*2.))*m*lu*.45;
     float A=max(m*.96,brume)*fin*smoothstep(1.,.88,length(vU));gl_FragColor=vec4(k*A,A);}` });
  const objet = new THREE.Mesh(g, m), L = Array.from({ length: n }, () => ({ t: 1, r: 0 })); objet.frustumCulled = false; objet.renderOrder = 2; let k = 0, vif = false;
  const ecrire = () => { L.forEach((e, i) => { iV.setX(i, e.r); iV.setY(i, e.t); }); iP.needsUpdate = iV.needsUpdate = true; vif = L.some((e) => e.t < 1); }; ecrire();
  return {
    objet, get vivantes() { return L.filter((e) => e.t < 1).length; },
    gicler(p, r, d) { for (const [z, f] of [[0, 1], [0.09, 0.62]]) { const i = k = (k + 1) % n; L[i].t = 0; L[i].r = r * f * (0.85 + Math.random() * 0.3); iP.setXYZ(i, p.x - d.x * z, p.y - d.y * z, p.z - d.z * z); iV.setZ(i, Math.random()); } vif = true; },
    avancer(dt) { if (!vif) return; for (const e of L) if (e.t < 1) e.t = Math.min(1, e.t + dt / 0.6); ecrire(); },
    vider() { for (const e of L) e.t = 1; ecrire(); },
  };
}
