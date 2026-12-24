// Rendu des nids-mères et des gardiens (étape E9), en couche du rendu 3D (rendu3d.js,
// r.ajouterCouche), comme combat3d.js. Tout est construit en code, dans la charte :
// - nid-mère : masse de chair veinée, aplatie, qui respire ; une carapace de plaques d'os qui
//   tombent une à une pendant la première phase, puis le cœur rouge bat à nu ; des tentacules
//   qui ondulent autour ;
// - vaisseau-ruche : coque de transport allongée, mangée par la chair (côtes, épines dorsales),
//   hangars qui rougeoient avant de lâcher leur couvée, moteur rouille ;
// - croiseur relevé : longue carcasse brisée, ponts ouverts, chair accrochée aux plaques, quatre
//   tourelles qui suivent le vaisseau, réacteur pâle qui s'ouvre en deuxième phase ;
// - entité d'écho : noyau noir, anneaux de lumière froide sur trois axes, éclats en orbite ;
//   elle s'efface et reparaît ailleurs.
// Attaques annoncées au sol (zones rouges qui se remplissent, couloir de charge, trait fin
// puis rayon), projectiles lumineux à traîne (couleur propre à chaque boss), lueurs d'alerte
// (évents, hangars, bouches des tourelles). Mort : explosions en chaîne, puis le modèle reste,
// éteint (galaxie éteinte : chair grise).
// Le modèle du point d'intérêt (rendu3d.js) est masqué : celui-ci le remplace.
// Performance : quelques maillages par boss (deux boss au plus par galaxie), un lot fixe de
// marques au sol et un maillage instancié pour toutes les lueurs ; rien de créé à chaque image.
//
// const b3 = creerBoss3D(rendu, combat) ; b3.charger() (nouvelle galaxie : modèles des boss
// de combat.boss.liste) ; b3.mourir(b) (explosions) ; b3.visible(i) (essais).

import { creerModelesEnnemis } from './ennemis3d.js';
import { creerModelesBoss } from './bossModeles3d.js';
import { creerTolerie } from './tolerie.js';

const MAX_LUEURS = 360;
const COULEURS_PROJ = {
  nidmere: [2.3, 0.45, 0.38], ruche: [2.5, 0.95, 0.3], croiseur: [2.6, 1.9, 0.85], echo: [1.1, 0.95, 2.8], source: [2.5, 1.35, 0.5],
};
const COULEUR_ALERTE = { nidmere: [2.6, 0.35, 0.25], ruche: [2.8, 0.7, 0.2], croiseur: [2.8, 1.6, 0.5], echo: [1.2, 1, 2.8], source: [2.6, 1.3, 0.45] };

export function creerBoss3D(rendu, combat) {
  const I = rendu.interne;
  const { THREE, scene, camMonde, objets3d: o } = I;
  const B = combat.boss;

  // Modèles : bossModeles3d.js (pièces et matière des ennemis, ennemis3d.js).
  const outils = creerModelesEnnemis(THREE, { fusion: I.fusion, scene, chair: o.chair, metal: creerTolerie(o.outils).M.a });
  const FABRIQUES = creerModelesBoss(THREE, { outils, fusion: I.fusion });
  const modeles = new Map(); // i -> { b, m }

  // --- Lueurs (yeux, évents, projectiles, éclairs) : un maillage instancié ----------------
  const lueurs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: o.texGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), MAX_LUEURS);
  lueurs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  lueurs.setColorAt(0, new THREE.Color(1, 1, 1));
  lueurs.instanceColor.setUsage(THREE.DynamicDrawUsage);
  lueurs.frustumCulled = false; lueurs.count = 0; lueurs.renderOrder = 46;
  scene.add(lueurs);
  const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), pos = new THREE.Vector3(), ech = new THREE.Vector3(), col = new THREE.Color(), tmp = new THREE.Vector3();
  const quatLueur = new THREE.Quaternion().setFromEuler(new THREE.Euler(-I.elevation, 0, 0));
  let nLueurs = 0;
  function lueur(x, y, h, taille, r, g, b) {
    if (nLueurs >= MAX_LUEURS) return;
    pos.set(x - camMonde.x, h, y - camMonde.y);
    ech.set(taille, taille, 1);
    mat4.compose(pos, quatLueur, ech);
    lueurs.setMatrixAt(nLueurs, mat4);
    lueurs.setColorAt(nLueurs, col.setRGB(r, g, b));
    nLueurs++;
  }

  // --- Marques au sol : un lot de plans, un shader (disque ou bande) ----------------------
  const geoPlan = new THREE.PlaneGeometry(1, 1); geoPlan.rotateX(-Math.PI / 2);
  const fragMarque = `uniform float uProg;uniform float uFeu;uniform float uBande;uniform vec3 uC;uniform float uT;varying vec2 vU;void main(){
    float a=0.;
    if(uBande<.5){float d=length(vU-.5)*2.;if(d>1.)discard;
      float bord=smoothstep(.9,.97,d)*(1.-smoothstep(.985,1.,d));
      float rempli=step(d,uProg)*(.16+.1*sin(d*28.-uT*9.));
      float front=smoothstep(uProg-.05,uProg,d)*(1.-smoothstep(uProg,uProg+.02,d))*step(uProg,.999);
      a=bord*(.75+.25*sin(uT*14.))+rempli+front*.9+uFeu*(1.-d*.6)*1.6;}
    else if(uBande<1.5){float e=abs(vU.y-.5)*2.;float bord=smoothstep(.86,.95,e)*(1.-smoothstep(.97,1.,e));
      float rempli=step(vU.x,uProg)*(.14+.08*sin(vU.x*60.-uT*12.));
      float fleche=step(.5,fract(vU.x*14.-uT*3.))*(1.-e)*.18;
      a=bord*(.7+.3*sin(uT*14.))+rempli+fleche+uFeu*(1.-e)*1.2;}
    else {float e=abs(vU.y-.5)*2.;float fin=1.-smoothstep(.85,1.,vU.x);
      float trait=(1.-smoothstep(.0,.08,e))*(.55+.45*sin(uT*20.))*(1.-uFeu);
      float coeur=(1.-smoothstep(.0,.35,e))*uFeu*(1.4+.4*sin(vU.x*40.-uT*30.));float gaine=(1.-e)*uFeu*.7;
      a=(trait+coeur+gaine)*fin;}
    gl_FragColor=vec4(uC*a,1.);}`;
  const marques3 = B.marques.map(() => {
    const m = new THREE.Mesh(geoPlan, new THREE.ShaderMaterial({
      uniforms: { uProg: { value: 0 }, uFeu: { value: 0 }, uBande: { value: 0 }, uC: { value: new THREE.Color() }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: fragMarque, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false,
    }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 36;
    scene.add(m);
    return m;
  });

  // --- Morts : explosions en chaîne -------------------------------------------------------
  const chaines = []; // { b, t, k }
  function mourir(b) { chaines.push({ b, t: 0, k: 0 }); }

  function charger() {
    for (const { m } of modeles.values()) { scene.remove(m.g); }
    modeles.clear();
    chaines.length = 0;
    for (const b of B.liste) {
      const m = FABRIQUES[b.type]();
      m.g.visible = false;
      m.g.traverse((x) => { x.frustumCulled = false; x.renderOrder = 28; });
      scene.add(m.g);
      modeles.set(b.i, { b, m, plaquesTombees: 0, chute: m.plaques ? m.plaques.map(() => 0) : null });
      rendu.masquer('poi', b.i, b.D.mobile ? 'tout' : 'modele');
    }
  }

  // --- Une image -----------------------------------------------------------------------
  // État commun de la matière : elle chauffe (battement, coup reçu, cœur exposé), ou s'éteint.
  // Un boss est touché sans arrêt : le coup chauffe ses veines, à peine un voile blanc.
  const etat = (e, chaleur, coup, mort, amp = 1) => { e.uEtat.value.set(0, coup * 0.035, chaleur + coup * 0.8); e.uMort.value = mort ? 1 : 0; e.uAmp.value = mort ? 0 : amp; };
  function dessiner(sc, dt, t) {
    nLueurs = 0; outils.temps(t);
    const e = I.echelle, v = sc.vaisseau;
    const demi = Math.max(I.largeur, I.hauteur) / I.zoom * 0.9 + 900;
    for (const { b, m, chute } of modeles.values()) {
      const vis = Math.abs(b.x - camMonde.x) < demi && Math.abs(b.y - camMonde.y) < demi && (b.etat === 'combat' || (sc.pois?.[b.i]?.etat ?? 0) >= 2);
      m.g.visible = vis;
      if (!vis) continue;
      const mort = b.etat === 'mort';
      const combat = b.etat === 'combat';
      const fl = b.tFlash > 0 ? 1 : 0, ex = b.expose > 0 ? 1 : 0;
      I.placer(m.g, b.x, b.y, -m.haut * e - 6);
      m.g.scale.setScalar(e);
      m.g.rotation.y = -b.angle;
      const pouls = 0.5 + 0.5 * Math.sin(t * (combat ? 3.2 : 1.4) + b.i);
      const al = b.alerte, ca = COULEUR_ALERTE[b.type];
      if (b.type === 'nidmere') {
        etat(m.etat, 0.2 + 1.2 * pouls + ex * 1.5, fl, mort, combat ? 1.25 : 0.8);
        const ph = b.phase;
        const partCarapace = ph === 0 ? Math.max(0, (b.pv / b.pvMax - b.D.phases[1].seuil) / (1 - b.D.phases[1].seuil)) : 0;
        const restantes = mort ? 0 : Math.ceil(partCarapace * m.plaques.length);
        m.plaques.forEach((p, k) => {
          const tombe = k >= restantes;
          chute[k] = tombe ? Math.min(1, chute[k] + dt * 0.8) : 0;
          const c = chute[k];
          p.visible = c < 1;
          if (!p.visible) return;
          const a = p.userData.ang;
          p.position.set(p.userData.base.x + Math.cos(a) * c * 5.3, p.userData.base.y + c - c * c * 5.3, p.userData.base.z + Math.sin(a) * c * 5.3);
          p.scale.setScalar(1 - c * 0.5);
        });
        const k = mort ? 0 : ph === 0 ? 0.35 + pouls * 0.3 : 1.2 + pouls * 1.1 + ex;
        etat(m.etatCoeur, k * 1.6, fl, mort, 0);
        m.coeur.scale.setScalar(1 + (mort ? 0 : 0.08 * pouls + (ph ? 0.12 : 0)));
        if (!mort) {
          // Évents : rougeoient avant une salve de spores, cœur : halo qui bat.
          const ch = al && (al.genre === 'salve' || al.genre === 'anneau') ? al.prog : 0;
          for (const ev of m.events) { tmp.copy(ev).multiplyScalar(e).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -b.angle); lueur(b.x + tmp.x, b.y + tmp.z, 14, (30 + ch * 60) * e, ca[0] * (0.3 + ch), ca[1] * (0.3 + ch), ca[2] * (0.3 + ch)); }
          lueur(b.x, b.y, 10, (ph ? 260 : 150) * e * (0.85 + 0.25 * pouls), ph ? 1.6 : 0.7, 0.12, 0.1);
        }
      } else if (b.type === 'ruche') {
        etat(m.etat, pouls + ex * 1.5 + (al && al.genre === 'renforts' ? al.prog * 2 : 0), fl, mort);
        if (!mort) {
          const ch = al && al.genre === 'renforts' ? al.prog : 0, sa = al && al.genre === 'salve' ? al.prog : 0;
          for (const hg of m.hangars) { tmp.copy(hg).multiplyScalar(e).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -b.angle); lueur(b.x + tmp.x, b.y + tmp.z, 16, (26 + ch * 70 + sa * 30) * e, ca[0] * (0.35 + ch + sa), ca[1] * (0.35 + ch + sa * 0.6), ca[2] * 0.4); }
          tmp.copy(m.poupe).multiplyScalar(e).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -b.angle);
          const charge = b.att?.A.type === 'charge' && b.att.etape === 'actif' ? 1 : 0;
          lueur(b.x + tmp.x, b.y + tmp.z, 8, (60 + charge * 110) * e, 2.4, 0.9 + charge, 0.3);
          tmp.copy(m.proue).multiplyScalar(e).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -b.angle);
          const cc = al && al.genre === 'charge' ? al.prog : 0;
          lueur(b.x + tmp.x, b.y + tmp.z, 14, (22 + cc * 60) * e, 2.8, 0.4 + cc, 0.2);
          if (b.etourdi > 0) lueur(b.x, b.y, 20, 120 * e * (0.7 + 0.3 * Math.sin(t * 18)), 1.4, 1.2, 0.6);
        }
      } else if (b.type === 'croiseur') {
        etat(m.etat, 0.8 * pouls + ex, fl, mort);
        const ouvert = mort ? 0 : b.phase >= 1 ? 1 : 0;
        m.capots.forEach((c, j) => { const s = j ? 1 : -1; c.position.z += ((s * (1.15 + ouvert * 2.1)) - c.position.z) * Math.min(1, dt * 2); c.rotation.x = s * ouvert * 0.5; });
        const kr = mort ? 0.05 : (0.6 + ouvert * (0.8 + 0.6 * pouls) + ex * 0.8);
        m.matReacteur.color.setRGB(1.3 * kr, 1.6 * kr, 1.8 * kr);
        const sa = al && al.genre === 'salve' ? al.prog : 0;
        const ry = al && al.genre === 'rayon' ? al.prog : 0;
        for (const tr of m.tourelles) {
          tr.t.getWorldPosition(tmp);
          const vise = Math.atan2(v.y - (tmp.z + camMonde.y), v.x - (tmp.x + camMonde.x));
          if (!mort) { let da = (-vise + b.angle) - tr.tete.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); tr.tete.rotation.y += da * Math.min(1, dt * 3); }
          if (!mort && sa > 0) lueur(tmp.x + camMonde.x + Math.cos(vise) * 44 * e, tmp.z + camMonde.y + Math.sin(vise) * 44 * e, 24, (14 + sa * 30) * e, 2.8, 1.6, 0.6);
        }
        if (!mort) lueur(b.x, b.y, 30, (90 + ouvert * 120 + ry * 140) * e * (0.85 + 0.2 * pouls), 0.9 + ry, 1.2 + ry, 1.5 + ry);
      } else if (b.type === 'source') {
        // Trois éclats, une pause : le rythme de la lanterne du Phare. Éteinte une fois abattue.
        const c3 = (t * (combat ? 1.1 : 0.7)) % 4, eclat = mort || c3 > 3 ? 0 : Math.max(0, Math.sin((c3 % 1) * Math.PI)) ** 2;
        const voulu = mort ? 1 : b.phase / 2;
        m.ouvert += (voulu - m.ouvert) * Math.min(1, dt * 1.4);
        const ouv = m.ouvert;
        // Les racines se soulèvent pendant l'alerte d'une frappe au sol.
        etat(m.etat, 0.9 * pouls + ex * 1.5, fl, mort, 1 + (al && al.genre === 'zone' ? al.prog * 1.4 : 0));
        for (const q of m.valves) {
          const e2 = ouv * 3.2; // chaque quart s'écarte et s'affaisse vers l'extérieur
          q.position.set(-e2, -ouv * 2.1, e2); q.rotation.set(ouv * 0.55, 0, ouv * 0.55);
        }
        m.lanterne.rotation.y += mort ? 0 : dt * (0.5 + b.phase * 0.5);
        const kl = mort ? 0.05 : 0.35 + eclat * 1.6 + ex * 0.5;
        m.matCoeur.color.setRGB(2 * kl, 1.2 * kl, 0.4 * kl); m.matVerre.opacity = mort ? 0.04 : 0.12 + eclat * 0.35;
        if (!mort) {
          const ch = al ? al.prog : 0;
          lueur(b.x, b.y, 26, (150 + ouv * 170 + ch * 60) * e * (0.8 + 0.3 * eclat), (0.35 + ouv * 0.4) * (0.4 + 0.6 * eclat) + ch * 0.3, (0.18 + ouv * 0.22) * (0.4 + 0.6 * eclat) + ch * 0.14, 0.04 + ouv * 0.05);
          for (let j = 0; j < 6; j++) { const a = (j / 6) * Math.PI * 2 - b.angle; lueur(b.x + Math.cos(a) * 190 * e, b.y + Math.sin(a) * 190 * e, 12, (30 + ch * 60) * e, ca[0] * (0.2 + ch), ca[1] * (0.2 + ch) * 0.6, ca[2] * (0.2 + ch)); }
        }
      } else {
        // Écho : s'efface pendant un clignement, anneaux qui tournent, éclats en orbite.
        const fond = b.att?.A.type === 'clignement' && b.att.etape === 'alerte' ? b.att.t / b.att.A.alerte : 0;
        const vis2 = mort ? 0.25 : Math.max(0.05, 1 - fond) * (1 - b.voile * 0.7) * (0.85 + 0.15 * Math.sin(t * 23 + b.i) * (b.phase === 2 ? 1 : 0.3));
        etat(m.etat, (0.4 + 1.4 * pouls + ex) * vis2, fl, mort);
        m.matAnneau.opacity = 0.9 * vis2; m.matEclat.opacity = 0.75 * vis2;
        m.anneaux.forEach((a, j) => { a.rotation.x += dt * (0.3 + j * 0.2) * (mort ? 0.05 : 1); a.rotation.y += dt * (0.2 - j * 0.15) * (mort ? 0.05 : 1); });
        m.eclats.rotation.y += dt * (mort ? 0.02 : 0.5 + b.phase * 0.25);
        if (!mort) {
          const sa = al && (al.genre === 'salve' || al.genre === 'anneau' || al.genre === 'rayon') ? al.prog : 0;
          lueur(b.x, b.y, 20, (120 + sa * 140) * e * vis2, (0.7 + sa) * vis2, (0.6 + sa * 0.6) * vis2, (1.8 + sa) * vis2);
        }
      }
      if (!mort && ex) lueur(b.x, b.y, 24, b.D.rayon * 2.2 * e * (0.9 + 0.1 * Math.sin(t * 10)), 0.9, 0.55, 0.12);
    }
    // Morts : explosions en chaîne pendant 1,6 s, puis un grand éclair.
    for (let k = chaines.length - 1; k >= 0; k--) {
      const c = chaines[k];
      c.t += dt;
      const b = c.b;
      while (c.k < 9 && c.t > c.k * 0.17) {
        const a = c.k * 2.4, r = b.D.rayon * (0.25 + (c.k % 3) * 0.3);
        I.exploser({ x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r, h: 10, s: 18 + (c.k % 3) * 6, d: 0, ph: 0 }, null);
        c.k++;
      }
      // EG : la dernière, en grand (chair, onde de choc), avec secousse et ralenti très court.
      if (c.t >= 1.6 && !c.fin) { c.fin = true; I.effets?.explosion(b.x, b.y, 14, b.D.rayon * 2.6 * e, 'boss'); I.effets?.explosion(b.x, b.y, 18, b.D.rayon * 1.6 * e, 'feu'); I.effets?.momentFort('boss'); }
      const f = c.t < 1.6 ? 0 : Math.max(0, 1 - (c.t - 1.6) / 0.9);
      if (c.t >= 1.6 && f > 0) lueur(b.x, b.y, 30, b.D.rayon * 6 * e * (1.2 - f * 0.4), 2.6 * f, 1.6 * f, 0.9 * f);
      if (c.t > 2.6) chaines.splice(k, 1);
    }
    // Projectiles des boss : cœur clair, halo coloré, traîne.
    for (const p of B.projectiles) {
      if (!p.actif) continue;
      const c = COULEURS_PROJ[p.boss.type];
      const vn = Math.hypot(p.vx, p.vy) || 1, ux = p.vx / vn, uy = p.vy / vn;
      const pul = 1 + 0.15 * Math.sin(t * 22 + p.x * 0.01);
      lueur(p.x - ux * 36, p.y - uy * 36, 9, 26, c[0] * 0.35, c[1] * 0.35, c[2] * 0.35);
      lueur(p.x - ux * 18, p.y - uy * 18, 9, 38, c[0] * 0.55, c[1] * 0.55, c[2] * 0.55);
      lueur(p.x, p.y, 9, p.rayon * 2.1 * pul, c[0], c[1], c[2]);
      lueur(p.x, p.y, 9, 18, 3, 2.6, 2.2);
    }
    // Marques au sol.
    B.marques.forEach((mq, k) => {
      const m3 = marques3[k];
      m3.visible = mq.actif;
      if (!mq.actif) return;
      const u = m3.material.uniforms;
      const c = mq.forme === 'arrivee' ? COULEURS_PROJ.echo : mq.forme === 'rayon' ? COULEURS_PROJ[mq.boss.type] : [2.4, 0.32, 0.2];
      u.uC.value.setRGB(c[0], c[1], c[2]);
      u.uT.value = t;
      u.uProg.value = mq.prog;
      if (mq.forme === 'disque' || mq.forme === 'arrivee') {
        u.uBande.value = 0;
        u.uFeu.value = mq.feu > 0 ? Math.min(1, mq.feu / 0.35) : 0;
        I.placer(m3, mq.x, mq.y, 2);
        m3.scale.set(mq.r * 2, 1, mq.r * 2);
        m3.rotation.y = 0;
      } else {
        u.uBande.value = mq.forme === 'couloir' ? 1 : 2;
        u.uFeu.value = mq.forme === 'rayon' ? (mq.prog >= 1 ? Math.min(1, mq.feu * 4) : 0) : (mq.feu > 0 ? 0.6 : 0);
        const cx = mq.x + Math.cos(mq.angle) * mq.longueur / 2, cy = mq.y + Math.sin(mq.angle) * mq.longueur / 2;
        I.placer(m3, cx, cy, mq.forme === 'rayon' ? 6 : 2);
        m3.scale.set(mq.longueur, 1, mq.forme === 'rayon' ? mq.largeur * (mq.prog >= 1 ? 1.6 : 1) : mq.largeur);
        m3.rotation.y = -mq.angle;
      }
    });
    lueurs.count = nLueurs;
    if (nLueurs) { lueurs.instanceMatrix.needsUpdate = true; lueurs.instanceColor.needsUpdate = true; }
  }
  rendu.ajouterCouche(dessiner);

  return {
    charger,
    mourir,
    visible: (i) => Boolean(modeles.get(i)?.m.g.visible),
  };
}
