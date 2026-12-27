"""Le pilote dans son scaphandre de bord : portrait vivant de la console, rendu avec Blender (Cycles).
   python3 pilote.py essai IMAGE [i]          une pose, pour juger
   python3 pilote.py planche DOSSIER a b      les poses a..b-1 en PNG
   python3 pilote.py coller DOSSIER           assemble assets/visages/kael-poses.webp et kael.webp
   Tête : tetes/ (visages.py). Repère : x à gauche du pilote, -y devant, z haut ; 1 = distance yeux-bouche."""
import sys, os, json, struct, math, random
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); TETES = os.path.join(ICI, 'tetes'); SORTIE = os.path.join(ICI, '..', '..', 'assets', 'visages')
L, H = 432, 540; COL = 8; CALME, PARLE, DOULEUR = 44, 12, 8
SPP = int(os.environ.get('SPP', 40)); NOM = 'kael'

lisse = lambda t, a, b: (lambda x: x * x * (3 - 2 * x))(max(0., min(1., (t - a) / (b - a))))


def poses():
    P = []
    for i in range(CALME):                                    # une boucle : la carte, retour, les écrans du bas
        t = i / CALME; g = lisse(t, .10, .16) - lisse(t, .34, .41); bas = lisse(t, .60, .65) - lisse(t, .84, .90); s = math.sin(t * math.tau * 2)
        cil = {3: .95, 4: .5, 16: .95, 17: .45, 26: .4, 27: .98, 28: .45, 38: .9, 39: .4}.get(i, 0)
        P.append(dict(regardX=.16 - .50 * g + .10 * bas, regardY=.25 * bas, teteY=-.26 * g + .10 * bas, teteX=.07 * bas + s * .012, teteZ=.04 * g + .012 * math.sin(t * math.tau), souffle=s, paupieres=cil + .12 * bas, sourcilsBas=.22 + .25 * bas, serre=.35 * g, plisse=.05 + .15 * bas))
    V = [(.10, 0, .3), (.55, .1, .4), (.30, .75, 0), (.65, 0, .25), (.12, .3, .1), (.40, .65, 0), (.45, 0, .8), (.18, 0, .2), (.60, .2, .2), (.25, .8, 0), (.35, 0, .6), (.08, .1, .1)]
    for i, (b, l, g) in enumerate(V): u = i / PARLE * math.tau; P.append(dict(bouche=b, levres=l, large=g, sourcilsBas=.45 + .3 * math.sin(u), sourcilsHaut=max(0, -.5 * math.sin(u)), teteX=.03 + .03 * math.sin(u * 2), teteY=.06 * math.sin(u), teteZ=.02 * math.cos(u), regardX=.18, paupieres=.95 if i == 6 else 0, plisse=.06))
    for i in range(DOULEUR): f = [.7, 1, .95, .8, .6, .4, .22, .1][i]; P.append(dict(grimace=f, plisse=f, sourcilsBas=.5 + .5 * f, large=.8 * f, bouche=.35 * f, teteY=-.32 * f, teteZ=.14 * f, teteX=.10 * f, paupieres=.55 * f, alerte=f))
    return P


def lire(nom):
    b = open(f'{TETES}/{nom}.bin', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; m = json.loads(b[4:4 + n]); return m, {k: np.frombuffer(b, t, q, 4 + n + d) for k, (t, d, q) in m['blocs'].items()}


if sys.argv[1] == 'coller':
    from PIL import Image
    D = sys.argv[2]; n = CALME + PARLE + DOULEUR; o = Image.new('RGB', (L * COL, H * math.ceil(n / COL)))
    for i in range(n): o.paste(Image.open(f'{D}/{i:02d}.png').convert('RGB'), (i % COL * L, i // COL * H))
    o.save(f'{SORTIE}/{NOM}-poses.webp', quality=82, method=6); print(os.path.getsize(f'{SORTIE}/{NOM}-poses.webp') // 1024, 'Ko')
    if os.path.exists(f'{D}/fixe.png'): Image.open(f'{D}/fixe.png').convert('RGB').save(f'{SORTIE}/{NOM}.webp', quality=90, method=6)
    sys.exit()

sys.path.insert(0, os.path.join(ICI, '..', '..', 'art', 'blender', 'decor'))
import bpy, bmesh
from mathutils import Matrix, Vector, Euler, noise as NZ
R = random.Random(12)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene


# ---------------------------------------------------------------- matières
def mat(nom, f=None, **k):
    m = bpy.data.materials.new(nom); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v if not isinstance(v, tuple) else (*v, 1)
    if f: f(nt, b)
    return m


def nd(nt, t, **k):
    n = nt.nodes.new(t)
    for a, v in k.items(): setattr(n, a, v)
    return n


def melange(nt, f, a, b):
    m = nd(nt, 'ShaderNodeMix', data_type='RGBA'); nt.links.new(f, m.inputs[0])
    for s, v in ((6, a), (7, b)):
        if isinstance(v, tuple): m.inputs[s].default_value = (*v, 1)
        else: nt.links.new(v, m.inputs[s])
    return m.outputs[2]


def rampe(nt, e, a, b):
    m = nd(nt, 'ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); nt.links.new(e, m.inputs[0]); m.inputs[1].default_value = a; m.inputs[2].default_value = b; return m.outputs[0]


def bruit(nt, ech, det=5, rug=.6, etire=None):
    n = nd(nt, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = ech; n.inputs['Detail'].default_value = det; n.inputs['Roughness'].default_value = rug; co = nd(nt, 'ShaderNodeTexCoord').outputs['Object']
    if etire: mp = nd(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = etire; nt.links.new(co, mp.inputs[0]); co = mp.outputs[0]
    nt.links.new(co, n.inputs['Vector']); return n.outputs['Fac'] if 'Fac' in n.outputs else n.outputs[0]


def op(nt, o, a, b):
    m = nd(nt, 'ShaderNodeMath', operation=o)
    for i, v in enumerate((a, b)):
        if isinstance(v, (int, float)): m.inputs[i].default_value = v
        else: nt.links.new(v, m.inputs[i])
    return m.outputs[0]


def peinture(col, usure=.5):
    """peinture mate écaillée : arêtes à nu, coulures, crasse dans les creux"""
    def f(nt, b):
        bv = nd(nt, 'ShaderNodeBevel', samples=3); bv.inputs[0].default_value = .035; g = nd(nt, 'ShaderNodeNewGeometry'); d = nd(nt, 'ShaderNodeVectorMath', operation='DOT_PRODUCT'); nt.links.new(bv.outputs[0], d.inputs[0]); nt.links.new(g.outputs['Normal'], d.inputs[1])
        arete = op(nt, 'MULTIPLY', op(nt, 'SUBTRACT', 1., d.outputs['Value']), 9.); n1, n2 = bruit(nt, 5, 8, .72), bruit(nt, 1.4, 5, .6); nu = rampe(nt, op(nt, 'ADD', arete, op(nt, 'MULTIPLY', n1, 1.)), .86 - usure * .22, .90 - usure * .22)
        appret = rampe(nt, op(nt, 'ADD', arete, op(nt, 'MULTIPLY', n1, 1.)), .80 - usure * .22, .84 - usure * .22)
        c = melange(nt, rampe(nt, n2, .42, .68), col, tuple(x * .55 for x in col)); c = melange(nt, appret, c, (.10, .045, .025)); c = melange(nt, nu, c, (.34, .33, .31)); cr = rampe(nt, bruit(nt, 2.2, 6, .7, (3, 3, .5)), .5, .75)
        ao = nd(nt, 'ShaderNodeAmbientOcclusion', samples=3); ao.inputs['Distance'].default_value = .35; c = melange(nt, op(nt, 'MULTIPLY', cr, .5), c, (.03, .024, .018)); c = melange(nt, rampe(nt, ao.outputs['AO'], .85, .35), c, (.018, .014, .011)); nt.links.new(c, b.inputs['Base Color'])
        nt.links.new(op(nt, 'MULTIPLY', nu, .9), b.inputs['Metallic']); nt.links.new(op(nt, 'ADD', .36, op(nt, 'MULTIPLY', n2, .3)), b.inputs['Roughness']); bp = nd(nt, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .012; bp.inputs['Strength'].default_value = .5; nt.links.new(op(nt, 'SUBTRACT', op(nt, 'MULTIPLY', bruit(nt, 40, 3), .35), nu), bp.inputs['Height']); nt.links.new(bv.outputs[0], bp.inputs['Normal']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    return f


def lum(nom, c, f): return mat(nom, Emission_Color=c, Emission_Strength=f, Base_Color=(0, 0, 0))


M = dict(coque=mat('coque', peinture((.42, .37, .27))), orange=mat('orange', peinture((.52, .15, .025), .65)), fonce=mat('fonce', peinture((.055, .058, .056), .5)), acier=mat('acier', peinture((.20, .20, .19), 1.)),
         joint=mat('joint', Base_Color=(.012, .012, .012), Roughness=.55), mousse=mat('mousse', lambda nt, b: None, Base_Color=(.035, .030, .026), Roughness=.95),
         verre=mat('verre', Base_Color=(1, .86, .6), Roughness=.03, Transmission_Weight=1., IOR=1.08, Coat_Weight=1.), blanc=lum('blanc', (1, .93, .82), 14), ambre=lum('ambre', (1, .42, .08), 10), vert=lum('vert', (.35, 1, .55), 5), rouge=lum('rouge', (1, .08, .03), 8))


def obj(bm, m, pan=0., seg=2, lisse_=38, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('m', me); sc.collection.objects.link(o); me.materials.append(M[m] if isinstance(m, str) else m)
    if pan: b = o.modifiers.new('b', 'BEVEL'); b.width = pan; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(30)
    for p in me.polygons: p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(lisse_))
    if parent: o.parent = parent
    return o


def boite(p, d, m, r=(0, 0, 0), pan=.03, parent=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=d, verts=bm.verts); o = obj(bm, m, pan, parent=parent); o.location = p; o.rotation_euler = [math.radians(a) for a in r]; return o


def cyl(a, b, r, m, r2=None, n=28, pan=.02, parent=None):
    a, b = Vector(a), Vector(b); bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=n, radius1=r, radius2=r2 or r, depth=(b - a).length, cap_ends=True); o = obj(bm, m, pan, parent=parent); o.location = (a + b) / 2; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (b - a).to_track_quat('Z', 'Y'); return o


def tuyau(P, r, m, parent=None, anneaux=0):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; s = c.splines.new('NURBS'); s.points.add(len(P) - 1); s.use_endpoint_u = True; s.order_u = 4; s.resolution_u = 16
    for q, p in zip(s.points, P): q.co = (*p, 1)
    o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); c.materials.append(M[m]); o.parent = parent
    if anneaux:                                               # gaine annelée
        V = [Vector(p) for p in P]
        for k in range(anneaux):
            t = (k + .5) / anneaux * (len(V) - 1); i = min(int(t), len(V) - 2); u = t - i; a = V[max(0, i - 1)]; b_, c_ = V[i], V[i + 1]; d = V[min(len(V) - 1, i + 2)]; p = b_.lerp(c_, u)
    return o


def tour(prof, m, a0=0, a1=360, n=96, pan=.0, ecr=(1, 1), parent=None, centre=(0, 1.05, 0)):
    """profil (rayon, hauteur) tourné ; 0 = devant, sens vers +x"""
    ferme = a1 - a0 >= 359.9; bm = bmesh.new(); G = []
    for i in range(n if ferme else n + 1):
        t = math.radians(a0 + (a1 - a0) * i / n); G.append([bm.verts.new((r * math.sin(t) * ecr[0] + centre[0], -r * math.cos(t) * ecr[1] + centre[1], z + centre[2])) for r, z in prof])
    k = len(prof)
    for i in range(len(G) if ferme else len(G) - 1):
        A, B = G[i], G[(i + 1) % len(G)]
        for j in range(k): bm.faces.new((A[j], B[j], B[(j + 1) % k], A[(j + 1) % k]))
    if not ferme: bm.faces.new(G[0][::-1]); bm.faces.new(G[-1])
    return obj(bm, m, pan, parent=parent)


# ---------------------------------------------------------------- la tête
def tete(pivot):
    mt, T = lire('tete'); mp, P = lire(NOM); k = 1 / mp['unite']; E = np.array([0, mp['yeux']['G'][1], mp['yeux']['G'][2]]); nv = len(P['sommets']) // 3
    base = (P['sommets'].reshape(-1, 3) * mp['echelle'] + np.array(mp['centre']) - E) * k; F = T['faces'].reshape(-1, 4); FU = T['facesUv'].reshape(-1, 4); uv = T['uv'].reshape(-1, 2) / 65535
    bl = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1); me = bpy.data.meshes.new('tete'); me.from_pydata(bl(base).tolist(), [], F.tolist()); lay = me.uv_layers.new(name='uv'); lay.data.foreach_set('uv', uv[FU.reshape(-1)].reshape(-1).astype(np.float32)); me.polygons.foreach_set('material_index', T['genre'].astype(np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool))

    def peau(nt, b):
        im = lambda f, cs: (lambda n: (setattr(n, 'image', bpy.data.images.load(f'{TETES}/{NOM}-{f}.jpg')), setattr(n.image.colorspace_settings, 'name', cs), n.outputs[0])[2])(nd(nt, 'ShaderNodeTexImage', interpolation='Cubic'))
        c = im('peau', 'sRGB'); hs = nd(nt, 'ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = 1.12; hs.inputs['Value'].default_value = .82; nt.links.new(c, hs.inputs['Color']); c = hs.outputs[0]; r = im('relief', 'Non-Color')
        c = melange(nt, op(nt, 'MULTIPLY', rampe(nt, bruit(nt, 1.6, 7, .7), .50, .72), .45), c, (.055, .032, .022)); nt.links.new(c, b.inputs['Base Color'])      # suie et cambouis
        bp = nd(nt, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .035; bp.inputs['Strength'].default_value = .85; nt.links.new(op(nt, 'ADD', r, op(nt, 'MULTIPLY', bruit(nt, 55, 3, .5), .10)), bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
        nt.links.new(op(nt, 'ADD', .34, op(nt, 'MULTIPLY', bruit(nt, 9, 4), .26)), b.inputs['Roughness'])
    p = mat('peau', peau, Subsurface_Weight=.22, Subsurface_Scale=.10, Specular_IOR_Level=.45, Coat_Weight=.06, Coat_Roughness=.25); p.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (1, .32, .14)
    dents = mat('dents', Base_Color=(.42, .34, .23), Roughness=.25); 
    for m in (p, dents, dents, mat('langue', Base_Color=(.20, .05, .04), Roughness=.35), mat('cils', Base_Color=(.012, .009, .007), Roughness=.6)): me.materials.append(m)
    o = bpy.data.objects.new('tete', me); sc.collection.objects.link(o); o.parent = pivot; o.matrix_parent_inverse = Matrix.Translation(-pivot.location)

    def oeil(nt, b):
        co = nd(nt, 'ShaderNodeTexCoord').outputs['Object']; n = nd(nt, 'ShaderNodeVectorMath', operation='NORMALIZE'); nt.links.new(co, n.inputs[0]); s = nd(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(n.outputs[0], s.inputs[0]); an = op(nt, 'ARCCOSINE', op(nt, 'MULTIPLY', s.outputs[1], -1.), 0)
        w = op(nt, 'ARCTAN2', s.outputs[0], s.outputs[2]); cx = nd(nt, 'ShaderNodeCombineXYZ'); nt.links.new(op(nt, 'MULTIPLY', w, 7.), cx.inputs[0]); nt.links.new(op(nt, 'MULTIPLY', an, 1.5), cx.inputs[1]); fi = nd(nt, 'ShaderNodeTexNoise'); fi.inputs['Scale'].default_value = 3.; fi.inputs['Detail'].default_value = 4; nt.links.new(cx.outputs[0], fi.inputs['Vector']); I = [(x / 255) ** 2.2 for x in mp['iris']]
        iris = melange(nt, rampe(nt, fi.outputs[0], .35, .68), tuple(x * .35 for x in I), tuple(min(1, x * 1.5) for x in I)); iris = melange(nt, rampe(nt, an, .30, .17), iris, tuple(a * b_ for a, b_ in zip(I, (1.5, 1.1, .7)))); iris = melange(nt, rampe(nt, an, .40, .475), iris, (.01, .012, .014)); iris = melange(nt, rampe(nt, an, .185, .165), iris, (.001, .001, .001))
        blanc = melange(nt, rampe(nt, an, .55, 1.25), (.52, .44, .38), (.34, .10, .07)); v = rampe(nt, bruit(nt, 9, 6, .75), .60, .64); blanc = melange(nt, op(nt, 'MULTIPLY', v, op(nt, 'MULTIPLY', rampe(nt, an, .5, .9), .5)), blanc, (.30, .03, .02)); nt.links.new(melange(nt, rampe(nt, an, .47, .52), iris, blanc), b.inputs['Base Color'])
    mo = mat('oeil', oeil, Roughness=.18, Coat_Weight=1., Coat_Roughness=.015, Subsurface_Weight=.05, Subsurface_Scale=.03); yeux = []
    for c in 'GD':
        x, y, z, r = mp['yeux'][c]; bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=r * k * .985); q = obj(bm, mo); q.parent = pivot; q.matrix_parent_inverse = Matrix.Translation(-pivot.location); q.location = ((x - E[0]) * k, -(z - E[2]) * k, (y - E[1]) * k); yeux.append(q)

    # poils : racines semées sur la peau, elles suivent les expressions
    masq = P['masques'].reshape(-1, 4) / 255.; peau_f = F[T['genre'] == 0]; rg = np.random.default_rng(7); C = bl(base); A_ = np.linalg.norm(np.cross(C[peau_f[:, 2]] - C[peau_f[:, 0]], C[peau_f[:, 3]] - C[peau_f[:, 1]]), axis=1); G = []
    for ch, n, lg, ep, dcol in ((1, 17000, .060, .0038, 0), (2, 1900, .115, .0040, 1)):   # barbe de trois jours, sourcils
        w = masq[peau_f, ch].mean(1); w = np.where(w > .04, w, 0) * A_; f = rg.choice(len(peau_f), n, p=w / w.sum()); u, v = rg.random(n), rg.random(n); G.append((ch, peau_f[f], np.stack([(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], 1), lg * rg.uniform(.5, 1.25, n), ep * rg.uniform(.7, 1.3, n), rg.normal(0, 1, (n, 3))))
    N = sum(len(g[1]) for g in G); cu = bpy.data.hair_curves.new('poils'); cu.add_curves([4] * N); oc = bpy.data.objects.new('poils', cu); sc.collection.objects.link(oc); oc.parent = pivot; oc.matrix_parent_inverse = Matrix.Translation(-pivot.location); ra = cu.attributes.new('radius', 'FLOAT', 'POINT'); ra.data.foreach_set('value', np.concatenate([np.repeat(g[4], 4) * np.tile([1, .9, .6, .12], len(g[1])) for g in G]).astype(np.float32))

    def poil(nt, b):
        i = nd(nt, 'ShaderNodeHairInfo') if hasattr(bpy.types, 'ShaderNodeHairInfo') else nd(nt, 'ShaderNodeHairInfo'); nt.links.new(melange(nt, rampe(nt, i.outputs['Random'], .90, .95), melange(nt, i.outputs['Random'], (.022, .014, .009), (.075, .045, .026)), (.20, .18, .155)), b.inputs['Base Color'])
    cu.materials.append(mat('poil', poil, Roughness=.45)); ex = [(n, e * k, T['i_' + n].astype(int), T['d_' + n].reshape(-1, 3).astype(float)) for n, e in mt['expressions'].items()]

    # la cagoule de bord : serrée sur le crâne, une couture, l'écouteur dessous
    bord = np.where(C[:, 1] < .70, .86 - .62 * np.maximum(0, C[:, 1] - .05) ** 1.5, -9.) + .05 * np.abs(C[:, 0]); nn0 = np.empty(len(C) * 3, np.float32); me.vertex_normals.foreach_get('vector', nn0); nn0 = nn0.reshape(-1, 3); dans = (C[:, 2] > bord) & (C[:, 2] > -1.9); fk = [f for f, ge in zip(F, T['genre']) if ge == 0 and dans[f].all()]; ids = sorted({int(v) for f in fk for v in f}); ix = {v: i for i, v in enumerate(ids)}
    mc = bpy.data.meshes.new('cagoule'); mc.from_pydata([tuple(C[v] + nn0[v] * .035) for v in ids], [], [[ix[int(v)] for v in f] for f in fk]); oc2 = bpy.data.objects.new('cagoule', mc); sc.collection.objects.link(oc2); oc2.parent = pivot; oc2.matrix_parent_inverse = Matrix.Translation(-pivot.location); mc.polygons.foreach_set('use_smooth', np.ones(len(fk), bool))

    def toile(nt, b):
        t = nd(nt, 'ShaderNodeTexWave', bands_direction='Z'); t.inputs['Scale'].default_value = 9; t.inputs['Distortion'].default_value = 1.5; n = bruit(nt, 3, 6, .7); nt.links.new(melange(nt, rampe(nt, n, .4, .7), (.060, .055, .042), (.022, .019, .015)), b.inputs['Base Color']); bp = nd(nt, 'ShaderNodeBump'); bp.inputs['Distance'].default_value = .02; bp.inputs['Strength'].default_value = .7; nt.links.new(op(nt, 'ADD', op(nt, 'MULTIPLY', t.outputs[0], .08), n), bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    mc.materials.append(mat('toile', toile, Roughness=.92, Sheen_Weight=.3)); lp = oc2.modifiers.new('l', 'SMOOTH'); lp.iterations = 20; lp.factor = .6; so = oc2.modifiers.new('s', 'SOLIDIFY'); so.thickness = .07; so.offset = 1; bv = oc2.modifiers.new('b', 'BEVEL'); bv.width = .025; bv.segments = 3; bv.limit_method = 'ANGLE'; bv.angle_limit = 1.
    for s in (-1, 1): q = cyl((s * 1.14, 1.12, -.05), (s * 1.34, 1.12, -.05), .40, 'fonce', .34, pan=.05); q.parent = pivot; q.matrix_parent_inverse = Matrix.Translation(-pivot.location)

    def poser(e):
        p = base.copy(); q = dict(e); ry = e.get('regardY', 0); q['paupiereG'] = q['paupiereD'] = min(1, e.get('paupieres', 0) + max(0, ry) * .5)
        for n, s, i, d in ex:
            if q.get(n): p[i] += d * (q[n] * s)
        B = bl(p); me.vertices.foreach_set('co', B.reshape(-1).astype(np.float32)); me.update(); nn = np.empty(len(B) * 3, np.float32); me.vertex_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3); X = []
        for ch, f, w, lg, ep, al in G:
            o_ = (B[f] * w[..., None]).sum(1); n_ = (nn[f] * w[..., None]).sum(1); n_ /= np.linalg.norm(n_, axis=1, keepdims=True); s = np.sign(o_[:, :1])
            d = np.tile([0., -.10, -1.], (len(f), 1)) if ch == 1 else np.concatenate([s * 1., np.zeros_like(s) - .1, np.where(np.abs(o_[:, :1]) < .42, .55, .05)], 1)
            d = d + al * (.32 if ch == 1 else .10); d -= n_ * (d * n_).sum(1, keepdims=True); d /= np.linalg.norm(d, axis=1, keepdims=True); lv = .45 if ch == 1 else .16; d = d + n_ * lv; d /= np.linalg.norm(d, axis=1, keepdims=True); l = lg[:, None]
            X.append(np.stack([o_ - n_ * .006, o_ + d * l * .35, o_ + (d - n_ * .10) * l * .7, o_ + (d - n_ * .28) * l], 1))
        cu.attributes['position'].data.foreach_set('vector', np.concatenate(X).reshape(-1).astype(np.float32)); cu.update_tag()
        for y in yeux: y.rotation_euler = (ry, 0, e.get('regardX', 0))
    return poser


# ---------------------------------------------------------------- le casque et le scaphandre
def casque(g):
    C = Vector((0, 1.0, .30)); rx, ry, rz = 1.86, 2.10, 2.0
    ouvre = lambda t: (lambda c, s: (abs(c / 57) ** 3.2 + abs(s / (43 if s > 0 else 62)) ** 3.2) ** (-1 / 3.2))(math.cos(t), math.sin(t))   # bord de l'ouverture, en degrés
    pt = lambda t, a, e=0.: C + Vector((math.sin(math.radians(a)) * math.cos(t) * (rx + e), -math.cos(math.radians(a)) * (ry + e), math.sin(math.radians(a)) * math.sin(t) * (rz + e)))

    def anneau(prof, m, t0=0, t1=360, n=120, pan=0.):
        """bande qui fait le tour de l'ouverture : prof = [(part vers l'arrière 0-1, épaisseur)]"""
        ferme = t1 - t0 > 359; bm = bmesh.new(); G = []
        for i in range(n if ferme else n + 1):
            t = math.radians(t0 + (t1 - t0) * i / n); a = ouvre(t); G.append([bm.verts.new(pt(t, a + (150 - a) * u if u >= 0 else a + u * 60, e)) for u, e in prof])
        k = len(prof)
        for i in range(len(G) if ferme else n):
            A, B = G[i], G[(i + 1) % len(G)]
            for j in range(k): bm.faces.new((A[j], B[j], B[(j + 1) % k], A[(j + 1) % k]))
        if not ferme: bm.faces.new(G[0][::-1]); bm.faces.new(G[-1])
        return obj(bm, m, pan, parent=g)
    anneau([(0, 0), (.0, .10), (.05, .13), (.18, .13), (.2, .09), (.5, .09), (.75, .09), (1, .09), (1, -.05), (.6, -.08), (.3, -.08), (.05, -.08)], 'coque')            # calotte
    anneau([(-.01, -.10), (-.03, .02), (-.02, .16), (.03, .20), (.07, .19), (.08, .10), (.05, -.10)], 'fonce')                                                               # cadre de la baie
    anneau([(.02, -.09), (.03, -.24), (.12, -.30), (.30, -.32), (.55, -.28), (.55, -.10)], 'mousse')                                                                            # capiton
    anneau([(-.028, .02), (-.035, .07), (-.015, .10), (-.005, .05)], 'joint')
    anneau([(.22, .09), (.22, .17), (.24, .19), (.42, .19), (.44, .17), (.44, .09)], 'orange', 38, 142, 50); anneau([(.50, .08), (.51, .15), (.82, .15), (.84, .08)], 'fonce', 60, 120, 30)   # crête peinte
    for t0, t1 in ((-28, 26), (154, 208)): anneau([(.18, .09), (.18, .22), (.21, .26), (.44, .26), (.47, .2), (.47, .09)], 'coque', t0, t1, 26)                         # joues
    for i in range(18): t = math.radians(i * 20 + 10); a = ouvre(t); p, q = pt(t, a + 3, .17), pt(t, a + 3, .235); cyl(p, q, .038, 'acier', n=6, pan=.008, parent=g)
    # la visière relevée, sur ses deux pivots
    bm = bmesh.new(); n, m_ = 40, 9; W = []
    for e in (.30, .24): W.append([[bm.verts.new(C + Vector((math.sin(a) * math.cos(b) * (rx + e), -math.cos(a) * math.cos(b) * (ry + e), math.sin(b) * (rz + e + .04)))) for a in [math.radians(-66 + 132 * i / n) for i in range(n + 1)]] for b in [math.radians(47 + 30 * j / m_) for j in range(m_ + 1)]])
    for k, G in enumerate(W):
        for j in range(m_):
            for i in range(n): f = (G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]); bm.faces.new(f if not k else f[::-1])
    A, B = W
    for j in range(m_):
        for i in (0, n): bm.faces.new((A[j][i], A[j + 1][i], B[j + 1][i], B[j][i]))
    for i in range(n):
        for j in (0, m_): bm.faces.new((A[j][i], A[j][i + 1], B[j][i + 1], B[j][i]))
    obj(bm, 'verre', parent=g)
    for u, v, mm in ((46, 48.5, 'fonce'), (74, 78, 'fonce')):
        bm = bmesh.new(); G = [[bm.verts.new(C + Vector((math.sin(a) * math.cos(b) * (rx + e), -math.cos(a) * math.cos(b) * (ry + e), math.sin(b) * (rz + e + .04)))) for b, e in ((math.radians(u), .21), (math.radians(u), .35), (math.radians(v), .35), (math.radians(v), .21))] for a in [math.radians(-68 + 136 * i / 50) for i in range(51)]]
        for X, Y in zip(G, G[1:]): [bm.faces.new((X[j], Y[j], Y[(j + 1) % 4], X[(j + 1) % 4])) for j in range(4)]
        bm.faces.new(G[0][::-1]); bm.faces.new(G[-1]); obj(bm, mm, .02, parent=g)
    for s in (-1, 1):
        cyl((s * 1.86, .55, .52), (s * 2.24, .55, .52), .36, 'fonce', .32, parent=g); cyl((s * 2.2, .55, .52), (s * 2.32, .55, .52), .22, 'acier', .20, n=8, parent=g); boite((s * 2.02, .40, 1.05), (.12, .22, 1.0), 'orange', (0, s * -14, 0), .03, g)
        boite((s * 1.98, .95, -.42), (.34, .85, .62), 'fonce', (0, s * 6, s * 4), .07, g); [boite((s * 2.17, .70 + i * .17, -.42), (.05, .07, .42), 'joint', (0, s * 6, s * 4), .015, g) for i in range(4)]   # épurateurs
        tuyau([(s * 1.95, .62, -.62), (s * 2.02, .30, -1.05), (s * 1.80, -.25, -1.70), (s * 1.35, -.60, -2.35), (s * 1.2, -.6, -3.0)], .15, 'joint', g)
        # lampe de bord, dans le cadre : elle éclaire le visage
        t = math.radians(28 if s > 0 else 152); a = ouvre(t); p = pt(t, a + 1.5, .02); o = boite(p, (.10, .20, .42), 'fonce', (0, s * 8, 0), .02, g); o = boite(p + Vector((-s * .052, -.06, 0)), (.02, .09, .30), 'blanc', (0, s * 8, 0), .008, g)
    # projecteur et capteur de tempe, dissymétriques
    boite((1.62, -.10, 1.72), (.52, .62, .42), 'fonce', (14, 26, 0), .05, g); cyl((1.55, -.36, 1.66), (1.52, -.56, 1.62), .17, 'acier', .19, parent=g); cyl((1.525, -.53, 1.625), (1.518, -.575, 1.615), .13, 'blanc', parent=g)
    cyl((-1.55, .30, 1.62), (-1.95, .42, 2.75), .035, 'acier', .018, n=8, parent=g); boite((-1.52, .2, 1.62), (.30, .42, .26), 'orange', (0, -30, 0), .04, g)
    # micro
    tuyau([(1.62, .1, -.85), (1.42, -.45, -1.15), (1.0, -.62, -1.28), (.62, -.60, -1.24)], .038, 'acier', g); cyl((.66, -.60, -1.245), (.44, -.55, -1.21), .085, 'joint', .07, parent=g)


def scaphandre(g):
    c = (0, 1.05, 0)
    tour([(1.5, -2.9), (1.62, -1.95), (1.80, -1.62), (1.98, -1.62), (2.05, -1.75), (2.0, -2.2), (1.9, -2.9)], 'joint', parent=g)
    tour([(1.9, -2.75), (1.98, -2.0), (2.10, -1.86), (2.34, -1.88), (2.46, -2.02), (2.48, -2.45), (2.40, -2.80)], 'acier', parent=g); tour([(2.3, -3.1), (2.42, -2.62), (2.78, -2.42), (2.98, -2.52), (3.0, -2.9), (2.9, -3.3)], 'coque', 26, 334, parent=g)
    for i in range(16): a = math.radians(i * 22.5 + 11); boite((2.42 * math.sin(a), 1.05 - 2.42 * math.cos(a), -2.12), (.34, .20, .20), 'fonce', (0, 0, math.degrees(a)), .03, g)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=24, radius=1); o = obj(bm, 'fonce', parent=g); o.scale = (3.1, 1.9, 2.4); o.location = (0, 1.2, -5.0)                                         # poitrine
    for s in (-1, 1):
        for i, (r, dz, mm) in enumerate(((1.95, 0, 'fonce'), (1.80, .20, 'coque'), (1.42, .46, 'orange' if s > 0 else 'coque'))):   # épaulière à trois tôles
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=44, v_segments=22, radius=1); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < .12], context='VERTS'); q = obj(bm, mm, parent=g); q.scale = (r, r * 1.04, r * .95); q.location = (s * 3.72, 1.0, -4.25 + dz); q.rotation_euler = (0, s * .42, 0); so = q.modifiers.new('s', 'SOLIDIFY'); so.thickness = .09; so.offset = -1; b = q.modifiers.new('b', 'BEVEL'); b.width = .02; b.segments = 2; b.limit_method = 'ANGLE'
        for i in range(5): a = -.9 + i * .45; p = Vector((s * 3.72 + math.sin(a) * 1.45, 1.0 - math.cos(a) * 1.45, -3.18)); boite(p, (.12, .12, .12), 'acier', (40, 0, math.degrees(a)), .03, g)
        tuyau([(s * 1.2, -.85, -2.75), (s * 1.5, -1.25, -3.2), (s * 1.45, -1.3, -4.0), (s * 1.3, -1.0, -4.8)], .17, 'joint', g); boite((s * 1.22, -.95, -2.62), (.5, .4, .3), 'acier', (-20, 0, s * 26), .05, g)
        boite((s * .98, -.72, -3.55), (1.0, .4, 1.1), 'coque', (-14, 0, s * 18), .09, g); boite((s * .98, -.94, -3.42), (.62, .10, .14), 'orange', (-14, 0, s * 18), .02, g)
    boite((0, -.95, -2.72), (.95, .55, .55), 'fonce', (-16, 0, 0), .08, g); [cyl((-.27 + i * .18, -1.20, -2.66), (-.27 + i * .18, -1.27, -2.68), .05, m, n=14, pan=.008, parent=g) for i, m in enumerate(('vert', 'vert', 'ambre', 'rouge'))]
    boite((0, -.95, -3.6), (.5, .3, 1.0), 'fonce', (-10, 0, 0), .06, g)


def decor():
    """le poste de pilotage, flou : cloison, écrans, tuyaux"""
    boite((0, 15, 0), (40, .5, 30), 'fonce', pan=0)
    for i in range(9): boite((-9 + i * 2.3, 13.5, R.uniform(-1, 1)), (.5, .8, 24), 'fonce' if i % 3 else 'coque', pan=.1)
    for i in range(26): boite((R.uniform(-9, 9), 12.8, R.uniform(-5, 6)), (R.uniform(.15, .7), .1, R.uniform(.1, .35)), R.choice(('ambre', 'ambre', 'vert', 'blanc')), pan=0)
    boite((-5.2, 12, 1.6), (4.2, .2, 2.6), lum('ecran', (.10, .45, .62), 1.3), pan=0); boite((6.5, 12, 3.0), (2.0, .2, 1.4), lum('ecran2', (1, .45, .12), 1.2), pan=0)


def lampe(p, e, c, t, vers=(0, 0, -.3)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.color = c; l.size = t; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = p; o.rotation_euler = (Vector(vers) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); return l


def vide(p): o = bpy.data.objects.new('v', None); sc.collection.objects.link(o); o.location = p; return o


piv = vide((0, 1.05, -1.75)); cas = vide((0, 1.05, -1.75)); bus = vide((0, 0, 0))
poser = tete(piv); gc = vide((0, 0, 0)); gc.parent = cas; gc.matrix_parent_inverse = Matrix.Translation((0, -1.05, 1.75)); casque(gc); scaphandre(bus); decor()
lampe((4.6, -6.5, 2.6), 640, (1, .82, .62), 1.8); lampe((-6.5, -1.0, 2.2), 900, (.36, .62, 1.), 1.8); lampe((6.0, 5.5, 3.5), 1100, (1, .42, .14), 2.4, (0, 1, .5)); lampe((-1.5, -5.5, -5.5), 130, (.45, 1, .72), 3.); alerte = lampe((-4.5, -4, 4), 0, (1, .06, .03), 2)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.012, .014, .016, 1)
cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam; cam.location = (3.3, -10.9, .35); cam.rotation_euler = (Vector((.10, .35, -.30)) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(25); cd.dof.use_dof = True; cd.dof.focus_distance = (cam.location - Vector((.3, -.2, 0))).length; cd.dof.aperture_fstop = .10
r = sc.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = L, H; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; sc.cycles.max_bounces = 5; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False; sc.cycles.sample_clamp_indirect = 4; r.use_persistent_data = True; sc.cycles.seed = 3
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = float(os.environ.get('EXPO', .35))


def tirer(e, chemin):
    poser(e); s = e.get('souffle', 0); tx, ty, tz = (e.get(k, 0) for k in ('teteX', 'teteY', 'teteZ')); piv.rotation_euler = (tx, -tz, ty); piv.location.z = -1.75 + s * .02; cas.rotation_euler = (tx * .5, -tz * .5, ty * .5); cas.location.z = -1.75 + s * .025; bus.location.z = s * .035; alerte.energy = 1500 * e.get('alerte', 0); r.filepath = chemin; bpy.ops.render.render(write_still=True)


P = poses()
if sys.argv[1] == 'essai': k = float(os.environ.get('ECH', 1)); r.resolution_x, r.resolution_y = int(L * k), int(H * k); tirer(P[int(sys.argv[3]) if len(sys.argv) > 3 else 1], sys.argv[2])
else:
    D = sys.argv[2]; os.makedirs(D, exist_ok=True)
    for i in range(int(sys.argv[3]), int(sys.argv[4])):
        if not os.path.exists(f'{D}/{i:02d}.png'): tirer(P[i], f'{D}/{i:02d}.png')
    if int(sys.argv[3]) == 0: r.resolution_x, r.resolution_y = 672, 840; tirer(P[1], f'{D}/fixe.png')
