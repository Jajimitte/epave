# Relecture critique de la vague 3 (EC, EG, ES), seconde lecture à froid

Relecteur extérieur : je n'ai pas participé au développement. Lecture seule : aucun fichier du jeu ni des essais n'a été modifié.

**Périmètre.** Fusions dans `main` : EC (PR Jajimitte/epave#28, `0068cad`), ES (PR Jajimitte/epave#30, `1b19777`) et EG (PR Jajimitte/epave#29, `dc2a505`). Lu : DESIGN.md, les diffs de ces trois fusions, puis le code autour (sauvegarde, crises, expédition, rendu).

**État de `main`.** `main` est à `c0c6722` (fusion de la PR Jajimitte/epave#31, une première relecture). Depuis, aucun commit n'a touché au code. Les points de cette première relecture sont donc toujours valables. Ce fichier la remplace. Il reprend ces points quand je les ai vérifiés moi-même et ajoute six points nouveaux, marqués **[nouveau]**.

**Suite (22 décembre, branche `correction-revue-vague3`).** Corrigés : I1 à I6, M1, M2, M3 et M5. Le sacrifice de l'IA parasite (I2) coûte désormais la moitié des données, au lieu d'une balise. M4 et M6 restent ouverts. Essai sans navigateur : `node tests/revue-vague3.mjs`.

**Comment lire les preuves.**
- **Vérifié (exécuté)** : je l'ai reproduit avec Node sur le code de `main`.
- **Vérifié (lecture)** : je l'ai suivi dans le code, ligne par ligne, sans le lancer dans un navigateur.
- **Hypothèse** : c'est plausible, mais non prouvé. Ces points sont regroupés à la fin.

Les numéros de ligne sont ceux de `main` à `c0c6722`.

DESIGN.md (« Technique ») dit que seul le PC est suivi. Les points propres au téléphone sont donc rangés dans les hypothèses, sans priorité.

---

## BLOQUANT

**Aucun point bloquant vérifié.** Je n'ai trouvé aucun blocage définitif de la progression :
- « Rentrer au Phare » est toujours possible.
- Les sorties verrouillées disent pourquoi.
- Un indice perdu (I1) se regagne à l'expédition suivante.
- Le secteur mal ouvert par la migration (I4) se répare en abattant de nouveau le gardien 1.

Les 52 objectifs sont posés sur un point : la première relecture l'a vérifié et je n'ai rien trouvé qui le contredise dans `marquerObjectifs` (`src/secteurs.js:93-126`).

---

## IMPORTANT

### I1. L'indice du nid-mère est compté 4,5 s après la victoire, en dehors de toute sauvegarde (vérifié, lecture)

**Où.**
- `src/chapitreExpedition.js:248` : `setTimeout(() => atteindre(b.p.objectif), 4500)`.
- `src/expedition.js:1577-1591` : la victoire est enregistrée tout de suite (`aSauver`, `sauverMaintenant`).
- `src/chapitreExpedition.js:52-58` : `verser` appelle ensuite `hote.api.ajouterCargaison`.
- `src/expedition.js:579-593` : cette fonction lit `ex.carburant` et `ex.cargaison`.
- `src/expedition.js:1926-1931` puis `:2019` : `sortir()` appelle `fermerExpedition()`, qui remet `ex` à `null`.

**Problème.** Le nid-mère mort est enregistré tout de suite, mais l'objectif n'est compté que 4,5 s plus tard, par un minuteur que rien ne protège.

**Scénarios.**
- **(a) La page se ferme ou se recharge dans ces 4,5 s.** Le nid-mère est enregistré mort (`pagehide` sauvegarde), mais l'objectif n'est pas fait. Il ne réapparaît pas avant la prochaine expédition. L'indice n'est perdu que pour cette expédition.
- **(b) Le joueur rentre au Phare dans ces 4,5 s.** `atteindre` compte bien l'indice (`completer`). Ensuite, `verser` → `ajouterCargaison` lève une `TypeError`, car `ex` vaut `null`. La récompense est perdue, une erreur s'affiche dans la console, et ni l'annonce ni `sauverMaintenant` ne s'exécutent.

**Correctif proposé.** Compter l'objectif (`completer` et `verser`) tout de suite, dans `bossVaincu`, et ne retarder que l'annonce. Ajouter aussi une garde `if (!partie.etat?.expedition) return` dans `verser`.

### I2. Le sacrifice de l'« IA parasite » ne coûte plus rien depuis EC [nouveau] (vérifié, lecture)

**Où.**
- `data/crises.js:165-167` : « Remettre le Phare à zéro. L'IA disparaîtra, avec la balise la plus profonde que vous aviez posée », avec `perte: { balise: true }`.
- `src/crises.js:193-196` et `:241-244` : le sacrifice retire la dernière balise de `etat.descente.balises`.

**Problème.** Depuis EC, les balises ne servent plus à rien dans le jeu. Le départ vient de `etat.secteurs.depart` (`src/main.js:47`, `src/secteurs.js:233-236`). `profondeurDepart`, qui lisait les balises, n'est plus appelé qu'avec une graine imposée, c'est-à-dire par les essais (`src/main.js:49`). La Baie lit `record`, pas les balises. Le choix « sacrifice » enlève donc quelque chose d'invisible. Le texte promet une perte qui n'arrive pas, et c'est l'option à prendre à tous les coups.

**Scénario.** Un joueur d'après EC abat le gardien du secteur 1 : la balise 5 est posée (`src/expedition.js:1582-1585`). Il subit l'IA parasite et choisit « Effacer la mémoire ». La crise est résolue, il perd la balise 5, et rien ne change : ni le départ, ni le secteur repris, ni les faisceaux.

**Correctif proposé.** Donner au sacrifice une perte du modèle des secteurs : par exemple, le départ revient à l'entrée du secteur et les visites du secteur en cours sont oubliées. Une autre solution : le remplacer par la perte `sinon` (6 données). Dans les deux cas, réécrire le texte de `data/crises.js:166`.

### I3. La crise du « Passager » se contourne : depuis l'expédition, la Cartographie change le départ [nouveau] (vérifié, lecture)

**Où.**
- `src/cartographie.js:127` : `if (!actuelle && garderModule('cartographie')) return null;`.
- L'onglet Secteur de l'expédition l'ouvre avec `actuelle: ex?.graine` (`src/expedition.js:259`), qui n'est jamais vide.
- Le bouton « Partir d'ici » s'affiche sans condition (`src/cartographie.js:204`, `:218-221`) et modifie `e.secteurs.depart`.

**Problème.** DESIGN.md (Crises) : « Passager, Cartographie inaccessible (le départ reste celui choisi) ». Avant EC, `ouvrirDescente` appelait `garderModule` dans tous les cas (`git show 0068cad^1:src/descente.js`, ligne 57). EC a ajouté l'exception `!actuelle` pour pouvoir consulter la carte en vol, mais le choix du départ y est resté.

**Scénario.** Le Passager est actif. Au Phare, le module Cartographie est refusé. Le joueur part, ouvre l'onglet « Secteur 1 · 3/6 », choisit une autre galaxie visitée, puis « Partir d'ici ». Le prochain départ a changé malgré la crise.

**Correctif proposé.** Quand `actuelle` est donné et que `bloque('module:cartographie')` est vrai, afficher la carte en lecture seule : pas de bouton « Partir d'ici », mais la raison du blocage.

### I4. La migration 13 → 14 ouvre des secteurs dans le désordre, et `validerSecteurs` accepte cet état impossible [nouveau] (vérifié, exécuté)

**Où.**
- `src/secteurs.js:159` : un secteur est libéré si sa balise de gardien est présente, sans regarder les secteurs d'avant.
- `src/secteurs.js:175` : un secteur est ouvert dès que le précédent est libéré.
- `src/secteurs.js:142` : `validerSecteurs` garde n'importe quel ensemble de gardiens.

**Problème.** Une partie d'avant EC peut avoir la balise 10 sans la balise 5. Le sacrifice de l'IA parasite retire justement la balise la plus profonde (`src/crises.js:194`), et les sauts permettent de passer la profondeur 5 sans abattre son gardien. La migration produit alors un secteur 2 libéré mais fermé, et un secteur 3 ouvert.

**Preuve.** Avec Node, sur `main` : `migrerSecteurs({ record: 12, balises: [10] })` donne :
- `gardiens: [2]` et `faisceaux: [2]` ;
- `depart: 's3a'` ;
- `ouvert(2) = false`, `ouvert(3) = true` ;
- départs possibles : `s1a, s1b, s1c, s1g, s3a, s3b`.

**Scénario.**
1. Avant EC : gardien 5 abattu, puis sacrifice (la balise 5 est perdue), puis gardien 10 abattu (balises `[10]`).
2. Mise à jour vers EC.
3. Le message de migration annonce « Le Cimetière de Vesper » repris, mais sa Cartographie montre le secteur 2 fermé. Le départ proposé est au secteur 3, et le secteur 1 reste « en cours » avec son gardien vivant.

**Correctif proposé.**
- Dans `migrerSecteurs` : une balise de gardien N (ou un record supérieur ou égal à N) libère aussi tous les secteurs d'avant.
- Dans `validerSecteurs` : ne garder que des gardiens consécutifs depuis 1, ou compléter les trous.
- Ajouter ce cas à `tests/ec.mjs`, à côté de la migration « balises 5 et 10 » (`:418-451`).

### I5. Les bruitages joués son coupé partent tous ensemble quand le son revient (vérifié, lecture)

**Où.**
- `src/audio.js:124` : son coupé, le contexte est mis en pause après 0,4 s (`MIXAGE.coupure` = 0,15 s, plus 250 ms).
- `src/sons.js:440-470` : `jouer` ne regarde pas l'état du contexte.

**Problème.** Contexte en pause, `ctx.currentTime` ne bouge plus. Le premier appel de chaque son après la pause passe le test d'écart (`:445`), puisque `d.t` date d'avant la pause. Il crée alors une source avec `src.start(t)` sur ce temps figé. Les appels suivants sont sautés (écart nul). Au retour du son (`ctx.resume()`, `src/audio.js:125`), une source par nom de son déjà joué part au même instant. Une esquive peut aussi se déclencher (`:480`).

**Scénario.** En combat, le joueur appuie sur N, joue 20 s (canon, impacts, explosions, morsures, survol, clic…), puis appuie de nouveau sur N : tout éclate d'un coup.

**Correctif proposé.** Au début de `jouerSon` (`src/sons.js:645`), ne rien jouer si `audio.contexte.state !== 'running'` ou si le son est coupé. Ajouter le cas « N, jeu, N » à `tests/es.mjs`, en comptant `sons.etat().voix` juste après la reprise.

### I6. Une sauvegarde d'une version plus récente passe pour « illisible », et l'écran titre propose de l'écraser (vérifié, lecture ; déclencheur rare)

**Où.**
- `src/sauvegarde.js:182` : `migrer` lève une erreur pour une version plus récente.
- `src/sauvegarde.js:290-297` : `lire` renvoie alors `null`.
- `src/sauvegarde.js:486-490` : `etatStockage` en conclut `'illisible'`.
- `src/titre.js:110-113` : l'écran titre ouvre `proposerRestauration`.
- `restaurerCopie` (`src/sauvegarde.js:474-482`) réécrit `epave.partie`. Après cela, la partie la plus récente ne survit que dans `epave.partie.secours`, et seulement jusqu'à l'écriture suivante (30 s au plus, `ecrire`, `:319`).

**Scénario.** Deux onglets sont ouverts pendant une mise à jour du jeu. L'onglet resté sur l'ancienne version revient à l'écran titre, juge la sauvegarde « illisible » et propose de restaurer une copie. Le joueur accepte : la progression faite avec la nouvelle version est perdue. Plus rarement, un retour en arrière de `main` produit le même effet.

**Correctif proposé.** Faire la différence entre « abîmée » et « plus récente » : une erreur typée dans `migrer`, et un état `'plus-recente'` dans `etatStockage`. Dans ce cas, inviter le joueur à recharger la page au lieu de proposer une restauration.

---

## MINEUR

### M1. Les trois sons du chapitre n'existent pas (vérifié, exécuté)

`src/chapitreExpedition.js:70`, `:75` et `:256` jouent `indice`, `revelation` et `faisceau`. Or `data/sons.js` ne définit aucun de ces noms : la liste `SONS` lue avec Node compte 44 sons, sans eux. `jouer` renvoie donc `null` sans rien dire (`src/sons.js:442`). Les moments les plus forts de la progression (indice, gardien localisé, secteur repris) sont muets, alors qu'un simple survol de bouton fait un son. C'est un oubli d'intégration entre EC et ES, et aucun essai ne le voit.

**Correctif.** Ajouter les trois recettes dans `src/sons.js` et `data/sons.js`. Dans `tests/ec.mjs`, vérifier que `sons.etat().parNom.indice` augmente quand un objectif est fait.

### M2. La profondeur, censée être cachée, reste affichée après un gardien abattu [nouveau] (vérifié, lecture)

`src/expedition.js:1589` écrit toujours `TB.journalGardien` dans le journal : « Gardien abattu. Balise posée à la profondeur {n}. » Quand le gardien d'un secteur déjà repris est abattu de nouveau, `chapitreExp.bossVaincu` renvoie `null`. La victoire affiche alors `TB.gardienTexteDeja` (« La balise de la profondeur 5 était déjà posée », `src/expedition.js:1588`, `data/textesBoss.js:62-63`).

DESIGN.md dit pourtant : « Depuis EC, la profondeur n'est plus montrée au joueur ».

**Correctif.** Dans une galaxie de secteur (`chapitreExp.lieu`), utiliser des textes propres au secteur, par exemple « Le Berceau de la Ruche est de nouveau silencieux ».

### M3. Texte resté de l'ancien système [nouveau] (vérifié, lecture)

`data/crises.js:114` : « Le Passager a fait son nid dans la Cartographie : impossible de choisir une balise. » Depuis EC, on ne choisit plus de balise mais une galaxie de départ.

**Correctif.** Écrire « impossible de choisir la galaxie de départ ».

### M4. Le son est préparé même quand il est coupé [nouveau] (vérifié, lecture)

Au premier geste, `audio.demarrer()` crée le contexte sans regarder le réglage `muet` (`src/audio.js:56-92`). Ensuite, `audio.surPret` lance le calcul des 44 bruitages et des timbres de la musique (`src/sons.js:636-643`, environ 2,5 s de calcul d'après DESIGN.md). Le joueur qui a coupé le son paie ce calcul à chaque lancement. DESIGN.md promet : « son coupé, l'audio […] ne coûte rien ».

**Correctif.** Si `reglages.valeurs.muet` est vrai, attendre le premier rétablissement du son avant de créer le moteur de sons, ou au moins avant d'appeler `pret`.

### M5. Des tableaux sont créés à chaque image dans les traînées des moteurs (vérifié, lecture)

`src/effets3d.js:253` : `for (const j of [b, b + 1])` crée un petit tableau pour chaque point de traînée vide. Cela fait jusqu'à 4 × 28 = 112 tableaux par image, vaisseau à l'arrêt ou en distorsion. DESIGN.md (Technique, EG) promet « rien de créé par image ».

**Correctif.** Écrire `for (let j = b; j <= b + 1; j++)`.

### M6. `rendu3d.detruire()` est du code mort, et il est incomplet (vérifié, lecture)

Rien n'appelle `rendu.detruire()` : le rendu est créé une seule fois (`src/expedition.js:1787-1807`). Ce n'est donc **pas** une fuite aujourd'hui. J'ai aussi vérifié que les textures de galaxie (`src/rendu3d.js:1576`) et le reflet d'environnement (`:989`) sont bien libérés à chaque galaxie, et que les modèles d'objets sont en nombre fixe (`src/objets3d.js:821-825`, `epave${graine % 3}`).

En revanche, `detruire()` (`src/rendu3d.js:1663-1670`) ne libère ni les réserves d'effets d'EG (`src/effets3d.js` n'a pas de `dispose`), ni `texRoche`, ni `geoRocher`, ni `sceneEnv`, ni `texGalaxie`.

**Correctif.** Supprimer `detruire()`, ou le compléter avec un `fx.liberer()` et ces `dispose`.

### M7. Le texte ne dit pas la même chose que le code (vérifié, lecture)

- **Effacement d'une voix de bruitage.** DESIGN.md (« Bruitages et mixage ») dit « 10 ms » et le commentaire de `src/sons.js:451` dit « 30 ms ». Le code fait `setTargetAtTime(0, t, 0.01)` puis `stop(t + 0.08)`.
- **Contenu de `annonce`.** `src/secteurs.js:13` décrit `{ record, balises, gardiens }`. Le code (`:145`, `:170`) utilise `{ record, gardiens, visites }`.
- **Version de la migration.** La demande de relecture parle des « migrations 11 à 13 ». Dans le code, ce sont les clés de `MIGRATIONS` (`src/sauvegarde.js:135-138`), c'est-à-dire les passages v11 → v12 (EV), v12 → v13 (E6) et v13 → v14 (EC). DESIGN.md parle bien de « sauvegarde 14 ».

  Ces trois migrations sont exactes. La 11 et la 13 ne dépendent que de leur entrée, donc les relancer donne le même résultat. La 12 remplace les greffes de l'expédition en cours, ce qui est voulu (« une expédition en cours part sans greffe »). Seule la 13 a un défaut, décrit en I4.

### M8. Trous dans la couverture des essais (vérifié, lecture)

Aucun essai ne couvre :
- la fermeture de la page ou le retour au Phare dans les 4,5 s qui suivent le nid-mère (I1) ;
- les crises IA parasite et Passager depuis EC (I2, I3) ;
- la migration avec des balises sans la balise 5, ni une partie v13 réellement produite par E6 (`tests/ec.mjs:418-432` part d'une v14 dont on retire `secteurs`) ;
- le cycle « N, jeu, N » (I5) ;
- une sauvegarde de version 15 ou plus (I6) ;
- un lancement avec le son déjà coupé (M4) ;
- les sons du chapitre (M1) ;
- la mémoire de la carte graphique (`renderer.info.memory`) sur plusieurs expéditions et abordages.

---

## Hypothèses (non prouvées, à vérifier)

- **H1. Premier toucher sur téléphone.** Le contexte audio est créé au `pointerdown` (`src/audio.js:136-137`). Pour un toucher, ce n'est pas un geste qui autorise le son selon la règle d'autoplay : c'est `pointerup` ou `touchend` qui compte. Le contexte naîtrait donc suspendu, et le son ne partirait qu'au toucher suivant. Effet probablement limité à un premier toucher muet, sur téléphone (non suivi). Correctif possible : écouter aussi `pointerup`.
- **H2. Plusieurs onglets.** Deux onglets ouverts sur la même partie s'écrasent l'un l'autre toutes les 30 s (`src/sauvegarde.js:515-521`). Ce n'est pas propre à la vague 3, mais les copies de secours d'EC pourraient le rendre moins visible sans le corriger. Correctif possible : un verrou par `BroadcastChannel` ou par l'événement `storage`.
- **H3. Faisceaux du Phare.** `src/faisceaux.js:57-60` lit `getBoundingClientRect()` et `querySelector('dialog[open]')` à chaque image dessinée (20 par seconde). Le coût est faible, et je n'ai fait aucune mesure. Je le note seulement parce que DESIGN.md veut une interface « touchée seulement quand quelque chose change ».

---

## Ce qui a été vérifié et qui va bien

- **Migrations v4 → v14.** Elles s'enchaînent sans trou (`src/sauvegarde.js:180-191`). Les valeurs lues sont bornées par `valider` (ressources, vaisseau, expédition, secteurs). Une partie neuve a `secteurs` dès le départ (`:176`).
- **Copies de secours.** Les indices de `copies()` et de `restaurerCopie()` se correspondent (`:466-482`). Quand le stockage est plein, la copie la plus récente est gardée (`:458-462`).
- **EG.** La boucle de dessin de `rendu3d` ne crée aucun objet three.js. Les effets sont des réserves fixes, mises à jour sur place. Le ralenti, l'éclat et la secousse sont coupés quand le système demande moins d'animations (`src/expedition.js:1682`, `src/rendu3d.js:1068-1075`, `:1238`). Les modèles d'ennemis de l'abordage libèrent leurs géométries intermédiaires (`src/abordage3d.js:157-167`, `:513-517`).
- **ES.** Le contexte audio ne naît qu'au premier geste (`src/audio.js:56-62`). Les volumes sont enregistrés et bornés à 0-100 (`src/reglages.js:69-71`). Les nœuds des voix sont débranchés à la fin (`src/sons.js:474-478`), et les sons tenus le sont après leur repos (`:572-575`, `:598-601`). Les voix sont limitées par son. La touche M ne coupe pas le son pendant une saisie (`src/entree.js:137`) ni si la touche est déjà attribuée (`:148`).
