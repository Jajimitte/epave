# Épave

Exploration spatiale sombre, jouable dans le navigateur (téléphone et PC).

**Jouer : https://jajimitte.github.io/epave/**

- Conception validée : [DESIGN.md](DESIGN.md) (à lire avant toute étape).
- Code : HTML, CSS et JavaScript (modules ES), sans étape de build ; la scène d'exploration utilise Three.js 0.160.0 (CDN, importmap). `index.html`, `css/`, `src/` (code), `data/` (chiffres et textes, modifiables sans toucher au code).
- Essai local : `node tests/serveur.mjs` puis ouvrir http://localhost:8765/
- Tests automatiques (Playwright) : `node tests/e1.mjs captures` (titre, Phare, options, sauvegarde), `node tests/e2.mjs captures` (galaxies, expédition, fluidité), `node tests/e2b.mjs captures` (zone morte, radar, zoom, soute, commandes, migration) `node tests/e2c.mjs captures` (galaxies immenses, distorsion, fin de galaxie, brouillard en morceaux, migration d'E2b) `node tests/e2d.mjs captures` (scène 3D, console, vol au clic, clavier, joystick, zoom, sorties, zone morte, qualité graphique, WebGL absent, mesures de temps par image) et `node tests/e2e.mjs captures` (boost au clavier et au doigt, distorsion sur F, migration des touches d'E2d, compteur d'images par seconde, baisse automatique, changement de qualité, reprise d'une expédition, version, captures) `node tests/e2f.mjs captures` (nouveau vaisseau, tir sur les astéroïdes, minerai, tir au doigt) et `node tests/e4.mjs captures` (combat en temps réel : tir automatique, armes, laser minier, bouclier, nids, Sentinelles, fuite au boost, chute, rechargement en combat, migration, mesure avec 30 ennemis) et `node tests/e3.mjs captures` (sauts par les trois sorties, coût et refus, arrivée exacte, gardien et balise, Source, bilan, Cartographie et départ d'une balise, rechargement après un saut, clics frénétiques, migration, i/s pendant le saut) et `node tests/e7a.mjs captures` (Chantier, armement, préparation de l'expédition, hangar 3D, effets en expédition, migration). Mesures de fluidité : `node tests/perf.mjs etiquette [--detail]`.
- Version affichée : `version.json` (une seule ligne à changer à chaque étape).
- Les essais lancent Chromium avec un WebGL logiciel (SwiftShader). Si cdn.jsdelivr.net est injoignable, `EPAVE_THREE=/chemin/vers/three` (dossier du paquet three@0.160.0) sert Three.js en local pendant les essais.
