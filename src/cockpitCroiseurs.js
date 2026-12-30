// Poste de pilotage : un vaisseau nous double au large pendant un trajet. Il ne s'arrête pas, on ne lui parle pas.
//
// const C = await creerCroiseurs({ THREE, scene, glow, detail, graine }) : un seul équipage par espace, tiré de la graine.
// C.lancer(av) : nous rattrape (av : le cap) ; C.avancer(dt, t, oeil) -> la phrase à dire, une fois, ou null ;
// C.enVol ; C.liberer(). Les convois et leurs chiffres : data/cockpit.js (CROISEMENTS). Dans les modèles, le nez est vers +x.

import { piece, matiere, pret, LUEUR } from './coques3d.js';
import { creerAlea, deriver } from './alea.js';
import { CROISEMENTS as D } from '../data/cockpit.js';

export async function creerCroiseurs({ THREE, scene, glow, detail, graine }) {
  const h = creerAlea(deriver(graine, 131)), K = D.convois[Math.floor(h() * D.convois.length)], groupe = new THREE.Group(), feux = [], flammes = [], sens = h() < 0.5 ? 1 : -1; groupe.visible = false; scene.add(groupe);
  await Promise.all([...new Set(K.nefs.map((n) => n.id))].map(pret));
  for (const n of K.nefs) {
    const g = piece(n.id, 'corps').geo; g.computeBoundingBox(); const b = g.boundingBox, L = b.max.x - b.min.x; if (!(L > 0)) continue; // sans le fichier, personne ne passe
    const e = n.long / L, o = new THREE.Mesh(g, detail(matiere(n.id, 'croiseur'), e)); o.add(new THREE.Mesh(piece(n.id, 'corps').lueurs, LUEUR)); o.scale.setScalar(e); o.position.set(...n.pos); groupe.add(o);
    for (const z of n.moteurs) { const f = glow(0xffa050, n.long * 0.16, 0.8); f.position.set(n.pos[0] + b.min.x * e, n.pos[1], n.pos[2] + z * n.long); groupe.add(f); flammes.push(f); }
    const r = glow(0xff4a30, n.long * 0.09, 0); r.position.set(n.pos[0], n.pos[1] + b.max.y * e, n.pos[2]); r.userData.ph = h() * 1.6; groupe.add(r); feux.push(r);
  }
  // Il nous double de biais : sa place se compte depuis nous, sinon on le laisserait derrière en quelques secondes.
  const av0 = new THREE.Vector3(), cote = new THREE.Vector3(), rel = new THREE.Vector3(); let t0 = -1, dit = false;
  return {
    get enVol() { return t0 >= 0; }, groupe,
    lancer(av) {
      if (t0 >= 0 || !flammes.length) return; av0.copy(av).setY(0).normalize(); cote.set(-av0.z, 0, av0.x).multiplyScalar(sens); t0 = 0; dit = false; groupe.visible = true;
      const cap = av0.clone().multiplyScalar(D.allure).addScaledVector(cote, (D.bout[1] - D.debut[1]) / D.duree); groupe.rotation.set(0, Math.atan2(-cap.z, cap.x), 0);
    },
    // oeil : où l'on est.
    avancer(dt, t, oeil) {
      if (t0 < 0) return null; t0 += dt; const k = t0 / D.duree; rel.copy(av0).multiplyScalar((D.debut[0] + (D.bout[0] - D.debut[0]) * k) * K.loin + Math.sin(k * Math.PI) * 40).addScaledVector(cote, (D.debut[1] + (D.bout[1] - D.debut[1]) * k) * K.loin); rel.y = K.haut + Math.sin(t * 0.3) * 1.5; groupe.position.copy(oeil).add(rel); groupe.rotation.x = Math.sin(t * 0.23) * 0.03;
      for (const f of flammes) f.material.opacity = 0.7 + Math.random() * 0.2; for (const r of feux) r.material.opacity = Math.max(0, 1 - ((t + r.userData.ph) % 1.6) * 5);
      if (k > 1) { t0 = -1; groupe.visible = false; } if (!dit && k > 0.27) { dit = true; return K.dire; } return null;
    },
    liberer() { for (const s of [...flammes, ...feux]) s.material.dispose(); },
  };
}
