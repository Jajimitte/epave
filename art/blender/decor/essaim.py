"""L'essaim de l'Opale : il a poussé dans l'épave et se blinde avec sa tôle.
   python3 essaim.py  ->  assets/modeles/decor/essaim.glb
   Pièces séparées, origine au point d'articulation du squelette du jeu (makeRejeton, makeCarcasse) ;
   avant vers -Y (+Z dans three.js). Les pièces de membre sont celles du côté +X, le jeu fait le miroir."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fonderie import *
import fonderie as F
from mathutils import Matrix
RES = int(os.environ.get('RES', 2048)); SPP = int(os.environ.get('SPP', 10))
SORTIE = os.path.abspath(os.path.join(ICI, '..', '..', '..', 'assets', 'modeles', 'decor'))
OS = (.205, .160, .100)


def matieres():
    P = Pochoir(-.5, -.5, .5, 1.5)
    # chitine mate, usée jusqu'à l'os sur les arêtes
    matiere('chitine', (.030, .024, .021), usure=.55, rug=.66, rouille=.35, fond=OS, nu_metal=0, appret=(.075, .040, .024), graine=201, relief=.6)
    matiere('os', OS, usure=.35, rug=.6, rouille=.45, fond=(.30, .25, .17), nu_metal=0, appret=(.10, .06, .032), graine=203, relief=.6)
    matiere('chair', (.070, .014, .011), usure=.2, rug=.5, rouille=.8, fond=(.20, .07, .045), nu_metal=0, appret=(.05, .012, .010), graine=205, relief=1.2)
    matiere('tole_i', (.25, .215, .155), usure=.78, rug=.62, rouille=1., graine=207, relief=.6); matiere('tole_r', (.17, .042, .018), usure=.78, rug=.62, rouille=1., graine=209, relief=.6)
    matiere('tole_o', (.50, .235, .035), usure=.8, rug=.62, rouille=1., graine=211, relief=.6)
    matiere('acier', ACIER, metal=1, rug=.5, rouille=1., graine=213, relief=.6); matiere('scaph', (.062, .050, .036), usure=.3, rug=.9, rouille=.9, fond=(.07, .05, .035), nu_metal=0, graine=215, relief=1.6)
    matiere('scaph_dur', (.135, .112, .076), usure=.7, rug=.7, rouille=1., graine=217, relief=.7); matiere('gomme', (.016, .015, .014), usure=0, rug=.8, rouille=0, relief=.5, graine=219)
    lueur('oeil', (1., .62, .30))


def tole(pts, mat, e=.014, trans=None):
    """éclat de coque : tôle au contour déchiré, légèrement pliée, posée sur la bête (contour en x, y)"""
    o = dalle(pts, 0, e, mat, .003); 
    if trans: o.data.transform(trans)
    return o


def pose(x, y, z, rx=0, ry=0, rz=0):
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Rotation(math.radians(ry), 4, 'Y') @ Matrix.Rotation(math.radians(rx), 4, 'X')


# ---------------------------------------------------------------- Rejeton
def rj_corps():
    coque([(.10, -.30, .52), (.20, -.10, .56), (.22, .14, .55), (.12, .28, .50), (.07, -.26, .64), (.09, .10, .74), (.05, .28, .64), (0, -.06, .77), (.11, -.12, .40), (.12, .14, .38), (.04, .02, .33)], 'chitine', .008, sym=True)
    for i, y in enumerate((-.13, .03, .18)):                    # hanches
        for s in (-1, 1): coque([(s * .12, y - .06, .44), (s * .12, y + .06, .44), (s * .25, y - .035, .47), (s * .25, y + .035, .47), (s * .23, y, .57), (s * .13, y, .60)], 'chitine', .005)
    # carapace de tôle rivetée par l'os
    tole([(-.17, -.20), (-.02, -.27), (.15, -.18), (.19, .05), (.10, .20), (.02, .15), (-.12, .22), (-.20, .02)], 'tole_i', .016, pose(0, .0, .765, -5, 7))
    tole([(-.12, -.13), (.10, -.16), (.14, .02), (.04, .13), (-.10, .09)], 'tole_r', .016, pose(.13, .10, .70, 12, 38, 14)); tole([(-.10, -.14), (.09, -.10), (.11, .08), (-.02, .15), (-.13, .06)], 'tole_i', .014, pose(-.17, .02, .66, 0, -46, -8))
    for x, y, h, inc in ((.0, -.12, .20, .06), (.02, .06, .27, .12), (-.01, .22, .22, .16)): osselet((x, y, .72), (x * 2, y + inc, .74 + h), .026, .003, 'os', vers=(1, 0, 0), t=.2)
    for s in (-1, 1): cable([(s * .08, -.24, .42), (s * .17, -.06, .36), (s * .12, .2, .40)], .016, 'chair', 5)
    return module('rj_corps', True)


def rj_abdomen():
    y = 0.; lw = [.19, .235, .225, .18, .12]
    for i, w in enumerate(lw):
        z = -.01 - .012 * i * i; h = w * .82; L = .155; y0 = -.05 + i * .125
        coque([(w * .8, y0, z - .02), (w, y0 + L * .75, z), (w * .62, y0, z + h * .62), (w * .74, y0 + L, z + h * .80), (0, y0, z + h * .80), (0, y0 + L * 1.05, z + h * 1.06), (w * .6, y0 + .02, z - h * .55), (w * .55, y0 + L * .8, z - h * .5)], 'chitine', .006, sym=True)
        if i: 
            for s in (-1, 1): osselet((s * w * .92, y0 + .10, z + .02), (s * (w + .10), y0 + .21, z + .05 + .02 * i), .016, .002, 'os', t=.2)
    coque([(.075, 0.03, -.14), (.10, .30, -.17), (.05, .5, -.16), (0, .28, -.22)], 'chair', .006, sym=True)
    tole([(-.16, -.16), (.05, -.20), (.17, -.08), (.13, .12), (.03, .08), (-.06, .17), (-.18, .06)], 'tole_r', .016, pose(-.03, .14, .222, -3, -12, 8)); tole([(-.10, -.10), (.11, -.08), (.08, .12), (-.04, .08), (-.12, .05)], 'tole_o', .014, pose(.08, .37, .165, -14, 24, -20))
    osselet((0, .54, -.17), (0, .80, .02), .06, .022, 'chitine', vers=(1, 0, 0)); osselet((0, .79, .01), (0, .86, .28), .030, .003, 'acier', vers=(1, 0, 0), t=.25)
    return module('rj_abdomen', True)


def rj_tete():
    # crâne en coin, long, front plat ; yeux en fente, dissymétriques
    coque([(.13, .10, .02), (.15, -.06, .015), (.075, -.31, -.045), (.09, .10, .10), (.10, -.06, .095), (.035, -.33, -.01), (0, .06, .135), (.09, -.04, -.075), (.05, -.27, -.08), (.07, .12, -.06)], 'chitine', .007, sym=True)
    tole([(-.075, -.17), (.05, -.19), (.085, .02), (.06, .14), (-.03, .10), (-.09, .12), (-.10, -.02)], 'tole_i', .015, pose(.0, -.07, .112, 22, 0, 3))
    for s in (-1, 1): coque([(s * .10, -.10, .055), (s * .155, -.03, .04), (s * .16, .10, .06), (s * .135, .18, .115), (s * .11, .02, .09)], 'os', .004)
    for x, y, z, l, r in ((.108, -.135, .030, .040, -24), (.092, -.185, .020, .028, -24), (-.108, -.135, .030, .046, 24), (.118, -.085, .044, .018, -20)): bloc(x, y, z, .018, l, .011, 'oeil', .002, rz=r)
    for i in range(5):
        for s in (-1, 1): osselet((s * (.030 + .008 * i), -.30 + i * .035, -.065), (s * (.032 + .009 * i), -.305 + i * .035, -.125 + .008 * i), .009, .001, 'os', t=.15)
    cable([(.05, .10, -.03), (.03, .18, -.07), (0, .26, -.05)], .03, 'chair', 6); cable([(-.05, .10, -.01), (-.05, .2, -.03), (-.02, .28, -.03)], .02, 'gomme', 5)
    return module('rj_tete', True)


def rj_mandibule():
    osselet((0, .02, 0), (.045, -.13, -.01), .030, .022, 'chitine', vers=(0, 0, 1)); osselet((.042, -.11, -.01), (-.035, -.30, -.02), .022, .002, 'acier', haut=.8, t=.2)
    osselet((.03, -.17, -.01), (-.02, -.20, -.015), .010, .001, 'os', t=.2)
    return module('rj_mandibule', True)


def rj_patte():
    p0, p1, p2, p3 = (0, 0, 0), (.33, 0, .33), (.62, 0, .06), (.80, 0, -.50)
    osselet(p0, p1, .046, .034, 'chitine', vers=(0, 1, 0)); osselet(p1, p2, .038, .026, 'chitine', vers=(0, 1, 0), t=.2); osselet(p2, p3, .030, .003, 'acier', vers=(0, 1, 0), t=.18, haut=1.2)
    coque([(.28, -.035, .34), (.28, .035, .34), (.40, -.03, .33), (.40, .03, .33), (.33, 0, .42), (.35, 0, .27)], 'os', .004); osselet(p2, (.70, 0, .19), .022, .002, 'os', vers=(0, 1, 0), t=.2)
    tole([(-.10, -.05), (.08, -.065), (.12, .03), (-.02, .06), (-.09, .04)], 'tole_i', .012, pose(.47, 0, .245, 0, 42, 0))
    for z in (.10, .22, .34): 
        t = z / .56; osselet((.62 + .18 * t, 0, .06 - .56 * t), (.62 + .18 * t + .05, 0, .06 - .56 * t + .03), .008, .001, 'acier', vers=(0, 1, 0), t=.2, pan=0)
    cable([(.03, -.03, .0), (.16, -.05, .10), (.30, -.035, .30)], .010, 'chair', 5)
    return module('rj_patte', True)


def rj_bras():
    osselet((0, .02, -.02), (.10, -.12, .20), .042, .034, 'chitine', vers=(1, 0, 0)); coque([(.06, -.10, .16), (.15, -.10, .17), (.08, -.17, .24), (.13, -.17, .24), (.10, -.07, .27), (.10, -.2, .18)], 'os', .004)
    return module('rj_bras', True)


def rj_faux():
    """la lame : un fer de cornière affûté, serré dans l'os"""
    osselet((0, 0, 0), (.02, -.30, .05), .034, .028, 'chitine', vers=(0, 0, 1))
    pts = [(-.05, -.02), (.09, -.04), (.30, -.02), (.52, .05), (.30, .075), (.06, .05), (-.05, .03)]   # (avancée, hauteur)
    bm = bmesh.new(); a = [bm.verts.new((.02 + .016 * min(1, (.52 - q[0]) * 4), -.24 - q[0], .04 - q[1])) for q in pts]; b = [bm.verts.new((.02 - .016 * min(1, (.52 - q[0]) * 4), -.24 - q[0], .04 - q[1])) for q in pts]
    bm.faces.new(a); bm.faces.new(b[::-1]); n = len(a)
    for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4); F._obj(bm, 'acier', .003)
    for y in (-.21, -.27): bloc(.02, y, .045, .075, .025, .085, 'os', .008)
    return module('rj_faux', True)


# ---------------------------------------------------------------- Carcasse
def cc_jambes():
    for s in (-1, 1):
        coque([(s * .05, .07, .98), (s * .22, .06, .98), (s * .23, -.09, .96), (s * .06, -.10, .96), (s * .09, .02, .54), (s * .24, .02, .54), (s * .23, -.15, .55), (s * .10, -.15, .55)], 'scaph', .012, lisse=40)
        coque([(s * .09, -.14, .60), (s * .25, -.14, .60), (s * .24, -.18, .46), (s * .10, -.18, .46), (s * .09, -.05, .60), (s * .25, -.05, .60), (s * .17, -.20, .54)], 'scaph_dur' if s > 0 else 'tole_o', .010)
        coque([(s * .09, .0, .50), (s * .23, .0, .50), (s * .23, -.13, .50), (s * .10, -.13, .50), (s * .10, .10, .14), (s * .21, .10, .14), (s * .20, -.02, .14), (s * .11, -.02, .14)], 'scaph', .012, lisse=40)
        coque([(s * .07, .12, 0), (s * .24, .12, 0), (s * .25, -.20, 0), (s * .07, -.20, 0), (s * .08, .10, .18), (s * .23, .10, .18), (s * .23, -.05, .17), (s * .08, -.05, .17), (s * .10, -.21, .08), (s * .22, -.21, .08)], 'scaph_dur', .012)
        bloc(s * .16, -.04, .015, .20, .35, .035, 'gomme', .006); bloc(s * .16, .02, .30, .16, .16, .035, 'gomme', .006)
    coque([(.21, .10, .94), (.21, -.11, .94), (.23, .10, 1.06), (.23, -.10, 1.06), (.07, .02, .84)], 'scaph', .014, sym=True, lisse=40); bloc(0, -.01, 1.03, .46, .25, .055, 'gomme', .010); bloc(.14, -.145, 1.02, .10, .05, .11, 'scaph_dur', .012); bloc(-.17, .13, 1.0, .12, .05, .14, 'scaph', .014)
    return module('cc_jambes', True)


def cc_torse():
    # dos et flancs du scaphandre ; l'avant est ouvert
    coque([(.17, .10, 0), (.20, -.02, 0), (.27, .12, .40), (.28, -.02, .42), (.22, .12, .66), (.23, 0, .70), (0, .17, .40), (0, .13, 0)], 'scaph', .014, sym=True, lisse=40)
    for s in (-1, 1):
        coque([(s * .16, -.13, .02), (s * .22, -.02, .0), (s * .29, -.03, .40), (s * .19, -.21, .38), (s * .24, -.03, .66), (s * .13, -.18, .66), (s * .20, -.03, .1)], 'scaph_dur', .010)
        for i in range(5):                                       # côtes : fers à béton repliés
            z = .12 + i * .105; w = .19 - abs(i - 2) * .012; cable([(s * w, -.05, z + .03), (s * (w - .02), -.17, z), (s * (.075 + .02 * (i % 2)), -.235 - .008 * i, z - .025), (s * .02, -.20 - .008 * i, z - .05)], .0125, 'os' if (i + s) % 3 else 'acier', 5)
    coque([(.10, -.06, .08), (.13, -.10, .35), (.09, -.08, .60), (0, -.15, .30), (0, -.13, .52), (0, -.02, .1), (0, -.02, .6)], 'chair', .008, sym=True)
    cable([(.03, -.14, .16), (.06, -.22, .04), (.02, -.20, -.10), (.05, -.14, -.16)], .020, 'chair', 6); cable([(-.05, -.12, .14), (-.08, -.2, .0), (-.05, -.18, -.07)], .013, 'gomme', 5)
    # collerette du casque, éclatée d'un côté
    for a in range(9):
        t = math.radians(-150 + a * 37); 
        if a in (3,): continue
        bloc(.16 * math.cos(t), .15 * math.sin(t) - .02, .72, .035, .115, .07, 'acier', .008, rz=math.degrees(t))
    # sac dorsal défoncé
    bloc(.02, .22, .38, .36, .17, .50, 'tole_r', .025, rz=4); bloc(-.08, .315, .46, .13, .05, .26, 'scaph_dur', .012, rz=4, rx=8); tube((.12, .31, .18), (.12, .33, .56), .055, 'tole_o', 8, .010)
    cable([(.14, .30, .60), (.26, .24, .78), (.24, .05, .80), (.15, -.12, .70)], .022, 'gomme', 6); cable([(-.12, .30, .62), (-.30, .34, .72), (-.36, .30, .48), (-.33, .34, .28)], .018, 'gomme', 5)
    # tôle de coque soudée à l'épaule gauche, pointes d'os qui percent le dos
    tole([(-.21, -.20), (.06, -.24), (.17, -.10), (.13, .16), (.02, .12), (-.06, .22), (-.24, .10)], 'tole_i', .020, pose(.29, -.02, .75, 6, 24, 10)); tole([(-.13, -.13), (.12, -.15), (.15, .08), (.0, .16), (-.14, .08)], 'tole_i', .018, pose(.37, .0, .60, 0, 68, -6))
    for x, y, z, X, Y, Z in ((-.10, .12, .66, -.20, .30, 1.02), (.02, .15, .70, .02, .40, 1.10), (-.20, .08, .58, -.42, .24, .84), (.12, .28, .62, .20, .52, .86)): osselet((x, y, z), (X, Y, Z), .038, .003, 'os', vers=(1, 0, 0), t=.2)
    return module('cc_torse', True)


def cc_tete():
    # casque à pans : la moitié droite manque, le crâne est dedans
    coque([(.07, -.10, -.03), (.085, .06, .02), (.06, -.13, .05), (.075, -.02, .13), (.04, .09, .10), (0, -.135, .02), (0, .0, .15), (.05, -.06, -.05)], 'os', .006, sym=True)
    for s in (-1, 1): coque([(s * .022, -.150, .045), (s * .062, -.140, .050), (s * .055, -.135, .015), (s * .025, -.145, .012), (s * .04, -.09, .03)], 'gomme', .002)
    bloc(.040, -.138, .032, .013, .016, .013, 'oeil', .002); bloc(0, -.142, -.022, .016, .02, .03, 'gomme', .002)
    for i in range(6): bloc(-.042 + i * .017, -.128, -.058, .011, .014, .026 - .006 * (i == 2), 'os', .002)
    ang = [-68, -23, 22, 67, 112, 157, 202, 247]
    for k, a in enumerate(ang):
        t = math.radians(a); c, d = math.cos(t), math.sin(t)
        if k in (0, 7): continue                                 # visière partie
        h = {1: .10, 2: .30, 3: .32, 4: .32, 5: .32, 6: .20}[k]
        o = coque([(-.075, 0, 0), (.075, 0, 0), (-.075, -.018, 0), (.075, -.018, 0), (-.075, 0, h), (.075 - (.05 if k in (1, 6) else 0), 0, h * .8), (-.075, -.018, h), (.075 - (.05 if k in (1, 6) else 0), -.018, h * .8)], 'scaph_dur', .004)
        o.data.transform(Matrix.Translation((.178 * c, .178 * d + .01, -.12)) @ Matrix.Rotation(t + math.pi / 2, 4, 'Z'))
    coque([(.13, .16, .19), (-.12, .16, .19), (.17, .02, .18), (-.15, .06, .20), (.12, -.10, .20), (.02, -.06, .25), (.08, .10, .25), (-.07, .10, .25)], 'scaph_dur', .008); bloc(.11, .07, .245, .07, .16, .05, 'tole_o', .010, ry=18)
    for x, z in ((.13, -.02), (.10, .05), (.145, .11)): coque([(x, -.13, z), (x + .035, -.115, z + .05), (x + .03, -.125, z - .015), (x + .01, -.12, z + .02)], 'gomme', 0)
    osselet((-.09, .0, .10), (-.24, .06, .30), .030, .002, 'os', vers=(0, 1, 0), t=.2); osselet((-.05, .06, .13), (-.10, .20, .34), .024, .002, 'os', vers=(1, 0, 0), t=.2)
    return module('cc_tete', True)


def cc_machoire():
    for s in (-1, 1): osselet((s * .068, .06, .03), (s * .040, -.07, -.045), .017, .015, 'os', vers=(1, 0, 0))
    coque([(.045, -.055, -.03), (.045, -.06, -.07), (.02, -.085, -.03), (.02, -.09, -.072)], 'os', .004, sym=True); [bloc(-.034 + i * .017, -.078 + abs(i - 2) * .006, -.018, .010, .012, .026, 'os', .002) for i in range(5) if i != 3]
    cable([(.03, .02, .0), (.02, -.03, -.05), (0, -.02, -.13)], .010, 'chair', 5)
    return module('cc_machoire', True)


def cc_bras():
    e, c, m = (0, 0, 0), (.05, -.15, -.45), (.02, -.35, -.92)
    coque([(-.07, .07, .05), (.10, .07, .04), (.11, -.08, .03), (-.06, -.08, .04), (0, 0, .10), (.12, .0, -.07), (-.05, 0, -.10)], 'scaph_dur', .012)
    osselet(e, c, .070, .055, 'scaph', haut=1.2, vers=(1, 0, 0), pan=.010); coque([(.0, -.10, -.40), (.11, -.10, -.40), (.0, -.21, -.44), (.10, -.21, -.44), (.05, -.08, -.50), (.05, -.20, -.53)], 'scaph_dur', .008)
    osselet(c, m, .046, .026, 'chair', haut=1.3, vers=(1, 0, 0)); osselet((.05, -.17, -.48), (.03, -.36, -.90), .020, .016, 'os', vers=(1, 0, 0)); osselet((.035, -.15, -.50), (.0, -.33, -.92), .016, .014, 'os', vers=(1, 0, 0))
    bloc(.045, -.215, -.60, .10, .09, .035, 'gomme', .006, rx=22)
    for i, x in enumerate((-.052, -.012, .030, .070)):          # doigts : os puis fer affûté
        L = (.9, 1.12, 1.05, .8)[i]; a = (.02 + x * .45, -.35, -.92); b = (.02 + x * 1.2, -.40, -.92 - .12 * L); d = (.02 + x * 1.5, -.55, -.92 - .36 * L)
        osselet(a, b, .015, .012, 'os', vers=(1, 0, 0)); osselet(b, d, .013, .0015, 'acier', vers=(1, 0, 0), t=.25, haut=1.7)
    cable([(.06, -.02, -.05), (.12, -.14, -.28), (.08, -.24, -.5), (.05, -.30, -.76)], .010, 'gomme', 5)
    return module('cc_bras', True)


if __name__ == '__main__':
    vider(); matieres()
    L = [f() for f in (rj_corps, rj_abdomen, rj_tete, rj_mandibule, rj_patte, rj_bras, rj_faux, cc_jambes, cc_torse, cc_tete, cc_machoire, cc_bras)]
    ECH = 2.5                                              # cuite agrandie : l'usure garde un grain fin
    for o in L: o.data.transform(Matrix.Scale(ECH, 4))
    cuire('essaim', L, RES, SPP, SORTIE)
