"""Bruitages : assemble de vrais enregistrements en une seule banque (assets/bruits/).

    python3 outils/bruitages/bruitages.py DOSSIER [ecoute]

DOSSIER contient les deux sources (elles ne sont pas dans le dépôt) :
  oculus/  « Oculus Audio Pack 01 », Oculus VR, LLC, licence CC BY 4.0 (crédit obligatoire :
           README.md et écran Options), fichiers OGG de facebookincubator/Meta-open-sound ;
  banque/  dossiers de lavenderdotpet/CC0-Public-Domain-Sounds, domaine public (CC0) :
           sci-fi-sounds et kenney_impactsounds (Kenney), 25-CC0-bang-sfx, 50-cc0-sci-fi-sfx,
           80-CC0-creature-SFX, 80-CC0-creature-sfx-2, 100-cc0-sfx-2 (rubberduck).

Chaque son est une superposition de couches (une attaque, un corps, un grave, une queue), comme
le fait un bruiteur : (fichier, dB, {dt retard, st demi-tons, hp, lp, deb, dur, fin fondu}).
Écrit banque.mp3 (tous les sons bout à bout) et banque.json (place de chacun). Un top au
début du fichier permet au jeu de rattraper le décalage du décodeur MP3 (src/sons.js).
« ecoute » écrit aussi un WAV par son dans DOSSIER/sortie.
"""
import json, os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

SR = 44100
SRC = sys.argv[1]
ICI = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'bruits')
O = lambda n: f'oculus/{n}'
K = lambda n: f'banque/sci-fi-sounds/Audio/{n}'
I = lambda n: f'banque/kenney_impactsounds/Audio/{n}'
B = lambda n: f'banque/25-CC0-bang-sfx/{n}'
S = lambda n: f'banque/50-cc0-sci-fi-sfx/{n}'
C = lambda n: f'banque/80-CC0-creature-SFX/{n}'
C2 = lambda n: f'banque/80-CC0-creature-sfx-2/{n}'
_mem = {}


def lire(n):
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


def couche(n, db, dt=0, st=0, hp=None, lp=None, deb=0, dur=None, fin=None, inv=False):
    x = lire(n)[int(deb * SR):]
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


def melanger(couches, chaleur=1.6, duree=None):
    l = [couche(c[0], c[1], **(c[2] if len(c) > 2 else {})) for c in couches]
    y = np.zeros(max(d + len(x) for d, x in l) + 200)
    for d, x in l:
        y[d:d + len(x)] += x
    y /= np.abs(y).max() + 1e-9
    y = np.tanh(y * chaleur) / np.tanh(chaleur)          # colle les couches, épaissit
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
R['boost'] = [[(K('thrusterFire_002'), 0, d(deb=1 + v, dur=1.3, fin=1.0, hp=70, lp=7000)), (S('rocket_01'), -3, d(st=3, dur=1.2, fin=.6)), (O(f'WHSH_WhooshMedium_OS_0{v + 1}'), -7, d(st=-9))] for v in range(2)]
R['distorsion-charge'] = [[(K('spaceEngineLarge_003'), -3, d(dur=1.8, inv=True, fin=.1, st=5)), (K('lowFrequency_explosion_000'), -3, d(inv=True, dur=1.8, st=2)), (S('teleport_02'), 0, d(dt=.15)), (O('DSGNImpt_ImpactCreepyReverb_OS_03'), -8, d(inv=True, deb=1.6, dur=1.8))]]
R['distorsion-depart'] = [[(K('lowFrequency_explosion_000'), 0, {}), (B('cannon_01'), -5, d(st=-5)), (O('DSGNImpt_ImpactCreepyReverb_OS_02'), -3, d(dur=2.4, fin=1.5)), (K('thrusterFire_002'), -9, d(dur=1.8, fin=1.6, hp=400, lp=6000))]]
R['distorsion-fin'] = [[(K('thrusterFire_002'), -3, d(deb=2, dur=1.6, fin=1.5, lp=4500)), (K('lowFrequency_explosion_001'), 0, d(dt=.05)), (O('DSGNImpt_ImpactCreepyReverb_OS_01'), -7, d(dur=1.8, fin=1.2))]]
R['roche-eclate'] = [[(I(f'impactMining_00{v}'), 0, d(st=-5)), (B(f'bang_0{[7, 2, 9][v]}'), -4, d(st=-3)), (O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), -11, d(st=-10, dt=.05, lp=4000, dur=.9)), (I(f'impactMining_00{v + 1}'), -8, d(dt=.16, st=-1))] for v in range(3)]
# --- Impacts ---
R['impact-ennemi'] = [[(I(f'impactPunch_heavy_00{v}'), 0, d(st=-2)), (I(f'impactPlate_medium_00{v}'), -8, d(st=-3)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v % 3 + 1}'), -13, d(dur=.22, fin=.1, lp=5000))] for v in range(4)]
R['impact-rocher'] = [[(I(f'impactMining_00{v}'), 0, {}), (B('bang_08'), -9, d(deb=.08))] for v in range(3)]
R['impact-coque'] = [[(I(f'impactPlate_heavy_00{v}'), 0, d(st=-6)), (I(f'impactMetal_heavy_00{v}'), -5, d(st=-7)), (K('impactMetal_001'), -2, {}), (O(f'METLImpt_MetalHitSurface_OS_0{[1, 3, 5][v]}'), -9, d(st=-8, lp=3500)), (O('METLFric_ScratchCreepy_OS_02'), -20, d(st=-5, dt=.1, deb=.6, dur=.7, fin=.5))] for v in range(3)]
R['impact-bouclier'] = [[(K(f'forceField_00{v}'), 0, d(st=4)), (K(f'laserLarge_00{v + 1}'), -9, d(st=4, lp=4000)), (I(f'impactGlass_heavy_00{v}'), -15, d(st=-5, lp=5000)), (K('lowFrequency_explosion_001'), -8, d(st=8))] for v in range(3)]
R['bouclier-tombe'] = [[(K('forceField_001'), 0, d(st=-2)), (O('GLASBrk_WindowPaneSmallBreak_OS_01'), -9, d(st=-7, lp=7000)), (S('teleport_02'), -4, d(deb=.7, st=-4, dur=.9)), (K('lowFrequency_explosion_000'), -3, {}), (S('misc_08'), -13, d(st=-6, dt=.25)), (S('misc_10'), -14, d(st=-7, dt=.5))]]
R['morsure'] = [[(O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), -3, d(dur=.45, fin=.2, lp=7000)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 1}'), -4, d(dur=.4, fin=.2, lp=6000)), (I(f'impactPunch_medium_00{v}'), 0, d(st=-3)), (C2(f'attack_0{[1, 2, 5][v]}'), -9, d(st=-6))] for v in range(3)]
# --- Explosions ---
R['explosion'] = [[(B(f'bang_0{[6, 1, 4][v]}'), 0, d(st=-4)), (K(f'explosionCrunch_00{v + 1}'), -3, d(st=-1, dur=1.6, fin=1.1)), (S('explosion_01'), -2, d(st=-1)), (I(f'impactPlate_heavy_00{v}'), -13, d(dt=.18, st=-6)), (O(f'METLImpt_MetalObjDrop_OS_0{v + 2}'), -20, d(dt=.45, st=-4, lp=5000))] for v in range(3)]
R['explosion-grosse'] = [[(B(f'bang_{["06", "10"][v]}'), 0, d(st=-7)), (K('explosionCrunch_004'), -1, d(st=-3)), (K('lowFrequency_explosion_000'), 0, d(st=-2)), (B(f'cannon_0{v + 1}'), -5, d(dt=.12, st=-6)), (O(f'DSGNImpt_ImpactCreepyReverb_OS_0{v + 1}'), -7, d(dt=.05, dur=3.6, fin=2.5)), (O('METLImpt_MetalObjDrop_OS_04'), -16, d(dt=.7, st=-6)), (O('METLFric_ScratchCreepy_OS_02'), -20, d(dt=.8, st=-9))] for v in range(2)]
R['explosion-vaisseau'] = [[(B('bang_06'), 0, d(st=-7)), (K('explosionCrunch_004'), -1, d(st=-4)), (K('lowFrequency_explosion_000'), 0, d(st=-3)), (B('bang_01'), -2, d(dt=.42, st=-6)), (K('explosionCrunch_003'), -4, d(dt=.42, st=-3)), (B('bang_10'), -4, d(dt=1.05, st=-9)), (O('DSGNImpt_ImpactCreepyReverb_OS_02'), -4, d(dt=.4, dur=3.6, fin=2)), (O('METLFric_ScratchCreepyReverb_OS_02'), -15, d(dt=.9, st=-7)), (O('METLImpt_MetalHitSurface_OS_05'), -13, d(dt=1.4, st=-9)), (O('METLImpt_MetalObjDrop_OS_04'), -12, d(dt=1.9, st=-5))]]
R['nid-vague'] = [[(O(f'CREAMnstr_CreatureCreepyReverb_OS_0{v + 2}'), 0, d(dur=2.6, fin=1)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 2}'), -10, d(st=-6, dur=1.8, fin=.8))] for v in range(2)]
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
R['pas-creature'] = [[(O(f'FEETHmn_ShoeMetalLand_OS_0{v % 2 + 1}'), 0, d(st=-5)), (O(f'METLFric_ScratchCreepy_OS_0{v % 2 + 1}'), -13, d(deb=.5 + v * .2, dur=.45, fin=.2, st=-3)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 1}'), -15, d(dur=.3, lp=4000))] for v in range(3)]
R['porte'] = [[(O('DOORSlid_SlidingDoorOpen_OS_01'), -3, d(st=-3 + v, lp=2600)), (O('MACHInd_Hydraulic_OS_01'), -4, d(deb=.3 + v * .4, dur=.8, fin=.4, st=2, lp=2200)), (O(f'MECHLvr_LeverPull_OS_0{v + 4}'), -4, {}), (O(f'DOORMetl_Hatch{"Open" if v else "Close"}_OS_01'), -2, d(dt=.45, st=-2, dur=1))] for v in range(3)]
R['porte-coup'] = [[(O('DOORMetl_HatchClose_OS_01'), 0, d(deb=.2, st=-2 - v)), (I(f'impactPlate_heavy_00{v}'), -2, d(st=-7)), (K('impactMetal_001'), -3, {}), (O('METLFric_ScratchCreepy_OS_01'), -16, d(dt=.2, st=-4, dur=.8, fin=.4))] for v in range(3)]
R['caisse'] = [[(O('OBJLug_CaseOpen_OS_01'), 0, d(st=-2 + v)), (O(f'MECHLock_DoorUnlockKey_OS_0{v % 2 + 2}'), -11, d(dur=.6, fin=.2, lp=8000)), (O(f'MECHLvr_LeverPull_OS_0{v + 3}'), -3, d(dt=.25)), (O('METLHndl_ElectricBoxOpen_OS_01'), -4, d(dt=.42, st=-3)), (O(f'OBJBag_Knapsack{["Nylon", "Leather", "Nylon"][v]}Open_OS_01'), -15, d(dt=.8, dur=.5, fin=.2, lp=6500))] for v in range(3)]
R['ramasse'] = [[(O('OBJBag_KnapsackNylonClose_OS_01'), -4, d(deb=.4 + v * .1, dur=.45, fin=.2)), (O(f'MECHSwtch_SwitchSmallOn_OS_0{v + 1}'), -4, {}), (O('UIClick_ScifiTraditionalConfirm_OS_01'), -4, d(dt=.12, st=3 + v))] for v in range(2)]
R['console'] = [[(O('UIClick_KeyboardTyping_OS_01'), -4, d(deb=.2 + v * .5, dur=.6, fin=.1)), (O('UIClick_ScifiTraditionalOpen_OS_01'), 0, d(dt=.5)), (S(f'terminal_0{v + 5}'), -17, d(dt=.35, st=-7, lp=5000)), (K('computerNoise_002'), -17, d(dt=.5, dur=.7, fin=.4))] for v in range(2)]
R['grincement'] = [[(O(f'METLFric_ScratchCreepy{"Reverb" if v % 2 else ""}_OS_0{v // 2 + 1}'), 0, d(st=-8 - v, lp=2600)), (O('METLImpt_MetalObjDrop_OS_04'), -9, d(dt=.6 + v * .3, st=-8, lp=1500))] for v in range(4)]
R['goutte'] = [[(I(f'impactGlass_light_00{v}'), 0, d(st=-6, lp=3500)), (C(f'spit_0{v + 1}'), -9, d(st=2, dur=.1))] for v in range(3)]
R['tir-pied'] = [[(B('shot_03'), 0, d(st=-3 + v)), (B(f'cannon_0{3 + v}'), -5, d(dur=.5, fin=.3)), (K('impactMetal_002'), -4, {}), (O(f'BLLTShel_ShellCasingMetal_OS_0{v + 1}'), -20, d(dt=.28, lp=8000, dur=.6, fin=.3)), (O('MECHLvr_LeverPull_OS_04'), -15, d(dt=.12, dur=.3))] for v in range(3)]
R['coup-heros'] = [[(O(f'FGHTImpt_PunchHarder_OS_0{v + 1}'), 0, d(dur=.7, fin=.3)), (O(f'GOREBone_SkullCracking_OS_0{v % 2 + 1}'), -10, d(dur=.6, fin=.3, lp=6000)), (I(f'impactPlate_medium_00{v}'), -8, d(st=-4))] for v in range(3)]
R['fissure'] = [[(O(['GLASBrk_WindowPaneSmallBreak_OS_01', 'GLASBrk_GlassBottleBreak_OS_01', 'GLASBrk_WindowPaneSmallBreak_OS_01'][v]), -3, d(st=-3 * v - 1, lp=9000)), (I(f'impactGlass_heavy_00{v}'), 0, d(st=-4)), (O(f'FGHTImpt_PunchHarder_OS_0{v + 2}'), -1, {}), (O('GOREBone_BonesBreaking_OS_01'), -13, d(dt=.15, st=3, dur=.8, fin=.4))] for v in range(3)]
R['griffe'] = [[(O(f'WHSH_WhooshMedium_OS_0{v + 1}'), -2, d(st=-3)), (O(f'WEAPSwrd_SwordScrape_OS_0{v % 2 + 1}'), -9, d(dur=.5, fin=.3, st=-5)), (O(f'CREAHmn_OgreHurt_OS_0{v + 1}'), -3, d(st=-5, dur=.6, fin=.3))] for v in range(3)]
R['mort-creature'] = [[(O(f'CREAHmn_OgreDeath_OS_0{v + 1}'), 0, d(st=-6)), (O(f'GOREBone_BonesBreaking_OS_0{v + 1}'), -8, d(dt=.35, st=-4)), (O('OBJBag_ToolBagDrop_OS_01'), -3, d(dt=.8, st=-3)), (O(f'GORESqsh_BloodSquishSlimy_OS_0{v + 1}'), -13, d(dt=.8, dur=1, fin=.6))] for v in range(3)]
R['rale'] = [[(O(f'CREAMnstr_CreatureCreepy_OS_0{v + 1}'), 0, d(st=-3)), (O(f'CREAHmn_OgreEffort_OS_01'), -7, d(st=-9 - v, dt=.2)), (O('GOREBone_BonesBreaking_OS_02'), -13, d(dt=.5, st=-3))] for v in range(3)]
R['cri'] = [[(O('CREAHmn_TrollDeathScream_OS_01'), 0, d(st=1 - 3 * v, dur=1.6, fin=.6)), (C(f'scream_0{v + 1}'), -7, d(st=-5)), (O(f'CREAMnstr_CreatureCreepyReverb_OS_0{v * 2 + 1}'), -8, d(dur=2, fin=1))] for v in range(2)]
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
# --- Interface ---
R['survol'] = [[(O('MECHSwtch_SwitchSmallOff_OS_02'), 0, d(st=5 + v, dur=.06, fin=.03, lp=7000))] for v in range(2)]
R['clic'] = [[(O('UIClick_MetalConfirm_OS_01'), 0, d(st=v, dur=.32, fin=.15)), (O('MECHSwtch_SwitchSmallOn_OS_02'), -9, d(st=-3, lp=6000))] for v in range(2)]
R['fenetre'] = [[(O('UIClick_ScifiTraditionalOpen_OS_01'), 0, {}), (O('DOORHdwr_SlidingDoorLock_OS_01'), -9, d(st=2)), (O('WHSH_WhooshSmall_OS_01'), -10, {})]]
R['achat'] = [[(O('UIClick_MetalOpen_OS_01'), 0, {}), (O('UIClick_ScifiTraditionalConfirm_OS_01'), -2, d(dt=.18, st=2)), (O('MECHLvr_LeverPull_OS_06'), -5, {})]]
R['refus'] = [[(O('UIAlert_MetalError_OS_01'), -4, d(st=-4, lp=5000)), (O('UIAlert_ScifiHightechError_OS_01'), 0, d(st=-6))]]

# --- Greffes, crises, chapitre ---
R['greffe-offre'] = [[(O('CREAMnstr_CreatureCreepy_OS_02'), -9, d(st=-6, dur=1.6, fin=.8, lp=2500)), (O('GORESqsh_BloodSquishSlimy_OS_02'), -3, d(st=-5, dur=.9, fin=.4, lp=4000)), (O('UIClick_ScifiTraditionalOpen_OS_01'), -2, d(dt=.35, st=-6, lp=2200))]]
R['greffe'] = [[(O('MECHLvr_LeverPull_OS_05'), 0, d(st=-4, lp=2400)), (O('GORESqsh_BloodSquishSlimy_OS_01'), -2, d(dt=.12, st=-5, dur=.7, fin=.3, lp=2400)), (O('GOREBone_BonesBreaking_OS_02'), -8, d(dt=.18, st=-5, dur=.5, fin=.2, lp=2400)), (O('MACHInd_Hydraulic_OS_01'), -7, d(dt=.4, dur=.7, fin=.4, lp=2400))]]
R['crise'] = [[(O('DSGNImpt_ImpactCreepyReverb_OS_01'), 0, d(dur=2.2, fin=1.3)), (O('UIAlert_ScifiTraditionalError_OS_01'), -4, d(dt=.15, st=-5)), (O('UIAlert_ScifiTraditionalError_OS_01'), -5, d(dt=.75, st=-5)), (K('lowFrequency_explosion_000'), -5, d(st=-2))]]
R['indice'] = [[(O('MECHSwtch_SwitchSmallOn_OS_01'), -3, {}), (K('computerNoise_002'), -13, d(dur=.7, fin=.3, lp=6000)), (O('UIClick_ScifiTraditionalConfirm_OS_01'), 0, d(dt=.35, st=-3)), (O('UIClick_ScifiTraditionalConfirm_OS_01'), -3, d(dt=.7, st=2)), (K('forceField_004'), -11, d(dt=.35, st=3))]]
R['revelation'] = [[(K('spaceEngineLarge_003'), -4, d(inv=True, dur=1.7, fin=.1, st=-2)), (O('DSGNImpt_ImpactCreepyReverb_OS_02'), 0, d(dt=1.6, dur=2.8, fin=2)), (K('lowFrequency_explosion_000'), -1, d(dt=1.6, st=-3)), (O('CREAMnstr_CreatureCreepyReverb_OS_03'), -7, d(dt=1.9, st=-5, dur=2.4, fin=1.4))]]
R['faisceau'] = [[(O('MECHLvr_LeverPull_OS_01'), -4, d(st=-4, lp=3500)), (O('MACHHvac_HVACOn_OS_01'), -2, d(dt=.45, dur=4.2, fin=2, st=2)), (K('spaceEngineLarge_003'), -5, d(dt=.6, inv=True, dur=1.7, fin=.1)), (O('DOORMetl_HatchOpen_OS_01'), -3, d(dt=2.2, st=-6)), (K('lowFrequency_explosion_001'), 0, d(dt=2.25, st=-2)), (K('forceField_001'), -2, d(dt=2.3, st=-7)), (K('spaceEngineLow_004'), -5, d(dt=2.3, dur=3.4, fin=2.6))]]

T = {
    'boucle-laser': ([(K('engineCircular_003'), 0, d(st=4, hp=120, lp=5200)), (K('spaceEngineSmall_002'), -7, d(st=7, lp=6000)), (S('loop_machine_02'), -14, d(st=5, lp=5000))], 4),
    'boucle-roche': ([(O('TOOLPowr_CircularSaw_OS_01'), 0, d(deb=1, dur=1.6, st=-14, lp=3000)), (O('METLFric_ScratchCreepy_OS_01'), -9, d(st=-9, lp=2200))], 4),
    'boucle-distorsion': ([(K('spaceEngineLarge_003'), 0, d(st=-4)), (K('thrusterFire_002'), -5, d(hp=250, lp=5200, st=-3)), (K('spaceEngineLow_001'), -3, d(st=-5))], 6),
    'boucle-tracteur': ([(O('MACHMisc_MachineHum_LOOP_01'), 0, d(st=-5, hp=60, lp=1200)), (K('spaceEngineLow_002'), -5, d(st=3, hp=60, lp=900)), (O('CHAINMvmt_ChainsCreepy_OS_01'), -20, d(st=-4, lp=2600))], 8),
    'boucle-reacteur': ([(K('spaceEngineLow_001'), 0), (K('spaceEngineLarge_004'), -5, d(st=-3)), (K('engineCircular_002'), -16, d(st=-6, lp=900))], 7),
    'boucle-poussee': ([(K('thrusterFire_002'), 0, d(hp=120, lp=7000)), (K('spaceEngineLarge_003'), -4)], 5),
    'boucle-epave': ([(O('AMBInd_RoomToneMachineRoom_LOOP_01'), 0, d(st=-3, lp=1800)), (O('DSGNDron_DroneCreepy_OS_01'), -15, d(deb=6, st=-10, lp=700)), (O('MACHMisc_MachineHum_LOOP_01'), -14, d(st=-7, lp=600))], 16),
    'boucle-station': ([(O('MACHHvac_HVAC_LOOP_01'), 0), (O('AMBInd_RoomToneMachineRoom_LOOP_01'), -3), (O('MACHMisc_MachineGeneric_LOOP_01'), -9)], 14),
    'boucle-souffle': ([(O('HMNBrth_MaleBreathing_OS_01'), 0, d(hp=180, lp=2200))], 9),
}


def principal():
    os.makedirs(ICI, exist_ok=True)
    sortie = os.path.join(SRC, 'sortie')
    morceaux, place, t = [], {}, 0
    def poser(x):
        nonlocal t
        deb = t; morceaux.append(x); morceaux.append(np.zeros(int(.06 * SR))); t += len(x) + int(.06 * SR)
        return [round(deb / SR, 5), round(len(x) / SR, 5)]
    top = np.zeros(int(.4 * SR)); top[int(.2 * SR):int(.2 * SR) + 40] = 0.95   # le top : front raide à 0,2 s
    poser(top)
    liste = [(n, [melanger(c, duree=6) for c in v]) for n, v in R.items()] + [(n, [boucle(*v)]) for n, v in T.items()]
    for n, v in liste:
        place[n] = [poser(x) for x in v]
        if 'ecoute' in sys.argv:
            os.makedirs(sortie, exist_ok=True)
            for i, x in enumerate(v):
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', f'{sortie}/{n}-{i}.ogg'], input=x.astype(np.float32).tobytes())
    tout = np.concatenate(morceaux).astype(np.float32)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', os.path.join(ICI, 'banque.mp3')], input=tout.tobytes(), check=True)
    json.dump({'top': 0.2, 'sons': place}, open(os.path.join(ICI, 'banque.json'), 'w'), separators=(',', ':'))
    print(len(place), 'sons,', sum(map(len, place.values())), 'versions,', round(len(tout) / SR), 's')


principal()
