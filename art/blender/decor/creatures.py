"""Ce qui rôde dans les épaves (Rejeton, Carcasse, Sentinelle), en pièces articulées.
   python3 creatures.py [apercu IMAGE]  ->  assets/modeles/decor/essaim.glb
   Origine de chaque pièce au point d'articulation (src/visiereCreatures.js) ; avant vers -Y ; membres du côté +X."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpture import *
import essaim as E0
RES = int(os.environ.get('RES', 4096)); SPP = int(os.environ.get('SPP', 4)); SORTIE = E0.SORTIE
OS = (.30, .235, .150)


def matieres():
    matiere('chitine', (.050, .030, .024), usure=.42, rug=.46, rouille=.2, crasse=1.2, fond=(.16, .11, .07), nu_metal=0, appret=(.085, .045, .028), graine=201, relief=1., poussiere=.1)
    matiere('os', OS, usure=.3, rug=.5, rouille=.35, crasse=1.6, fond=(.40, .33, .23), nu_metal=0, appret=(.12, .07, .04), graine=203, relief=.8, poussiere=0)
    matiere('chair', (.105, .026, .020), usure=.12, rug=.36, rouille=.5, crasse=1.6, fond=(.26, .11, .08), nu_metal=0, appret=(.07, .015, .012), graine=205, relief=1.6, poussiere=0)
    matiere('tole_i', (.33, .285, .20), usure=.6, rug=.6, rouille=.9, graine=207, relief=.7); matiere('tole_r', (.24, .040, .020), usure=.62, rug=.6, rouille=.9, graine=209, relief=.7); matiere('tole_o', (.50, .200, .030), usure=.62, rug=.6, rouille=.9, graine=211, relief=.7)
    matiere('acier', ACIER, metal=1, rug=.42, rouille=.7, graine=213, relief=.7); matiere('toile', (.115, .088, .058), usure=.05, rug=.9, rouille=.6, crasse=1.5, fond=(.09, .07, .05), nu_metal=0, graine=215, relief=1.6, poussiere=.2)
    matiere('gomme', (.022, .021, .020), usure=.1, rug=.7, rouille=0, relief=.8, graine=219); lueur('oeil', (1., .50, .20)); matiere('noir', (.006, .005, .005), usure=0, rug=.9, rouille=0, graine=221)


# ---------------------------------------------------------------- Rejeton : une bête basse, tout en nerfs, cuirassée
def rj_corps():
    masse([((0, -.24, .55), (0, .02, .60), .135, .17), ((0, .02, .60), (0, .26, .55), .17, .125), ((0, -.14, .47), (0, .16, .46), .10, .09)] + [((s * .10, y, .52), (s * .21, y, .50), .085, .062) for s in (-1, 1) for y in (-.18, 0, .16)], 'chair', .011, 3200, tendons=.006, axe=(0, 1, 0), graine=3)
    for i, y in enumerate((-.25, -.10, .06, .21)):           # carapace : quatre écailles qui se chevauchent
        w = (.30, .37, .36, .29)[i]; plaque([(y - .10, .70 - .02 * i), (y, .765 - .012 * (i - 1) ** 2), (y + .10, .785 - .015 * i), (y + .17, .80 - .02 * i)], [w * .8, w, w * .94, w * .5], ('chitine', 'tole_i', 'chitine', 'tole_r')[i], .022, .55, n=7)
        griffe([(0, y + .10, .77 - .015 * i), (0, y + .19, .86 - .01 * i), (0, y + .33, .90 - .02 * i)], .030, 'os')
        for s in (-1, 1): griffe([(s * w * .42, y + .05, .67), (s * (w * .42 + .07), y + .13, .72), (s * (w * .42 + .10), y + .24, .73)], .020, 'os')
    for s in (-1, 1): cable([(s * .06, -.26, .43), (s * .15, -.08, .39), (s * .10, .18, .42)], .014, 'gomme', 6)
    return module('rj_corps', True)


def rj_abdomen():
    masse([((0, -.02, -.02), (0, .16, .0), .13, .185), ((0, .16, 0), (0, .36, -.03), .185, .15), ((0, .36, -.03), (0, .56, -.10), .15, .06)], 'chair', .011, 2200, tendons=.007, axe=(1, 0, 0), graine=9)
    for i, y in enumerate((.0, .14, .28, .42)):
        w = (.33, .40, .35, .24)[i]; z = .155 - .05 * max(0, i - 1); plaque([(y - .07, z - .01), (y + .03, z + .05), (y + .12, z + .05), (y + .18, z + .055)], [w * .85, w, w * .92, w * .45], ('chitine', 'tole_o', 'chitine', 'chitine')[i], .02, .62, n=7)
        for s in (-1, 1): griffe([(s * w * .46, y + .04, z - .10), (s * (w * .46 + .06), y + .12, z - .08), (s * (w * .46 + .07), y + .22, z - .04)], .017, 'os')
    griffe([(0, .52, -.09), (0, .74, -.06), (0, .92, .14), (0, .90, .38)], .055, 'chitine', .8, 9); griffe([(0, .88, .22), (0, .88, .38), (0, .74, .52)], .032, 'os'); return module('rj_abdomen', True)


def rj_tete():
    masse([((0, .12, .0), (0, -.06, .03), .085, .105), ((0, -.06, .03), (0, -.24, -.02), .10, .055), ((.06, .0, .0), (.085, -.10, -.01), .05, .045), ((-.06, .0, .0), (-.085, -.10, -.01), .05, .045)], 'chair', .008, 2000, tendons=.004, axe=(0, 1, 0), graine=5)
    plaque([(-.31, .005), (-.22, .075), (-.08, .125), (.06, .145), (.20, .20)], [.07, .14, .22, .27, .16], 'chitine', .022, .5, n=7)                          # casque lisse, prolongé vers l'arrière
    plaque([(-.16, .135), (-.04, .168), (.08, .182)], [.08, .13, .10], 'tole_i', .014, .4)
    for s in (-1, 1):
        griffe([(s * .10, .05, .11), (s * .17, .15, .17), (s * .19, .32, .18)], .036, 'os'); griffe([(s * .115, -.04, .06), (s * .17, .04, .07), (s * .20, .15, .05)], .022, 'os')
        for y, r in ((-.15, .014), (-.10, .019), (-.045, .013)): bmo = bmesh.new(); bmesh.ops.create_icosphere(bmo, subdivisions=2, radius=r); bmesh.ops.translate(bmo, verts=bmo.verts, vec=(s * (.078 + (.15 + y) * .28), y, .045)); F._obj(bmo, 'oeil', 0)
        plaque([(-.17, .060), (-.10, .078), (-.02, .072)], [.05, .06, .04], 'chitine', .012, .3, T4(s * .085, 0, .0, 0, s * 28, 0))
        for i in range(6): griffe([(s * (.020 + .011 * i), -.27 + i * .035, -.045), (s * (.026 + .012 * i), -.285 + i * .035, -.09), (s * (.020 + .012 * i), -.27 + i * .035, -.125 + .008 * i)], .010, 'os', .8, 3)
    return module('rj_tete', True)


def rj_mandibule():
    masse([((0, .03, 0), (.05, -.08, -.01), .032, .026)], 'chair', .006, 260, tendons=.002, axe=(0, 1, 0)); griffe([(.045, -.05, -.01), (.085, -.16, -.015), (.05, -.27, -.02), (-.045, -.33, -.02)], .032, 'os', .6, 8)
    for t in (0, 1): griffe([(.07 - .02 * t, -.17 - .07 * t, -.015), (.03 - .02 * t, -.19 - .07 * t, -.017), (.01 - .02 * t, -.215 - .06 * t, -.018)], .010, 'os', .7, 3)
    return module('rj_mandibule', True)


def rj_patte():
    a, b, c, d = (0, 0, 0), (.30, 0, .30), (.58, 0, .10), (.80, 0, -.50)
    masse([(a, (.15, 0, .16), .058, .062), ((.15, 0, .16), b, .062, .034), (b, (.43, 0, .22), .036, .046), ((.43, 0, .22), c, .046, .026)], 'chair', .009, 1100, tendons=.005, axe=(1, 0, .5), graine=11)
    plaque([(-.17, .0), (-.02, .045), (.12, .03), (.20, .0)], [.06, .11, .10, .04], 'chitine', .016, .6, T4(.17, 0, .20, 0, 0, 90) @ T4(rx=45)); plaque([(-.14, .0), (0, .036), (.15, .0)], [.05, .09, .05], 'chitine', .014, .6, T4(.45, 0, .235, 0, 0, 90) @ T4(rx=-36))
    griffe([(.29, 0, .30), (.33, 0, .40), (.27, 0, .53)], .034, 'os'); griffe([(.55, 0, .13), (.70, 0, -.02), (.78, 0, -.26), (.80, 0, -.50)], .044, 'chitine', .7, 9); griffe([(.70, 0, -.02), (.80, 0, .02), (.88, 0, .10)], .018, 'os')
    return module('rj_patte', True)


def rj_bras():
    masse([((0, .03, -.03), (.06, -.05, .10), .066, .070), ((.06, -.05, .10), (.10, -.12, .20), .068, .046)], 'chair', .009, 900, tendons=.005, axe=(0, -.5, .8), graine=15); plaque([(-.12, 0), (0, .05), (.11, .02)], [.08, .13, .07], 'chitine', .018, .6, T4(.085, -.03, .11, 0, 34, 0) @ T4(rx=-60))
    griffe([(.10, -.08, .20), (.14, -.02, .30), (.12, .08, .38)], .032, 'os'); return module('rj_bras', True)


def rj_faux():
    """la lame : un os long, courbe, au fil clair"""
    masse([((0, 0, 0), (.015, -.17, .035), .044, .052), ((.015, -.17, .035), (.02, -.31, .05), .050, .034)], 'chair', .008, 700, tendons=.004, axe=(0, 1, 0), graine=17)
    griffe([(.02, -.22, .06), (.02, -.44, .10), (.02, -.66, .04), (.02, -.86, -.14)], .070, 'os', .22, 12); plaque([(-.36, .095), (-.24, .125), (-.10, .09)], [.06, .10, .07], 'chitine', .016, .6, T4(.02))
    for i in range(3): griffe([(.02, -.40 - i * .12, .045 - i * .02), (.02, -.42 - i * .12, -.01 - i * .03), (.02, -.40 - i * .12, -.05 - i * .035)], .016, 'os', .4, 3)
    return module('rj_faux', True)


# ---------------------------------------------------------------- Carcasse : un matelot que la chair a repris
def cc_jambes():
    for s in (-1, 1):
        masse([((s * .115, .0, .97), (s * .15, -.05, .74), .125, .105), ((s * .15, -.05, .74), (s * .165, -.10, .54), .105, .078)], 'toile', .012, 1300, plis=.012, axe=(0, 0, 1), graine=s * 4)
        masse([((s * .165, -.09, .54), (s * .165, .0, .36), .080, .088), ((s * .165, .0, .36), (s * .165, .05, .18), .088, .066)], 'toile', .011, 1000, plis=.011, axe=(0, 0, 1), graine=s * 7)
        plaque([(-.20, .47), (-.235, .55), (-.215, .64), (-.16, .69)], [.10, .15, .15, .09], 'tole_i' if s > 0 else 'tole_o', .024, .55, T4(s * .16)); plaque([(-.045, .20), (-.105, .30), (-.13, .41), (-.115, .46)], [.10, .14, .15, .11], 'tole_i', .02, .6, T4(s * .165))
        masse([((s * .165, .06, .10), (s * .165, .05, .20), .085, .082), ((s * .165, .05, .07), (s * .172, -.13, .055), .080, .072)], 'gomme', .010, 700); plaque([(-.235, .02), (-.225, .085), (-.13, .135), (-.03, .155)], [.14, .17, .165, .13], 'acier', .016, .45, T4(s * .170)); bloc(s * .168, -.05, .014, .19, .36, .028, 'gomme', .008)
        for z in (.245, .185): bloc(s * .165, .035, z, .19, .19, .022, 'gomme', .006)
    masse([((-.10, .0, .98), (.10, .0, .98), .14, .14), ((0, .02, .90), (0, 0, 1.04), .11, .14)], 'toile', .012, 900, plis=.008, axe=(0, 0, 1)); bloc(0, -.01, 1.055, .40, .30, .050, 'gomme', .014); bloc(.02, -.165, 1.05, .11, .04, .075, 'acier', .012); [bloc(s * .185, -.05, 1.0, .07, .13, .12, 'tole_r' if s > 0 else 'gomme', .014) for s in (-1, 1)]
    return module('cc_jambes', True)


def cc_torse():
    # le dos, énorme, a crevé le scaphandre ; la poitrine s'ouvre sur les côtes
    masse([((0, .0, .02), (0, .02, .26), .145, .165), ((0, .02, .26), (0, .06, .50), .18, .225), ((-.17, .05, .58), (.19, .04, .60), .135, .145), ((0, .13, .52), (.04, .17, .70), .17, .125), ((.24, .05, .62), (.31, .02, .66), .125, .11)], 'chair', .013, 4200, tendons=.009, axe=(1, 0, .3), graine=21)
    masse([((0, .035, .0), (0, .05, .20), .160, .178), ((-.13, .07, .22), (-.17, .07, .46), .125, .150)], 'toile', .013, 1600, plis=.012, axe=(0, 0, 1), graine=23)
    for s in (-1, 1): plaque([(-.155, .10), (-.225, .24), (-.235, .40), (-.17, .54)], [.10, .17, .19, .14], 'tole_i', .026, .35, T4(s * .165, .02, 0, 0, 0, s * 34))
    masse([((0, -.13, .16), (0, -.165, .42), .06, .075)], 'noir', .012, 300)
    for i in range(6):                                       # côtes ouvertes, comme une mâchoire
        z = .15 + i * .066; w = .135 + .025 * math.sin(i / 5 * math.pi)
        for s in (-1, 1): griffe([(s * w, -.07, z + .02), (s * (w + .015), -.20, z), (s * (.075 + .012 * (i % 2)), -.285, z - .012), (s * .018, -.275, z - .03)], .019, 'os', .7, 6)
    for x, z, r in ((0, .33, .034), (.045, .22, .020), (-.04, .42, .016)): bmo = bmesh.new(); bmesh.ops.create_icosphere(bmo, subdivisions=2, radius=r); bmesh.ops.translate(bmo, verts=bmo.verts, vec=(x, -.215, z)); F._obj(bmo, 'oeil', 0)
    # épaule gauche : la carapace a pris ; épaule droite : la plaque du scaphandre tient encore
    for i in range(3): plaque([(-.16, .0), (-.02, .06), (.12, .04), (.22, .035)], [.17, .23 - .02 * i, .22 - .02 * i, .10], 'chitine', .026, .55, T4(.27 + i * .055, .05, .755 - i * .075, -8, 24 + i * 20, 8), n=7)
    plaque([(-.15, .0), (-.03, .06), (.10, .05), (.17, .0)], [.17, .25, .24, .16], 'tole_o', .026, .6, T4(-.30, .02, .70, 0, -30, 0), n=7); bloc(-.335, -.05, .757, .10, .035, .012, 'tole_i', .003, ry=-30)
    for P, r in (([(.12, .16, .72), (.17, .28, .90), (.10, .42, 1.06)], .050), ([(.0, .22, .70), (.0, .38, .82), (-.04, .55, .88)], .044), ([(.26, .12, .74), (.36, .22, .92), (.36, .34, 1.06)], .042), ([(-.12, .20, .62), (-.18, .34, .72), (-.22, .48, .74)], .036), ([(.10, .25, .52), (.13, .42, .60), (.12, .56, .62)], .036)): griffe(P, r, 'os', .7, 8)
    bloc(-.09, .245, .33, .20, .13, .30, 'tole_r', .028, rz=6); T_ = tube((-.15, .30, .18), (-.15, .31, .47), .050, 'tole_i', 10, .012); cable([(-.10, .30, .48), (-.26, .26, .62), (-.24, .06, .72), (-.10, -.08, .70)], .020, 'gomme', 7); cable([(-.04, .30, .20), (.10, .30, .06), (.17, .12, .04)], .016, 'gomme', 6)
    for a in range(10):                                      # collerette du casque
        if a in (2, 3): continue
        t = math.radians(a * 36 + 9); bloc(.150 * math.cos(t), .145 * math.sin(t) - .01, .765, .034, .10, .062, 'acier', .010, rz=math.degrees(t))
    return module('cc_torse', True)


def coquille(R, z0, z1, a0, a1, mat, ep=.016, n=9, m=8, ecrase=(1, 1.08, 1.05), M=None):
    """morceau de casque : portion de sphère épaisse (angles en degrés, 0 = droite, -90 = devant)"""
    bm = bmesh.new(); V = []
    for r in (R, R - ep):
        L = []
        for j in range(m + 1):
            f = math.radians(z0 + (z1 - z0) * j / m); L.append([bm.verts.new((r * math.cos(f) * math.cos(a) * ecrase[0], r * math.cos(f) * math.sin(a) * ecrase[1], r * math.sin(f) * ecrase[2])) for a in [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]])
        V.append(L)
    for k, L in enumerate(V):
        for j in range(m):
            for i in range(n): q = (L[j][i], L[j][i + 1], L[j + 1][i + 1], L[j + 1][i]); bm.faces.new(q if not k else q[::-1])
    A, B = V
    for j in range(m):
        for i in (0, n): bm.faces.new((A[j][i], A[j + 1][i], B[j + 1][i], B[j][i]))
    for i in range(n):
        for j in (0, m): bm.faces.new((A[j][i], A[j][i + 1], B[j][i + 1], B[j][i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); o = F._obj(bm, mat, .003, lisse=40)
    if M: o.data.transform(M)
    return o


def cc_tete():
    # un casque rond, éclaté d'un côté ; dedans, ce qui reste d'un visage
    M = T4(0, .02, .05); coquille(.185, 22, 90, -180, 180, 'tole_i', .02, 28, 6, M=M); coquille(.185, -48, 22, 8, 172, 'tole_i', .02, 14, 7, M=M); coquille(.190, -48, 14, 150, 212, 'tole_o', .022, 6, 6, M=M); coquille(.190, -48, 6, -12, 30, 'tole_o', .022, 5, 6, M=M)
    coquille(.186, -22, 22, -148, -112, 'noir', .008, 5, 5, M=M)                                                                               # verre encore en place
    for a, b, c in ((-104, -96, 9), (-84, -76, 13), (-60, -50, 8)): griffe([(.186 * math.cos(math.radians(a)), .20 * math.sin(math.radians(a)) + .02, .13), (.180 * math.cos(math.radians((a + b) / 2)), .20 * math.sin(math.radians((a + b) / 2)) + .02, .10), (.18 * math.cos(math.radians(b)), .20 * math.sin(math.radians(b)) + .02, .13 - c * .008)], .018, 'noir', .3, 3)
    bloc(0, .02, .252, .06, .24, .022, 'tole_r', .008); bloc(.17, .03, .16, .035, .09, .06, 'acier', .010); tube((.18, -.06, .165), (.18, -.10, .165), .022, 'acier', 8, .004)
    masse([((0, .0, .06), (0, -.03, .05), .098, .095), ((0, -.07, -.01), (0, -.09, -.03), .058, .048), ((.045, -.075, .045), (.06, -.05, .03), .034, .034), ((-.045, -.075, .045), (-.06, -.05, .03), .034, .034), ((0, -.105, .09), (0, -.06, .13), .042, .05)], 'os', .006, 1800, tendons=.0025, axe=(0, 0, 1), graine=31)
    for s in (-1, 1): masse([((s * .041, -.120, .047), (s * .048, -.106, .045), .030, .028)], 'noir', .005, 160)
    bmo = bmesh.new(); bmesh.ops.create_icosphere(bmo, subdivisions=2, radius=.0085); bmesh.ops.translate(bmo, verts=bmo.verts, vec=(.041, -.141, .046)); F._obj(bmo, 'oeil', 0)   # une seule braise, l'autre orbite est vide
    for s in (-1, 1): plaque([(-.150, .064), (-.128, .088), (-.09, .105)], [.050, .062, .05], 'os', .014, .35, T4(s * .040, 0, 0, 0, -s * 20, 0))
    masse([((0, -.138, .010), (0, -.130, .0), .014, .016)], 'noir', .004, 90)
    for i in range(7): griffe([((i - 3) * .0145, -.130 + abs(i - 3) * .004, -.040), ((i - 3) * .0148, -.138 + abs(i - 3) * .004, -.062), ((i - 3) * .0145, -.132 + abs(i - 3) * .004, -.082 - .006 * (i % 2))], .0085, 'os', .8, 3)
    for P, r in (([(.09, .02, .17), (.20, .05, .27), (.24, .14, .40)], .034), ([(.05, .10, .20), (.10, .20, .30), (.10, .32, .36)], .028)): griffe(P, r, 'os')
    cable([(-.06, .10, -.08), (-.13, .16, -.14), (-.10, .20, -.24)], .018, 'gomme', 6); cable([(.05, .06, -.06), (.06, .05, -.14), (.02, .04, -.20)], .034, 'chair', 7); cable([(-.03, .05, -.06), (-.04, .04, -.14), (-.02, .03, -.20)], .038, 'chair', 7)
    return module('cc_tete', True)


def cc_machoire():
    masse([((.058, .06, .02), (.050, -.03, -.03), .017, .017), ((-.058, .06, .02), (-.050, -.03, -.03), .017, .017), ((.045, -.035, -.035), (0, -.070, -.045), .018, .020), ((-.045, -.035, -.035), (0, -.070, -.045), .018, .020)], 'os', .005, 700, tendons=.002)
    for i in range(6): griffe([((i - 2.5) * .015, -.074 + abs(i - 2.5) * .006, -.035), ((i - 2.5) * .0155, -.082 + abs(i - 2.5) * .006, -.012), ((i - 2.5) * .015, -.076 + abs(i - 2.5) * .006, .008 + .006 * (i % 2))], .008, 'os', .8, 3)
    for s in (-1, 1): griffe([(s * .05, -.03, -.045), (s * .075, -.10, -.075), (s * .055, -.17, -.07)], .016, 'os')
    masse([((0, .03, -.03), (0, -.03, -.04), .030, .026)], 'chair', .006, 200, tendons=.002); return module('cc_machoire', True)


def cc_bras():
    e, c, m = (.03, .0, -.02), (.07, -.10, -.42), (.03, -.38, -.80)
    masse([(e, (.06, -.04, -.18), .105, .092), ((.06, -.04, -.18), c, .092, .068)], 'toile', .011, 1100, plis=.012, axe=(0, .2, 1), graine=41)
    masse([(c, (.055, -.21, -.56), .072, .082), ((.055, -.21, -.56), m, .080, .046), (m, (.03, -.44, -.90), .052, .058)], 'chair', .009, 1700, tendons=.008, axe=(0, .55, .8), graine=43)
    plaque([(-.13, 0), (0, .045), (.13, .012)], [.10, .15, .10], 'tole_i', .022, .6, T4(.135, -.05, -.21, 0, 76, 0) @ T4(rz=90)); plaque([(-.15, .0), (0, .05), (.16, .01)], [.08, .14, .07], 'chitine', .022, .6, T4(.075, -.17, -.62, 0, 0, 0) @ T4(rx=52)); griffe([(.07, -.06, -.44), (.09, .06, -.46), (.08, .20, -.40)], .040, 'os')
    for z in (-.345, -.375): bloc(.068, -.085, z, .15, .155, .018, 'gomme', .006, rx=14)
    for i, x in enumerate((-.045, .010, .062)):              # trois doigts, trois lames
        L = (.88, 1.1, .96)[i]; masse([((.03 + x * .6, -.45, -.90), (.03 + x * 1.35, -.52, -.90 - .10 * L), .026, .021)], 'chair', .006, 220, tendons=.003, axe=(0, .3, 1)); griffe([(.03 + x * 1.3, -.505, -.90 - .08 * L), (.03 + x * 1.8, -.60, -.90 - .20 * L), (.03 + x * 1.9, -.62, -.90 - .36 * L), (.03 + x * 1.6, -.54, -.90 - .52 * L)], .030, 'os', .5, 9)
    griffe([(.0, -.40, -.86), (-.06, -.45, -.96), (-.05, -.44, -1.08)], .024, 'os', .6); return module('cc_bras', True)


# ---------------------------------------------------------------- Sentinelle : le drone de sécurité du bord
def sn_corps():
    """un oeil blindé suspendu sous une hélice carénée"""
    M = T4(0, 0, 0); coquille(.27, -8, 62, -150, -30, 'tole_i', .03, 14, 7, (1.05, 1.15, .95)); coquille(.27, -8, 70, 30, 150, 'tole_i', .03, 14, 7, (1.05, 1.1, .95)); coquille(.255, -80, -12, -180, 180, 'acier', .03, 24, 6, (1, 1.1, .9)); coquille(.25, -10, 80, -180, 180, 'gomme', .02, 20, 6, (1, 1.05, .9))
    for s in (-1, 1): plaque([(-.24, .05), (-.08, .10), (.12, .10), (.26, .04)], [.10, .17, .17, .08], 'tole_i', .03, .4, T4(s * .235, 0, .02, 0, s * 62, 0)); bloc(s * .30, .02, .0, .10, .16, .13, 'acier', .025); tube((s * .33, .02, 0), (s * .42, .02, 0), .062, 'gomme', 10, .010)
    tube((0, -.255, .02), (0, -.345, .02), .115, 'acier', 14, .014); tube((0, -.33, .02), (0, -.362, .02), .092, 'gomme', 14, .010); tube((0, -.352, .02), (0, -.372, .02), .052, 'oeil', 14, .006); [bloc(0, -.376, .02 + s * .046, .15, .022, .050, 'acier', .008) for s in (-1, 1)]; [bloc(s * .092, -.352, .075, .03, .012, .012, 'oeil', .002) for s in (-1, 1)]
    plaque([(-.41, .110), (-.30, .175), (-.10, .245)], [.17, .26, .28], 'tole_o', .026, .32); [plaque([(-.33, -.06), (-.30, -.14), (-.18, -.21)], [.12, .16, .12], 'tole_i', .026, .3, T4(s * .10, 0, 0, 0, 0, s * 22)) for s in (-1, 1)]; bloc(0, .30, .02, .26, .10, .20, 'tole_r', .03); [bloc(0, .36, -.03 + i * .05, .18, .03, .022, 'gomme', .004) for i in range(3)]
    for i in range(20):                                      # carénage de l'hélice
        a = math.radians(i * 18); 
        if i == 4: continue
        bloc(.33 * math.cos(a), .33 * math.sin(a) + .02, .34, .045, .112, .10, 'acier' if i % 7 else 'tole_o', .012, rz=math.degrees(a))
    for i in range(4): a = math.radians(45 + i * 90); tube((.05 * math.cos(a), .05 * math.sin(a) + .02, .34), (.32 * math.cos(a), .32 * math.sin(a) + .02, .34), .016, 'acier', 6, .003); bloc(.17 * math.cos(a + .5), .17 * math.sin(a + .5) + .02, .335, .23, .05, .010, 'gomme', .002, rz=math.degrees(a + .5), rx=14)
    tube((0, .02, .22), (0, .02, .39), .055, 'acier', 10, .010); tube((.13, .20, .18), (.15, .24, .62), .008, 'acier', 5, 0); cable([(-.10, .24, .10), (-.18, .32, -.06), (-.06, .30, -.20)], .016, 'gomme', 6); cable([(.10, .24, .06), (.18, .31, -.10), (.05, .27, -.21)], .013, 'gomme', 6)
    for s in (-1, 1): griffe([(s * .11, -.02, -.20), (s * .16, -.10, -.32), (s * .10, -.20, -.36)], .026, 'acier', .7)
    return module('sn_corps', True)


def sn_canon():
    """canon jumelé ; origine : l'axe de l'épaule"""
    bloc(0, .02, 0, .13, .26, .15, 'tole_i', .028); bloc(0, .05, .085, .09, .16, .04, 'tole_o', .012); [tube((s * .030, -.08, -.005), (s * .030, -.44, -.005), .022, 'acier', 10, .004) for s in (-1, 1)]; [tube((s * .030, -.40, -.005), (s * .030, -.47, -.005), .030, 'gomme', 10, .006) for s in (-1, 1)]
    for i in range(3): bloc(0, -.15 - i * .07, -.005, .13, .022, .066, 'gomme', .008)
    bloc(0, .17, -.02, .10, .09, .10, 'acier', .018); cable([(.03, .16, .05), (.09, .10, .12), (.03, -.02, .09)], .012, 'gomme', 6); return module('sn_canon', True)


PIECES = (rj_corps, rj_abdomen, rj_tete, rj_mandibule, rj_patte, rj_bras, rj_faux, cc_jambes, cc_torse, cc_tete, cc_machoire, cc_bras, sn_corps, sn_canon)


def montage(P):
    I = Matrix.Identity(4); mi = Matrix.Scale(-1, 4, (1, 0, 0)); cote = lambda s: I if s > 0 else mi
    rj = [(P['rj_corps'], I), (P['rj_abdomen'], T4(0, .36, .5)), (P['rj_tete'], T4(0, -.30, .56))]
    for s in (-1, 1):
        rj.append((P['rj_mandibule'], T4(s * .075, -.47, .50) @ cote(s)))
        for i, z in enumerate((.16, 0, -.18)): rj.append((P['rj_patte'], T4(s * .17, -z, .5, 0, 0, (1 - i) * -s * 24) @ cote(s)))
        rj += [(P['rj_bras'], T4(s * .15, -.2, .6) @ cote(s)), (P['rj_faux'], T4(s * .25, -.32, .80, 66) @ cote(s))]
    t = T4(0, 0, 1., 26); h = t @ T4(0, -.05, .84, -17); cc = [(P['cc_jambes'], I), (P['cc_torse'], t), (P['cc_tete'], h), (P['cc_machoire'], h @ T4(0, -.08, -.08, 14))] + [(P['cc_bras'], t @ T4(s * .3, 0, .65, -12) @ cote(s)) for s in (-1, 1)]
    sn = [(P['sn_corps'], T4(0, 0, 1.3))] + [(P['sn_canon'], T4(s * .47, -.0, 1.3) @ cote(s)) for s in (-1, 1)]
    return rj, cc, sn


if __name__ == '__main__':
    vider(); matieres()
    if sys.argv[1:2] == ['apercu']:
        if not os.environ.get('FIN'):                        # matières simples : on juge les formes en quelques secondes
            for n, c in dict(chitine=(.050, .030, .024), os=OS, chair=(.105, .026, .020), tole_i=(.33, .285, .20), tole_r=(.24, .040, .020), tole_o=(.50, .200, .030), acier=(.3, .3, .3), toile=(.115, .088, .058), gomme=(.022, .021, .020), noir=(.006, .005, .005)).items():
                m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = .5; b.inputs['Metallic'].default_value = float(n == 'acier'); MATS[n] = m
        q = os.environ.get('QUOI', 'rj,cc,sn').split(','); P = {f.__name__: f() for f in PIECES if f.__name__[:2] in q}
        class D(dict): __missing__ = lambda s, k: None
        gs = [[(o, M) for o, M in g if o] for g in montage(D(P))]; regarder([g for g in gs if g], sys.argv[2]); print({k: len(o.data.polygons) for k, o in P.items()})
    else:
        L = [f() for f in PIECES]
        for o in L: o.data.transform(Matrix.Scale(2.5, 4))   # cuite agrandie : l'usure garde un grain fin
        cuire('essaim', L, RES, SPP, SORTIE)
