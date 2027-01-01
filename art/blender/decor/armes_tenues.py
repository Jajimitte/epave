"""Les armes de l'atelier, tenues en main dans les épaves : cloueur à rivets, découpeuse plasma, lance-arc.
   python3 armes_tenues.py [cloueur] [decoupeuse] [lancearc]  ->  assets/modeles/decor/arme_*.glb
   python3 armes_tenues.py apercu cloueur image.png : ce que voit le joueur, sans cuisson.
   Même repère et même main que l'arme C-14 (objets.py) : poignée au même endroit, vise +Y, gueule vers y = .60, z = .012."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fonderie import *
import fonderie as F
from mathutils import Matrix, Vector
from structure import IVOIRE, ROUILLE, OCRE, ARDOISE, VERT, SORTIE, communs
import objets
from objets import oct_xy, main_droite
RES = int(os.environ.get('RES', 2048)); SPP = int(os.environ.get('SPP', 10))
CUIVRE = (.40, .155, .060)


def prof(pts, x0, x1, m, p=.006): profil(pts, x0, x1, m, p)


def tourner(n, a, o=(0, 0, .012)):
    M = Matrix.Translation(o) @ Matrix.Rotation(a, 4, 'Y')
    for q in PIECES[n:]: q.data.transform(M)


def tronc(graine):
    """ce qu'elles ont en commun : la poignée, le pontet, la main"""
    matiere('gant', (.052, .043, .034), usure=.12, rug=.85, rouille=.1, relief=1.4, fond=(.16, .12, .08), graine=134); matiere('plaque_main', ROUILLE, usure=.7, graine=136)
    matiere('capot', IVOIRE, usure=.66, graine=graine, relief=.5)
    prof([(-.17, -.05), (-.095, -.05), (-.135, -.19), (-.205, -.175)], -.022, .022, 'gomme', .008); prof([(-.095, -.055), (-.03, -.055), (-.03, -.075), (-.085, -.085)], -.006, .006, 'acier', .002)
    main_droite()


def visee(y0=-.135, y1=.21, z=.095):
    """cran de mire à l'arrière, guidon à l'avant : la ligne de visée du C-14 (z = .114)"""
    bloc(0, y0, z, .044, .045, .020, 'sombre', .005); bloc(0, y0, z - .022, .030, .038, .034, 'sombre', .004); [bloc(s * .017, y0, .114, .008, .022, .022, 'sombre', .003) for s in (-1, 1)]; bloc(0, y1, .098, .008, .02, .052, 'ocre', .002); bloc(0, y1, .060, .022, .034, .050, 'sombre', .004)


def cloueur():
    """un outil de coque : gros vérin sur le dos, nez carré, tambour de rivets sur le côté"""
    tronc(141); matiere('carter', OCRE, usure=.70, graine=142, relief=.6); matiere('verin', ARDOISE, usure=.6, graine=143)
    # carter court et haut, deux joues
    prof([(-.24, -.045), (-.24, .030), (-.20, .062), (.14, .062), (.20, .030), (.20, -.052), (.06, -.070), (-.12, -.065)], -.046, .046, 'sombre')
    for s in (-1, 1):
        prof([(-.215, -.030), (-.215, .026), (-.185, .052), (.00, .052), (.03, .022), (.03, -.046), (-.10, -.050)], *sorted((s * .044, s * .060)), 'carter', .006)
        prof([(.045, -.046), (.045, .046), (.17, .040), (.185, .022), (.185, -.044)], *sorted((s * .044, s * .056)), 'capot', .005)
        for y, z in ((-.195, -.010), (-.165, .036), (-.02, .036), (.01, -.030), (.065, .030), (.165, -.026)): bloc(s * .062 if y < .03 else s * .058, y, z, .006, .014, .014, 'acier', .003)
        for i in range(3): bloc(s * .058, .095 + i * .026, -.004, .006, .010, .056, 'sombre', .002, rx=-18)
    # vérin couché sur le dessus, ses colliers, sa tige
    tube((0, -.16, .070), (0, .13, .070), .026, 'verin', 12, .005)
    for y in (-.145, -.02, .105): tube((0, y - .010, .070), (0, y + .010, .070), .032, 'sombre', 12, .004)
    tube((0, .13, .070), (0, .205, .070), .012, 'acier', 10); bloc(0, .212, .050, .046, .022, .070, 'acier', .006)
    visee(-.150, .212, .104)
    # nez : bloc carré étagé, guide à quatre barres, enclume
    bloc(0, .250, .010, .088, .100, .088, 'carter', .012); bloc(0, .315, .010, .074, .050, .074, 'sombre', .008)
    for x in (-1, 1):
        for z in (-1, 1): tube((x * .028, .33, .012 + z * .028), (x * .028, .545, .012 + z * .028), .0085, 'acier', 8)
    tube((0, .30, .012), (0, .565, .012), .0155, 'sombre', 10, .002)
    for y in (.405, .480): bloc(0, y, .012, .080, .018, .080, 'capot', .010)
    bloc(0, .560, .012, .084, .050, .084, 'sombre', .012); bloc(0, .592, .012, .060, .022, .060, 'acier', .008); tube((0, .596, .012), (0, .612, .012), .020, 'sombre', 8, .002)
    # tambour de rivets, contre la joue gauche : on voit les têtes
    n = len(PIECES); tube((-.060, .115, -.050), (-.122, .115, -.050), .066, 'verin', 14, .008); tube((-.118, .115, -.050), (-.130, .115, -.050), .022, 'acier', 8, .003)
    for i in range(10):
        a = i * math.tau / 10; y, z = .115 + math.cos(a) * .046, -.050 + math.sin(a) * .046; tube((-.118, y, z), (-.129, y, z), .0095, 'acier', 6, .002)
    bloc(-.055, .115, -.050, .030, .05, .05, 'sombre', .006)
    # bouteille d'air dessous, durite vers le vérin
    tube((.012, .02, -.098), (.012, .24, -.092), .030, 'carter', 12, .008); tube((.012, .235, -.092), (.012, .262, -.091), .014, 'acier', 8)
    for y in (.06, .19): bloc(.012, y, -.080, .070, .014, .050, 'sombre', .004)
    cable([(.012, .262, -.091), (.060, .290, -.05), (.072, .20, .02), (.050, .12, .066), (.026, .09, .078)], .0075, 'gomme')
    # manomètre à l'arrière
    tube((-.022, -.236, .018), (-.022, -.250, .018), .017, 'acier', 12, .002); tube((-.022, -.249, .018), (-.022, -.252, .018), .012, 'temoin', 12)
    return module('arme_cloueur', True)


def decoupeuse():
    """un chalumeau de démolition : fente horizontale entre deux mâchoires, bouteille de gaz, ailettes"""
    tronc(151); matiere('carter', ARDOISE, usure=.66, graine=152, relief=.6); matiere('chaud', ROUILLE, usure=.45, rug=.75, graine=153)
    prof([(-.24, -.035), (-.24, .028), (-.18, .060), (.10, .060), (.20, .040), (.20, -.050), (.07, -.066), (-.12, -.064)], -.044, .044, 'sombre')
    for s in (-1, 1):
        prof([(-.215, -.022), (-.215, .026), (-.175, .050), (.085, .050), (.11, .022), (.11, -.046), (-.10, -.046)], *sorted((s * .042, s * .057)), 'carter', .006)
        prof([(-.16, -.006), (-.16, .016), (-.02, .016), (-.02, -.006)], *sorted((s * .056, s * .060)), 'capot', .002)
        for y, z in ((-.195, .012), (-.165, .036), (.08, .034), (.09, -.032)): bloc(s * .059, y, z, .006, .013, .013, 'acier', .003)
    visee(-.145, .185, .090); bloc(0, -.02, .068, .040, .20, .018, 'acier', .004)
    for i in range(6): bloc(0, -.10 + i * .032, .080, .044, .014, .010, 'sombre', .002)
    # ailettes de refroidissement autour du col
    tube((0, .18, .008), (0, .40, .008), .030, 'chaud', 10, .004)
    for i in range(7): bloc(0, .215 + i * .024, .010, .100 - i * .002, .009, .078, 'sombre' if i % 2 else 'acier', .010)
    # tête évasée : deux mâchoires, la fente entre elles, les électrodes
    for s in (-1, 1):
        coque([(x * a, y, .010 + s * z) for a in (-1, 1) for x, y, z in ((.034, .385, .006), (.034, .385, .034), (.094, .50, .008), (.090, .49, .034), (.094, .585, .010), (.084, .590, .024), (.040, .47, .042))], 'carter', .005)
        bloc(0, .592, .010 + s * .016, .150, .016, .010, 'acier', .003); bloc(0, .47, .010 + s * .044, .060, .085, .012, 'capot', .004)
        bloc(s * .088, .545, .010, .016, .060, .046, 'sombre', .005); bloc(s * .100, .545, .010, .008, .040, .024, 'ocre', .003)
    bloc(0, .535, .010, .160, .060, .0075, 'temoin', .001)
    for i in range(5): bloc(-.056 + i * .028, .580, .010, .006, .022, .010, 'acier', .001)
    # bouteille de gaz sous le col, robinet, deux durites
    tube((0, .00, -.098), (0, .235, -.086), .037, 'ocre', 14, .012); tube((0, .230, -.086), (0, .262, -.084), .016, 'acier', 8, .003); bloc(0, .256, -.066, .050, .010, .012, 'chaud', .003)
    for y in (.045, .175): tube((0, y - .007, -.0965 + y * .05), (0, y + .007, -.0965 + y * .05), .041, 'sombre', 14, .003)
    for s in (-1, 1): cable([(s * .012, .262, -.084), (s * .050, .31, -.076), (s * .058, .37, -.040), (s * .050, .43, -.006)], .0075, 'gomme')
    bloc(-.016, -.2405, .010, .046, .008, .032, 'acier', .003); [bloc(-.030 + i * .014, -.245, .010, .008, .006, .020, 'temoin', .001) for i in range(3)]
    return module('arme_decoupeuse', True)


def lancearc():
    """deux rails, des bobines de cuivre, des isolateurs de céramique, un gros condensateur à l'arrière"""
    tronc(161); matiere('carter', VERT, usure=.68, graine=162, relief=.6); matiere('cuivre', CUIVRE, metal=1, rug=.42, usure=.5, rouille=.25, fond=CUIVRE, graine=163); matiere('ceramique', (.42, .38, .30), usure=.08, rug=.40, rouille=.1, graine=164)
    prof([(-.24, -.040), (-.24, .030), (-.20, .060), (.12, .060), (.18, .034), (.18, -.050), (.06, -.066), (-.12, -.064)], -.044, .044, 'sombre')
    for s in (-1, 1):
        prof([(-.215, -.026), (-.215, .026), (-.185, .050), (.10, .050), (.15, .026), (.15, -.042), (-.10, -.046)], *sorted((s * .042, s * .058)), 'carter', .006)
        for i in range(4): bloc(s * .060, -.13 + i * .034, .006, .006, .018, .044, 'sombre', .003)
        for y, z in ((-.200, -.008), (.12, .030), (.135, -.026), (.03, .036)): bloc(s * .061, y, z, .006, .014, .014, 'acier', .003)
    visee(-.150, .165, .088)
    # noyau et bobines
    tube((0, .15, .012), (0, .40, .012), .020, 'sombre', 10, .003)
    for k, (y, r) in enumerate(((.205, .050), (.285, .046), (.365, .042))):
        for i in range(5): tube((0, y - .024 + i * .0115, .012), (0, y - .0155 + i * .0115, .012), r, 'cuivre', 16, .003)
        for s in (-1, 1): tube((0, y + s * .030, .012), (0, y + s * .035, .012), r + .008, 'sombre', 12, .002)
    # deux rails, leurs isolateurs, les pointes qui se font face
    for s in (-1, 1):
        prof([(.38, -.010), (.38, .034), (.52, .030), (.610, .018), (.610, .006), (.52, -.006)], *sorted((s * .030, s * .044)), 'acier', .004)
        for y in (.425, .465, .505): tube((s * .026, y, .012), (s * .054, y, .012), .019 - (y - .425) * .05, 'ceramique', 12, .004)
        bloc(s * .030, .600, .012, .020, .016, .010, 'cuivre', .003); bloc(s * .049, .56, .012, .008, .05, .012, 'sombre', .002)
    bloc(0, .395, .012, .100, .024, .060, 'capot', .010)
    # condensateurs sous le canon, câbles tressés jusqu'aux rails
    for s in (-1, 1):
        tube((s * .026, .01, -.092), (s * .026, .165, -.088), .025, 'carter', 12, .005); tube((s * .026, .160, -.088), (s * .026, .182, -.0875), .012, 'cuivre', 8, .002); tube((s * .026, .066, -.0905), (s * .026, .078, -.0905), .0275, 'ocre', 12, .002)
        cable([(s * .026, .182, -.088), (s * .050, .25, -.084), (s * .062, .33, -.050), (s * .056, .40, .000)], .0072, 'gomme')
    bloc(0, .085, -.070, .060, .14, .016, 'sombre', .004)
    # cadran : ce qu'il reste de charge
    bloc(-.012, -.2405, .010, .056, .010, .036, 'sombre', .004); [bloc(-.030 + i * .012, -.2465, .010, .007, .006, .010 + i * .005, 'temoin', .001) for i in range(4)]
    return module('arme_lancearc', True)


FAIRE = {'cloueur': cloueur, 'decoupeuse': decoupeuse, 'lancearc': lancearc}


def apercu(qui, image):
    """la vue du joueur (en haut) et de trois quarts (en bas)"""
    import bpy
    vider(); communs(9); o = objets.arme() if qui == 'c14' else FAIRE[qui](); print(qui, len(o.data.polygons)); o.location = (.235, .5, -.215); o.rotation_euler = (.03, 0, .10)
    sc = bpy.context.scene; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); sc.camera = co; cam.clip_start = .02; cam.sensor_fit = 'VERTICAL'
    so = bpy.data.lights.new('s', 'SUN'); so.energy = 5; so.angle = .05; s2 = bpy.data.objects.new('s', so); s2.rotation_euler = (-.5, -.6, 0); bpy.context.collection.objects.link(s2)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.16, .165, .16, 1)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 20; sc.render.resolution_x, sc.render.resolution_y = 960, 540; sc.view_settings.view_transform = 'Standard'
    def vue(pos, vers, fov, f):
        co.location = pos; co.rotation_euler = (Vector(vers) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); cam.angle = math.radians(fov); sc.render.filepath = f; bpy.ops.render.render(write_still=True)
    vue((0, 0, 0), (0, 1, 0), 66, image.replace('.png', '-1.png')); vue((-.45, .30, .18), (.20, .66, -.21), 42, image.replace('.png', '-2.png'))


if __name__ == '__main__':
    if sys.argv[1:2] == ['apercu']: apercu(sys.argv[2], sys.argv[3])
    else:
        for qui in sys.argv[1:] or list(FAIRE):
            vider(); F.POUSSIERE = 0.; communs(9); ECH = 6.
            o = FAIRE[qui](); o.data.transform(Matrix.Scale(ECH, 4)); cuire('arme_' + qui, [o], min(RES, 2048), SPP, SORTIE)
