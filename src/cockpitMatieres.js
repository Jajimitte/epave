// Les matières du vaisseau : les nôtres, pas celles des épaves. Mêmes pièces du kit, autre peau.
// Une épave est en tôle grise, rayée, rouillée ; ici on vit : émail crème aux joints nets, toile
// matelassée en bas des murs et au plafond, lisse de laiton, caoutchouc à pastilles au sol, usé
// là où l'on passe. Tout est calculé dans le monde : rien à charger, et aucune répétition visible.
//
// habiller(THREE, scene, KM, noms) : remplace, dans cette scène seulement, chaque matière KM[nom].

const OUTILS = `
uniform float uP;
float hQ(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float nQ(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hQ(i),hQ(i+vec2(1,0)),f.x),mix(hQ(i+vec2(0,1)),hQ(i+vec2(1,1)),f.x),f.y);}
float fQ(vec2 p){return nQ(p)*.5+nQ(p*2.1+3.)*.27+nQ(p*4.7+9.)*.15+nQ(p*11.)*.08;}
// Toile matelassée : des losanges bombés, un bouton à chaque croisement.
float toileQ(vec2 p){vec2 q=fract(vec2(p.x*1.25+p.y,p.x*1.25-p.y)/.34)-.5;vec2 a=1.-pow(abs(q)*2.,vec2(2.6));return sqrt(max(a.x*a.y,0.))*.034+smoothstep(.055,.03,length(abs(q)-.5))*.008;}
// Panneaux d'émail : un joint creux tous les 1,2 m, des vis aux coins.
float jointQ(vec2 p){vec2 q=vec2(abs(fract(p.x/1.2)-.5)*1.2,abs(p.y-1.92));float j=smoothstep(.590,.596,q.x);vec2 v=vec2(q.x-.55,abs(q.y-.62));return -j*.006+smoothstep(.016,.011,length(v))*.0035;}
// Caoutchouc : des pastilles basses, en quinconce.
float pastQ(vec2 p){vec2 q=p/.085;q.x+=.5*mod(floor(q.y),2.);return smoothstep(.36,.27,length(fract(q)-.5))*.0035;}
float hautQ(vec3 w,vec3 n){if(n.y>.6)return pastQ(w.xz);if(n.y<-.6)return toileQ(w.xz);vec2 p=vec2(abs(n.x)>.6?w.z:w.x,w.y);return p.y<.98&&p.y>.17&&uP<.5?toileQ(p):p.y<1.06?0.:jointQ(p);}
`;
export function habiller(THREE, scene, KM, noms) {
  const neuves = new Map();
  for (const nom of noms) {
    const a = KM[nom]; if (!a) continue; const m = a.clone(); m.name = `${nom} (vaisseau)`; m.envMapIntensity = 0.7;
    const P = { value: nom === 'portes' ? 1 : 0 }; // une porte est peinte de haut en bas, sans toile
    m.onBeforeCompile = (sh) => { sh.uniforms.uP = P;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq,vNq;').replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wq = vec4(transformed, 1.); vec3 nq = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; nq = mat3(instanceMatrix) * nq;
        #endif
        vWq = (modelMatrix * wq).xyz; vNq = mat3(modelMatrix) * nq; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWq,vNq;\n${OUTILS}`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 nQd = normalize(vNq), aQ = abs(nQd); vec2 pQ = nQd.y > .6 || nQd.y < -.6 ? vWq.xz : vec2(aQ.x > .6 ? vWq.z : vWq.x, vWq.y);
        float lQ = dot(diffuseColor.rgb, vec3(.3, .59, .11)), relief = clamp(pow(lQ / .09, .38), .45, 1.25), biais = step(max(aQ.y, max(aQ.x, aQ.z)), .93), tache = fQ(pQ * 1.7), mtQ = 0., rgQ = .6; vec3 cQ;
        if (nQd.y > .6 && vWq.y < .4) { // le sol
          float passe = smoothstep(.75, .1, abs(fract(vWq.x / 4. + .5) - .5) * 4.) ; cQ = mix(vec3(.030, .040, .036), vec3(.085, .088, .074), passe * (.35 + .65 * tache)); rgQ = mix(.78, .5, passe); }
        else if (nQd.y < -.6) { cQ = vec3(.30, .235, .155) * (.72 + .4 * tache) * mix(.5, 1., smoothstep(.004, .022, toileQ(pQ))); rgQ = .95; } // le plafond de toile
        else if (vWq.y < .98) { float fil = .9 + .2 * nQ(pQ * vec2(420., 420.)); float pli = smoothstep(.004, .022, toileQ(pQ)); cQ = mix(vec3(.105, .048, .024), vec3(.165, .080, .040), tache) * fil * mix(.45, 1., pli); rgQ = .62 + .2 * tache; if (uP > .5) { cQ = mix(vec3(.085, .105, .085), vec3(.12, .14, .11), tache); rgQ = .4; } if (vWq.y < .17) { cQ = vec3(.055, .062, .055); rgQ = .6; } cQ *= mix(.6, 1., smoothstep(0., .3, vWq.y)); }
        else if (vWq.y < 1.06) { cQ = vec3(.50, .33, .14) * (.7 + .5 * tache); mtQ = .9; rgQ = .30 + .25 * tache; } // la lisse de laiton, polie par les mains
        else { cQ = mix(vec3(.385, .335, .245), vec3(.31, .262, .18), smoothstep(.35, .8, tache)); rgQ = .62 + .2 * tache; float jq = jointQ(pQ); cQ *= mix(1., .28, step(jq, -.003)); cQ *= mix(1., .8, smoothstep(2.2, 2.9, vWq.y)); }
        if (biais > .5) { cQ = vec3(.105, .115, .10) * (.8 + .4 * tache); rgQ = .5; mtQ = .4; } // les pièces rondes et les pans coupés : peinture vert sombre
        if (vWq.y > 1.06 && nQd.y < .6 && nQd.y > -.6) relief = clamp(pow(lQ / .2, .62), .16, 1.12); // les marquages au pochoir restent lisibles
        diffuseColor.rgb = cQ * relief;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(mix(roughnessFactor, rgQ, .8), .12, 1.);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = mtQ;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (biais < .5) { const float e = .004; vec3 ax = aQ.x > .6 ? vec3(0., 0., 1.) : vec3(1., 0., 0.), ay = aQ.y > .6 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); if (aQ.y > .6) ax = vec3(1., 0., 0.);
          float h0 = hautQ(vWq, nQd), loin = smoothstep(9., 3., length(vViewPosition)); vec3 pente = ax * (hautQ(vWq + ax * e, nQd) - h0) / e + ay * (hautQ(vWq + ay * e, nQd) - h0) / e;
          normal = normalize(normal - (viewMatrix * vec4(clamp(pente, -1.2, 1.2), 0.)).xyz * loin); }`);
    };
    m.customProgramCacheKey = () => 'vaisseau'; neuves.set(a, m);
  }
  const vus = {}; const parcourir = (o, f) => { if (o.userData.garde) return; f(o); for (const e of o.children) parcourir(e, f); }; // userData.garde : ce meuble garde sa peau
  parcourir(scene, (o) => { if (!o.isMesh) return; const l = Array.isArray(o.material) ? o.material : [o.material]; for (const x of l) for (const k in KM) if (KM[k] === x) vus[k] = (vus[k] || 0) + 1; if (Array.isArray(o.material)) o.material = l.map((x) => neuves.get(x) || x); else if (neuves.has(o.material)) o.material = neuves.get(o.material); });
  return vus;
}
