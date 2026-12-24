// Style « Pellicule » (choix d'Andreas, 24 déc.) : l'image d'un vieux film de science-fiction.
// Noirs profonds, presque pas de couleur ; seuls le feu, les lampes et le sang gardent la leur.
//
// tirer(THREE) : à appeler avant de créer un moteur 3D. Le tirage est glissé dans le rendu des
// couleurs de Three.js (ACES), que tous les écrans 3D du jeu utilisent déjà : une seule règle
// pour l'expédition, l'abordage, le hangar, le Phare et la console, sans passe en plus.
// GRAIN : fonction GLSL du grain (passe finale de l'expédition et de l'abordage).
// Les couleurs de l'interface (css/) ont reçu le même tirage une fois pour toutes, avec
// outils/tirage.py.

import { PELLICULE as P } from '../data/rendu3d.js';

const f = (v) => Number(v).toFixed(4);
const TIRAGE = `vec3 tirageEcran(vec3 c){
  c=pow(max(c,vec3(0.)),vec3(.4545));
  float haut=max(c.r,max(c.g,c.b)),l=dot(c,vec3(.3,.59,.11));
  float violet=clamp((min(c.r,c.b)-c.g)*4.,0.,1.)*clamp((c.b-c.r*.55)*5.,0.,1.);
  float feu=clamp((c.r-max(c.g*.92,c.b))*${f(P.feu)},0.,1.)*smoothstep(.42,.86,haut);
  c=l+(c-l)*mix(${f(P.couleur)},${f(P.couleurFeu)},feu);
  c*=1.-${f(P.violet)}*violet;
  float n=pow(max(l,1e-4),1.6);
  c*=${f(P.lumiere)}*n/(n+${f(P.noirs)});
  return clamp(c*vec3(${P.teinte.map(f).join(',')}),0.,1.);
}
vec3 tirage(vec3 c){return pow(tirageEcran(c),vec3(2.2));}
vec3 profond(vec3 x){return mix(7.1*x*x,((.07968*x-.22161)*x+1.18602)*x-.0433,step(.06,x));}
`;

// Fin d'une passe plein écran : tirage puis couleurs de l'écran d'un seul calcul. « profond » vaut
// sRGB(x^2.2) à moins d'un demi-niveau sur 255 près, sans élever chaque pixel deux fois à une puissance.
export const FINITION = `
#ifdef TONE_MAPPING
gl_FragColor.rgb=profond(tirageEcran(acesNu(gl_FragColor.rgb)));
#else
#include <tonemapping_fragment>
#include <colorspace_fragment>
#endif
`;

// Grain d'argent : un tirage par vingt-quatrième de seconde, plus fort dans les gris que dans le noir.
export const GRAIN = `uniform float uGrain;
float argent(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 grainer(vec3 c){vec2 p=gl_FragCoord.xy+vec2(uGrain*37.,uGrain*17.);float g=argent(p)+argent(p+vec2(.5,71.))-1.;
return c+g*(${f(P.grain[0])}+${f(P.grain[1])}*min(dot(c,vec3(.333)),.6));}
`;
export const imageDuFilm = (t) => Math.floor(t * 24) % 97;

const faits = new WeakSet();
export function tirer(THREE) {
  const S = THREE.ShaderChunk;
  if (faits.has(S)) return;
  faits.add(S);
  const cle = 'vec3 ACESFilmicToneMapping( vec3 color ) {';
  const src = S.tonemapping_pars_fragment;
  if (!src.includes(cle)) { console.warn('Pellicule : rendu des couleurs inconnu, tirage ignoré.'); return; }
  S.tonemapping_pars_fragment = src.replace(cle, 'vec3 acesNu( vec3 color ) {')
    + `\n${TIRAGE}vec3 ACESFilmicToneMapping( vec3 color ) { return tirage( acesNu( color ) ); }\n`;
}
