// Sauvegarde de l'abordage (E5) : vérification des champs ajoutés par l'abordage, appelée par
// sauvegarde.js (valider). Les champs inconnus ou abîmés sont remis à leur valeur par défaut.
//
// Partie : journaux (ids des journaux de bord trouvés), plans (ids des plans de vaisseau
//   trouvés, pour l'étape des vaisseaux). Les consommables sont validés par heros.js (E8).
// Expédition : abordage (null, ou l'épave en cours : graine, poi, position x et y du héros,
//   pv, batterie, butin ramassé, ennemis blessés « id:pv; », salle précédente, vis et memo : place et mémoire de la vue visière ; h : équipage d'un vaisseau habité), epaves
//   ({ graine: { c, v, o, m, f, r } } : contamination au premier abordage, salles vues, caisses et
//   consoles ouvertes, ennemis tués, fouillée), pvHeros (santé du héros entre deux
//   abordages, null = pleine).

const n = (v, defaut = 0) => (Number.isFinite(Number(v)) ? Number(v) : defaut);
const ids = (t, motif) => (typeof t === 'string' ? t.split(';').filter((x) => motif.test(x)).join(';') : '');
const liste = (l, motif, max = 500) => (Array.isArray(l) ? [...new Set(l.filter((x) => typeof x === 'string' && motif.test(x)))].slice(0, max) : []);

export function validerPartieAbordage(d) {
  return {
    journaux: liste(d.journaux, /^[a-z0-9.-]{1,40}$/),
    plans: liste(d.plans, /^[a-z0-9.-]{1,40}$/),
  };
}

function validerButin(b) {
  return {
    ferraille: Math.max(0, Math.floor(n(b?.ferraille))),
    echantillons: Math.max(0, Math.floor(n(b?.echantillons))),
    donnees: Math.max(0, Math.floor(n(b?.donnees))),
    minerai: Math.max(0, Math.floor(n(b?.minerai))),
    batterie: Math.max(0, Math.floor(n(b?.batterie))),
    stimpak: Math.max(0, Math.floor(n(b?.stimpak))),
    journaux: liste(b?.journaux, /^[a-z0-9.-]{1,40}$/, 50),
    plans: Array.isArray(b?.plans) ? b.plans.filter((x) => typeof x === 'string' && /^[a-z0-9.-]{1,40}$/.test(x)).slice(0, 50) : [],
  };
}

export function validerExpeditionAbordage(x) {
  const epaves = {};
  if (x.epaves && typeof x.epaves === 'object') {
    for (const [cle, e] of Object.entries(x.epaves).slice(0, 400)) {
      if (!/^\d+$/.test(cle) || !e || typeof e !== 'object') continue;
      epaves[cle] = {
        c: Math.min(100, Math.max(0, Math.floor(n(e.c)))),
        v: typeof e.v === 'string' && /^[0-9,]*$/.test(e.v) ? e.v : '',
        o: ids(e.o, /^[ck][0-9.]+$/),
        m: ids(e.m, /^e[0-9.]+$/),
        f: e.f ? 1 : 0,
        ...(typeof e.r === 'string' && /^[a-z]{0,20}$/.test(e.r) ? { r: e.r } : {}), // qui attend là (src/rescapes.js)
      };
    }
  }
  let abordage = null;
  const a = x.abordage;
  const graine = n(a?.graine, NaN);
  if (a && typeof a === 'object' && Number.isInteger(graine) && graine >= 0 && graine <= 0xffffffff) {
    abordage = {
      graine, poi: Math.max(0, Math.floor(n(a.poi))),
      butin: validerButin(a.butin),
      blesses: typeof a.blesses === 'string' && /^[e0-9.:;]*$/.test(a.blesses) ? a.blesses : '',
      precedente: Math.floor(n(a.precedente, -1)),
    };
    if (Number.isInteger(a.h) && a.h >= 1 && a.h <= 99) abordage.h = a.h; // vaisseau habité : rang de son équipage + 1
    for (const k of ['x', 'y', 'pv', 'batterie']) if (a[k] !== undefined && a[k] !== null && Number.isFinite(Number(a[k]))) abordage[k] = Math.max(0, Number(a[k]));
    if (Number.isInteger(a.s) && a.s >= 1 && a.s <= 99) abordage.s = a.s; // un signal remonté aux commandes : rang de son événement + 1
    // Des débris fouillés à la main : { l : caisses, t : événement + 1, c : contamination, q : capacité de la soute }.
    if (a.d && typeof a.d === 'object' && Array.isArray(a.d.l)) {
      const petit = (v, min, max) => Math.min(max, Math.max(min, Math.floor(n(v))));
      abordage.d = { l: a.d.l.slice(0, 6).map((c) => Object.fromEntries(Object.entries(c && typeof c === 'object' ? c : {}).filter(([k]) => /^(ferraille|minerai|echantillons|donnees|noyaux|carburant)$/.test(k)).map(([k, v]) => [k, petit(v, 0, 99)]))), t: petit(a.d.t, 0, 99), c: petit(a.d.c, -100, 100), q: petit(a.d.q, 0, 999) };
    }
    if (Number.isInteger(a.j) && a.j >= 1 && a.j <= 3) abordage.j = a.j; // une sortie passée aux commandes : son type
    if (a.n) abordage.n = Number.isInteger(a.n) && a.n >= 1 && a.n <= 6 ? a.n : 1; // un nid attaqué à la tourelle (au-delà de 1 : un grand, src/escales.js NIDS)
    if (a.l) abordage.l = a.l === 2 ? 2 : 1; // au large, entre deux lieux (2 : une épave en remorque)
    if (Number.isInteger(a.ob) && a.ob >= 1 && a.ob <= 3) abordage.ob = a.ob; // un indice du chapitre, à examiner
    if (a.poste) abordage.poste = 1; // parti du poste de pilotage
    // Vue visière : « x,z,direction,fusées,leurres,munitions » (absent : reprise dans la salle du héros).
    if (typeof a.vis === 'string' && /^\d{1,3},\d{1,3},[0-3],\d{1,2},\d{1,2}(,\d{1,3})?$/.test(a.vis)) abordage.vis = a.vis;
    // Sa mémoire : « salle du combat en cours|salles écoutées|grilles armées|purge armée ».
    if (typeof a.memo === 'string' && a.memo.length < 2000 && /^([Scdr][0-9.]*)?\|([Scdr][0-9.]*,?)*\|([Scdr][0-9.]*,?)*\|[01]$/.test(a.memo)) abordage.memo = a.memo;
    if (!abordage.l && !epaves[String(graine)]) epaves[String(graine)] = { c: Math.floor(n(x.contamination)), v: '', o: '', m: '', f: 0 };
  }
  // Le choix fait aux commandes devant un signal, appliqué au retour sur la carte : { i : point, s : événement + 1, k : choix }.
  const f = x.signalFait, fait = f && [f.i, f.s, f.k].every((v) => Number.isInteger(v) && v >= 0 && v < 1000) ? { signalFait: { i: f.i, s: f.s, k: f.k, ...(f.n ? { n: 1 } : {}), ...(f.j ? { j: 1 } : {}) } } : {};
  if (Number.isInteger(x.escale) && x.escale >= 0 && x.escale < 1000) fait.escale = x.escale; // en route vers le lieu choisi au poste
  const pv = x.pvHeros;
  return { ...fait, abordage, epaves, pvHeros: pv !== null && pv !== undefined && Number.isFinite(Number(pv)) && Number(pv) > 0 ? Number(pv) : null };
}
