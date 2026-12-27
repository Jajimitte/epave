"""python icones.py : les neuf boutons de commande, photographiés -> assets/commandes/<id>.webp (128 px, fond transparent)

Un objet lourd par ordre, reconnaissable à sa seule silhouette ; éclat vert pour les ordres, orange pour rentrer.
Repère : x à droite, z en haut, on regarde vers +y.
"""
from coques import *
import lieux
ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.join(ICI, '..', '..', '..', 'assets', 'commandes')
def plat(pts, y, e, mat, pan=.12, r=.25): c = inset(pts, r); return H([(x, y, z) for x, z in c] + [(x, y + e * .35, z) for x, z in pts] + [(x, y + e, z) for x, z in pts], mat, pan)


def octo(r, dec=.3927): return [(math.cos(dec + i * math.tau / 8) * r, math.sin(dec + i * math.tau / 8) * r) for i in range(8)]


def bague(r0, r1, y, e, mat, n=12, manque=()):
    for i in range(n):
        if i in manque: continue
        a, b = (i + .04) * math.tau / n, (i + .96) * math.tau / n; H([(math.cos(q) * r, yy, math.sin(q) * r) for q in (a, b) for r, yy in ((r0, y + e), (r1, y + e), (r0 + .15, y), (r1 - .15, y))], mat[i % len(mat)], .06)


def deplacer():
    for k, (x, s) in enumerate(((-2.6, .82), (0, .94), (2.6, 1.06))):
        for z in (-1, 1): plat([(x - 1.6 * s, z * 3.6 * s), (x + .1 * s, z * 3.6 * s), (x + 2.2 * s, 0), (x + .5 * s, 0)], -k * .3, 1.1, ('fonce', 'coque', 'clair')[k])
    for z in (-1, 1): H([(x, -1.05, zz) for x, zz in ((2.0, z * 2.9), (2.5, z * 2.9), (4.2, z * .15), (3.7, z * .15))] + [(3, -.8, z * 1.5)], 'cuve', 0)


def stop():
    plat(octo(4.6), 0, 1.2, 'fonce', .15, .4); bague(3.7, 4.5, -.25, .5, ('coque', 'clair'), 8)
    for s in (-1, 1): plat([(-2.6, -2.6 * s - .75), (-2.6, -2.6 * s + .75), (2.6, 2.6 * s + .75), (2.6, 2.6 * s - .75)], -.75 - (s > 0) * .1, .7, 'clair'); H([(x, -.95, z) for x, z in ((-2, -2 * s - .16), (-2, -2 * s + .16), (2, 2 * s + .16), (2, 2 * s - .16))] + [(0, -.8, 0)], 'cuve', 0)


def interagir():
    B(0, 0, 2.4, 2.6, 2, 1.8, 'fonce', .2); T((0, 0, 4), (0, 0, 5.2), .7, 'acier', 10, .1); B(0, -.95, 2.9, 1.3, .3, .8, 'clair', .08)
    for s in (-1, 1):
        for a, b, w0, w1, m in (((s * .9, 2.6), (s * 3.6, 1.0), .75, .65, 'coque'), ((s * 3.6, 1.0), (s * 3.1, -2.2), .7, .5, 'clair'), ((s * 3.1, -2.2), (s * .9, -4.1), .55, .15, 'acier')): d = Vector((b[0] - a[0], b[1] - a[1])).normalized(); n = Vector((-d.y, d.x)); H([(p[0] + n.x * w * q, y, p[1] + n.y * w * q) for p, w in ((a, w0), (b, w1)) for q in (-1, 1) for y in (-.6, .6)], m, .1)
        T((s * 3.6, -.85, 1.0), (s * 3.6, .85, 1.0), .75, 'fonce', 10, .1); T((s * 1.0, -1.05, 2.6), (s * 1.0, 1, 2.6), .55, 'acier', 10, .08)
    H([(math.cos(i) * 1.1, y, math.sin(i) * 1.1 - 1.4) for i in range(6) for y in (-.7, .7)] + [(0, -1.2, -1.4)], 'cuve', .05)


def radar():
    B(0, 0, -4.6, 4.6, 3, 1.0, 'fonce', .2); bl(rc(-1.4, -1, 1.4, 1), -3.7, -2.2, 'coque', haut=.4, bas=.05); T((0, 0, -2.4), (0, 0, -.6), .5, 'acier', 10, .05)
    def coupe():
        for i in range(12):
            a, b = (i + .03) * math.tau / 12, (i + .97) * math.tau / 12
            for r0, r1, m in ((.5, 2.0, 'clair'), (2.1, 3.9, 'coque' if i % 4 else 'fonce')): H([(math.cos(q) * r, math.sin(q) * r, r * r * .13 + d) for q in (a, b) for r in (r0, r1) for d in (0, -.3)], m, .04)
        T((0, 0, 0), (0, 0, 2.7), .12, 'acier', 6); [T((math.cos(q) * 2.8, math.sin(q) * 2.8, 1.0), (0, 0, 2.7), .07, 'acier', 5) for q in (.5, 2.6, 4.7)]; H([(x, y, z) for x in (-.4, .4) for y in (-.4, .4) for z in (2.5, 3.2)], 'cuve', .05)
    lieux.zone(-.3, 0, 1.0, coupe, ry=38, rx=48)


def distorsion():
    bague(3.2, 4.7, 0, 1.4, ('coque', 'fonce', 'clair', 'fonce'), 14); [H([(math.cos(a + d) * r, y, math.sin(a + d) * r) for d in (-.1, .1) for r in (4.4, 5.3) for y in (-.3, 1.2)], 'acier', .06) for a in (.6, 2.2, 3.7, 5.3)]
    for i in range(16): a = R.uniform(0, math.tau); r = R.uniform(.3, 2.8); l = .3 + r * .42; H([(math.cos(a) * q + dx, .4 - q * .1, math.sin(a) * q + dz) for q, w in ((r, .03), (r + l * .5, .1), (min(3.1, r + l), .02)) for dx, dz in ((w, 0), (-w, 0), (0, w), (0, -w))], 'cuve' if i % 3 else 'froid', 0)


def _zoom(plus):
    bague(2.7, 4.1, 0, 1.3, ('coque', 'clair', 'coque', 'fonce'), 12); T((0, .9, 0), (0, 1.1, 0), 2.8, 'sombre', 24)
    for a in range(4): q = a * math.pi / 2; B(math.cos(q) * 4.35, .5, math.sin(q) * 4.35 - .45, 1.1 if a % 2 == 0 else .9, 1.2, .9, 'fonce', .1)
    plat(rc(-1.9, -.5, 1.9, .5), -.2, .8, 'cuve', .05, .1)
    if plus: plat(rc(-.5, -1.9, .5, 1.9), -.21, .8, 'cuve', .05, .1)


def zoomPlus(): _zoom(True)
def zoomMoins(): _zoom(False)


def rentrer():
    """la base : l'astéroïde et sa porte allumée ; le chevron plonge dedans"""
    lieux.roche(0, 1.5, -1.5, 4.9, .78, graine=6); B(0, -2.9, -3.6, 4.2, 1.6, 4.3, 'fonce', .25); [B(s * 1.75, -3.55, -3.6, .7, .8, 4.0, 'clair', .1) for s in (-1, 1)]; B(0, -3.55, .1, 4.3, .8, .75, 'franche', .1); B(0, -3.72, -3.3, 2.7, .1, 3.3, 'feu', 0)
    for z in (0, 1.55): [plat([(0, 1.7 + z), (0, 2.75 + z), (s * 1.7, 4.0 + z), (s * 1.7, 2.95 + z)], -3.6, .7, 'franche', .08, .12) for s in (-1, 1)]


def tir():
    T((-1.2, 0, -4.4), (-1.2, 0, -3.2), 3.0, 'fonce', 14, .15); T((-1.2, 0, -3.2), (-1.2, 0, -2.5), 2.3, 'acier', 14, .08)
    H([(x, y, z) for y, k in ((-1.9, .8), (1.9, .8), (-1.4, 1), (1.4, 1)) for x, z in ((-3.8, -2.4), (1.2, -2.4), (2.0 * k, -.9), (.9 * k, 1.4 * k), (-3.2, 1.2 * k))], 'coque', .15); H([(x, y, z) for y in (-1.0, 1.0) for x, z in ((-2.8, 1.2), (.2, 1.2), (-.1, 1.75), (-2.5, 1.7))], 'clair', .08)
    for y in (-1.0, .9): T((1.2, y, -.7), (5.2, y, .3), .34, 'acier', 10, .03); T((1.4, y, -.65), (3.0, y, -.25), .56, 'fonce', 10, .08); T((4.6, y, .15), (5.3, y, .33), .5, 'fonce', 10, .06)
    B(-1.6, -1.72, -.7, 2.2, .3, .5, 'cuve', 0); H([(5.5, -1.0 + q, .37 + w) for q, w in ((.3, 0), (-.3, 0), (0, .3), (0, -.3))] + [(7.2, -1.0, .8)], 'cuve', 0)


IDS = [deplacer, stop, interagir, radar, distorsion, zoomPlus, zoomMoins, rentrer, tir]
def photo(f):
    vider(); R.seed(5); kit.K = .2; PAS_TOLE[0] = 9.; matieres(77, (.42, .14, .03)); matiere('roche', (.16, .125, .10), usure=.5, rug=.92, rouille=.1, crasse=1.1, fond=(.3, .25, .2), nu_metal=0, graine=5, relief=3, poussiere=.3); f(); partie('o'); sc = bpy.context.scene
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background'].inputs; b[0].default_value = (.10, .14, .12, 1); b[1].default_value = 1.1
    for n, e in (('cuve', 1.5), ('feu', 2.2), ('froid', 1.6), ('fenetre', 2)): MATS[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = e
    chaud = f is rentrer
    for rot, c, e in (((48, 0, -38), (1, .92, .8), 7), ((70, 0, 140), (1, .5, .2) if chaud else (.35, 1, .5), 6), ((80, 0, 55), (.7, .8, .8), 2)): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c; l.angle = .08; o = bpy.data.objects.new('s', l); sc.collection.objects.link(o); o.rotation_euler = [math.radians(q) for q in rot]
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; c.type = 'ORTHO'; c.ortho_scale = 11.6 * kit.K; m = Vector((.6 if f is tir else 0, 0, .3 if f in (rentrer, interagir) else 0)) * kit.K; co.location = m + Vector((3.2, -11, 4.2)); co.rotation_euler = (m - co.location).to_track_quat('-Z', 'Y').to_euler()
    r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 3; r.film_transparent = True; r.resolution_x = r.resolution_y = 256; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .7
    r.image_settings.color_mode = 'RGBA'; r.filepath = '/tmp/icone.png' if 'TMPICONES' not in os.environ else os.path.join(os.environ['TMPICONES'], f.__name__ + '.png'); bpy.ops.render.render(write_still=True); Image.open(r.filepath).resize((128, 128), Image.LANCZOS).save(os.path.join(SORTIE, f.__name__ + '.webp'), quality=90, method=6); print('ok', f.__name__, flush=True)


if __name__ == '__main__':
    for f in IDS:
        if len(sys.argv) < 2 or f.__name__ in sys.argv[1:]: photo(f)
