// La finesse automatique (src/fluidite.js, creerReglage) sur des ordinateurs simulés, écran à 60 images.
// node tests/fluidite.mjs
import { creerReglage } from '../src/fluidite.js';
let echecs = 0; const ok = (c, m) => { console.log(`${c ? 'OK  ' : 'ÉCHEC'} ${m}`); if (!c) echecs++; };
const CRANS = [1.5, 1.3, 1.1, 0.95, 0.8, 0.65];
// travail : ce que coûte une image à pleine finesse (ms) ; pixels : la part qui dépend de la finesse ;
// ecran : durée d'une image de l'écran ; à-coups : une image sur n est en retard, quoi qu'on fasse.
function jouer({ travail, pixels, densite = 1, ecran = 1000 / 60, coups = 0, secondes = 60, cran = 0, bloque = 0 }) {
  const r = creerReglage({ crans: CRANS, cran, densite: () => densite }), fin = (c) => Math.min(densite, CRANS[c]); let t = 0, i = 0, reste = 0, change = 0, dernier = 0;
  while (t < secondes * 1000) {
    i++; const w = travail * (1 - pixels + pixels * (fin(r.cran) / fin(0)) ** 2);
    // L'écran n'affiche qu'à ses propres instants : le retard s'accumule, puis une image saute.
    reste += w - ecran; let ms = ecran; if (reste > 0) { const k = Math.ceil(reste / ecran - 1e-9); if (reste >= ecran * 0.999 || w > 2 * ecran) { ms += k * ecran; reste -= k * ecran; } } else reste = 0;
    if (coups && i % coups === 0) ms += ecran; if (bloque && i === 200) ms = bloque;
    t += ms; if (r.image(ms) != null) { change++; dernier = t; }
  }
  return { cran: r.cran, fin: fin(r.cran), ips: r.ips, retards: r.retards, change, dernier };
}
const dire = (x) => `${x.ips.toFixed(0)} i/s, finesse ${Math.round(x.fin * 100)} %, ${(x.retards * 100).toFixed(0)} % en retard`;
for (const pixels of [0.4, 0.6, 0.8]) { const x = jouer({ travail: 1000 / 55, pixels }); ok(x.ips > 59 && x.retards < 0.03, `55 i/s, ${pixels * 100} % du travail dans les pixels : on arrive à 60 (${dire(x)})`); }
{ const x = jouer({ travail: 1000 / 58.5, pixels: 0.6 }); ok(x.retards < 0.03, `58 i/s avec des accrocs : on les enlève (${dire(x)})`); }
{ const x = jouer({ travail: 12, pixels: 0.6 }); ok(x.cran === 0 && !x.change, `à l'aise : pleine finesse (${dire(x)})`); }
{ const x = jouer({ travail: 5, pixels: 0.6, ecran: 1000 / 144 }); ok(x.cran === 0 && !x.change, `écran à 144 images : rien ne baisse (${dire(x)})`); }
{ const x = jouer({ travail: 10, pixels: 0.6, ecran: 1000 / 30 }); ok(x.cran === 0 && x.dernier < 15000, `écran à 30 images : la netteté est rendue, et on n'y touche plus (${dire(x)}, réglé en ${(x.dernier / 1000).toFixed(0)} s)`); }
{ const x = jouer({ travail: 1000 / 45, pixels: 0.05 }); ok(x.cran === 0 && x.dernier < 15000, `c'est le processeur qui peine : inutile de flouter (${dire(x)})`); }
{ const x = jouer({ travail: 60, pixels: 0.9, densite: 1.5 }); ok(x.cran === CRANS.length - 1, `très lent : au plus léger (${dire(x)})`); }
{ const x = jouer({ travail: 12, pixels: 0.6, bloque: 900 }); ok(x.cran === 0 && x.change <= 2, `un seul long blocage ne floute pas pour toujours (${dire(x)}, ${x.change} changement)`); }
{ const x = jouer({ travail: 12, pixels: 0.6, coups: 12 }); ok(x.cran === 0, `des accrocs qui ne viennent pas de l'image : netteté rendue (${dire(x)})`); }
process.exit(echecs ? 1 : 0);
