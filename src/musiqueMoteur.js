// Moteur de la musique : assemble en direct des fragments joués par de vrais instruments
// (assets/musique, faits par outils/musique/fragments.py) selon data/musique.js. Rien ne tourne en
// boucle : les gestes tombent au hasard, les phrases des combats changent à chaque fois.
//
// creerMoteurMusique(ctx, destination, { graine }) : ctx peut être un OfflineAudioContext (essais,
// tout est alors chargé d'avance).
// - changer(nom, t) : fondu enchaîné vers une situation ; un morceau qui s'efface encore remonte ;
// - planifier(jusqua) : place les sons jusqu'à cet instant (appelé dix fois par seconde) ;
// - frontiere(t, attente) : prochaine mesure à moins de `attente` secondes, sinon t ;
// - pret : promesse, premières situations décodées ; etat(), liberer().
//
// Fichiers : chargés à la première demande, une situation à la fois, décodés hors du fil principal.
// Un morceau dont les fichiers ne sont pas là se tait et commence dès qu'ils arrivent. Un fichier
// absent n'arrête rien : le reste joue sans lui.

import { creerAlea } from './alea.js';
import { FONDUS, MIXAGE, SITUATIONS } from '../data/musique.js';

export const dbVersGain = (v) => 10 ** (v / 20);
const ADRESSE = (f) => new URL(`../assets/musique/${f}.mp3`, import.meta.url);
const fichiersDe = (nom) => [...new Set([...(SITUATIONS[nom].blocs || []), ...(SITUATIONS[nom].gestes || [])].flatMap((x) => x.fichiers))];
// Une rampe part toujours de la valeur entendue : aucun saut de volume.
function tenir(param, t, v) { param.cancelScheduledValues(t); param.setValueAtTime(v, t); }

const octets = new Map(); // fichier -> promesse d'ArrayBuffer (compressé, gardé une fois téléchargé)
function telecharger(f) {
  if (!octets.has(f)) {
    octets.set(f, fetch(ADRESSE(f)).then((r) => { if (!r.ok) throw new Error(`${f} : ${r.status}`); return r.arrayBuffer(); })
      .catch((e) => { octets.delete(f); throw e; }));
  }
  return octets.get(f);
}

export function creerMoteurMusique(ctx, destination, { graine } = {}) {
  const alea = creerAlea(graine ?? ((Math.random() * 4294967296) >>> 0));
  const entre = ([a, b]) => a + (b - a) * alea();
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const horsLigne = typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;

  // --- Chaîne commune : la salle est déjà dans les prises, il ne reste qu'à lisser --------
  const Q = MIXAGE.egaliseur, C = MIXAGE.compresseur;
  const entree = gain(1), passeHaut = ctx.createBiquadFilter(), aigus = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor();
  passeHaut.type = 'highpass'; passeHaut.frequency.value = Q.passeHautHz; passeHaut.Q.value = 0.7;
  aigus.type = 'highshelf'; aigus.frequency.value = Q.aigusHz; aigus.gain.value = Q.aigusDb;
  comp.threshold.value = C.seuil; comp.ratio.value = C.ratio; comp.knee.value = C.genou; comp.attack.value = C.attaque; comp.release.value = C.relache;
  entree.connect(passeHaut).connect(aigus).connect(comp).connect(destination);

  // --- Fragments décodés -----------------------------------------------------------------
  const banque = new Map(); // situation -> { tampons: Map, usage } ; Promise tant qu'elle se charge
  const attente = new Map();
  let libere = false, usage = 0, decodeur = null;
  async function decoder(f) {
    const brut = await telecharger(f);
    decodeur ??= new OfflineAudioContext(2, 1, MIXAGE.frequence);
    return decodeur.decodeAudioData(brut.slice(0)); // une copie : le décodage vide le tampon
  }
  function charger(nom) {
    if (banque.has(nom)) return Promise.resolve();
    if (!attente.has(nom)) {
      attente.set(nom, (async () => {
        const tampons = new Map(), liste = fichiersDe(nom);
        const r = await Promise.allSettled(liste.map(async (f) => tampons.set(f, await decoder(f))));
        attente.delete(nom);
        if (libere) return;
        const rates = r.filter((x) => x.status === 'rejected').length;
        if (rates) console.info(`Musique « ${nom} » : ${rates} fragment(s) manquant(s) sur ${liste.length}.`);
        banque.set(nom, { tampons, usage: ++usage });
        purger();
      })());
    }
    return attente.get(nom);
  }
  // Mémoire : au-delà de MIXAGE.situationsGardees, la plus ancienne qui ne joue pas est oubliée
  // (jamais le combat ni le saut : ils doivent partir tout de suite).
  function purger() {
    if (horsLigne) return;
    while (banque.size > MIXAGE.situationsGardees) {
      const libres = [...banque].filter(([n]) => n !== 'combat' && n !== 'saut' && n !== courant?.nom && ![...morceaux].some((m) => m.nom === n));
      if (!libres.length) return;
      banque.delete(libres.reduce((a, b) => (a[1].usage < b[1].usage ? a : b))[0]);
    }
  }

  const morceaux = new Set();
  let courant = null, pretVrai = false;
  const pret = (async () => {
    if (horsLigne) await Promise.all(Object.keys(SITUATIONS).map(charger));
    else for (const n of ['phare', 'combat', 'saut', 'exploration']) await charger(n);
  })().finally(() => { pretVrai = true; });

  // --- Un morceau ----------------------------------------------------------------------
  class Morceau {
    constructor(nom, t) {
      this.nom = nom; this.def = SITUATIONS[nom]; this.debut = t;
      this.sortie = gain(0); this.sortie.connect(entree);
      this.volume = gain(this.def.niveau ?? 1); this.volume.connect(this.sortie);
      this.couches = {};
      for (const [cle, c] of Object.entries(this.def.couches)) { const g = gain(c.niveau); g.connect(this.volume); this.couches[cle] = g; }
      this.voix = new Set(); this.pistes = null; this.dernier = new Map();
      this.f = null; this.sortant = false; this.finFondu = Infinity; this.libere = false;
    }

    valeurFondu(t) {
      const f = this.f;
      if (!f) return 0;
      if (t <= f.t0) return f.de;
      if (t >= f.t1) return f.a;
      return f.de + (f.a - f.de) * (t - f.t0) / (f.t1 - f.t0);
    }

    fondre(cible, t, d) {
      const v = this.valeurFondu(t);
      tenir(this.sortie.gain, t, v); this.sortie.gain.linearRampToValueAtTime(cible, t + d);
      this.f = { de: v, a: cible, t0: t, t1: t + d };
      this.sortant = cible === 0;
      this.finFondu = this.sortant ? t + d : Infinity;
    }

    // Jamais deux fois de suite le même fragment.
    choisir(x) {
      const l = x.fichiers, avant = this.dernier.get(x);
      let i = Math.floor(alea() * l.length);
      if (l.length > 1 && l[i] === avant) i = (i + 1) % l.length;
      this.dernier.set(x, l[i]);
      return l[i];
    }

    jouer(couche, fichier, t, vel = 1, pan = 0, vitesse = 1) {
      const tampon = banque.get(this.nom)?.tampons.get(fichier) ?? this.tampons.get(fichier);
      if (!tampon || this.libere || this.voix.size >= MIXAGE.voixMax) return;
      const s = ctx.createBufferSource(), g = gain(vel), p = ctx.createStereoPanner();
      s.buffer = tampon; s.playbackRate.value = vitesse; p.pan.value = pan;
      s.connect(g).connect(p).connect(this.couches[couche]);
      s.start(t);
      this.voix.add(s);
      s.onended = () => { s.disconnect(); g.disconnect(); p.disconnect(); this.voix.delete(s); };
    }

    commencer(t0) {
      const D = this.def;
      this.tampons = banque.get(this.nom).tampons;
      banque.get(this.nom).usage = ++usage;
      for (const [cle, c] of Object.entries(D.couches)) {
        if (!c.montee) continue;
        const p = this.couches[cle].gain; p.setValueAtTime(c.niveau * c.montee[0], t0); p.linearRampToValueAtTime(c.niveau, t0 + c.montee[1]);
      }
      this.pistes = [];
      if (D.blocs) {
        let b = 0;
        this.pistes.push({ prochain: t0, mesure: D.bloc / D.mesures, debut: t0, jouer: (t) => {
          for (const x of D.blocs) if (b >= (x.des || 0) && alea() < (x.proba ?? 1)) this.jouer(x.couche, x.suite ? x.fichiers[b % x.fichiers.length] : this.choisir(x), t);
          b++;
          return t + D.bloc;
        } });
      }
      for (const x of D.gestes || []) {
        this.pistes.push({ prochain: t0 + entre(x.premier), jouer: (t) => {
          this.jouer(x.couche, this.choisir(x), t, entre(x.vel), entre(x.pan), entre(x.vitesse));
          return x.intervalle ? t + entre(x.intervalle) : Infinity;
        } });
      }
    }

    planifier(jusqua) {
      if (this.libere) return;
      if (!this.pistes) {
        if (!banque.has(this.nom)) return; // encore en train de charger
        this.commencer(Math.max(this.debut, ctx.currentTime + 0.05));
      }
      for (const p of this.pistes) {
        // Onglet resté caché longtemps : on repart d'ici, sans rejouer tout le retard d'un coup.
        if (p.prochain < ctx.currentTime) p.prochain = ctx.currentTime + 0.05;
        for (let garde = 0; p.prochain < jusqua && garde < 16; garde++) p.prochain = p.jouer(p.prochain);
      }
    }

    liberer() {
      if (this.libere) return;
      this.libere = true;
      for (const s of [...this.voix]) { try { s.stop(); } catch { /* déjà arrêtée */ } }
      for (const g of Object.values(this.couches)) g.disconnect();
      this.volume.disconnect(); this.sortie.disconnect();
    }
  }

  // --- Commandes -------------------------------------------------------------------------
  function changer(nom, t = ctx.currentTime) {
    if (libere || !SITUATIONS[nom]) return;
    if (courant?.nom === nom && !courant.sortant) return;
    charger(nom);
    if (courant && !courant.sortant) courant.fondre(0, t, nom === 'saut' ? FONDUS.sautCoupe : FONDUS[courant.nom].sortie);
    let m = nom === 'saut' ? null : [...morceaux].find((x) => x.nom === nom && !x.libere);
    if (!m) { m = new Morceau(nom, t); morceaux.add(m); }
    m.fondre(1, t, FONDUS[nom].entree);
    courant = m;
  }

  function planifier(jusqua) {
    if (libere) return;
    const maintenant = ctx.currentTime;
    for (const m of morceaux) {
      if (m.sortant && maintenant > m.finFondu + 0.25) { m.liberer(); morceaux.delete(m); purger(); continue; }
      m.planifier(m.sortant ? Math.min(jusqua, m.finFondu) : jusqua);
    }
  }

  // Prochaine mesure du morceau en cours, si elle tombe avant t + attente ; sinon t.
  function frontiere(t, attenteMax) {
    const p = courant && !courant.sortant && courant.pistes?.[0];
    if (!p?.mesure) return t;
    const n = p.debut + Math.ceil((t - p.debut) / p.mesure) * p.mesure;
    return n > t && n - t <= attenteMax ? n : t;
  }

  return {
    pret, changer, planifier, frontiere, charger,
    get situation() { return courant?.nom ?? null; },
    etat() {
      const t = ctx.currentTime;
      let voix = 0;
      for (const m of morceaux) voix += m.voix.size;
      return { situation: courant?.nom ?? null, pret: pretVrai, chargees: [...banque.keys()], voix, morceaux: [...morceaux].map((m) => ({ nom: m.nom, gain: Math.round(m.valeurFondu(t) * 1000) / 1000, sortant: m.sortant })) };
    },
    liberer() {
      libere = true;
      for (const m of morceaux) m.liberer();
      morceaux.clear(); banque.clear();
      for (const n of [entree, passeHaut, aigus, comp]) n.disconnect();
    },
  };
}
