# Relecture critique de la vague 3 (EC, EG, ES)

Relecture à froid des trois fusions dans `main` :

- EC, chapitre d'expédition : PR #28, fusion `0068cad` ;
- ES, sons : PR #30, fusion `1b19777` ;
- EG, graphismes : PR #29, fusion `dc2a505`.

Méthode : lecture de DESIGN.md, puis des diffs de chaque fusion (`git diff <fusion>^1 <fusion>`) et du code qui les entoure. Aucun fichier du jeu ni des tests n'a été modifié. Les numéros de ligne renvoient à `main` au commit `dc2a505`.

Les points marqués **vérifié** ont été suivis dans le code, du déclencheur jusqu'à l'effet. Ceux marqués **hypothèse** reposent sur un comportement des navigateurs que je n'ai pas pu essayer ici. Ils sont regroupés à la fin.

Une vérification a été faite en plus, avec un script Node lancé hors du dépôt : `genererGalaxie` a tourné sur les 22 galaxies des secteurs. Les **52 objectifs sont tous posés, une fois chacun**. Le repli `if (!cand.length) return;` de `src/secteurs.js:113` ne se déclenche donc pour aucune galaxie actuelle.

---

## BLOQUANT

Aucun point bloquant vérifié. Je n'ai trouvé :

- aucun blocage de progression du chapitre : tous les objectifs sont posés, les indices disponibles dépassent ceux demandés dans chaque secteur, et les verrous se lèvent ;
- aucune migration qui perd des données ;
- aucune fuite de mémoire d'un écran à l'autre : le rendu de l'expédition et celui de l'abordage sont créés une fois puis réutilisés.

---

## IMPORTANT

### I1. Les bruitages joués pendant la sourdine sont rejoués tous ensemble au retour du son (vérifié)

**Où**

- `src/sons.js:440-482`. `jouer()` ne regarde que `libere`, le nom et le volume (`:442`) ; jamais l'état du contexte.
- `src/audio.js:124`. Son coupé (N ou M), volume général à 0 ou onglet caché : le contexte est suspendu par `ctx.suspend()`.

**Problème.** Quand le contexte est suspendu, `ctx.currentTime` ne bouge plus. Le jeu continue pourtant d'appeler `jouerSon` : le son coupé ne met pas l'expédition en pause. Le premier appel de chaque son crée une source avec `src.start(t)` sur ce temps figé. Les appels suivants sont sautés, parce que `t - d.t` vaut 0, ce qui est inférieur à `ecart` (`:445`). On a donc une source en attente par nom de son. Elles partent toutes au même instant quand `ctx.resume()` est appelé (`audio.js:125`).

**Scénario**

1. En plein combat, le joueur appuie sur N.
2. Pendant 30 s, il tire, des ennemis explosent, le bouclier tombe, un nid lance une vague.
3. Il appuie de nouveau sur N.
4. Résultat : `canon`, `explosion`, `impact-coque`, `bouclier-tombe`, `nid-vague`, `morsure`, etc. partent ensemble, jusqu'à une quarantaine de sons. Le fondu de retour ne dure que `MIXAGE.coupure` = 0,15 s : on entend une rafale.

Même effet, en plus petit, quand on revient sur un onglet laissé caché. Les sons d'ambiance `station-tic`, `grincement` et `goutte` continuent d'être demandés par le `setInterval` de `src/sonsJeu.js:164`.

**Correctif proposé.** Dans `jouerSon` (`src/sons.js:645`), ne rien jouer tant que `audio.contexte.state !== 'running'`, ou si `audio.general.gain.value` est quasi nul. Ajouter le cas « N, jeu, N » à `tests/es.mjs`, en comptant `sons.etat().voix` juste après la reprise.

### I2. Les trois sons du chapitre n'existent pas : indice, révélation du gardien et faisceau sont muets (vérifié)

**Où.** `src/chapitreExpedition.js:70` (`jouer('indice')`), `:75` (`jouer('revelation')`) et `:256` (`jouer('faisceau')`).

**Problème.** `data/sons.js` ne définit aucun son `indice`, `revelation` ou `faisceau` (voir la liste `SONS`, lignes 20 à 73). `jouer()` renvoie donc `null` sans rien dire (`src/sons.js:442` : `!D`). EC a été écrit avant ES et appelait des noms que ES devait fournir ; ES ne les a pas ajoutés. Les moments les plus marquants de la progression sont silencieux, alors qu'un simple clic sur un bouton fait un son.

**Scénario.** On termine un objectif : l'annonce « Indice n/6 » s'affiche sans aucun son. Même chose au 6e indice (gardien localisé) et quand le gardien tombe (secteur repris).

**Correctif proposé.**

- Ajouter les trois sons dans `data/sons.js` et leur recette dans `R` (`src/sons.js:135`), sur le bus `interface` ou `effets`.
- Ajouter un essai qui vérifie que chaque nom passé à `jouerSon` ou `jouer` dans `src/` existe dans `SONS` (simple `grep` dans les essais).

### I3. L'indice du nid-mère arrive 4,5 s après la victoire, en dehors de la sauvegarde (vérifié)

**Où**

- `src/chapitreExpedition.js:248` : `setTimeout(() => atteindre(b.p.objectif), 4500)` ;
- `src/expedition.js:2019` (`ex = null` à la sortie de l'écran) ;
- `src/expedition.js:592` (`ex.cargaison[id]`).

**Problème.** La victoire sur le nid-mère est enregistrée tout de suite : le nid est mort, le noyau est versé, `aSauver` passe à vrai. L'objectif, lui, n'est compté que 4,5 s plus tard. Deux conséquences :

- **(a) Fermeture ou rechargement de la page dans ces 4,5 s.** `pagehide` enregistre le nid-mère mort, mais l'objectif n'est pas fait. Le nid-mère ne réapparaît pas dans cette expédition, donc l'indice et la récompense sont impossibles à obtenir avant la prochaine expédition. Une nouvelle expédition remet le combat à zéro : `nouvelleExpedition` (`src/expedition.js:145`) ne recopie pas `combat`.
- **(b) Retour au Phare dans ces 4,5 s.** `sortir()` met `ex` à `null`. Le minuteur lance quand même `atteindre`, puis `completer`, ce qui compte bien l'indice. Mais `verser` appelle ensuite `api.ajouterCargaison`, qui plante (`TypeError` sur `ex.cargaison`, `src/expedition.js:592`). La récompense est perdue, une erreur s'affiche dans la console, et le `partie.sauverMaintenant()` d'`atteindre` n'est jamais exécuté.

**Scénario.** Le joueur abat le nid-mère d'Orra Brisée, puis appuie sur F5 (ou ferme l'onglet) une seconde plus tard. Au rechargement, l'objectif « Le nid-mère d'Orra » n'est pas fait et le nid-mère a disparu.

**Correctif proposé.**

- Compter l'objectif tout de suite, dans `bossVaincu`, et ne retarder que l'annonce.
- Dans `verser`, ne rien faire si `hote.expedition()` est nul ou n'est plus `partie.etat.expedition`.

### I4. Une sauvegarde d'une version plus récente est traitée comme « illisible », et l'écran titre propose de l'écraser en un clic (vérifié dans le code, déclencheur réaliste)

**Où**

- `src/sauvegarde.js:182` (`throw` si `v > VERSION_SAUVEGARDE`) ;
- `src/sauvegarde.js:290-298` (`lire()` avale l'erreur et renvoie `null`) ;
- `src/sauvegarde.js:486-490` (`etatStockage()` répond alors `'illisible'`) ;
- `src/titre.js:110-112` (`proposerRestauration`) ;
- `src/sauvegardeOptions.js:139` (le focus est mis sur « Restaurer » de la copie la plus récente : Entrée suffit).

**Problème.** Pour la fenêtre de restauration d'EC, « abîmée » et « venant d'une version plus récente » sont le même cas. Restaurer une copie réécrit `epave.partie` avec une partie plus ancienne.

**Scénario**

1. Une prochaine étape fait passer la sauvegarde en version 15.
2. Le joueur a encore un onglet ouvert sur l'ancienne version, ou un navigateur qui sert l'ancien `version.json` en cache.
3. Il revient à l'écran titre de cet onglet.
4. La fenêtre « sauvegarde illisible » s'ouvre, et il appuie sur Entrée.
5. La partie en version 15 est remplacée par la dernière copie de secours en version 14. Tout ce qui a été joué depuis cette copie est perdu.

**Correctif proposé.**

- Faire renvoyer à `lire()` ou `etatStockage()` un état distinct (`'plus-recente'`).
- Dans ce cas, afficher « rechargez la page » au lieu de proposer une restauration.

---

## MINEUR

### M1. Des tableaux sont créés à chaque image dans les traînées des moteurs (vérifié)

**Où.** `src/effets3d.js:253` : `for (const j of [b, b + 1]) { ... }`.

**Problème.** Cette boucle crée un petit tableau pour chaque point de traînée vide (4 moteurs × 28 points), à chaque image. C'est le cas le plus courant : vaisseau à l'arrêt, ou distorsion engagée. Cela fait jusqu'à 112 tableaux par image, soit environ 6 700 par seconde à 60 images/s. DESIGN.md (Technique) promet « rien de créé à chaque image ».

**Scénario.** Vaisseau immobile en exploration : le ramasse-miettes travaille sans arrêt pour rien.

**Correctif proposé.** Écrire les deux affectations à la main, pour `b` puis `b + 1`, ou faire une petite boucle `for (let j = b; j <= b + 1; j++)`.

### M2. `rendu3d.detruire()` n'est jamais appelé, et il est incomplet (vérifié, sans effet aujourd'hui)

**Où.** `src/rendu3d.js:1663-1670`, et `src/effets3d.js`, qui n'a pas de `dispose`.

**Problème.** Aucun appel de `rendu.detruire()` n'existe : le rendu est créé une fois (`src/expedition.js:1787-1805`) et gardé jusqu'au bout. Ce n'est donc **pas** une fuite aujourd'hui. En revanche, si quelqu'un l'appelle un jour, les ressources d'EG ne seront pas libérées :

- les 5 réserves d'effets, leurs `ShaderMaterial`, la géométrie des traînées ;
- les textures de roche `texRoche` (`:270-289`) ;
- `sceneEnv` et sa sphère (`:343-356`).

**Correctif proposé.** Soit supprimer `detruire()` (code mort), soit le compléter avec `fx.liberer()` et un `dispose` sur `texRoche`, `geoRocher` et `sceneEnv`.

### M3. Restes de l'ancien système et code mort (vérifié)

- `src/chapitreExpedition.js:39-43` : import dynamique de `sons.js`, protégé par la lecture de l'importmap (« n'existe peut-être pas encore »). Depuis ES, `src/main.js:6` importe `sons.js` directement. Un `import { jouerSon } from './sons.js'` suffirait.
- `src/chapitreExpedition.js:281` (`texteType`) et `src/secteurs.js:54` (`nombreSecteurs`) : exportés, jamais utilisés.
- `src/sauvegarde.js:225-226` : le champ `depart` (balise de départ) est toujours validé et enregistré. Or DESIGN.md dit que « le choix d'une balise de départ [est] retiré ». `profondeurDepart` ne sert plus que pour les essais (`src/main.js`, branche `graine !== null`).
- `src/preparation.js:120` : `lieuDepart(etat).nom // EC : galaxie de départ du secteur;` — le point-virgule est tombé dans le commentaire. Le code marche grâce à l'insertion automatique, mais c'est une faute de frappe.

**Correctif proposé.** Supprimer ce code, ou le noter dans DESIGN.md s'il est gardé exprès (par exemple `depart` pour revenir en arrière).

### M4. Le texte ne dit pas la même chose que le code (vérifié)

- **Durée de l'effacement d'une voix.** DESIGN.md (« Bruitages et mixage ») dit « la plus ancienne s'efface en 10 ms ». Le commentaire de `src/sons.js:451` dit 30 ms. Le code fait `setTargetAtTime(0, t, 0.01)` (constante de 10 ms, soit 99 % en environ 46 ms) puis `stop(t + 0.08)`. Il faut choisir un chiffre et l'écrire aux deux endroits.
- **Contenu de `annonce`.** `src/secteurs.js:13` annonce `annonce: { record, balises, gardiens }`, mais `migrerSecteurs` (`:170`) et `validerSecteurs` (`:144-146`) utilisent `{ record, gardiens, visites }`.
- **Ralenti et mouvements réduits.** DESIGN.md ne dit pas qu'avec `prefers-reduced-motion`, le ralenti des moments forts est supprimé (`src/expedition.js:1682`), tout comme le flash et la secousse. C'est un bon choix, à écrire dans la charte.

### M5. Trous dans la couverture des essais (vérifié)

- **Pose des objectifs.** Aucun essai ne vérifie que les 52 objectifs des 22 galaxies sont posés : `tests/ec.mjs` ne joue que le chapitre 1. Un essai Node de quelques lignes suffit (`genererGalaxie(L.graine)` pour chaque lieu, un point `p.objectif === o.id` par objectif). Je l'ai lancé : tout passe aujourd'hui. Il protégerait des réglages futurs de `data/galaxies.js` ou de `CHAPITRES.placement`.
- **Migration 13 (v13 → v14).** `tests/ec.mjs:418-432` fabrique une sauvegarde v13 à partir d'une partie neuve en v14, à laquelle on retire `secteurs`. Ce n'est pas une vraie v13 :
  - pas d'expédition en cours dans une galaxie d'avant EC ;
  - pas de champ `baie` avec des signaux (qui révèlent `s2y`) ;
  - pas de partie v11 ou v12 qui enchaîne les migrations 11, 12 et 13 avec des greffes en cours.

  `tests/audit.mjs` part d'une v4. Il manque une sauvegarde v11 ou v12 « réaliste » gardée en fixture.
- **Situations non essayées.** Aucun essai pour :
  - le son coupé puis rétabli (voir I1) ;
  - les noms de sons inconnus (voir I2) ;
  - le nid-mère abattu suivi d'un rechargement (voir I3) ;
  - une sauvegarde de version plus récente (voir I4).
- **Mémoire de la carte graphique.** Aucun essai d'EG ne mesure `renderer.info.memory` (géométries, textures) sur plusieurs expéditions et abordages. C'est inutile aujourd'hui grâce à la réutilisation du rendu (M2), mais ce serait le garde-fou si cela change.

---

## Hypothèses (non vérifiées sur appareil)

### H1. Au téléphone, le premier toucher ne démarre pas le son (classement : MINEUR, puisque le téléphone n'est plus suivi)

**Où.** `src/audio.js:136-137` : le contexte audio est créé sur `pointerdown` et `keydown`.

**Problème supposé.** Selon la spécification HTML, un `pointerdown` au doigt (`pointerType` différent de `"mouse"`) n'active pas la page : c'est `pointerup` ou `touchend` qui le fait. Au premier toucher, l'`AudioContext` serait donc créé suspendu, et `resume()` (`:125`) refusé. Sur Chrome Android, le son devrait démarrer au deuxième toucher, l'activation étant alors acquise. Sur Safari iOS, il pourrait ne jamais démarrer si chaque `resume()` arrive sur un `pointerdown`.

**À vérifier sur un vrai téléphone.**

**Correctif proposé.** Ajouter `pointerup` (ou `touchend`) à la liste des gestes. Le gestionnaire reprend déjà un contexte suspendu.

### H2. `resume()` rejeté provoque une erreur non traitée

**Où.** `src/audio.js:58` et `:125`.

**Problème supposé.** `ctx.resume?.()` renvoie une promesse qui n'est jamais attrapée. Sur un navigateur qui la rejette (pas d'activation, Safari en état `interrupted`), une erreur « Unhandled promise rejection » apparaîtrait dans la console.

**Correctif proposé.** `ctx.resume?.().catch(() => {})`.
