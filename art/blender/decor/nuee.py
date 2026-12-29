"""L'essaim de l'espace vu de près, depuis la tourelle : ce que le Rejeton devient quand il n'a plus de plancher.
   python3 nuee.py  ->  assets/modeles/decor/nuee.glb ; GR=2 python3 nuee.py apercu IMAGE
   Origine de chaque pièce à son articulation (src/cockpitNuee.js) ; avant vers -Y ; l'aile est celle du côté +X."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from creatures import *
RES = int(os.environ.get('RES', 2048))


def nu_corps():
    """un fuselage de muscles sous des écailles, une gueule verticale devant"""
    P = os_([(0, -.42, .0), (0, -.10, .0), (0, .25, .01), (0, .55, .03)], [.105, .165, .150, .070], 'muscle', .04, 1.15)
    P += os_([(.10, -.18, -.02), (.21, -.06, .02)], [.105, .085], 'muscle', .04, sym=True) + os_([(.06, .16, -.04), (.15, .28, -.03), (.12, .44, .0)], [.075, .070, .030], 'muscle', .03, sym=True)
    for y in (-.22, -.08, .06, .20, .33): P += boule((.055, y, -.135 + .05 * abs(y - .02)), (.050, .060, .045), 'gueule', .020, sym=True)          # poches du ventre, qui couvent
    for y, w, h, z in ((-.24, .165, .110, .065), (-.10, .205, .130, .075), (.06, .200, .130, .075), (.22, .165, .110, .065), (.37, .120, .085, .055), (.49, .080, .060, .045)):
        P += boule((0, y, z), (w, .118, h), 'chitine', .009, axe=(1, 0, 0), rot=(14, 0, 0)) + boule((w * .88, y + .03, z - .045), (.050, .092, .042), 'chitine_r', .009, rot=(8, 28, 9), sym=True) + os_([(0, y - .06, z + h * .82), (0, y + .10, z + h * 1.18)], [.014, .026], 'chitine', .022)
    # la tête : un soc fendu
    P += os_([(0, -.70, .035), (0, -.55, .085), (0, -.36, .125)], [.040, .078, .105], 'chitine', .02, 1.4) + os_([(.045, -.68, .060), (.120, -.54, .100), (.170, -.36, .115), (.185, -.18, .125)], [.014, .025, .032, .018], 'chitine_r', .010, sym=True)
    P += os_([(.030, -.66, -.050), (.075, -.52, -.075), (.105, -.36, -.070)], [.024, .040, .046], 'peau', .015, sym=True) + os_([(.0, -.52, .0), (0, -.36, .0)], [.045, .080], 'gueule', .02) + trou((0, -.62, -.004), (.050, .150, .044), k=.012)
    P += trou((.106, -.545, .070), (.026, .040, .018), rot=(0, 0, 24), sym=True) + trou((.140, -.445, .080), (.020, .032, .014), rot=(0, 0, 14), sym=True)
    L = [forme(P, 5200, .0046)]
    for s in (-1, 1):
        L += [oeil_((s * .102, -.552, .068), .0150), oeil_((s * .137, -.450, .079), .0105)]
        for i in range(7): x, y = s * (.026 + .011 * i), -.690 + i * .042; L.append(griffe_([(x, y, .028), (x * 1.1, y - .022, -.004), (x * .9, y - .010, -.040 + .005 * (i % 3))], (.0125, .0095)[i % 2], 'os', .8, 4)); L.append(griffe_([(x * .95, y + .010, -.052), (x * 1.05, y - .014, -.030), (x * .95, y - .004, .004 - .004 * (i % 2))], (.0085, .0115)[i % 2], 'os', .8, 4))
        # mandibules, cornes de joue, ergots
        L.append(griffe_([(s * .120, -.46, -.050), (s * .200, -.64, -.070), (s * .150, -.82, -.060), (s * .040, -.90, -.040)], .044, 'os', .6, 9)); L.append(griffe_([(s * .175, -.30, .120), (s * .260, -.14, .170), (s * .270, .10, .150)], .038, 'chitine_r', .6, 7)); L.append(griffe_([(s * .150, .24, .06), (s * .235, .38, .11), (s * .240, .56, .09)], .030, 'chitine_r', .6, 6))
        for i in range(4): L.append(oeil_((s * .060, -.205 + i * .140, -.176 + .05 * abs(-.205 + i * .140)), .0085))
        for y in (-.02, .16): L.append(griffe_([(s * .10, y, -.12), (s * .17, y - .05, -.24), (s * .12, y - .17, -.31)], .026, 'chitine', .6, 7))          # pattes repliées
    for y, h, r in ((-.16, .15, .030), (.0, .23, .040), (.16, .20, .036), (.31, .13, .026)): L.append(griffe_([(0, y, .185), (0, y + h * .45, .195 + h * .62), (0, y + h * 1.35, .205 + h)], r, 'chitine_r', .5, 8))
    plaque([(-.18, .0), (-.02, .035), (.14, .03), (.20, .01)], [.13, .21, .20, .10], 'tole_i', .014, .45, T4(.115, .06, .195, 6, 38, 12)); plaque([(-.12, .0), (.0, .02), (.12, .0)], [.11, .16, .12], 'tole_r', .013, .4, T4(-.135, -.14, .180, -4, -42, -14)); plaque([(-.09, .0), (.0, .02), (.10, .0)], [.09, .13, .10], 'tole_o', .013, .5, T4(-.085, .23, .165, -3, -30, 8))
    return assembler('nu_corps', L + [ferraille()])


def nu_aile():
    """un bras devenu aile : os porteurs, voile de peau déchiré entre eux, une faux au bout"""
    e, c, m, b = (.0, .0, .0), (.42, -.13, .10), (1.02, -.06, .04), (1.30, .16, -.05)
    P = os_([(-.03, .02, .0), (.16, -.06, .045), c], [.105, .100, .060], 'muscle', .03) + os_([(.08, .05, -.02), (.34, -.02, .045)], [.055, .030], 'gueule', .015) + os_([c, (.70, -.135, .085), m], [.062, .058, .036], 'muscle', .02) + os_([m, (1.18, .03, .0), b], [.036, .030, .018], 'chitine_r', .012)
    for t, w in ((.10, .125), (.24, .115), (.37, .095)): P += boule((t, -.055 - t * .16, .085 + t * .08), (.105, w, .040), 'chitine', .008, axe=(1, 0, 0), rot=(0, -10, -16))
    for t, w in ((.52, .080), (.66, .075), (.80, .066), (.93, .054)): P += boule((t, -.145 + (t - .5) * .10, .125 - (t - .5) * .10), (.095, w, .032), 'chitine', .008, axe=(1, 0, 0), rot=(0, 8, 6))
    D = (((.40, -.08, .085), (.52, .22, .050), (.50, .52, -.02), (.44, .74, -.09)), ((.72, -.10, .070), (.86, .18, .040), (.86, .46, -.02), (.80, .68, -.10)), ((1.0, -.04, .04), (1.12, .18, .010), (1.12, .40, -.04), (1.05, .60, -.11)))
    for q in D: P += os_([(x, y, z + .008) for x, y, z in q], [.034, .029, .022, .010], 'os', .010)
    L = [forme(P, 3600, .0046)]
    # le voile, troué, tendu entre les os
    V = []
    for A, B in ((((.06, .06, -.01), (.10, .26, -.02), (.16, .42, -.04), (.20, .52, -.06)), D[0]), (D[0], D[1]), (D[1], D[2])):
        for i in range(3): V += os_([A[i], B[i]], [.012, .012], 'gueule', .05) + os_([[(p + q) / 2 for p, q in zip(A[i], A[i + 1])], [(p + q) / 2 for p, q in zip(B[i], B[i + 1])]], [.012, .012], 'gueule', .05)
    V2 = [boule((x, y, z), (.17, .24, .012), 'gueule', .06, axe=(0, 1, 0), rot=(-9, 0, 0))[0] for x, y, z in ((.27, .20, .02), (.68, .18, .045), (.96, .17, .02))]
    trous = np.array(((.30, .38, .0, .055), (.66, .40, .0, .070), (.98, .36, -.03, .050), (.74, .20, .04, .030), (.22, .16, .0, .028), (1.02, .16, .0, .026)))
    def reste(X):
        r = np.minimum(.66 - X[:, 1] - .20 * np.abs(np.sin(X[:, 0] * 8.2 + .4)) ** .7, 1.2 - X[:, 0])
        for x, y, z, R in trous: r = np.minimum(r, np.hypot(X[:, 0] - x, (X[:, 1] - y) * .7) - R)
        return r
    L.append(toile_(V + V2, 2200, .006, reste, .0050, .011, 'gueule', .6, .8))
    L.append(griffe_([(1.26, .12, -.03), (1.52, .10, -.02), (1.66, -.14, -.09), (1.58, -.44, -.20)], .062, 'os', .30, 12)); L.append(griffe_([(.42, -.17, .13), (.50, -.31, .19), (.66, -.42, .17)], .034, 'chitine_r', .6, 7)); L.append(griffe_([(1.00, -.09, .06), (1.08, -.20, .09), (1.20, -.27, .06)], .024, 'chitine_r', .6, 6))
    plaque([(-.11, .0), (.0, .022), (.13, .0)], [.10, .15, .10], 'tole_a', .013, .4, T4(.27, -.07, .160, 0, 8, -108)); return assembler('nu_aile', L + [ferraille()])


def nu_queue():
    """un fouet d'écailles, un dard"""
    q = [(0, .0, .0), (0, .26, .0), (0, .54, -.02), (0, .80, -.03)]; P = os_(q, [.066, .050, .036, .024], 'muscle', .03)
    for i in range(8): y = .02 + i * .100; g = 1 - .085 * i; P += boule((0, y, .010 - .004 * i), (.078 * g, .078, .066 * g), 'chitine', .008, axe=(1, 0, 0), rot=(14, 0, 0))
    L = [forme(P, 1500, .0044), griffe_([(0, .78, -.03), (0, .94, -.02), (0, 1.10, .05), (0, 1.18, .20)], .050, 'os', .5, 10)]
    for i in range(6):
        y = .10 + i * .115; g = 1 - .10 * i; L.append(griffe_([(0, y, .055 * g), (0, y + .06, .13 * g), (0, y + .16, .16 * g)], .022 * g, 'chitine_r', .6, 5)); L += [griffe_([(s * .06 * g, y, .0), (s * .15 * g, y + .06, .01), (s * .17 * g, y + .17, .0)], .020 * g, 'chitine_r', .6, 5) for s in (-1, 1)]
    return assembler('nu_queue', L)


def nu_garde():
    """le garde : une épaule de chair qui porte un morceau de croiseur et ses canons"""
    P = os_([(0, -.40, .0), (0, .0, .02), (0, .42, .04)], [.150, .250, .150], 'muscle', .05, 1.25) + os_([(.14, -.20, .0), (.34, -.06, .03)], [.155, .110], 'muscle', .05, sym=True) + os_([(.10, .16, -.06), (.24, .34, -.03), (.20, .52, .02)], [.110, .095, .045], 'muscle', .04, sym=True)
    for y in (-.26, -.08, .10, .28): P += boule((.085, y, -.205 + .10 * abs(y)), (.075, .080, .060), 'gueule', .024, sym=True)
    for y, w, h, z in ((-.30, .22, .13, .085), (.30, .23, .14, .11), (.46, .165, .11, .09)): P += boule((0, y, z), (w, .150, h), 'chitine', .010, axe=(1, 0, 0), rot=(12, 0, 0)) + boule((w * .88, y + .03, z - .05), (.065, .115, .050), 'chitine_r', .010, rot=(8, 28, 8), sym=True)
    P += os_([(.05, -.62, .02), (.14, -.48, .08), (.22, -.28, .11)], [.050, .085, .085], 'chitine', .02, 1.2, sym=True) + os_([(.06, -.60, -.09), (.13, -.44, -.12), (.18, -.26, -.11)], [.034, .055, .065], 'peau', .02, sym=True) + trou((0, -.55, -.02), (.085, .20, .065), k=.015) + os_([(0, -.36, -.02), (0, -.22, .0)], [.090, .11], 'gueule', .02)
    L = [forme(P, 5200, .0052)]
    for s in (-1, 1):
        L += [oeil_((s * .115, -.560, .085), .020), oeil_((s * .175, -.440, .110), .014), oeil_((s * .070, -.590, .060), .010), griffe_([(s * .15, -.42, -.10), (s * .27, -.64, -.13), (s * .22, -.88, -.11), (s * .07, -.98, -.07)], .062, 'os', .6, 10), griffe_([(s * .26, .10, .12), (s * .42, .30, .20), (s * .43, .60, .17)], .052, 'chitine_r', .6, 8)]
        for i in range(6): x, y = s * (.035 + .021 * i), -.640 + i * .052; L.append(griffe_([(x, y, .040), (x * 1.08, y - .03, -.005), (x * .92, y - .012, -.060)], .0165, 'os', .8, 4)); L.append(griffe_([(x * .95, y + .012, -.090), (x * 1.05, y - .018, -.055), (x * .95, y, -.005)], .0140, 'os', .8, 4))
        for i in range(3): L.append(oeil_((s * .092, -.26 + i * .18, -.262 + .10 * abs(-.26 + i * .18)), .012))
        for y in (.0, .20): L.append(griffe_([(s * .16, y, -.18), (s * .26, y - .07, -.34), (s * .19, y - .24, -.43)], .038, 'chitine', .6, 7))
    # le morceau de croiseur, sur le dos : tôles, nervures, un tuyau arraché
    coque([(s * x, y, z) for s in (-1, 1) for x, y, z in ((.10, -.30, .235), (.24, -.16, .205), (.27, .12, .215), (.17, .27, .235), (.13, -.26, .310), (.19, .10, .325), (.06, -.34, .265))], 'tole_i', .014)
    for y in (-.18, -.04, .10): bloc(0, y, .328, .33, .030, .030, 'acier', .007)
    for s in (-1, 1): bloc(s * .235, -.02, .275, .022, .22, .085, 'tole_a', .008, ry=s * 24); bloc(s * .10, .03, .330, .09, .15, .014, 'tole_o' if s > 0 else 'tole_r', .004); boulons([(s * x, y, .322) for x in (.05, .15) for y in (-.25, .17)], .011, .010, axe='z')
    tube((.05, .22, .29), (.05, .38, .33), .038, 'acier', 12, .006); tube((.05, .36, .325), (.05, .40, .335), .030, 'noir', 12); cable([(-.10, .22, .30), (-.16, .33, .34), (-.10, .45, .30), (-.13, .55, .20)], .014, 'gomme', 7); cable([(-.03, .24, .30), (-.02, .38, .38), (.0, .52, .30)], .011, 'gomme', 7)
    for Q, r in (([(-.20, .16, .22), (-.24, .30, .42), (-.18, .52, .54)], .048), ([(.21, .20, .22), (.30, .34, .36), (.28, .54, .44)], .040), ([(0, .34, .24), (0, .50, .42), (0, .74, .48)], .044)): L.append(griffe_(Q, r, 'chitine_r', .6, 8))
    return assembler('nu_garde', L + [ferraille()])


if __name__ == '__main__':
    vider(); matieres(); matiere_vivant(); Q = os.environ.get('QUOI', 'nu_corps,nu_aile,nu_queue,nu_garde').split(','); P = {n: globals()[n]() for n in Q}
    if sys.argv[1:2] == ['apercu']:
        for n, m in list(MATS.items()):
            if n not in ('vivant', 'oeil'): c = tuple(m['teinte']); q = bpy.data.materials.new(n); q.use_nodes = True; b = q.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*[v * .7 for v in c], 1); b.inputs['Roughness'].default_value = .6; [setattr(s, 'material', q) for o in bpy.data.objects for s in o.material_slots if s.material == m]
        for p in P.values():
            for o in p: o.location = (0, 0, -90)
        mi = Matrix.Scale(-1, 4, (1, 0, 0)); B = Matrix.Translation((0, 0, 1.1)) @ Matrix.Rotation(math.radians(float(os.environ.get('PENTE', 38))), 4, 'X') @ Matrix.Scale(.62, 4)          # vue presque du dessus, de face
        def bete(c, k, e): return [(P[c][0], B)] + [(P['nu_aile'][0], B @ M @ T4(e, -.04, .03, 0, -12) @ Matrix.Scale(k, 4)) for M in (Matrix.Identity(4), mi)] + [(P['nu_queue'][0], B @ T4(0, .52 if k == 1 else .50, .03, 8) @ Matrix.Scale(k, 4))]
        regarder([g for c, k, e in (('nu_corps', 1, .20), ('nu_garde', 1.25, .32)) if c in P for g in [bete(c, k, e)]], sys.argv[2])
    else:
        ECH = 2.5
        for p in P.values():
            for o in p: o.data.transform(Matrix.Scale(ECH, 4))
        cuire_fin('nuee', list(P.values()), RES, SPP, SORTIE)
