"""python tableaux.py quai|plan… : les images fixes, photographiées avec les vraies pièces.

quai : le hall, son plateau, la canonnière et deux coques à quai -> assets/vues/quai.webp (Baie d'expédition).
plan : la canonnière vue de dessus, fond transparent -> assets/vues/plan.webp (secours du Chantier sans 3D).
"""
import cuire as four, coques, kit
from coques import *
import hangar
SORTIE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'assets', 'vues')
ARMES = dict(canonniere=([(.4, 3.5, -.4), (.4, -3.5, -.4)], (-2.3, 0, 1.4), 1), intercepteur=([(-1.2, 2.35, -.3), (-1.2, -2.35, -.3)], (-1.0, 0, 1.0), .65), cargo=([(2.8, .42, -1.35), (2.8, -.42, -1.35)], (3.5, 0, 2.15), .8))


def poser(objs, x, y, z, rz):
    """Toutes les pièces d'un modèle, d'un bloc, à leur place (mètres)."""
    v = bpy.data.objects.new('v', None); bpy.context.scene.collection.objects.link(v)
    for o in objs: o.parent = v
    v.location = (x * K, y * K, z * K); v.rotation_euler = (0, 0, math.radians(rz)); return v


def nef(id, x=0, y=0, z=0, rz=0):
    PAS_TOLE[0] = 1.2; D = dict(coques.VAISSEAUX[id]()); cs, t, e = ARMES[id]; objs = [o for n, o in D.items() if n != 'canon']
    for p in cs: q = bpy.data.objects.new('c', D['canon'].data); bpy.context.collection.objects.link(q); q.location = tuple(v * K for v in p); objs.append(q)
    D['tourelle'].location = tuple(v * K for v in t); D['tourelle'].scale = (e,) * 3; D['canon'].hide_render = True; return poser(objs, x, y, z, rz)


def lampe(genre, pos, e, c, r=.3, rot=None):
    l = bpy.data.lights.new('l', genre); l.energy = e; l.color = c
    if genre == 'SUN': l.angle = r
    else: l.shadow_soft_size = r
    o = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(o); o.location = [q * K for q in pos]
    if rot: o.rotation_euler = [math.radians(q) for q in rot]
    return o


def monde(c, f): w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background'].inputs; b[0].default_value = (*c, 1); b[1].default_value = f


def photo(f, l, h, spp, pos, vers, focale=None, ortho=None):
    sc = bpy.context.scene; c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; c.clip_end = 1000; co.location = [q * K for q in pos]
    co.rotation_euler = (Vector([q * K for q in vers]) - co.location).to_track_quat('-Z', 'Y').to_euler()
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho * K; co.rotation_euler = (0, 0, 0)
    else: c.lens = focale
    sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .4
    r = sc.render; r.resolution_x, r.resolution_y = l, h; r.film_transparent = bool(ortho); t = os.path.join(os.environ.get('TMPDIR', '/tmp'), f + '.png'); r.filepath = t; bpy.ops.render.render(write_still=True)
    os.makedirs(SORTIE, exist_ok=True); im = Image.open(t); (im if ortho else im.convert('RGB')).save(os.path.join(SORTIE, f + '.webp'), quality=86, method=6); print('ok', f, flush=True)


def quai():
    hangar.hall(); hangar.quai(); nef('canonniere', 0, 0, 3.6, -52); nef('intercepteur', 15.5, 11.5, 1.6, 200); nef('cargo', -19.5, -6, 3.4, 60)
    for n in [m for m in bpy.data.materials if m.name.split('.')[0] in ('fenetre', 'froid', 'feu')]: n.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 5
    monde((.02, .035, .05), .5); a = 141
    lampe('SUN', (0, 0, 0), 3.2, (.55, .78, 1), .03, (64, 0, a + 90))                     # le jour froid, par la grande porte
    for q in range(3): lampe('POINT', (math.cos(q * 2.1 + .5) * 12, math.sin(q * 2.1 + .5) * 12, 12), 230, (1, .78, .52))
    b = math.radians(a + 180 + 24); photo('quai', 1600, 1000, 40, (math.cos(b) * 26, math.sin(b) * 26, 9.5), (-3, 2, 3.2), 26)


def plan():
    nef('canonniere'); monde((.3, .34, .36), .8); lampe('SUN', (0, 0, 0), 4, (1, .93, .85), .05, (38, 0, 40)); photo('plan', 840, 480, 32, (0, 0, 60), (0, 0, 0), ortho=25)


if __name__ == '__main__':
    for q in sys.argv[1:]: vider(); R.seed(3); kit.K = .2; {'quai': quai, 'plan': plan}[q]()
