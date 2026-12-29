"""Équipement : caisson cryo, moniteur, brancard, paravent, drone, intendant, coffre, table, trappe, panneau.
   python3 equipement.py  ->  assets/modeles/decor/equipement.glb"""
from objets import *
from mathutils import Matrix


def oct(r, k=8, d=math.pi / 8): return [(r * math.cos(a * 2 * math.pi / k + d), r * math.sin(a * 2 * math.pi / k + d)) for a in range(k)]


def cryo():
    P = Pochoir(-.8, 0, .8, 2.7); P.texte('K-7', 0, 2.32, .16, 'noir'); P.danger(-.5, .10, .5, .18, .1)
    matiere('cryo_i', IVOIRE, usure=.55, pochoir=P, graine=301); matiere('cryo_f', (.03, .036, .04), usure=.2, rug=.6, graine=303)
    dalle(oct(.74), 0, .22, 'sombre', .03); dalle(oct(.66), .20, .34, 'cryo_i', .03); dalle(oct(.68), 2.06, 2.20, 'acier', .02); dalle(oct(.72), 2.18, 2.48, 'cryo_i', .05); dalle(oct(.46), 2.46, 2.60, 'sombre', .03)
    # dos fermé, montants avant ; la vitre est ajoutée par le jeu
    for a in range(8):
        n = len(PIECES); back = a in (2, 3, 4, 5, 6) and False
        bloc(.62, 0, 1.2, .07, .09, 1.76, 'acier' if a % 2 else 'cryo_i', .014, rz=0); M = Matrix.Rotation(a * math.pi / 4 + math.pi / 8, 4, 'Z')
        for o in PIECES[n:]: o.data.transform(M)
    for a in (0, 1, 2, 3, 4):
        n = len(PIECES); bloc(.575, 0, 1.2, .04, .46, 1.74, 'cryo_f', .01); M = Matrix.Rotation(a * math.pi / 4, 4, 'Z')
        for o in PIECES[n:]: o.data.transform(M)
    # silhouette sanglée au fond, tuyaux
    bloc(0, .36, 1.18, .40, .10, 1.42, 'gomme', .03)
    for z in (.72, 1.12, 1.52): bloc(0, .28, z, .46, .05, .06, 'ocre', .010); bloc(.12, .245, z, .07, .03, .08, 'acier', .006)
    for s in (-1, 1): cable([(s * .5, .52, 2.40), (s * .72, .44, 2.1), (s * .74, .40, 1.2), (s * .70, .46, .2), (s * .62, .60, .03)], .035, 'gomme', 6)
    bloc(0, -.70, .52, .60, .10, .42, 'sombre', .02, rx=-10); bloc(.22, -.755, .36, .05, .02, .03, 'temoin', .003)
    return module('cryo', True)


def moniteur():
    matiere('chariot', IVOIRE, usure=.6, graine=311)
    for s in (-1, 1): bloc(s * .27, 0, .04, .06, .52, .08, 'gomme', .014)
    bloc(0, 0, .11, .62, .44, .07, 'sombre', .014); bloc(0, .10, .66, .12, .10, 1.10, 'acier', .012); bloc(0, -.01, .46, .54, .34, .30, 'chariot', .02)
    for i in range(3): bloc(-.14 + i * .14, -.19, .47, .09, .03, .09, 'sombre', .008); bloc(-.14 + i * .14, -.21, .47, .02, .02, .06, 'ocre', .004)
    bloc(0, .02, 1.40, .72, .10, .44, 'sombre', .02)
    for s in (-1, 1): bloc(s * .335, -.03, 1.40, .07, .09, .46, 'chariot', .014); bloc(0, -.03, 1.40 + s * .195, .70, .09, .06, 'chariot', .014)
    bloc(.33, -.08, 1.24, .03, .02, .03, 'temoin', .003); bloc(0, -.03, 1.64, .30, .05, .05, 'acier', .012)
    cable([(-.2, -.18, .50), (-.36, -.26, .30), (-.42, -.1, .8), (-.33, 0, 1.25)], .013, 'gomme'); cable([(.0, -.19, .5), (.2, -.34, .28), (.38, -.2, .5), (.36, .02, 1.2)], .013, 'gomme')
    return module('moniteur', True)


def brancard():
    matiere('toile_b', (.17, .175, .165), usure=0, rug=.95, rouille=.45, relief=1.6, graine=321); matiere('chassis', ARDOISE, usure=.6, graine=322)
    for s in (-1, 1):
        bloc(0, s * .37, .50, 1.96, .05, .06, 'chassis', .010); bloc(s * .98, 0, .62, .04, .78, .30, 'chassis', .012)
        for t in (-1, 1): bloc(s * .80, t * .34, .26, .05, .05, .46, 'acier', .008); bloc(s * .80, t * .34, .045, .10, .04, .09, 'gomme', .014)
        bloc(0, s * .33, .25, 1.6, .03, .03, 'acier', .004)
    bloc(0, 0, .56, 1.88, .74, .09, 'gomme', .02); rnd = random.Random(8)
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=18, y_segments=9, size=.5)
    for v in bm.verts:
        x, y = v.co.x * 1.8, v.co.y * 1.06; d = max(0, abs(y) - .38); v.co = Vector((x, max(-.44, min(.44, y)), .645 + .018 * math.sin(x * 9 + y * 5) + rnd.uniform(-.006, .006) - d * (1.6 + 1.2 * math.sin(x * 4))))
    F._obj(bm, 'toile_b', 0, lisse=80); bloc(-.68, 0, .69, .36, .50, .10, 'toile_b', .035, seg=2, rz=4)
    for x in (-.15, .45): bloc(x, 0, .668, .07, .80, .02, 'ocre', .004); bloc(x, -.2, .685, .10, .08, .03, 'acier', .006)
    tube((1.02, .32, .1), (1.02, .32, 1.95), .018, 'acier', 6); bloc(1.02, .32, 1.94, .30, .02, .02, 'acier', .003); bloc(.92, .32, 1.74, .12, .05, .22, 'gomme', .016); cable([(.92, .32, 1.62), (.95, .2, 1.2), (.80, .05, .8), (.6, 0, .68)], .007, 'gomme')
    return module('brancard', True)


def paravent():
    matiere('toile_p', (.12, .15, .145), usure=0, rug=.95, rouille=.7, relief=1.4, graine=331); rnd = random.Random(5)
    for k, x in enumerate((-.70, 0, .70)):
        yy = (.10, -.06, .10)[k]
        tube((x, yy, .06), (x, yy, 2.02), .018, 'acier', 6); bloc(x, yy, .03, .06, .44, .05, 'sombre', .010)
        if k == 2: break
        y2 = (.10, -.06, .10)[k + 1]; tube((x, yy, 1.98), (x + .70, y2, 1.98), .014, 'acier', 6); tube((x, yy, .30), (x + .70, y2, .30), .014, 'acier', 6)
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=14, y_segments=8, size=.5)
        for v in bm.verts:
            u, w = v.co.x + .5, v.co.y + .5; bas = .34 + (.42 * max(0, 1 - abs(u - .62) * 3) if k else 0) + rnd.uniform(0, .03) * (w < .01)
            v.co = Vector((x + .70 * u, yy + (y2 - yy) * u + .028 * math.sin(u * 26) * (1.1 - w * .5), bas + (1.95 - bas) * w))
        o = F._obj(bm, 'toile_p', 0, lisse=80); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = .006
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me
    return module('paravent', True)


def drone():
    """petit robot de maintenance : caisson taillé, un oeil, deux bras repliés. Centre à l'origine."""
    matiere('drone', OCRE, usure=.75, graine=341)
    coque([(.13, -.12, .05), (.10, -.16, -.03), (.15, .08, .07), (.13, .14, -.04), (.08, -.08, .12), (.09, .10, .12), (.08, -.06, -.10), (.07, .08, -.09)], 'drone', .010, sym=True)
    tube((0, -.13, .01), (0, -.20, .005), .062, 'sombre', 8, .008); tube((0, -.196, .005), (0, -.206, .005), .038, 'oeil', 8); bloc(0, -.18, .075, .15, .07, .02, 'acier', .004, rx=14)
    for s in (-1, 1):
        bloc(s * .20, .02, .05, .13, .05, .035, 'acier', .008); dalle([(s * .27 + x, .02 + y) for x, y in oct(.095)], .03, .075, 'sombre', .010); dalle([(s * .27 + x, .02 + y) for x, y in oct(.06)], .02, .085, 'acier', .006)
        osselet((s * .09, -.06, -.07), (s * .15, -.12, -.20), .016, .013, 'acier'); osselet((s * .15, -.12, -.20), (s * .09, -.22, -.17), .012, .006, 'drone')
    tube((.05, .10, .10), (.08, .14, .30), .005, 'gomme', 5); bloc(-.05, .06, .13, .07, .10, .03, 'sombre', .008); cable([(-.10, .12, .02), (-.17, .20, -.08), (-.08, .18, -.18), (-.10, .12, -.28)], .008, 'gomme')
    return module('drone', True)


def intendant():
    """la machine de bord des vaisseaux habités : le même modèle que la Sentinelle, intact et bien tenu. Cuit deux fois plus grand (texture fine)"""
    from creatures import carene                              # demande scikit-image
    P = Pochoir(-.4, -.4, .4, .4); matiere('tole_a', IVOIRE, usure=.32, rug=.5, rouille=.25, graine=391); matiere('tole_i', ARDOISE, usure=.3, graine=392); matiere('tole_o', OCRE, usure=.35, graine=393); matiere('tole_r', ARDOISE, usure=.35, graine=395); matiere('noir', (.006, .005, .005), usure=0, rug=.9, rouille=0, graine=221)
    n = len(PIECES); carene()
    for s in (-1, 1):                                         # à la place des canons : deux bras fins, repliés, des pinces
        tube((s * .42, .02, 0), (s * .47, .02, 0), .055, 'acier', 14, .008); osselet((s * .46, .02, -.01), (s * .50, -.05, -.27), .034, .024, 'tole_a'); tube((s * .47, -.05, -.28), (s * .53, -.05, -.28), .034, 'acier', 12, .006); osselet((s * .50, -.05, -.28), (s * .34, -.30, -.30), .024, .016, 'acier')
        for a in (-1, 1): osselet((s * .34, -.30, -.30), (s * (.30 + .035 * a), -.37, -.30 + .03 * a), .012, .008, 'gomme'); osselet((s * (.30 + .035 * a), -.37, -.30 + .03 * a), (s * .285, -.425, -.30 + .012 * a), .009, .005, 'acier')
        cable([(s * .40, .06, .06), (s * .50, .08, -.06), (s * .53, .0, -.18), (s * .50, -.04, -.27)], .010, 'gomme', 7)
    tube((0, .02, -.20), (0, .02, -.28), .075, 'acier', 16, .010); tube((0, .02, -.27), (0, .02, -.30), .055, 'tole_o', 16, .006); [cable([(x, .05, -.20), (x * 1.7, .10, -.36), (x * 1.2, .06, -.50)], .010, 'gomme', 7) for x in (-.05, .06)]
    for o in PIECES[n:]: o.data.transform(Matrix.Scale(2, 4))
    return module('intendant', True)


def coffre():
    P = Pochoir(-.4, 0, .4, 1.4); P.texte('I. VAHL', -.04, 1.18, .07, 'noir')
    matiere('coffre', ARDOISE, usure=.65, graine=351); matiere('porte_c', IVOIRE, usure=.62, pochoir=P, graine=353)
    bloc(0, 0, .24, .56, .46, .46, 'sombre', .02); dalle(oct_xy(.33, .27, .05), .48, 1.30, 'coffre', .02); plaque(rect(-.26, .56, .26, 1.24, .06), -.26, -.315, 'porte_c', .016)
    tube((-.08, -.31, .86), (-.08, -.36, .86), .085, 'acier', 8, .01)
    for a in range(3): bloc(-.08, -.375, .86, .26, .025, .026, 'acier', .006, ry=60 * a)
    bloc(.15, -.325, .92, .13, .03, .19, 'sombre', .008)
    for i in range(12): bloc(.11 + (i % 3) * .04, -.345, .985 - (i // 3) * .04, .028, .012, .028, 'acier', .003)
    bloc(.15, -.325, 1.05, .13, .025, .035, 'temoin', .003)
    for z in (.66, 1.14): tube((-.285, -.29, z - .06), (-.285, -.29, z + .06), .026, 'acier', 6, .004)
    return module('coffre', True)


def table():
    matiere('table', ARDOISE, usure=.7, graine=361)
    dalle([(x * 1.0, y) for x, y in oct_xy(.45, .275, .05)], .69, .75, 'table', .012); bloc(0, .02, .36, .30, .36, .68, 'sombre', .02); bloc(0, 0, .03, .60, .46, .06, 'acier', .014); bloc(-.30, .0, .60, .22, .42, .16, 'table', .012); bloc(-.30, -.22, .60, .10, .03, .025, 'acier', .005)
    tube((-.30, .06, .75), (-.30, .06, .87), .045, 'ocre', 8, .006); bloc(-.05, .12, .765, .24, .17, .03, 'gomme', .006, rz=14); bloc(-.04, .125, .79, .22, .16, .02, 'table', .005, rz=6)
    return module('table', True)


def trappe():
    matiere('trappe', OCRE, usure=.8, graine=371, larmes=True)
    dalle(oct_xy(.55, .55, .10), -.03, .015, 'sombre', .010); dalle(oct_xy(.49, .49, .09), 0, .035, 'trappe', .012)
    for s in (-1, 1): bloc(s * .28, .47, .04, .14, .07, .05, 'acier', .010)
    bloc(0, -.36, .05, .24, .025, .025, 'acier', .006); [bloc(s * .11, -.36, .04, .03, .04, .03, 'acier', .004) for s in (-1, 1)]
    return module('trappe', True)


def panneau():
    """tôle de fortune revissée à la hâte. Centre à l'origine, face vers -Y."""
    matiere('fortune', ROUILLE, usure=.8, graine=381, rouille=1.)
    plaque([(-.62, -.50), (.58, -.54), (.65, .46), (.50, .55), (-.60, .52), (-.66, .30)], .02, -.02, 'fortune', .006); bloc(.05, -.035, -.05, 1.26, .03, .07, 'acier', .008, ry=7)
    boulons([(x, -.02, z) for x, z in ((-.54, -.42), (.50, -.45), (.52, .40), (-.52, .43))], .03, .02)
    return module('panneau', True)


if __name__ == '__main__':
    vider(); communs(12); lueur('oeil', (1, .6, .3)); cuire('equipement', [cryo(), moniteur(), brancard(), paravent(), drone(), intendant(), coffre(), table(), trappe(), panneau()], RES, SPP, SORTIE)
