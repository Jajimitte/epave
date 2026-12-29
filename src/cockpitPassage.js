// Passer d'une galaxie à l'autre aux commandes : le trou noir, la faille ou la porte, dehors, en grand.
//
// const P = await creerPassage(A, E, { type: 'troudenoir' | 'faille' | 'porte', graine }) ; A : visiere.atelier ; E : cockpitEspace.js.
// P.pos, P.normale (vers nous), P.r (taille) ; P.image(dt, t, oeil) ; P.force : 0 à 1, on est tout près.
// Le trou noir courbe vraiment la lumière : chaque pixel suit son rayon autour de lui. Les chiffres : PASSAGES, data/cockpit.js.

import { piece, matiere, pret, LUEUR } from './coques3d.js';
import { creerAlea, deriver } from './alea.js';
import { PASSAGES } from '../data/cockpit.js';

const BRUIT = `float hs(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float bn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return bn(p)*.55+bn(p*2.1+3.1)*.28+bn(p*4.3+7.7)*.17;}
vec3 fond(vec3 d){vec3 c=textureCube(uCiel,d).rgb;vec3 q=d*210.,i=floor(q);float h=hs(i);vec3 f=fract(q)-.5;c+=vec3(1.,.93,.82)*step(.985,h)*smoothstep(.32,.05,length(f))*1.6;return c;}`;
const VPOS = 'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';

export async function creerPassage(A, E, { type, graine }) {
  const { THREE } = A, D = PASSAGES[type], h = creerAlea(deriver(graine, 47)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { glow, detail } = E.outils;
  const pos = V((h() - 0.5) * 120, 10 + h() * 40, -D.distance), normale = pos.clone().negate().setY(0).normalize(), G = new THREE.Group(); G.position.copy(pos); G.lookAt(V(0, pos.y, 0)); E.scene.add(G);
  const U = { uT: { value: 0 }, uCiel: { value: E.scene.background }, uCentre: { value: pos }, uR: { value: D.r }, uForce: { value: 0 } }, lampes = [];
  const lampe = (c, i, p, portee) => { const l = new THREE.PointLight(c, i, portee, 1.5); l.position.copy(p); G.add(l); lampes.push([l, i]); };

  if (type === 'troudenoir') {
    // La sphère d'influence : dedans, les rayons tournent. Tout est calculé en rayons de l'horizon.
    const axe = V(0.34, 1, 0.16).normalize(), mat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...U, uAxe: { value: axe } }, vertexShader: VPOS, fragmentShader: `
uniform samplerCube uCiel;uniform vec3 uCentre,uAxe;uniform float uR,uT;varying vec3 vP;${BRUIT}
void main(){vec3 d=normalize(vP-cameraPosition),p=(cameraPosition-uCentre)/uR;const float B=${D.influence.toFixed(1)};
 float b=dot(p,d),c=dot(p,p)-B*B,q=b*b-c;if(q<0.)discard;float t0=max(0.,-b-sqrt(q));p+=d*t0;vec3 v=d,h=cross(p,v);float h2=dot(h,h);vec3 lum=vec3(0.);float reste=1.;bool noir=false;
 vec3 ax=normalize(cross(uAxe,vec3(0.,0.,1.))),az=cross(ax,uAxe);
 for(int i=0;i<${D.pas};i++){float r=length(p);if(r<1.){noir=true;break;}if(r>B+.2&&dot(p,v)>0.)break;
  float dt=clamp(r*.2,.06,1.3);vec3 av=p;v+=-1.5*h2*p/pow(r,5.)*dt;p+=v*dt;
  float a=dot(av,uAxe),e=dot(p,uAxe);if(a*e<0.){vec3 x=mix(av,p,a/(a-e));float R=length(x);
   if(R>1.9&&R<6.8){float an=atan(dot(x,az),dot(x,ax)),w=uT*2.2/pow(R,1.5);
    float n=fbm(vec3(cos(an-w)*R*1.1,sin(an-w)*R*1.1,R*2.6))*.75+fbm(vec3(R*7.,an*.4,3.))*.45;
    float bord=smoothstep(1.9,2.5,R)*(1.-smoothstep(4.2,6.8,R));float dens=clamp((n-.28)*1.9,0.,1.)*bord;
    vec3 sens=normalize(cross(uAxe,x));float dop=pow(clamp(1.-.62*dot(sens,normalize(v)),.3,1.9),2.4);
    vec3 co=mix(vec3(1.,.27,.06),vec3(1.,.82,.58),clamp((3.6-R)*.55+.15,0.,1.));lum+=reste*dens*co*dop*(5.2/(R*.72));reste*=1.-dens*.86;}}
 }
 float pres=clamp((length(cameraPosition-uCentre)/uR-3.)/22.,0.,1.);lum*=mix(.26,.85,pres);vec3 col=lum/(1.+lum*.10);if(!noir)col+=reste*fond(normalize(v));gl_FragColor=vec4(col,1.);}` });
    const s = new THREE.Mesh(new THREE.SphereGeometry(D.r * D.influence * 1.02, 48, 32), mat); s.position.copy(pos); s.frustumCulled = false; E.scene.add(s);
    lampe(0xffa860, 60000, V(0, D.r * 3, D.r * 4), 1400);
  } else {
    // Une ouverture : au travers, un autre ciel. Le regard y passe comme par une fenêtre.
    const porte = type === 'porte', L = D.r, H = porte ? D.r : D.r * D.haut, mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vP;varying vec2 vU;void main(){vU=uv*2.-1.;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `
uniform samplerCube uCiel;uniform float uT,uForce;varying vec3 vP;varying vec2 vU;${BRUIT}
void main(){vec3 d=normalize(vP-cameraPosition);vec2 u=vU;float t=uT;
 ${porte ? `float r=length(u);if(r>1.)discard;float on=sin(r*26.-t*2.6)*.5+.5,n=fbm(vec3(u*3.4,t*.25));float bord=1.-r;vec2 pli=u*(.10*on+.22*(n-.5));float dedans=1.;float fil=exp(-bord*14.)*1.5+pow(on,6.)*.10*(1.-r*.6);`
    : `float y=u.y,dent=(fbm(vec3(y*5.,t*.10,1.))-.5)*.62+(fbm(vec3(y*17.,t*.22,4.))-.5)*.20;float larg=(.34+.05*sin(t*.9+y*3.))*pow(max(0.,1.-y*y),.62)*(1.+uForce*.6)*(.75+.5*fbm(vec3(y*8.,2.,t*.15)));float x=u.x-dent*.55*(1.-y*y*.5);float bord=larg-abs(x);float n=fbm(vec3(u*5.,t*.3));vec2 pli=vec2(x,y*.3)*(.5+n*.5);float dedans=smoothstep(-.004,.02,bord);
 float veine=pow(1.-abs(fbm(vec3(u*vec2(7.,3.),t*.35))*2.-1.),14.)*exp(-max(0.,-bord)*9.);float fil=exp(-abs(bord)*34.)*2.3+exp(-max(0.,-bord)*7.)*.16*max(0.,1.-abs(y))+veine*.9*step(bord,0.);fil*=smoothstep(1.,.75,abs(u.x))*smoothstep(1.,.9,abs(y));`}
 vec3 dd=normalize(d+vec3(pli.x,pli.y,0.));dd=vec3(dd.z,dd.y*.8+dd.x*.6,-dd.x*.8+dd.y*.6);
 dd=normalize(dd);float z=fbm(dd*2.4+5.),z2=fbm(dd*6.5+z*3.);vec3 q=dd*150.,iq=floor(q);float et=step(.975,hs(iq))*smoothstep(.34,.04,length(fract(q)-.5));vec3 autre=vec3(.010,.013,.020)+vec3(1.05,.24,.05)*pow(smoothstep(.36,.86,z*.55+z2*.5),1.7)+vec3(1.,.55,.22)*pow(smoothstep(.55,.95,z2),3.)*1.4+vec3(1.,.9,.78)*et*2.2;vec3 col=autre*dedans+vec3(1.,.66,.32)*fil*(.62+.5*uForce);
 gl_FragColor=vec4(col,clamp(dedans+fil,0.,1.));}` });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(porte ? L * 2 : L * 3, H * 2), mat); G.add(m); m.renderOrder = 2;
    if (porte) {
      await pret('porte'); const g = piece('porte', 'corps').geo; g.computeBoundingBox(); const b = g.boundingBox, t = b.getSize(V()), e = 2 * L * D.cadre / Math.max(t.x, t.y, t.z), o = new THREE.Group(), corps = new THREE.Mesh(g, detail(matiere('porte', 'cockpit'), e)), lu = new THREE.Mesh(piece('porte', 'corps').lueurs, LUEUR);
      const petit = [t.x, t.y, t.z].indexOf(Math.min(t.x, t.y, t.z)); o.add(corps, lu); corps.position.copy(b.getCenter(V())).negate(); lu.position.copy(corps.position); o.scale.setScalar(e); if (petit === 0) o.rotation.y = Math.PI / 2; if (petit === 1) o.rotation.x = Math.PI / 2; G.add(o);
      lampe(0xffc080, 26000, V(0, 0, 60), 420); lampe(0xffa050, 12000, V(0, 0, -50), 300);
    } else { // des rochers happés, tout autour, et la lumière qui en sort
      const geo = piece('rocher', 'corps').geo, mt = detail(matiere('rocher', 'cockpit'), 9, 0), im = new THREE.InstancedMesh(geo, mt, 46), o = new THREE.Object3D(); for (let i = 0; i < 46; i++) { const a = h() * 6.283, r = L * (0.75 + h() * 1.3), s = 1.5 + h() * h() * 12; o.position.set(Math.cos(a) * r, Math.sin(a) * r * 1.5, (h() - 0.5) * 120); o.rotation.set(h() * 6, h() * 6, h() * 6); o.scale.set(s, s * 0.7, s * 0.9); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } G.add(im); im.frustumCulled = false;
      lampe(0xffc888, 30000, V(0, 0, 40), 520); lampe(0xffc888, 16000, V(0, L * 0.9, 25), 420); const s = glow(0xffb870, L * 5, 0.22); G.add(s);
    }
  }
  E.degager(V(), pos, 46, D.r * (type === 'troudenoir' ? 3.2 : 1.6)); for (const b of E.bancs) b.position.sub(E.epave.position).multiplyScalar(1.1).add(pos).addScaledVector(normale, -D.r * 3);

  return {
    type, pos, normale, r: D.r, D, U,
    get force() { return U.uForce.value; }, set force(v) { U.uForce.value = v; },
    image(dt, t) { U.uT.value = t; const k = 0.85 + 0.15 * Math.sin(t * 1.7); for (const [l, i] of lampes) l.intensity = i * 0.5 * k * (1 + U.uForce.value); },
  };
}
