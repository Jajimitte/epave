# Épave — document de conception (v3, validé le 3 décembre 2026 ; décisions des 4 et 5 décembre 2026 intégrées, dont la nouvelle direction visuelle du 5 décembre ; E2e : boost, touche de distorsion, échelles, fluidité ; E2f : fluidité automatique)

## Pitch
Jeu d'exploration spatiale sombre, jouable dans le navigateur sur téléphone et PC. Un seul héros, un récupérateur, et son vaisseau. Base permanente : le Phare, une station accrochée à un phare éteint près d'une étoile mourante (Arkhal). Expéditions dans des galaxies générées au hasard et explorées librement ; trous noirs, failles et portes anciennes mènent toujours plus profond, vers la Source de l'essaim. Retour au Phare possible à tout moment.
Ton : sombre, horreur spatiale sobre, rien de cartoon. Inspirations : la tension de FTL (mais pas sa carte à points), l'ambiance de Darkest Dungeon, l'essaim façon StarCraft. Tout est original : aucun nom, visuel ou son repris d'un autre jeu.

## Public
Le jeu doit être jouable par un joueur peu à l'aise avec les jeux vidéo : une seule chose à gérer à la fois, cibles tactiles de 44 px minimum, texte de 16 px minimum, aucun réflexe obligatoire, sauvegarde automatique.

## Boucle
Phare → choisir son point de départ (profondeur 1 ou une balise posée) → expédition de galaxie en galaxie → retour volontaire, ou chute → Phare.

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

## Baie d'expédition (façon Fallout Shelter)
Module du Phare (1 noyau). On y recrute 1 à 3 récupérateurs non jouables. On les envoie seuls : choix de la profondeur, d'une durée en temps réel (30 min, 2 h, 8 h) et d'un objet confié. Pendant ce temps, un journal horodaté raconte leur sortie, avec des événements écrits et le butin trouvé. Rappel possible à tout moment : le retour prend la moitié du temps écoulé. Plus c'est profond, plus c'est risqué et rentable. Ils peuvent rentrer blessés (repos à l'Infirmerie), jamais mourir. Ils rapportent des ressources, et parfois un signal ou un journal qui débloque une galaxie de l'histoire pour le héros. Le temps passe aussi quand le jeu est fermé : à l'ouverture, le jeu calcule tout ce qui s'est passé depuis.

## Permanent et temporaire
- Permanent : niveau et compétences du héros, équipement, modules du vaisseau, modules du Phare, balises, lore découvert.
- Le temps d'une expédition : greffes, contamination, cargaison, carburant de la soute.
- Si le héros tombe : il perd la cargaison et les greffes de l'expédition, rien d'autre, et revient au Phare.

## Héros
Un seul héros défini, avec un nom et une histoire qui se découvrent dans les journaux (propose un nom). Il monte en niveau. Trois voies de compétences mélangeables : Combat ; Technique (piratage, drones) ; Psi (voir dans le noir, briser les Échos). Équipement : arme, armure, outil, lampe.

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
Ferraille, Échantillons, Données, Noyaux (réserves du Phare) ; Carburant (soute du vaisseau, voir Sorties). Détruire le nid-mère d'une galaxie l'éteint : ses ennemis faiblissent et le joueur gagne 1 noyau.

## Crises de campagne (3 choix chacune)
Nécrose (virus qui bloque le moteur de saut, remède à aller chercher), IA parasite (prend un module du Phare), Brèche (oxygène limité en expédition), Passager (créature à traquer dans le Phare), Écho (signal qui mène à une galaxie secrète).

## Ennemis
Rejetons (essaim organique, nombreux), Carcasses (équipages morts relevés, résistants), Sentinelles (drones de sécurité, piratables), Échos (psioniques, invisibles hors de la lumière), Vaisseaux-ruches (combats spatiaux).

## Charte visuelle (nouvelle direction validée le 5 décembre)
- Exploration en 3D vue plongeante (Three.js) : ciel en nébuleuse violacée, planète géante rouge sous le plan de jeu, champs d'astéroïdes, poussière, lumière chaude principale et liseré coloré, halo lumineux (bloom). Épaves aux lampes ambrées qui grésillent. Teinte du ciel et de la planète propre à chaque galaxie (graine et particularité).
- Interface façon console militaire en métal, dans l'esprit de StarCraft 2 (inspiration seulement, rien de repris) : console en bas avec minicarte, panneau central (vaisseau en hologramme filaire), portrait du héros, grille de commandes à boutons ronds ; écrans verts.
- Tout est généré en code (géométrie 3D, textures procédurales, canvas et SVG), aucune image générée ni importée.
- Couleurs : fond #07090b, panneaux #11161a, lignes #26303a, texte #e6ede8, texte secondaire #9aaaa1, vert console #62e36c (interface, boutons principaux), ambre des lampes #ffb347 et lumière de lampe #ffd99a, rouille #c8642c (accent chaud), rouge alerte #e0453a.
- Polices Google Fonts : Exo 2 (interface et chiffres), Saira Stencil One (titre du jeu uniquement), IBM Plex Sans (textes longs).
- Le Phare et l'écran titre restent en 2D, avec la même palette et la même police d'interface.
- Rendu net, avec du relief (métal, rivets, lumière). Rien qui fasse « interface générique ».
- Qualité graphique (E2f) : Automatique par défaut, sur ordinateur comme sur téléphone (le jeu choisit seul le plus beau réglage qui reste fluide, voir Technique) ; Basse, Moyenne et Haute restent au choix dans les Options, et un choix fait à la main n'est jamais remplacé. Sans WebGL, un message clair remplace la scène.
- Noms et repères lisibles (E2e) : fond sombre opaque, icône du type à la couleur de la minicarte quand le type est connu, distance en clair, au moins 16 px ; rien ne se chevauche (un nom qui ne trouve pas de place est caché plutôt que posé sur un repère, un panneau ou la console).

## Musique
Lecteur qui joue des fichiers audio importés par le joueur, gardés dans IndexedDB : une piste par situation (Phare, exploration, abordage, combat, gardien et Source, crise, saut). Aucun fichier audio dans le dépôt, jamais.

## Technique
- HTML, CSS et JavaScript sans étape de build (modules ES), publié sur GitHub Pages depuis la branche main, racine.
- Les données de jeu (chiffres, textes, listes) dans des fichiers séparés du code, pour équilibrer facilement.
- Sauvegarde automatique dans localStorage, avec numéro de version, plus export et import par code texte.
- Souris, tactile et clavier partout. Touches du clavier réattribuables dans les Options (écran Commandes) ; les flèches restent toujours actives.
- Fluide sur un téléphone de milieu de gamme ; 60 images par seconde en qualité haute sur un PC ordinaire (E2e) : ciel calculé une fois (et à chaque changement de taille), surface de la planète précalculée, bruit des objets animés lu dans une texture, densité de pixels limitée à celle de l'écran et à 1,5, halo lumineux (bloom) en demi-résolution, objets fixes fusionnés (moins d'appels de dessin), interface touchée seulement quand quelque chose change, minicarte redessinée 10 fois par seconde, rien de créé à chaque image. Si l'affichage reste sous 45 images par seconde quelques secondes, le jeu baisse d'abord la densité de pixels, puis propose (sans l'imposer) la qualité inférieure, dans un petit message en haut de la carte (sur téléphone couché, à gauche, loin du vaisseau), une fois par expédition. Compteur d'images par seconde dans les Options (éteint par défaut).
- Qualité Automatique (E2f) : le joueur (le père d'Andreas) ne touche à aucun réglage, le jeu détecte, mesure et s'adapte seul.
  - Détection du rendu sans carte graphique, au premier rendu 3D : nom du moteur graphique (WEBGL_debug_renderer_info, sinon le nom standard) et essai d'un contexte « failIfMajorPerformanceCaveat ». SwiftShader, llvmpipe, Microsoft Basic Render, « Software »... : la qualité Automatique passe en Basse, sans mesure ni remontée, et un message court, sans jargon, apparaît une seule fois par appareil en haut de la carte (« Votre navigateur n'utilise pas la carte graphique : le jeu passe en mode léger. ») avec « Comment corriger » (deux lignes : Chrome, Edge) et « Compris » ; il se retire seul au bout de 25 secondes et ne bloque jamais le jeu.
  - Paliers, du plus beau au plus léger (data/rendu3d.js, PALIERS) : Haute densité 1,5 ; Haute 1,25 ; Haute 1 ; Haute avec halo allégé (quart de résolution) ; Haute sans halo ; Moyenne ; Basse. La densité est plafonnée à celle de l'écran (sur un écran de densité 1, les trois premiers n'en font qu'un).
  - Mesure : pendant les premières secondes d'exploration, au premier lancement, après chaque nouvelle version, et quand l'écran ou la carte graphique change. Elle part du plus beau et garde le premier palier qui tient 60 images par seconde (au moins 55 en moyenne, 95 % des images sous 25 ms) ; un palier très lent fait sauter deux ou trois paliers. Le résultat est gardé pour l'appareil (clé epave.appareil, à part de la partie et des réglages).
  - Baisse : sous 45 images par seconde pendant 3 secondes, un palier de moins, sans question ; un seul petit mot dans le journal (« Affichage allégé pour rester fluide. »). Une baisse qui ne fait rien gagner (images limitées à 30 par seconde par l'économie d'énergie, processeur saturé) est annulée : on ne dégrade pas l'image pour rien.
  - Remontée : après 60 secondes avec de la marge (57 images par seconde, pas de saccade, et la carte graphique occupée à moins de 60 % quand on peut le mesurer), essai du palier au-dessus pendant 8 secondes ; s'il ne tient pas, retour, et l'attente avant le prochain essai double ; deux essais ratés au plus par palier et par session : pas de yoyo.
  - En qualité choisie à la main, rien ne change par rapport à E2e (baisse de la densité, puis proposition de la qualité inférieure).
  - Bloc Diagnostic (Options, bouton à côté du numéro de version) : carte graphique et accélération (oui ou non), qualité et palier (et s'ils viennent d'Automatique), images par seconde moyennes et pire image de la dernière minute, temps de la carte graphique par image (quand le navigateur sait le mesurer), résolution de rendu, version, navigateur ; « Copier le diagnostic » copie tout en texte simple, à renvoyer à Andreas. Avec ?mesure=1 dans l'adresse, un bouton « Mesurer chaque couche » coupe tour à tour le halo, la nébuleuse, la planète, le lavis de la galaxie, le voile du brouillard, la poussière et les étoiles proches, les astéroïdes, les lumières, les étincelles, les objets et la console, et donne le gain de chacune (temps de la carte graphique si possible, sinon images par seconde).
  - Coûts cachés retirés (E2f) : le lavis de la galaxie est calculé dans le ciel et la planète (une couche transparente plein écran de moins), le voile du brouillard ignore les pixels transparents et n'est renvoyé à la carte graphique qu'une fois que le vaisseau a avancé d'un dixième du scanner ou toutes les demi-secondes (au lieu de presque chaque image en vol), la minicarte ne relit plus sa taille à chaque dessin (suivie par un ResizeObserver), la lueur de l'hologramme de la console n'est plus recalculée à chaque image de sa pulsation (les autres animations sans fin de l'exploration ne touchent qu'à l'opacité), et la « pire image » du Diagnostic ignore les deux secondes qui suivent un départ ou un changement de réglage (compilation des shaders).
- Numéro de version discret sur l'écran titre et dans les Options (« E2f · 6 déc. »), dans un seul fichier, version.json, à changer à chaque étape ; il est ajouté à l'adresse de chaque module et feuille de style, pour que le navigateur prenne toujours la dernière version. Three.js 0.160.0 en modules ES depuis cdn.jsdelivr.net (importmap), chargé seulement à l'entrée en expédition.
- Une horloge de jeu centrale qui sait calculer le temps écoulé hors du jeu (heure de l'appareil enregistrée dans la sauvegarde) : elle servira à la Baie d'expédition.
