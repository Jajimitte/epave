"""Portraits du Phare et de la Baie : les gens de la base et les équipages, dans l'atelier d'equipage.py.
   EPAVE_MH=... EPAVE_TETES=dossier python3 portraits.py SORTIE [noms...]  ->  SORTIE/<nom>.png (720 x 900)
   Têtes préparées avant par outils/visages/visages.py (EPAVE_ATLAS=1536, EPAVE_TETES=dossier).
   Une ligne par personne dans GENS_P : habits, coiffure, port de tête, regard, lumière, lieu."""
import os; os.environ.setdefault('DENS', '3.5')
import sys, time
import equipage as Q
from equipage import *
sys.path.insert(0, Q.VIS)
from personnages import PERSONNAGES
from recrues import RECRUES
from gens import tanner
TOUS = {**PERSONNAGES, **RECRUES}; tanner(TOUS); EQUIPAGES.update(TOUS)
# De près, des mèches plus fines et bien plus serrées que dans le jeu.
_fo = Q.fourrure; Q.fourrure = lambda v, n, F_, poids, mat='fourrure', long=.055, combien=620, larg=.026, *a, **k: _fo(v, n, F_, poids, mat, long, int(combien * 3.6), larg * .37, *a, **k)
_ch = Q.chevelure; Q.chevelure = chevelure = lambda H, mat, long=.16, sens='arriere', combien=330, larg=.020, **k: _ch(H, mat, long, sens, int(combien * 2.4), larg * .52, **k)
_ba = Q.barbe; Q.barbe = barbe = lambda H, mat, long=.07, combien=190, larg=.013, **k: _ba(H, mat, long, int(combien * 2.2), larg * .58, **k)
Q.IRIS = .5; Q.P_.RAIE = 1
CH = dict(noir='chev_noir', brun='chev_brun', chatain='chev_brun', blond='chev_blond', gris='chev_gris', roux='chev_roux')

# Lumières : (couleur, force) de la lampe principale, du contre-jour gauche, du contre-jour droit ; côté de la principale.
LUM = dict(feu=((1, .66, .38), 1.0, (.45, .62, .80), .9, (1, .42, .16), 1.2), jour=((1, .90, .78), 1.0, (1, .50, .22), 1.1, (.55, .72, .85), .7), froid=((.80, .90, 1), .95, (1, .46, .18), 1.3, (.40, .60, .80), .8),
           braise=((1, .56, .28), 1.0, (1, .30, .10), 1.4, (.50, .62, .70), .6), clair=((.98, .94, .86), 1.15, (.60, .74, .82), .8, (1, .60, .30), .9))


# La tête, en degrés : presque personne ne regarde l'objectif bien en face ; les yeux, eux, y reviennent.
tourner = lambda d: d * 1.55 + (6 if d >= 0 else -6)

def P_(pose='repos', t='cuir', g=None, col=False, plis=.012, four=None, ep=(), pl=None, ec=None, s=(), dents=False, cap=None, bon=None, lun=False, mic=0, cache=0, c='noir', l=.16, sens='arriere', ras=None, crete=False, n=(), b=None, corps=0, tete=0, haut=0, penche=0, oeil=(0, 0), lum='feu', cote=1, lieu=0, onde=.07):
    return dict(locals())


GENS_P = {
    # --- Le Phare
    'ilse': P_('mains', 'toile_k', four=('collet', 'fourrure_g', dict(long=.05, combien=520)), dents=True, c='gris', l=.24, sens='raie', corps=22, tete=8, haut=-4, oeil=(8, 0), lum='feu', lieu=1),
    'maren': P_('ceinture', 'toile_o', g='cuir_n', four=('mantelet', 'fourrure_n', dict(bas=.09, cote=1, long=.07, combien=620)), ep=((-1, 'tole_i'),), s=((.12, .02, -.13, .10),), c='noir', l=.15, n='nuque', corps=-20, tete=-6, haut=2, oeil=(-6, 0), lum='braise', cote=-1, lieu=2),
    'aron': P_('repos', 'toile_b', four=('mantelet', 'fourrure_g', dict(bas=.08, long=.07, combien=820)), mic=1, c='chatain', l=.20, sens='raie', b=(.085, 300, 1.8, 0), corps=26, tete=14, haut=-3, oeil=(14, 4), lum='froid', lieu=0, onde=.14),
    'hesse': P_('croises', 'toile_c', col=True, four=('collet', 'fourrure_n', dict(long=.035)), s=((-.12, .045, .17, .06),), c='noir', l=.12, n='nuque', corps=-24, tete=-14, haut=-2, oeil=(-12, 0), lum='clair', cote=-1, lieu=3),
    'orvel': P_('ceinture', 'cuir', g='cuir_n', ep=((1, 'tole_i'),), s=((.09, .03, .10, .04), (-.09, .03, -.10, .04)), lun=True, c='gris', b=(.105, 380, 1.7, 2), corps=16, tete=4, haut=3, oeil=(4, 0), lum='braise', lieu=2),
    'vasko': P_('mains', 'cuir_n', col=True, dents=True, four=('mantelet', 'fourrure_n', dict(bas=.05, long=.05, combien=560)), cap='cuir_n', corps=-30, tete=-12, haut=-8, penche=3, oeil=(-14, -4), lum='froid', cote=-1, lieu=3),
    'rhea': P_('croises', 'toile_f', pl='tole_o', four=('collet', 'fourrure', dict(long=.05, combien=480)), ep=((1, 'tole_o'), (-1, 'tole_o')), c='brun', l=.19, crete=True, n='tempes', corps=22, tete=10, haut=3, oeil=(6, 0), lum='jour', lieu=0),
    # --- La Baie : elles
    'r-ilse': P_('repos', 'toile_b', four=('collet', 'fourrure_g', dict(long=.05, combien=500)), s=((.12, .02, -.13, .10),), c='blond', l=.24, sens='raie', n='devant', corps=-16, tete=-4, oeil=(-4, 0), lum='jour', cote=-1, lieu=1),
    'r-maren': P_('ceinture', 'cuir', ec='cuir_n', four=('mantelet', 'fourrure', dict(bas=.10, long=.07, combien=820)), c='roux', l=.20, n='nuque', corps=20, tete=6, haut=2, oeil=(4, 0), lum='feu', lieu=2),
    'r-sanna': P_('mains', 'toile_g', g='cuir', four=('collet', 'fourrure_n', dict(long=.04)), lun=True, c='noir', l=.15, corps=26, tete=16, haut=-3, oeil=(16, 2), lum='clair', lieu=0),
    'r-edda': P_('croises', 'cuir_n', col=False, four=('mantelet', 'fourrure_g', dict(bas=.10, long=.07, combien=860)), dents=True, c='gris', l=.24, sens='raie', n='devant', corps=-24, tete=-10, haut=-2, oeil=(-8, 0), lum='froid', cote=-1, lieu=3),
    'r-vesna': P_('ceinture', 'toile_f', pl='tole_i', ep=((-1, 'tole_i'),), four=('mantelet', 'fourrure_n', dict(bas=.10, cote=1, long=.07, combien=580)), c='brun', l=.20, crete=True, n='tempes', corps=18, tete=2, haut=4, oeil=(2, 0), lum='braise', lieu=2),
    'r-tove': P_('repos', 'toile_c', four=('mantelet', 'fourrure', dict(bas=.12, long=.065, combien=900)), c='roux', l=.26, sens='raie', corps=-26, tete=-14, haut=-6, penche=-3, oeil=(-14, 3), lum='jour', cote=-1, lieu=1, onde=.18),
    'r-halla': P_('ceinture', 'laine', g='cuir', s=((-.12, .03, .15, .08),), four=('collet', 'fourrure_g', dict(long=.05, combien=520)), c='gris', l=.17, n='couronne', corps=14, tete=2, haut=1, oeil=(0, 0), lum='feu', lieu=1),
    'r-runa': P_('croises', 'cuir', four=('mantelet', 'fourrure_n', dict(bas=.09, long=.07, combien=860)), dents=True, c='noir', l=.24, sens='raie', n='devant', corps=-18, tete=-4, haut=3, oeil=(-2, 0), lum='braise', cote=-1, lieu=3),
    'r-oda': P_('dos', 'toile_r', four=('mantelet', 'fourrure', dict(bas=.06, long=.055, combien=760)), ep=((1, 'tole_i'),), c='noir', l=.10, n='serrees', corps=24, tete=10, haut=2, oeil=(8, 0), lum='jour', lieu=0),
    'r-yara': P_('ceinture', 'toile_o', g='cuir_n', ep=((-1, 'tole_o'),), four=('collet', 'fourrure_n', dict(long=.045, combien=460)), c='noir', l=.12, n='serrees', corps=-22, tete=-8, haut=4, oeil=(-6, 0), lum='feu', cote=-1, lieu=2),
    'r-liv': P_('repos', 'cuir_n', col=True, s=((.12, .02, -.13, .10),), four=('mantelet', 'fourrure', dict(bas=.10, cote=-1, long=.07, combien=600)), c='chatain', ras=.5, corps=20, tete=-4, haut=1, oeil=(-6, 0), lum='froid', lieu=3),
    'r-nell': P_('mains', 'toile_k', bon='laine', mic=1, four=('collet', 'fourrure', dict(long=.045, combien=460)), c='brun', l=.20, n='devant', corps=-20, tete=-12, haut=-2, oeil=(-10, 0), lum='clair', cote=-1, lieu=0),
    # --- La Baie : eux
    'r-arvo': P_('repos', 'toile_b', four=('mantelet', 'fourrure_g', dict(bas=.09, long=.07, combien=820)), c='gris', l=.20, sens='raie', b=(.070, 280, 1.6, 1), corps=-24, tete=-16, haut=-3, oeil=(-14, 3), lum='froid', cote=-1, lieu=0),
    'r-bram': P_('ceinture', 'cuir', ec='cuir_n', ep=((1, 'tole_i'), (-1, 'tole_i')), four=('mantelet', 'fourrure', dict(bas=.07, long=.075, combien=820)), c='roux', l=.20, b=(.115, 420, 1.7, 2), corps=16, tete=2, haut=4, oeil=(0, 0), lum='feu', lieu=2),
    'r-cassel': P_('croises', 'toile_f', pl='tole_b', four=('collet', 'fourrure_n', dict(long=.034, combien=500)), c='noir', l=.11, n='serrees', b=(.028, 260, 1.4, 0), corps=22, tete=12, haut=2, oeil=(8, 0), lum='jour', lieu=1),
    'r-dag': P_('ceinture', 'laine', g='cuir_n', s=((.09, .03, .10, .04), (-.09, .03, -.10, .04)), four=('mantelet', 'fourrure_n', dict(bas=.10, cote=-1, long=.075, combien=620)), lun=True, c='chatain', ras=.45, b=(.050, 320, 1.4, 0), corps=-16, tete=-2, haut=3, oeil=(0, 0), lum='braise', cote=-1, lieu=3),
    'r-evrard': P_('mains', 'toile_k', four=('mantelet', 'fourrure_g', dict(bas=.09, long=.07, combien=860)), dents=True, c='gris', l=.22, sens='raie', b=(.110, 420, 1.9, 1), corps=24, tete=10, haut=-5, oeil=(8, 0), lum='feu', lieu=1),
    'r-ivo': P_('repos', 'toile_g', g='cuir', bon='laine', c='brun', l=.14, sens='raie', four=('collet', 'fourrure_g', dict(long=.04)), corps=-26, tete=-16, haut=-4, penche=-3, oeil=(-12, 3), lum='clair', cote=-1, lieu=0),
    'r-joren': P_('croises', 'cuir_n', ep=((-1, 'tole_b'),), four=('mantelet', 'fourrure', dict(bas=.10, cote=1, long=.075, combien=640)), c='noir', l=.22, sens='arriere', n='tempes', b=(.040, 320, 1.4, 0), corps=20, tete=6, haut=3, oeil=(4, 0), lum='braise', lieu=2),
    'r-milo': P_('ceinture', 'toile_o', g='cuir', mic=1, four=('collet', 'fourrure', dict(long=.034, combien=520)), c='blond', l=.17, sens='raie', b=(.030, 260, 1.4, 0), corps=-14, tete=2, haut=-1, oeil=(2, 0), lum='jour', cote=-1, lieu=1, onde=.20),
    'r-teodor': P_('dos', 'cuir', four=('mantelet', 'fourrure_n', dict(bas=.08, long=.07, combien=860)), cache=-1, c='brun', l=.21, b=(.075, 340, 1.6, 1), corps=18, tete=8, haut=2, oeil=(4, 0), lum='feu', lieu=3),
    'r-varen': P_('mains', 'toile_f', cap='cuir_n', s=((.12, .02, -.13, .10),), c='noir', ras=.5, b=(.018, 260, 1.2, 0), corps=-28, tete=-12, haut=-6, oeil=(-12, -2), lum='froid', cote=-1, lieu=3),
    'r-yann': P_('ceinture', 'toile_b', ec='cuir', four=('collet', 'fourrure_n', dict(long=.034, combien=520)), c='noir', l=.20, crete=True, n='chignon', b=(.045, 200, 1.9, 0), corps=20, tete=4, haut=2, oeil=(2, 0), lum='jour', lieu=0),
    'r-osk': P_('croises', 'toile_r', g='cuir_n', ep=((1, 'tole_i'),), four=('mantelet', 'fourrure_g', dict(bas=.10, cote=-1, long=.075, combien=640)), c='gris', b=(.085, 420, 1.6, 0), corps=-18, tete=-4, haut=4, oeil=(-2, 0), lum='braise', cote=-1, lieu=2),
}
# Les équipages gardent les habits d'equipage.py : seulement le port, la lumière, le lieu.
PORT = dict(seraphin=(22, 8, 0, 'feu', 1, 1), nour=(-20, -6, 2, 'braise', -1, 2), basile=(14, 0, 4, 'feu', 1, 1), ade=(-24, -10, 2, 'jour', -1, 0), tomas=(26, 16, -7, 'froid', 1, 3), lise=(-18, -8, -2, 'clair', -1, 3),
            corvin=(20, 4, 4, 'froid', 1, 0), mirek=(-16, 0, 3, 'braise', -1, 0), yse=(26, 14, -5, 'clair', 1, 3), oriane=(-20, -6, -3, 'feu', -1, 1), anselme=(18, 0, -4, 'braise', 1, 3))


def habiller(nom, p):
    C = personne(nom, p['pose']); w = Z(C, 'spine05'); sh = Z(C, 'upperarm01.L'); torse(C, p['t'], -.02, .022, plis=p['plis'], col=p['col'], gilet=p['g']); gants(C, 'cuir_n'); bracelets(C, 'cuir')
    if not p['col'] and not p['g'] and not p['pl'] and not p['ec']: finitions(C, p['t'])
    if p['ec']: ecailles(C, p['ec'], w + .10, sh - .06, .15, 6)
    if p['pl']: plastron(C, p['pl'])
    for x0, z0, x1, z1 in p['s']: sangle(C, [(x0, sh + z0), ((x0 + x1) / 2, (sh + z0 + w + z1) / 2), (x1, w + z1)], .042, 'cuir', ep=.014, n=24); clous(C, [(x0 + (x1 - x0) * t, sh + z0 + (w + z1 - sh - z0) * t) for t in (.15, .3, .45)])
    for s, m in p['ep']: epaule(C, s, m, .19)
    if p['four']: k, m, a = p['four']; (collet if k == 'collet' else mantelet)(C, m, **a)
    if p['dents']:                                            # collier d'os et de griffes
        pt = lambda x, z: pose_sur(C, x, z)[0]; cable([(x, pt(x, sh + .02 - (.17 - abs(x) * 2.0)).y - .010, sh + .02 - (.17 - abs(x) * 2.0)) for x in np.linspace(-.085, .085, 9)], .0035, 'cuir_n', 5)
        for x in (-.05, -.025, 0, .025, .05): z = sh - .145 + abs(x) * 1.9; q = pt(x, z); griffe([(x, q.y - .014, z), (x * 1.1, q.y - .022, z - .034), (x, q.y - .018, z - .062)], .010, 'os', .6)
    return C


def coiffer(H, p, nom):
    E, u, X, A, h = H['E'], H['u'], H['larg'], H['arr'], H['haut']; c = p['c']; m = CH[c]; dd = dans_capuche(H) if p['cap'] else None; sourcils(H, c if c != 'gris' or nom in ('ilse', 'r-edda', 'r-arvo', 'r-evrard', 'orvel', 'r-osk') else 'brun'); nu = TOUS[nom]['poils']['cheveux'] == 0
    if p['b']:
        l, q, me, tr = p['b']; barbe(H, c, l, q, .012, menton=me); y = E[1] - u * .30; zb = E[2] - u * 1.78
        for x in ((), (0,), (-.020, .020))[tr]: natte([(x, y + .012, zb + .02), (x * 1.3, y - .012, zb - .04), (x * 1.2, y - .016, zb - .10)], .012, m, 'acier')
    if p['bon']: bonnet(H, p['bon'])
    if not nu and not p['ras']:
        g = None
        if p['crete']: g = lambda b: (np.abs(b[:, 0]) < .052 + .02 * np.clip((b[:, 1] - E[1] - u) / u, 0, 1)).astype(float); calotte(H, chev(H, .35), .003, m, 1500, .002, 1, .003, lisser=1)
        elif not p['bon']: cheveux(H, m, .005, .004)
        if p['cap']: g = lambda b: (b[:, 1] < E[1] + u * .85).astype(float)
        if p['bon']: g = lambda b: (b[:, 2] < E[2] + u * .55).astype(float)
        chevelure(H, c, p['l'], p['sens'], 420, .017, garde=g, haut=.005 if dd else .013, onde=p['onde'], dedans=dd)
    elif p['ras'] and not p['bon']: calotte(H, chev(H, .35), .003, m, 1700, .003, 1, .003, lisser=1)
    k = p['n']; fer = lambda i: 'acier' if i % 2 else 'cuir'
    if k == 'nuque': natte([(0, A - .004, E[2] + u * .3), (.02, A + .020, E[2] - u * .5), (.07, A - .010, E[2] - u * 1.6), (.10, E[1] + u * .7, E[2] - u * 2.5)], .016, m, 'cuir')
    if k == 'devant': [natte([(s * X * .93, E[1] + u * .75, E[2] + u * .55), (s * X * 1.05, E[1] + u * 1.0, E[2] - u * .6), (s * X * .92, E[1] + u * .45, E[2] - u * 2.0), (s * X * .95, E[1] + u * .1, E[2] - u * 3.0)], .0088, m, 'acier') for s in (-1, 1)]
    if k == 'tempes': [natte([(s * X * .72, E[1] + u * .45, h - .030 - .018 * i), (s * X * .92, E[1] + u * 1.4, h - .034 - .022 * i), (s * .055, A, E[2] + u * .2), (s * .080, A - .01, E[2] - u * 1.7)], .0075, m, fer(i)) for s in (-1, 1) for i in range(2)]
    if k == 'couronne': natte([(math.sin(a) * X * .93, E[1] + u * 1.35 - math.cos(a) * u * 1.15, E[2] + u * (1.02 - .10 * math.cos(a))) for a in np.linspace(-2.9, 2.9, 13)], .013, m, None, 34)
    if k == 'chignon': tube((0, E[1] + u * 1.9, h - .004), (0, E[1] + u * 2.05, h + .026), .012, 'cuir', 10, .003); q = Vector((0, E[1] + u * 2.12, h + .040)); [natte([q + Vector((math.cos(a) * .020, math.sin(a) * .020, j * .008)) for a in np.linspace(0, 5.8, 9)], .012, m, None, 5) for j in (-1, 1)]
    if k == 'serrees':
        for i, x in enumerate(np.linspace(-1, 1, 11)): a = x * 1.3; Y = math.sin(a) * X; zt = lambda f: E[2] + u * .6 + (h - E[2] - u * .6) * math.cos(a) * f; natte([(Y * .82, E[1] + u * (.32 + .5 * abs(x)), zt(.86)), (Y, E[1] + u * 1.35, zt(1.05)), (Y * .78, A - .010, E[2] + u * (.55 + .4 * math.cos(a))), (Y * .72, A + .012, E[2] - u * .7), (Y * .85, A - .015, E[2] - u * (1.9 + .3 * (i % 3)))], .0085, m, fer(i))
    if p['cap']: capuche(H, H['C'], p['cap'])
    if p['lun']: lunettes(H, 'cuir')
    if p['mic']: oreillette(H, p['mic']); arceau(H) if not p['bon'] else None; micro(H, p['mic'])
    if p['cache']: s = p['cache']; coque(s * u * .47, E[1] - u * .20, E[2] - u * .02, .026, .010, .022, 'cuir_n', 18, 8, .003); S_ = Q.P_._surf(H); visee = lambda v: S_.ray_cast((ax := Vector((0, E[1] + u * 1.3, v.z))) + (v - ax) * 3, ax - v); lien = lambda pts: cable([q[0] + q[1] * .006 for q in (visee(Vector(a).lerp(Vector(b), k / 7)) for a, b in zip(pts, pts[1:]) for k in range(8)) if q[0]], .0050, 'cuir_n', 5, 2); lien([(s * u * .47, E[1] - u * .3, E[2] + u * .12), (0, E[1] - u * .1, E[2] + u * .62), (-s * X * .7, E[1] + u * .5, E[2] + u * 1.0), (-s * X, E[1] + u * 1.4, E[2] + u * .9)]); lien([(s * u * .7, E[1] - u * .1, E[2] - u * .05), (s * X, E[1] + u * .7, E[2] - u * .1), (s * X, E[1] + u * 1.3, E[2] - u * .2)])


def brins(m, fo):
    """de près, une mèche est faite de brins : relief et teinte le long du ruban, et chaque mèche a la sienne"""
    nt = m.node_tree; N = nt.nodes; k = nt.links.new
    if 'brins' in N: return
    b = next(x for x in N if x.type == 'BSDF_PRINCIPLED'); coul = b.inputs['Base Color'].links[0].from_socket
    u = N.new('ShaderNodeUVMap'); u.uv_map = 'visage'; e = N.new('ShaderNodeMapping'); e.inputs['Scale'].default_value = (90 if fo else 150, 1.6, 1); k(u.outputs[0], e.inputs[0])
    g = N.new('ShaderNodeNewGeometry'); g.name = 'brins'; ad = N.new('ShaderNodeCombineXYZ'); k(g.outputs['Random Per Island'], ad.inputs[1]); va = N.new('ShaderNodeVectorMath'); va.operation = 'MULTIPLY_ADD'; k(ad.outputs[0], va.inputs[0]); va.inputs[1].default_value = (0, 40, 0); k(e.outputs[0], va.inputs[2])
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 3; k(va.outputs[0], n.inputs['Vector'])
    f = N.new('ShaderNodeMath'); f.operation = 'MULTIPLY_ADD'; k(g.outputs['Random Per Island'], f.inputs[0]); f.inputs[1].default_value = .75; f.inputs[2].default_value = -.10
    h = N.new('ShaderNodeMath'); h.operation = 'MULTIPLY_ADD'; k(n.outputs[0], h.inputs[0]); h.inputs[1].default_value = 1.5; k(f.outputs[0], h.inputs[2])
    x = N.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; k(coul, x.inputs[0]); k(h.outputs[0], x.inputs['Scale']); k(x.outputs[0], b.inputs['Base Color'])
    r = N.new('ShaderNodeBump'); r.inputs['Strength'].default_value = .7; r.inputs['Distance'].default_value = .0012; k(n.outputs[0], r.inputs['Height']); k(r.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = .85 if fo else .40


def studio(o_c, o_t, piv, p, sortie, l=720, h=900, spp=int(os.environ.get('SPP', 44))):
    """le buste devant un lieu flou, éclairé pour lui"""
    sc = bpy.context.scene; k1, f1, k2, f2, k3, f3 = LUM[p['lum']]; s = p['cote']; Rz = lambda a: Matrix.Rotation(math.radians(a), 4, 'Z')
    o_c.matrix_world = Rz(p['corps'] * 1.35); q = Rz(p['corps'] * 1.35) @ Vector(piv); o_t.matrix_world = Matrix.Translation(q) @ Rz(p['tour']) @ Matrix.Rotation(math.radians(p['penche']), 4, 'Y') @ Matrix.Rotation(math.radians(p['haut']), 4, 'X') @ Matrix.Scale(1 / AGR, 4); C_ = q + Vector((0, -.02, .085))

    def lampe(loc, e, c, t, vers=C_): L = bpy.data.lights.new('l', 'AREA'); L.energy = e; L.color = c; L.size = t; o = bpy.data.objects.new('l', L); sc.collection.objects.link(o); o.location = C_ + Vector(loc); o.rotation_euler = (Vector(vers) - o.location).to_track_quat('-Z', 'Y').to_euler(); return o
    lampe((s * 1.05, -1.15, .75), 34 * f1, k1, .55); lampe((-s * 1.15, .75, .35), 21 * f2, k2, .5); lampe((s * .95, .95, .55), 26 * f3, k3, .4); lampe((-s * 1.6, -1.6, -.1), 7, (.75, .80, .85), 1.8); lampe((-s * .3, -1.0, -.9), 3.2, k3, .7)
    # Le lieu, flou : cloison, montants, tuyaux, et les lampes propres à chaque endroit.
    n0 = len(PIECES); R = np.random.default_rng(p['lieu'] * 7 + sum(map(ord, sortie[-9:]))); y = 1.9; bloc(0, y + .3, 1.4, 6, .1, 4, 'tole_i' if p['lieu'] in (0, 3) else 'acier', .01)
    for x in np.arange(-1.6, 1.7, .55): bloc(x + R.uniform(-.1, .1), y + .15, 1.4, .10, .22, 4, 'gomme' if p['lieu'] != 1 else 'cuir', .02)
    for i in range(3): z = C_.z + R.uniform(-.7, .8); tube((-3, y + .05, z), (3, y + .05, z), R.uniform(.03, .07), ('tole_o', 'acier', 'cuir')[i], 12, .01)
    for o in PIECES[n0:]: o.data.update()
    glo = dict([(0, [(.35, .75, .62), (.95, .55, .22)]), (1, [(1, .56, .20), (1, .62, .28)]), (2, [(1, .40, .12), (1, .55, .20)]), (3, [(.55, .72, .80), (.85, .50, .24)])])[p['lieu']]
    for i in range(7): x, z = R.uniform(-.95, .95), C_.z + R.uniform(-.35, .75); L = lampe((x, y - .25, z - C_.z), 0, (1, 1, 1), .1); bpy.data.objects.remove(L); m = bpy.data.materials.new('g'); m.use_nodes = True; e = m.node_tree.nodes['Principled BSDF']; e.inputs['Emission Color'].default_value = (*glo[i % 2], 1); e.inputs['Emission Strength'].default_value = R.uniform(1.5, 7); bpy.ops.mesh.primitive_plane_add(size=1, location=(C_.x + x, y - .1, z), rotation=(math.radians(90), 0, 0)); o = bpy.context.object; o.scale = (R.uniform(.02, .16), .022, 1) if p['lieu'] in (0, 3) else (R.uniform(.02, .05),) * 3; o.data.materials.append(m)
    lampe((-.9, 1.2, .9), 16, glo[0], .6, (C_.x - .5, y + .3, C_.z)); lampe((1.0, 1.1, -.5), 9, glo[1], .5, (C_.x + .6, y + .3, C_.z))
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.022, .020, .019, 1)
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; c.lens = 96 if p['n'] == 'chignon' or 'chignon' in p['n'] else 108; c.sensor_fit = 'VERTICAL'; c.sensor_height = 30; co.location = C_ + Vector((s * .10, -1.62, .03)); vi = C_ + Vector((0, 0, .002 if 'chignon' in p['n'] else -.028)); co.rotation_euler = (vi - co.location).to_track_quat('-Z', 'Y').to_euler(); c.dof.use_dof = True; c.dof.focus_distance = 1.50; c.dof.aperture_fstop = 2.2
    r = sc.render; r.engine = 'CYCLES'; r.resolution_x = l; r.resolution_y = h; r.resolution_percentage = int(os.environ.get('PCT', 100)); y_ = sc.cycles; y_.samples = spp; y_.use_denoising = True; y_.use_adaptive_sampling = True; y_.adaptive_threshold = .025; y_.transparent_max_bounces = 40; y_.max_bounces = 6; r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('FILS', 4)); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = float(os.environ.get('EXPO', .35)); r.filepath = sortie; bpy.ops.render.render(write_still=True)


def tirer(nom, dossier):
    t0 = time.time(); vider(); MATS.clear(); F.m_sorties.clear(); PIECES.clear(); matieres(); matiere('chev_roux', (.115, .040, .014), usure=0, rug=.55, fond=(.2, .08, .03), appret=(.14, .05, .02), relief=1.8, graine=391, plis=.5, crasse=1.3, rouille=0, nu_metal=0, poussiere=0)
    if nom in PORT:
        a, b, c, lum, cote, lieu = PORT[nom]; p = P_(corps=a, tete=b, haut=c, oeil=(b * .8, 0), lum=lum, cote=cote, lieu=lieu); p['tour'] = tourner(b); Q.REGARD[:] = [-p['tour'] * .72, 0]; co, te, piv = fabriquer(nom)
    else:
        p = GENS_P[nom]; p['tour'] = tourner(p['tete']); Q.REGARD[:] = [-p['tour'] * .72 if abs(p['tour']) < 27 else -p['tour'] * .35, -p['oeil'][1]]; C = habiller(nom, p); co = module('eq_' + nom, True); te = tete(nom, C, C['sol'], lambda H: coiffer(H, p, nom)); piv = C['at']['neck01']
    rentrer(te)
    for k, m in MATS.items():
        if k.startswith('poil_'): brins(m, 'fourrure' in k)
        for x in m.node_tree.nodes if m.node_tree else ():       # assez de rayons par image : inutile d'en tirer 16 par point
            if hasattr(x, 'samples'): x.samples = 3
        if k.startswith('peau_'): b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Subsurface Weight'].default_value = .16; b.inputs['Subsurface Radius'].default_value = (1, .32, .16); b.inputs['Subsurface Scale'].default_value = .010
    t1 = time.time(); studio(co, te, piv, p, os.path.abspath(f'{dossier}/{nom}.png')); print(nom, 'monté en', round(t1 - t0), 's, tiré en', round(time.time() - t1), 's', flush=True)


if __name__ == '__main__':
    for n in sys.argv[2:] or [*GENS_P, *PORT]: tirer(n, sys.argv[1])
