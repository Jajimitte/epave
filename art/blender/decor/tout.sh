#!/bin/sh
# Refait tout le décor (une vingtaine de minutes, 4 coeurs) : ./tout.sh ; RES=512 SPP=2 ./tout.sh pour un aperçu
cd "$(dirname "$0")"; export RES=${RES:-2048} SPP=${SPP:-4}
python3 structure.py murs & python3 structure.py baies sols portes & python3 objets.py & python3 creatures.py & wait
python3 equipement.py & python3 nid.py & wait
python3 armes_tenues.py
python3 armes_portraits.py   # les images des armes, pour l'atelier (après les modèles)
python3 poste.py; python3 tourelle.py; python3 nuee.py; python3 nuee_autres.py squatteurs; python3 nuee_autres.py abyssaux
