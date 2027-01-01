# Décor « fonderie »

Pièces du vaisseau, objets, arme et essaim de la vue visière, faits sous Blender en script.
**Licence : modèles originaux d'Andreas.** Polices des pochoirs : Saira Stencil One et Chakra Petch (SIL OFL 1.1).

## Direction visuelle (à garder)

- Vaisseau de **fonderie** : tôle épaisse, pans coupés à une seule facette, joints profonds, boulons. Jamais de forme ronde et lisse.
- Peinture mate **écaillée** : couleur, apprêt rouge, puis acier nu aux arêtes ; crasse dans les creux ; coulures de rouille.
- Palette courte : ivoire sale, rouille, ardoise, ocre pour ce qui se manipule. Pas de néon, pas de violet brillant.
- Pochoirs partout (numéros, flèches, rayures), écaillés avec la peinture.
- L'essaim **se blinde avec la tôle du vaisseau** : os, chitine mate et morceaux de coque peinte.

## Fichiers

| Script | Produit (`assets/modeles/decor/`) |
|---|---|
| `fonderie.py` | outils : formes, matière usée, pochoirs, cuisson (couleur, ORM, relief) |
| `structure.py` | `murs`, `baies`, `sols` (et plafond), `portes` : cases de 4 x 4, hauteur 3 |
| `objets.py` | `objets` (caisse, casier, console, couchette, générateur, fauteuil, fût), `arme` |
| `armes_tenues.py` | les armes de l'atelier, tenues en main : `arme_cloueur`, `arme_decoupeuse`, `arme_lancearc`. Aperçu : `python3 armes_tenues.py apercu lancearc image.png` |
| `equipement.py` | caisson cryo, moniteur, brancard, paravent, drone, Intendant, coffre, table, trappe, panneau |
| `creatures.py`, `nid.py` | Rejeton, Carcasse et Sentinelle en pièces articulées ; cocon, grappe, racines (`essaim.py` : première version, gardée pour ses réglages) |
| `poste.py` | poste de pilotage vu de l'intérieur : verrière et pupitre |
| `tourelle.py` | la tourelle vue par son servant : corps, tube qui recule, affût et bandes d'obus. Aperçu : `python3 tourelle.py apercu image.png` |
| `nuee.py` | l'essaim de l'espace vu depuis la tourelle : corps, aile, queue, garde. Aperçu : `GR=2 python3 nuee.py apercu image.png` |
| `nuee_autres.py` | les autres familles vues depuis la tourelle : `squatteurs`, `abyssaux`. Aperçu : `GR=2.5 python3 nuee_autres.py abyssaux apercu image.png` |
| `vivant.py` | sculpture du vivant : volumes fondus, fibres, peau, chitine, toile déchirée ; le détail fin est cuit sur un modèle léger. Aperçu en une minute : `GR=2 QUOI=rj,cc python3 creatures.py apercu image.png` (demande scikit-image) |

`./tout.sh` refait tout (une vingtaine de minutes) ; `RES=512 SPP=2 ./tout.sh` donne un aperçu. Python 3.13, `pip install bpy pillow`.
Repère : X largeur, Z haut, face vers -Y (+Z dans three.js). L'arme est cuite à l'échelle 6, l'essaim à 2,5.
