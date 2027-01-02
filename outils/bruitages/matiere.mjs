// La matière des bruitages : de quoi simuler ce qui fait du bruit, sans aucun enregistrement (src : outils/bruitages/fabrique.mjs).
// Une tôle sonne selon ses dimensions, une porte grince parce que ça accroche et que ça lâche, une bulle chante en
// remontant, un tuyau garde le souffle qu'on y pousse. Tout est calculé ici, en nombres, à SR échantillons par seconde.
export const SR = 44100;
export const N = (d) => Math.max(1, Math.round(d * SR));
const PI2 = Math.PI * 2, borne = (x, a, b) => (x < a ? a : x > b ? b : x);

export function alea(s = 1) { let a = (s * 2654435761) >>> 0 || 1; const u = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return { u, e: (a, b) => a + (b - a) * u(), g: () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(PI2 * u()), c: (l) => l[Math.floor(u() * l.length)] }; }

// --- Courbes ---
// [[t, v], …] en secondes ; géométrique entre deux valeurs positives (l'oreille compte en rapports), droite sinon.
export function courbe(d, pts) {
  const n = N(d), y = new Float64Array(n); let k = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; while (k < pts.length - 2 && t >= pts[k + 1][0]) k++; const [a, va] = pts[k], [b, vb] = pts[Math.min(k + 1, pts.length - 1)], x = b > a ? borne((t - a) / (b - a), 0, 1) : 1; y[i] = va > 0 && vb > 0 ? va * (vb / va) ** x : va + (vb - va) * x; }
  return y;
}
export const chute = (d, t60, monte = 0.0008) => { const n = N(d), y = new Float64Array(n), k = 6.9078 / t60; for (let i = 0; i < n; i++) { const t = i / SR; y[i] = Math.min(1, t / monte) * Math.exp(-k * t); } return y; };
// Une valeur qui dérive doucement, sans jamais battre : de quoi ôter la raideur d'un son tenu sans le faire gronder.
export function derive(d, pas, ampleur, r) { const m = Math.ceil(d / pas) + 3, p = Array.from({ length: m }, () => r.g() * ampleur), n = N(d), y = new Float64Array(n); for (let i = 0; i < n; i++) { const x = i / SR / pas, k = Math.floor(x), u = x - k, w = (1 - Math.cos(Math.PI * u)) / 2; y[i] = 1 + p[k] * (1 - w) + p[k + 1] * w; } return y; }

// --- Sources ---
export const blanc = (d, r) => { const y = new Float64Array(N(d)); for (let i = 0; i < y.length; i++) y[i] = r.u() * 2 - 1; return y; };
export function rose(d, r) { const y = blanc(d, r); let a = 0, b = 0, c = 0, e = 0; for (let i = 0; i < y.length; i++) { const w = y[i]; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; y[i] = (a + b + c + w * 0.1848) * 0.25; e = w; } return y; }
export function brun(d, r) { const y = blanc(d, r); let a = 0; for (let i = 0; i < y.length; i++) { a = a * 0.9985 + y[i] * 0.05; y[i] = a; } return y; }
export function sinus(d, f, ph = 0) { const n = N(d), y = new Float64Array(n); let p = ph; for (let i = 0; i < n; i++) { p += PI2 * (typeof f === 'number' ? f : f[i]) / SR; y[i] = Math.sin(p); } return y; }

// --- Filtres (stables même quand la fréquence bouge) ---
export function filtre(x, genre, fc, q = 0.7071) {
  const n = x.length, y = new Float64Array(n), fixe = typeof fc === 'number'; let a = 0, b = 0, g = 0, k = 1 / q, a1 = 0, a2 = 0, a3 = 0;
  const regler = (f) => { g = Math.tan(Math.PI * borne(f, 8, SR * 0.47) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }; if (fixe) regler(fc);
  for (let i = 0; i < n; i++) { if (!fixe && i % 8 === 0) regler(fc[i]); const v3 = x[i] - b, v1 = a1 * a + a2 * v3, v2 = b + a2 * a + a3 * v3; a = 2 * v1 - a; b = 2 * v2 - b; y[i] = genre === 'bas' ? v2 : genre === 'haut' ? x[i] - k * v1 - v2 : v1 * k; }
  return y;
}
export const bas = (x, f, q) => filtre(x, 'bas', f, q), haut = (x, f, q) => filtre(x, 'haut', f, q), bande = (x, f, q = 1) => filtre(x, 'bande', f, q);

// --- Assemblage ---
export const fois = (x, e) => { const y = new Float64Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] * (typeof e === 'number' ? e : e[i] ?? 0); return y; };
export const crete = (x) => { let m = 1e-12; for (const v of x) { const a = Math.abs(v); if (a > m) m = a; } return m; };
export const niveau = (x, v = 1) => fois(x, v / crete(x));
export const force = (x) => { let s = 0; for (const v of x) s += v * v; return Math.sqrt(s / x.length); };
// mele([[son, décibels, retard], …]) : chaque couche est ramenée à 1 d'abord, les décibels se comparent.
export function mele(l) { l = l.filter(Boolean); const n = Math.max(...l.map(([x, , t = 0]) => x.length + N(t) - (t ? 0 : 1))) + 1, y = new Float64Array(n); for (const [x, db = 0, t = 0] of l) { const k = 10 ** (db / 20) / crete(x), i0 = t > 0 ? N(t) : 0; for (let i = 0; i < x.length; i++) y[i0 + i] += x[i] * k; } return y; }
export const sature = (x, k = 1.5) => { const c = crete(x), y = new Float64Array(x.length), t = Math.tanh(k); for (let i = 0; i < x.length; i++) y[i] = Math.tanh(x[i] / c * k) / t; return y; };
export const renverse = (x) => Float64Array.from(x).reverse();
export const coupe = (x, a, b) => x.slice(N(a), N(b));

// --- Ce qui résonne ---
// modes : [[fréquence, t60, force], …] excités par x. Deux pôles par mode.
export function resonne(x, modes, d) {
  const n = Math.max(x.length, N(d || x.length / SR)), y = new Float64Array(n);
  for (const [f, t60, a] of modes) { if (f > SR * 0.46 || f < 12) continue; const r = Math.exp(-6.9078 / (t60 * SR)), c = 2 * r * Math.cos(PI2 * f / SR), s = r * r, g = a * Math.sin(PI2 * f / SR) * (1 - r) ** 0.35; let p = 0, q = 0; for (let i = 0; i < n; i++) { const v = (i < x.length ? x[i] : 0) * g + c * p - s * q; q = p; p = v; y[i] += v; } }
  return y;
}
// Une tôle rectangulaire : sa plus basse note, son allongement, et combien de temps le grave et l'aigu tiennent.
// C'est le désordre de ces notes serrées qui fait « métal » ; trois sinus propres font « jouet ».
export function tole(f0, { allonge = 1.6, t60 = 1, mat = 2400, max = 70, haut: fmax = 11000, r = alea(3) } = {}) {
  const l = [], px = r.e(0.13, 0.43), pz = r.e(0.17, 0.47), b = 1 + allonge * allonge;
  for (let m = 1; m < 26; m++) for (let n = 1; n < 26; n++) { const f = f0 * (m * m + n * n * allonge * allonge) / b * (1 + r.g() * 0.012); if (f < fmax) l.push([f, t60 / (1 + (f / mat) ** 1.25), Math.abs(Math.sin(Math.PI * m * px) * Math.sin(Math.PI * n * pz)) + 0.03]); }
  l.sort((a, c) => a[0] - c[0]); const pas = Math.max(1, l.length / max); return Array.from({ length: Math.min(max, l.length) }, (_, i) => l[Math.floor(i * pas)]);
}
// Une barre, un levier, un tuyau : peu de notes, très écartées.
export const barre = (f0, t60 = 0.5, mat = 3000, r = alea(5)) => [1, 2.756, 5.404, 8.933, 13.344, 18.638].map((k, i) => { const f = f0 * k * (1 + r.g() * 0.01); return [f, t60 / (1 + (f / mat) ** 1.1), 1 / (1 + i * 0.5)]; });
// De la corne, de l'os : ça claque et ça ne chante pas.
export const corne = (f0, t60 = 0.05, r = alea(7)) => [1, 1.71, 2.63, 3.4, 4.9, 6.3].map((k, i) => [f0 * k * r.e(0.94, 1.06), t60 / (1 + i * 0.55), 1 / (1 + i * 0.4)]);
// Le contact : plus c'est dur, plus il est bref. Quelques micro-rebonds : rien ne tape une seule fois.
export function contact(duree, r, { rebonds = 2, grain = 0.35 } = {}) { const d = duree * (3 + rebonds * 9) + 0.004, y = new Float64Array(N(d)); let t = 0, f = 1; for (let k = 0; k <= rebonds; k++) { const i0 = N(t), m = Math.max(2, N(duree)); for (let i = 0; i < m && i0 + i < y.length; i++) y[i0 + i] += f * Math.sin(Math.PI * i / m) * (1 - grain + grain * (r.u() * 2 - 1)); t += duree * r.e(3, 9); f *= r.e(0.15, 0.45); } return y; }
// Un coup sur une tôle : le contact, la tôle, et le poids qu'il y a derrière.
export function frappe({ f0 = 90, dur = 0.0012, d = 1, t60 = 0.7, mat = 2200, allonge = 1.6, poids = 0, note = 52, max = 64, r }) {
  const t = resonne(contact(dur, r), tole(f0, { allonge, t60, mat, max, r }), d); if (!poids) return niveau(t);
  return mele([[t, 0], [fois(sinus(Math.min(d, 0.5), courbe(Math.min(d, 0.5), [[0, note * 2.1], [0.035, note * 1.15], [0.5, note]])), chute(Math.min(d, 0.5), 0.28, 0.002)), 20 * Math.log10(poids)]]);
}
// Accroche et lâche : le frottement fait des à-coups irréguliers, et c'est la pièce autour qui sonne.
export function frotte(d, taux, r, { jeu = 0.35, dent = 0.0011, force: f = null } = {}) { const n = N(d), y = new Float64Array(n); let p = 0; while (p < n) { const i = Math.floor(p), tx = typeof taux === 'number' ? taux : taux[i], a = (f ? f[i] : 1) * r.e(0.35, 1), m = Math.max(3, N(dent * r.e(0.6, 1.5))); for (let k = 0; k < m && i + k < n; k++) y[i + k] += a * (1 - k / m) * (k < 2 ? 1 : 0.6 + 0.4 * (r.u() * 2 - 1)); p += SR / Math.max(0.5, tx) * (1 + r.g() * jeu * 0.5 + (r.u() < 0.06 ? jeu * 3 : 0)) || 1; if (!(p > i)) p = i + 1; } return y; }
// Des bulles dans du mou : chacune monte en éclatant.
export function bulles(d, combien, [f1, f2], r, env = null) { const n = N(d), y = new Float64Array(n); for (let k = 0; k < combien; k++) { const t = env ? env(r.u()) * d : r.u() * d * 0.85, f = f1 * (f2 / f1) ** r.u(), dd = r.e(0.008, 0.05), a = r.e(0.2, 1), i0 = N(t); let p = 0; for (let i = 0; i < N(dd) && i0 + i < n; i++) { const x = i / N(dd); p += PI2 * f * (1 + x * x * 1.3) / SR; y[i0 + i] += a * Math.sin(p) * Math.exp(-x * 4.5) * Math.min(1, x * 14); } } return y; }

// --- La pièce ---
function fft(re, im, inv) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let m = 2; m <= n; m <<= 1) { const a = PI2 / m * (inv ? 1 : -1), h = m >> 1, C = new Float64Array(h), S = new Float64Array(h); for (let k = 0; k < h; k++) { C[k] = Math.cos(a * k); S[k] = Math.sin(a * k); } for (let i = 0; i < n; i += m) for (let k = 0; k < h; k++) { const u = i + k, v = u + h, x = re[v] * C[k] - im[v] * S[k], z = re[v] * S[k] + im[v] * C[k]; re[v] = re[u] - x; im[v] = im[u] - z; re[u] += x; im[u] += z; } }
  if (inv) for (let i = 0; i < n; i++) re[i] /= n;
}
export function convolue(x, h) { let m = 1; while (m < x.length + h.length) m <<= 1; const a = new Float64Array(m), b = new Float64Array(m), c = new Float64Array(m), d = new Float64Array(m); a.set(x); c.set(h); fft(a, b); fft(c, d); for (let i = 0; i < m; i++) { const u = a[i] * c[i] - b[i] * d[i]; b[i] = a[i] * d[i] + b[i] * c[i]; a[i] = u; } fft(a, b, true); return a.slice(0, x.length + h.length - 1); }
// Coursive d'acier, soute, casque… : premiers renvois des parois, puis la traîne dont l'aigu s'éteint d'abord.
export function salle(x, { rt = 0.6, part = 0.25, clair = 5200, murs = [0.007, 0.011, 0.019, 0.031], r = alea(11) }) {
  const n = N(rt), h = new Float64Array(n), w = blanc(rt, r); let lp = 0; for (let i = 0; i < n; i++) { const t = i / SR, fc = clair * Math.exp(-2.2 * t / rt) + 250, g = 1 - Math.exp(-PI2 * fc / SR); lp += g * (w[i] - lp); h[i] = t < 0.012 ? 0 : lp * Math.exp(-6.9 * t / rt); }
  murs.forEach((t, k) => { const i = N(t); if (i < n) h[i] += 0.55 * 0.75 ** k * (k % 2 ? -1 : 1); }); let s = 0; for (const v of h) s += v * v; const y = convolue(x, fois(h, 1 / Math.sqrt(s))), c = crete(x) / crete(y), o = new Float64Array(y.length); for (let i = 0; i < o.length; i++) o[i] = (i < x.length ? x[i] : 0) * (1 - part * 0.35) + y[i] * c * part; return o;
}
// Une détonation : l'onde part en un dixième de milliseconde, creuse, et l'air brûlé la suit.
export function detonation({ d = 0.35, onde = 0.0011, air = 0.05, clair = 7000, grave = 62, r }) {
  const o = new Float64Array(N(d)), m = onde * SR; for (let i = 0; i < o.length; i++) { const x = i / m; if (x > 12) break; o[i] = (1 - x) * Math.exp(-x * 1.1); }
  const gaz = fois(bas(rose(d, r), courbe(d, [[0, clair], [air * 1.6, clair * 0.22], [d, 300]])), chute(d, air * 2.6, 0.0004)), coup = fois(sinus(d, courbe(d, [[0, grave * 3.4], [0.03, grave * 1.25], [d, grave]])), chute(d, 0.17, 0.0012));
  const crac = fois(haut(blanc(Math.min(d, 0.12), r), clair * 0.28), chute(Math.min(d, 0.12), air * 0.9, 0.0002)); // ce qui passe dans n'importe quel haut-parleur
  return mele([[o, -2], [gaz, 1], [crac, -5], [coup, -8]]);
}

// Trop de grave, c'est un son sourd sur la plupart des enceintes : on en retire jusqu'à la part voulue, sans toucher au reste.
export function plateau(x, f, db) { const A = 10 ** (db / 40), w = PI2 * f / SR, c = Math.cos(w), al = Math.sin(w) / 2 * Math.SQRT2, k = 2 * Math.sqrt(A) * al, a0 = A + 1 + (A - 1) * c + k, b0 = A * (A + 1 - (A - 1) * c + k) / a0, b1 = 2 * A * (A - 1 - (A + 1) * c) / a0, b2 = A * (A + 1 - (A - 1) * c - k) / a0, a1 = -2 * (A - 1 + (A + 1) * c) / a0, a2 = (A + 1 + (A - 1) * c - k) / a0, y = new Float64Array(x.length); let p = 0, q = 0; for (let i = 0; i < x.length; i++) { const v = b0 * x[i] + p; p = b1 * x[i] - a1 * v + q; q = b2 * x[i] - a2 * v; y[i] = v; } return y; }
export function equilibre(x, part) { let y = x; for (let db = -3; db >= -27 && mesure(y).grave > part; db -= 3) y = plateau(x, 190, db); return y; }

// Dernière main : rien sous 25 Hz, bords propres, queue muette retirée.
export function finir(x, { pic = 0.8, bas: b = 28, haut: h = 15000, seuil = 0.0016, grave = 0.5 } = {}) {
  let y = equilibre(haut(haut(x, b), b * 0.7), grave); if (h < 15000) y = bas(y, h); y = niveau(y, pic); let fin = y.length; while (fin > 200 && Math.abs(y[fin - 1]) < seuil) fin--; y = y.slice(0, Math.min(y.length, fin + N(0.01)));
  const f = Math.min(y.length >> 2, N(0.025)), a = Math.min(y.length >> 3, 24); for (let i = 0; i < f; i++) y[y.length - 1 - i] *= i / f; for (let i = 0; i < a; i++) y[i] *= i / a; return y;
}
// Boucle sans couture : la fin se fond dans le début, à force égale.
export function boucler(x, d, fondu = 0.8) { const n = N(d), f = Math.min(N(fondu), x.length - n), y = Float64Array.from(x.slice(0, n)); for (let i = 0; i < f; i++) { const u = i / f * Math.PI / 2; y[i] = x[i] * Math.sin(u) + x[n + i] * Math.cos(u); } return y; }

// --- Mesures : ce que l'oreille reproche, en chiffres ---
export function mesure(x) {
  let m = 1; while (m < Math.min(x.length, 65536)) m <<= 1; const re = new Float64Array(m), im = new Float64Array(m); for (let i = 0; i < m; i++) re[i] = (x[i] || 0) * (0.5 - 0.5 * Math.cos(PI2 * i / m)); fft(re, im); let s = 0, c = 0, g = 0, a = 0; for (let i = 1; i < m / 2; i++) { const p = re[i] ** 2 + im[i] ** 2, f = i * SR / m; s += p; c += p * f; if (f < 150) g += p; if (f > 4000) a += p; }
  // Rugosité : la part des battements de l'enveloppe entre 18 et 70 Hz (le grondement de fauve).
  const e = bas(Float64Array.from(x, Math.abs), 150), pas = 44, v = []; for (let i = 0; i < e.length; i += pas) v.push(e[i]); const moy = v.reduce((p, q) => p + q, 0) / v.length; let M = 1; while (M < v.length) M <<= 1; const A = new Float64Array(M), B = new Float64Array(M); v.forEach((q, i) => { A[i] = q - moy; }); fft(A, B); let rug = 0; for (let i = 1; i < M / 2; i++) { const f = i * (SR / pas) / M; if (f > 18 && f < 70) rug += A[i] ** 2 + B[i] ** 2; }
  return { duree: +(x.length / SR).toFixed(2), crete: +(20 * Math.log10(crete(x) / force(x))).toFixed(1), centre: Math.round(c / s), grave: +(g / s).toFixed(2), aigu: +(a / s).toFixed(3), rugueux: +(Math.sqrt(2 * rug) / M / (moy || 1) * Math.sqrt(M / v.length)).toFixed(3) };
}

// --- Rangement : 4 bits par échantillon (ADPCM), lu par src/sonsBanque.js ; aucun décodeur du navigateur, donc aucun décalage ---
export const PAS = (() => { const l = []; let v = 7; while (v < 32767) { l.push(Math.floor(v)); v = Math.max(v + 1, v * 1.1); } l.push(32767); return l; })();
export const SAUTS = [-1, -1, -1, -1, 2, 4, 6, 8];
export function reechantillonne(x, sr) { if (sr === SR) return x; let y = bas(bas(x, sr * 0.44, 0.54), sr * 0.44, 1.31); const n = Math.floor(y.length * sr / SR), o = new Float64Array(n); for (let i = 0; i < n; i++) { const p = i * SR / sr, k = Math.floor(p), u = p - k, a = y[k - 1] || 0, b = y[k] || 0, c = y[k + 1] || 0, d = y[k + 2] || 0; o[i] = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); } return o; }
export function serrer(x) { const o = new Uint8Array(x.length + 1 >> 1); let p = 0, k = 0; for (let i = 0; i < x.length; i++) { const v = Math.round(borne(x[i], -1, 1) * 32767), pas = PAS[k]; let e = v - p, c = 0; if (e < 0) { c = 8; e = -e; } let q = pas >> 3; if (e >= pas) { c |= 4; e -= pas; q += pas; } if (e >= pas >> 1) { c |= 2; e -= pas >> 1; q += pas >> 1; } if (e >= pas >> 2) { c |= 1; q += pas >> 2; } p = borne(p + (c & 8 ? -q : q), -32768, 32767); k = borne(k + SAUTS[c & 7], 0, PAS.length - 1); o[i >> 1] |= i & 1 ? c << 4 : c; } return o; }
