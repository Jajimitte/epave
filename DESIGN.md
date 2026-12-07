# Épave — document de conception (v3, validé le 3 décembre 2026 ; décisions des 4 et 5 décembre 2026 intégrées, dont la nouvelle direction visuelle du 5 décembre ; E2e : boost, touche de distorsion, échelles, fluidité)

## Pitch
Jeu d'exploration spatiale sombre, jouable dans le navigateur sur téléphone et PC. Un seul héros, un récupérateur, et son vaisseau. Base permanente : le Phare, une station accrochée à un phare éteint près d'une étoile mourante (Arkhal). Expéditions dans des galaxies générées au hasard et explorées librement ; trous noirs, failles et portes anciennes mènent toujours plus profond, vers la Source de l'essaim. Retour au Phare possible à tout moment.
Ton : sombre, horreur spatiale sobre, rien de cartoon. Inspirations : la tension de FTL (mais pas sa carte à points), l'ambiance de Darkest Dungeon, l'essaim façon StarCraft. Tout est original : aucun nom, visuel ou son repris d'un autre jeu.

## Public
Le jeu doit être jouable par un joueur peu à l'aise avec les jeux vidéo : une seule chose à gérer à la fois, cibles tactiles de 44 px minimum, texte de 16 px minimum, aucun réflexe obligatoire, sauvegarde automatique.

## Boucle
Phare → choisir son point de départ (profondeur 1 ou une balise posée) → préparer l'expédition (armes à monter, E7a) → expédition de galaxie en galaxie → retour volontaire, ou chute → Phare.

## Galaxies
- Générées à partir d'une graine. Taille : petite, moyenne ou grande. Immenses (décision du 5 décembre) : rayons de 300 000, 600 000 et 900 000 km ; d'un bord à l'autre, environ 1, 2 et 3 minutes en distorsion, 10, 20 et 30 minutes en croisière. On ne les traverse pas à la vitesse normale. Les points d'intérêt sont groupés en amas répartis sur tout le disque (le premier près du départ) : en distorsion, on tombe sur un amas toutes les 20 secondes environ ; dans un amas, la densité est celle d'une petite galaxie d'E2b. De petits détails décoratifs remplissent le vide (débris, astéroïdes, poussière). En volant longtemps dans la même direction, le vaisseau prend une vitesse de croisière, qui retombe en approche.
- Distorsion (décision du 5 décembre) : moteur gratuit du vaisseau (le carburant reste réservé aux sauts). Bouton dans la grille de commandes de la console et touche (F par défaut depuis E2e, réattribuable ; un joueur qui avait gardé Maj passe sur F, un choix personnel est gardé). Une charge d'environ 1,5 seconde (anneau couleur lampe qui se resserre), puis une vitesse d'environ 10 fois la croisière : étoiles étirées, légère vibration de l'écran, lueur rouille du moteur. En distorsion, on tourne doucement mais on ne freine pas net. Elle s'arrête quand on rappuie, quand le scanner ou le radar repère quelque chose de nouveau assez près (« Distorsion coupée : signal proche »), en arrivant à une destination touchée (le vaisseau ralentit seul), et en sortant de la galaxie (on peut la relancer dans la zone morte). Toucher un point lointain, un repère du radar ou le repère de la galaxie la lance d'elle-même si c'est assez loin. Le brouillard se lève sans trou à cette vitesse ; le radar continue de balayer.
- Boost (E2e) : tant qu'on maintient Maj (réattribuable) ou, au doigt, le bouton Boost (en bas à droite de la carte, sous le pouce libre), le vaisseau va 2,5 fois plus vite que la vitesse normale (en croisière, il gagne autant en plus), avec une accélération doublée. Ce n'est pas la distorsion : pas de charge, pas d'étoiles étirées, sans effet pendant la distorsion. Flammes plus grandes et plus blanches, petite lueur derrière le moteur. Chiffres dans data/galaxies.js (VAISSEAU.boost).
- Zone morte (décision du 4 décembre) : pas de bordure infranchissable. Fin de galaxie (décision du 5 décembre) : aucune limite tracée ; sur une large bande avant le bord, étoiles, poussière, nuages de gaz et débris s'éclaircissent progressivement, la couleur de la galaxie s'estompe, et l'on bascule doucement dans le vide. Vue de la zone morte, la galaxie n'est plus qu'une forme lumineuse lointaine. Au-delà commence la zone morte, annoncée à l'entrée et à la sortie. On peut y voler à l'infini, mais il n'y a rien : aucun point d'intérêt, aucun décor, seulement des étoiles lointaines de plus en plus rares et sombres. Le radar n'y trouve rien, le brouillard ne couvre que la galaxie, et un repère au bord de l'écran indique toujours la direction de la galaxie et sa distance. La contamination continue de monter normalement.
- Une particularité par galaxie, par exemple : nébuleuse (scanner réduit de moitié, deux fois plus d'épaves), gravité lourde (jauges 10 % plus lentes, butin +30 %), galaxie morte.
- Vue plongeante en 3D (décision du 5 décembre), caméra qui suit le vaisseau en douceur, avec un zoom réglable (molette, deux doigts, boutons + et -) : il règle la distance de la caméra ; au plus large, on voit loin et tout reste lisible. Le scanner lève le brouillard autour du vaisseau ; ce qui n'est pas découvert reste invisible.
- Radar longue portée, module du vaisseau (40 000 km au niveau 1) : il repère bien au-delà du scanner ce qui n'est pas encore découvert, sans dire ce que c'est ; des repères au bord de l'écran donnent la direction et la distance des trois plus proches. Améliorable au Chantier : portée plus grande, puis type identifié de loin. Écho des sorties (décision du 5 décembre) : les sorties déforment l'espace, le radar les « entend » de toute la galaxie ; un repère « Écho » à part (teinte froide, ondes qui pulsent) donne leur direction, sans distance exacte (lointain ou proche), jusqu'à ce qu'elles deviennent des repères radar normaux. Le toucher lance la distorsion vers elles ; on traverse des amas en route. Plus tard, une amélioration du radar pourra donner la distance exacte ou le type.
- Déplacement, les deux modes en même temps : toucher ou cliquer un point (le vaisseau y va seul), ET pilotage direct au clavier (flèches, ZQSD, WASD) ou au joystick virtuel tactile.
- Échelles (E2e) : les épaves font 3 à 4 fois la longueur du vaisseau (comme le croiseur du prototype) ; la station marchande et le nid-mère sont grands, les nids moyens, le signal et la balise petits. Chiffres dans data/rendu3d.js (OBJETS.echelles).
- Points d'intérêt : épaves (abordage), planètes (sonder : ressources ou événement), marchands nomades, signaux (événements texte avec choix), nids (combat), anomalies, et un nid-mère par galaxie.
- Sorties : 1 à 3 par galaxie. Trou noir et faille mènent à la profondeur suivante ; la porte ancienne saute deux profondeurs et coûte 2 données. Avant le saut, le scanner affiche profondeur, taille et particularité de la destination. Un saut coûte 1 carburant, pris dans la soute.
- Soute de carburant (décision du 4 décembre) : le carburant n'est pas une réserve du Phare mais la soute du vaisseau, de capacité 4 au départ (améliorable au Chantier). Elle est pleine à chaque départ en expédition. On peut trouver du carburant en exploration (planètes, signaux), jamais au-delà de la capacité : le surplus est perdu. Au retour, rien n'est gardé.
- Contamination : monte doucement avec le temps passé en expédition. Elle augmente le butin et la difficulté, et retombe à 0 au retour au Phare.
- Le bouton « Rentrer au Phare » est toujours disponible.

## Profondeur
- Paliers 1 à 20. Un gardien aux paliers 5, 10 et 15 ; battu, il laisse une balise d'où l'on peut repartir depuis la Cartographie du Phare. La Source au palier 20 : boss final. Après la fin, le jeu continue librement.
- Quelques galaxies fixes, toujours identiques, portent l'histoire. On les atteint grâce aux signaux et aux journaux de bord.

## Le Phare (menu principal, présenté comme une scène)
Station verticale autour du phare, modules accrochés qui s'allument une fois construits. Modules : Chantier (vaisseau amarré, modules du vaisseau), Atelier (équipement du héros), Labo (remèdes ; garder une greffe au retour), Cartographie (choisir sa balise de départ), Archives (journaux et secrets trouvés). À construire avec des noyaux : Marché, Infirmerie, Baie d'expédition (1 noyau), puis d'autres.

## Chantier et préparation de l'expédition (E7a, 7 décembre)
- Chantier : écran 2D du Phare (même charte), le vaisseau amarré dessiné en grand dans sa baie. Six modules du vaisseau à améliorer, 5 niveaux chacun : Coque (points de coque), Bouclier (points et recharge), Radar (portée ; type des échos identifié à partir du niveau 3), Scanner (rayon), Soute (carburant), Moteurs (vitesse normale ; croisière et boost suivent). Chaque module montre son effet actuel et le suivant en chiffres (« Soute 4 → 5 ») ; désigner un module éclaire sa pièce sur le dessin. Au niveau 1, tout est comme avant le Chantier. Chiffres dans data/chantier.js, lus par src/statsVaisseau.js.
- Usage du minerai : avec la ferraille, il paie les niveaux du Chantier ; des données s'y ajoutent aux niveaux 4 et 5. Le premier niveau se paie après une ou deux sorties. Un achat refusé dit exactement ce qui manque, sans rien retirer.
- Armement, dans le Chantier : canon à rafales possédé au départ ; laser minier achetable tôt (prix modeste en ferraille et minerai) ; roquettes et arc affichés « bientôt ». Une arme achetée est montée d'office si un emplacement est vide. Deux emplacements d'armes pour l'instant.
- Les armes se choisissent avant chaque départ : le bouton « Partir en expédition » ouvre l'écran « Préparer l'expédition » (point de départ rappelé, avec un lien vers la Cartographie où il se choisit ; emplacements remplis d'un clic avec les armes possédées ; rappel de la coque, du bouclier et de la soute ; bouton Partir). Le montage est mémorisé : si rien ne change, partir reste à deux clics.

## Baie d'expédition (façon Fallout Shelter)
Module du Phare (1 noyau). On y recrute 1 à 3 récupérateurs non jouables. On les envoie seuls : choix de la profondeur, d'une durée en temps réel (30 min, 2 h, 8 h) et d'un objet confié. Pendant ce temps, un journal horodaté raconte leur sortie, avec des événements écrits et le butin trouvé. Rappel possible à tout moment : le retour prend la moitié du temps écoulé. Plus c'est profond, plus c'est risqué et rentable. Ils peuvent rentrer blessés (repos à l'Infirmerie), jamais mourir. Ils rapportent des ressources, et parfois un signal ou un journal qui débloque une galaxie de l'histoire pour le héros. Le temps passe aussi quand le jeu est fermé : à l'ouverture, le jeu calcule tout ce qui s'est passé depuis.

## Permanent et temporaire
- Permanent : niveau et compétences du héros, équipement, modules du vaisseau, modules du Phare, balises, lore découvert.
- Le temps d'une expédition : greffes, contamination, cargaison, carburant de la soute.
- Si le héros tombe : il perd la cargaison et les greffes de l'expédition, rien d'autre, et revient au Phare.

## Héros
Un seul héros défini, avec un nom et une histoire qui se découvrent dans les journaux (propose un nom). Il monte en niveau. Trois voies de compétences mélangeables : Combat ; Technique (piratage, drones) ; Psi (voir dans le noir, briser les Échos). Équipement : arme, armure, outil, lampe.

## Tir en exploration (demande d'Andreas du 6 décembre, E2f.2)
- Bouton Tir (grille de commandes ; PC seulement pour le moment) et touche G (réattribuable) : active ou coupe le tir. Actif, le vaisseau vise l'astéroïde le plus proche dans sa portée (réticule rouille, la tourelle dorsale se tourne vers lui) et tire jusqu'à le détruire (traits rouille des canons et de la tourelle en alternance), puis passe au suivant ; la cible est lâchée si on s'en éloigne trop. Pas de tir en distorsion ni dans la zone morte. Chiffres dans data/galaxies.js (TIR).
- Un astéroïde détruit éclate et donne du minerai (« +2 minerai ») : nouvelle ressource, roche brute rapportée au Phare, qui paie les améliorations du Chantier (E7a). Les astéroïdes détruits ne reviennent pas (gardés dans la sauvegarde de l'expédition).
- Plus tard (voulu par Andreas) : tir automatique sur les ennemis agressifs à l'approche ; tir sur les passifs avec le bouton Tir.
- Plus tard (voulu par Andreas, 6 déc.) : plusieurs armes à monter (roquettes, lasers, autres) ; seul le laser mine les astéroïdes. Un équipement propre à chaque expédition selon son but (combat, minage, exploration), dans l'esprit de Star Valor. À trancher : les armes, leurs effets, où et quand on change d'équipement.
- Au zoom large, s'il y a plus de rochers que le plafond d'affichage, seuls les plus petits disparaissent, partout à la fois (E2f.3).
- À trancher : comment le tir en temps réel et l'écran de combat à jauges ci-dessous coexistent (Andreas : « les deux coexistent, mais à voir ») ; l'idée d'Andreas d'un Phare où l'on construit des bâtiments et débloque de l'espace, dans l'esprit de StarCraft.

## Combat (même écran dans l'espace et à pied)
- Jauges actives : chaque action a une jauge qui se remplit toute seule ; pleine, l'action peut être lancée.
- Chaque ennemi a une jauge visible et son intention affichée.
- Frappe au bon moment, facultative : au lancement d'une attaque, un cercle se resserre sur la cible ; un appui au bon moment donne une frappe parfaite (+50 %). Trois parfaites d'affilée lancent un combo.
- Mode calme : le temps s'arrête pendant que le joueur choisit son action. Activé par défaut.
- Dans l'espace, les actions sont les armes et systèmes du vaisseau ; à pied, les armes et outils du héros.

## Abordage
Épave générée : salles, couloirs, portes, consoles, caisses. Vue de dessus, métal usé, tout est noir sauf la lumière de la lampe ; on devine des yeux rouges dans le noir. Les batteries fixent le temps passé à bord. Toucher une salle : le héros y va seul (clavier et joystick aussi). Les journaux de bord racontent l'histoire. Plus l'épave est contaminée, plus des touches organiques apparaissent (chair, veines, alarmes rouges).

## Greffes (la partie roguelike)
Après un combat, une épave fouillée ou un nid détruit : choisir 1 greffe parmi 3 tirées au hasard. Catégories : Arme, Système, Vaisseau, Survie. Elles sont pensées pour se combiner. Perdues au retour au Phare (le Labo pourra en garder une).

## Ressources
Ferraille, Minerai (E2f.2, astéroïdes), Échantillons, Données, Noyaux (réserves du Phare) ; Carburant (soute du vaisseau, voir Sorties). Détruire le nid-mère d'une galaxie l'éteint : ses ennemis faiblissent et le joueur gagne 1 noyau.

## Crises de campagne (3 choix chacune)
Nécrose (virus qui bloque le moteur de saut, remède à aller chercher), IA parasite (prend un module du Phare), Brèche (oxygène limité en expédition), Passager (créature à traquer dans le Phare), Écho (signal qui mène à une galaxie secrète).

## Ennemis
Rejetons (essaim organique, nombreux), Carcasses (équipages morts relevés, résistants), Sentinelles (drones de sécurité, piratables), Échos (psioniques, invisibles hors de la lumière), Vaisseaux-ruches (combats spatiaux).

## Charte visuelle (nouvelle direction validée le 5 décembre)
- Exploration en 3D vue plongeante (Three.js) : fond de nébuleuses violacées au loin, champs d'astéroïdes, poussière, lumière chaude principale et liseré coloré, halo lumineux (bloom). Épaves aux lampes ambrées qui grésillent. Teinte des nébuleuses propre à chaque galaxie (graine et particularité).
- Fond qui bouge (demande d'Andreas du 6 décembre, E2e.2) : plus de planète géante en fond ; deux couches de nébuleuses et un champ d'étoiles, très loin sous le plan de jeu, fixes dans le monde : elles défilent plus lentement que le jeu (parallaxe, la plus lointaine à environ un dixième de la vitesse au zoom par défaut). Idée d'Andreas, à trancher plus tard : une planète proche pourrait devenir un événement.
- Vaisseau du joueur (demande d'Andreas du 6 décembre, E2f.1 : « joli, avec une vraie identité ») : canonnière de récupérateur à la silhouette en flèche, coque claire à grandes plaques, pont gris acier, livrée rouille (nez, bouts d'aile, bagues des moteurs, bande dorsale), verrière ambre, deux moteurs à anneau incandescent, deux canons sous les ailes et une tourelle dorsale qui pivote (prévue pour le tir). L'hologramme de la console reprend cette silhouette.
- Interface façon console militaire en métal, dans l'esprit de StarCraft 2 (inspiration seulement, rien de repris) : console en bas avec minicarte, panneau central (vaisseau en hologramme filaire), portrait du héros, grille de commandes à boutons ronds ; écrans verts.
- Tout est généré en code (géométrie 3D, textures procédurales, canvas et SVG), aucune image générée ni importée.
- Couleurs : fond #07090b, panneaux #11161a, lignes #26303a, texte #e6ede8, texte secondaire #9aaaa1, vert console #62e36c (interface, boutons principaux), ambre des lampes #ffb347 et lumière de lampe #ffd99a, rouille #c8642c (accent chaud), rouge alerte #e0453a.
- Polices Google Fonts : Exo 2 (interface et chiffres), Saira Stencil One (titre du jeu uniquement), IBM Plex Sans (textes longs).
- Le Phare et l'écran titre restent en 2D, avec la même palette et la même police d'interface.
- Rendu net, avec du relief (métal, rivets, lumière). Rien qui fasse « interface générique ».
- Une seule qualité graphique, Haute (décision d'Andreas du 5 décembre, E2e.1) : plus de choix dans les Options. Image nette (E2e.2 : le rendu en gros pixels d'E2e.1 est abandonné, Andreas ne l'aime pas) : la scène 3D est dessinée à la définition de l'écran (au plus 1,5 pixel de rendu par pixel CSS). Sans WebGL, un message clair remplace la scène.
- Noms et repères lisibles (E2e) : fond sombre opaque, icône du type à la couleur de la minicarte quand le type est connu, distance en clair, au moins 16 px ; rien ne se chevauche (un nom qui ne trouve pas de place est caché plutôt que posé sur un repère, un panneau ou la console).

## Musique
Lecteur qui joue des fichiers audio importés par le joueur, gardés dans IndexedDB : une piste par situation (Phare, exploration, abordage, combat, gardien et Source, crise, saut). Aucun fichier audio dans le dépôt, jamais.

## Technique
- PC d'abord (demande d'Andreas du 6 décembre) : pour le moment, seule la version PC est suivie ; ce qui existe pour le téléphone reste en place mais n'est plus amélioré ni exigé par les essais (les défauts au téléphone y sont affichés « TÉL. » sans compter comme échecs). Le tir (E2f.2) n'existe que sur PC.
- HTML, CSS et JavaScript sans étape de build (modules ES), publié sur GitHub Pages depuis la branche main, racine.
- Les données de jeu (chiffres, textes, listes) dans des fichiers séparés du code, pour équilibrer facilement.
- Sauvegarde automatique dans localStorage, avec numéro de version, plus export et import par code texte.
- Souris, tactile et clavier partout. Touches du clavier réattribuables dans les Options (écran Commandes) ; les flèches restent toujours actives.
- Fluide sur un téléphone de milieu de gamme ; 60 images par seconde sur un PC ordinaire (E2e, E2e.1, E2e.2) : nébuleuses du fond calculées une fois par galaxie et lues en une seule passe, bruit des objets animés lu dans une texture, halo lumineux léger (seuil et flou au quart puis au huitième de la taille, une seule passe pleine taille), objets fixes fusionnés (moins d'appels de dessin), shaders de chaque sorte d'objet compilés au chargement de la galaxie (pas d'à-coup quand un objet apparaît), interface touchée seulement quand quelque chose change, minicarte redessinée 10 fois par seconde, rien de créé à chaque image. Si l'affichage reste sous 45 images par seconde quelques secondes, le jeu s'allège tout seul, sans rien demander et sans rien retenir au rechargement : d'abord sans halo, puis une définition un peu plus basse (0,85, 0,75, 0,67 pixel de rendu par pixel CSS, image lissée, jamais en gros pixels) ; il saute directement au cran qui devrait suffire, d'après les images par seconde mesurées. Calibrage (E2e.3, demande d'Andreas : aucun lag au début, pour chaque joueur) : pendant l'écran de chargement, quelques images sont chronométrées et le bon cran est choisi avant que la scène n'apparaisse. Compteur d'images par seconde dans les Options (éteint par défaut) ; sous la version, les Options disent si le navigateur dessine avec la carte graphique ou sans (rendu logiciel, bien plus lent). Sans la carte graphique (E2e.4, demande d'Andreas : ne pas obliger le joueur à activer l'accélération) : le jeu reste jouable, chaque image coûte moins cher (la passe finale ne lit que la scène quand le halo est coupé, nébuleuses en textures 8 bits ordinaires) ; au premier lancement, une fenêtre explique une seule fois comment activer l'accélération graphique du navigateur pour une image plus nette.
- Numéro de version discret sur l'écran titre et dans les Options (par exemple « E2f.2 · 6 déc. »), dans un seul fichier, version.json, à changer à chaque étape ; il est ajouté à l'adresse de chaque module et feuille de style, pour que le navigateur prenne toujours la dernière version. Three.js 0.160.0 en modules ES depuis cdn.jsdelivr.net (importmap), chargé seulement à l'entrée en expédition.
- Une horloge de jeu centrale qui sait calculer le temps écoulé hors du jeu (heure de l'appareil enregistrée dans la sauvegarde) : elle servira à la Baie d'expédition.
