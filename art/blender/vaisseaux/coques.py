"""Les cinq vaisseaux du joueur, en blindage lourd. Nez vers +x, z en haut, 1 unité de jeu = 1 mètre.

Règles : deux ou trois grandes masses qui se lisent de loin et de haut ; blindage épais à pans coupés ;
la petite mécanique seulement dans les tranchées, entre les plaques ; une seule couleur franche par
vaisseau ; des fentes sombres à la place des verrières. Rien de lisse, rien de décoratif partout.

Chaque fonction rend [(nom de pièce, objet)]. Le jeu pose lui-même canons, tourelle, flammes et feux :
leurs places sont dans src/vaisseaux3d.js (mêmes repères, y du jeu = z ici, z du jeu = -y ici).
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'base'))
import kit
from kit import *


PAS_TOLE = [1.2]                         # largeur du dessin des tôles : plus grand sur les grandes coques


def panneaux(g):
    """dessin des tôles, 6 m de côté : rouge = joint et têtes de boulons, vert = teinte de la tôle, bleu = marquage"""
    n = 1536; m = n / 6; q = random.Random(int(g)); im = Image.new('RGB', (n, n), (0, 128, 0)); d = ImageDraw.Draw(im)
    def coupe(x0, y0, x1, y1):
        w, h = x1 - x0, y1 - y0
        if max(w, h) < 1.5 and q.random() < .55 or max(w, h) < .8: return [(x0, y0, x1, y1)]
        t = q.uniform(.34, .66)
        return coupe(x0, y0, x0 + w * t, y1) + coupe(x0 + w * t, y0, x1, y1) if w > h else coupe(x0, y0, x1, y0 + h * t) + coupe(x0, y0 + h * t, x1, y1)
    for x0, y0, x1, y1 in coupe(0, 0, 6, 6):
        X0, Y0, X1, Y1 = [v * m for v in (x0, y0, x1, y1)]; e = .022 * m; t = q.random(); v = int(128 + q.gauss(0, 17)) + (62 if t < .07 else -58 if t < .2 else 0)
        d.rectangle([X0, Y0, X1, Y1], fill=(255, v, 0)); d.rectangle([X0 + e, Y0 + e, X1 - e, Y1 - e], fill=(0, v, 0)); r = .02 * m; k = .075 * m
        if q.random() < .55:
            for i in range(int((x1 - x0) / .24) + 1):
                x = X0 + k + i * (X1 - X0 - 2 * k) / max(1, int((x1 - x0) / .24))
                for y in (Y0 + k, Y1 - k): d.ellipse([x - r, y - r, x + r, y + r], fill=(150, v, 0))
        if t > .9: d.rectangle([X0 + 3 * k, Y0 + 2 * k, X0 + 3 * k + .32 * m, Y0 + 2 * k + .07 * m], fill=(0, v, 255)); d.rectangle([X0 + 3 * k, Y0 + 3.4 * k, X0 + 3 * k + .2 * m, Y0 + 3.4 * k + .035 * m], fill=(0, v, 255))
        elif t > .84: d.rectangle([(X0 + X1) / 2 - .16 * m, (Y0 + Y1) / 2 - .12 * m, (X0 + X1) / 2 + .16 * m, (Y0 + Y1) / 2 + .12 * m], outline=(200, v, 0), width=int(.02 * m))
    i = bpy.data.images.new(f'tole{g}', n, n); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set((np.asarray(im.convert('RGBA'), np.float32)[::-1] / 255.).ravel().copy()); i.pack(); return i


def toler(nom, im, force=1., cotes=None):
    """joints de tôles et teintes dépareillées par-dessus une matière ; cotes : marquages vus de dessus"""
    m = MATS[nom]; nt = m.node_tree; g = F.N(nt); s = F.m_sorties[nom]; co = g.n('ShaderNodeTexCoord').outputs['Object']
    mp = g.n('ShaderNodeMapping'); g.lier(co, mp.inputs[0]); mp.inputs[3].default_value = (1 / PAS_TOLE[0],) * 3; mp.inputs[1].default_value = (.13, .31, .07)
    t = g.n('ShaderNodeTexImage', image=im, projection='BOX', projection_blend=0); g.lier(mp.outputs[0], t.inputs[0]); c = g.n('ShaderNodeSeparateColor'); g.lier(t.outputs[0], c.inputs[0])
    j, v, q = c.outputs; f = g.m('ADD', .45, g.m('MULTIPLY', v, 1.1)); r = g.mix(1., s['couleur'], f, 'MULTIPLY')
    r = g.mix(g.m('MULTIPLY', q, .75 * force), r, MARQUES['blanc'])
    if cotes:
        for lettre, im2, x0, y0, l in cotes:
            sx = g.n('ShaderNodeSeparateXYZ'); g.lier(co, sx.inputs[0]); cb = g.n('ShaderNodeCombineXYZ'); g.lier(g.m('DIVIDE', g.m('SUBTRACT', sx.outputs[0], x0 * K), l * K), cb.inputs[0]); g.lier(g.m('DIVIDE', g.m('SUBTRACT', sx.outputs[1], y0 * K), l * K * im2.size[1] / im2.size[0]), cb.inputs[1])
            ti = g.n('ShaderNodeTexImage', image=im2, extension='CLIP'); g.lier(cb.outputs[0], ti.inputs[0]); sn = g.n('ShaderNodeSeparateXYZ'); g.lier(g.n('ShaderNodeNewGeometry').outputs['True Normal'], sn.inputs[0])
            r = g.mix(g.m('MULTIPLY', g.m('MULTIPLY', ti.outputs[0], g.rampe(sn.outputs[2], .5, .7)), g.rampe(g.bruit(co, 9, 6, .7), .38, .5, .15, .9)), r, MARQUES[lettre])
    r = g.mix(g.m('MULTIPLY', j, .82 * force), r, SUIE); s['couleur'] = r; g.lier(r, s['bs'].node.inputs['Base Color'])
    bu = next(x for x in nt.nodes if x.type == 'BUMP'); h = bu.inputs['Height'].links[0].from_socket; g.lier(g.m('SUBTRACT', h, g.m('MULTIPLY', j, .003 * force)), bu.inputs['Height'])


def lettrage(t, nom='saira'):
    f = F.police(150, nom); l, u, r, b = f.getbbox(t); im = Image.new('L', (r - l + 16, b - u + 16)); ImageDraw.Draw(im).text((8 - l, 8 - u), t, 255, font=f)
    i = bpy.data.images.new('t' + t, *im.size); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set((np.asarray(im.convert('RGBA'), np.float32)[::-1] / 255.).ravel().copy()); i.pack(); return i


def matieres(g, franche, cotes=()):
    """cotes : (matière, encre, texte, x, y, longueur) lus nez à droite"""
    communs(g); k = {}; im = panneaux(g)
    for nom, c, u, r in (('coque', (.125, .127, .122), .56, .62), ('fonce', (.05, .052, .053), .5, .66), ('clair', (.29, .265, .21), .6, .62), ('franche', franche, .56, .58)): matiere(nom, c, usure=u, rug=r, rouille=.62, crasse=1.1, graine=g + 30 + len(k) * 3, poussiere=.1); k[nom] = []
    for nom, encre, t, x, y, l in cotes: k[nom].append((encre, lettrage(t), x, y, l))
    for nom in k: toler(nom, im, .7 if nom == 'franche' else 1., k[nom])
    matiere('verre', (.008, .010, .012), usure=0, rug=.16, rouille=0, crasse=.5, relief=.2, graine=g + 42, poussiere=0)


def sym(fn):
    for s in (-1, 1): fn(s)


def inset(pts, d):
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts); r = []
    for x, y in pts: l = math.hypot(x - cx, y - cy) or 1; r.append((x - (x - cx) / l * d, y - (y - cy) / l * d))
    return r


def bl(pts, z0, z1, mat, haut=.5, bas=.35, mi=.45, pan=.07):
    """blindage : contour (x, y), plein au milieu de la hauteur, rentré en haut et en bas"""
    zm = z0 + (z1 - z0) * mi; e = (z1 - z0) * .16
    return H([(x, y, z0) for x, y in inset(pts, bas)] + [(x, y, zm - e) for x, y in pts] + [(x, y, zm + e) for x, y in pts] + [(x, y, z1) for x, y in inset(pts, haut)], mat, pan)


def pl(pts, z, e, mat, pan=.05, pente=(0, 0), r=.1):
    """plaque rapportée posée à z, qui peut pencher (dz/dx, dz/dy depuis son centre)"""
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts); f = lambda x, y: z + (x - cx) * pente[0] + (y - cy) * pente[1]
    return H([(x, y, f(x, y)) for x, y in pts] + [(x, y, f(x, y) + e) for x, y in inset(pts, r)], mat, pan)


def rc(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def tranchee(x0, y0, x1, y1, z, n, h=.45, mats=('acier', 'sombre', 'fonce', 'acier', 'rouge')):
    """la mécanique, dans le creux entre deux plaques"""
    w, d = x1 - x0, y1 - y0
    for i in range(n):
        x, y = x0 + R.random() * w, y0 + R.random() * d; t = R.random()
        if t < .6: a, b = R.uniform(.18, .55), R.uniform(.14, .4); B(x, y, z, min(a, w * .8), min(b, d * .8), h * R.uniform(.4, 1), R.choice(mats), .03)
        elif w > d: T((max(x0, x - .8), y, z + h * .5), (min(x1, x + .8), y, z + h * .5), .07, R.choice(('acier', 'gomme', 'rouge')), 6)
        else: T((x, max(y0, y - .5), z + h * .5), (x, min(y1, y + .5), z + h * .5), .07, R.choice(('acier', 'gomme', 'rouge')), 6)


def grille(x, y, z, l, w, n, mat='acier', axe='x'):
    B(x, y, z - .05, l, w, .1, 'sombre', .02)
    for i in range(n):
        if axe == 'x': B(x - l / 2 + (i + .5) * l / n, y, z, l / n * .45, w * .92, .1, mat, .015, ry=24)
        else: B(x, y - w / 2 + (i + .5) * w / n, z, l * .92, w / n * .45, .1, mat, .015, rx=24)


def tuyere(x, y, z, r, l=1.1):
    """x : bout de la tuyère (arrière)"""
    T((x, y, z), (x + l, y, z), r, 'acier', 12, .05, r * .78); T((x + .02, y, z), (x + .2, y, z), r * 1.1, 'fonce', 12, .04)
    T((x - .03, y, z), (x + .05, y, z), r * .8, 'feu', 12)
    for i in range(6): a = i * math.pi / 3 + .3; B(x + .5, y + math.cos(a) * r * .98, z + math.sin(a) * r * .98 - .09, .8, .18, .18, 'sombre', .03, rx=math.degrees(a))
    T((x + l * .8, y, z), (x + l * 1.15, y, z), r * 1.04, 'sombre', 12, .05)


def fente(x, y, z, l, h, rz=0, n=1, pas=.5, mat='fenetre'):
    for i in range(n): B(x - math.cos(math.radians(rz)) * i * pas, y - math.sin(math.radians(rz)) * i * pas, z, l, .06, h, mat, 0, rz=rz)


def boul(pts, z, r=.07):
    for x, y in pts: T((x, y, z), (x, y, z + .07), r, 'acier', 6)


# ------------------------------------------------------------------- pièces communes
def canon(l=3.3):
    """au pied du canon : (0, 0, 0) ; tube vers +x"""
    H([(x, y, z) for x in (-1.25, .5) for y in (-.42, .42) for z in (-.3, .3)] + [(-.9, 0, .5), (.2, 0, .5)], 'fonce', .08)
    B(-.35, 0, .28, .8, .5, .22, 'franche', .05); B(.55, 0, -.27, .5, .62, .54, 'acier', .06)
    T((.6, 0, 0), (l - .6, 0, 0), .17, 'acier', 10); T((.7, 0, 0), (l * .55, 0, 0), .27, 'fonce', 8, .04)
    for i in range(4): T((.95 + i * .26, 0, 0), (1.05 + i * .26, 0, 0), .33, 'acier', 8, .02)
    H([(x, y, z) for x in (l - .75, l - .1) for y in (-.27, .27) for z in (-.2, .2)], 'fonce', .05); T((l - .15, 0, 0), (l, 0, 0), .15, 'sombre', 8)
    return partie('canon')


def tourelle():
    T((0, 0, 0), (0, 0, .3), 1.0, 'fonce', 12, .06); T((0, 0, .25), (0, 0, .42), .82, 'acier', 12, .03)
    bl([(-1.05, -.55), (-.6, -.85), (.55, -.8), (1.05, -.42), (1.05, .42), (.55, .8), (-.6, .85), (-1.05, .55)], .36, 1.05, 'coque', haut=.28, bas=.12, mi=.3)
    pl([(-.7, -.42), (.35, -.4), (.35, .4), (-.7, .42)], 1.03, .1, 'franche'); B(-.75, .3, 1.05, .35, .3, .22, 'sombre', .03)
    for s in (-1, 1): B(1.1, s * .26, .46, .5, .3, .34, 'acier', .04); T((1.2, s * .26, .62), (2.3, s * .26, .62), .105, 'acier', 8); T((1.95, s * .26, .62), (2.32, s * .26, .62), .16, 'fonce', 8, .02)
    return partie('tourelle')


# ------------------------------------------------------------------- 1. canonnière
def canonniere():
    matieres(11, (.26, .05, .016), [('clair', 'noir', '07', -3.4, 2.25, 1.35), ('clair', 'noir', '07', -3.4, -2.95, 1.35), ('coque', 'blanc', 'NE PAS MARCHER', -2.4, 1.9, 1.2)])
    # coque : un coin épais, épaules larges
    bl([(-5.2, -1.7), (1.2, -2.0), (4.3, -1.25), (6.6, -.55), (6.6, .55), (4.3, 1.25), (1.2, 2.0), (-5.2, 1.7)], -.95, .85, 'coque', haut=.75, bas=.6)
    sym(lambda s: H([(6.9, s * .12, -.35), (6.9, s * .5, -.35), (6.7, s * .12, .25), (6.6, s * .5, .2), (3.7, s * .16, -.7), (3.7, s * 1.42, -.6), (3.7, s * .16, .78), (3.6, s * 1.25, .6)], 'clair', .07))   # deux lèvres de proue
    B(5.1, 0, -.75, 3.2, .26, 1.3, 'sombre', .03)
    H([(4.9, s * .5, .62) for s in (-1, 1)] + [(3.5, s * .85, .78) for s in (-1, 1)] + [(4.8, s * .42, .8) for s in (-1, 1)] + [(3.55, s * .75, .98) for s in (-1, 1)], 'franche', .05)
    # passerelle basse, une fente
    H([(3.1, s * .5, .8) for s in (-1, 1)] + [(1.9, s * 1.05, .8) for s in (-1, 1)] + [(-1.0, s * 1.15, .8) for s in (-1, 1)] + [(1.6, s * .72, 1.62) for s in (-1, 1)] + [(-.9, s * .8, 1.72) for s in (-1, 1)], 'coque', .08)
    H([(2.88, s * .42, .98) for s in (-1, 1)] + [(1.78, s * .66, 1.56) for s in (-1, 1)] + [(2.78, s * .38, 1.12) for s in (-1, 1)] + [(1.86, s * .6, 1.66) for s in (-1, 1)], 'verre', .02)
    for t in (.25, .55, .82): B(2.8 - t * 1.0, 0, 1.12 + t * .5, .12, 1.25 + t * .3, .13, 'clair', .02, ry=30)
    sym(lambda s: B(2.3, s * .3, 1.28, 1.2, .1, .12, 'clair', .02, ry=30))
    pl(rc(-.75, -.6, 1.35, .6), 1.66, .13, 'clair', pente=(-.04, 0)); pl(rc(-.6, -.18, 1.1, .18), 1.79, .06, 'franche', pente=(-.04, 0))
    # dos : tranchée, puis le socle de tourelle
    B(-3.3, 0, .7, 3.4, 2.3, .5, 'fonce', .1); tranchee(-4.9, -.95, -1.3, .95, 1.15, 34, .3); bl([(-3.5, -1.0), (-1.1, -1.0), (-1.1, 1.0), (-3.5, 1.0)], .9, 1.42, 'coque', haut=.15, bas=.1)
    def cote(s):
        # épaule : le grand bloc qui porte la nacelle
        bl([(-3.9, s * 1.5), (1.3, s * 1.5), (.6, s * 3.0), (-.6, s * 3.7), (-3.9, s * 3.7)], -.55, .72, 'fonce', haut=.3, bas=.3)
        pl([(-.9, s * 1.75), (1.05, s * 1.7), (.45, s * 2.85), (-.55, s * 3.35), (-.9, s * 3.35)], .66, .2, 'franche'); pl([(-2.5, s * 1.75), (-1.1, s * 1.75), (-1.1, s * 3.4), (-2.5, s * 3.4)], .66, .16, 'coque')
        boul([(-.7, s * 1.95), (.8, s * 1.9), (-.65, s * 3.1)], .84); tranchee(-3.8, min(s * 1.7, s * 3.5), -2.6, max(s * 1.7, s * 3.5), .62, 16, .3)
        # nacelle : un moteur caréné, plus haut que la coque
        bl([(-5.9, s * 1.85), (-1.9, s * 1.85), (-1.1, s * 2.3), (-1.1, s * 2.9), (-1.9, s * 3.4), (-5.9, s * 3.4)], -.75, 1.35, 'coque', haut=.42, bas=.42)
        H([(-1.05, s * 2.2, -.35), (-1.05, s * 3.0, -.35), (-.8, s * 2.3, .75), (-.8, s * 2.9, .75), (-1.4, s * 2.1, -.45), (-1.4, s * 3.1, -.45), (-1.4, s * 2.1, .95), (-1.4, s * 3.1, .95)], 'sombre', .05)
        for i in range(4): B(-.92, s * 2.6, -.22 + i * .26, .16, .85, .09, 'acier', .02)
        pl(rc(-3.6, s * 2.6 - .5, -1.7, s * 2.6 + .5), 1.3, .14, 'clair'); grille(-4.65, s * 2.62, 1.36, 1.5, .95, 7); pl(rc(-5.8, s * 2.6 - .5, -5.5, s * 2.6 + .5), 1.3, .14, 'franche')
        tuyere(-6.7, s * 2.6, .25, .92, 1.0)
        # aileron épais, cassé vers le bas
        H([(-4.3, s * 3.3, .35), (-1.6, s * 3.3, .35), (-4.3, s * 3.3, -.15), (-1.6, s * 3.3, -.15), (-4.9, s * 5.6, -.35), (-3.5, s * 5.6, -.35), (-4.9, s * 5.6, -.6), (-3.5, s * 5.6, -.6)], 'coque', .06)
        H([(-4.95, s * 5.2, -.18), (-3.2, s * 5.2, -.18), (-4.95, s * 5.2, -.66), (-3.2, s * 5.2, -.66), (-5.4, s * 6.0, -.3), (-3.7, s * 6.0, -.3), (-5.4, s * 6.0, -.62), (-3.7, s * 6.0, -.62)], 'franche', .06)
        pl([(-3.9, s * 3.55), (-2.2, s * 3.55), (-3.5, s * 4.9), (-4.2, s * 4.9)], .2, .1, 'clair', pente=(0, -s * .3)); C([(-1.2, s * 1.5, .8), (-1.9, s * 1.6, 1.1), (-2.7, s * 1.9, 1.15)], .1, 'gomme')
        B(.2, s * 3.1, -.75, 1.9, .7, .5, 'fonce', .08); fente(1.9, s * 1.86, .1, .34, .12, s * -13, 3, .55)
        B(-1.2, s * .8, -1.15, 5.2, .5, .4, 'fonce', .08)
    sym(cote)
    # arrière : cloison et radar
    B(-5.3, 0, -.6, .4, 2.6, 1.3, 'sombre', .06); tranchee(-5.7, -1.2, -5.3, 1.2, -.4, 12, .8); T((-4, .55, 1.2), (-4, .55, 2.6), .07, 'acier', 5); T((-4.2, .55, 1.2), (-4.2, .55, 1.95), .05, 'acier', 5); H([(-4.3, .2, 2.0), (-3.7, .2, 2.0), (-4.3, .95, 2.0), (-3.7, .95, 2.0), (-4.2, .3, 2.25), (-3.8, .85, 2.25)], 'clair', .04)
    return [('corps', partie('corps')), ('canon', canon()), ('tourelle', tourelle())]


# ------------------------------------------------------------------- 2. cargo lourd
def cargo():
    matieres(23, (.40, .185, .025), [('coque', 'blanc', 'F-112', 3.2, -2.35, 1.5), ('franche', 'noir', '4', -5.4, 1.65, .55), ('franche', 'noir', '4', -5.4, -2.45, .55)])
    # un remorqueur : bloc moteur derrière, pont de charge, tête blindée devant
    bl([(-6.3, -3.0), (-2.9, -3.3), (-2.9, 3.3), (-6.3, 3.0)], -1.3, 1.75, 'coque', haut=.5, bas=.6)
    B(-.2, 0, -1.0, 6.6, 3.0, 1.0, 'fonce', .12); treillis((-2.8, 0, .35), (3, 0, .35), 1.0, 'acier', 1.2, .12)
    # tête
    bl([(2.6, -2.7), (4.6, -2.7), (5.9, -1.7), (5.9, 1.7), (4.6, 2.7), (2.6, 2.7)], -1.25, 1.3, 'coque', haut=.55, bas=.45)
    H([(6.35, y, z) for y in (-1.8, 1.8) for z in (-.95, -.25)] + [(5.5, y, z) for y in (-2.4, 2.4) for z in (-1.15, .1)], 'franche', .1)
    for y in (-1.35, -.45, .45, 1.35): B(6.35, y, -.95, .3, .5, .75, 'sombre', .06)
    H([(4.9, s * 1.3, 1.25) for s in (-1, 1)] + [(3.0, s * 1.7, 1.25) for s in (-1, 1)] + [(4.3, s * 1.05, 2.05) for s in (-1, 1)] + [(3.1, s * 1.35, 2.15) for s in (-1, 1)], 'clair', .08)
    H([(4.98, s * 1.1, 1.4) for s in (-1, 1)] + [(4.5, s * .98, 1.95) for s in (-1, 1)] + [(4.8, s * 1.1, 1.36) for s in (-1, 1)] + [(4.3, s * .98, 1.9) for s in (-1, 1)], 'verre', .02)
    for y in (-.55, 0, .55): B(4.75, y, 1.36, .14, .1, .72, 'clair', .02, ry=-40)
    pl(rc(3.15, -1.05, 4.15, 1.05), 2.05, .12, 'franche', pente=(-.07, 0)); T((3.3, -1.1, 2.1), (3.3, -1.1, 3.3), .06, 'acier', 5)
    # conteneurs : quatre gros, arrimés, tous différents
    def boite(x, y, l, w, h, m, z=-.75):
        B(x, y, z, l, w, h, m, .07)
        for i in range(int(l / .34)): sx = x - l / 2 + .2 + i * .34; B(sx, y, z + .1, .13, w + .1, h - .2, m, .03); B(sx, y, z + h - .03, .13, w - .25, .08, m, .02)
        for dx in (-l / 2 + .08, l / 2 - .08): B(x + dx, y, z - .04, .2, w + .14, h + .1, 'acier', .03)
        B(x, y, z - .05, .22, w + .22, h + .14, 'sombre', .03)
    boite(-1.5, -2.35, 2.4, 1.75, 1.75, 'clair'); boite(1.15, -2.35, 2.4, 1.75, 1.75, 'rouge'); boite(-1.5, 2.35, 2.4, 1.75, 1.75, 'ardoise'); boite(1.15, 2.35, 2.4, 1.75, 1.5, 'franche'); boite(-.2, 0, 3.3, 1.7, 1.15, 'coque', .2)
    # dos du bloc moteur
    B(-4.6, 0, 1.55, 2.9, 2.0, .3, 'fonce', .08); tranchee(-5.9, -.9, -3.3, .9, 1.8, 26, .35)
    def cote(s):
        pl(rc(-5.9, s * 2.05 - .7, -4.3, s * 2.05 + .7), 1.7, .2, 'franche'); pl(rc(-4.15, s * 2.05 - .75, -3.2, s * 2.05 + .75), 1.7, .16, 'clair'); boul([(-5.7, s * 1.55), (-4.5, s * 1.55), (-5.7, s * 2.55), (-4.5, s * 2.55)], 1.9)
        bl([(-6.6, s * 3.0), (-3.6, s * 3.0), (-3.3, s * 3.4), (-3.3, s * 4.0), (-3.7, s * 4.4), (-6.6, s * 4.4)], -.8, .85, 'fonce', haut=.3, bas=.3)
        pl(rc(-5.2, s * 3.7 - .45, -3.8, s * 3.7 + .45), .8, .14, 'coque'); grille(-5.95, s * 3.7, .86, 1.0, .85, 5)
        tuyere(-7.9, s * 1.35, .15, 1.2, 1.5); tuyere(-7.2, s * 3.7, 0, .68, .8)
        B(-3.0, s * 3.1, -.9, .5, .7, 1.9, 'acier', .08); B(2.6, s * 2.9, -.9, .4, .7, 1.5, 'acier', .08); T((-3, s * 3.42, -.75), (2.7, s * 3.42, -.75), .16, 'acier', 8)
        fente(3.9, s * 2.72, .25, .4, .14, 0, 3, .6); B(-6.35, s * 1.35, -1.05, .5, 2.2, 2.5, 'sombre', .08)
        C([(-2.9, s * 1.2, 1.3), (-1.8, s * 1.0, 1.55), (-.4, s * 1.05, 1.42), (1.8, s * 1.0, 1.3), (2.8, s * 1.3, 1.1)], .1, 'gomme')
    sym(cote)
    # grue repliée le long du dos
    T((-3.4, .75, 1.6), (-3.4, .75, 2.5), .42, 'fonce', 10, .05); treillis((-3.4, .75, 2.75), (2.0, .75, 2.55), .55, 'franche', .8, .07); B(-3.8, .75, 2.4, .9, .8, .6, 'acier', .06); B(2.1, .75, 2.1, .45, .4, .5, 'sombre', .05)
    B(2.6, 0, -1.55, 1.8, 1.2, .5, 'fonce', .08)
    return [('corps', partie('corps')), ('canon', canon()), ('tourelle', tourelle())]


# ------------------------------------------------------------------- 3. intercepteur
def intercepteur():
    matieres(61, (.05, .115, .155), [('franche', 'blanc', '31', -3.75, 3.0, 1.0), ('franche', 'blanc', '31', -3.75, -3.6, 1.0)])
    # une lame : long nez à arête, ailes en flèche inverse épaisses, trois moteurs serrés
    H([(9.3, 0, -.1), (9.0, 0, .12)] + [(5.2, s * .72, -.1) for s in (-1, 1)] + [(5.2, s * .3, .55) for s in (-1, 1)] + [(5.0, s * .35, -.5) for s in (-1, 1)] + [(0, s * 1.15, 0) for s in (-1, 1)] + [(0, s * .6, .8) for s in (-1, 1)] + [(0, s * .7, -.6) for s in (-1, 1)], 'coque', .07)
    bl([(-4.7, -1.25), (.6, -1.2), (.6, 1.2), (-4.7, 1.25)], -.65, .95, 'coque', haut=.45, bas=.4)
    sym(lambda s: H([(8.6, s * .1, .1), (5.4, s * .55, .22), (5.4, s * .2, .5), (3.2, s * .8, .3), (3.2, s * .3, .72), (8.6, s * .1, .2), (5.4, s * .62, .3), (3.2, s * .88, .4), (5.4, s * .22, .62), (3.2, s * .32, .84)], 'clair', .04))
    B(6.0, 0, -.05, 4.6, .16, .55, 'sombre', .02, ry=5)
    H([(3.3, s * .3, .66) for s in (-1, 1)] + [(2.2, s * .52, .74) for s in (-1, 1)] + [(-.2, s * .6, .8) for s in (-1, 1)] + [(1.9, s * .3, 1.28) for s in (-1, 1)] + [(-.1, s * .36, 1.36) for s in (-1, 1)], 'fonce', .05)
    H([(3.2, s * .24, .78) for s in (-1, 1)] + [(2.1, s * .28, 1.24) for s in (-1, 1)] + [(3.05, s * .24, .9) for s in (-1, 1)] + [(2.15, s * .26, 1.32) for s in (-1, 1)], 'verre', .02); B(2.65, 0, 1.0, 1.3, .07, .1, 'clair', .015, ry=22); B(2.6, 0, .98, .09, .62, .12, 'clair', .015, ry=22)
    pl(rc(-.1, -.28, 1.7, .28), 1.31, .08, 'franche', pente=(-.035, 0)); tranchee(-1.6, -.6, -.3, .6, .9, 14, .3); B(-3.1, 0, .85, 2.6, .8, .45, 'fonce', .1); grille(-3.1, 0, 1.33, 2.2, .6, 9); pl(rc(-4.6, -.55, -4.3, .55), 1.0, .25, 'franche')
    def cote(s):
        # aile : épaisse à l'emplanture, brisée, bord franc
        H([(-4.4, s * 1.1, .42), (.5, s * 1.1, .42), (-4.4, s * 1.1, -.3), (.5, s * 1.1, -.3), (-4.2, s * 2.9, .12), (-1.6, s * 2.9, .12), (-4.2, s * 2.9, -.24), (-1.6, s * 2.9, -.24)], 'coque', .06)
        H([(-4.2, s * 2.75, .2), (-1.5, s * 2.75, .2), (-4.2, s * 2.75, -.32), (-1.5, s * 2.75, -.32), (-3.9, s * 4.8, -.32), (-3.2, s * 4.9, -.32), (-3.9, s * 4.8, -.46), (-3.2, s * 4.9, -.46)], 'franche', .05)
        H([(-1.5, s * 2.7, .06), (.7, s * 1.15, .1), (-1.7, s * 2.7, -.2), (.3, s * 1.15, -.2), (-1.1, s * 2.75, -.05), (1.0, s * 1.15, -.05)], 'clair', .03)
        pl([(-3.9, s * 1.35), (-1.0, s * 1.35), (-1.9, s * 2.55), (-3.9, s * 2.55)], .36, .1, 'fonce', pente=(0, -s * .15)); tranchee(-4.1, min(s * 1.3, s * 2.4), -3.3, max(s * 1.3, s * 2.4), .34, 8, .2)
        # dérives inclinées, trapues
        H([(-4.8, s * .85, .75), (-2.7, s * .85, .75), (-4.8, s * 1.05, .75), (-2.7, s * 1.05, .75), (-5.1, s * 1.7, 2.35), (-4.2, s * 1.7, 2.35), (-5.1, s * 1.82, 2.3), (-4.2, s * 1.82, 2.3)], 'coque', .04)
        H([(-5.12, s * 1.55, 1.95), (-3.95, s * 1.55, 1.95), (-5.12, s * 1.75, 1.9), (-3.95, s * 1.75, 1.9), (-5.2, s * 1.72, 2.42), (-4.2, s * 1.72, 2.42), (-5.2, s * 1.85, 2.38), (-4.2, s * 1.85, 2.38)], 'franche', .03)
        # entrée d'air et moteur d'épaule
        bl([(-4.8, s * .95), (-.2, s * .95), (.5, s * 1.2), (.3, s * 1.75), (-4.8, s * 1.95)], -.6, .5, 'fonce', haut=.18, bas=.2); B(.32, s * 1.42, -.38, .3, .55, .6, 'sombre', .04); [B(.45, s * 1.42, -.3 + i * .18, .1, .5, .06, 'acier', .01) for i in range(3)]
        tuyere(-5.4, s * 1.45, .0, .5, .7); fente(4.6, s * .74, .05, .3, .09, s * -6, 2, .5)
        H([(3.9, s * .7, .06), (5.0, s * .6, .06), (3.9, s * .7, -.1), (5.0, s * .6, -.1), (3.3, s * 1.75, -.12), (3.8, s * 1.75, -.12), (3.3, s * 1.75, -.2), (3.8, s * 1.75, -.2)], 'fonce', .03)
    sym(cote)
    tuyere(-5.9, 0, .25, .88, 1.3); T((-2.4, 0, 1.3), (-2.4, 0, 2.1), .04, 'acier', 5)
    return [('corps', partie('corps')), ('canon', canon(4.2)), ('tourelle', tourelle())]


# ------------------------------------------------------------------- 4. navire minier
def minier():
    matieres(83, (.42, .21, .02), [('franche', 'noir', '9', -5.85, 1.3, .55), ('franche', 'noir', '9', -5.85, -2.1, .55), ('coque', 'blanc', 'FOREUSE', .8, -1.35, 1.6)]); matiere('roche', (.10, .066, .046), usure=0, rug=.95, rouille=.2, crasse=1.2, relief=2, graine=140); matiere('minerai', (.42, .16, .035), usure=0, rug=.45, rouille=.3, relief=2, graine=141)
    bl([(-5.6, -2.5), (2.6, -2.8), (4.4, -1.9), (4.4, 1.9), (2.6, 2.8), (-5.6, 2.5)], -1.4, 1.05, 'coque', haut=.5, bas=.6)
    # collier de proue : l'anneau qui porte la foreuse
    for k in range(8):
        a = math.radians(22.5 + k * 45); y, z = math.cos(a) * 2.0, math.sin(a) * 1.75 - .1; H([(x, y * q + dy, z * q + dz) for x, q in ((3.9, 1.12), (5.3, .92)) for dy in (-.45, .45) for dz in (-.4, .4)], 'franche' if k % 2 else 'fonce', .08)
    T((3.8, 0, 0), (5.5, 0, 0), 1.5, 'sombre', 12, .08)
    def bras(s):
        H([(4.6, s * 1.35, .3), (4.6, s * 1.9, .3), (4.6, s * 1.35, -.45), (4.6, s * 1.9, -.45), (7.5, s * .95, .22), (7.5, s * 1.35, .22), (7.5, s * .95, -.3), (7.5, s * 1.35, -.3)], 'coque', .07); T((4.8, s * .75, .85), (7.2, s * .55, .75), .13, 'acier', 8); T((4.8, s * .75, .85), (6.0, s * .65, .8), .21, 'fonce', 8, .03)
    sym(bras); T((6.9, 0, 0), (7.75, 0, 0), 1.15, 'fonce', 12, .08); T((7.1, 0, 0), (7.35, 0, 0), 1.28, 'franche', 12, .04)
    def cote(s):
        # trémies : deux bennes ouvertes pleines de roche
        x0, x1 = -2.9, 2.5
        for (a, b, c, d, m) in ((x0, s * 2.5, x1, s * 2.7, 'fonce'), (x0, s * 4.15, x1, s * 4.35, 'coque')): B((a + c) / 2, (b + d) / 2, -.95, c - a, .22, 1.95 if m == 'fonce' else 1.7, m, .05)
        for x in (x0, -.2, x1): B(x, s * 3.42, -.95, .24, 1.75, 1.7, 'coque', .05)
        B(-.2, s * 3.42, -1.05, 5.5, 1.7, .4, 'fonce', .08); B(-.2, s * 4.28, .68, 5.7, .34, .2, 'franche', .04)
        for i in range(5): B(x0 + .5 + i * 1.12, s * 4.4, -.85, .2, .2, 1.45, 'acier', .03)
        for i in range(26): x, y, r = R.uniform(x0 + .45, x1 - .45), s * R.uniform(2.95, 3.9), R.uniform(.28, .55); H([(x + R.gauss(0, r * .6), y + R.gauss(0, r * .5), .35 + R.uniform(-.2, .3) + R.gauss(0, r * .45)) for _ in range(9)], 'minerai' if i % 6 == 0 else 'roche', .03)
        bl([(-6.6, s * .75), (-3.6, s * .75), (-3.6, s * 2.65), (-6.6, s * 2.65)], -.95, 1.2, 'fonce', haut=.3, bas=.3); tuyere(-7.4, s * 1.7, .15, 1.0, 1.1); pl(rc(-6.2, s * 1.7 - .7, -5.0, s * 1.7 + .7), 1.15, .16, 'franche')
        # projecteurs
        B(3.4, s * 1.75, .95, .6, .7, .55, 'fonce', .06); B(3.72, s * 1.75, 1.05, .08, .5, .34, 'feu', .01); fente(2.0, s * 2.42, .75, .3, .12, 0, 1)
        C([(1.2, s * 1.5, 1.1), (3.2, s * 1.4, 1.45), (5.2, s * 1.0, 1.25), (6.9, s * .6, .8)], .11, 'gomme'); C([(1.2, s * 1.2, 1.1), (3.2, s * 1.05, 1.35), (5.2, s * .7, 1.15), (6.9, s * .35, .95)], .08, 'rouge')
    sym(cote)
    # pont, passerelle haute
    pl(rc(-1.4, -1.5, .3, -.25), 1.0, .16, 'clair'); pl(rc(-1.4, .25, .3, 1.5), 1.0, .16, 'coque'); pl(rc(.5, -1.45, 3.0, 1.45), 1.0, .18, 'coque'); pl(rc(2.45, -1.2, 2.8, 1.2), 1.18, .06, 'franche'); tranchee(-1.4, -.25, .3, .25, 1.0, 14, .3)
    bl([(-4.9, -1.5), (-2.2, -1.5), (-1.7, -.9), (-1.7, .9), (-2.2, 1.5), (-4.9, 1.5)], .9, 2.5, 'clair', haut=.35, bas=.05, mi=.3)
    H([(-1.72, y, 1.75) for y in (-.85, .85)] + [(-2.02, y, 2.25) for y in (-.75, .75)] + [(-1.9, y, 1.7) for y in (-.85, .85)] + [(-2.2, y, 2.2) for y in (-.75, .75)], 'verre', .02); [B(-1.86, y, 1.74, .12, .09, .56, 'clair', .015, ry=-30) for y in (-.42, 0, .42)]
    pl(rc(-4.4, -.9, -2.7, .9), 2.46, .14, 'franche'); B(-4.0, .5, 2.55, .7, .6, .4, 'sombre', .05); T((-3.4, -.6, 2.5), (-3.4, -.6, 3.9), .06, 'acier', 5); H([(-3.7, -.95, 3.3), (-3.1, -.95, 3.3), (-3.7, -.25, 3.3), (-3.1, -.25, 3.3), (-3.6, -.85, 3.5), (-3.2, -.35, 3.5)], 'clair', .03)
    [fente(-3.0, s * 1.5, 1.35, .3, .14, 0, 3, .55) for s in (-1, 1)]; B(-.5, 0, -1.75, 7.5, 1.4, .5, 'fonce', .1)
    corps = partie('corps')
    # foret : origine au pied, dents en hélice
    T((0, 0, 0), (3.2, 0, 0), .95, 'acier', 14, .03, .08)
    for i in range(46): t = i / 46; a = t * 15; r = .95 * (1 - t * .9); x = t * 3.0 + .1; H([(x + dx, math.cos(a + da) * (r + q), math.sin(a + da) * (r + q)) for dx, da, q in ((-.12, -.2, -.08), (-.12, .22, -.08), (.14, -.2, -.1), (.14, .22, -.1), (.12, .05, .26 * (1 - t * .6)), (-.02, .05, .26 * (1 - t * .6)))], 'fonce' if i % 3 else 'clair', .02)
    T((-.1, 0, 0), (.18, 0, 0), 1.08, 'fonce', 12, .04); foret = partie('foret')
    return [('corps', corps), ('canon', canon()), ('tourelle', tourelle()), ('foret', foret)]


# ------------------------------------------------------------------- 5. épave relevée
def epave():
    matieres(37, (.30, .235, .14), [('clair', 'noir', '0', -6.6, .95, .6), ('coque', 'blanc', 'AURORE', 2.0, -1.45, 1.2)])
    # un squelette de croiseur : échine, côtes, blindage qui manque d'un côté, lanterne en proue
    H([(-7.0, y, z) for y in (-.5, .5) for z in (-.5, .5)] + [(4, y, z) for y in (-.6, .6) for z in (-.45, .6)], 'fonce', .08); treillis((-5.8, 0, .95), (2.6, 0, .95), .55, 'acier', .8, .07)
    for i in range(9):
        x = -5.6 + i * .98; w = 1.75 - abs(i - 4.4) * .09
        for s in (-1, 1):
            P = [(x, s * .3, 1.12), (x + .1, s * w * .75, .95), (x + .16, s * w, .2), (x + .1, s * w * .8, -.7), (x, s * .35, -.95)]
            for a, b in zip(P, P[1:]): H([(p[0] + dx, p[1] + dy, p[2] + dz) for p in (a, b) for dx in (-.13, .13) for dy, dz in ((-.09, 0), (.09, 0), (0, -.09), (0, .09))], 'clair' if i % 3 else 'acier', .02)
    # réservoirs entre les côtes
    for x, y, m in ((-4.4, -.85, 'ardoise'), (-4.4, .85, 'rouge'), (-1.7, -.85, 'rouge'), (-1.7, .85, 'coque')): T((x - 1.1, y, .05), (x + 1.1, y, .05), .58, m, 10, .08); [T((x + d - .07, y, .05), (x + d + .07, y, .05), .64, 'acier', 10, .02) for d in (-.75, .75)]
    # ce qui reste du blindage : gauche presque entier, droite arrachée
    for x0, x1, m in ((-5.7, -3.9, 'coque'), (-3.75, -1.8, 'clair'), (-1.65, .1, 'coque')): H([(x, y, z) for x in (x0, x1) for y, z in ((.55, 1.22), (1.45, 1.05), (1.95, .25), (.55, 1.36), (1.5, 1.2), (2.12, .3))], m, .05)
    H([(-5.6, y, z) for y, z in ((-.7, 1.2), (-1.5, 1.05), (-.7, 1.34), (-1.55, 1.18))] + [(-4.2, y, z) for y, z in ((-.7, 1.2), (-1.25, 1.1), (-.7, 1.34), (-1.3, 1.22))], 'clair', .04); H([(-1.5, -1.9, .3), (.1, -2.0, .2), (-1.2, -1.6, .95), (-.3, -1.65, .9), (-1.5, -2.05, .3), (.1, -2.15, .2), (-1.2, -1.75, 1.0)], 'coque', .04)
    # proue : la tête et sa lanterne
    bl([(1.9, -1.7), (3.8, -1.65), (5.0, -1.0), (5.0, 1.0), (3.8, 1.65), (1.9, 1.7)], -.85, .95, 'coque', haut=.4, bas=.4)
    H([(3.7, s * .6, .9) for s in (-1, 1)] + [(2.2, s * .85, .9) for s in (-1, 1)] + [(3.2, s * .45, 1.38) for s in (-1, 1)] + [(2.25, s * .6, 1.45) for s in (-1, 1)], 'fonce', .05); H([(3.72, s * .5, 1.0) for s in (-1, 1)] + [(3.32, s * .42, 1.34) for s in (-1, 1)] + [(3.55, s * .5, 1.0) for s in (-1, 1)] + [(3.2, s * .42, 1.3) for s in (-1, 1)], 'verre', .015)
    pl([(3.95, -.9), (4.6, -.7), (4.6, .7), (3.95, .9)], .86, .14, 'clair', pente=(-.25, 0)); T((4.8, 0, 0), (5.7, 0, 0), 1.05, 'fonce', 10, .07); T((5.55, 0, 0), (5.78, 0, 0), 1.15, 'clair', 10, .04); T((5.7, 0, 0), (5.83, 0, 0), .82, 'froid', 16)
    for i in range(5): a = math.radians(i * 72 + 18); H([(5.6, math.cos(a + d) * 1.1, math.sin(a + d) * 1.1) for d in (-.12, .12)] + [(5.6, math.cos(a + d) * 1.28, math.sin(a + d) * 1.28) for d in (-.12, .12)] + [(6.9, math.cos(a + d) * .95, math.sin(a + d) * .95) for d in (-.07, .07)], 'fonce', .03)
    def cote(s):
        bl([(-7.6, s * .55), (-4.9, s * .55), (-4.6, s * .9), (-4.6, s * 1.7), (-4.9, s * 2.1), (-7.6, s * 2.1)], -.85, 1.0, 'coque' if s > 0 else 'fonce', haut=.3, bas=.3)
        pl(rc(-7.2, s * 1.33 - .5, -5.3, s * 1.33 + .5), .95, .14, 'clair' if s > 0 else 'rouge'); tuyere(-8.4, s * 1.3, .1, .95, 1.1); grille(-4.95, s * 1.33, 1.02, .5, .8, 3)
        H([(-6.4, s * 1.9, .3), (-3.6, s * 1.9, .3), (-6.4, s * 1.9, -.1), (-3.6, s * 1.9, -.1), (-6.6, s * 4.4, .05), (-5.3, s * 4.4, .05), (-6.6, s * 4.4, -.15), (-5.3, s * 4.4, -.15)], 'fonce' if s > 0 else 'coque', .05)
        if s > 0: H([(-6.7, 4.1, .16), (-5.1, 4.1, .16), (-6.7, 4.1, -.24), (-5.1, 4.1, -.24), (-7.0, 5.0, .06), (-5.9, 5.0, .06), (-7.0, 5.0, -.2), (-5.9, 5.0, -.2)], 'clair', .04)
        else: [T((-6.4 + i * .45, -4.3, 0), (-6.5 + i * .4, -4.9 - (i % 2) * .3, -.05), .05, 'acier', 5) for i in range(4)]
        C([(2.2, s * 1.1, .8), (.6, s * 1.5, 1.15), (-2.4, s * 1.3, 1.15), (-4.8, s * 1.3, 1.1)], .09, 'gomme' if s > 0 else 'rouge'); fente(3.4, s * 1.64, .15, .3, .1, 0, 2, .5, 'froid')
        T((1.2, s * 1.4, .5), (1.2, s * 3.1, .8), .05, 'acier', 5); T((.7, s * 3.0, .8), (1.8, s * 3.0, .8), .04, 'acier', 5)
    sym(cote); T((-3.6, 0, 1.1), (-3.6, 0, 2.0), .09, 'acier', 6); B(-3.6, 0, 1.05, .7, .7, .3, 'fonce', .05)
    return [('corps', partie('corps')), ('canon', canon()), ('tourelle', tourelle())]


VAISSEAUX = {'canonniere': canonniere, 'cargo': cargo, 'intercepteur': intercepteur, 'minier': minier, 'epave': epave}
