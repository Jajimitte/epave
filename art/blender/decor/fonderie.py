"""Outils du décor « fonderie » : tôle épaisse à pans coupés, peinture écaillée, pochoirs.

Repère d'un module : X = largeur, Z = haut, l'intérieur de la pièce est vers -Y
(donc vers +Z dans three.js). Chaque module est un seul objet, origine au sol.

Cuisson sur le modèle lui-même (pas de version haute à projeter) : la géométrie porte les
vrais pans coupés, les matières ajoutent l'usure. Trois textures par planche :
couleur, ORM (ombre de contact, rugosité, métal) et relief (normal map).
"""
import bpy, bmesh, math, os, random
import numpy as np
ECH_OMBRE = int(os.environ.get('OMBRE', 16))   # rayons par point pour les creux
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFont

ICI = os.path.dirname(os.path.abspath(__file__))
MATS = {}
POUSSIERE = 1.       # 0 : objets tenus en main, sans poussière
PIECES = []          # morceaux du module en cours


def vider():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear(); PIECES.clear()


# ---------------------------------------------------------------- formes
def _obj(bm, mat, pan, seg=1, angle=28, lisse=32):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o)
    if pan > 0:
        b = o.modifiers.new('b', 'BEVEL'); b.width = pan; b.segments = seg
        b.limit_method = 'ANGLE'; b.angle_limit = math.radians(angle); b.use_clamp_overlap = True
        dg = bpy.context.evaluated_depsgraph_get()
        me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me2
    bm = bmesh.new(); bm.from_mesh(o.data)
    for f in bm.faces: f.smooth = True
    for e in bm.edges:
        e.smooth = len(e.link_faces) == 2 and e.calc_face_angle(0) < math.radians(lisse)
    bm.to_mesh(o.data); bm.free()
    o.data.materials.clear(); o.data.materials.append(MATS[mat])
    PIECES.append(o)
    return o


def _prisme(pts3a, pts3b, mat, pan, **k):
    bm = bmesh.new()
    a = [bm.verts.new(p) for p in pts3a]; b = [bm.verts.new(p) for p in pts3b]
    n = len(a); bm.faces.new(a); bm.faces.new(b[::-1])
    for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    return _obj(bm, mat, pan, **k)


def profil(pts, x0, x1, mat, pan=.012, **k):
    """polygone (y, z) étiré le long de X"""
    return _prisme([(x0, y, z) for y, z in pts], [(x1, y, z) for y, z in pts], mat, pan, **k)


def plaque(pts, y0, y1, mat, pan=.012, **k):
    """polygone (x, z) étiré en épaisseur, de y0 (fond) à y1 (face, plus négatif)"""
    return _prisme([(x, y0, z) for x, z in pts], [(x, y1, z) for x, z in pts], mat, pan, **k)


def dalle(pts, z0, z1, mat, pan=.012, **k):
    """polygone (x, y) étiré en hauteur"""
    return _prisme([(x, y, z0) for x, y in pts], [(x, y, z1) for x, y in pts], mat, pan, **k)


def rect(x0, z0, x1, z1, c=0.0, coins='abcd'):
    """rectangle aux coins coupés (a = bas gauche, b = bas droit, c = haut droit, d = haut gauche)"""
    p = []
    def coin(k, x, z, dx1, dz1, dx2, dz2):
        if c and k in coins: p.extend([(x + dx1, z + dz1), (x + dx2, z + dz2)])
        else: p.append((x, z))
    coin('a', x0, z0, 0, c, c, 0); coin('b', x1, z0, -c, 0, 0, c)
    coin('c', x1, z1, 0, -c, -c, 0); coin('d', x0, z1, c, 0, 0, -c)
    return p


def bloc(cx, cy, cz, sx, sy, sz, mat, pan=.012, rx=0, ry=0, rz=0, haut=None, **k):
    """pavé ; haut = (kx, ky) resserre la face du dessus"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        if haut and v.co.z > 0: v.co.x *= haut[0]; v.co.y *= haut[1]
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    o = _obj(bm, mat, pan, **k)
    from mathutils import Euler
    M = Euler((math.radians(rx), math.radians(ry), math.radians(rz))).to_matrix().to_4x4()
    M.translation = (cx, cy, cz); o.data.transform(M)
    return o


def tube(a, b, r, mat, n=8, pan=0, r2=None):
    a, b = Vector(a), Vector(b); d = b - a
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
    M = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4(); M.translation = (a + b) / 2
    bm.transform(M)
    return _obj(bm, mat, pan, lisse=50)


def cable(pts, r, mat, n=5, pas=5):
    """câble qui pend : passe par les points, section à n côtés"""
    P = [Vector(p) for p in pts]; L = []
    for i in range(len(P) - 1):
        p0, p1, p2, p3 = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for s in range(pas):
            t = s / pas
            L.append(.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    L.append(P[-1]); bm = bmesh.new(); R = []
    for i, p in enumerate(L):
        d = (L[min(i + 1, len(L) - 1)] - L[max(i - 1, 0)]).normalized()
        u = d.orthogonal() if abs(d.x) > .9 else d.cross(Vector((1, 0, 0))); u.normalize(); w = d.cross(u)
        R.append([bm.verts.new(p + (u * math.cos(a) + w * math.sin(a)) * r) for a in [2 * math.pi * k / n for k in range(n)]])
    for i in range(len(R) - 1):
        for k in range(n): bm.faces.new((R[i][k], R[i][(k + 1) % n], R[i + 1][(k + 1) % n], R[i + 1][k]))
    bm.faces.new(R[0]); bm.faces.new(R[-1])
    return _obj(bm, mat, 0, lisse=80)


def coque(pts, mat, pan=.006, sym=False, **k):
    """volume à facettes : enveloppe convexe d'un nuage de points (sym = miroir en X)"""
    bm = bmesh.new(); L = list(pts) + ([(-x, y, z) for x, y, z in pts if abs(x) > 1e-5] if sym else [])
    for p in L: bm.verts.new(p)
    r = bmesh.ops.convex_hull(bm, input=bm.verts[:])
    bmesh.ops.delete(bm, geom=list({g for g in r['geom_interior'] + r['geom_unused'] if isinstance(g, bmesh.types.BMVert)}), context='VERTS')
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(4), verts=bm.verts[:], edges=bm.edges[:])
    return _obj(bm, mat, pan, lisse=k.pop('lisse', 22), **k)


def osselet(a, b, r0, r1, mat, haut=1.5, ventre=1.25, t=.3, vers=(0, 0, 1), pan=.004):
    """segment de membre : section en losange écrasé, renflé près de l'attache"""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.cross(Vector(vers)).normalized(); w = u.cross(d)
    P = []
    for q, r in ((a, r0), (a.lerp(b, t), (r0 + (r1 - r0) * t) * ventre), (b, r1)):
        P += [q + u * r, q - u * r, q + w * r * haut, q - w * r * haut * .7, q + (u * .7 + w * .9) * r, q + (-u * .7 + w * .9) * r]
    return coque([tuple(p) for p in P], mat, pan)


def boulons(pts, r=.022, h=.014, mat='acier', axe='y'):
    """têtes hexagonales posées sur une face tournée vers -Y (ou vers le haut si axe = z)"""
    for i, (x, y, z) in enumerate(pts):
        d = (0, -h, 0) if axe == 'y' else (0, 0, h if axe == 'z' else -h)
        tube((x, y, z), (x + d[0], y + d[1], z + d[2]), r, mat, 6, r2=r * .82)


def module(nom, garder_dos=False, sans=None):
    """soude les morceaux en un objet, retire les faces invisibles collées au mur (y = 0)"""
    bpy.ops.object.select_all(action='DESELECT')
    for o in PIECES: o.select_set(True)
    bpy.context.view_layer.objects.active = PIECES[0]
    bpy.ops.object.join(); o = bpy.context.object; o.name = nom; o.data.name = nom
    if not garder_dos:
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.y > .95 and f.calc_center_median().y > -.012], context='FACES')
        bm.to_mesh(o.data); bm.free()
    if sans is not None:                                   # faces jamais vues (dessous d'un sol, dessus d'un plafond)
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z * sans > .95], context='FACES'); bm.to_mesh(o.data); bm.free()
    PIECES.clear()
    return o


# ---------------------------------------------------------------- pochoirs
def police(t, nom='saira'):
    return ImageFont.truetype(os.path.join(ICI, 'polices', nom + '.ttf'), t)


class Pochoir:
    """image des marquages d'un module, en mètres, projetée de face : rouge = blanc cassé,
    vert = noir, bleu = ocre (l'usure de la peinture les écaille avec le reste)"""
    D = 340

    def __init__(s, x0, z0, x1, z1):
        s.b = (x0, z0, x1, z1)
        s.im = Image.new('RGB', (int((x1 - x0) * s.D), int((z1 - z0) * s.D))); s.d = ImageDraw.Draw(s.im)

    def p(s, x, z): return ((x - s.b[0]) * s.D, (s.b[3] - z) * s.D)

    COUL = {'blanc': (255, 0, 0), 'noir': (0, 255, 0), 'ocre': (0, 0, 255)}

    def texte(s, t, x, z, h, coul='blanc', nom='saira', ancre='mm', rot=0):
        f = police(int(h * s.D), nom)
        l, u, r, b = f.getbbox(t); im = Image.new('L', (int(r - l + 8), int(b - u + 8)))
        ImageDraw.Draw(im).text((4 - l, 4 - u), t, 255, font=f)
        if rot: im = im.rotate(rot, expand=True)
        px, pz = s.p(x, z); w, hh = im.size
        px -= {'l': 0, 'm': w / 2, 'r': w}[ancre[0]]; pz -= hh / 2
        s.im.paste(s.COUL[coul], (int(px), int(pz)), im)

    def rect(s, x0, z0, x1, z1, coul): s.d.rectangle([*s.p(x0, z1), *s.p(x1, z0)], fill=s.COUL[coul])

    def poly(s, pts, coul): s.d.polygon([s.p(*q) for q in pts], fill=s.COUL[coul])

    def signe(s, x, z, h, coul='blanc'):
        """le signe de la Régie (data/regie.js, SIGNE_REGIE) : un anneau ouvert vers le haut, et sa quille"""
        k = h / 24; pt = lambda u, v: (x + (u - 12) * k, z + (12 - v) * k); arc = lambda r, a0, a1: [(12 + r * math.cos(math.radians(a)), 12.2 + r * math.sin(math.radians(a))) for a in np.linspace(a0, a1, 40)]
        s.poly([pt(*q) for q in arc(9, -64, 244) + arc(6, 242, -62)], coul); s.poly([pt(*q) for q in ((12, 1.5), (13.9, 4.7), (13.9, 17), (12, 20.2), (10.1, 17), (10.1, 4.7))], coul)

    def danger(s, x0, z0, x1, z1, pas=.16):
        """rayures ocre et noir"""
        s.rect(x0, z0, x1, z1, 'noir'); h = z1 - z0
        cal = Image.new('L', s.im.size); d = ImageDraw.Draw(cal); x = x0 - h
        while x < x1:
            d.polygon([s.p(x, z0), s.p(x + pas / 2, z0), s.p(x + pas / 2 + h, z1), s.p(x + h, z1)], fill=255); x += pas
        m = Image.new('L', s.im.size); ImageDraw.Draw(m).rectangle([*s.p(x0, z1), *s.p(x1, z0)], fill=255)
        from PIL import ImageChops
        s.im.paste(s.COUL['ocre'], (0, 0), ImageChops.multiply(cal, m))

    def image(s, nom):
        n = bpy.data.images.new(nom, *s.im.size); n.colorspace_settings.name = 'Non-Color'
        a = np.asarray(s.im.convert('RGBA'), np.float32)[::-1] / 255.; n.pixels.foreach_set(a.ravel().copy()); n.pack()
        return n


# ---------------------------------------------------------------- matières
class N:
    """petite aide pour écrire un graphe de nœuds"""
    def __init__(s, nt): s.nt = nt

    def n(s, t, **k):
        x = s.nt.nodes.new(t)
        for a, v in k.items(): setattr(x, a, v)
        return x

    def lier(s, v, sock):
        if hasattr(v, 'is_output'): s.nt.links.new(v, sock)
        elif isinstance(v, tuple) and len(v) == 3 and sock.type == 'RGBA': sock.default_value = (*v, 1)
        else: sock.default_value = v

    def m(s, op, a, b=0., c=0., borne=False):
        x = s.n('ShaderNodeMath', operation=op, use_clamp=borne)
        for i, v in enumerate((a, b, c)): s.lier(v, x.inputs[i])
        return x.outputs[0]

    def rampe(s, v, a, b, lo=0., hi=1.):
        x = s.n('ShaderNodeMapRange', clamp=True, interpolation_type='SMOOTHSTEP')
        for i, q in enumerate((v, a, b, lo, hi)): s.lier(q, x.inputs[i])
        return x.outputs[0]

    def mix(s, f, a, b, mode='MIX'):
        x = s.n('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        s.lier(f, x.inputs[0]); s.lier(a, x.inputs[6]); s.lier(b, x.inputs[7])
        return x.outputs[2]

    def bruit(s, co, ech, det=6., rug=.6, dist=0., etire=None, dec=0.):
        mp = s.n('ShaderNodeMapping'); s.lier(co, mp.inputs[0])
        mp.inputs[1].default_value = (dec, dec * 1.7, dec * .6)
        mp.inputs[3].default_value = etire or (1, 1, 1)
        x = s.n('ShaderNodeTexNoise'); s.lier(mp.outputs[0], x.inputs['Vector'])
        x.inputs['Scale'].default_value = ech; x.inputs['Detail'].default_value = det
        x.inputs['Roughness'].default_value = rug; x.inputs['Distortion'].default_value = dist
        return x.outputs[0]


ACIER, APPRET, SUIE = (.17, .155, .14), (.085, .028, .013), (.012, .009, .007)
MARQUES = {'blanc': (.62, .55, .43), 'noir': (.018, .016, .014), 'ocre': (.56, .27, .035)}


def matiere(nom, coul, usure=.5, rug=.62, metal=0., crasse=1., pochoir=None, rouille=.5, relief=1., fond=ACIER, graine=0., nu_metal=.85, appret=APPRET, larmes=False, poussiere=.38, plis=0.):
    """peinture sur acier : éclats aux arêtes (apprêt rouge puis métal nu), coulures, crasse
    dans les creux, poussière sur le dessus. metal = 1 : acier brut, sans peinture."""
    m = bpy.data.materials.new(nom); m.use_nodes = True; nt = m.node_tree; g = N(nt); nt.nodes.clear()
    co = g.n('ShaderNodeTexCoord').outputs['Object']; geo = g.n('ShaderNodeNewGeometry')
    # arêtes : écart entre la normale et la normale arrondie
    bev = g.n('ShaderNodeBevel', samples=12); bev.inputs[0].default_value = .045
    dot = g.n('ShaderNodeVectorMath', operation='DOT_PRODUCT'); g.lier(bev.outputs[0], dot.inputs[0]); g.lier(geo.outputs['True Normal'], dot.inputs[1])
    ao = g.n('ShaderNodeAmbientOcclusion', samples=ECH_OMBRE); ao.inputs['Distance'].default_value = .22; AO = ao.outputs['AO']
    aol = g.n('ShaderNodeAmbientOcclusion', samples=ECH_OMBRE); aol.inputs['Distance'].default_value = .9
    arete = g.m('MULTIPLY', g.rampe(dot.outputs['Value'], .999, .90), g.rampe(AO, .35, .7))
    gros = g.bruit(co, 1.7, 5, .6, dec=graine); moy = g.bruit(co, 7, 8, .68, .3, dec=graine + 3); fin = g.bruit(co, 38, 6, .7, dec=graine + 5)
    eclat = g.m('ADD', g.m('MULTIPLY', arete, .60), g.m('ADD', g.m('MULTIPLY', g.m('SUBTRACT', moy, .5), 1.7), g.m('MULTIPLY', g.m('SUBTRACT', gros, .5), .9)))
    s0 = .60 - .46 * usure
    ap = g.rampe(eclat, s0 - .035, s0 - .015); nu = g.rampe(eclat, s0 + .035, s0 + .06)
    if metal: ap = 0.; nu = 1.
    # rayures fines
    ray = g.rampe(g.bruit(co, 9, 3, .5, etire=(1, 1, 14), dec=graine + 8), .70, .74)
    # peinture : nuances, marquages, coulures
    base = g.mix(g.rampe(gros, .3, .7), tuple(c * .78 for c in coul), tuple(min(1, c * 1.14) for c in coul))
    base = g.mix(g.m('MULTIPLY', fin, .28), base, tuple(c * .55 for c in coul))
    if pochoir:
        sx = g.n('ShaderNodeSeparateXYZ'); g.lier(co, sx.inputs[0]); x0, z0, x1, z1 = pochoir.b
        u = g.m('DIVIDE', g.m('SUBTRACT', sx.outputs[0], x0), x1 - x0); v = g.m('DIVIDE', g.m('SUBTRACT', sx.outputs[2], z0), z1 - z0)
        cb = g.n('ShaderNodeCombineXYZ'); g.lier(u, cb.inputs[0]); g.lier(v, cb.inputs[1])
        im = g.n('ShaderNodeTexImage', image=pochoir.image(nom + '_pochoir'), extension='CLIP'); g.lier(cb.outputs[0], im.inputs[0])
        sn = g.n('ShaderNodeSeparateXYZ'); g.lier(geo.outputs['True Normal'], sn.inputs[0])
        face = g.rampe(sn.outputs[1], -.45, -.6); sc = g.n('ShaderNodeSeparateColor'); g.lier(im.outputs[0], sc.inputs[0])
        us = g.rampe(g.m('ADD', moy, g.m('MULTIPLY', fin, .35)), .84, .74)   # encre mangée par endroits
        for i, k in enumerate(('blanc', 'noir', 'ocre')):
            base = g.mix(g.m('MULTIPLY', g.m('MULTIPLY', sc.outputs[i], face), g.m('MULTIPLY', us, .92)), base, MARQUES[k])
    coul_r = g.bruit(co, 5, 4, .6, etire=(3.2, 3.2, .22), dec=graine + 11)
    coule = g.m('MULTIPLY', g.rampe(coul_r, .53, .72), g.m('MULTIPLY', g.rampe(gros, .38, .62), rouille), borne=True)
    base = g.mix(coule, base, (.11, .038, .013))
    met = g.mix(g.rampe(moy, .35, .7), fond, tuple(c * .5 for c in fond))
    met = g.mix(g.m('MULTIPLY', g.rampe(g.m('ADD', gros, g.m('MULTIPLY', moy, .5)), .72, .9), rouille), met, (.15, .05, .016))
    c = g.mix(ap, base, appret); c = g.mix(nu, c, met)
    if not metal: c = g.mix(g.m('MULTIPLY', ray, .55), c, fond)
    else: c = g.mix(g.m('MULTIPLY', arete, .7), c, tuple(min(1, q * 2.1) for q in fond))
    creux = g.m('MULTIPLY', g.rampe(g.m('ADD', AO, g.m('MULTIPLY', g.m('SUBTRACT', moy, .5), .7)), .92, .35), crasse * .9, borne=True)
    c = g.mix(creux, c, SUIE)
    haut = g.n('ShaderNodeSeparateXYZ'); g.lier(geo.outputs['Normal'], haut.inputs[0])
    pous = g.m('MULTIPLY', g.rampe(haut.outputs[2], .55, .95), g.m('MULTIPLY', g.rampe(moy, .3, .65), poussiere if POUSSIERE else 0.)); c = g.mix(pous, c, (.17, .14, .105))
    c = g.mix(1., c, g.rampe(aol.outputs['AO'], 0., .85, .32, 1.), 'MULTIPLY')      # ombre large, légère
    # rugosité, métal
    r = g.m('ADD', rug - .08, g.m('MULTIPLY', moy, .2)); r = g.m('ADD', g.m('MULTIPLY', r, g.m('SUBTRACT', 1., nu)), g.m('MULTIPLY', g.m('ADD', .34, g.m('MULTIPLY', fin, .22)), nu))
    r = g.m('ADD', r, g.m('ADD', g.m('MULTIPLY', creux, .3), g.m('MULTIPLY', g.m('ADD', pous, coule), .25)), borne=True)
    me = g.m('MULTIPLY', g.m('MULTIPLY', nu, nu_metal), g.m('SUBTRACT', 1., g.m('MAXIMUM', creux, pous), borne=True), borne=True)
    # relief : épaisseur de peinture, bosses, grain
    h = g.m('ADD', g.m('MULTIPLY', g.m('SUBTRACT', 1., g.m('MAXIMUM', ap, nu)), .0016 if not metal else 0.), g.m('ADD', g.m('MULTIPLY', gros, .02), g.m('MULTIPLY', fin, .0012)))
    h = g.m('SUBTRACT', h, g.m('MULTIPLY', ray, .0007))
    if plis:                                               # étoffe : plis cassés, trame ; les creux s'assombrissent
        def crete(e, et, dec, puiss):
            n1 = g.bruit(co, e, 2, .45, .9, etire=et, dec=graine + dec); return g.m('POWER', g.m('SUBTRACT', 1., g.m('MULTIPLY', g.m('ABSOLUTE', g.m('SUBTRACT', n1, .5)), 5.), borne=True), puiss)
        pl = g.m('ADD', g.m('MULTIPLY', crete(5.5, (1, 1, 2.2), 21, 1.6), .62), g.m('ADD', g.m('MULTIPLY', crete(12, (1.7, 1.7, 1), 27, 1.5), .34), g.m('MULTIPLY', crete(30, (1, 1, 1), 31, 1.3), .10)))
        zone = g.rampe(g.bruit(co, 2.6, 2, .5, dec=graine + 33), .30, .62, .30, 1.); pl = g.m('MULTIPLY', pl, zone); h = g.m('ADD', h, g.m('MULTIPLY', pl, .011 * plis))
        c = g.mix(g.rampe(pl, .05, .42, .42, 0.), c, tuple(q * .30 for q in coul)); c = g.mix(g.rampe(pl, .55, .95, 0., .30), c, tuple(min(1, q * 1.9 + .015) for q in coul))
    if larmes:                                             # tôle larmée : ellipses croisées, polies par les bottes
        s2 = g.n('ShaderNodeSeparateXYZ'); g.lier(co, s2.inputs[0]); q = []
        for k in (0, 1): t = g.m('DIVIDE', s2.outputs[k], .105); q.append((g.m('SUBTRACT', g.m('FRACT', t), .5), g.m('FLOOR', t)))
        par = g.m('FLOORED_MODULO', g.m('ADD', q[0][1], q[1][1]), 2.); inv = g.m('SUBTRACT', 1., par)
        a = g.m('ADD', g.m('MULTIPLY', q[0][0], par), g.m('MULTIPLY', q[1][0], inv)); b = g.m('ADD', g.m('MULTIPLY', q[1][0], par), g.m('MULTIPLY', q[0][0], inv))
        d = g.m('SQRT', g.m('ADD', g.m('POWER', g.m('ABSOLUTE', g.m('DIVIDE', a, .44)), 2.), g.m('POWER', g.m('ABSOLUTE', g.m('DIVIDE', b, .13)), 2.)))
        l = g.m('MULTIPLY', g.rampe(d, 1.05, .75), g.rampe(haut.outputs[2], .9, .99)); h = g.m('ADD', h, g.m('MULTIPLY', l, .004))
        c = g.mix(g.m('MULTIPLY', l, g.m('MULTIPLY', g.rampe(moy, .35, .6), .8)), c, (.16, .145, .125)); c = g.mix(g.m('MULTIPLY', g.m('SUBTRACT', g.rampe(d, 1.6, 1.0), l, borne=True), .55), c, SUIE)
    bu = g.n('ShaderNodeBump'); bu.inputs['Strength'].default_value = .85 * relief; bu.inputs['Distance'].default_value = 1.
    g.lier(h, bu.inputs['Height']); b2 = g.n('ShaderNodeBevel', samples=8); b2.inputs[0].default_value = .007; g.lier(b2.outputs[0], bu.inputs['Normal'])
    orm = g.n('ShaderNodeCombineColor')
    for i, v in enumerate((g.m('MULTIPLY', AO, g.rampe(aol.outputs['AO'], 0., .8, .4, 1.)), r, me)): g.lier(v, orm.inputs[i])
    bs = g.n('ShaderNodeBsdfPrincipled'); g.lier(c, bs.inputs['Base Color']); g.lier(r, bs.inputs['Roughness']); g.lier(me, bs.inputs['Metallic']); g.lier(bu.outputs[0], bs.inputs['Normal'])
    em = g.n('ShaderNodeEmission'); out = g.n('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], out.inputs[0])
    m['cuire'] = True; m['teinte'] = coul; MATS[nom] = m
    m_sorties[nom] = dict(couleur=c, orm=orm.outputs[0], bs=bs.outputs[0], em=em, out=out)
    return m


m_sorties = {}


def lueur(nom, coul):
    """matière lumineuse, non cuite : le jeu en règle la couleur et la force"""
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (.02, .02, .02, 1); b.inputs['Emission Color'].default_value = (*coul, 1); b.inputs['Emission Strength'].default_value = 1
    MATS[nom] = m
    return m


# ---------------------------------------------------------------- cuisson
def _reprendre_uv(chemin, objets):
    """replace les UV d'un .glb déjà cuit (triangles des matières cuites, dans l'ordre) : rien à recuire"""
    import json, struct
    from scipy.spatial import cKDTree
    b = open(chemin, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); B = b[28 + n:]; ty = {5120: 'i1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; no = {q['name']: q for q in J['nodes']}
    def lire(i, k): a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; d = np.dtype(ty[a['componentType']]); o = v.get('byteOffset', 0); pas = v.get('byteStride', d.itemsize * k); return np.ndarray((a['count'], k), d, B, o, (pas, d.itemsize)).astype(np.float64)
    for o in objets:
        q = no[o.name]; pr = next(x for x in J['meshes'][q['mesh']]['primitives'] if J['materials'][x['material']]['name'] == os.path.basename(chemin)[:-4]); i = lire(pr['indices'], 1).astype(int).ravel(); P = lire(pr['attributes']['POSITION'], 3) / 32767 * q['scale'] + q['translation']; U = lire(pr['attributes']['TEXCOORD_0'], 2) / 65535
        me = o.data; me.calc_loop_triangles(); L = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', L); m = np.empty(len(me.loop_triangles), np.int32); me.loop_triangles.foreach_get('material_index', m); L = L.reshape(-1, 3)[np.isin(m, [k for k, x in enumerate(me.materials) if x.get('cuire')])].ravel()
        v = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', v); c = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', c); c = c.reshape(-1, 3)[v[L]]; assert len(L) == len(i), (o.name, len(L), len(i)); Q = c[:, [0, 2, 1]] * [1, 1, -1]; G = P[i]; W = U[i]; f = np.flatnonzero(np.abs(Q - G).reshape(-1, 9).max(1) > .002)
        if len(f):                                         # la coque des cheveux sort dans un ordre changeant : triangles associés par position
            A, B_, T_ = Q.reshape(-1, 3, 3)[f], G.reshape(-1, 3, 3)[f], W.reshape(-1, 3, 2)[f]; nr = lambda x: (lambda n: n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None] * .01)(np.cross(x[:, 1] - x[:, 0], x[:, 2] - x[:, 0]))
            j = cKDTree(np.c_[B_.mean(1), nr(B_)]).query(np.c_[A.mean(1), nr(A)])[1]; co = np.stack([np.linalg.norm(np.roll(B_[j], -s, 1) - A, axis=2).sum(1) for s in range(3)]); s = co.argmin(0); W = W.copy(); W.reshape(-1, 3, 2)[f] = T_[j][np.arange(len(f))[:, None], (np.arange(3) + s[:, None]) % 3]
        print('reprise', o.name, f'{len(f) * 3 / len(L):.1%} associés' + (f', écart moyen {co.min(0).mean() / 3:.4f}' if len(f) else ''), flush=True); assert len(f) * 3 < len(L) * .3
        w = np.zeros((len(me.loops), 2), np.float32); w[L] = W * [1, -1] + [0, 1]; me.uv_layers['planche'].data.foreach_set('uv', w.ravel())


def cuire(nom, objets, res=2048, spp=12, sortie='.', travail='/tmp/epave_decor', deplier=True, avant_export=None):
    """déplie les modules dans une planche commune, cuit, exporte sortie/nom.glb"""
    import time; t0 = time.time(); os.makedirs(travail, exist_ok=True); os.makedirs(sortie, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    # les modules sont écartés pour ne pas se faire d'ombre
    for i, o in enumerate(objets): o.location = (i * 14, 0, 0); o.select_set(True)
    bpy.context.view_layer.objects.active = objets[0]
    if deplier:
        for o in objets:                                   # la planche commune a sa propre couche d'UV
            u = o.data.uv_layers.get('planche') or o.data.uv_layers.new(name='planche'); o.data.uv_layers.active = u; u.active_render = True
        bpy.context.tool_settings.mesh_select_mode = (False, False, True)
        for o in objets:                                   # les mèches découpées (poil_*) ont leur propre image
            libre = [i for i, m in enumerate(o.data.materials) if m.name.startswith('poil_')]; mi = np.empty(len(o.data.polygons), np.int32); o.data.polygons.foreach_get('material_index', mi)
            for q in ('vertices', 'edges'): getattr(o.data, q).foreach_set('select', np.zeros(len(getattr(o.data, q)), bool))
            o.data.polygons.foreach_set('select', ~np.isin(mi, libre))
        reprise = os.environ.get('REPRISE')                # dossier d'un .glb déjà cuit
        if reprise: _reprendre_uv(os.path.join(reprise, nom + '.glb'), objets)
        bpy.ops.object.mode_set(mode='EDIT')
        if not reprise: bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0015, scale_to_bounds=False)
        if not reprise: bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0015, rotate=True)
        bpy.ops.object.mode_set(mode='OBJECT')
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = spp; sc.cycles.use_denoising = False
    sc.render.bake.margin = 8; sc.render.bake.use_clear = False
    ims = {}
    for k in ('couleur', 'orm', 'relief'):
        im = bpy.data.images.new(f'{nom}_{k}', res, res, alpha=False); im.colorspace_settings.name = 'sRGB' if k == 'couleur' else 'Non-Color'
        im.generated_color = (.5, .5, 1, 1) if k == 'relief' else (.1, .1, .1, 1); ims[k] = im
    mats = [m for m in MATS.values()]
    cible = {}
    for m in mats: cible[m.name] = m.node_tree.nodes.new('ShaderNodeTexImage')
    poils = []                                             # les mèches, opaques le temps de la cuisson : traverser chaque ruban coûtait dix fois le reste
    for m in bpy.data.materials:
        if m.name.startswith('poil_') and m.node_tree:
            sorti = next(n for n in m.node_tree.nodes if n.type == 'OUTPUT_MATERIAL'); l = sorti.inputs[0].links[0].from_socket; poils.append((m, sorti, l)); m.node_tree.links.new(m.node_tree.nodes.new('ShaderNodeBsdfDiffuse').outputs[0], sorti.inputs[0])
    poub = bpy.data.images.new('poubelle', 8, 8)
    for k, im in ims.items():
        t = time.time()
        if os.environ.get('REPRISE'):                       # planches déjà cuites : seules les formes sans planche (mèches) ont changé
            im.source = 'FILE'; im.filepath = os.path.join(travail, f'{nom}_{k}.png'); im.reload(); im.pack(); continue
        for m in mats:
            nd = cible[m.name]; nd.image = im if m.get('cuire') else poub; m.node_tree.nodes.active = nd
            if m.get('cuire'):
                s = m_sorties[m.name]
                if k == 'relief': m.node_tree.links.new(s['bs'], s['out'].inputs[0])
                else: m.node_tree.links.new(s[k], s['em'].inputs[0]); m.node_tree.links.new(s['em'].outputs[0], s['out'].inputs[0])
        for o in objets:
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.bake(type='NORMAL' if k == 'relief' else 'EMIT'); print(f'    {o.name} {time.time() - t:.0f}s', flush=True)
        im.filepath_raw = os.path.join(travail, f'{nom}_{k}.png'); im.file_format = 'PNG'; im.save(); im.pack()
        print(f'  {nom} {k} {time.time() - t:.0f}s', flush=True)
    for m, sorti, l in poils: m.node_tree.links.new(l, sorti.inputs[0])
    f = bpy.data.materials.new(nom); f.use_nodes = True; nt = f.node_tree; b = nt.nodes['Principled BSDF']
    def tx(im): n = nt.nodes.new('ShaderNodeTexImage'); n.image = im; return n.outputs[0]
    nt.links.new(tx(ims['couleur']), b.inputs['Base Color']); sp = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(tx(ims['orm']), sp.inputs[0])
    nt.links.new(sp.outputs[1], b.inputs['Roughness']); nt.links.new(sp.outputs[2], b.inputs['Metallic'])
    nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tx(ims['relief']), nm.inputs['Color']); nt.links.new(nm.outputs[0], b.inputs['Normal'])
    for o in objets:
        me = o.data; anc = list(me.materials); lum = [m for m in anc if not m.get('cuire')]
        nv = [f] + lum; idx = [0 if m.get('cuire') else 1 + lum.index(m) for m in anc]
        fi = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', fi)
        me.materials.clear(); [me.materials.append(m) for m in nv]
        me.polygons.foreach_set('material_index', np.array(idx, np.int32)[fi]); o.location = (0, 0, 0)
    if avant_export: avant_export()
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objets]
    chemin = os.path.join(sortie, nom + '.glb')
    bpy.ops.export_scene.gltf(filepath=chemin, export_format='GLB', use_selection=True, export_yup=True, export_image_format='WEBP', export_image_quality=86, export_apply=False)
    print(f"{nom}: {sum(len(o.data.vertices) for o in objets)} sommets, {os.path.getsize(chemin) / 1e6:.2f} Mo, {time.time() - t0:.0f}s", flush=True)
