// Moteur de musique générative (E12) : compose en direct, avec Web Audio, la musique de
// chaque situation. Jamais deux fois la même : progressions, motifs, rythmes et timbres
// sont tirés au hasard (graine nouvelle à chaque lancement) dans les règles de
// data/musique.js. Aucun fichier audio : les timbres viennent de musiqueTimbres.js.
//
// const mot = creerMoteurMusique(ctx, destination, { graine }) — ctx : AudioContext ou
// OfflineAudioContext (enregistrements et essais longs) ; destination : nœud de sortie.
// - mot.pret : Promise résolue quand les timbres sont prêts (la musique commence alors).
// - mot.changer(situation, t) : fondu enchaîné vers le morceau de cette situation (phare,
//   exploration, abordage, combat, boss, crise, saut), durées de FONDUS. Revenir vers un
//   morceau qui s'efface encore le fait remonter (il reprend où il en était).
// - mot.planifier(jusqua) : écrit les notes jusqu'au temps audio `jusqua` (appelé
//   régulièrement, avec MIXAGE.avance secondes d'avance) ; libère les morceaux éteints.
// - mot.etat() : { situation, pret, voix, morceaux: [{ nom, gain, sortant }] } (essais).
// - mot.liberer() : arrête tout et débranche.
//
// Chaîne : chaque morceau a ses couches (gain, filtre, part sèche, part envoyée à l'espace)
// et un gain de fondu ; tout passe dans une réverbération d'espace (convolution), un écho
// ping-pong filtré, un égaliseur doux (aigus adoucis pour les longues parties) et un
// compresseur léger. Chaque voix (note, nappe, bourdon) est suivie et débranchée à sa fin :
// aucune fuite, et au plus MIXAGE.voixMax voix par morceau. Les volumes ne changent jamais
// d'un coup (rampes et attaques douces) : pas de craquement.

import { MIXAGE, SITUATIONS, FONDUS } from '../data/musique.js';
import { fabriquerTimbres, choisir, mtof } from './musiqueTimbres.js';
import { creerAlea } from './alea.js';

const dB = (x) => 10 ** (x / 20);
const somme = (l) => l.reduce((a, b) => a + b, 0);
const classe = (n) => ((n % 12) + 12) % 12;
// Note grave ramenée entre la 1 et la 2 (audible sur des enceintes ordinaires, sans grondement).
const dansGraves = (m) => { while (m < 33) m += 12; while (m >= 45) m -= 12; return m; };

// Garde la valeur d'un paramètre à t, puis on peut y enchaîner une rampe sans saut.
function tenir(param, t, v) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(t);
  else param.cancelScheduledValues(t);
  param.setValueAtTime(v, t);
}

export function creerMoteurMusique(ctx, destination, { graine } = {}) {
  const alea = creerAlea(graine ?? ((Math.random() * 4294967296) >>> 0));
  alea.entre = (a, b) => a + (b - a) * alea();
  const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filtre = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };

  // --- Chaîne commune ------------------------------------------------------------------
  const sec = gain(1), hum = gain(1);
  const espace = ctx.createConvolver();
  const retour = gain(MIXAGE.reverb.retour);
  const E = MIXAGE.echo;
  const envoiEcho = gain(E.niveau), dg = ctx.createDelay(2), dd = ctx.createDelay(2);
  dg.delayTime.value = E.gauche; dd.delayTime.value = E.droite;
  const filtreEcho = filtre('lowpass', E.filtre, 0.5), boucle = gain(E.retour), fusion = ctx.createChannelMerger(2), retourEcho = gain(0.4);
  const Q = MIXAGE.egaliseur, C = MIXAGE.compresseur;
  const passeHaut = filtre('highpass', Q.passeHautHz, 0.7);
  const graves = filtre('lowshelf', Q.gravesHz); graves.gain.value = Q.gravesDb;
  const aigus = filtre('highshelf', Q.aigusHz); aigus.gain.value = Q.aigusDb;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = C.seuil; comp.ratio.value = C.ratio; comp.knee.value = C.genou; comp.attack.value = C.attaque; comp.release.value = C.relache;
  sec.connect(passeHaut);
  hum.connect(espace); espace.connect(retour).connect(passeHaut);
  hum.connect(envoiEcho).connect(dg);
  dg.connect(filtreEcho).connect(dd).connect(boucle).connect(dg);
  dg.connect(fusion, 0, 0); dd.connect(fusion, 0, 1);
  fusion.connect(retourEcho).connect(passeHaut); fusion.connect(espace);
  passeHaut.connect(graves).connect(aigus).connect(comp).connect(destination);
  const chaine = [sec, hum, espace, retour, envoiEcho, dg, dd, filtreEcho, boucle, fusion, retourEcho, passeHaut, graves, aigus, comp];

  let banque = null, libere = false;
  const pret = fabriquerTimbres(ctx).then((b) => { banque = b; espace.buffer = b.ir; });
  const morceaux = new Set();
  let courant = null;

  // --- Un morceau ----------------------------------------------------------------------
  class Morceau {
    constructor(nom, t) {
      this.nom = nom;
      this.def = SITUATIONS[nom];
      this.debut = t;
      this.sortieSec = gain(0); this.sortieHum = gain(0);
      this.sortieSec.connect(sec); this.sortieHum.connect(hum);
      this.noeuds = [this.sortieSec, this.sortieHum];
      this.couches = {};
      for (const [cle, c] of Object.entries(this.def.couches)) {
        const entree = gain(c.niveau), f = filtre('lowpass', c.coupure, 0.5), gs = gain(c.sec), gh = gain(c.hum);
        // ES : montée progressive (combat, boss) : la couche part de `depart` et atteint son
        // niveau en `duree` secondes, au lieu d'arriver d'un coup.
        const mo = this.def.montee?.[cle];
        if (mo) { entree.gain.setValueAtTime(c.niveau * mo[0], t); entree.gain.linearRampToValueAtTime(c.niveau, t + mo[1]); }
        entree.connect(f); f.connect(gs).connect(this.sortieSec); f.connect(gh).connect(this.sortieHum);
        this.couches[cle] = entree;
        this.noeuds.push(entree, f, gs, gh);
      }
      this.voix = new Set();
      this.pistes = null;
      this.f = null;
      this.sortant = false;
      this.finFondu = Infinity;
      this.libere = false;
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
      for (const g of [this.sortieSec.gain, this.sortieHum.gain]) { tenir(g, t, v); g.linearRampToValueAtTime(cible, t + d); }
      this.f = { de: v, a: cible, t0: t, t1: t + d };
      this.sortant = cible === 0;
      this.finFondu = this.sortant ? t + d : Infinity;
    }

    planifier(jusqua) {
      if (this.libere) return;
      if (!this.pistes) this.pistes = COMPOSITEURS[this.nom](this, Math.max(this.debut, ctx.currentTime) + 0.05);
      for (const p of this.pistes) {
        let garde = 0;
        while (p.prochain < jusqua && garde++ < 64) p.prochain = p.jouer(p.prochain);
      }
    }

    liberer() {
      if (this.libere) return;
      this.libere = true;
      for (const v of [...this.voix]) v.arreter();
      for (const n of this.noeuds) n.disconnect();
    }

    // Suivi d'une voix : toutes ses sources s'arrêtent ensemble, tout est débranché à la fin.
    suivre(sources, noeuds) {
      const v = {
        arreter: () => { for (const s of sources) { try { s.stop(); } catch { /* déjà arrêtée */ } } },
      };
      this.voix.add(v);
      sources[0].onended = () => {
        v.arreter();
        for (const s of sources) s.disconnect();
        for (const n of noeuds) n.disconnect();
        this.voix.delete(v);
      };
      return v;
    }

    peutJouer() { return !this.libere && this.voix.size < MIXAGE.voixMax; }

    // Note enregistrée (piano, cloche...) : banque { hauteurs, tampons } ou un AudioBuffer.
    note(couche, source, midi, t, vel, { pan = 0, duree = null, relache = 0.6, vitesse = 1 } = {}) {
      if (!this.peutJouer() || !(vel > 0)) return;
      let tampon = source, r = vitesse;
      if (source.hauteurs) ({ tampon, vitesse: r } = choisir(source, midi));
      const src = ctx.createBufferSource();
      src.buffer = tampon;
      src.playbackRate.value = r;
      const g = gain(vel), p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      let fin = t + tampon.duration / r;
      if (duree != null && t + duree + relache * 7 < fin) {
        g.gain.setValueAtTime(vel, t + duree);
        g.gain.setTargetAtTime(0, t + duree, relache);
        fin = t + duree + relache * 7;
      }
      src.connect(g).connect(p).connect(this.couches[couche]);
      src.start(t);
      src.stop(fin);
      this.suivre([src], [g, p]);
    }

    // Nappe : deux oscillateurs désaccordés par note (onde travaillée), filtre qui s'ouvre
    // puis se referme, attaque et relâche lentes, notes étalées dans l'espace stéréo.
    nappe(couche, t, notes, duree, { onde, attaque, relache, desaccord, vel, coupure, pan = 0, respire = 0 }) {
      const amp = vel / Math.sqrt(notes.length);
      const tenue = Math.max(duree, attaque + 0.1);
      // ES : la nappe respire (léger creux au milieu de sa tenue), chaque note à son rythme.
      const creux = respire > 0 && tenue - attaque > 2;
      notes.forEach((midi, i) => {
        if (!this.peutJouer()) return;
        const f = mtof(midi), fin = t + tenue + relache;
        const lp = filtre('lowpass', coupure[0], 0.6), g = gain(0), p = ctx.createStereoPanner();
        lp.frequency.setValueAtTime(coupure[0], t);
        lp.frequency.linearRampToValueAtTime(alea.entre(coupure[0], coupure[1]), t + tenue * 0.6);
        lp.frequency.linearRampToValueAtTime(coupure[0] * 0.8, fin);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(amp, t + attaque);
        if (creux) {
          const m = t + attaque + (tenue - attaque) * alea.entre(0.35, 0.6);
          g.gain.linearRampToValueAtTime(amp * (1 - respire * alea.entre(0.6, 1)), m);
          g.gain.linearRampToValueAtTime(amp, t + tenue);
        } else g.gain.setValueAtTime(amp, t + tenue);
        g.gain.linearRampToValueAtTime(0, fin);
        p.pan.value = Math.max(-1, Math.min(1, pan + (notes.length > 1 ? (i / (notes.length - 1) - 0.5) * 0.7 : 0)));
        const sources = [-1, 1].map((s) => {
          const o = ctx.createOscillator();
          o.setPeriodicWave(banque.ondes[onde]);
          o.frequency.value = f;
          o.detune.value = s * desaccord + alea.entre(-2, 2);
          o.connect(lp);
          o.start(t);
          o.stop(fin + 0.05);
          return o;
        });
        lp.connect(g).connect(p).connect(this.couches[couche]);
        this.suivre(sources, [lp, g, p]);
      });
    }

    // Bourdon : notes tenues sans fin (jusqu'à la libération du morceau). Renvoie de quoi
    // faire varier son niveau et son filtre.
    bourdon(couche, t, notes, vels, { onde = 'sombre', coupure = [100, 220] } = {}) {
      const lp = filtre('lowpass', coupure[0], 0.9), g = gain(0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 4);
      lp.connect(g).connect(this.couches[couche]);
      const sources = [];
      notes.forEach((midi, i) => {
        for (const s of [-1, 1]) {
          const o = ctx.createOscillator(), go = gain(vels[i] ?? 0.3), p = ctx.createStereoPanner();
          o.setPeriodicWave(banque.ondes[onde]);
          o.frequency.value = mtof(midi);
          o.detune.value = s * (4 + i * 2) + alea.entre(-1.5, 1.5);
          p.pan.value = s * 0.35;
          o.connect(go).connect(p).connect(lp);
          o.start(t);
          sources.push(o);
          this.noeuds.push(go, p);
        }
      });
      this.suivre(sources, [lp, g]);
      return {
        niveau(v, tt, d) { tenir(g.gain, tt, g.gain.value); g.gain.linearRampToValueAtTime(v, tt + d); },
        filtre(f, tt, tau = 1.5) { lp.frequency.setTargetAtTime(f, tt, tau); },
      };
    }

    // Souffle : bruit rose bouclé dans un filtre passe-bande, tenu sans fin.
    souffle(couche, t, { frequence, q, vel }) {
      const src = ctx.createBufferSource();
      src.buffer = banque.bruit;
      src.loop = true;
      const bp = filtre('bandpass', frequence[0], q), g = gain(0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vel, t + 5);
      src.connect(bp).connect(g).connect(this.couches[couche]);
      src.start(t, alea() * 3);
      this.suivre([src], [bp, g]);
      return { frequence(f, tt, tau = 2) { bp.frequency.setTargetAtTime(f, tt, tau); } };
    }
  }

  // --- Mélodies : motifs répétés et variés, posés sur les accords ---------------------
  function creerMelodiste(D) {
    const mode = D.mode, ton = D.tonique, M = D.melodie;
    const versMidi = (d) => ton + 12 * Math.floor(d / 7) + mode[((d % 7) + 7) % 7];
    const versDegre = (midi) => {
      let meilleur = 0, ecart = Infinity;
      for (let d = -14; d <= 35; d++) { const e = Math.abs(versMidi(d) - midi); if (e < ecart) { ecart = e; meilleur = d; } }
      return meilleur;
    };
    let motif = null, derniere = (M.registre[0] + M.registre[1]) / 2;
    const nouveauMotif = () => {
      const rythme = alea.choisir(M.rythmes);
      const pas = [0];
      for (let i = 1; i < rythme.length; i++) pas.push(pas[i - 1] + alea.choisir(M.pas));
      motif = { rythme, pas };
    };
    nouveauMotif();
    return {
      nouveauMotif,
      get longueur() { return somme(motif.rythme); },
      // Joue le motif à partir de t0 sur cet accord ; jouer(t, midi, vel, duree).
      phrase(t0, tps, accord, jouer) {
        const tons = new Set([accord.basse, ...accord.notes].map((n) => classe(ton + n)));
        const estTon = (d) => tons.has(classe(versMidi(d)));
        const proche = (d) => { for (let k = 0; k < 5; k++) { if (estTon(d + k)) return d + k; if (estTon(d - k)) return d - k; } return d; };
        const d0 = proche(versDegre(derniere));
        const pas = motif.pas.slice();
        if (pas.length > 2 && alea() < 0.25) pas[alea.entier(1, pas.length - 1)] += alea.choisir([-1, 1]);
        const [bas, haut] = M.registre, n = motif.rythme.length;
        let t = t0;
        for (let i = 0; i < n; i++) {
          let d = d0 + pas[i];
          if (i === n - 1) d = proche(d);
          let midi = versMidi(d);
          while (midi > haut) midi -= 12;
          while (midi < bas) midi += 12;
          const arc = Math.sin(Math.PI * (i + 0.5) / n);
          const vel = M.vel[0] + (M.vel[1] - M.vel[0]) * (0.5 * arc + 0.5 * alea());
          const dur = motif.rythme[i] * tps;
          jouer(t + alea.entre(-M.rubato, M.rubato), midi, vel, dur * 1.15);
          if (i === n - 1 && alea() < M.echo) jouer(t + tps * alea.entier(1, 2), midi + 12, vel * 0.4, dur);
          t += dur;
          derniere = midi;
        }
      },
    };
  }

  // Notes d'un accord ramenées dans un registre.
  const dansRegistre = (D, acc, [bas, haut]) => [acc.basse, ...acc.notes].map((n) => {
    let m = D.tonique + n;
    while (m > haut) m -= 12;
    while (m < bas) m += 12;
    return m;
  });

  // --- Compositeurs : chaque situation renvoie ses pistes { prochain, jouer(t) -> suivant }
  const COMPOSITEURS = {
    phare(m, t0) {
      const D = m.def, tps = 60 / alea.entier(...D.tempo), span = tps * D.temps * D.mesuresParAccord;
      const mel = creerMelodiste(D);
      let prog = alea.choisir(D.progressions), i = 0;
      return [{ prochain: t0, jouer: (t) => {
        const acc = D.accords[prog[i % prog.length]];
        m.nappe('nappe', t, acc.notes.map((n) => D.tonique + n + 12 * D.nappe.octave), span, D.nappe);
        m.note('basse', banque.piano, D.tonique - 12 + acc.basse, t + alea.entre(0, 0.03), alea.entre(0.32, 0.42), { pan: -0.15, duree: span * 0.95, relache: 0.9 });
        const arp = dansRegistre(D, acc, D.arpege.registre);
        for (let k = 1; k < D.temps * D.mesuresParAccord; k++) {
          if (alea() < D.arpege.proba * (k % 2 ? 0.5 : 1)) {
            m.note('basse', banque.piano, alea.choisir(arp), t + k * tps + alea.entre(0, 0.04), alea.entre(...D.arpege.vel), { pan: alea.entre(-0.4, 0.2), duree: tps * 2.5, relache: 0.8 });
          }
        }
        if (i === 0 || alea() < D.melodie.phrase) {
          const libre = Math.max(0, D.temps * D.mesuresParAccord - mel.longueur);
          mel.phrase(t + alea.entier(0, Math.floor(libre)) * tps, tps, acc, (tt, midi, vel, dur) =>
            m.note('piano', banque.piano, midi, tt, vel, { pan: (midi - 76) / 28, duree: dur, relache: 1.3 }));
        }
        i++;
        if (i % prog.length === 0) {
          if (alea() < D.changeProgression) prog = alea.choisir(D.progressions);
          if (alea() < D.changeMotif) mel.nouveauMotif();
        }
        return t + span;
      } }];
    },

    exploration(m, t0) {
      const D = m.def;
      let accord = alea.entier(0, D.accords.length - 1);
      const souffle = m.souffle('souffle', t0, D.souffle);
      const penta = (lo, hi) => { const l = []; for (let x = lo; x <= hi; x++) if (D.pentatonique.includes(classe(x - D.tonique))) l.push(x); return l; };
      const notesCloches = penta(...D.cloches.registre), notesPiano = penta(...D.pianoLointain.registre);
      return [
        { prochain: t0, jouer: (t) => {
          const dur = alea.entre(...D.accordDuree);
          const acc = D.accords[accord];
          m.nappe('nappe', t, acc.notes.map((n) => D.tonique + n + 12 * D.nappe.octave), dur, D.nappe);
          accord = (accord + alea.entier(1, D.accords.length - 1)) % D.accords.length;
          return t + dur;
        } },
        { prochain: t0 + 1, jouer: (t) => { souffle.frequence(alea.entre(...D.souffle.frequence), t, 3); return t + alea.entre(4, 7); } },
        { prochain: t0 + alea.entre(2, 5), jouer: (t) => {
          const C = D.cloches;
          let n = alea() < C.figure ? alea.entier(2, 3) : 1, tt = t, k = alea.entier(0, notesCloches.length - 1);
          const pan = alea.entre(-0.8, 0.8);
          while (n-- > 0) {
            m.note('cloches', banque.cloche, notesCloches[k], tt, alea.entre(...C.vel), { pan });
            k = Math.max(0, Math.min(notesCloches.length - 1, k + alea.choisir([-2, -1, 1, 2])));
            tt += alea.entre(0.6, 1.3);
          }
          return t + alea.entre(...C.intervalle);
        } },
        { prochain: t0 + alea.entre(6, 10), jouer: (t) => {
          const G = D.grave, note = alea.choisir(G.notes), opt = { onde: 'sombre', attaque: 2.5, relache: 6, desaccord: 3, vel: 0.55, coupure: [160, 320] };
          m.nappe('grave', t, [note, note + 12], G.tenue, opt);
          if (alea() < G.proba) m.nappe('grave', t + G.tenue + 1.5, [note + G.voisine, note + G.voisine + 12], G.tenue * 0.7, opt);
          return t + alea.entre(...G.intervalle);
        } },
        { prochain: t0 + alea.entre(...D.pianoLointain.intervalle) * 0.5, jouer: (t) => {
          const P = D.pianoLointain;
          if (alea() < P.proba) {
            let k = alea.entier(1, notesPiano.length - 1);
            for (let j = 0; j < alea.entier(2, 3); j++) {
              m.note('piano', banque.piano, notesPiano[k], t + j * alea.entre(0.9, 1.6), alea.entre(...P.vel), { pan: alea.entre(-0.5, 0.5), duree: 2.5, relache: 1.5 });
              k = Math.max(0, k - alea.entier(1, 2));
            }
          }
          return t + alea.entre(...P.intervalle);
        } },
      ];
    },

    abordage(m, t0) {
      const D = m.def, B = D.bourdon, S = D.silence;
      const bourdon = m.bourdon('bourdon', t0, B.notes.map((n) => D.tonique + n), B.vel, { coupure: B.coupure });
      const souffle = m.souffle('souffle', t0, D.souffle);
      let silence = t0 + alea.entre(...S.apres);
      return [
        { prochain: t0 + 2, jouer: (t) => {
          if (t >= silence) {
            // Silence tendu : le bourdon se retire, puis revient sur un coup sourd.
            const tenue = alea.entre(...S.tenue);
            bourdon.niveau(S.niveau, t, 2.5);
            bourdon.niveau(1, t + tenue, 0.6);
            m.note('coup', banque.tambours.grave, 0, t + tenue, 0.8, { vitesse: alea.entre(0.85, 1) });
            silence = t + tenue + alea.entre(...S.apres);
            return t + tenue + 1;
          }
          bourdon.filtre(alea.entre(...B.coupure), t, 2);
          souffle.frequence(alea.entre(...D.souffle.frequence), t, 3);
          return t + alea.entre(...B.intervalle);
        } },
        { prochain: t0 + alea.entre(2, 6), jouer: (t) => {
          const G = D.grincements;
          m.note('grincements', alea.choisir(banque.grincements), 0, t, alea.entre(...G.vel), { vitesse: alea.entre(...G.vitesse), pan: alea.entre(-0.85, 0.85) });
          return t + alea.entre(...G.intervalle);
        } },
        { prochain: t0 + alea.entre(...D.aigu.intervalle) * 0.6, jouer: (t) => {
          const A = D.aigu;
          m.nappe('aigu', t, [alea.entier(...A.registre)], A.tenue, { onde: 'verre', attaque: 3.5, relache: 4, desaccord: 5, vel: A.vel, coupure: [3000, 5000], pan: alea.entre(-0.6, 0.6) });
          return t + alea.entre(...A.intervalle);
        } },
        { prochain: t0 + alea.entre(...D.glas.intervalle) * 0.5, jouer: (t) => {
          m.note('glas', banque.cloche, D.glas.note, t, D.glas.vel, { pan: alea.entre(-0.7, 0.7) });
          return t + alea.entre(...D.glas.intervalle);
        } },
      ];
    },

    combat(m, t0) {
      const D = m.def, tps = 60 / alea.entier(...D.tempo), mesure = tps * D.temps;
      const mel = creerMelodiste(D);
      let prog = alea.choisir(D.progressions), i = 0, b = 0, acc = null, motifTambour = alea.choisir(D.tambours.motifs);
      return [{ prochain: t0, jouer: (t) => {
        if (b % D.mesuresParAccord === 0) {
          acc = D.accords[prog[i % prog.length]];
          const span = mesure * D.mesuresParAccord;
          m.nappe('nappe', t, acc.notes.map((n) => D.tonique + n), span, D.nappe);
          if (alea() < D.melodie.phrase) {
            mel.phrase(t, tps, acc, (tt, midi, vel, dur) => {
              m.note('melodie', banque.piano, midi, tt, vel, { pan: (midi - 76) / 30, duree: dur, relache: 1 });
              m.note('cloches', banque.cloche, midi, tt, vel * 0.5, { pan: -(midi - 76) / 30 });
            });
          }
          i++;
          if (i % prog.length === 0) {
            if (alea() < D.changeProgression) prog = alea.choisir(D.progressions);
            if (alea() < D.changeMotif) mel.nouveauMotif();
          }
        }
        const P = D.pouls, racine = dansGraves(D.tonique - 24 + acc.basse), souffle = b % P.souffle === P.souffle - 1;
        P.motif.forEach((v, k) => {
          if ((souffle && k >= 4) || alea() < P.trou) return;
          m.note('pouls', banque.pouls, racine, t + k * tps / 2, v * alea.entre(0.85, 1), { duree: tps * 0.45, relache: 0.08 });
        });
        if (b % 8 === 7) motifTambour = alea.choisir(D.tambours.motifs);
        for (const [pos, nom, v] of (b % 4 === 3 ? D.tambours.relance : motifTambour)) {
          m.note('tambours', banque.tambours[nom], 0, t + pos * tps + alea.entre(0, 0.012), v * alea.entre(0.85, 1), { vitesse: alea.entre(0.97, 1.03), pan: nom === 'tom' ? alea.entre(-0.3, 0.3) : 0 });
        }
        b++;
        return t + mesure;
      } }];
    },

    boss(m, t0) {
      const D = m.def, tps = 60 / alea.entier(...D.tempo), mesure = tps * D.temps;
      m.bourdon('bourdon', t0, D.bourdon.notes.map((n) => D.tonique + n), D.bourdon.vel, { coupure: D.bourdon.coupure });
      let b = 0, k = 0, acc = D.accords[0];
      return [{ prochain: t0, jouer: (t) => {
        if (b % D.mesuresParAccord === 0) {
          acc = D.accords[k];
          k = alea() < 0.7 ? (k + 1) % D.accords.length : alea.entier(0, D.accords.length - 1);
          m.nappe('nappe', t, acc.notes.map((n) => D.tonique + n), mesure * D.mesuresParAccord, D.nappe);
        }
        const racine = dansGraves(D.tonique - 24 + acc.basse);
        D.pouls.motif.forEach((dec, j) => {
          m.note('pouls', banque.pouls, racine + dec, t + j * tps / 2, D.pouls.vel[j] * alea.entre(0.85, 1), { duree: tps * 0.45, relache: 0.08 });
        });
        for (const [pos, nom, v] of D.tambours) m.note('tambours', banque.tambours[nom], 0, t + pos * tps, v * alea.entre(0.88, 1), { vitesse: alea.entre(0.96, 1.02) });
        if (b % 2 === 0) m.note('frappe', banque.frappe.tampons[0], 0, t, alea.entre(0.6, 0.85), { vitesse: alea.entre(0.88, 1.04), pan: alea.entre(-0.4, 0.4) });
        if (b % D.glas.toutesLes === 1) D.glas.notes.forEach((n, j) => m.note('glas', banque.cloche, n, t + j * tps * 1.5, D.glas.vel, { pan: j ? 0.6 : -0.6 }));
        if (alea() < 0.18) m.note('grincements', alea.choisir(banque.grincements), 0, t + alea.entre(0, mesure), alea.entre(0.3, 0.5), { vitesse: alea.entre(0.55, 0.9), pan: alea.entre(-0.8, 0.8) });
        b++;
        return t + mesure;
      } }];
    },

    crise(m, t0) {
      const D = m.def, tps = 60 / alea.entier(...D.tempo), mesure = tps * D.temps;
      m.bourdon('bourdon', t0, D.bourdon.notes.map((n) => D.tonique + n), D.bourdon.vel, { coupure: D.bourdon.coupure });
      let b = 0, k = alea.entier(0, D.accords.length - 1), acc = D.accords[k];
      return [{ prochain: t0, jouer: (t) => {
        if (b % D.mesuresParAccord === 0) {
          acc = D.accords[k];
          k = (k + 1) % D.accords.length;
          m.nappe('nappe', t, acc.notes.map((n) => D.tonique + n), mesure * D.mesuresParAccord, D.nappe);
        }
        if (alea() > D.alarme.repos) {
          const pan = alea.choisir([-1, 1]) * 0.6;
          m.note('alarme', banque.cloche, D.alarme.notes[0], t, D.alarme.vel, { pan });
          m.note('alarme', banque.cloche, D.alarme.notes[1], t + tps * 1.5, D.alarme.vel * 0.85, { pan: -pan });
        }
        const racine = dansGraves(D.tonique - 24 + acc.basse);
        for (const debut of [0, 2]) {
          m.note('pouls', banque.pouls, racine, t + debut * tps, D.coeur.vel[0], { duree: 0.2, relache: 0.08 });
          m.note('pouls', banque.pouls, racine, t + (debut + D.coeur.decalage) * tps, D.coeur.vel[1], { duree: 0.2, relache: 0.08 });
        }
        if (alea() < 0.14) m.note('grincements', alea.choisir(banque.grincements), 0, t + alea.entre(0, mesure), alea.entre(0.3, 0.5), { vitesse: alea.entre(0.6, 1), pan: alea.entre(-0.8, 0.8) });
        b++;
        return t + mesure;
      } }];
    },

    // Saut : une seule montée, puis le morceau se tait (la réverbération garde la queue).
    saut(m, t0) {
      const D = m.def, d = D.duree, fin = t0 + d + 1.2;
      const src = ctx.createBufferSource();
      src.buffer = banque.bruit;
      src.loop = true;
      const bp = filtre('bandpass', 250, 1.1), g = gain(0);
      bp.frequency.setValueAtTime(250, t0);
      bp.frequency.exponentialRampToValueAtTime(5200, t0 + d);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.9, t0 + d * 0.9);
      g.gain.linearRampToValueAtTime(0, fin);
      src.connect(bp).connect(g).connect(m.couches.souffle);
      src.start(t0);
      src.stop(fin + 0.05);
      m.suivre([src], [bp, g]);
      const gg = gain(0);
      gg.gain.setValueAtTime(0, t0);
      gg.gain.linearRampToValueAtTime(0.5, t0 + d * 0.85);
      gg.gain.linearRampToValueAtTime(0, fin);
      gg.connect(m.couches.grappe);
      const sources = [];
      for (const n of D.grappe) {
        for (const s of [-1, 1]) {
          const o = ctx.createOscillator();
          o.setPeriodicWave(banque.ondes.froide);
          o.frequency.setValueAtTime(mtof(D.tonique + n), t0);
          o.frequency.exponentialRampToValueAtTime(mtof(D.tonique + n + D.montee), t0 + d);
          o.detune.value = s * 8;
          o.connect(gg);
          o.start(t0);
          o.stop(fin + 0.05);
          sources.push(o);
        }
      }
      m.suivre(sources, [gg]);
      D.cloches.forEach((n, j) => m.note('cloches', banque.cloche, n, t0 + d * 0.92 + j * 0.06, 0.35, { pan: (j - 1) * 0.6 }));
      return [{ prochain: Infinity, jouer: () => Infinity }];
    },
  };

  // --- Commandes -------------------------------------------------------------------------
  function changer(nom, t = ctx.currentTime) {
    if (libere || !SITUATIONS[nom]) return;
    if (courant?.nom === nom && !courant.sortant) return;
    if (courant && !courant.sortant) courant.fondre(0, t, nom === 'saut' ? FONDUS.sautCoupe : FONDUS[courant.nom].sortie);
    let m = nom === 'saut' ? null : [...morceaux].find((x) => x.nom === nom && !x.libere);
    if (!m) { m = new Morceau(nom, t); morceaux.add(m); }
    m.fondre(1, t, FONDUS[nom].entree);
    courant = m;
  }

  function planifier(jusqua) {
    if (!banque || libere) return;
    const maintenant = ctx.currentTime;
    for (const m of morceaux) {
      if (m.sortant && maintenant > m.finFondu + 0.25) { m.liberer(); morceaux.delete(m); continue; }
      m.planifier(m.sortant ? Math.min(jusqua, m.finFondu) : jusqua);
    }
  }

  // ES : prochaine fin de phrase (accord, mesure) du morceau en cours, si elle arrive avant
  // t + attente ; sinon t. Un changement de situation s'y cale au lieu de couper la phrase.
  function frontiere(t, attente) {
    const p = courant && !courant.sortant && courant.pistes?.[0]?.prochain;
    return Number.isFinite(p) && p > t && p - t <= attente ? p : t;
  }

  return {
    pret,
    changer,
    planifier,
    frontiere,
    get situation() { return courant?.nom ?? null; },
    etat() {
      const t = ctx.currentTime;
      let voix = 0;
      for (const m of morceaux) voix += m.voix.size;
      return { situation: courant?.nom ?? null, pret: Boolean(banque), voix, morceaux: [...morceaux].map((m) => ({ nom: m.nom, gain: Math.round(m.valeurFondu(t) * 1000) / 1000, sortant: m.sortant })) };
    },
    liberer() {
      libere = true;
      for (const m of morceaux) m.liberer();
      morceaux.clear();
      for (const n of chaine) n.disconnect();
    },
  };
}

export const dbVersGain = dB;
