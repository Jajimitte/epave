# Art 3D d'Épave

Modèles 3D originaux faits sous Blender, en script. **Licence : modèles originaux d'Andreas**
(créés pour Épave, tous droits réservés à Andreas). Aucun modèle, texture ou design repris
d'un autre jeu : les créatures sont des designs propres à Épave.

## Ce qu'il y a ici

| Dossier | Contenu |
|---|---|
| `art/blender/` | scripts Python qui construisent, allègent, cuisent et exportent les modèles |
| `art/rendus/` | rendus de contrôle (face, profil, trois quarts), éclairage sombre et appoint violet |
| `assets/modeles/` | les `.glb` prêts pour three.js (le jeu et la page de visualisation) |
| `prototypes/creatures/` | page de visualisation : les trois créatures dans une coursive sombre, lampe torche à la souris |

Kael (étapes B1 et B2) a été fait avec la même méthode ; ses scripts sont sauvegardés à part
(artifact claude.ai « Épave · scripts Blender »). `art/blender/kit.py` en vient tel quel.

## Les créatures de l'essaim (B4)

| Modèle | Sommets (three.js) | Poids | Textures |
|---|---|---|---|
| `rejeton.glb` | 14 306 | 1,2 Mo | 1024 px : couleur, rugosité + métal, émissif |
| `carcasse.glb` | 14 860 | 1,1 Mo | idem |
| `sentinelle.glb` | ~12 000 | ~1 Mo | idem |

Échelle du jeu : Kael mesure environ 3,3 unités. Avant du modèle vers +Z dans three.js
(vers -Y dans Blender), origine au sol.

**Pièces nommées.** Chaque pièce est un nœud du `.glb` dont l'origine est son point
d'articulation, rangé dans une hiérarchie : il suffit de tourner un nœud en code pour
animer (voir `prototypes/creatures/index.html`, fonctions `animerRejeton`, `animerCarcasse`,
`animerSentinelle`). Au repos, toutes les rotations sont nulles.

- **Rejeton** : `thorax` (racine) → `head` → `mandible_L`, `mandible_R` ; `thorax` →
  `abdomen_a` → `abdomen_b` → `abdomen_c` ; `thorax` → `legL1_femur` → `legL1_tibia`
  (et de même `legL2`, `legL3`, `legR1`, `legR2`, `legR3`). Marche en trépied :
  L1, R2, L3 ensemble puis R1, L2, R3.
- **Carcasse** : `pelvis` (racine) → `thigh_L` → `shin_L` → `foot_L` (et `_R`) ;
  `pelvis` → `torso` → `head`, `growth_back`, `growth_shoulder_L`, `growth_shoulder_R`,
  `upperarm_L` → `forearm_L` → `hand_L` (et `_R`). Modelée déjà voûtée.
- **Sentinelle** : `body` (racine, à 2,3 unités du sol : le jeu le fait flotter) → `eye`
  (tourelle qui peut suivre une cible), `arm_L` → `pincer_L_a`, `pincer_L_b` (et `_R`),
  `growth` → `tendril_1`, `tendril_2`, `tendril_3`.

Côtés : `L` = gauche de la créature (+X), `R` = droite (-X).

**Émissif.** Les veines et les yeux sont cuits avec une force de 1 ; régler la lueur dans
le jeu avec `material.emissiveIntensity` (1,6 dans la page de visualisation).

## Refaire les modèles

Il faut Python 3.13 et Blender en module (`pip install bpy`, version 5.3). Depuis `art/blender/` :

```
python3 cuisson.py rejeton       # ~100 s : construit, allège, cuit, exporte assets/modeles/rejeton.glb
python3 cuisson.py carcasse
python3 cuisson.py sentinelle
python3 rendus.py rejeton        # 3 rendus PNG dans art/rendus/ à partir du .glb exporté
HAUT=1 python3 rendus.py rejeton # aperçu rapide du modèle haute définition, avant cuisson
```

Variables utiles : `RES` (taille des textures, 1024), `SPP` (échantillons de cuisson, 8),
`ECHELLE` (budget de sommets, sinon celui du module), `OUT` (dossier de sortie). Les fichiers
intermédiaires (`.blend` haute et basse définition, textures PNG) vont dans `/tmp/epave_b4`.

La chaîne, comme pour Kael :

1. **Construction** (`rejeton.py`, `carcasse.py`, `sentinelle.py`) : formes dures de `kit.py`,
   formes vivantes d'`organique.py` (tubes à rayon variable, ellipsoïdes bosselés, plaques de
   carapace, épines) et matières procédurales de `matieres.py` (chitine, chair veinée,
   combinaison usée, peinture écaillée, verre fendu, bandes de danger).
2. **Allègement** de chaque pièce (Decimate : dissolution puis effondrement, budget par pièce,
   dans `BUD`).
3. **Dépliage** de toutes les pièces dans un seul atlas UV.
4. **Cuisson** haute → basse définition dans trois textures de 1024 px : couleur, rugosité +
   métal (texture glTF *metallicRoughness*), émissif. Chaque canal passe par la sortie Émission
   de Blender pour une cuisson exacte.
5. **Export** glTF binaire (`.glb`), textures en JPEG, hiérarchie des pièces conservée.

Vérifier : `node tests/b4.mjs` (Playwright) ouvre la page de visualisation, contrôle les sommets,
les pièces et la console. Sans accès à cdn.jsdelivr.net, pointer `EPAVE_THREE` vers un dossier
`three@0.160.0` (voir `tests/navigateur.mjs`).
