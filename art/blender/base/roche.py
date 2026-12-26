"""L'astéroïde du Comptoir, peint depuis la caméra du jeu : python roche.py plan|lueur|maille 1|2|3

plan : roche, ville et porte (1 : endormi, 2 : fréquenté, 3 : gagné par l'essaim). lueur : la seule
lumière du coeur, que le jeu fait battre par-dessus. maille : le relief sur lequel tout est projeté.
"""
import re, cuire, modeles, essai, concepts as CO
from cuire import *
from concepts import _fb, lisse, flanc
from PIL import ImageFilter, ImageChops
from mathutils import noise as NZ
SRC = open(os.path.join(SORTIE, '..', '..', '..', 'data', 'base.js')).read()
TER = [tuple(float(q) for q in t) for t in re.findall(r'\[(-?[\d.]+), (-?[\d.]+), (\d)\]', SRC[SRC.index('TERRAINS'):SRC.index('CAMERA')])]
TER = [(x, -z, h) for x, z, h in TER]; assert len(TER) == 12
CAM = eval(re.search(r'CAMERA = \{ de: (.*?), vers: (.*?), angle: ([\d.]+)', SRC).expand(r'(\1, \2, \3)')); G = lambda p: Vector((p[0], -p[2], p[1]))
CO.PLOTS = [(x, y) for x, y, _ in TER]; LARG = int(os.environ.get('LARG', 2048)); OBJ = CO.OBJ


def terrasse(x, y): return 4 * lisse(-15.5, -11.5, y + 2.2 * _fb(x * .12, 5, 5, 3)) * (1 - lisse(8, 4, abs(x - 1.5))) + 4 * lisse(-24, -6, y) * lisse(8, 4, abs(x - 1.5))


def sol(x, y):
    r = math.hypot(x / 64, (y - 6) / 50); b = _fb(x * .05, y * .05, 1); d = _fb(x * .17, y * .17, 3); z = b * 1.6 + abs(d) * .7 + terrasse(x, y)
    av = 6 + 4 * _fb(x * .06, 0, 9, 3) + (abs(x) / 60) ** 2 * 3
    m = lisse(av, av + 13, y) * (1 - lisse(.8, 1.02, r) * .75) * (31 - 13 * (abs(x + 6) / 56) ** 1.6 + 9 * _fb(x * .045, y * .045, 5) + 3.2 * d)
    m *= lisse(5.6, 9.4, abs(x - 1.5 - 1.6 * _fb(y * .09, 2, 2, 3)) + max(0, y - 22) * .9 + d * 1.2)
    if m > 3: q = 3.1; k = math.floor(m / q); m = m * .45 + .55 * q * (k + lisse(.35, .95, m / q - k))
    p, h = min((lisse(7, 11, math.hypot(x - a, (y - c) * 1.1)), h) for a, c, h in TER)
    return (z + max(0, m)) * p + (h - .1) * (1 - p) - lisse(.9, 1.04, r) * 5


CO.sol = sol; CO.FLOTTE = False


def range_(nom, dz=0): o = partie(nom); o.location = (0, 0, dz * K); OBJ.append(o); return o


def comptoir(stade):
    R.seed(17); OBJ.extend(CO.asteroide()); fd = modeles.forme(essai.terrain); CO.cacher(fd)
    for x, y, h in TER: CO.poser(fd, x, y, h, R.uniform(-14, 14))
    R.seed(90); CO.porte(stade); range_('porte', 4)
    R.seed(300)
    sites = [(-20, 12), (17, 11), (-13, 19), (25, 18), (-30, 11), (13, 21), (37, 12), (-24, 22), (31, 23), (-41, 13), (-10, 28), (20, 27), (44, 10), (-34, 19), (10, 30), (-18, 30), (27, 30), (-45, 9)]
    for n, (x, z) in enumerate(sites[:3 if stade == 1 else 18]):
        R.seed(300 + n); y = flanc(x, z + 1.5); w, h = R.uniform(4.4, 7), R.uniform(2.6, 4.4); caisse(x, y + 1.2, z - .6, w, 5, h, faces='seo', fen=.5, eteint=.75 if stade == 1 else .28, maxi=2); toit(x, y + 1.2, z - .6 + h, w, 5, 6)
        for s in (-1, 1): T((x + s * w * .4, y - 1.2, z - .5), (x + s * w * .3, y + 1, z - 4), .16, 'acier', 6)
        if n % 3 == 1: CO.quai(x, y - 1, z, 7)
        if n % 4 == 2 and stade > 1: modeles.enseigne(x + w * .2, y - 1.6, z + h * .3, 1.1, 2, 'braise' if n % 8 else 'froid')
        if n and stade > 1: xo, zo = sites[n - 1]; [C_((x, y - 1.6, z + 1), ((x + xo) / 2, y - 3, (z + zo) / 2 - 1.5), (xo, flanc(xo, zo + 1.5) - 1.2, zo + 1))] if abs(x - xo) < 26 else None
    R.seed(71)                                               # un morceau de cargo soudé dans la roche
    for i in range(6):
        x = -38 + i * 2.6; r = 5.6 - i * .28; y = flanc(-32, 7) + 1.4
        for k in range(9):
            a0, a1 = -.5 + k * .48, -.5 + (k + 1) * .48 - .03
            if R.random() < .1: continue
            H([(x + d, y - math.sin(a) * r * q, 7.6 + math.cos(a - 1.5) * r * q * .5) for a in (a0, a1) for q in (.93, 1) for d in (0, 2.45)], R.choices(('ivoire', 'ardoise', 'rouge'), (6, 2, .6))[0], .06)
    if stade > 1:
        R.seed(72)
        for z in (12.4, 19): treillis((-7.4, 14, z), (10.6, 14, z), 1.4, 'acier', 1.8); B(1.5, 14, z + .7, 18, 1.8, .2, 'ardoise', .04)
        for i in range(9): B(-6 + i * 2, 13, 11.5, .22, .22, .3, 'fenetre', 0)
        for i in range(120):                                 # caisses, étals et bâches le long de l'allée
            x, y = R.gauss(1.5, 15), R.uniform(-22, 2)
            if min(math.hypot(x - a, y - c) for a, c, _ in TER) < 8 or abs(x - 1.5) < 2.4: continue
            z = sol(x, y); q = R.random(); rz = R.choice((0, 90)) + R.uniform(-14, 14)
            if q < .55: B(x, y, z, R.uniform(1.2, 2.8), R.uniform(1, 1.6), R.uniform(.8, 1.7), R.choice(('ocre', 'rouge', 'ivoire', 'ardoise', 'vert2')), .07, rz=rz)
            else:
                B(x, y, z + 2, 2.8, 2.2, .12, R.choice(('rouge', 'ivoire', 'ocre')), .03, rx=9, rz=rz); B(x, y, z, 2, .9, .9, 'sombre', .05, rz=rz); B(x, y - .7, z + 1.7, .7, .2, .2, 'fenetre', 0, rz=rz)
    R.seed(73); n = 26 if stade > 1 else 9
    for i in range(n): y = -38 + i / (n - 1) * 52; x = 1.5 + (-1) ** i * 3; z = sol(x, y); T((x, y, z - .3), (x, y, z + 1), .08, 'acier', 5); B(x, y, z + 1, .3, .3, .3, 'fenetre', 0)
    range_('ville')
    if stade == 3: essaim()
    q = CO.coeur((4.6, 5.4, 7)[stade - 1], cage=stade < 3); CO.poser(q, 1.5, 27, 14); CO.cacher(q)


C_ = lambda *p: C(list(p), .07)


def essaim():
    """la pierre et la tôle, gagnées par ce qui sort de la faille"""
    R.seed(74); matiere('chitine', (.055, .018, .016), usure=.1, rug=.42, rouille=.2, crasse=1.2, relief=2, graine=120); matiere('chair', (.16, .035, .028), usure=0, rug=.38, rouille=0, crasse=1., relief=1.6, graine=130)
    for i in range(60):
        a = -math.pi / 2 + R.gauss(0, .8); L = R.uniform(16, 56); P = []; x, y = 1.5 + R.uniform(-3, 3), 18.
        for k in range(12):
            P.append((x, y, sol(x, y) + .1 + .35 * R.random())); a += R.uniform(-.4, .4); x += math.cos(a) * L / 11; y += math.sin(a) * L / 11
        r = R.uniform(.25, .8)
        for k in range(11): cable([[q * K for q in P[k]], [q * K for q in P[k + 1]]], r * (1 - k / 12.5) * K, 'chitine' if i % 3 else 'chair', 6, 4)
    for i in range(44):
        s = R.choice((-1, 1)); x = 1.5 + s * R.uniform(3, 8); z = R.uniform(5, 26); C([(1.5 + s * 1.5, 23, 14), (x, 18.4, z), (x + s * R.uniform(1, 5), 14 + R.uniform(-2, 2), z + R.uniform(-5, 6)), (x + s * R.uniform(5, 14), 11 + R.uniform(-3, 3), z + R.uniform(-8, 6))], R.uniform(.18, .6), 'chitine' if i % 3 else 'chair', 6)
    for i in range(54):                                      # poches d'oeufs, dans les creux
        a = R.uniform(-2.8, -.35); q = R.uniform(6, 46); x, y = 1.5 + math.cos(a) * q, 14 + math.sin(a) * q; s = R.uniform(.5, 1.5)
        if min(math.hypot(x - u, y - c) for u, c, _ in TER) < 7: continue
        z = sol(x, y); H([(x + R.gauss(0, s * .5), y + R.gauss(0, s * .5), z + R.uniform(-.3, 1.5) * s) for _ in range(12)], 'chair', .12); H([(x + R.gauss(0, s * .16), y - s * .5, z + s * .7 + R.gauss(0, s * .16)) for _ in range(9)], 'braise', 0)
    for s in (-1, 1):
        for j in range(8): z = 6 + j * 2.5; H([(1.5 + s * (7 + R.uniform(-.4, .4)), 18 + d, z + e) for d, e in ((0, -.6), (0, .6), (1, 0))] + [(1.5 + s * 2.6, 14.6, z + R.uniform(-1, 1))], 'chitine', .06)
    range_('essaim')


def camera():
    sc = bpy.context.scene; c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); sc.collection.objects.link(o); sc.camera = o; o.location = G(CAM[0]) * K; o.rotation_euler = (G(CAM[1]) - G(CAM[0])).to_track_quat('-Z', 'Y').to_euler(); c.angle = math.radians(CAM[2]); c.clip_end = 500


def etendre(im):
    """prolonge les couleurs hors de la silhouette : le relief simplifié peut déborder un peu"""
    a = im.getchannel('A').point(lambda v: 255 if v > 250 else 0); out = Image.new('RGB', im.size); base = Image.composite(im.convert('RGB'), out, a)
    for r in (40, 16, 6, 2):
        k = a.filter(ImageFilter.GaussianBlur(r)); q = np.asarray(base.filter(ImageFilter.GaussianBlur(r)), np.float32) / np.maximum(np.asarray(k, np.float32)[..., None] / 255, .004); out = Image.composite(Image.fromarray(np.clip(q, 0, 255).astype('uint8')), out, k.point(lambda v: 255 if v > 3 else 0))
    return Image.composite(base, out, a)


def peindre(stade, lueur_seule):
    s = scene(); lueur('soleil', (1, .72, .4)); essai.communs = lambda *a, **k: None; comptoir(stade); camera(); sc = bpy.context.scene
    m = MATS['soleil']; g = N(m.node_tree); b = m.node_tree.nodes['Principled BSDF']; co = g.n('ShaderNodeTexCoord').outputs['Object']; q = g.rampe(g.bruit(co, 2.6, 8, .62, 1.6), .36, .66); g.lier(g.mix(q, (1, .16, .015), (1, .60, .24)) if stade < 3 else g.mix(q, (.8, .03, .01), (1, .36, .12)), b.inputs['Emission Color'])
    if lueur_seule:
        for l in s: l.energy = 0
        sc.world.node_tree.nodes['Background'].inputs[1].default_value = 0
        for n, _ in FORCES: MATS[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 0
        g.lier(g.m('ADD', 1.2, g.m('MULTIPLY', q, 5.)), b.inputs['Emission Strength'])
        for z, y, e in ((14, 15.5, 1), (10, 9, .5)): l = bpy.data.lights.new('c', 'POINT'); l.energy = (500, 1500, 3000)[stade - 1] * e; l.color = (1, .55, .24) if stade < 3 else (1, .2, .08); l.shadow_soft_size = .9; o = bpy.data.objects.new('c', l); sc.collection.objects.link(o); o.location = (1.5 * K, y * K, z * K)
    else: b.inputs['Emission Strength'].default_value = 0
    for o in bpy.data.objects:
        if o.data and getattr(o.data, 'materials', None) and any(x and x.name.startswith('soleil') for x in o.data.materials): o.visible_shadow = False
    r = sc.render; w = LARG if not lueur_seule else LARG // 2; sc.cycles.use_denoising = True; r.film_transparent = True; r.resolution_x = w; r.resolution_y = w * 9 // 16; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; nom = f"{'lueur' if lueur_seule else 'roche'}{stade}"; t = os.environ.get('BRUT', '/tmp'); r.filepath = f'{t}/{nom}.png'
    if lueur_seule: sc.view_settings.look = 'None'
    bpy.ops.render.render(write_still=True); im = Image.open(r.filepath).convert('RGBA')
    if lueur_seule: f = Image.new('RGB', im.size); f.paste(im, (0, 0), im); f = ImageChops.screen(f, f.point(lambda v: max(0, v - 150) * 2).filter(ImageFilter.GaussianBlur(w * .012)).point(lambda v: int(v * .7)))
    else: f = etendre(im); lum = f.point(lambda v: max(0, v - 200) * 3); f = ImageChops.screen(f, lum.filter(ImageFilter.GaussianBlur(w * .003)).point(lambda v: int(v * .5)))
    f.save(os.path.join(SORTIE, nom + '.webp'), quality=86 if not lueur_seule else 80, method=6); print(nom, 'ok', os.path.getsize(os.path.join(SORTIE, nom + '.webp')) // 1000, 'Ko', flush=True)


def mailler():
    scene(); comptoir_roche = CO.asteroide()[0]; me = comptoir_roche.data; o = comptoir_roche; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    P = G(CAM[0]) * K; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.dot((P - f.calc_center_median()).normalized()) < -.45], context='FACES'); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(me); n0 = len(bm.faces); bm.free()
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 52000 / n0); bpy.ops.object.modifier_apply(modifier='d')
    while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
    me.uv_layers.new(name='uv'); [setattr(l, 'uv', (0, 0)) for l in me.uv_layers[0].data]; print('maille', n0, ecrire(o, os.path.join(SORTIE, 'roche.bin')), flush=True)


if __name__ == '__main__':
    if sys.argv[1] == 'maille': mailler()
    else: peindre(int(sys.argv[2]), sys.argv[1] == 'lueur')
