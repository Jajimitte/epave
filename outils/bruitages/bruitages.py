"""Bruitages : assemble de vrais enregistrements en une seule banque (assets/bruits/).

    python3 outils/bruitages/bruitages.py DOSSIER [ecoute]

DOSSIER contient les deux sources (elles ne sont pas dans le dépôt) :
  oculus/  « Oculus Audio Pack 01 », Oculus VR, LLC, licence CC BY 4.0 (crédit obligatoire :
           README.md et écran Options), fichiers OGG de facebookincubator/Meta-open-sound ;
  banque/  dossiers de lavenderdotpet/CC0-Public-Domain-Sounds, domaine public (CC0) :
           sci-fi-sounds et kenney_impactsounds (Kenney), 25-CC0-bang-sfx, 50-cc0-sci-fi-sfx,
           80-CC0-creature-SFX, 80-CC0-creature-sfx-2, 100-cc0-sfx-2 (rubberduck).

Chaque son est une superposition de couches (une attaque, un corps, un grave, une queue), comme
le fait un bruiteur : (fichier ou signal de synthese.py, dB, {dt retard, st demi-tons, hp, lp, deb, dur, fin fondu, vif : sans l'élan})).
Écrit banque0.mp3 à banque2.mp3 (tous les sons bout à bout) et banque.json (place de chacun). Un top au
début de chaque fichier permet au jeu de rattraper le décalage du décodeur MP3 (src/sons.js).
« ecoute » écrit aussi un WAV par son dans DOSSIER/sortie.
"""
import json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
import synthese as Y

SR = 44100
SRC = sys.argv[1]
ICI = os.environ.get('SORTIE') or os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'bruits')
O = lambda n: f'oculus/{n}'
K = lambda n: f'banque/sci-fi-sounds/Audio/{n}'
I = lambda n: f'banque/kenney_impactsounds/Audio/{n}'
B = lambda n: f'banque/25-CC0-bang-sfx/{n}'
S = lambda n: f'banque/50-cc0-sci-fi-sfx/{n}'
C = lambda n: f'banque/80-CC0-creature-SFX/{n}'
C2 = lambda n: f'banque/80-CC0-creature-sfx-2/{n}'
_mem = {}


def lire(n):
    if isinstance(n, np.ndarray): return n
    if n not in _mem:
        f = os.path.join(SRC, n + '.ogg')
        if not os.path.exists(f):
            raise SystemExit(f'manque : {f}')
        b = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True).stdout
        x = np.frombuffer(b, np.float32).astype(np.float64)
        # Silence de tête retiré ; niveau ramené à 1 pour que les dB des recettes se comparent.
        x = x / (np.abs(x).max() + 1e-9)
        _mem[n] = x[max(0, int(np.argmax(np.abs(x) > 0.02)) - 60):]
    return _mem[n]


def filtre(x, genre, f):
    return sosfilt(butter(2, min(f, SR * 0.45), genre, fs=SR, output='sos'), x)


def couche(n, db, dt=0, st=0, hp=None, lp=None, deb=0, dur=None, fin=None, inv=False, vif=False):
    x = lire(n)[int(deb * SR):]
    if vif: x = x[max(0, int(np.argmax(np.abs(x) > 0.5 * np.abs(x).max())) - 90):]   # entre droit dans le coup : 2 ms avant
    if st:
        r = 2 ** (st / 12)
        x = np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
    if dur:
        x = x[:int(dur * SR)]
    x = x.copy()
    if inv:
        x = x[::-1].copy()
    f = min(len(x), int((fin or 0.03) * SR))
    x[-f:] *= np.cos(np.linspace(0, np.pi / 2, f)) ** 2
    if hp:
        x = filtre(x, 'highpass', hp)
    if lp:
        x = filtre(x, 'lowpass', lp)
    return int(dt * SR), x * 10 ** (db / 20) / (np.abs(x).max() + 1e-9)


def melanger(couches, chaleur=1.6, duree=None, salle=None, claque=None):
    if isinstance(couches[-1], dict): couches, k = couches[:-1], couches[-1]; chaleur, salle, claque = k.get('chaleur', chaleur), k.get('salle'), k.get('claque')   # réglages propres à ce son
    l = [couche(c[0], c[1], **(c[2] if len(c) > 2 else {})) for c in couches]
    y = np.zeros(max(d + len(x) for d, x in l) + 200)
    for d, x in l:
        y[d:d + len(x)] += x
    y /= np.abs(y).max() + 1e-9
    y = np.tanh(y * chaleur) / np.tanh(chaleur)          # colle les couches, épaissit
    if claque: y *= claque + (1 - claque) * np.exp(-np.maximum(0, np.arange(len(y)) / SR - .008) / .022)   # le coup d'abord, le reste dessous
    if salle: y = Y.salle(y, *salle)                     # la coursive répond : (durée, coupure des aigus, part)
    y = filtre(filtre(y, 'highpass', 28), 'lowpass', 13000)
    if duree:
        y = y[:int(duree * SR)]
    e = np.abs(y) > 0.0025                              # queue muette retirée
    y = y[:len(y) - int(np.argmax(e[::-1]))]
    f = min(len(y), int(0.04 * SR)); y[-f:] *= np.linspace(1, 0, f)
    a = int(0.0015 * SR); y[:a] *= np.linspace(0, 1, a)
    return y * 0.8 / np.abs(y).max()


def boucle(couches, dur, fondu=1.0):
    n, f = int(dur * SR), int(fondu * SR)
    y = np.zeros(n + f)
    for c in couches:
        _, x = couche(c[0], c[1], **(c[2] if len(c) > 2 else {}))
        while len(x) < n + f:                          # raccord fondu de la source elle-même
            k = min(len(x) // 3, SR // 2); r = np.linspace(0, 1, k)
            x = np.concatenate([x[:-k], x[-k:] * np.sqrt(1 - r) + x[:k] * np.sqrt(r), x[k:]])
        y += x[:n + f]
    r = np.linspace(0, 1, f)
    z = y[:n].copy(); z[:f] = y[:f] * np.sqrt(r) + y[n:n + f] * np.sqrt(1 - r)
    return z * 0.7 / np.abs(z).max()


def d(**k):
    return k


z2 = lambda i: f'{i:02d}'
R = {}
# --- Vaisseau et armes ---
R['canon'] = [[(B('shot_03'), 0, d(st=-5 + v, dur=.25)), (B(f'cannon_0{4 + v % 2}'), -4, d(st=-2 - v, dur=.42, fin=.2, lp=5000)), (K('impactMetal_000'), -3, d(st=2)), (O(f'MECHLvr_LeverPull_OS_0{3 + v % 2}'), -19, d(dt=.07, dur=.25, hp=700, deb=.1))] for v in range(4)]
R['roquette'] = [[(B(f'cannon_0{4 + v % 2}'), -4, d(st=-4, dur=.3, fin=.2)), (S('rocket_01'), 0, d(deb=.25, st=5 + v, dur=1.0, fin=.6)), (K('thrusterFire_002'), -6, d(dt=.03, deb=v * .7, dur=.85, fin=.7, hp=300, lp=6500, st=3))] for v in range(4)]
R['roquette-impact'] = [[(B(f'bang_0{[4, 6, 9, 1][v]}'), 0, d(st=-2)), (K(f'explosionCrunch_00{v}'), -3, d(dur=1.1, fin=.7)), (K('lowFrequency_explosion_001'), -4, d(st=3)), (I(f'impactPlate_heavy_00{v}'), -12, d(dt=.05, st=-4))] for v in range(4)]
R['arc'] = [[(S(f'misc_{["08", "10", "11", "08"][v]}'), -6, d(st=-9, lp=6500)), (K(f'laserLarge_00{v}'), 0, d(st=-5, dur=.5, fin=.3, lp=5000)), (K('forceField_002'), -4, d(st=5)), (B('shot_02'), -5, d(st=-4, lp=7000))] for v in range(4)]
R['tir-sentinelle'] = [[(K(f'laserLarge_00{v}'), 0, d(st=-3)), (O(f'LASRGun_LaserShootUI_OS_0{1 + v % 2}'), -5, d(st=2, dur=.5, fin=.3)), (B('shot_01'), -9, d(st=-3))] for v in range(3)]
R['boost'] = [[(Y.allumage(v), 0, {}), (B(f'cannon_0{4 + v}'), -13, d(st=-6, lp=2200, dur=.4, fin=.25)), (O('DOORHdwr_SlidingDoorLock_OS_01'), -16, d(st=-4, lp=4000))] for v in range(2)]
R['distorsion-charge'] = [[(Y.montee(), 0, {}), (O('MECHLvr_LeverPull_OS_01'), -11, d(st=-3, lp=4500)), (O('DSGNImpt_ImpactCreepyReverb_OS_03'), -12, d(inv=True, deb=1.6, dur=1.8))]]
R['distorsion-depart'] = [[(Y.rupture(), 0, {}), (B('bang_06'), -7, d(st=-9, lp=3200)), (K('lowFrequency_explosion_000'), -6, d(st=-2))]]
R['distorsion-fin'] = [[(Y.arrivee(), 0, {}), (I('impactPlate_heavy_001'), -13, d(dt=.42, st=-10, lp=1800)), (O('METLFric_ScratchCreepy_OS_02'), -22, d(st=-8, dt=.7, deb=.6, dur=.9, fin=.6, lp=2200))]]
R['roche-eclate'] = [[(I(f'impactMining_00{v}'), 0, d(st=-5)), (B(f'bang_0{[7, 2, 9][v]}'), -4, d(st=-3)), (O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), -11, d(st=-10, dt=.05, lp=4000, dur=.9)), (I(f'impactMining_00{v + 1}'), -8, d(dt=.16, st=-1))] for v in range(3)]
# --- Impacts ---
R['impact-ennemi'] = [[(I(f'impactPunch_heavy_00{v}'), 0, d(st=-2)), (I(f'impactPlate_medium_00{v}'), -2, d(st=0, hp=250, vif=True)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v % 3 + 1}'), -6, d(dur=.22, fin=.1, hp=200, lp=5000)), d(chaleur=2.2)] for v in range(4)]
R['impact-rocher'] = [[(I(f'impactMining_00{v}'), 0, {}), (B('bang_08'), -9, d(deb=.08))] for v in range(3)]
R['impact-coque'] = [[(I(f'impactPlate_heavy_00{v}'), 0, d(st=-6)), (I(f'impactMetal_heavy_00{v}'), -5, d(st=-7)), (K('impactMetal_001'), -2, {}), (O(f'METLImpt_MetalHitSurface_OS_0{[1, 3, 5][v]}'), -9, d(st=-8, lp=3500)), (O('METLFric_ScratchCreepy_OS_02'), -20, d(st=-5, dt=.1, deb=.6, dur=.7, fin=.5))] for v in range(3)]
R['impact-bouclier'] = [[(K(f'forceField_00{v}'), 0, d(st=4)), (K(f'laserLarge_00{v + 1}'), -9, d(st=4, lp=4000)), (I(f'impactGlass_heavy_00{v}'), -15, d(st=-5, lp=5000)), (K('lowFrequency_explosion_001'), -8, d(st=8))] for v in range(3)]
R['bouclier-tombe'] = [[(K('forceField_001'), 0, d(st=-2)), (O('GLASBrk_WindowPaneSmallBreak_OS_01'), -9, d(st=-7, lp=7000)), (S('teleport_02'), -4, d(deb=.7, st=-4, dur=.9)), (K('lowFrequency_explosion_000'), -3, {}), (S('misc_08'), -13, d(st=-6, dt=.25)), (S('misc_10'), -14, d(st=-7, dt=.5))]]
R['morsure'] = [[(I(f'impactPunch_medium_00{v}'), -2, d(st=-4)), (O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), -3, d(dt=.04, dur=.35, fin=.2, lp=7000, st=-2)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 1}'), -8, d(dt=.03, dur=.35, fin=.2, lp=5000)), (O('CREAHmn_TrollEffort_OS_01'), -5, d(st=-5 + v * 2))] for v in range(3)]
# --- Explosions ---
R['explosion'] = [[(B(f'bang_0{[6, 1, 4][v]}'), 0, d(st=-4)), (K(f'explosionCrunch_00{v + 1}'), -3, d(st=-1, dur=1.6, fin=1.1)), (S('explosion_01'), -2, d(st=-1)), (I(f'impactPlate_heavy_00{v}'), -13, d(dt=.18, st=-6)), (O(f'METLImpt_MetalObjDrop_OS_0{v + 2}'), -20, d(dt=.45, st=-4, lp=5000))] for v in range(3)]
R['explosion-grosse'] = [[(B(f'bang_{["06", "10"][v]}'), 0, d(st=-7)), (K('explosionCrunch_004'), -1, d(st=-3)), (K('lowFrequency_explosion_000'), 0, d(st=-2)), (B(f'cannon_0{v + 1}'), -5, d(dt=.12, st=-6)), (O(f'DSGNImpt_ImpactCreepyReverb_OS_0{v + 1}'), -7, d(dt=.05, dur=3.6, fin=2.5)), (O('METLImpt_MetalObjDrop_OS_04'), -16, d(dt=.7, st=-6)), (O('METLFric_ScratchCreepy_OS_02'), -20, d(dt=.8, st=-9))] for v in range(2)]
R['explosion-vaisseau'] = [[(B('bang_06'), 0, d(st=-7)), (K('explosionCrunch_004'), -1, d(st=-4)), (K('lowFrequency_explosion_000'), 0, d(st=-3)), (B('bang_01'), -2, d(dt=.42, st=-6)), (K('explosionCrunch_003'), -4, d(dt=.42, st=-3)), (B('bang_10'), -4, d(dt=1.05, st=-9)), (O('DSGNImpt_ImpactCreepyReverb_OS_02'), -4, d(dt=.4, dur=3.6, fin=2)), (O('METLFric_ScratchCreepyReverb_OS_02'), -15, d(dt=.9, st=-7)), (O('METLImpt_MetalHitSurface_OS_05'), -13, d(dt=1.4, st=-9)), (O('METLImpt_MetalObjDrop_OS_04'), -12, d(dt=1.9, st=-5))]]
R['nid-vague'] = [[(Y.grouillement(), 0, {}), (O(f'CREAMnstr_CreatureCreepyReverb_OS_0{v + 2}'), -9, d(st=-3, dur=2.4, fin=1, lp=3500))] for v in range(2)]
R['boss-engage'] = [[(O('CREAHmn_GiantDeathScream_OS_01'), 0, d(st=-4, deb=1.6, dur=3.2, fin=1.5)), (O('DSGNImpt_ImpactCreepyReverb_OS_02'), -1, d(dt=.9)), (K('explosionCrunch_004'), -8, d(dt=.95, st=-5)), (O('METLFric_ScratchCreepyReverb_OS_01'), -15, d(st=-9))]]
R['boss-phase'] = [[(O('CREAHmn_GiantDeath_OS_03'), 0, d(st=-3)), (O('DSGNImpt_ImpactCreepyReverb_OS_01'), -2, {}), (K('lowFrequency_explosion_000'), -3, {}), (O('CREAMnstr_CreatureCreepyReverb_OS_03'), -7, {})]]
R['boss-expose'] = [[(O('CREAHmn_GiantHurt_OS_03'), 0, d(dur=1.6, fin=.6)), (O('METLImpt_MetalHitSurface_OS_01'), -4, d(st=-3)), (O('GLASBrk_GlassBottleBreak_OS_01'), -12, d(st=-7))]]
R['boss-mort'] = [[(O('CREAHmn_GiantDeathScream_OS_01'), 0, d(st=-3)), (B('bang_06'), -2, d(dt=2.6, st=-7)), (K('explosionCrunch_004'), -2, d(dt=2.6, st=-4)), (K('lowFrequency_explosion_000'), 0, d(dt=2.55, st=-4)), (O('DSGNImpt_ImpactCreepyReverb_OS_02'), -3, d(dt=2.7)), (B('bang_01'), -5, d(dt=3.3, st=-8)), (O('GORESqsh_BloodSquishSlimy_OS_04'), -14, d(dt=2.9, dur=2.8, fin=1.5))]]
# --- Sauts ---
R['saut-trounoir'] = [[(O('DSGNImpt_ImpactCreepyReverb_OS_02'), -2, d(inv=True, dur=3)), (K('spaceEngineLarge_004'), -4, d(st=-2, dur=3.2, fin=.3)), (K('lowFrequency_explosion_000'), 0, d(dt=2.9, st=-3)), (O('CREAMnstr_CreatureCreepyReverb_OS_02'), -14, d(st=-7))]]
R['saut-faille'] = [[(S('teleport_02'), -2, d(st=-5)), (S('misc_08'), -10, d(dt=.5, st=-7)), (S('misc_10'), -9, d(dt=1.1, st=-8)), (S('misc_11'), -9, d(dt=1.8, st=-6)), (O('DSGNImpt_ImpactCreepyReverb_OS_03'), -5, d(inv=True, deb=.8, dur=2.6)), (B('cannon_01'), -1, d(dt=2.65, st=-6)), (K('lowFrequency_explosion_001'), 0, d(dt=2.65))]]
R['saut-porte'] = [[(K('forceField_003'), 0, d(st=-5)), (K('spaceEngineLarge_002'), -4, d(dur=3, fin=.4, st=4)), (S('teleport_02'), -3, d(dt=1.0)), (O('DOORMetl_HatchOpen_OS_01'), -4, d(st=-5)), (B('cannon_01'), -2, d(dt=2.5, st=-5)), (K('lowFrequency_explosion_000'), -1, d(dt=2.3))]]
# --- À pied, dans l'épave ---
R['pas'] = [[(O(f'FEETHmn_ShoeMetal{"Walk" if v < 5 else "Run"}_OS_0{v % 5 + 1}'), 0, {}), (I(f'impactMetal_light_00{v % 5}'), -20, d(st=-10, lp=3000)), (O('METLHndl_ElectricBoxOpen_OS_01'), -24, d(deb=.2 + v * .05, dur=.15, dt=.05))] for v in range(8)]
R['pas-echelle'] = [[(I(f'impactMetal_medium_00{v}'), 0, d(st=-4)), (O(f'FEETHmn_ShoeMetalLand_OS_0{v % 2 + 1}'), -3, {})] for v in range(3)]
# Des griffes sur la tôle : trois ou quatre appuis serrés, jamais réguliers, un raclement qui traîne.
R['pas-creature'] = [[*[(I(f'impactMetal_light_00{(i * 2 + v) % 5}'), -i * 2.5 - (i % 2) * 3, d(dt=[0, .055, .125, .165][i] + .012 * v, st=-7 + (i * 3 + v) % 4, hp=250, lp=5200, dur=.16, fin=.1)) for i in range(4)], *[(I(f'impactPunch_medium_00{(i + v) % 5}'), -7 - i * 2, d(dt=[0, .055, .125][i] + .012 * v, st=-3, lp=1500, dur=.12, fin=.08)) for i in range(3)], (O('WEAPKnif_KnifeScrape_OS_01'), -15, d(dt=.05, deb=.05 + v * .08, dur=.2, fin=.14, st=-7, lp=3600)), d(chaleur=2.)] for v in range(4)]
# Ce que la pièce rend du coup de feu, la douille qui retombe, et ce qui s'échappe sous le casque quand ça touche.
R['tir-queue'] = [[(B(f'bang_{["06", "01", "10"][v]}'), 0, d(deb=.05, st=-4, lp=1700, dur=.5, fin=.35)), (O(f'METLImpt_MetalHitSurface_OS_0{[1, 3, 5][v]}'), -9, d(dt=.02, st=-14, lp=1100, dur=.9, fin=.7)), (I(f'impactPlate_heavy_00{v}'), -8, d(dt=.09, st=-9, lp=900)), d(chaleur=1.4, salle=(1.9, 1900, .95))] for v in range(3)]
R['douille'] = [[(O(f'BLLTShel_ShellCasingMetal_OS_0{v % 3 + 1}'), 0, d(st=[-6, -5, -7, -4, -8, -5][v], lp=3000, dur=.9, fin=.4)), d(chaleur=1.2, salle=(.6, 3000, .15))] for v in range(6)]
R['heros-mal'] = [[(O(f'VOXMale_Male0{1 + v // 3}Hurt_OS_0{v % 3 + 1}'), 0, d(st=0, hp=220, lp=2800, dur=.8, fin=.3)), (O('OBJBag_KnapsackNylonClose_OS_01'), -12, d(deb=.3 + v * .05, dur=.35, fin=.2, lp=3500)), d(chaleur=2.4, salle=(.12, 2400, .35))] for v in range(5)]
R['porte'] = [[(O('DOORSlid_SlidingDoorOpen_OS_01'), -3, d(st=-3 + v, lp=2600)), (O('MACHInd_Hydraulic_OS_01'), -4, d(deb=.3 + v * .4, dur=.8, fin=.4, st=2, lp=2200)), (O(f'MECHLvr_LeverPull_OS_0{v + 4}'), -4, {}), (O(f'DOORMetl_Hatch{"Open" if v else "Close"}_OS_01'), -2, d(dt=.45, st=-2, dur=1))] for v in range(3)]
R['porte-coup'] = [[(O('DOORMetl_HatchClose_OS_01'), 0, d(deb=.2, st=-2 - v)), (I(f'impactPlate_heavy_00{v}'), -2, d(st=-7)), (K('impactMetal_001'), -3, {}), (O('METLFric_ScratchCreepy_OS_01'), -16, d(dt=.2, st=-4, dur=.8, fin=.4))] for v in range(3)]
R['caisse'] = [[(O('OBJLug_CaseOpen_OS_01'), 0, d(st=-2 + v)), (O(f'MECHLock_DoorUnlockKey_OS_0{v % 2 + 2}'), -11, d(dur=.6, fin=.2, lp=8000)), (O(f'MECHLvr_LeverPull_OS_0{v + 3}'), -3, d(dt=.25)), (O('METLHndl_ElectricBoxOpen_OS_01'), -4, d(dt=.42, st=-3)), (O(f'OBJBag_Knapsack{["Nylon", "Leather", "Nylon"][v]}Open_OS_01'), -15, d(dt=.8, dur=.5, fin=.2, lp=6500))] for v in range(3)]
R['ramasse'] = [[(O('OBJBag_KnapsackNylonClose_OS_01'), -4, d(deb=.4 + v * .1, dur=.45, fin=.2)), (O(f'MECHSwtch_SwitchSmallOn_OS_0{v + 1}'), -4, {}), (O('UIClick_ScifiTraditionalConfirm_OS_01'), -4, d(dt=.12, st=3 + v))] for v in range(2)]
R['console'] = [[(O('UIClick_KeyboardTyping_OS_01'), -4, d(deb=.2 + v * .5, dur=.6, fin=.1)), (O('UIClick_ScifiTraditionalOpen_OS_01'), 0, d(dt=.5)), (S(f'terminal_0{v + 5}'), -17, d(dt=.35, st=-7, lp=5000)), (K('computerNoise_002'), -17, d(dt=.5, dur=.7, fin=.4))] for v in range(2)]
R['grincement'] = [[(O(f'METLFric_ScratchCreepy{"Reverb" if v % 2 else ""}_OS_0{v // 2 + 1}'), 0, d(st=-8 - v, lp=2600)), (O('METLImpt_MetalObjDrop_OS_04'), -9, d(dt=.6 + v * .3, st=-8, lp=1500))] for v in range(4)]
R['goutte'] = [[(I(f'impactGlass_light_00{v}'), 0, d(st=-6, lp=3500)), (C(f'spit_0{v + 1}'), -9, d(st=2, dur=.1))] for v in range(3)]
# Combat en direct (29 déc., « bruitage nul ») : plus aucune voix de synthèse. Une voix par espèce, un son par moment.
M = lambda n: f'banque/100-cc0-sfx-2/sfx100v2_{n}'
R['tir-pied'] = [[(B('shot_03'), 0, d(st=1 + v * .5, hp=1500, lp=9000, dur=.07, fin=.05, vif=True)), (B('shot_03'), 0, d(st=-4 + v * .6, vif=True)), (B(f'cannon_0{[5, 3, 5, 3][v]}'), -4, d(st=-3 + v * .4, dur=.35, fin=.2, vif=True)), (B('shot_02'), -7, d(st=-9, lp=5200)), (Y.sourd(170, 62, .055), -8, {}), (I(f'impactPlate_medium_00{v}'), -13, d(st=2, hp=500)), (O(f'BLLTShel_ShellCasingMetal_OS_0{v % 3 + 1}'), -23, d(dt=.36, lp=8000, dur=.6, fin=.3)), d(chaleur=2.6, claque=.42, salle=(1.1, 3000, .42))] for v in range(4)]
# Les armes de l'atelier. Le cloueur : le vérin claque, le rivet part, l'air s'échappe. La découpeuse : ça s'allume et ça souffle.
# Le lance-arc : un claquement sec, ça crépite, le condensateur résonne.
_hasard = Y.rng.bit_generator.state   # le hasard des autres sons ne bouge pas
R['tir-cloueur'] = [[(B('shot_03'), -2, d(st=-3 + v * .5, hp=1200, lp=8000, dur=.06, fin=.04, vif=True)), (I(f'impactPlate_heavy_00{v}'), 0, d(st=3 + v * .4, hp=160, vif=True)), (B(f'cannon_0{4 + v % 2}'), -5, d(st=-1 + v * .4, dur=.22, fin=.14, lp=3800, vif=True)), (Y.sourd(150, 50, .06), -5, {}), (O(f'MECHLvr_LeverPull_OS_0{3 + v % 3}'), -8, d(dt=.05, dur=.16, fin=.07, st=-2, lp=5200)), (K('thrusterFire_002'), -12, d(dt=.07, deb=.2 + v * .2, dur=.34, fin=.3, hp=2200, lp=9000, st=7)), (I(f'impactMetal_medium_00{v}'), -13, d(dt=.19, st=-3, lp=4200)), d(chaleur=2.5, claque=.48, salle=(.9, 3000, .34))] for v in range(4)]
R['tir-decoupeuse'] = [[(B('shot_01'), -3, d(st=-5 + v * .5, lp=6000, dur=.12, fin=.08, vif=True)), (S('rocket_01'), 0, d(deb=.3 + v * .07, st=-1 + v * .6, dur=.5, fin=.36, hp=140, lp=6000)), (K(f'thrusterFire_00{2 + 2 * (v % 2)}'), -2, d(dt=.01, deb=.4 + v * .3, dur=.55, fin=.42, hp=500, lp=7500, st=-2)), (K(f'laserLarge_00{v}'), -9, d(st=-14, dur=.4, fin=.3, lp=2200)), (Y.sourd(120, 46, .09), -4, {}), (O('METLFric_ScratchCreepy_OS_01'), -17, d(dt=.08, deb=.3 + v * .2, st=5, dur=.3, fin=.2, hp=1500)), d(chaleur=2.3, claque=.62, salle=(1., 2800, .36))] for v in range(4)]
R['tir-arc'] = [[(B('shot_02'), 0, d(st=1 + v * .5, hp=700, lp=10000, dur=.09, fin=.06, vif=True)), (B(f'bang_0{[7, 2, 9, 7][v]}'), -4, d(st=-1, dur=.35, fin=.25, lp=4200, vif=True)), (S(f'misc_{["08", "10", "11", "10"][v]}'), -4, d(dt=.012, st=-5 + v % 2, dur=.45, fin=.3, hp=300, lp=8500)), (Y.cliquetis(.5, 70, 3100, .002, 1400), -7, d(dt=.03, hp=1200, fin=.35)), (K('forceField_002'), -9, d(st=-4 + v * .5, dur=.6, fin=.45, lp=3000)), (Y.sourd(190, 58, .05), -5, {}), d(chaleur=2.6, claque=.5, salle=(1.2, 3600, .4))] for v in range(4)]
Y.rng.bit_generator.state = _hasard
R['tir-vide'] = [[(O('MECHSwtch_SwitchSmallOff_OS_01'), 0, d(st=-5 - v)), (O('MECHLvr_LeverPull_OS_05'), -8, d(dur=.12, fin=.06, st=3))] for v in range(2)]
R['chargeur-sort'] = [[(O('VEHMech_CarShiftStick_OS_01'), 0, d(st=1 + v)), (O('MECHLvr_LeverPull_OS_04'), -3, d(dt=.05, dur=.3, fin=.1)), (O(f'METLImpt_MetalObjDrop_OS_0{v + 2}'), -13, d(dt=.42, dur=.5, fin=.3, lp=6000))] for v in range(2)]
R['chargeur-entre'] = [[(I(f'impactPlate_medium_00{v}'), 0, d(st=-1)), (O('MECHLvr_LeverPull_OS_05'), -2, d(dt=.03, dur=.25, fin=.1, st=1)), (O(f'FGHTImpt_PunchRegular_OS_0{v + 1}'), -11, d(hp=120, lp=2200))] for v in range(2)]
R['culasse'] = [[(O('MECHLvr_LeverPull_OS_03'), 0, d(dur=.22, fin=.08, st=4, lp=2600)), (I(f'impactMetal_medium_00{v}'), -4, d(dt=.13, st=-2, dur=.3, fin=.2, lp=2600)), (O('MECHSwtch_SwitchSmallOn_OS_02'), -4, d(dt=.13, lp=2600))] for v in range(2)]
R['impact-chair'] = [[(O(f'FGHTImpt_Kick_OS_0{v + 1}'), 0, d(st=0, hp=130, dur=.35, fin=.2)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 1}'), -1, d(dur=.38, fin=.22, st=-1)), (I(f'impactPunch_heavy_00{v}'), -8, d(st=-2, hp=70)), (O(f'GOREBone_BonesBreaking_OS_0{v % 3 + 1}'), -13, d(dur=.2, fin=.1)), d(chaleur=2.2)] for v in range(4)]
R['impact-os'] = [[(O(f'GOREBone_SkullCracking_OS_0{v % 2 + 1}'), 0, d(dur=.5, fin=.25, st=-v)), (I(f'impactPunch_heavy_00{v}'), -2, d(st=-1)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 1}'), -6, d(dt=.03, dur=.4, fin=.25)), (I(f'impactPlate_light_00{v}'), -9, d(st=-2)), d(chaleur=2.4)] for v in range(3)]
R['impact-tole'] = [[(O(f'METLImpt_MetalHitSurface_OS_0{[1, 3, 5, 2][v]}'), 0, d(dur=.6, fin=.4, st=-2)), (I(f'impactPlate_heavy_00{v}'), -2, d(st=1)), (S('misc_08'), -13, d(st=-3, dur=.2, fin=.1)), d(chaleur=2.)] for v in range(4)]
R['ricochet'] = [[(I(f'impactMetal_medium_00{v}'), 0, d(st=2)), (O(f'METLImpt_MetalHitSurface_OS_0{[4, 2, 3, 5][v]}'), -7, d(dur=.4, fin=.3, st=5, hp=600)), (M(f'stones_0{v % 3 + 1}'), -12, d(dt=.05, dur=.3, fin=.2)), d(salle=(.7, 3600, .25))] for v in range(4)]
R['membre'] = [[(O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), 0, d(st=-3, lp=3000)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 2}'), -1, d(dt=.04, dur=.8, fin=.4, lp=3400)), (O('OBJBag_CanvasCaseDrop_OS_01'), -8, d(dt=.5, st=2 - v)), d(chaleur=2.2)] for v in range(3)]
R['esquive'] = [[(O(f'WHSH_WhooshMedium_OS_0{v + 1}'), 0, d(st=-3, lp=5000)), (O('OBJBag_KnapsackNylonOpen_OS_01'), -5, d(dur=.35, fin=.15, deb=.1)), (O(f'FEETHmn_ShoeMetalLand_OS_0{v % 2 + 1}'), -3, d(dt=.24, st=-1))] for v in range(3)]
R['ralenti'] = [[(O('DSGNImpt_ImpactCreepyReverb_OS_03'), 0, d(inv=True, deb=2.4, dur=.55, lp=2600)), (O('HMNBrth_MaleBreathing_OS_01'), -6, d(deb=.3, dur=1.0, fin=.5, lp=2400, st=-2, dt=.1)), (I('impactSoft_heavy_001'), -3, d(st=-12, lp=200, dt=.5))]]
R['leurre'] = [[(O('METLImpt_CanDrop_OS_01'), -3, d(dur=.5, fin=.3)), *[(O('UIAlert_ScifiHightechError_OS_01'), -3, d(dt=.35 + i * .42, st=5, dur=.2, fin=.08)) for i in range(5)]]]
R['gaine'] = [[(O(f'METLFric_ScratchCreepy_OS_0{v + 1}'), -7, d(dur=1.3, fin=.6, st=-2, lp=2600)), *[(I(f'impactPlate_light_00{(i + v) % 5}'), -(i % 3) * 3, d(dt=.02 + i * .17 + .04 * ((i * 7 + v) % 3), st=-9 + (i % 3), lp=2000)) for i in range(7)], d(salle=(1.2, 1800, .5))] for v in range(2)]
# Rejeton : aigu, sec, il crisse et il siffle.
R['rj-eveil'] = [[(O('CREAHmn_TrollDeathScream_OS_01'), 0, d(st=-3 + v * 1.5, dur=1.5, fin=.7)), (C2(f'monster_{["19", "17"][v]}'), -4, d(st=-5, fin=.4)), (O('CREAMnstr_CreatureCreepy_OS_01'), -5, d(deb=.9, dur=1.4, fin=.7, st=2)), *[(C2(f'bug_{["05", "08", "09"][i % 3]}'), -10, d(dt=.05 + i * .11, st=-7)) for i in range(6)], d(chaleur=2.2, salle=(1.1, 3800, .28))] for v in range(2)]
R['rj-menace'] = [[(C('monster_01'), -2, d(st=-4 + v)), *[(C(f'bug_0{(i + v) % 3 + 1}'), -9 + i, d(dt=.6 * (1 - (1 - i / 9) ** 1.6), st=-8 + i * .7, dur=.12, fin=.06)) for i in range(9)], (O('CREAHmn_TrollLaugh_OS_01'), -7, d(deb=.5, dur=.7, fin=.2, st=2)), (O('CREAHmn_TrollHurt_OS_02'), -5, d(st=-11 - v, dur=.95, fin=.5, lp=1100)), d(chaleur=2.2)] for v in range(3)]
R['rj-coup'] = [[(O('CREAHmn_TrollEffort_OS_01'), 0, d(st=-3 + v * 1.5)), (C2(f'attack_0{[2, 4, 2][v]}'), -5, d(st=-6, dur=.6, fin=.3)), (O(f'WHSH_WhooshMedium_OS_0{v + 1}'), -5, d(dur=.5, fin=.2)), (O(f'WEAPSwrd_SwordScrape_OS_0{v % 2 + 1}'), -13, d(dt=.18, dur=.3, fin=.2, st=-5)), (I(f'impactPunch_heavy_00{v}'), -3, d(dt=.13, st=-3, dur=.3, fin=.2)), d(chaleur=2.4)] for v in range(3)]
R['rj-mal'] = [[(O(f'CREAHmn_TrollHurt_OS_0{v + 1}'), 0, d(st=-2)), (C2('monster_11'), -6, d(st=-2 + v)), (C2(f'bug_1{v}'), -10, d(dt=.08, st=-6)), (I(f'impactPunch_heavy_00{v}'), -6, d(st=-3, dur=.25, fin=.15, vif=True)), d(chaleur=2.2)] for v in range(3)]
R['rj-mort'] = [[(O(f'CREAHmn_TrollDeath_OS_0{v + 1}'), 0, d(st=-4)), (C(f'scream_0{v + 1}'), -4, d(st=-6)), *[(C2(f'bug_{["06", "11", "12"][i % 3]}'), -9 - i, d(dt=.45 + i * .13 + .02 * i * i, st=-8)) for i in range(6)], (O('OBJBag_ToolBagDrop_OS_01'), -4, d(dt=.8, st=-3)), (I(f'impactPlate_heavy_00{v}'), -10, d(dt=.82, st=-7, lp=2000)), d(chaleur=2., salle=(1., 3200, .22))] for v in range(2)]
# Carcasse : un corps d'homme trop lourd, une gorge pleine.
R['cc-eveil'] = [[(O(f'CREAHmn_OgreLaugh_OS_0{v + 1}'), -2, d(st=-9, dur=1.9, fin=.8)), (C2('snore_02'), -2, d(st=-7)), (O('CREAMnstr_CreatureCreepy_OS_03'), 0, d(st=-2, dur=2.3, fin=1)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 1}'), -12, d(dt=.4, st=-5)), d(chaleur=2.4, salle=(1.2, 2400, .28))] for v in range(3)]
R['cc-menace'] = [[(O('CREAHmn_OgreEffort_OS_01'), 0, d(st=-8 + v)), (O('CREAHmn_GiantEffort_OS_01'), -3, d(dur=1.2, fin=.5, st=3)), (C2(f'grunt_0{[6, 9, 6][v]}'), -4, d(st=-4)), d(chaleur=2.6)] for v in range(3)]
R['cc-coup'] = [[(O(f'CREAHmn_OgreHurt_OS_0{[3, 1, 3][v]}'), 0, d(st=-6 + v)), (O(f'WHSH_WhooshMedium_OS_0{v + 1}'), -2, d(st=-7)), (C('roar_03'), -6, d(st=-6)), d(chaleur=2.4)] for v in range(3)]
R['cc-mal'] = [[(O(f'CREAHmn_OgreHurt_OS_0{v + 1}'), 0, d(st=-8)), (C2(f'grunt_0{[9, 6, 7][v]}'), -5, d(st=-3)), d(chaleur=2.4)] for v in range(3)]
R['cc-mort'] = [[(O(f'CREAHmn_OgreDeath_OS_0{[1, 3][v]}'), 0, d(st=-8, dur=1.9, fin=.9)), (O(f'CREAHmn_GiantDeath_OS_0{v + 2}'), -5, d(st=2, dur=1.6, fin=.9)), (O('OBJBag_ToolBagDrop_OS_01'), -1, d(dt=.95, st=-6)), (O('FEETHmn_ShoeMetalLand_OS_01'), -4, d(dt=.97, st=-9)), (O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), -9, d(dt=.95, st=-4, dur=.6, fin=.3)), d(chaleur=2.4, salle=(1.2, 2400, .24))] for v in range(2)]
R['cc-pas'] = [[(O(f'FEETHmn_ShoeMetalLand_OS_0{v % 2 + 1}'), 0, d(st=-4 - v, hp=110, lp=4200)), (I(f'impactPlate_heavy_00{v}'), -6, d(st=-5, lp=2600)), (I(f'impactSoft_heavy_00{v}'), -9, d(st=-4)), (O('METLFric_ScratchCreepy_OS_02'), -13, d(dt=.1, deb=.3 + v * .3, dur=.45, fin=.25, st=-3, lp=3000))] for v in range(3)]
# Sentinelle : une machine, aucune voix.
R['sn-menace'] = [[(O('MOTRSrvo_Servo_OS_02'), -3, d(dur=1.1, fin=.2, st=3)), (K('spaceEngineSmall_002'), -5, d(inv=True, dur=1.2, st=8, fin=.03, hp=300)), *[(O('MECHSwtch_SwitchSmallOn_OS_02'), -9 + i, d(dt=.15 + 1.0 * (1 - (1 - i / 7) ** 1.7), st=4)) for i in range(7)], d(chaleur=2.)]]
R['sn-mal'] = [[(S(f'misc_{["08", "10"][v]}'), 0, d(st=-4, dur=.3, fin=.15)), (O('MOTRSrvo_Servo_OS_01'), -5, d(st=6, dur=.35, fin=.15)), (K('impactMetal_002'), -4, {})] for v in range(2)]
R['sn-mort'] = [[(K('explosionCrunch_001'), 0, d(dur=.9, fin=.6)), (K('laserLarge_002'), -5, d(st=-10, dur=.5, fin=.3)), (O('MOTRSrvo_Servo_OS_01'), -4, d(st=-9, dur=1.2, fin=.7, dt=.1)), (O('METLImpt_BucketDrop_OS_01'), -3, d(dt=.7, st=-6)), (S('misc_11'), -11, d(dt=1.0, st=-5)), d(chaleur=2.2, salle=(1., 3600, .22))]]
R['coup-heros'] = [[(O(f'FGHTImpt_PunchHarder_OS_0{v + 1}'), 0, d(dur=.7, fin=.3, hp=70)), (O(f'GOREBone_SkullCracking_OS_0{v % 2 + 1}'), -4, d(dur=.4, fin=.25, hp=300, lp=6000, vif=True)), (I(f'impactPlate_medium_00{v}'), -3, d(st=-2, hp=250, vif=True)), (O('OBJBag_KnapsackNylonClose_OS_01'), -9, d(deb=.3 + v * .05, dur=.3, fin=.2, lp=5000)), d(chaleur=2.4)] for v in range(3)]
R['fissure'] = [[(O(['GLASBrk_WindowPaneSmallBreak_OS_01', 'GLASBrk_GlassBottleBreak_OS_01', 'GLASBrk_WindowPaneSmallBreak_OS_01'][v]), -3, d(st=-3 * v - 1, lp=9000)), (I(f'impactGlass_heavy_00{v}'), 0, d(st=-4)), (O(f'FGHTImpt_PunchHarder_OS_0{v + 2}'), -1, {}), (O('GOREBone_BonesBreaking_OS_01'), -13, d(dt=.15, st=3, dur=.8, fin=.4))] for v in range(3)]
R['mort-creature'] = [[(O(f'CREAHmn_{["TrollDeath_OS_01", "TrollDeath_OS_02", "OgreDeath_OS_03"][v]}'), 0, d(st=-5, dur=1.4, fin=.6)), (C2(f'die_0{v + 1}'), -6, d(st=-5)), (O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), -7, d(dt=.05, st=-4, dur=.6, fin=.3)), (O('OBJBag_ToolBagDrop_OS_01'), -6, d(dt=.95, st=-5)), (I(f'impactPlate_heavy_00{v}'), -12, d(dt=.97, st=-9, lp=1600)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 1}'), -13, d(dt=1., dur=1, fin=.5, st=-4))] for v in range(3)]
R['sentinelle-reveil'] = [[(O('MOTRSrvo_Servo_OS_01'), 0, d(dur=1.4, fin=.4)), (O('UIAlert_ScifiTraditionalError_OS_01'), -4, d(dt=.5, st=-4)), (O('MECHLvr_LeverPull_OS_05'), -3, d(dt=.2))]]
R['stimpak'] = [[(O('MECHSwtch_SwitchSmallOn_OS_02'), -3, d(lp=2600)), (O('MACHInd_Hydraulic_OS_01'), -5, d(deb=2.7, dur=.5, fin=.3, st=7, hp=300, dt=.1, lp=2600)), (O('HMNBrth_MaleBreathing_OS_01'), -2, d(deb=.3, dur=1.5, fin=.5, dt=.35, lp=2600))]]
R['sonde'] = [[(O('UIClick_ScifiTraditionalConfirm_OS_01'), 0, d(st=-5)), (K('forceField_004'), 0, d(st=7)), (O('DSGNImpt_ImpactCreepyReverb_OS_01'), -8, d(dt=.05, dur=2, fin=1.4, st=5))]]
R['lampe'] = [[(O(f'MECHSwtch_SwitchSmall{["On", "Off"][v]}_OS_02'), 0, {}), (O('VEHMech_CarShiftStick_OS_01'), -12, d(st=6))] for v in range(2)]
R['heurt'] = [[(I(f'impactSoft_heavy_00{v}'), 0, d(st=-2)), (I(f'impactPlate_medium_00{v}'), -7, d(st=-7))] for v in range(3)]
R['coeur'] = [[(I('impactSoft_heavy_001'), 0, d(st=-14, lp=160)), (I('impactSoft_heavy_002'), -4, d(st=-16, lp=140, dt=.24))]]
R['neon'] = [[(S(f'misc_{["08", "10"][v]}'), 0, d(st=-5, lp=6000, dur=.35, fin=.15)), (K('forceField_000'), -8, d(st=12, dur=.3))] for v in range(2)]
R['alarme'] = [[(O('UIAlert_ScifiTraditionalError_OS_01'), 0, d(st=-2)), (O('UIAlert_ScifiHightechError_OS_01'), -5, d(st=-5)), (O('UIAlert_ScifiHightechError_OS_01'), -5, d(st=-5, dt=.32))]]
R['courant'] = [[(O('MECHLvr_LeverPull_OS_01'), 0, {}), (O('MACHHvac_HVACOn_OS_01'), -1, d(dt=.5, dur=3.4, fin=1.5, st=5)), (K('spaceEngineLow_004'), -4, d(dt=.9, dur=3, fin=1.6)), (S('misc_11'), -14, d(dt=.7, st=-6)), (S('misc_08'), -14, d(dt=1.3, st=-6)), (O('UIClick_ScifiTraditionalOpen_OS_01'), -8, d(dt=2.4))]]
R['radio'] = [[(O('MECHSwtch_SwitchSmallOn_OS_01'), 0, d(hp=500, lp=4000)), (O('HMNBrth_MaleBreathing_OS_01'), -9, d(deb=2 + v, dur=.35, fin=.2, hp=900, lp=3200))] for v in range(2)]
R['purge'] = [[(K('thrusterFire_002'), 0, d(dur=3, fin=2, hp=150, lp=7000)), (O('DOORMetl_HatchOpen_OS_01'), -2, d(st=-3)), (O('MACHInd_Hydraulic_OS_01'), -5, d(dur=2.5, fin=1)), (O('METLFric_ScratchCreepyReverb_OS_02'), -14, d(dt=.6, st=-5))]]
R['fusee-main'] = [[(B('fw_02'), -2, d(lp=8000)), (K('thrusterFire_004'), -7, d(hp=700, lp=8000, dur=1.6, fin=1.2)), (O('MECHSwtch_SwitchSmallOn_OS_01'), -5, {})]]
R['station-tic'] = [[(O(f'METLImpt_MetalHitSurface_OS_0{[1, 3, 4, 5][v]}'), 0, d(st=-10, lp=1500)), (O('DOORMetl_HatchClose_OS_01'), -9, d(st=-7, lp=900))] for v in range(4)]
# --- Aux commandes : l'espace ne porte rien, tout arrive par la coque, sourd et lourd ---
R['tourelle-tir'] = [[(B('shot_03'), -2, d(st=-4 + v * .4, hp=1500, lp=6000, dur=.07, fin=.05, vif=True)), (B('shot_03'), 0, d(st=-8 + v * .5, dur=.3, fin=.15, lp=5200, vif=True)), (B(f'cannon_0{4 + v % 2}'), -1, d(st=-6 + v * .4, dur=.5, fin=.3, lp=3200, vif=True)), (I(f'impactPlate_heavy_00{v}'), -9, d(dt=.01, st=-11, lp=1400)), (O(f'MECHLvr_LeverPull_OS_0{3 + v % 3}'), -13, d(dt=.09, dur=.16, fin=.08, st=-3, lp=4200)), (Y.sourd(120, 44, .08), -6, {}), d(chaleur=2.6, claque=.45)] for v in range(5)]
R['tourelle-chauffe'] = [[(O('UIAlert_MetalError_OS_01'), -8, d(st=-7, lp=2600)), (K('thrusterFire_002'), 0, d(dur=1.7, fin=1.4, hp=500, lp=6500, st=4)), *[(I(f'impactMetal_light_00{i % 5}'), -13 - i, d(dt=.35 + i * .19 + .05 * (i % 3), st=3 - i, lp=5000)) for i in range(6)]]]
R['essaim-touche'] = [[(I(f'impactPunch_heavy_00{v}'), 0, d(st=-4, hp=90, lp=3200)), (O(f'GOREBone_BonesBreaking_OS_0{v % 3 + 1}'), -1, d(st=-4, dur=.3, fin=.18, hp=250, lp=5200, vif=True)), (I(f'impactMining_00{v}'), -8, d(st=-4, lp=3600, vif=True)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v % 3 + 1}'), -6, d(dt=.015, st=-5, hp=200, dur=.3, fin=.2, lp=3400)), d(chaleur=2.4)] for v in range(4)]
R['essaim-meurt'] = [[(B(f'bang_0{[7, 2, 9, 4][v]}'), 0, d(st=-7, lp=3200, dur=1.1, fin=.7)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v % 3 + 1}'), -3, d(dt=.03, st=-7, dur=.9, fin=.5, lp=3000)), (O(f'GOREBone_BonesBreaking_OS_0{(v + 1) % 3 + 1}'), -5, d(dt=.06, st=-9, lp=2800)), (C(f'scream_0{v % 2 + 1}'), -10, d(st=-13, lp=2200, dur=1.4, fin=.8)), (K('lowFrequency_explosion_001'), -4, d(st=-2)), d(chaleur=2.2)] for v in range(4)]
R['essaim-passe'] = [[(O(f'WHSH_WhooshMedium_OS_0{v % 3 + 1}'), 0, d(st=-11 + v, lp=2400)), (C2(f'bug_1{v % 3}'), -7, d(dt=.12, st=-11, lp=2600)), (C('monster_01'), -11, d(dt=.05, st=-10 + v, lp=1800, dur=.8, fin=.5)), (K('spaceEngineSmall_002'), -9, d(st=-3 - v, dur=.9, fin=.7, lp=1500))] for v in range(4)]
R['essaim-crache'] = [[(C(f'spit_0{v + 1}'), 0, d(st=-9, lp=3400)), (O(f'WHSH_WhooshMedium_OS_0{v + 1}'), -5, d(st=-7, dur=.5, fin=.3, lp=2600)), (O('CREAMnstr_CreatureCreepy_OS_01'), -9, d(deb=.9, st=-7, dur=.6, fin=.4, lp=2000))] for v in range(3)]
R['essaim-appel'] = [[(O(f'CREAHmn_GiantDeath_OS_0{v + 2}'), 0, d(st=-9, dur=2.6, fin=1.6, lp=1500)), (O(f'CREAMnstr_CreatureCreepyReverb_OS_0{v + 2}'), -3, d(st=-8, dur=2.8, fin=1.4, lp=2200)), (Y.grouillement(), -10, d(dt=.3, lp=2600)), d(chaleur=2.2)] for v in range(2)]
# Les autres familles. Squatteurs : de la tôle qu'on traîne, des pattes qui cognent dedans.
R['squatteurs-touche'] = [[(I(f'impactPlate_heavy_00{v}'), 0, d(st=-3, hp=120, lp=4200, vif=True)), (O(f'METLImpt_MetalHitSurface_OS_0{[1, 3, 5][v]}'), -2, d(st=-5, dur=.4, fin=.3, lp=4200, vif=True)), (I(f'impactPunch_heavy_00{v}'), -6, d(st=-7))] for v in range(3)]
R['squatteurs-meurt'] = [[(B(f'bang_0{[7, 4][v]}'), 0, d(st=-7, lp=3000, dur=1.1, fin=.7)), (O(f'METLImpt_BucketDrop_OS_01'), -5, d(dt=.12, st=-9 - v, lp=2400)), (O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), -5, d(dt=.05, st=-9, lp=2800)), (O(f'METLFric_ScratchCreepy_OS_0{v + 1}'), -9, d(dt=.2, st=-11, dur=1.3, fin=.8, lp=2000)), (K('lowFrequency_explosion_001'), -4, d(st=-2)), d(chaleur=2.2)] for v in range(2)]
R['squatteurs-passe'] = [[(O(f'WHSH_WhooshMedium_OS_0{v + 1}'), 0, d(st=-12, lp=2000)), (O(f'METLFric_ScratchCreepy_OS_0{v % 2 + 1}'), -7, d(dt=.05, deb=.2 * v, st=-12, dur=1.0, fin=.6, lp=1900)), *[(I(f'impactPlate_light_00{(i + v) % 5}'), -9 - i, d(dt=.10 + i * .13 + .03 * ((i + v) % 2), st=-9, lp=2200)) for i in range(5)]] for v in range(3)]
R['squatteurs-crache'] = [[(B(f'cannon_0{4 + v}'), 0, d(st=-7, dur=.5, fin=.35, lp=2400)), (O('MECHLvr_LeverPull_OS_04'), -8, d(dt=.02, st=-6, dur=.3, fin=.15, lp=2400)), (I(f'impactPlate_medium_00{v}'), -7, d(st=-8, lp=2200))] for v in range(2)]
R['squatteurs-appel'] = [[(O('METLFric_ScratchCreepyReverb_OS_01'), 0, d(st=-13, dur=2.8, fin=1.4, lp=1500)), (O('CREAHmn_OgreDeath_OS_01'), -4, d(st=-13, dur=2.2, fin=1.2, lp=1300)), *[(I(f'impactPlate_heavy_00{i % 5}'), -8 - i, d(dt=.35 + i * .24, st=-12, lp=1300)) for i in range(5)], d(chaleur=2.2)]]
# Abyssaux : sourd, comme entendu sous l'eau ; des claquements de dents.
R['abyssaux-touche'] = [[(I(f'impactSoft_heavy_00{v}'), 0, d(st=-1, hp=110, lp=2600)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 1}'), 0, d(st=-6, dur=.35, fin=.2, hp=180, lp=3200)), (O(f'WATRPlmb_ToiletFlushEuropean_OS_01'), -14, d(deb=.6 + v * .3, st=-6, dur=.35, fin=.25, lp=1200))] for v in range(3)]
R['abyssaux-meurt'] = [[(O('DSGNImpt_ImpactCreepyReverb_OS_01'), 0, d(st=-5 - v, dur=1.6, fin=1.0, lp=1300)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 2}'), -2, d(dt=.03, st=-12, dur=1.0, fin=.6, lp=1900)), (O('WATRBubl_WaterBubbles_LOOP_01'), -5, d(dt=.25, deb=1 + v * 2, st=-8, dur=1.3, fin=1.0, lp=1500)), (O(f'GLASBrk_GlassBottleBreak_OS_01'), -13, d(dt=.06, st=-10, lp=2600)), (K('lowFrequency_explosion_001'), -4, d(st=-4)), d(chaleur=2.)] for v in range(2)]
R['abyssaux-passe'] = [[(O(f'WHSH_WhooshMedium_OS_0{v + 1}'), 0, d(st=-15, lp=1200)), (O('AMBUndwtr_Underwater_LOOP_01'), -4, d(deb=2 + v * 3, st=-3, dur=1.2, fin=.9, lp=1400)), *[(O(f'GOREBone_SkullCracking_OS_0{(i + v) % 2 + 1}'), -10 - i * 2, d(dt=.22 + i * .12, st=-6, dur=.10, fin=.07, lp=2400)) for i in range(4)]] for v in range(3)]
R['abyssaux-crache'] = [[(O('WATRBubl_WaterBubbles_LOOP_01'), -2, d(deb=3 + v * 2, st=-3, dur=.5, fin=.35, lp=1900)), (O('DSGNImpt_ImpactCreepyReverb_OS_03'), 0, d(st=-2 + v, dur=.7, fin=.5, lp=1500)), (C(f'spit_0{v + 1}'), -7, d(st=-13, lp=2000))] for v in range(2)]
R['abyssaux-appel'] = [[(O('CREAHmn_GiantDeath_OS_01'), 0, d(st=-17, dur=3.2, fin=1.9, lp=800)), (O('AMBUndwtr_Underwater_LOOP_01'), -7, d(deb=5, st=-6, dur=3.2, fin=1.6, lp=900)), (O('MUSCStr_StringsCreepy_OS_01'), -13, d(st=-19, dur=2.8, fin=1.6, lp=900)), d(chaleur=2., salle=(1.6, 1200, .5))]]
# Ombres : presque rien, un souffle, et des mots qu'on ne comprend pas.
R['ombres-touche'] = [[(I(f'impactPunch_medium_00{v}'), 0, d(st=-6, lp=2200)), (O(f'SWSH_Swoosh_OS_0{v + 1}'), -4, d(st=-6, dur=.35, fin=.22, hp=300, lp=4200)), (O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), -3, d(st=-7, dur=.3, fin=.18, hp=250, lp=4500, vif=True))] for v in range(3)]
R['ombres-meurt'] = [[(O('VOXWhsp_WhispersCreepyReverb_OS_01'), -2, d(deb=1 + v * 2, st=-9, dur=1.5, fin=1.1, lp=2000)), (B(f'bang_0{[9, 6][v]}'), 0, d(st=-10, lp=2000, dur=1.2, fin=.8)), (O('HMNBrth_MaleBreathing_OS_01'), -4, d(dt=.2, deb=.3, st=-12, dur=1.2, fin=.9, lp=1500)), (O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), -7, d(dt=.05, st=-11, lp=2400)), (K('lowFrequency_explosion_001'), -4, d(st=-5)), d(chaleur=2.)] for v in range(2)]
R['ombres-passe'] = [[(O(f'WHSH_WhooshMedium_OS_0{v + 1}'), -2, d(st=-14, lp=1700)), (O('VOXWhsp_WhispersCreepy_OS_01'), 0, d(deb=.5 + v * 1.4, st=-10, dur=1.2, fin=.8, lp=2200)), (O('HMNBrth_FemaleBreathing_OS_01'), -6, d(deb=.4 + v * .5, st=-14, dur=1.0, fin=.7, lp=1600))] for v in range(3)]
R['ombres-crache'] = [[(O(f'SWSH_Swoosh_OS_0{v + 3}'), 0, d(st=-11, dur=.7, fin=.45, lp=2000)), (O('VOXWhsp_WhispersCreepy_OS_01'), -5, d(deb=4 + v, st=-13, dur=.6, fin=.4, lp=1900)), (C(f'spit_0{v + 1}'), -9, d(st=-12, lp=2200))] for v in range(2)]
R['ombres-appel'] = [[(O('VOXWhsp_WhispersCreepyReverb_OS_01'), 0, d(st=-14, dur=3.2, fin=1.6, lp=1600)), (O('VOXMale_GroanCreepy_OS_01'), -3, d(dt=.2, st=-16, dur=3.0, fin=1.8, lp=1000)), (O('DSGNDron_DroneCreepy_OS_01'), -6, d(deb=7, st=-13, dur=3.2, fin=1.8, lp=700)), d(chaleur=2., salle=(1.8, 1400, .5))]]
R['nid-poche'] = [[(O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 1}'), 0, d(st=-9, lp=3000)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{(v + 1) % 3 + 1}'), -3, d(dt=.16, st=-13, lp=2200)), (B('bang_06'), -2, d(st=-10, lp=1800, dur=1.6, fin=1.1)), (O('OBJBag_CanvasCaseDrop_OS_01'), -6, d(dt=.05, st=-9, lp=2400)), (O(f'CREAHmn_GiantHurt_OS_0{v + 1}'), -6, d(dt=.22, st=-10, dur=2.2, fin=1.3, lp=1600)), d(chaleur=2.4)] for v in range(3)]
R['nid-meurt'] = [[(O('CREAHmn_GiantDeathScream_OS_01'), 0, d(st=-10, dur=4.6, fin=2.4, lp=1700)), (B('bang_06'), -1, d(dt=.5, st=-11, lp=1800)), (O('GORESqsh_BloodSquishSlimy_OS_02'), -5, d(dt=.7, st=-15, lp=1800)), (B('bang_10'), -3, d(dt=1.7, st=-11, lp=1600)), (K('lowFrequency_explosion_000'), 0, d(dt=1.65, st=-5)), (K('explosionCrunch_004'), -7, d(dt=2.6, st=-9, lp=1500)), d(chaleur=2.2)]]
R['coque-plie'] = [[(O(f'METLFric_ScratchCreepy{["", "Reverb", "", "Reverb"][v]}_OS_0{v % 2 + 1}'), 0, d(st=-13 - v, dur=2.2, fin=1.2, lp=1500)), (O('DOORMetl_HatchClose_OS_01'), -7, d(dt=.4 + v * .2, st=-13, lp=700)), (I(f'impactPlate_heavy_00{v}'), -10, d(dt=.7 + v * .15, st=-14, lp=900))] for v in range(4)]
R['tracteur-clic'] = [[(O('CHAINMvmt_ChainsCreepy_OS_01'), -8, d(dur=.3, fin=.15, st=-3, lp=2600)), (I(f'impactMetal_heavy_00{v}'), 0, d(dt=.03, st=-6, lp=2600)), (O('MECHLvr_LeverPull_OS_05'), -4, d(dt=.02, st=-3, lp=3600))] for v in range(2)]
R['jet'] = [[(K(f'thrusterFire_00{[2, 4, 2][v]}'), 0, d(deb=.1 + v * .25, dur=.34, fin=.24, hp=260, lp=3400, st=2 + v)), (O('MECHSwtch_SwitchSmallOff_OS_01'), -13, d(st=-7, lp=2400))] for v in range(3)]
R['contact'] = [[(K('computerNoise_002'), -9, d(dur=.25, fin=.12, lp=3000)), (O('UIClick_ScifiTraditionalConfirm_OS_01'), 0, d(st=-9 + 2 * v, lp=2600)), (O('MECHSwtch_SwitchSmallOn_OS_01'), -9, d(st=-4, lp=3000))] for v in range(2)]
# --- Interface ---
R['survol'] = [[(O('MECHSwtch_SwitchSmallOff_OS_02'), 0, d(st=5 + v, dur=.06, fin=.03, lp=7000))] for v in range(2)]
R['clic'] = [[(O('UIClick_MetalConfirm_OS_01'), 0, d(st=v, dur=.32, fin=.15)), (O('MECHSwtch_SwitchSmallOn_OS_02'), -9, d(st=-3, lp=6000))] for v in range(2)]
R['fenetre'] = [[(O('UIClick_ScifiTraditionalOpen_OS_01'), 0, {}), (O('DOORHdwr_SlidingDoorLock_OS_01'), -9, d(st=2)), (O('WHSH_WhooshSmall_OS_01'), -10, {})]]
R['achat'] = [[(O('UIClick_MetalOpen_OS_01'), 0, {}), (O('UIClick_ScifiTraditionalConfirm_OS_01'), -2, d(dt=.18, st=2)), (O('MECHLvr_LeverPull_OS_06'), -5, {})]]
R['refus'] = [[(O('UIAlert_MetalError_OS_01'), -4, d(st=-4, lp=5000)), (O('UIAlert_ScifiHightechError_OS_01'), 0, d(st=-6))]]

# --- Crises, chapitre ---
R['crise'] = [[(O('DSGNImpt_ImpactCreepyReverb_OS_01'), 0, d(dur=2.2, fin=1.3)), (O('UIAlert_ScifiTraditionalError_OS_01'), -4, d(dt=.15, st=-5)), (O('UIAlert_ScifiTraditionalError_OS_01'), -5, d(dt=.75, st=-5)), (K('lowFrequency_explosion_000'), -5, d(st=-2))]]
R['indice'] = [[(O('MECHSwtch_SwitchSmallOn_OS_01'), -3, {}), (K('computerNoise_002'), -13, d(dur=.7, fin=.3, lp=6000)), (O('UIClick_ScifiTraditionalConfirm_OS_01'), 0, d(dt=.35, st=-3)), (O('UIClick_ScifiTraditionalConfirm_OS_01'), -3, d(dt=.7, st=2)), (K('forceField_004'), -11, d(dt=.35, st=3))]]
R['revelation'] = [[(K('spaceEngineLarge_003'), -4, d(inv=True, dur=1.7, fin=.1, st=-2)), (O('DSGNImpt_ImpactCreepyReverb_OS_02'), 0, d(dt=1.6, dur=2.8, fin=2)), (K('lowFrequency_explosion_000'), -1, d(dt=1.6, st=-3)), (O('CREAMnstr_CreatureCreepyReverb_OS_03'), -7, d(dt=1.9, st=-5, dur=2.4, fin=1.4))]]
R['faisceau'] = [[(O('MECHLvr_LeverPull_OS_01'), -4, d(st=-4, lp=3500)), (O('MACHHvac_HVACOn_OS_01'), -2, d(dt=.45, dur=4.2, fin=2, st=2)), (K('spaceEngineLarge_003'), -5, d(dt=.6, inv=True, dur=1.7, fin=.1)), (O('DOORMetl_HatchOpen_OS_01'), -3, d(dt=2.2, st=-6)), (K('lowFrequency_explosion_001'), 0, d(dt=2.25, st=-2)), (K('forceField_001'), -2, d(dt=2.3, st=-7)), (K('spaceEngineLow_004'), -5, d(dt=2.3, dur=3.4, fin=2.6))]]

T = {
    'boucle-laser': ([(K('engineCircular_003'), 0, d(st=4, hp=120, lp=5200)), (K('spaceEngineSmall_002'), -7, d(st=7, lp=6000)), (S('loop_machine_02'), -14, d(st=5, lp=5000))], 4),
    'boucle-roche': ([(O('TOOLPowr_CircularSaw_OS_01'), 0, d(deb=1, dur=1.6, st=-14, lp=3000)), (O('METLFric_ScratchCreepy_OS_01'), -9, d(st=-9, lp=2200))], 4),
    'boucle-distorsion': ([(Y.poussee(8), -5, d(hp=60, lp=1500)), (Y.turbine(8, 146.8, .8), -9, d(lp=1800)), (K('spaceEngineLow_001'), -7, d(st=-5, lp=300))], 6),
    'boucle-tracteur': ([(O('MACHMisc_MachineHum_LOOP_01'), 0, d(st=-5, hp=60, lp=1200)), (K('spaceEngineLow_002'), -5, d(st=3, hp=60, lp=900)), (O('CHAINMvmt_ChainsCreepy_OS_01'), -20, d(st=-4, lp=2600))], 8),
    'boucle-reacteur': ([(Y.ralenti(), 0)], 7),
    'boucle-poussee': ([(Y.poussee(), 0)], 5),
    'boucle-epave': ([(O('AMBInd_RoomToneMachineRoom_LOOP_01'), 0, d(st=-3, lp=1800)), (O('DSGNDron_DroneCreepy_OS_01'), -15, d(deb=6, st=-10, lp=700)), (O('MACHMisc_MachineHum_LOOP_01'), -14, d(st=-7, lp=600))], 16),
    'boucle-station': ([(O('MACHHvac_HVAC_LOOP_01'), 0), (O('AMBInd_RoomToneMachineRoom_LOOP_01'), -3), (O('MACHMisc_MachineGeneric_LOOP_01'), -9)], 14),
    # Le trou noir : la marée tire sur la tôle. La faille : l'air qui se déchire, au loin. La porte : une très vieille machine qui tourne encore.
    'boucle-trounoir': ([(K('spaceEngineLow_004'), 0, d(st=-10, lp=420)), (O('DSGNDron_DroneCreepy_OS_01'), -3, d(deb=4, st=-12, lp=600)), (O('METLFric_ScratchCreepyReverb_OS_01'), -15, d(st=-17, lp=700)), (Y.poussee(12), -9, d(lp=260))], 14),
    'boucle-faille': ([(O('DSGNDron_DroneCreepy_OS_01'), -4, d(deb=9, st=-3, lp=1500)), (S('loop_machine_02'), -13, d(st=-9, lp=1800)), (Y.poussee(10), -6, d(hp=200, lp=1300)), (K('forceField_000'), -16, d(st=-9, lp=2200))], 11),
    'boucle-porte': ([(O('MACHMisc_MachineHum_LOOP_01'), 0, d(st=-13, lp=700)), (K('spaceEngineLow_002'), -2, d(st=-7, lp=420)), (K('engineCircular_003'), -14, d(st=-14, lp=1200)), (O('CHAINMvmt_ChainsCreepy_OS_01'), -20, d(st=-12, lp=1100))], 12),
    # Le nid, vivant : ça respire, ça grouille, contre la coque.
    'boucle-nid': ([(O('HMNBrth_MaleBreathing_OS_01'), 0, d(st=-15, lp=900)), (Y.grouillement(11), -7, d(st=-5, lp=2000)), (O('DSGNDron_DroneCreepy_OS_01'), -5, d(deb=6, st=-14, lp=420)), (C2('snore_02'), -9, d(st=-12, lp=900))], 13),
    'boucle-souffle': ([(O('HMNBrth_MaleBreathing_OS_01'), 0, d(hp=180, lp=2200))], 9),
}


LOTS = 3


def principal():
    os.makedirs(ICI, exist_ok=True)
    sortie = os.path.join(SRC, 'sortie')
    liste = [(n, [melanger(c, duree=6) for c in v]) for n, v in R.items()] + [(n, [boucle(*v)]) for n, v in T.items()]
    # En trois fichiers de même longueur : un seul, décodé d'un coup, figeait l'image au premier clic.
    longs, lots, total = [0] * LOTS, [[] for _ in range(LOTS)], 0
    for n, v in sorted(liste, key=lambda e: -sum(map(len, e[1]))):
        i = longs.index(min(longs)); lots[i].append((n, v)); longs[i] += sum(map(len, v))
    plans = []
    for i, lot in enumerate(lots):
        morceaux, place, t = [], {}, 0
        def poser(x):
            nonlocal t
            deb = t; morceaux.append(x); morceaux.append(np.zeros(int(.06 * SR))); t += len(x) + int(.06 * SR)
            return [round(deb / SR, 5), round(len(x) / SR, 5)]
        top = np.zeros(int(.4 * SR)); top[int(.2 * SR):int(.2 * SR) + 40] = 0.95   # le top : front raide à 0,2 s
        poser(top)
        for n, v in lot:
            place[n] = [poser(x) for x in v]
            if 'ecoute' in sys.argv:
                os.makedirs(sortie, exist_ok=True)
                for k, x in enumerate(v):
                    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', f'{sortie}/{n}-{k}.ogg'], input=x.astype(np.float32).tobytes())
        tout = np.concatenate(morceaux).astype(np.float32); total += len(tout) / SR
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(ICI, f'banque{i}.mp3')], input=tout.tobytes(), check=True)
        plans.append(place)
    json.dump({'top': 0.2, 'lots': plans}, open(os.path.join(ICI, 'banque.json'), 'w'), separators=(',', ':'))
    print(sum(map(len, plans)), 'sons,', sum(len(v) for p in plans for v in p.values()), 'versions,', round(total), 's')


principal()
