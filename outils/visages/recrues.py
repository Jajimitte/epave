# recrues.py : les 24 récupérateurs de la Baie, un visage par prénom (NOMS_BAIE, data/baie.js).
# Fichiers r-<prénom>. Les têtes intermédiaires ne sont pas gardées (.gitignore) : seules les photos le sont.
from personnages import corps
F, H = 'female', 'male'
def r(genre, age, muscle, gros, maigre, types, forme, peau, cheveux, gris, rides, crasse, iris, long=1.0, crane=.9, barbe=0., cernes=1., rougeur=.7, cic=()):
    return dict(taille=768, forme={**corps(genre, age, muscle, gros, maigre, types), **forme}, peau=peau, rides=rides, rougeur=rougeur, cernes=cernes, crasse=crasse, levres=.75 if genre == F else .55, iris=iris,
                poils=dict(couleur=cheveux, gris=gris, cheveux=long, crane=crane, barbe=barbe), cicatrices=[dict(trace=t, largeur=l) for t, l in cic])
C, A, N = {'caucasian': 1}, {'asian': 1}, {'african': 1}
def mix(c=0., a=0., n=0.): return {k: v for k, v in (('caucasian', c), ('asian', a), ('african', n)) if v}
NOIR, BRUN, CHATAIN, ROUX, BLOND, GRIS = (24, 21, 20), (48, 34, 26), (82, 60, 42), (128, 62, 30), (150, 122, 80), (140, 134, 126)
BLEU, VERT, BRUNY, NOISETTE, PALE = (112, 142, 156), (100, 124, 92), (70, 46, 30), (118, 84, 44), (160, 174, 178)
RECRUES = {
    # --- Elles ---
    'r-ilse': r(F, .1, .5, 0, .4, C, {'head/head-oval': .5, 'nose/nose-scale-vert-incr': .4, 'nose/nose-point-up': .3, 'cheek/§-cheek-bones-incr': .5}, (212, 172, 150), BLOND, .02, .3, .6, BLEU, cic=[([(-.5, 1.7), (-.4, 1.35)], .01)]),
    'r-maren': r(F, .45, .8, .4, 0, C, {'head/head-square': .6, 'chin/chin-width-incr': .4, 'nose/nose-volume-incr': .4, 'cheek/§-cheek-volume-incr': .3}, (196, 146, 120), ROUX, .15, .8, 1., VERT, rougeur=1.2),
    'r-sanna': r(F, .05, .6, 0, .3, mix(.4, .6), {'head/head-diamond': .5, 'chin/chin-triangle': .4, 'eyes/§-eye-corner2-up': .4}, (202, 158, 126), NOIR, 0, .2, .5, BRUNY),
    'r-edda': r(F, .75, .6, 0, .7, C, {'head/head-rectangular': .5, 'nose/nose-hump-incr': .7, 'nose/nose-point-down': .4, 'cheek/§-cheek-volume-decr': .8, 'mouth/mouth-angles-down': .5, 'eyes/§-eye-bag-incr': .7}, (200, 162, 142), GRIS, .5, 1.1, .7, PALE, crane=.6, cernes=1.3, cic=[([(.5, .9), (.62, .5), (.5, .1)], .013)]),
    'r-vesna': r(F, .2, .9, .1, 0, mix(.7, 0, .3), {'head/head-square': .4, 'chin/chin-prominent-incr': .4, 'nose/nose-width1-incr': .4, 'eyebrows/eyebrows-trans-down': .3}, (178, 130, 102), BRUN, .03, .4, .9, NOISETTE, cic=[([(-.2, .2), (-.16, -.2)], .011), ([(.3, 1.5), (.7, 1.35)], .011)]),
    'r-tove': r(F, .0, .4, 0, .6, C, {'head/head-invertedtriangular': .5, 'nose/nose-scale-horiz-decr': .4, 'eyes/§-eye-scale-incr': .2, 'cheek/§-cheek-volume-decr': .5}, (216, 178, 158), ROUX, 0, .15, .5, BLEU, cernes=1.4),
    'r-halla': r(F, .6, .7, .7, 0, C, {'head/head-round': .7, 'neck/neck-double-incr': .5, 'nose/nose-point-width-incr': .5, 'cheek/§-cheek-volume-incr': .4}, (202, 156, 134), GRIS, .4, .9, .8, BLEU, rougeur=1.3),
    'r-runa': r(F, .3, .6, 0, .2, A, {'cheek/§-cheek-bones-incr': .7, 'chin/chin-width-incr': .3, 'nose/nose-width3-incr': .3}, (188, 142, 108), NOIR, .12, .5, 1., BRUNY, cic=[([(-.75, 1.0), (-.6, .6), (-.7, .3)], .013)]),
    'r-oda': r(F, .5, .5, .1, .3, N, {'cheek/§-cheek-bones-incr': .5, 'head/head-oval': .4, 'eyes/§-eye-bag-incr': .4}, (98, 66, 48), NOIR, .35, .8, .7, BRUNY, long=.5),
    'r-yara': r(F, .08, .7, 0, .1, mix(.2, .1, .7), {'head/head-diamond': .4, 'mouth/mouth-scale-horiz-incr': .3, 'chin/chin-prominent-incr': .3}, (124, 84, 60), NOIR, 0, .2, .7, NOISETTE, cic=[([(.1, 1.9), (.24, 1.5)], .01)]),
    'r-liv': r(F, .15, .5, 0, .5, C, {'head/head-rectangular': .4, 'nose/nose-curve-concave': .4, 'cheek/§-cheek-inner-decr': .4, 'mouth/mouth-scale-horiz-decr': .2}, (206, 166, 146), CHATAIN, .02, .35, .9, VERT, long=0, crane=.5),
    'r-nell': r(F, .35, .4, .3, 0, mix(.5, 0, .5), {'head/head-round': .4, 'nose/nose-flaring-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .3, 'eyes/§-eye-bag-incr': .5}, (156, 110, 84), BRUN, .1, .6, 1.1, BRUNY, cernes=1.3),
    # --- Eux ---
    'r-arvo': r(H, .7, .5, 0, .6, C, {'head/head-rectangular': .6, 'nose/nose-scale-vert-incr': .5, 'nose/nose-hump-incr': .5, 'cheek/§-cheek-volume-decr': .7, 'ears/§-ear-scale-incr': .4}, (194, 150, 128), GRIS, .6, 1.1, .8, PALE, crane=.6, barbe=.5, cernes=1.3),
    'r-bram': r(H, .3, 1., .4, 0, C, {'head/head-square': .8, 'chin/chin-width-incr': .7, 'neck/neck-scale-horiz-incr': .9, 'eyebrows/eyebrows-trans-forward': .7, 'nose/nose-volume-incr': .5}, (190, 142, 116), ROUX, .05, .6, 1., BLEU, barbe=1.2, rougeur=1.1),
    'r-cassel': r(H, .2, .6, 0, .3, N, {'head/head-oval': .4, 'chin/chin-prominent-incr': .4, 'cheek/§-cheek-bones-incr': .4}, (92, 62, 46), NOIR, .02, .4, .6, BRUNY, long=.4, barbe=.5, cic=[([(.4, 1.75), (.5, 1.3)], .012), ([(.5, .75), (.44, .35)], .012)]),
    'r-dag': r(H, .5, .9, .3, 0, C, {'head/head-square': .5, 'nose/nose-width1-incr': .7, 'nose/nose-trans-in': .25, 'nose/nose-compression-compress': .4, 'chin/chin-cleft-incr': .5, 'eyes/§-eye-height2-decr': .5}, (186, 136, 112), CHATAIN, .3, .9, 1.2, VERT, long=0, crane=.35, barbe=.7, rougeur=1.2, cic=[([(-.9, 1.2), (-.5, .8), (-.3, .3)], .016)]),
    'r-evrard': r(H, .85, .3, .1, .5, C, {'head/head-oval': .5, 'forehead/forehead-scale-vert-incr': .4, 'nose/nose-point-down': .5, 'eyes/§-eye-bag-incr': .9, 'neck/neck-double-incr': .4}, (204, 168, 150), GRIS, .7, 1.2, .5, BLEU, long=.8, crane=.4, barbe=1.2),
    'r-ivo': r(H, .02, .4, 0, .7, C, {'head/head-invertedtriangular': .6, 'nose/nose-scale-vert-incr': .3, 'ears/§-ear-wing-incr': .6, 'chin/chin-width-decr': .3}, (208, 168, 146), BRUN, 0, .2, .8, NOISETTE, barbe=.15, cernes=1.5),
    'r-joren': r(H, .15, .8, 0, .1, mix(.6, 0, .4), {'head/head-diamond': .4, 'chin/chin-bones-incr': .5, 'nose/nose-width3-incr': .3, 'mouth/mouth-scale-horiz-incr': .2}, (150, 106, 80), NOIR, .02, .35, .8, VERT, barbe=.9),
    'r-milo': r(H, .1, .4, .8, 0, C, {'head/head-round': .8, 'neck/neck-double-incr': .6, 'nose/nose-point-up': .4, 'cheek/§-cheek-volume-incr': .5}, (206, 158, 134), BLOND, 0, .25, .9, BLEU, barbe=.35, rougeur=1.3),
    'r-teodor': r(H, .6, .7, .2, 0, mix(.75, .25), {'head/head-rectangular': .5, 'nose/nose-curve-convex': .6, 'eyebrows/eyebrows-trans-down': .5, 'cheek/§-cheek-bones-incr': .4}, (178, 134, 108), BRUN, .4, 1., .7, BRUNY, crane=.8, barbe=.9),
    'r-varen': r(H, .25, .6, 0, .5, C, {'cheek/§-cheek-volume-decr': 1., 'cheek/§-cheek-bones-incr': .7, 'chin/chin-prominent-incr': .5, 'eyes/§-eye-trans-in': .1, 'nose/nose-hump-incr': .4}, (194, 158, 140), NOIR, .05, .6, .7, PALE, long=0, crane=.5, barbe=.3, cernes=1.7, cic=[([(-.1, 2.1), (-.5, 1.6), (-.9, 1.5)], .013)]),
    'r-yann': r(H, .4, .7, .2, 0, A, {'head/head-square': .4, 'cheek/§-cheek-bones-incr': .5, 'nose/nose-width2-incr': .4, 'mouth/mouth-angles-down': .3}, (186, 142, 108), NOIR, .2, .7, 1., BRUNY, barbe=.5),
    'r-osk': r(H, .65, .9, .5, 0, N, {'head/head-square': .6, 'neck/neck-scale-horiz-incr': .7, 'nose/nose-flaring-incr': .5, 'eyebrows/eyebrows-trans-forward': .6, 'eyes/§-eye-bag-incr': .6}, (84, 56, 42), GRIS, .6, 1., .8, BRUNY, long=0, crane=.2, barbe=1.2),
}
