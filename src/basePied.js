// La base à la première personne : le même moteur que la station et les épaves (src/moteurPied.js), sur le plan de
// src/baseNiveau.js. Elle prend la place de la vue de haut (src/base3d.js) derrière les mêmes panneaux (src/baseEcran.js).
//
// creerBasePied(ecran, { choisir(id), partir(), journal() }) -> même forme que creerBase3d : { pied: true, canvas,
//   montrer(liste, infos) (promesse : tout est bâti), lancer(), arreter(), et le reste sans effet }.
//   infos : { noms, bornes, gens, appels, regie, porte, libres, modele }, préparés par src/baseEcran.js.
import { horloge } from './horloge.js';
import { reglages } from './reglages.js';
import { TAILLES_TEXTE } from '../data/regles.js';
import { hotePied, poserPied, moteurPied } from './moteurPied.js';
import { niveauBase, GRAINE_BASE } from './baseNiveau.js';
import { creerTactile, auDoigt } from './tactile.js';
import { butinVide } from './abordage.js';
import { jouerSon } from './sons.js';

const rien = () => {};
// Au repos : ni ennemi, ni butin, ni usure.
const regles = () => ({ ouverts: new Set(), visitees: new Set(), ennemis: [], butin: butinVide(), heros: { pv: 100, pvMax: 100, batterie: 1e9, batterieMax: 1e9, x: 0, y: 0 }, main: { arriver: rien, noter: rien, user: rien, ouvrir: rien, tirer: rien, subir: rien }, sortir: rien, soigner: rien });
let place = null; // où l'on était : on y revient en sortant d'un écran

export async function creerBasePied(ecran, { choisir, partir }) {
  const V = await moteurPied(), E = V.essai, { THREE } = V.atelier;
  let trace = '', stop = null, dehors = null, visible = false;
  // Parti pendant le chargement : l'écran d'après a déjà pris la vue, on ne la lui reprend pas (baseEcran la pose en entrant).
  const hote = ecran.hidden || !ecran.offsetParent && getComputedStyle(ecran).display === 'none' ? hotePied() : poserPied(ecran, ecran.firstChild);
  const ouvertes = () => Boolean(document.querySelector('dialog[open],.base-panneau:not([hidden])'));
  const doigt = auDoigt() && creerTactile({ racine: ecran, enJeu: () => visible && !ouvertes(), regarder: (x, y) => V.tourner(x, y), boutons: [] }); // « Partir » et « Lampe » se touchent déjà à l'écran

  // Derrière les vitres du quai : le ciel du jeu, et son propre vaisseau à l'amarre.
  async function batirDehors(monde, modele) {
    dehors ||= (async () => {
      const ciel = await new THREE.TextureLoader().loadAsync(new URL('../assets/phare/nebuleuse.webp', import.meta.url).href); ciel.colorSpace = THREE.SRGBColorSpace;
      const fond = new THREE.Mesh(new THREE.PlaneGeometry(130, 73), new THREE.MeshBasicMaterial({ map: ciel, fog: false, color: new THREE.Color(2.6, 2.6, 2.6) })); fond.position.set(28, 4, 74); fond.rotation.y = Math.PI;
      return { fond, coques: {} };
    })();
    const D = await dehors, [{ construireVaisseau }, { pret }] = await Promise.all([import('./vaisseaux3d.js'), import('./coques3d.js')]);
    await pret(modele);
    D.coques[modele] ||= (() => {
      const halo = (c, t, o) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: V.atelier.T.glow, color: c, transparent: true, opacity: o * 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.setScalar(t); return s; };
      const noir = new THREE.MeshBasicMaterial({ color: 0x070605 }), v = construireVaisseau(modele, { THREE, glow: halo, m: { tuyere: noir, noir } });
      for (const s of v.userData.moteurs) s.visible = false; // moteurs coupés
      const vues = new Map(); v.traverse((o) => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = false; const a = o.material; if (!a.map) return; if (!vues.has(a)) { const b = a.clone(); b.fog = false; b.emissive = new THREE.Color(0x6b5a48); b.emissiveMap = a.map; b.emissiveIntensity = 1; vues.set(a, b); } o.material = vues.get(a); });
      v.position.set(28, 0.4, 37); v.rotation.y = -0.18; return v;
    })();
    if (E.monde !== monde) return;
    monde.world.add(D.fond, D.coques[modele]);
  }

  async function montrer(liste, infos) {
    const { noms, bornes, gens, modele, ...reste } = infos, salles = Array(12).fill(null);
    for (const { id, n, terrain } of liste) salles[terrain] = { id, n, nom: noms[id], borne: bornes[id], gens: gens[id] || [] };
    const plan = { ...reste, salles, debout: liste.length }, cle = JSON.stringify([plan, modele]);
    if (cle === trace && E.N?.habite?.base) return;
    trace = cle; await Promise.all([...new Set(Object.values(gens).flat().flatMap((g) => g.nefs))].map((nef) => V.chargerGens(nef).catch(() => { for (const s of salles) if (s) s.gens = s.gens.filter((g) => !g.nefs.includes(nef)); })));
    if (cle !== trace) return; // un autre état est arrivé pendant le chargement
    garder(); hote.style.setProperty('--tx', String((TAILLES_TEXTE.find((t) => t.id === reglages.valeurs.tailleTexte)?.px || 16) / 16));
    if (doigt) V.auDoigt(true);
    V.charger({ epave: { graine: GRAINE_BASE, segments: [], sas: 0 }, ab: regles(), stats: {}, niveau: { ...niveauBase(plan), ...(place && { depart: { x: place.x, z: place.z, dir: place.dir } }) }, reprise: '-', memo: '', commandes: {
      contamination: () => 0, stimpaks: () => 0, batteries: () => 0, stimpak: () => false, batterie: () => false, changement: rien, depart: partir,
      borne: (id) => { garder(); choisir(id); },
    } });
    const S = E.S, N = E.N; for (const id in N.zones) { S.seenRooms.add(id); for (const c of N.zones[id].cases) S.visited.add(c.join(',')); } // chez soi, on connaît le plan
    if (place) { S.pos.set(place.px, 0, place.pz); Object.assign(S, { yaw: place.yaw, yawT: place.yaw, tang: place.tang }); }
    batirDehors(E.monde, modele).catch((e) => console.warn('Le quai reste sans vue', e));
  }
  const garder = () => { const S = E.S, N = E.N; if (N?.habite?.base && S.pos) place = { x: S.x, z: S.z, dir: S.dir, px: S.pos.x, pz: S.pos.z, yaw: S.yaw, tang: S.tang }; };

  return {
    pied: true, canvas: V.atelier.canvas, montrer, essai: E,
    lancer() {
      visible = true; hote.hidden = false; stop?.(); V.image(0, false); E.racine.getElementById('app').focus({ preventScroll: true });
      stop = horloge.chaqueImage((dt) => { doigt && doigt.maj(); V.image(dt, !ouvertes() && !document.hidden); });
    },
    arreter() { visible = false; garder(); stop?.(); stop = null; if (doigt) { doigt.lacherTout(); doigt.maj(); } if (document.pointerLockElement) document.exitPointerLock(); if (E.N?.habite?.base) V.liberer(); trace = ''; hote.hidden = true; },
    oublierPlace() { place = null; },
    // Ce qui se passe au-dessus de la base s'entend et se sent d'ici.
    async naitre() { const S = E.S; for (let i = 0; i < 9; i++) { if (S.shake !== undefined) S.shake = 0.5 - i * 0.04; if (i % 3 === 0) jouerSon('boss-phase', { volume: 0.6 }); await new Promise((r) => { setTimeout(r, 480); }); } },
    viser: rien, apercu: rien, survoler: rien, projeter: () => ({ x: 0, y: 0, k: 0 }), hauteur: () => 3, tourner: rien, approcher: rien,
  };
}
