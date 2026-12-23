# Relecture critique de la vue visière et du Phare vivant (PR 36 à 40)

Relecture seule : aucun fichier du jeu ni des essais n'a été modifié.

**Périmètre.** `git diff f8c02c0..392edf1 -- src data` (PR Jajimitte/epave#36 à Jajimitte/epave#40). Les numéros de ligne sont ceux de la branche `correction-revue-vague3` à `a2b93a4`. Les points I1 à I6 de `docs/revue-vague3.md` et la purge des ennemis en réserve, déjà corrigés, ne sont pas repris. Le téléphone est hors sujet.

**Comment lire les preuves.**
- **Vérifié (exécuté)** : reproduit avec Node sur les modules de règles du jeu, sans navigateur ni 3D.
- **Vérifié (lecture)** : suivi ligne par ligne dans le code, pas lancé.
- **Hypothèse** : plausible, non prouvé. Ces points sont regroupés à la fin.

**En bref.** Aucun point bloquant, 4 importants, 11 mineurs. Aucune fuite de mémoire three.js trouvée d'une épave à l'autre. `node tests/visiere-jeu.mjs` et `node tests/revue-vague3.mjs` passent, mais aucun des deux ne couvre les points ci-dessous.

| | Point | Preuve |
|---|---|---|
| I1 | Reprise dans une salle verrouillée : plus aucune sortie dans la visière | exécuté |
| I2 | La carte annonce que la porte tient, elle cède dans le tour | exécuté |
| I3 | Les deux vues en échec : « Sortir par le sas » jette le butin | lecture |
| I4 | Contexte WebGL perdu : image noire, le jeu continue sans rien dire | lecture |

---

## BLOQUANT

**Aucun.** I1 enferme bien le joueur dans la visière, mais il demande un changement de vue en pleine épave et se contourne : recharger la page, puis Options à l'écran titre, puis vue en coupe.

---

## IMPORTANT

**Suite (22 décembre) :** I1 à I4 sont corrigés sur la branche `correction-revue-vague3`. M1 à M11, H2 et H3 aussi. H1 et H4 sont corrigées sur la branche `rayon-tracteur` (23 décembre) : H1 est confirmée dans un navigateur (contexte perdu puis rendu), dans la visière (acier trop sombre) et en expédition (nuages de la galaxie effacés) ; pour H4, le cadre de la carte tactique garde toujours le héros.

### I1. Changer de vue en pleine épave peut enfermer le héros derrière une porte verrouillée

**Où.** `src/visiere.js:801` (choix de la case de reprise), `src/visiereNiveau.js:180` (`caseDe`), `src/visiereMonde.js:160` (verrou).

**Scénario.**
1. La visière ne démarre pas (un fichier `.glb` ne se charge pas) : le jeu passe en vue en coupe pour la session. Ou bien le joueur a choisi la vue en coupe dans les Options.
2. La vue en coupe ne connaît pas les portes verrouillées. Le héros entre dans la passerelle.
3. Le joueur recharge la page. La panne n'est pas mémorisée, donc la visière démarre.
4. `ex.abordage.vis` n'existe pas : le héros est placé par `caseDe` dans la passerelle. Sa seule porte est verrouillée et le disjoncteur est dehors.
5. « Sortir par le sas » répond « Aucun chemin ouvert », la porte répond « pas de courant ». Recharger ne change rien.

**Vérifié (exécuté).** Sur 600 épaves, 234 ont une salle verrouillée. Dans les 234, une reprise dans cette salle ne permet d'atteindre ni le sas ni le disjoncteur. Exemple : graine 39595, passerelle.

**Correctif.** Dans `charger`, si la zone de reprise est `N.verrou` et que `k900` n'est pas dans `a.ouverts`, ouvrir la porte : appeler `a.main.noter('k900')` avant de calculer `courant`. Variante sans offrir le courant : reprendre au sas (`N.depart`). Essai à ajouter dans `tests/visiere-jeu.mjs` : depuis `caseDe(i)`, le sas est atteignable pour tout segment.

### I2. La porte annoncée comme tenant encore un tour cède dans le tour

**Où.** Annonce : `src/visiereRegles.js:79`. Exécution : `src/visiere.js:670-672`.

**Scénario.** Deux Rejetons poursuivent Kael. Le joueur recule dans la coursive et ferme la porte. Le panneau affiche, pour chacun, « cogne contre la porte · elle tient encore un tour ». À l'exécution, chaque créature retire 1 à la résistance (2 au départ) : la seconde l'enfonce. La porte est hors d'usage dès ce tour, et l'annonce « elle va céder » n'est jamais affichée.

`simuler` calcule chaque créature séparément, sans compter les coups des autres. `data/visiere.js` décrit `porteTient: 2` comme le nombre de **tours** de résistance.

**Vérifié (exécuté).** J'ai rejoué « reculer, fermer la porte » dans 2 491 salles contenant au moins deux créatures, avec la même boucle de coups que `execute`. Dans 1 515 cas, deux créatures ou plus annonçaient « elle tient encore un tour ». La porte a cédé dans le tour les 1 515 fois. Exemple : graine 15838, profondeur 3, laboratoire. Les créatures étaient intouchables dans l'essai ; ces nombres ne sont donc pas une fréquence en jeu.

**Correctif.** Suivre la donnée : une porte perd au plus 1 par tour. Dans `execute`, garder un `Set` des portes déjà frappées ce tour et ne décompter qu'au premier coup. L'annonce devient juste sans toucher à `simuler`. Autre choix, plus dur pour le joueur : garder les coups cumulés et compter dans `simuler` toutes les créatures qui cognent la même porte. L'essai d'équilibre (`tests/visiere-jeu.mjs`) copie la boucle actuelle et doit suivre.

### I3. Quand les deux vues échouent, le seul bouton efface le butin ramassé

**Où.** `src/ecranAbordage.js:509-513`. Le bouton vient d'E5 ; les PR relues ont réécrit le chargement qui y mène.

**Scénario.** Le joueur a fouillé une bonne partie d'une épave et recharge la page. Three.js ne se charge pas (réseau coupé vers le CDN) ou le navigateur refuse la 3D. La visière échoue, puis la vue en coupe. Le message n'offre que « Sortir par le sas », qui fait `expedition.abordage = null` :
- ferraille, échantillons, données, stimpaks, journaux et plans ramassés disparaissent sans un mot ;
- les caisses restent notées ouvertes dans `ex.epaves` : le butin ne se retrouve pas en revenant ;
- `ex.pvHeros` n'est pas mis à jour.

Recharger la page plus tard aurait tout gardé, mais rien ne le dit.

**Vérifié (lecture).**

**Correctif.** Verser `ex.abordage.butin` comme le fait `quitter(true)`, en sortant cette partie dans une fonction qui n'a pas besoin de `ab`. Ajouter un bouton « Réessayer » et la phrase « Votre butin est gardé ».

### I4. Perte du contexte WebGL : écran noir, et le temps continue

**Où.** Aucun écouteur `webglcontextlost` dans `src`. Rendus concernés : `src/visiere.js:77`, `src/rendu3d.js:101`, `src/abordage3d.js:210`.

**Ce que fait déjà three.js r160** (lu dans la version servie par le CDN) : il demande la restauration, cesse de dessiner pendant la perte, puis réinitialise son état quand le contexte revient. Le jeu n'est donc pas cassé à tous les coups, et **la sauvegarde n'est pas touchée**.

**Scénario.** Le pilote graphique redémarre. L'image devient noire. Rien n'est affiché et la boucle continue :
- en expédition, les ennemis tirent sur un vaisseau invisible, jusqu'à la chute possible ;
- dans la visière, la contamination et la batterie avancent, l'interface reste cliquable sur fond noir.

**Vérifié (lecture)** pour l'absence de gestion et la boucle qui continue. L'état de l'image après restauration est une hypothèse (H1).

**Correctif.** Une petite fonction commune posée sur les trois canvas : à `webglcontextlost`, sauvegarder, mettre en pause et afficher « L'affichage 3D s'est arrêté. Votre partie est sauvegardée. » avec un bouton « Recharger la page » ; à `webglcontextrestored`, retirer le message et reprendre.

---

## MINEUR

### M1. Recharger en plein combat annule le combat
**Où.** `src/visiere.js:804-808` et `:823`. Seuls la case, la direction, les fusées et les leurres sont dans `vis` ; les blessures des créatures sont dans `blesses`.
**Scénario.** Embuscade mal engagée, F5 : les créatures dorment de nouveau à leur place d'origine et les portes enfoncées sont réparées. Si le héros est dans leur salle, elle est notée comme écoutée (`:807`) : il peut attaquer par surprise, avec 3 points d'action et sans riposte au premier tour. En recommençant, une salle se vide sans prendre un coup. À l'inverse, un joueur qui avait reculé dans la coursive retrouve une embuscade à 2 points en revenant.
**Vérifié (lecture).**
**Correctif.** Ajouter à `vis` un indicateur « en combat » et la zone ; à la reprise, relancer `startCombat('reveil', …)`. Sauvegarder tout le plan n'est pas nécessaire.

### M2. Salles écoutées, grille et purge armées perdues au rechargement (piste tranchée)
**Où.** `src/visiere.js:804` (`scanned`, `grilles`, `purge`), `:543`, `:546`.
**Conséquence.** La grille et la purge se réarment gratuitement : simple gêne. L'écoute a coûté 8 s de batterie, et sans elle entrer dans une salle déjà repérée redevient une embuscade. Aucun butin ni progrès perdu.
**Vérifié (lecture).**
**Correctif.** Noter grille et purge avec `ab.main.noter(h.id)` et les relire dans `a.ouverts`. Attention : `validerExpeditionAbordage` n'accepte que les identifiants en `c` ou `k` (`src/sauvegardeAbordage.js`), ceux-ci commencent par `g`. Pour les salles, une liste d'identifiants de zones dans `ex.abordage`, avec sa validation.

### M3. Après « Semés », les créatures en réserve disparaissent
**Où.** `src/visiere.js:687-690` et `:694-697`.
**Scénario.** Une salle contient 6 créatures : 4 visibles, 2 en réserve. Le joueur les sème. Les 4 se rendorment ailleurs. Les 2 autres n'arrivent que dans un combat dont la zone est la salle d'origine, et il n'y a plus personne à y réveiller. L'écoute répond « Silence ». Elles réapparaissent après un rechargement, dans une salle crue vide.
**Vérifié (lecture)** pour l'enchaînement ; **exécuté** pour la fréquence des réserves : 924 salles occupées sur 2 910 (profondeurs 1 à 20).
**Correctif.** Dans la branche « semés » d'`endCombat`, poser les réserves de `CB.zone` comme dormeurs dans leur salle, dans la limite de `maxParSalle`, et les compter dans `reading`.

### M4. « Fuir par le sas » n'arrête pas le plan affiché
**Où.** `src/visiere.js:597` (`addAct`), `:664` (exécution), `src/visiereRegles.js:102`.
**Scénario.** Au sas, le joueur choisit « Fuir par le sas », puis « Tirer ». La carte barre la créature comme abattue. À l'exécution, la fuite termine tout : le tir n'a pas lieu, ni le butin de la créature.
**Vérifié (exécuté)** pour la simulation, **(lecture)** pour l'exécution.
**Correctif.** Refuser toute action si `sim().sortie` est vrai, avec le message « Tu quittes déjà l'épave ».

### M5. Les dégâts annoncés ignorent une batterie qui se vide pendant le tour
**Où.** `src/visiere.js:744` et `src/abordage.js:265`.
**Scénario.** Il reste une seconde de batterie et aucune de rechange. L'aperçu annonce 12. La lampe s'use pendant l'animation du tour, tombe à zéro, et le coup vaut 18 (x 1,5).
**Vérifié (exécuté)** pour les deux valeurs, **(lecture)** pour l'usure pendant l'exécution.
**Correctif.** Ne pas user la lampe tant que `CB.on` est vrai : le reste du temps de l'expédition est déjà arrêté en combat.

### M6. Reprise au sas depuis la vue en coupe : « Sortir » fige la visière
**Où.** `src/visiere.js:442`, `src/abordage.js:137` et `:355`.
**Scénario.** Partie enregistrée en vue en coupe pendant que le héros marche dans le sas, à plus de 0,6 m du centre, puis reprise en visière. « Sortir par le sas » pose `S.fini`, mais `ab.sortir()` lance une marche que la visière ne fait jamais avancer. Plus aucune commande ne répond. Après un rechargement, faire un pas hors du sas jusqu'à une autre partie du plan puis revenir suffit.
**Vérifié (exécuté)** : à 1 m et 1,5 m du centre, `sortir()` renvoie `true` et `hote.sas` n'est jamais appelé.
**Correctif.** Dans `main.arriver`, recentrer `h.x` et `h.y` même quand `seg === h.seg`.

### M7. Recharger juste après être tombé évite la chute
**Où.** `src/ecranAbordage.js:453-473`, `src/abordage.js:75`.
**Scénario.** Le héros tombe ; l'écran de chute vient 1,3 s plus tard. Un rechargement dans cet intervalle enregistre 0 point de vie, relu comme 1. Le héros repart debout avec tout son butin.
**Vérifié (exécuté)** pour la relecture : 0 enregistré, 1 à la reprise, butin intact. Le délai existait avant ces PR.
**Correctif.** Appeler `quitter(false)` tout de suite et ne retarder que la fenêtre.

### M8. Copies d'avant migration sans interface (piste tranchée)
**Où.** `src/sauvegarde.js:46` et `:549-565`.
**Constat.** Aucun appel à `copiesAvantMigration` ni à `restaurerAvantMigration` dans `src` ou `tests`. Le commentaire parle des Options ; `docs/phare-vivant.md:69` dit au contraire « pas encore de bouton ». Le commentaire est donc faux. Les copies sont bien écrites, mais seule la console du navigateur permet de les relire.
**Vérifié (lecture).**
**Correctif.** Les ajouter sous les copies de secours dans `src/sauvegardeOptions.js`, avec la version d'origine. À défaut, corriger le commentaire.

### M9. Après une panne de la visière, l'interrupteur des Options ment
**Où.** `src/options.js` (bouton `opt-visiere`), `src/ecranAbordage.js:54-59`.
**Scénario.** La visière a échoué : `vueEpave()` répond toujours « coupe ». Chaque clic enregistre donc « visiere » et affiche « Activé », alors que la vue en coupe reste utilisée. Impossible de choisir la vue en coupe avant de recharger.
**Vérifié (lecture).**
**Correctif.** Lire `reglages.valeurs.vueEpave` pour l'état du bouton, et préciser « indisponible jusqu'au prochain chargement » en cas de panne.

### M10. En combat, Entrée exécute le plan même si un autre bouton a le focus
**Où.** `src/visiere.js:451`.
**Scénario.** Au clavier, Tab jusqu'à « Fusée éclairante », puis Entrée : le tour part sans la fusée. Le maintien de la touche n'est pas filtré non plus : Entrée gardée enfoncée jouerait le tour suivant avec un plan vide.
**Vérifié (lecture).**
**Correctif.** Ignorer `e.repeat`, et laisser faire le navigateur quand `racine.activeElement` est un bouton autre que « Exécuter ».

### M11. Petits oublis d'affichage
- **Coursives oubliées sur la minicarte.** Les cases de coursive devant une salle ne sont rattachées à aucun segment (`src/visiereNiveau.js:50`), donc pas sauvegardées. **Exécuté** : 389 coursives sur 3 599 n'ont que des cases de ce type et redeviennent inconnues après un rechargement, sauf si le héros s'y trouve. Correctif : au chargement, marquer comme vue une coursive qui touche une salle vue.
- **Coût de l'Infirmerie caché.** Si Hesse est installée avant la construction de l'Infirmerie, le module affiche « Hesse · Soins » à la place de « Échafaudage · 1 noyau » (`src/phare.js:239-240`). La fenêtre propose toujours de construire. **Lecture.** Correctif : afficher les deux tant que le module n'est pas construit.

---

## HYPOTHÈSES (non prouvées)

- **H1. Reflets éteints après restauration du contexte.** L'environnement (`src/visiere.js:123`) est calculé une seule fois par la carte graphique. Three.js ne le recalcule pas : l'acier pourrait rester très sombre. À vérifier dans un navigateur avec `WEBGL_lose_context`. Correctif probable : le recalculer à `webglcontextrestored`.
- **H2. Quitter l'écran pendant le premier chargement.** `arreter()` appelle `visiere.liberer()` alors que `visiere` vaut encore `null` (`src/ecranAbordage.js:482`) : l'erreur interromprait le changement d'écran. Je n'ai trouvé aucun chemin qui y mène en jeu. `visiere?.liberer()` suffit.
- **H3. Échec au milieu de `visiere.charger`.** Le jeu passe en vue en coupe sans libérer la visière. Son écouteur clavier et le souffle du casque resteraient actifs ; la touche 1 pourrait dépenser un stimpak. Correctif : `visiere?.liberer()` dans le `catch` (`src/ecranAbordage.js:497`).
- **H4. Héros hors de la carte tactique.** La carte montre 10 cases et se centre entre le héros et toutes les créatures en combat, même celles qui ont perdu sa trace. Dans une grande épave (11 à 13 cases), le héros pourrait sortir du cadre. Correctif : ignorer dans `cadrer` les créatures perdues.

---

## Contrôlé, rien à signaler

- **Mémoire three.js.** `liberer()` (`src/visiereMonde.js:301`) rend les géométries fusionnées, les lots, les textures d'écran, les inscriptions et les matériaux propres à l'épave. L'écran du disjoncteur, remplacé en cours de partie, est rendu aussi. Les créatures et leurs taches n'utilisent que des pièces partagées. Le rendu, le kit et les textures communes restent en mémoire toute la session : c'est voulu, et cela n'augmente pas. Contrôle par lecture ; `visiere.essai.memoire` permettrait de le mesurer dans un navigateur.
- **Attentes en cours.** Les minuteries de la visière sont abandonnées quand l'épave change (`jeton`).
- **Plan et exécution.** Hors I2, M4 et M5, tirs, recul, fusée, leurre, purge, plancher électrifié, limite de deux attaquants et déplacements suivent la même simulation que la carte.
- **Phare vivant.** Les objectifs des survivants et des plans existent tous dans `data/secteurs.js` (exécuté). Arrivées, installation, récolte de la serre et soins ne se répètent pas après un rechargement. La remise d'Orvel est la même à l'affichage et au paiement. Une chute ne fait perdre ni survivant ni plan.

## Ordre conseillé

1. I1, I2 et M6 : quelques lignes chacun, testables avec Node.
2. I3, puis M7 : même fichier, protègent le butin et la règle de chute.
3. I4 avec H1 : demande un essai dans un navigateur.
4. M1 et M2 ensemble : même format de sauvegarde.
