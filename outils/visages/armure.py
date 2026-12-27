"""Le pilote dans son armure de la Régie : casque fermé, trois optiques derrière une fente de verre.
Portrait vivant de la console, rendu avec Blender (Cycles).
   python3 armure.py essai IMAGE [i]          une pose, pour juger
   python3 armure.py planche DOSSIER a b      les poses a..b-1 en PNG
   python3 armure.py coller DOSSIER           assemble assets/visages/kael-poses.webp et kael.webp
   Repère : x à droite de l'image, -y devant, z haut ; mètres, puis tout est agrandi K fois (l'usure de
   fonderie.py est réglée pour des objets d'un mètre)."""
import sys, os, math
ICI = os.path.dirname(os.path.abspath(__file__)); SORTIE = os.path.join(ICI, '..', '..', 'assets', 'visages')
L, H = 432, 540; COL = 8; CALME, PARLE, DOULEUR = 44, 12, 8
SPP = int(os.environ.get('SPP', 40)); NOM = 'kael'; K = 4.
if sys.argv[1] == 'coller':
    from PIL import Image
    D = sys.argv[2]; n = CALME + PARLE + DOULEUR; o = Image.new('RGB', (L * COL, H * math.ceil(n / COL)))
    for i in range(n): o.paste(Image.open(f'{D}/{i:02d}.png').convert('RGB'), (i % COL * L, i // COL * H))
    o.save(f'{SORTIE}/{NOM}-poses.webp', quality=84, method=6); print(os.path.getsize(f'{SORTIE}/{NOM}-poses.webp') // 1024, 'Ko'); Image.open(f'{D}/fixe.png').convert('RGB').save(f'{SORTIE}/{NOM}.webp', quality=90, method=6); sys.exit()
sys.path.insert(0, os.path.join(ICI, '..', '..', 'art', 'blender', 'decor'))
from sculpture import *
from mathutils import Euler
lisse = lambda t, a, b: (lambda x: x * x * (3 - 2 * x))(max(0., min(1., (t - a) / (b - a))))


def poses():
    """tete : (haut-bas, gauche-droite, penché) en radians ; œil : force des trois optiques ; iris : où elles regardent"""
    P = []
    for i in range(CALME):                                    # la carte, retour, les écrans du bas ; les optiques veillent
        t = i / CALME; g = lisse(t, .10, .16) - lisse(t, .34, .41); bas = lisse(t, .60, .65) - lisse(t, .84, .90); s = math.sin(t * math.tau * 2); cil = {3: .15, 4: .6, 16: .15, 17: .6, 27: .1, 28: .5, 38: .2, 39: .7}.get(i, 1)
        P.append(dict(tete=(.13 * bas + s * .010, -.40 * g + .16 * bas, .05 * g + .012 * math.sin(t * math.tau)), souffle=s, oeil=cil, iris=(-.35 * g + .15 * bas, -.4 * bas), voyant=.5 + .5 * math.sin(t * math.tau * 3)))
    for i, v in enumerate((.3, .9, .5, 1, .25, .8, 1, .4, .9, .35, .7, .2)): u = i / PARLE * math.tau; P.append(dict(tete=(.05 * math.sin(u * 2), .05 * math.sin(u), .035 * math.cos(u)), souffle=.4 * math.sin(u * 2), oeil=.8 + .3 * v, iris=(0, 0), voyant=1, voix=v))
    for i, f in enumerate((.7, 1, .95, .8, .6, .4, .22, .1)): P.append(dict(tete=(-.20 * f, -.34 * f, .20 * f), souffle=-f, oeil=(.1, 1.3, .2, .9, .3, .8, .5, 1)[i], iris=(.2 * f, .2 * f), voyant=float(i % 2), rouge=f))
    return P


# ---------------------------------------------------------------- formes : des tôles posées sur un même galbe
def galbe(prof, n=2.6):
    """prof : [(z, demi-largeur, devant, derrière)] ; renvoie P(a°, z, écart)"""
    Z = [p[0] for p in prof]
    def P(a, z, off=0., n=n):
        q = [float(np.interp(z, Z, [p[i] for p in prof])) for i in (1, 2, 3)]; r = math.radians(a); s, c = math.sin(r), math.cos(r); f = lambda v: math.copysign(abs(v) ** (2 / n), v); d = q[1] if c > 0 else q[2]
        return Vector((f(s) * (q[0] + off), -f(c) * (d + off), z))
    return P


def tole(P, a0, a1, z0, z1, off, ep, mat, na=12, nz=6, pan=.0035, coupe=0., bas=None, haut=None, coins=.0):
    """tôle épaisse, posée à off du galbe ; coins : angles coupés (degrés) ; bas, haut : fonctions de u (0-1) ajoutées à z"""
    bm = bmesh.new(); G = []
    for j in range(nz + 1):
        v = j / nz; r = []
        for i in range(na + 1):
            u = i / na; a = a0 + (a1 - a0) * u; zb = z0 + (bas(u) if bas else 0); zh = z1 + (haut(u) if haut else 0)
            if coins: e = min(1, min(u, 1 - u) * abs(a1 - a0) / coins); k = (1 - e) * (z1 - z0) * .30; zb += k; zh -= k
            z = zb + (zh - zb) * v; r.append((bm.verts.new(P(a, z, off + ep) * K), bm.verts.new(P(a, z, off - .002) * K)))
        G.append(r)
    for j in range(nz):
        for i in range(na):
            for k in (0, 1): q = [G[j][i][k], G[j][i + 1][k], G[j + 1][i + 1][k], G[j + 1][i][k]]; bm.faces.new(q if k == 0 else q[::-1])
    B = [(0, i) for i in range(na)] + [(j, na) for j in range(nz)] + [(nz, i) for i in range(na, 0, -1)] + [(j, 0) for j in range(nz, 0, -1)]
    for (j, i), (j2, i2) in zip(B, B[1:] + B[:1]): bm.faces.new((G[j][i][0], G[j][i][1], G[j2][i2][1], G[j2][i2][0]))
    return F._obj(bm, mat, pan * K, seg=2, angle=35, lisse=40)


T_ = lambda a, b, r, m, n=20, pan=.002, r2=None: tube(tuple(Vector(a) * K), tuple(Vector(b) * K), r * K, m, n, pan * K, r2 * K if r2 else None)
C_ = lambda pts, r, m, n=8, pas=5: cable([tuple(Vector(p) * K) for p in pts], r * K, m, n, pas)
def vis(P, l, m='acier'):
    for a, z, o in l: p = P(a, z, o); d = (P(a, z, o + .01) - p).normalized(); T_(p, p + d * .004, .0045, m, 6, .001)


CASQUE = [(-.165, .080, .100, .090), (-.135, .100, .138, .115), (-.09, .116, .152, .135), (-.03, .128, .146, .150), (.04, .131, .146, .156), (.085, .124, .134, .146), (.125, .103, .106, .118), (.155, .072, .066, .080), (.172, .030, .026, .034)]
TRONC = [(-.62, .20, .12, .12), (-.45, .235, .150, .14), (-.33, .245, .160, .15), (-.26, .205, .130, .14), (-.215, .14, .10, .12), (-.20, .12, .09, .11)]


def matieres():
    k = dict(crasse=1.5, rouille=.5, poussiere=.12, relief=1.6)
    matiere('os', (.40, .375, .325), usure=.80, rug=.55, graine=401, **k); matiere('graphite', (.040, .043, .046), usure=.72, rug=.50, graine=403, **k); matiere('rouge', (.33, .070, .022), usure=.86, rug=.55, graine=405, **k)
    matiere('gomme', (.016, .016, .017), usure=.05, rug=.62, relief=.8, graine=407, rouille=0, crasse=.8); matiere('acier', ACIER, metal=1, rug=.36, rouille=.25, graine=409, relief=.6); matiere('cape', (.15, .026, .014), usure=.10, rug=.93, relief=1.4, graine=411, plis=.8, rouille=0, crasse=1.2, poussiere=.1, fond=(.2, .06, .03), appret=(.18, .04, .02), nu_metal=0)
    m = bpy.data.materials.new('verre'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.006, .007, .008, 1); b.inputs['Roughness'].default_value = .07; b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .03; MATS['verre'] = m
    for n, c in dict(oeil=(1, .25, .035), voyant=(1, .33, .06), voix=(1, .36, .08), sang=(1, .05, .02)).items(): e = bpy.data.materials.new(n); e.use_nodes = True; q = e.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (.02, .01, .005, 1); q.inputs['Emission Color'].default_value = (*c, 1); q.inputs['Emission Strength'].default_value = 0; MATS[n] = e


def casque():
    P = galbe(CASQUE); tole(P, 0, 359.9, -.165, .171, -.012, .010, 'gomme', 64, 22, .0)
    tole(P, -72, 72, -.034, .052, -.008, .006, 'verre', 34, 6, .004)                 # la fente
    tole(P, -80, 80, .030, .088, .003, .026, 'os', 40, 5, .005, haut=lambda u: .006 * (1 - abs(2 * u - 1)), bas=lambda u: -.016 * (1 - abs(2 * u - 1)) ** 1.5 + .014 * abs(2 * u - 1), coins=6); tole(P, -26, 26, .040, .056, .028, .004, 'graphite', 14, 2, .002, coins=5); [tole(P, s * 52 - 9, s * 52 + 9, .052, .060, .028, .003, 'rouge', 6, 1, .001) for s in (-1, 1)]                 # visière, en surplomb
    for s in (-1, 1):
        q = lambda a, b: (a, b) if s > 0 else (-b, -a)
        tole(P, *q(13, 74), .092, .160, .002, .011, 'graphite', 16, 7, .004, coins=9); tole(P, *q(78, 168), .066, .160, .002, .010, 'graphite', 20, 8, .004, coins=8); tole(P, *q(78, 176), -.120, .056, .000, .010, 'graphite', 20, 8, .004, coins=6)
        tole(P, *q(29, 76), -.140, -.030, .004, .018, 'os', 13, 7, .0045, haut=(lambda u: .040 * u ** 1.4) if s > 0 else (lambda u: .040 * (1 - u) ** 1.4), bas=(lambda u: .038 * u ** 1.5) if s > 0 else (lambda u: .038 * (1 - u) ** 1.5), coins=7)          # joues
        tole(P, *q(40, 66), -.086, -.072, .017, .003, 'rouge', 10, 2, .001)
        c = P(92 * s, .004, 0); d = Vector((s, -.06, 0)).normalized(); T_(c, c + d * .026, .047, 'graphite', 10, .005); T_(c + d * .024, c + d * .036, .036, 'acier', 24, .003); T_(c + d * .034, c + d * .040, .024, 'rouge' if s > 0 else 'gomme', 24, .003)       # écoute
        f = P(27 * s, -.112, .010); d = Vector((s * .62, -.75, -.22)).normalized(); T_(f, f + d * .028, .026, 'graphite', 16, .003); T_(f + d * .026, f + d * .037, .0215, 'acier', 24, .003); [T_(f + d * (.037 + i * .002), f + d * (.0385 + i * .002), .016 - i * .005, 'gomme', 20, 0) for i in range(3)]      # filtres
        C_([f + d * .012 + Vector((s * .018, .01, -.01)), P(48 * s, -.150, .018), P(78 * s, -.185, .030), Vector((s * .125, .02, -.235))], .0105, 'gomme', 10, 8); vis(P, [(s * a, z, .012) for a, z in ((20, .098), (66, .100), (70, -.045), (36, -.052))])
    tole(P, -10.5, 10.5, .078, .168, .006, .017, 'rouge', 8, 8, .004); tole(P, 169, 191, .02, .168, .006, .014, 'rouge', 8, 8, .004)                                             # crête
    tole(P, -23, 23, -.152, -.022, .002, .026, 'graphite', 14, 8, .006, haut=lambda u: .012 * (1 - abs(2 * u - 1)) ** .8 - .014 * abs(2 * u - 1), coins=5)                                         # masque
    for i in range(4): tole(P, -12, 12, -.076 - i * .017, -.068 - i * .017, .026, .004, 'gomme', 8, 1, .001)
    for i in range(3): tole(P, -7 + i * 5, -4 + i * 5, -.055, -.051, .027, .003, 'voix', 2, 1, 0)
    a = P(100, .03, .03); T_(a, a + Vector((.004, .012, .16)), .0036, 'acier', 8, 0); T_(a, a + Vector((.001, .003, .04)), .0075, 'gomme', 10, .001); v = P(63, .068, .027); T_(v, v + Vector((.006, -.004, 0)), .0055, 'voyant', 10, 0)
    # lampe de casque
    l = P(-88, .098, .010); T_(l + Vector((0, .02, 0)), l + Vector((-.004, -.050, 0)), .021, 'graphite', 16, .003); T_(l + Vector((-.004, -.050, 0)), l + Vector((-.0044, -.056, 0)), .023, 'acier', 20, .002)


def optiques():
    P = galbe(CASQUE); O = []
    # une optique étroite, enchâssée, et un trait de visée qui file le long de la fente
    a = -19; p = P(a, .000, -.002); d = P(a, 0, .02) - P(a, 0, 0); d.z = 0; d.normalize(); T_(p, p + d * .007, .0155, 'gomme', 6, .0015); T_(p + d * .006, p + d * .0078, .0112, 'acier', 28, .0008); T_(p + d * .0074, p + d * .0084, .0085, 'verre', 28, 0); T_(p + d * .0082, p + d * .0088, .0050, 'oeil', 24, 0)
    tole(P, -7, 50, -.0025, .0010, -.002, .0012, 'oeil', 24, 1, 0); [tole(P, 10 + i * 9, 13 + i * 9, -.012, -.009, -.002, .0010, 'oeil', 2, 1, 0) for i in range(4)]
    return O


def tronc():
    P = galbe(TRONC, 2.8); tole(P, 0, 359.9, -.62, -.205, -.010, .008, 'gomme', 60, 18, 0)
    for i, (z, r) in enumerate(((-.172, .098), (-.188, .106), (-.205, .116))): C_([(math.sin(a) * r, -math.cos(a) * r * 1.02, z) for a in [math.tau * k / 24 for k in range(25)]], .011, 'gomme', 10, 2)
    COLR = galbe([(-.27, .185, .155, .15), (-.19, .172, .172, .16), (-.12, .165, .180, .165)], 2.4); tole(COLR, 34, 176, -.262, -.150, 0, .012, 'os', 26, 6, .005, haut=lambda u: .030 * u); tole(COLR, -176, -34, -.262, -.150, 0, .012, 'os', 26, 6, .005, haut=lambda u: .030 * (1 - u)); tole(COLR, 40, 150, -.196, -.182, .011, .003, 'rouge', 20, 1, .001)
    for s in (-1, 1):
        q = lambda a, b: (a, b) if s > 0 else (-b, -a); tole(P, *q(9, 62), -.425, -.262, .004, .024, 'os', 16, 8, .007, coins=10); tole(P, *q(10, 58), -.60, -.440, .004, .016, 'graphite', 14, 7, .006, coins=8); vis(P, [(s * a, z, .026) for a, z in ((16, -.285), (54, -.300), (16, -.405), (52, -.405))])
        C_([(s * .088, -.135, -.225), (s * .100, -.172, -.30), (s * .098, -.182, -.42), (s * .10, -.165, -.56)], .0145, 'gomme', 4, 6)
        e = Vector((s * .315, .0, -.300)); S = galbe([(-.17, .060, .085, .085), (-.10, .100, .125, .125), (-.03, .115, .135, .135), (.04, .098, .112, .112), (.09, .055, .06, .06), (.105, .02, .02, .02)], 2.7); R = Matrix.Rotation(math.radians(-s * 16), 3, 'Y'); Q = lambda a, z, o=0.: R @ S(a, z, o) + e
        tole(Q, 0, 359.9, -.165, .10, -.006, .008, 'gomme', 36, 10, 0); tole(Q, *q(-62, 205), .010, .104, .006, .014, 'os', 36, 7, .006); tole(Q, *q(-56, 200), -.070, .022, .002, .012, 'os' if s < 0 else 'rouge', 34, 6, .006); tole(Q, *q(-50, 190), -.145, -.058, -.004, .012, 'graphite', 32, 6, .006); tole(Q, *q(20, 34), .028, .096, .020, .003, 'rouge', 5, 5, .001)
        vis(Q, [(s * a, .022, .020) for a in (-40, 60)])
    tole(P, -7, 7, -.43, -.245, .006, .020, 'graphite', 6, 8, .005); tole(P, -3.5, 3.5, -.284, -.279, .026, .003, 'voyant', 4, 1, .0005); [tole(P, -5, 5, -.345 - i * .022, -.333 - i * .022, .026, .004, 'gomme', 4, 1, .001) for i in range(3)]
    marque(P)


def marque(P):
    """le signe de la Régie, au pochoir sur le plastron : un anneau ouvert et sa quille"""
    for k in range(9): a = 50 + k * 33; b = a + 27; c, r = (33, -.340), 1; [tole(P, c[0] + math.cos(math.radians(t)) * 7.6 - .9, c[0] + math.cos(math.radians(t)) * 7.6 + .9, c[1] + math.sin(math.radians(t)) * .026 - .0035, c[1] + math.sin(math.radians(t)) * .026 + .0035, .0275, .0012, 'graphite', 1, 1, 0) for t in np.linspace(a, b, 5)] if a < 330 else None
    tole(P, 32.0, 34.0, -.388, -.322, .0275, .0012, 'graphite', 1, 4, 0)


def cape():
    """drapée depuis l'épaule gauche, derrière le col"""
    bm = bmesh.new(); G = []; n, m = 54, 26
    for i in range(n + 1):
        u = i / n; a = math.radians(66 + 236 * u); r = []
        for j in range(m + 1): v = j / m; e = .012 + .032 * v; f = e * math.sin(u * 46 + 1.6 * math.sin(v * 3)) * (.4 + .6 * v) + .012 * NZ.noise(Vector((u * 9, v * 4, 2))); x = .19 + .26 * min(1, v * 1.8) ** .6 + f; r.append(bm.verts.new(Vector((math.sin(a) * x, -math.cos(a) * (.16 + .10 * v + f), -.172 - .06 * min(1, v * 2) - .50 * v ** 1.3 + .015 * math.sin(u * 9))) * K))
        G.append(r)
    for A, B in zip(G, G[1:]):
        for j in range(m): bm.faces.new((A[j], B[j], B[j + 1], A[j + 1]))
    o = F._obj(bm, 'cape', 0, lisse=180); C_([(math.sin(a) * .20, -math.cos(a) * .172, -.170 + .012 * math.sin(a * 7)) for a in [math.radians(66 + 236 * k / 26) for k in range(27)]], .015, 'cape', 9, 3)
    for a in (66, 302): x = Vector((math.sin(math.radians(a)) * .200, -math.cos(math.radians(a)) * .178, -.172)); T_(x + Vector((0, .008, 0)), x + Vector((0, -.016, 0)), .021, 'acier', 8, .003)


def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True); matieres(); casque(); optiques(); t = module('tete', True); cape(); tronc(); c = module('corps', True); sc = bpy.context.scene
    piv = Vector((0, .02, -.17)) * K; t.data.transform(Matrix.Translation(-piv)); t.location = piv; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 75; cam.sensor_width = 36; cam.sensor_fit = 'VERTICAL'; cam.sensor_height = 30
    vers = Vector((.004, 0, -.062)) * K; co.location = Vector((.34, -1.30, -.07)) * K; co.rotation_euler = (vers - co.location).to_track_quat('-Z', 'Y').to_euler()
    def lampe(loc, e, coul, t=(.4, .4), cible=(0, 0, 0)): l = bpy.data.lights.new('l', 'AREA'); l.energy = e * K * K; l.color = coul; l.shape = 'RECTANGLE'; l.size = t[0] * K; l.size_y = t[1] * K; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = Vector(loc) * K; o.rotation_euler = (Vector(cible) * K - o.location).to_track_quat('-Z', 'Y').to_euler(); return l
    lampe((-.9, -.9, .75), 30, (1, .86, .70), (.35, .35)); lampe((.85, .55, .35), 34, (1, .36, .12), (.16, .8)); lampe((-.75, .65, .1), 20, (.42, .66, .80), (.2, .8)); lampe((.3, -1.0, -.75), 3.2, (.40, .75, .60), (.7, .3)); choc = lampe((0, -1, .3), 0, (1, .05, .02), (.6, .6))
    # fond : la cabine, floue
    bm = bmesh.new(); bmesh.ops.create_grid(bm, size=3.2 * K); f = F._obj(bm, 'graphite', 0); f.data.transform(Matrix.Rotation(math.radians(90), 4, 'X')); f.location = (0, 1.1 * K, 0); PIECES.clear(); fd = bpy.data.materials.new('fond'); fd.use_nodes = True; b = fd.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.022, .024, .026, 1); f.data.materials.clear(); f.data.materials.append(fd)
    for x, z, s, coul, e in ((-.27, .16, .035, (1, .42, .12), 5), (-.31, .06, .02, (1, .42, .12), 3), (.33, .14, .025, (.35, .8, .6), 2.5), (.36, .02, .015, (1, .42, .12), 5)): m = bpy.data.materials.new('l'); m.use_nodes = True; q = m.node_tree.nodes['Principled BSDF']; q.inputs['Emission Color'].default_value = (*coul, 1); q.inputs['Emission Strength'].default_value = e; bpy.ops.mesh.primitive_plane_add(size=s * K, location=(x * K, 1.0 * K, z * K), rotation=(math.radians(90), 0, 0)); bpy.context.object.data.materials.append(m)
    cam.dof.use_dof = True; cam.dof.focus_distance = (co.location - Vector((0, -.14, 0)) * K).length; cam.dof.aperture_fstop = .9
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.020, .022, .024, 1)
    r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = L, H; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = -.05; r.use_persistent_data = True
    return sc, t, c, choc


def poser(S_, p):
    sc, t, c, choc = S_; t.rotation_euler = Euler((p['tete'][0], p['tete'][2], p['tete'][1]), 'YXZ'); c.location = (0, 0, .004 * K * p.get('souffle', 0)); t.location.z = -.17 * K + .004 * K * p.get('souffle', 0)
    for n, v in dict(oeil=3.4 * p['oeil'], voyant=2.4 * p['voyant'], voix=.25 + 3.5 * p.get('voix', 0)).items(): MATS[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = v
    r = p.get('rouge', 0); MATS['oeil'].node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, .25 - .22 * r, .035 - .02 * r, 1); choc.energy = 30 * r * K * K


def rendre(S_, p, chemin): poser(S_, p); S_[0].render.filepath = chemin; bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    P = poses(); S_ = scene()
    if sys.argv[1] == 'essai': S_[0].render.resolution_percentage = int(os.environ.get('PC', 100)); rendre(S_, P[int(sys.argv[3]) if len(sys.argv) > 3 else 0], sys.argv[2])
    else:
        D, a, b = sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); os.makedirs(D, exist_ok=True)
        if a == 0: S_[0].render.resolution_percentage = 150; rendre(S_, P[0], f'{D}/fixe.png'); S_[0].render.resolution_percentage = 100
        for i in range(a, b): rendre(S_, P[i], f'{D}/{i:02d}.png'); print('pose', i, flush=True)
