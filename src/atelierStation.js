// L'atelier d'une station : ce qu'on fait monter sur son vaisseau en parlant à quelqu'un (src/vaisseauHabite.js).
// Mêmes niveaux et mêmes prix que le Chantier de la base (data/chantier.js), payés d'abord avec la cale, puis les réserves.
//
// - offres(etat, genre) -> [{ t, detail, cout, achat }] ; genre : 'modules', 'tourelles', 'plein', ou 'modules:coque,moteurs' : la
//   spécialité d'une station, à prix réduit (SPECIALITE).
// - bourse(etat, id) -> ce qu'on peut dépenser, cale et réserves ensemble.
// - empecheAchat(etat, offre) -> raison, ou null ; acheterOffre(etat, offre) -> raison, ou null si c'est fait.
// Module pur : ni DOM, ni sauvegarde.
import { MODULES_VAISSEAU } from '../data/chantier.js';
import { TEXTES_EQUIPAGES as T } from '../data/equipages.js';
import { statsVaisseau, niveauxVaisseau, coutNiveau } from './statsVaisseau.js';
import { remiseChantier } from './phareVivant.js';

export const PLEIN = { ferraille: 2 }; // par réservoir à remplir
export const SPECIALITE = 0.8; // ce que coûte un module là où l'on ne fait que ça
const dire = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const ecrire = (e, v, n) => (e.format ? e.format(v, n) : `${String(v).replace('.', ',')}${e.unite || ''}`);

export const bourse = (etat, id) => (etat.expedition?.cargaison?.[id] || 0) + (etat.ressources?.[id] || 0);

export function offres(etat, genre) {
  if (genre === 'plein') {
    const n = statsVaisseau(etat).soute - (etat.expedition?.carburant || 0);
    return n > 0 ? [{ t: T.atelier.plein, cout: { ferraille: n * PLEIN.ferraille }, detail: `+${n} ${T.noms.carburant}`, achat: 'plein' }] : [];
  }
  const niveaux = niveauxVaisseau(etat), l = [], seuls = genre.split(':')[1]?.split(',');
  for (const m of MODULES_VAISSEAU) {
    if (seuls ? !seuls.includes(m.id) : (m.id === 'tourelles') !== (genre === 'tourelles')) continue;
    const n = niveaux[m.id], plein = remiseChantier(etat, coutNiveau(m.id, n)); if (!plein) continue;
    const cout = seuls ? Object.fromEntries(Object.entries(plein).map(([id, q]) => [id, Math.max(1, Math.round(q * SPECIALITE))])) : plein;
    const a = m.niveaux[n - 1].valeurs, b = m.niveaux[n].valeurs, e = m.effets.find((x) => x.cle && a[x.cle] !== b[x.cle]) || m.effets[0];
    l.push({ t: dire(T.atelier.niveau, { nom: m.nom, n: n + 1 }), detail: dire(T.atelier.effet, { nom: e.nom, a: ecrire(e, a[e.cle], n), b: ecrire(e, b[e.cle], n + 1) }), cout, achat: m.id, genre });
  }
  return l;
}

export function empecheAchat(etat, offre) {
  const manque = Object.entries(offre.cout).filter(([id, n]) => bourse(etat, id) < n);
  return manque.length ? T.impossible.replace('{quoi}', manque.map(([id, n]) => `${n - bourse(etat, id)} ${T.noms[id]}`).join(', ')) : null;
}

export function acheterOffre(etat, offre) {
  const genre = offre.genre || (offre.achat === 'plein' ? 'plein' : offre.achat === 'tourelles' ? 'tourelles' : 'modules'), o = offres(etat, genre).find((x) => x.achat === offre.achat);
  if (!o) return T.atelier.dejaPlein; // déjà fait : deux clics ne paient pas deux fois
  const raison = empecheAchat(etat, o); if (raison) return raison;
  const x = etat.expedition;
  for (const [id, n] of Object.entries(o.cout)) { const cale = Math.min(n, x?.cargaison?.[id] || 0); if (cale) x.cargaison[id] -= cale; if (n > cale) etat.ressources[id] -= n - cale; }
  if (o.achat === 'plein') x.carburant = statsVaisseau(etat).soute; else { etat.vaisseau.niveaux[o.achat] = niveauxVaisseau(etat)[o.achat] + 1; if (o.achat === 'soute' && x) x.carburant = Math.min(statsVaisseau(etat).soute, (x.carburant || 0) + 1); }
  return null;
}
