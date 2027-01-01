"""Objets d'une épave : caisse, casier, console, couchette, générateur, fauteuil, fût, moniteur, et l'arme tenue.
   python3 objets.py [objets] [arme]  ->  assets/modeles/decor/{objets,arme}.glb
   Origine au sol, face vers -Y (+Z dans three.js). L'arme vise +Y (-Z dans three.js)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fonderie import *
import fonderie as F
from structure import IVOIRE, ROUILLE, OCRE, ARDOISE, VERT, SORTIE, communs
RES = int(os.environ.get('RES', 2048)); SPP = int(os.environ.get('SPP', 10)); QUOI = sys.argv[1:] or ['objets', 'arme']


def oct_xy(x, y, c): return [(-x + c, -y), (x - c, -y), (x, -y + c), (x, y - c), (x - c, y), (-x + c, y), (-x, y - c), (-x, -y + c)]


def caisse():
    P = Pochoir(-.5, 0, .5, .8); P.texte('FRET', -.02, .43, .15, 'blanc'); P.texte('RÉGIE · 240 KG', -.02, .31, .042, 'blanc', 'chakra'); P.signe(.27, .44, .15); P.danger(-.36, .15, .36, .20, .07)
    matiere('caisse', VERT, usure=.68, pochoir=P, graine=71)
    dalle(oct_xy(.45, .33, .07), .06, .60, 'caisse', .014)
    for x in (-.28, .28): bloc(x, 0, .035, .12, .62, .07, 'sombre', .01)
    for z in (.09, .57): dalle(oct_xy(.475, .355, .08), z - .03, z + .03, 'acier', .010)
    dalle(oct_xy(.47, .35, .08), .615, .72, 'caisse', .02)
    for s in (-1, 1):
        for t in (-1, 1): bloc(s * .44, t * .32, .33, .09, .09, .46, 'sombre', .02)
        bloc(s * .20, -.365, .60, .085, .035, .15, 'acier', .008); bloc(s * .20, -.385, .57, .05, .02, .07, 'ocre', .006)
        tube((s * .49, -.13, .44), (s * .49, .13, .44), .016, 'acier', 6); bloc(s * .465, -.13, .44, .06, .03, .04, 'acier', .004); bloc(s * .465, .13, .44, .06, .03, .04, 'acier', .004)
    bloc(0, 0, .725, .42, .34, .02, 'sombre', .006); bloc(.30, -.352, .665, .10, .02, .035, 'temoin', .004)
    return module('caisse', True)


def casier():
    P = Pochoir(-.4, 0, .4, 2); P.texte('07', -.06, 1.44, .22, 'noir'); P.texte('T. ORN', -.06, 1.27, .05, 'noir', 'chakra'); P.rect(-.26, .30, .26, .34, 'ocre')
    matiere('casier', IVOIRE, usure=.66, pochoir=P, graine=74); matiere('caisson', ARDOISE, usure=.55, graine=75)
    dalle(oct_xy(.325, .24, .035), .05, 1.93, 'caisson', .014); bloc(0, 0, .03, .60, .44, .06, 'sombre', .008)
    plaque(rect(-.275, .14, .275, 1.86, .06, 'bd'), -.23, -.268, 'casier', .012)
    for i in range(4): bloc(-.02, -.272, 1.70 - i * .045, .34, .016, .016, 'sombre', .003, rx=25)
    for i in range(3): bloc(-.02, -.272, .24 - i * 0.03, .34, .012, .012, 'sombre', 0)
    bloc(.20, -.285, 1.02, .05, .04, .22, 'acier', .010); bloc(.20, -.30, 1.02, .03, .03, .12, 'gomme', .006); bloc(.20, -.275, 1.20, .035, .02, .035, 'temoin', .004)
    for z in (.36, 1.0, 1.66): tube((-.295, -.255, z - .05), (-.295, -.255, z + .05), .017, 'acier', 6)
    boulons([(x, -.268, z) for x in (-.23, .23) for z in (.24, 1.79)], .014, .010)
    return module('casier', True)


def console():
    P = Pochoir(-.6, 0, .6, 1.5); P.texte('RÉGIE', -.18, .42, .09, 'blanc'); P.signe(-.42, .42, .13); P.danger(.10, .38, .42, .45, .07)
    matiere('pupitre', ROUILLE, usure=.62, pochoir=P, graine=81); matiere('cadre_ecran', IVOIRE, usure=.55, graine=83)
    profil([(.22, 0), (-.16, 0), (-.16, .10), (-.12, .16), (-.12, .58), (-.30, .74), (-.30, .82), (.02, .92), (.22, .92)], -.46, .46, 'pupitre', .018)
    for s in (-1, 1): profil([(.25, 0), (-.22, 0), (-.22, .12), (-.16, .2), (-.16, .56), (-.34, .72), (-.34, .86), (0, .97), (.10, 1.34), (.25, 1.34)], *sorted((s * .45, s * .52)), 'sombre', .012)
    plaque(rect(-.36, .20, .36, .54, .05, 'ac'), -.11, -.14, 'pupitre', .012); boulons([(x, -.14, z) for x in (-.31, .31) for z in (.26, .48)], .014, .01)
    # clavier : touches épaisses, deux manettes
    for j in range(3):
        for i in range(9 - j):
            y = -.255 + j * .062; bloc(-.33 + i * .062 + j * .02, y, .845 + j * .019, .048, .046, .035, 'cadre_ecran' if (i + j) % 7 else 'ocre', .006, rx=17)
    for x in (.29, .37): bloc(x, -.15, .90, .03, .03, .13, 'acier', .006, rx=-18 if x < .3 else 22); bloc(x, -.15 + (-.04 if x > .3 else .035), .965, .045, .045, .05, 'gomme', .012)
    # cadre d'écran incliné, comme le plan d'écran du jeu (0,85 x 0,53 à 1,08 de haut)
    from mathutils import Euler, Matrix
    R = Matrix.Translation((0, -.035, 1.08)) @ Euler((-.5, 0, 0)).to_matrix().to_4x4()
    lot = [bloc(0, .035, 0, 1.0, .06, .68, 'sombre', .012)]
    for s in (-1, 1): lot.append(bloc(s * .455, -.015, 0, .07, .09, .68, 'cadre_ecran', .014)); lot.append(bloc(0, -.015, s * .30, .98, .09, .07, 'cadre_ecran', .014))
    lot += [bloc(0, -.07, .315, .94, .07, .03, 'sombre', .008), bloc(.40, -.065, -.30, .05, .02, .02, 'temoin', .003)]
    for o in lot: o.data.transform(R)
    for i in range(3): cable([(-.2 + i * .2, .14, 1.15), (-.24 + i * .2, .30, .9), (-.2 + i * .18, .24, .4), (-.2 + i * .2, .22, .02)], .018, 'gomme')
    return module('console', True)


def couchette():
    matiere('toile', (.115, .10, .075), usure=0, rug=.92, rouille=.15, relief=1.6, graine=91); matiere('drap', (.21, .195, .16), usure=0, rug=.95, rouille=.25, relief=1.6, graine=92); matiere('tube_lit', ARDOISE, usure=.6, graine=93)
    for s in (-1, 1):
        for t in (-1, 1): bloc(s * .96, t * .39, .97, .07, .07, 1.94, 'tube_lit', .014)
        bloc(s * .96, 0, 1.86, .05, .74, .05, 'tube_lit', .01); bloc(s * .96, 0, .28, .05, .74, .05, 'tube_lit', .01)
    for k, z in enumerate((.50, 1.40)):
        bloc(0, 0, z, 1.90, .80, .07, 'tube_lit', .014); bloc(0, -.41, z + .02, 1.84, .03, .15, 'ocre' if k else 'tube_lit', .010)
        # matelas affaissé et couverture tirée
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=16, y_segments=7, size=.5); rnd = random.Random(k + 4)
        for v in bm.verts:
            x, y = v.co.x * 1.82, v.co.y * .72; b = max(abs(v.co.x), abs(v.co.y)) > .49
            v.co = Vector((x, y, z + .035 if b else z + .13 + .022 * math.sin(x * 7 + k) * math.cos(y * 9) + rnd.uniform(-.008, .008)))
        _o = __import__('fonderie')._obj(bm, 'toile', 0, lisse=70)
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=14, y_segments=9, size=.5)
        for v in bm.verts:
            x, y = .28 + v.co.x * 1.05 + .06 * math.sin(v.co.y * 9), v.co.y * .98 - .06
            h = z + .165 + .03 * math.sin(x * 13 + y * 6 + k * 2) + rnd.uniform(-.01, .01); d = max(0, -y - .37)
            v.co = Vector((x, max(y, -.44 - .02 * math.sin(x * 15)), h - d * (2.4 + .8 * math.sin(x * 5))))
        __import__('fonderie')._obj(bm, 'drap', 0, lisse=80)
        bloc(-.70, .02, z + .175, .34, .50, .09, 'drap', .035, ry=-7, rz=5 * (1 - 2 * k), seg=2)
    for z in (.72, .98, 1.24): bloc(.96, -.20, z, .04, .38, .035, 'acier', .006)
    return module('couchette', True)


def generateur():
    P = Pochoir(-1, 0, 1, 2.8); P.texte('G1', 0, 1.20, .40, 'noir'); P.danger(-.4, .62, .4, .74, .14)
    matiere('cuve', OCRE, usure=.66, pochoir=P, graine=101, rouille=.9); matiere('capot', IVOIRE, usure=.62, graine=103)
    r8 = lambda r, d=math.pi / 8: [(r * math.cos(a * math.pi / 4 + d), r * math.sin(a * math.pi / 4 + d)) for a in range(8)]
    dalle(r8(1.0), 0, .20, 'sombre', .03); dalle(r8(.80), .18, 2.40, 'sombre', .02); dalle(r8(.92), .28, .52, 'acier', .03); dalle(r8(.92), 2.08, 2.34, 'acier', .03); dalle(r8(.70), 2.38, 2.70, 'capot', .05)
    for a in range(8):
        n = len(PIECES)
        if a % 2 == 0:
            plaque(rect(-.30, .58, .30, 2.02, .08), -.76, -.86, 'cuve', .02); boulons([(x, -.86, z) for x in (-.24, .24) for z in (.86, 1.9)], .02, .016)
        else:
            for i in range(9): bloc(0, -.80, .70 + i * .15, .50, .12, .05, 'acier', .010)       # ailettes
            bloc(0, -.765, 1.30, .10, .03, 1.30, 'neon', .004)
        bloc(.375, -.86, 1.3, .07, .10, 2.0, 'sombre', .014, rz=22.5 * 0)
        M = Matrix.Rotation(a * math.pi / 4, 4, 'Z')
        for o in PIECES[n:]: o.data.transform(M)
    for a in (.4, 2.3, 4.1): cable([(.5 * math.cos(a), .5 * math.sin(a), 2.68), (.82 * math.cos(a), .82 * math.sin(a), 2.72), (1.02 * math.cos(a + .1), 1.02 * math.sin(a + .1), 2.3), (1.0 * math.cos(a + .2), 1.0 * math.sin(a + .2), 1.0), (1.08 * math.cos(a + .3), 1.08 * math.sin(a + .3), .05)], .04, 'gomme', 6)
    return module('generateur', True)


def fauteuil():
    matiere('cuir', (.062, .034, .022), usure=.25, rug=.7, rouille=.2, fond=(.16, .11, .075), graine=111); matiere('coque', IVOIRE, usure=.6, graine=112)
    dalle(oct_xy(.30, .30, .10), 0, .06, 'sombre', .014); tube((0, 0, .05), (0, 0, .42), .09, 'acier', 8, .01, r2=.07); bloc(0, .02, .43, .52, .52, .06, 'sombre', .014)
    bloc(0, -.02, .53, .60, .58, .14, 'cuir', .035, seg=2, rx=-4)
    n = len(PIECES)
    bloc(0, .05, 0, .66, .09, 1.02, 'coque', .03, haut=(.72, 1)); bloc(0, -.03, -.22, .54, .10, .36, 'cuir', .035, seg=2); bloc(0, -.03, .14, .48, .10, .32, 'cuir', .035, seg=2); bloc(0, -.05, .44, .36, .12, .18, 'cuir', .035, seg=2)
    for s in (-1, 1): bloc(s * .30, -.05, -.05, .07, .16, .70, 'coque', .02, ry=-s * 5); bloc(s * .13, -.092, .06, .055, .012, .78, 'ocre', .003, ry=s * 9)
    M = Matrix.Translation((0, .28, 1.08)) @ Matrix.Rotation(math.radians(-9), 4, 'X')
    for o in PIECES[n:]: o.data.transform(M)
    for s in (-1, 1): bloc(s * .37, .02, .76, .09, .56, .06, 'cuir', .02); bloc(s * .37, .14, .60, .05, .10, .30, 'acier', .010); bloc(s * .37, -.22, .81, .07, .12, .04, 'sombre', .008)
    bloc(.37, -.22, .84, .025, .025, .02, 'temoin', .003)
    return module('fauteuil', True)


def fut():
    P = Pochoir(-.4, 0, .4, 1); P.texte('FUEL', 0, .47, .13, 'noir'); P.poly([(-.07, .60), (.07, .60), (0, .72)], 'noir')
    matiere('fut', OCRE, usure=.74, pochoir=P, graine=121, rouille=1.)
    c = lambda r: [(r * math.cos(a * math.pi / 6 + .26), r * math.sin(a * math.pi / 6 + .26)) for a in range(12)]
    dalle(c(.29), .02, .90, 'fut', .010)
    for z in (.03, .32, .62, .89): dalle(c(.31), z - .02, z + .02, 'fut' if .1 < z < .8 else 'acier', .008)
    dalle(c(.265), .88, .895, 'sombre', 0); tube((.13, 0, .88), (.13, 0, .93), .045, 'acier', 6, .006)
    return module('fut', True)


def main_droite():
    """le gant de la combinaison, serré sur la poignée (commun à toutes les armes : src armes_tenues.py)"""
    from mathutils import Matrix
    # main droite : paume, doigts articulés, pouce, plaque dorsale, avant-bras
    for i in range(4):
        z = -.082 - i * .027; y = -.118 - i * .009
        bloc(.012, y + .018, z, .066, .026, .023, 'gant', .008, seg=2); bloc(-.034, y - .008, z, .022, .044, .023, 'gant', .008, seg=2); bloc(.044, y - .006, z, .024, .05, .024, 'gant', .008, seg=2); bloc(.057, y - .004, z, .008, .03, .017, 'plaque_main', .003)
    bloc(.022, -.205, -.125, .070, .060, .115, 'gant', .018, seg=2, rx=-14); bloc(-.036, -.165, -.052, .024, .080, .026, 'gant', .009, seg=2, rx=6); bloc(.060, -.215, -.12, .014, .062, .080, 'plaque_main', .005, rx=-14)
    n = len(PIECES)
    dalle(oct_xy(.046, .042, .016), -.05, .02, 'gomme', .006); dalle(oct_xy(.060, .056, .020), .015, .055, 'acier', .006); dalle(oct_xy(.056, .052, .018), .05, .36, 'gant', .010)
    bloc(0, -.058, .20, .080, .018, .22, 'plaque_main', .008); bloc(0, -.070, .20, .030, .012, .12, 'capot', .004); bloc(.052, 0, .17, .016, .05, .10, 'sombre', .005); bloc(.0615, 0, .18, .004, .030, .045, 'temoin', 0)
    d = Vector((.10, -.30, -.17)).normalized(); M = Matrix.Translation((.030, -.235, -.150)) @ Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    for o in PIECES[n:]: o.data.transform(M)


def arme():
    """C-14 : riveteuse de chantier devenue arme. Gant compris : une arme qui flotte seule fait faux."""
    matiere('capot', IVOIRE, usure=.66, graine=131, relief=.5); matiere('gant', (.052, .043, .034), usure=.12, rug=.85, rouille=.1, relief=1.4, fond=(.16, .12, .08), graine=134); matiere('plaque_main', ROUILLE, usure=.7, graine=136)
    prof = lambda pts, x0, x1, m, p=.006: profil(pts, x0, x1, m, p)
    # corps en deux flasques, arrière taillé
    prof([(-.24, -.035), (-.24, .035), (-.19, .07), (.16, .07), (.24, .045), (.24, -.05), (.08, -.065), (-.12, -.065)], -.042, .042, 'sombre')
    for s in (-1, 1):
        prof([(-.21, -.02), (-.21, .030), (-.175, .056), (.02, .056), (.05, .028), (.05, -.045), (-.10, -.045)], *sorted((s * .040, s * .054)), 'capot', .005)
        prof([(.07, -.045), (.07, .045), (.21, .034), (.21, -.040)], *sorted((s * .040, s * .050)), 'acier', .004)
        for i in range(4): bloc(s * .051, .095 + i * .028, -.002, .006, .012, .058, 'sombre', .002, rx=-14)
    # rail, viseur, compteur
    bloc(0, -.01, .078, .034, .36, .016, 'acier', .003)
    for i in range(11): bloc(0, -.17 + i * .032, .089, .038, .016, .010, 'acier', .002)
    bloc(0, -.135, .099, .040, .045, .018, 'sombre', .005); [bloc(s * .016, -.135, .114, .007, .022, .020, 'sombre', .003) for s in (-1, 1)]; bloc(0, .21, .10, .008, .02, .05, 'ocre', .002)
    bloc(-.030, -.2405, .012, .012, .008, .034, 'temoin', .001); [bloc(-.008 + i * .018, -.2405, .012, .010, .008, .034 if i < 1 else .018, 'temoin', .001) for i in range(2)]
    # canon : tube octogonal, manchon ajouré, gueule
    tube((0, .22, .012), (0, .56, .012), .021, 'acier', 8, .002); tube((0, .53, .012), (0, .60, .012), .032, 'sombre', 8, .005)
    for a in range(4):
        n = len(PIECES); bloc(0, .36, .036, .024, .26, .008, 'capot', .003); M = Matrix.Translation((0, 0, .012)) @ Matrix.Rotation(a * math.pi / 2, 4, 'Y')
        PIECES[n].data.transform(M)
    for y in (.24, .36, .48): tube((0, y - .012, .012), (0, y + .012, .012), .043, 'sombre', 8, .004)
    # réservoir d'air et durite
    tube((0, .06, -.085), (0, .30, -.075), .030, 'ocre', 10, .006); tube((0, .29, -.0755), (0, .32, -.074), .018, 'acier', 6)
    cable([(-.02, .32, -.074), (-.05, .36, -.06), (-.062, .30, -.02), (-.055, .20, .01)], .007, 'gomme')
    # chargeur, crosse
    prof([(-.03, -.06), (.05, -.06), (.035, -.19), (-.035, -.18)], -.024, .024, 'acier', .005)
    prof([(-.17, -.05), (-.095, -.05), (-.135, -.19), (-.205, -.175)], -.022, .022, 'gomme', .008); prof([(-.095, -.055), (-.03, -.055), (-.03, -.075), (-.085, -.085)], -.006, .006, 'acier', .002)
    main_droite()
    return module('arme', True)


if __name__ == '__main__':
    from mathutils import Matrix
    if 'objets' in QUOI:
        vider(); communs(7); cuire('objets', [caisse(), casier(), console(), couchette(), generateur(), fauteuil(), fut()], RES, SPP, SORTIE)
    if 'arme' in QUOI:
        vider(); F.POUSSIERE = 0.; communs(9)
        ECH = 6.                                       # construite à l'échelle réelle, cuite agrandie : l'usure garde son grain
        o = arme(); o.data.transform(Matrix.Scale(ECH, 4)); cuire('arme', [o], min(RES, 2048), SPP, SORTIE)
