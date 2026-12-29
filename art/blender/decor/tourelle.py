"""La tourelle du vaisseau, vue par celui qui la sert : deux pièces lourdes et l'affût entre elles.
   python3 tourelle.py            ->  assets/modeles/decor/tourelle.glb
   python3 tourelle.py apercu IMAGE : la vue du servant, sans cuisson.
   Origine à l'oeil ; l'avant est vers +Y (-Z dans three.js). Axe d'une pièce : x = 0, z = 0 (posée par src/cockpitTourelle.js)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fonderie import *
from mathutils import Matrix
from poste import peinture, poutre
from structure import IVOIRE, ROUILLE, OCRE, ARDOISE, SORTIE, communs
RES = int(os.environ.get('RES', 2048)); SPP = int(os.environ.get('SPP', 4))


def tourner(n, a, axe='Y', o=(0, 0, 0)):
    M = Matrix.Translation(o) @ Matrix.Rotation(a, 4, axe) @ Matrix.Translation([-v for v in o])
    for p in PIECES[n:]: p.data.transform(M)


def anneau(y, r, l, mat, n=16, pan=.008): tube((0, y - l / 2, 0), (0, y + l / 2, 0), r, mat, n, pan)


def corps():
    """culasse, berceau et manchon : ce qui ne recule pas. Le côté -x regarde le servant."""
    peinture('t_blinde', IVOIRE, usure=.36, graine=401, rouille=.35, larmes=True); peinture('t_sombre', (.040, .040, .040), usure=.38, rug=.55, graine=403, rouille=.2); peinture('t_ocre', OCRE, usure=.42, graine=405, rouille=.3)
    # la boîte de culasse : flancs taillés, capot articulé, joues boulonnées
    profil([(-.62, -.20), (-.62, .10), (-.50, .20), (.46, .20), (.62, .12), (.62, -.16), (.50, -.25), (-.48, -.25)], -.19, .19, 't_sombre', .018)
    for s in (-1, 1):
        profil([(-.56, -.15), (-.56, .07), (-.47, .145), (-.06, .145), (.02, .075), (.02, -.15), (-.08, -.20), (-.46, -.20)], *sorted((s * .185, s * .232)), 't_blinde', .012)
        profil([(.07, -.18), (.07, .10), (.42, .10), (.55, .045), (.55, -.14), (.45, -.20)], *sorted((s * .185, s * .222)), 't_blinde', .012)
        for y, z in ((-.50, -.10), (-.50, .05), (-.42, .11), (-.10, .11), (-.03, .04), (-.03, -.12), (-.40, -.17), (-.12, -.17), (.12, .06), (.12, -.14), (.40, .06), (.48, -.10)): tube((s * .22, y, z), (s * .245, y, z), .016, 'acier', 6, r2=.013)
        bloc(s * .238, -.26, -.02, .022, .24, .10, 't_sombre', .008); [bloc(s * .252, -.34 + i * .04, -.02, .012, .016, .074, 'gomme', .003) for i in range(5)]
        poutre((s * .20, .64, -.10), (s * .165, 1.62, -.085), .055, .085, 't_sombre', vers=(s * 4, 1, 0), pan=.008)
    # capot de culasse, charnières, poignée
    bloc(0, -.17, .222, .30, .62, .050, 't_blinde', .016, haut=(.86, .96)); bloc(0, -.17, .254, .19, .46, .018, 't_ocre', .006)
    for i in range(6): bloc(0, -.34 + i * .066, .266, .14, .020, .012, 'gomme', .003)
    for s in (-1, 1): tube((s * .155, -.42, .222), (s * .155, -.30, .222), .020, 'acier', 10, .003); tube((s * .155, -.06, .222), (s * .155, .06, .222), .020, 'acier', 10, .003)
    boulons([(s * .115, y, .248) for s in (-1, 1) for y in (-.42, -.28, -.05, .08)], .014, .012, axe='z')
    bloc(0, .33, .215, .24, .30, .040, 't_sombre', .012); [bloc(0, .22 + i * .052, .240, .18, .020, .016, 'acier', .004) for i in range(5)]
    tube((-.06, .10, .24), (-.06, .10, .31), .011, 'acier', 8); tube((.06, .10, .24), (.06, .10, .31), .011, 'acier', 8); tube((-.075, .10, .315), (.075, .10, .315), .016, 'gomme', 10, .003)
    # l'arrière : bouchon, tampon, raccords
    anneau(-.63, .125, .05, 'acier', 20); anneau(-.67, .095, .07, 't_sombre', 20); anneau(-.715, .060, .03, 't_ocre', 12)
    for a in range(8): tube((.108 * math.cos(a * math.pi / 4), -.655, .108 * math.sin(a * math.pi / 4)), (.108 * math.cos(a * math.pi / 4), -.675, .108 * math.sin(a * math.pi / 4)), .012, 'acier', 6)
    # couloir d'alimentation, côté servant : la bande monte de l'affût
    bloc(-.285, .24, .02, .15, .30, .19, 't_blinde', .016, ry=14); bloc(-.345, .24, .012, .05, .24, .13, 'gomme', .008, ry=14)
    # récupérateurs : deux gros vérins au-dessus du manchon
    for s in (-1, 1):
        tube((s * .085, .44, .165), (s * .085, 1.22, .160), .044, 't_sombre', 16, .006); tube((s * .085, 1.20, .160), (s * .085, 1.52, .158), .022, 'acier', 12, .002)
        for y in (.56, .84, 1.14): tube((s * .085, y - .02, .163), (s * .085, y + .02, .163), .052, 't_ocre' if y == .84 else 'acier', 16, .004)
        cable([(s * .13, .50, .19), (s * .19, .60, .20), (s * .205, .80, .12), (s * .19, 1.0, .02)], .011, 'gomme', 7)
    bloc(0, 1.53, .100, .28, .055, .185, 't_sombre', .014); boulons([(s * .10, 1.50, z) for s in (-1, 1) for z in (.05, .155)], .013, .010)
    # manchon ajouré : huit lames entre des bagues
    for y, r, l in ((.68, .150, .10), (1.04, .132, .050), (1.38, .130, .050), (1.66, .134, .080)): anneau(y, r, l, 't_sombre', 24)
    for a in range(8):
        n = len(PIECES); profil([(.70, .112), (.70, .134), (1.66, .126), (1.66, .106)], -.026, .026, 't_blinde', .005); tourner(n, a * math.pi / 4 + math.pi / 8)
    for a in range(12): n = len(PIECES); bloc(0, .755, .138, .020, .040, .018, 'acier', .004); tourner(n, a * math.pi / 6)
    # durites et câbles
    cable([(-.20, -.44, -.16), (-.30, -.34, -.20), (-.32, .0, -.22), (-.27, .40, -.20), (-.20, .62, -.14)], .020, 'gomme', 8); cable([(-.21, -.50, -.06), (-.28, -.44, -.12), (-.285, -.1, -.15), (-.25, .12, -.13)], .012, 't_ocre', 7)
    cable([(-.12, 1.02, .06), (-.17, 1.18, .02), (-.16, 1.40, -.04), (-.11, 1.62, -.05)], .010, 'gomme', 6)
    return module('tourelle_corps', True)


def tube_():
    """le tube : il recule à chaque coup"""
    peinture('t_tube', (.052, .050, .048), usure=.24, rug=.42, graine=411, rouille=.12); peinture('t_brule', (.050, .036, .028), usure=.40, rug=.5, graine=413, rouille=.35)
    tube((0, .50, 0), (0, 1.90, 0), .082, 't_tube', 24, .006, r2=.074); tube((0, 1.90, 0), (0, 2.72, 0), .070, 't_tube', 24, .004, r2=.062)
    for y in (1.92, 2.02, 2.12): anneau(y, .088, .045, 't_tube', 24, .006)
    # frein de bouche : trois chambres ouvertes sur les côtés
    anneau(2.70, .088, .06, 'acier', 20)
    for i, y in enumerate((2.80, 2.93, 3.06)):
        anneau(y + .045, .112 - .006 * i, .030, 't_brule', 20, .006); [bloc(0, y - .008, s * .084, .110, .110, .034, 't_brule', .008) for s in (-1, 1)]; anneau(y - .01, .052, .12, 'noir_', 14, 0)
    anneau(3.14, .100, .035, 't_brule', 20, .008); tube((0, 3.135, 0), (0, 3.163, 0), .048, 'noir_', 16)
    return module('tourelle_tube', True)


def affut():
    """entre les pièces : la poutre, le bouclier bas, les couloirs d'obus, la boîte de tir"""
    P = Pochoir(-1.2, -1.6, 1.2, .4); P.texte('T-1', -.30, -.87, .085, 'noir'); P.danger(.14, -.885, .44, -.845, .055)
    peinture('t_bouclier', ARDOISE, usure=.36, graine=421, rouille=.3, pochoir=P, larmes=True); peinture('t_laiton', (.40, .235, .075), usure=.10, rug=.36, metal=.9, graine=423, rouille=0, fond=(.40, .235, .075), appret=(.30, .17, .05))
    poutre((-.80, .36, -.99), (.80, .36, -.99), .24, .20, 't_sombre', vers=(0, 0, 9), pan=.02); poutre((-.78, .36, -.875), (.78, .36, -.875), .13, .03, 'acier', vers=(0, 0, 9), pan=.006)
    for s in (-1, 1):
        # tourillons et bielles d'élévation
        tube((s * .66, .36, -.78), (s * .80, .36, -.78), .130, 't_ocre', 20, .012); tube((s * .60, .36, -.78), (s * .68, .36, -.78), .078, 'acier', 14, .008); bloc(s * .70, .36, -.93, .09, .26, .20, 't_sombre', .02)
        for a in range(6): tube((s * .652, .36 + .102 * math.cos(a * math.pi / 3), -.78 + .102 * math.sin(a * math.pi / 3)), (s * .635, .36 + .102 * math.cos(a * math.pi / 3), -.78 + .102 * math.sin(a * math.pi / 3)), .015, 'acier', 6)
        tube((s * .46, .10, -1.12), (s * .50, .80, -.99), .040, 't_sombre', 14, .005); tube((s * .50, .78, -.992), (s * .53, 1.18, -.92), .022, 'acier', 10)
        # la bande : des obus de laiton qui montent vers la culasse, dans un couloir ouvert
        pts = [Vector(p) for p in ((s * .10, .30, -.915), (s * .24, .31, -.83), (s * .40, .32, -.76), (s * .55, .32, -.72))]
        for i in range(9):
            t = i / 8 * 3; k = min(2, int(t)); c = pts[k].lerp(pts[k + 1], t - k); tube(c + Vector((0, -.11, 0)), c + Vector((0, .055, 0)), .0225, 't_laiton', 12, .002); tube(c + Vector((0, .055, 0)), c + Vector((0, .125, 0)), .019, 'acier', 12, .002, r2=.007); tube(c + Vector((0, -.118, 0)), c + Vector((0, -.108, 0)), .026, 't_laiton', 12)
            bloc(c.x, c.y - .02, c.z - .020, .050, .030, .014, 't_sombre', .003)
        for q in (-.150, .150):
            for a, b in zip(pts, pts[1:]): poutre(a + Vector((0, q, -.012)), b + Vector((0, q, -.012)), .066, .012, 't_sombre', vers=(0, 9 * (1 if q > 0 else -1), -1), pan=.003, bout=.006)
    # bouclier bas : deux plaques inclinées et une fente au milieu
    for s in (-1, 1):
        poutre((s * .30, .93, -1.02), (s * .30, .86, -.80), .52, .035, 't_bouclier', vers=(s * .3, -4, .4), pan=.010); boulons([(s * x, .862 + (z + .80) * -.3, z) for x in (.09, .51) for z in (-.98, -.84)], .015, .014)
    bloc(0, .92, -1.03, 1.20, .10, .08, 't_sombre', .016)
    # boîte de tir, au milieu, devant la poutre : cadran, voyants, câbles
    bloc(0, .16, -.965, .24, .19, .15, 't_blinde', .020, haut=(.92, .90)); bloc(0, .16, -.886, .17, .12, .012, 'sombre', .004)
    for i in range(3): bloc(-.052 + i * .052, .175, -.878, .026, .026, .012, 'temoin' if i == 1 else 'ocre', .003)
    tube((.0, .06, -.93), (.0, .045, -.93), .032, 'acier', 14, .003)
    for s in (-1, 1): cable([(s * .10, .14, -.95), (s * .20, .12, -1.0), (s * .34, .16, -.90), (s * .52, .24, -.86), (s * .66, .20, -.84)], .015, 'gomme', 8); cable([(s * .08, .20, -.99), (s * .22, .30, -1.06), (s * .5, .30, -1.04), (s * .7, .24, -.96)], .011, 't_ocre', 7)
    return module('tourelle_affut', True)


if __name__ == '__main__':
    vider(); communs(27); matiere('noir_', (.008, .007, .006), usure=0, rug=.9, rouille=0, graine=430)
    if sys.argv[1:2] == ['apercu']:
        for m in MATS.values():
            c = tuple(m.get('teinte', (.3, .3, .3))); m.use_nodes = True
        O = [corps(), tube_(), affut()]; print([len(o.data.polygons) for o in O]); import bpy
        for o in O[:2]:
            o.location = (.92, 1.2, -.68); q = o.copy(); q.location.x = -.92; q.scale.x = -1; bpy.context.collection.objects.link(q)
        O[2].location = (0, .65, .10)
        sc = bpy.context.scene; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); co.rotation_euler = (math.radians(90), 0, 0); cam.sensor_fit = 'VERTICAL'; cam.angle = math.radians(float(os.environ.get('FOV', 62))); cam.clip_start = .02; bpy.context.collection.objects.link(co); sc.camera = co
        so = bpy.data.lights.new('s', 'SUN'); so.energy = 9; so.angle = .02; s2 = bpy.data.objects.new('s', so); s2.rotation_euler = (-.5, -.6, 0); bpy.context.collection.objects.link(s2)
        w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.10, .11, .11, 1)
        sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.render.resolution_x, sc.render.resolution_y = 1280, 720; sc.view_settings.view_transform = 'Standard'; sc.render.filepath = sys.argv[2]; bpy.ops.render.render(write_still=True)
    else: cuire('tourelle', [corps(), tube_(), affut()], RES, SPP, SORTIE)
