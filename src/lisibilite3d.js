// Lisibilité du combat dans l'espace (26 déc., « j'ai rien compris au fight ») : sous chaque
// unité une ombre douce qui la détache du ciel, au pied de chaque ennemi qui attaque un cercle
// rouge fin, au-dessus une barre de vie en blocs. Un appel de dessin par sorte, pools fixes.
//
// const l = creerLisibilite(I, max) ; l.debut() ; l.unite(x, y, h, rayon, { part, hostile }) ;
// l.fin(). part : vie restante (0 à 1), ou -1 sans barre ; rayon : en unités du monde.
// I : rendu.interne (THREE, scene, camMonde, zoom, elevation).

import { LISIBILITE as R } from '../data/rendu3d.js';

export function creerLisibilite(I, max) {
  const { THREE, scene, camMonde } = I;
  const vert = `attribute vec4 aD;varying vec2 vU;varying vec4 vD;void main(){vU=uv;vD=aD;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}`;
  function lot(fragmentShader, ordre, devant) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const d = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aD', d);
    const m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader, transparent: true, depthWrite: false, depthTest: !devant }), max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false; m.count = 0; m.renderOrder = ordre;
    scene.add(m);
    return { m, d, n: 0 };
  }
  const ombres = lot(`varying vec2 vU;varying vec4 vD;void main(){float r=length(vU-.5)*2.;float a=1.-smoothstep(.25,1.,r);gl_FragColor=vec4(0.,0.,0.,a*a*vD.x);}`, 2);
  // aD.x : force ; aD.y : épaisseur du trait, en part du rayon.
  const cercles = lot(`varying vec2 vU;varying vec4 vD;void main(){float r=length(vU-.5)*2.;float e=vD.y;float a=smoothstep(1.-e*2.,1.-e*1.3,r)*(1.-smoothstep(1.-e*.7,1.,r));
    if(a*vD.x<.01)discard;gl_FragColor=vec4(${R.hostile.map((n) => n.toFixed(3)).join(',')},a*vD.x);}`, 28);
  // aD : part de vie, nombre de blocs, largeur et hauteur en pixels.
  const barres = lot(`varying vec2 vU;varying vec4 vD;void main(){vec2 p=vU*vD.zw;float bord=min(min(p.x,vD.z-p.x),min(p.y,vD.w-p.y));
    vec3 c=vec3(.004);float a=.92;
    if(bord>1.2){float x=(p.x-1.2)/(vD.z-2.4);float b=fract(x*vD.y);float l=(vD.z-2.4)/vD.y;
      if(x<vD.x&&b*l>1.)c=mix(vec3(.9,.03,.02),vec3(.55,.015,.012),step(vU.y,.5));}
    gl_FragColor=vec4(c,a);}`, 60, true);

  const mat4 = new THREE.Matrix4(), pos = new THREE.Vector3(), ech = new THREE.Vector3();
  const face = new THREE.Quaternion().setFromEuler(new THREE.Euler(-I.elevation, 0, 0));
  const sol = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  const haut = new THREE.Vector3(0, 1, 0).applyQuaternion(face);
  function poser(P, q, l, h, a, b, c, d) {
    if (P.n >= max) return;
    P.m.setMatrixAt(P.n, mat4.compose(pos, q, ech.set(l, h, 1)));
    P.d.setXYZW(P.n++, a, b, c, d);
  }
  return {
    debut() { ombres.n = cercles.n = barres.n = 0; },
    unite(x, y, h, rayon, part, hostile) {
      const z = I.zoom, px = x - camMonde.x, py = y - camMonde.y;
      pos.set(px, h - rayon * 0.5, py);
      poser(ombres, sol, rayon * R.ombre.taille, rayon * R.ombre.taille, R.ombre.force, 0, 0, 0);
      if (hostile <= 0.02) return;
      const r = rayon * 2.1;
      pos.set(px, 1, py);
      poser(cercles, sol, r, r, hostile * 0.85, Math.min(0.2, 3.2 / (r * z)), 0, 0);
      if (part < 0) return;
      const B = R.barre, l = Math.min(B.max, Math.max(B.min, rayon * 1.7 * z));
      pos.set(px, h, py).addScaledVector(haut, rayon * 1.05 + B.hauteur / z);
      poser(barres, face, l / z, B.hauteur / z, part, Math.max(3, Math.round(l / B.bloc)), l, B.hauteur);
    },
    fin() {
      for (const P of [ombres, cercles, barres]) {
        P.m.count = P.n; P.m.visible = P.n > 0;
        if (P.n) { P.m.instanceMatrix.needsUpdate = true; P.d.needsUpdate = true; }
      }
    },
  };
}
