// Sauvegarde de l'abordage (E5) : vérification des champs ajoutés par l'abordage, appelée par
// sauvegarde.js (valider). Les champs inconnus ou abîmés sont remis à leur valeur par défaut.
//
// Partie : consommables { stimpak, ... } (contrat E8 : gardés au Phare, emportés en
//   expédition ; 2 stimpaks au départ), journaux (ids des journaux de bord trouvés), plans
//   (ids des plans de vaisseau trouvés, pour l'étape des vaisseaux).
// Expédition : abordage (null, ou l'épave en cours : graine, poi, position x et y du héros,
//   pv, batterie, butin ramassé, ennemis blessés « id:pv; », salle précédente), epaves
//   ({ graine: { c, v, o, m, f } } : contamination au premier abordage, salles vues, caisses et
//   consoles ouvertes, ennemis tués, fouillée), pvHeros (santé du héros entre deux
//   abordages, null = pleine).

export const CONSOMMABLES_DEPART = { stimpak: 2 };

const n = (v, defaut = 0) => (Number.isFinite(Number(v)) ? Number(v) : defaut);
const ids = (t, motif) => (typeof t === 'string' ? t.split(';').filter((x) => motif.test(x)).join(';') : '');
const liste = (l, motif, max = 500) => (Array.isArray(l) ? [...new Set(l.filter((x) => typeof x === 'string' && motif.test(x)))].slice(0, max) : []);

export function validerPartieAbordage(d) {
  const consommables = { ...CONSOMMABLES_DEPART };
  if (d.consommables && typeof d.consommables === 'object') {
    for (const [id, q] of Object.entries(d.consommables)) if (/^[a-z][a-zA-Z0-9]*$/.test(id) && Number.isFinite(Number(q))) consommables[id] = Math.max(0, Math.floor(Number(q)));
  }
  return {
    consommables,
    journaux: liste(d.journaux, /^[a-z0-9.-]{1,40}$/),
    plans: liste(d.plans, /^[a-z0-9.-]{1,40}$/),
  };
}

function validerButin(b) {
  return {
    ferraille: Math.max(0, Math.floor(n(b?.ferraille))),
    echantillons: Math.max(0, Math.floor(n(b?.echantillons))),
    donnees: Math.max(0, Math.floor(n(b?.donnees))),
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
    for (const k of ['x', 'y', 'pv', 'batterie']) if (a[k] !== undefined && a[k] !== null && Number.isFinite(Number(a[k]))) abordage[k] = Math.max(0, Number(a[k]));
    if (!epaves[String(graine)]) epaves[String(graine)] = { c: Math.floor(n(x.contamination)), v: '', o: '', m: '', f: 0 };
  }
  const pv = x.pvHeros;
  return { abordage, epaves, pvHeros: pv !== null && pv !== undefined && Number.isFinite(Number(pv)) && Number(pv) > 0 ? Number(pv) : null };
}
