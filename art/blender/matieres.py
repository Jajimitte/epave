"""Matières procédurales des créatures (B4), cuites ensuite en textures.

Chaque matière est un Principled BSDF dont la couleur, la rugosité, le métal
et l'émission sont faits de nœuds (bruit, voronoï, pointiness, occlusion).
Règle pour la cuisson : l'émission garde une force de 1 et une couleur <= 1 ;
l'intensité réelle de la lueur se règle dans le jeu (emissiveIntensity).
"""
import bpy
import kit


# ---------- petits outils de nœuds ----------
class G:
    def __init__(self, m):
        self.nt = m.node_tree; self.b = self.nt.nodes['Principled BSDF']
        self.b.inputs['Emission Strength'].default_value = 1.0

    def n(self, t, **kw):
        node = self.nt.nodes.new(t)
        for k, v in kw.items(): setattr(node, k, v)
        return node

    def L(self, a, b): self.nt.links.new(a, b)

    def _in(self, sock, v):
        if isinstance(v, (int, float)): sock.default_value = v
        elif isinstance(v, tuple): sock.default_value = v + (1,) if len(v) == 3 else v
        else: self.L(v, sock)

    def math(self, op, a, b=None, clamp=False):
        n = self.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        self._in(n.inputs[0], a)
        if b is not None: self._in(n.inputs[1], b)
        return n.outputs[0]

    def rng(self, v, lo, hi, a=0.0, b=1.0):
        n = self.n('ShaderNodeMapRange', clamp=True); self._in(n.inputs['Value'], v)
        n.inputs['From Min'].default_value = lo; n.inputs['From Max'].default_value = hi
        n.inputs['To Min'].default_value = a; n.inputs['To Max'].default_value = b
        return n.outputs[0]

    def coord(self, scale=(1, 1, 1), warp=0.0, wscale=2.0):
        tc = self.n('ShaderNodeTexCoord'); v = tc.outputs['Object']
        if scale != (1, 1, 1):
            mp = self.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale
            self.L(v, mp.inputs['Vector']); v = mp.outputs[0]
        if warp:
            nz = self.n('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = wscale
            self.L(v, nz.inputs['Vector'])
            c = self.n('ShaderNodeVectorMath', operation='SUBTRACT'); self.L(nz.outputs['Color'], c.inputs[0])
            c.inputs[1].default_value = (.5, .5, .5)
            s = self.n('ShaderNodeVectorMath', operation='SCALE'); self.L(c.outputs[0], s.inputs[0]); s.inputs['Scale'].default_value = warp
            a = self.n('ShaderNodeVectorMath', operation='ADD'); self.L(v, a.inputs[0]); self.L(s.outputs[0], a.inputs[1])
            v = a.outputs[0]
        return v

    def noise(self, scale, detail=6, rough=.6, vec=None):
        n = self.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
        if vec is not None: self.L(vec, n.inputs['Vector'])
        return n.outputs['Fac']

    def voro(self, scale, feature='F1', out='Distance', vec=None, rand=1.0):
        n = self.n('ShaderNodeTexVoronoi', feature=feature); n.inputs['Scale'].default_value = scale
        n.inputs['Randomness'].default_value = rand
        if vec is not None: self.L(vec, n.inputs['Vector'])
        return n.outputs[out]

    def mix(self, fac, a, b):
        m = self.n('ShaderNodeMix', data_type='RGBA')
        A = [s for s in m.inputs if s.name == 'A' and s.type == 'RGBA'][0]
        B = [s for s in m.inputs if s.name == 'B' and s.type == 'RGBA'][0]
        self._in(m.inputs[0], fac); self._in(A, a); self._in(B, b)
        return [s for s in m.outputs if s.type == 'RGBA'][0]

    def ao(self, dist=.3):
        a = self.n('ShaderNodeAmbientOcclusion'); a.inputs['Distance'].default_value = dist; a.samples = 8
        return a.outputs['AO']

    def point(self):
        return self.n('ShaderNodeNewGeometry').outputs['Pointiness']

    def out(self, col=None, rough=None, metal=None, emit=None):
        b = self.b
        if col is not None: self._in(b.inputs['Base Color'], col)
        if rough is not None: self._in(b.inputs['Roughness'], rough)
        if metal is not None: self._in(b.inputs['Metallic'], metal)
        if emit is not None: self._in(b.inputs['Emission Color'], emit)
        else: b.inputs['Emission Color'].default_value = (0, 0, 0, 1)


def _new(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    kit.MATS[name] = m
    return m, G(m)


def veines(g, scale=5.0, width=.022, amount=.5, warp=.5):
    """masque de veines : bords de cellules voronoï déformées, par plaques"""
    v = g.coord(warp=warp, wscale=1.6)
    e = g.voro(scale, 'DISTANCE_TO_EDGE', vec=v)
    lines = g.rng(e, width, 0.0)
    fine = g.rng(g.voro(scale * 2.7, 'DISTANCE_TO_EDGE', vec=v), width * .6, 0.0)
    patch = g.rng(g.noise(1.8, 4, .5), 1 - amount - .08, 1 - amount + .08)
    return g.math('MULTIPLY', g.math('MAXIMUM', lines, g.math('MULTIPLY', fine, .55)), patch, clamp=True)


VIOLET = (.62, .16, 1.0)


# ---------- essaim ----------
def carapace(name='carapace', vein=.55, base=(.032, .011, .045)):
    """chitine violet sombre, plaques, arêtes claires, veines violettes émissives"""
    m, g = _new(name)
    v = g.coord()
    cells = g.voro(9, 'DISTANCE_TO_EDGE', vec=v)
    groove = g.rng(cells, .035, 0.0)
    nz = g.noise(7, 8, .65)
    col = g.mix(nz, (.006, .004, .01), base)
    col = g.mix(g.rng(g.point(), .5, .56), col, tuple(c * 3.2 for c in base))   # arêtes usées
    col = g.mix(groove, col, (.004, .002, .006))
    occ = g.ao(.25)
    col = g.mix(g.rng(occ, .9, .3), col, (.003, .001, .004))
    vm = veines(g, 5.0, .02, vein)
    col = g.mix(vm, col, (.3, .09, .42))
    rough = g.math('ADD', .24, g.math('MULTIPLY', nz, .16))
    rough = g.math('ADD', rough, g.math('MULTIPLY', groove, .35), clamp=True)
    emit = g.mix(vm, (0, 0, 0), VIOLET)
    g.out(col, rough, .08, emit)
    return m


def chair(name='chair', glow=.08, vein=.6):
    """chair de l'essaim : violette, humide, veinée, légèrement luminescente"""
    m, g = _new(name)
    nz = g.noise(4, 8, .6)
    bl = g.rng(g.voro(6, 'F1', vec=g.coord(warp=.4)), .0, .5)
    col = g.mix(nz, (.04, .008, .036), (.15, .028, .12))
    col = g.mix(bl, (.2, .045, .16), col)
    col = g.mix(g.rng(g.ao(.2), .9, .3), col, (.02, .004, .02))
    vm = veines(g, 4.0, .03, vein, .7)
    col = g.mix(vm, col, (.3, .08, .42))
    rough = g.math('ADD', .16, g.math('MULTIPLY', nz, .2))
    base_glow = g.mix(bl, (glow * .5, glow * .1, glow * .7), (glow * .15, 0, glow * .25))
    emit = g.mix(vm, base_glow, VIOLET)
    g.out(col, rough, 0.0, emit)
    return m


def oeil(name='oeil', c=(.95, .62, 1.0)):
    m, g = _new(name)
    r = g.voro(40, 'F1', vec=g.coord())
    k = g.rng(r, 0.0, .5, 1.0, .65)
    emit = g.mix(k, (c[0] * .5, c[1] * .3, c[2] * .6), c)
    g.out((.5, .3, .6), .04, 0.0, emit)
    return m


def os_(name='os', tip=(.012, .006, .012)):
    """griffes et mandibules : os violacé qui noircit vers la pointe"""
    m, g = _new(name)
    nz = g.noise(14, 6, .6)
    col = g.mix(nz, (.08, .055, .06), (.14, .1, .1))
    col = g.mix(g.rng(g.point(), .5, .6), col, (.24, .2, .19))
    col = g.mix(g.rng(g.ao(.15), .9, .3), col, tip)
    g.out(col, g.math('ADD', .32, g.math('MULTIPLY', nz, .2)), 0.0)
    return m


# ---------- carcasse ----------
def combinaison(name='combi', base=(.15, .068, .03)):
    """combinaison de travail usée : toile orange passé, crasse, taches sombres, accrocs"""
    m, g = _new(name)
    v = g.coord()
    weave = g.math('MULTIPLY', g.noise(140, 2, .5, vec=v), .5)
    nz = g.noise(3, 8, .65)
    col = g.mix(nz, tuple(c * .55 for c in base), base)
    col = g.mix(weave, col, tuple(c * .7 for c in base))
    stains = g.rng(g.noise(2.2, 8, .7), .55, .62)
    col = g.mix(stains, col, (.025, .012, .01))                       # sang séché, cambouis
    rot = g.rng(g.noise(5, 6, .7), .62, .66)
    col = g.mix(rot, col, (.12, .03, .12))                           # contamination violette
    col = g.mix(g.rng(g.ao(.3), .95, .25), col, (.01, .008, .006))
    col = g.mix(g.rng(g.point(), .52, .58), col, tuple(min(1, c * 1.8) for c in base))  # usure des plis
    rough = g.math('SUBTRACT', .9, g.math('MULTIPLY', stains, .3))
    emit = g.mix(g.math('MULTIPLY', rot, veines(g, 6, .02, .7)), (0, 0, 0), VIOLET)
    g.out(col, rough, 0.0, emit)
    return m


def coque_peinte(name, base, metal=.25, rough=.5, chip=.53, chipcol=(.3, .3, .31), grime=1.0, scorch=0.0, taches=.66):
    """métal ou plastique peint usé (casque, drone) : éclats, crasse, coulures, brûlures"""
    m, g = _new(name)
    pt = g.math('ADD', g.point(), g.math('MULTIPLY', g.math('SUBTRACT', g.noise(26, 8, .7), .5), .08))
    ch = g.rng(pt, chip, chip + .025)
    spots = g.math('MULTIPLY', g.rng(g.noise(9, 10, .75), taches, taches + .04), .7)
    scr = g.math('MULTIPLY', g.rng(g.noise(30, 4, .5, vec=g.coord((1, 1, 18))), .72, .74), .6)
    wear = g.math('MAXIMUM', g.math('MAXIMUM', ch, spots), scr)
    n3 = g.noise(5, 6, .6)
    gr = g.math('MULTIPLY', g.rng(g.math('SUBTRACT', g.math('MULTIPLY', g.ao(.35), 1.25), g.math('MULTIPLY', n3, .35)), .85, .2), grime, clamp=True)
    streak = g.rng(g.noise(6, 8, .6, vec=g.coord((3, 3, .5))), .5, .8)
    col = g.mix(g.math('MULTIPLY', streak, .3), base, tuple(c * .55 for c in base))
    col = g.mix(gr, col, (.012, .01, .008))
    if scorch:
        sc = g.rng(g.noise(1.6, 8, .7), 1 - scorch, 1 - scorch + .1)
        col = g.mix(sc, col, (.008, .007, .006))
    col = g.mix(wear, col, chipcol)
    met = g.math('ADD', metal, g.math('MULTIPLY', wear, .75 - metal), clamp=True)
    rv = g.math('ADD', rough, g.math('MULTIPLY', g.math('SUBTRACT', n3, .5), .3))
    rv = g.math('ADD', rv, g.math('MULTIPLY', gr, .3))
    rv = g.math('SUBTRACT', rv, g.math('MULTIPLY', wear, .25), clamp=True)
    g.out(col, rv, met)
    return m


def visiere_fendue(name='visiere'):
    """verre sombre fendu : la lueur violette de l'essaim filtre par les fissures"""
    m, g = _new(name)
    v = g.coord(warp=.25, wscale=3)
    e = g.voro(7, 'DISTANCE_TO_EDGE', vec=v)
    crack = g.rng(e, .018, 0.0)
    band = g.rng(g.noise(1.3, 3, .5), .45, .55)
    k = g.math('MULTIPLY', crack, band, clamp=True)
    col = g.mix(k, (.008, .008, .012), (.2, .1, .3))
    emit = g.mix(k, (.02, .004, .03), VIOLET)
    g.out(col, g.math('ADD', .04, g.math('MULTIPLY', k, .5)), .4, emit)
    return m


def peau_morte(name='peau'):
    m, g = _new(name)
    nz = g.noise(9, 8, .6)
    col = g.mix(nz, (.06, .05, .055), (.13, .1, .11))
    vm = veines(g, 7, .025, .75)
    col = g.mix(vm, col, (.25, .07, .32))
    col = g.mix(g.rng(g.ao(.15), .9, .3), col, (.01, .006, .01))
    g.out(col, g.math('ADD', .5, g.math('MULTIPLY', nz, .2)), 0.0, g.mix(vm, (0, 0, 0), (.45, .1, .75)))
    return m


# ---------- sentinelle ----------
def danger(name='danger'):
    """bandes jaunes et noires écaillées"""
    m, g = _new(name)
    w = g.n('ShaderNodeTexWave', wave_type='BANDS'); w.inputs['Scale'].default_value = 7
    w.bands_direction = 'DIAGONAL'
    g.L(g.coord(), w.inputs['Vector'])
    st = g.rng(w.outputs['Fac'], .48, .52)
    col = g.mix(st, (.42, .27, .02), (.015, .014, .012))
    wear = g.math('MAXIMUM', g.rng(g.noise(18, 8, .7), .62, .66), g.rng(g.point(), .53, .56))
    col = g.mix(wear, col, (.25, .25, .26))
    col = g.mix(g.rng(g.ao(.3), .9, .3), col, (.01, .01, .008))
    g.out(col, .55, g.math('MULTIPLY', wear, .8))
    return m


def lueur(name, c, base=(.3, .05, .03), rough=.1):
    m, g = _new(name)
    r = g.voro(30, 'F1', vec=g.coord())
    k = g.rng(r, 0.0, .5, 1.0, .7)
    g.out(base, rough, 0.0, g.mix(k, tuple(x * .45 for x in c), c))
    return m
