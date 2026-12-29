// Vue visière : des articulations souples pour les pièces cuites d'un seul bloc.
//
// creerArticule(THREE) -> articuler(groupe, points, { flou }) -> [os, os…] : remplace la pièce (un
// groupe de kit(), src/visiere.js) par la même, pliable à chaque point intermédiaire (coude, genou,
// anneaux d'une queue). points : le chemin du membre, de son attache à son bout, dans le repère et
// les mètres de art/blender/decor/creatures.py (x, y, z de Blender). flou : largeur du pli, en mètres.
// Les os se tournent comme n'importe quel objet ; à zéro, la pièce est exactement celle du fichier.
// Les poids ne sont calculés qu'une fois par pièce, pour toutes les créatures.

const ECH = 2.5; // les créatures sont cuites agrandies (ECH, creatures.py) ; kit() les ramène à leur taille

export function creerArticule(THREE) {
  const sonde = new THREE.Mesh(), faites = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const versScene = ([x, y, z]) => new THREE.Vector3(x, z, -y).multiplyScalar(ECH);
  function peser(g0, P, flou) {
    if (faites.has(g0)) return faites.get(g0);
    const g = new THREE.BufferGeometry(); for (const n in g0.attributes) g.setAttribute(n, g0.attributes[n]); g.setIndex(g0.index);
    const pos = g0.attributes.position, n = pos.count, os = new Uint8Array(n * 4), poids = new Float32Array(n * 4), f = flou * ECH;
    // Le plan de chaque pli coupe l'angle en deux : au-delà, on suit l'os suivant.
    const plis = P.slice(1, -1).map((p, i) => ({ p, d: a.copy(p).sub(P[i]).normalize().add(b.copy(P[i + 2]).sub(p).normalize()).normalize().clone() }));
    for (let i = 0; i < n; i++) {
      c.fromBufferAttribute(pos, i); let reste = 1;
      for (let k = 0; k <= plis.length; k++) { let w = 0; if (k < plis.length) { const u = Math.min(1, Math.max(0, (a.copy(c).sub(plis[k].p).dot(plis[k].d) / f + 1) / 2)); w = u * u * (3 - 2 * u); } os[i * 4 + k] = k; poids[i * 4 + k] = reste * (1 - w); reste *= w; }
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(os, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(poids, 4));
    // Pour la visée : les triangles de chaque os, à part.
    const tri = P.slice(0, -1).map(() => []), ix = g0.index, nb = ix ? ix.count : n;
    for (let t = 0; t < nb; t += 3) { const i = ix ? ix.getX(t) : t; let k = 0; for (let q = 1; q < 4; q++) if (poids[i * 4 + q] > poids[i * 4 + k]) k = q; tri[k].push(i, ix ? ix.getX(t + 1) : t + 1, ix ? ix.getX(t + 2) : t + 2); }
    g.userData.segments = tri.map((l) => { const s = new THREE.BufferGeometry(), q = new THREE.Box3(); s.setAttribute('position', pos); s.setIndex(l); for (const i of l) q.expandByPoint(c.fromBufferAttribute(pos, i)); s.boundingBox = q; s.boundingSphere = q.getBoundingSphere(new THREE.Sphere()); return s; });
    g0.computeBoundingBox(); g0.computeBoundingSphere(); faites.set(g0, g); return g;
  }
  const vivants = []; // chaque squelette tient une petite texture : à rendre en quittant l'épave
  function articuler(groupe, points, { flou = 0.05 } = {}) {
    const P = points.map(versScene), m = groupe.children[0], s = new THREE.SkinnedMesh(peser(m.geometry, P, flou), m.material);
    s.scale.copy(m.scale); s.castShadow = m.castShadow; s.receiveShadow = m.receiveShadow;
    const os = P.slice(0, -1).map((p, i) => { const o = new THREE.Bone(); o.position.copy(p); if (i) o.position.sub(P[i - 1]); return o; });
    os.forEach((o, i) => (i ? os[i - 1] : s).add(o)); groupe.remove(m); groupe.add(s); s.updateMatrixWorld(true); s.bind(new THREE.Skeleton(os)); vivants.push(s.skeleton);
    // Membre plié : il reste dans une boîte un peu plus large que la pièce droite (tri à l'écran, visée).
    const boite = m.geometry.boundingBox.clone(); boite.expandByScalar(boite.getSize(a).length() * 0.12); s.boundingBox = boite; s.boundingSphere = m.geometry.boundingSphere.clone(); s.boundingSphere.radius *= 1.3;
    s.computeBoundingBox = s.computeBoundingSphere = () => {};
    // Un tir se teste os par os, chacun raide : plier tous les sommets à chaque balle coûtait trois fois plus.
    s.raycast = (rayon, touches) => {
      for (let k = 0; k < os.length; k++) {
        const e = s.geometry.userData.segments[k]; if (!e.index.count) continue;
        sonde.geometry = e; sonde.material = s.material; sonde.matrixWorld.multiplyMatrices(os[k].matrixWorld, s.skeleton.boneInverses[k]).multiply(s.bindMatrix);
        const n = touches.length; sonde.raycast(rayon, touches); for (let i = n; i < touches.length; i++) touches[i].object = s;
      }
    };
    return os.slice(1);
  }
  articuler.liberer = () => { for (const s of vivants.splice(0)) s.dispose(); };
  return articuler;
}
