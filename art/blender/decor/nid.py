"""Le nid : cocons et grappes, faits de résine sombre et de ferraille avalée.
   python3 nid.py  ->  assets/modeles/decor/nid.glb"""
from essaim import *


def lambeau(a, b, r, mat='chitine'):
    osselet(a, b, r, r * .15, mat, t=.35, vers=(.3, .2, 1))


def cocon():
    """cocon dressé, écailles de résine qui se chevauchent, fendu devant"""
    rnd = random.Random(7)
    coque([(.26 * math.cos(a), .24 * math.sin(a), z * 1.0) for a in [i * math.pi / 4 for i in range(8)] for z in (.35, .85)] + [(.12 * math.cos(a), .12 * math.sin(a), z) for a in (0, 1.6, 3.1, 4.7) for z in (.05, 1.28)], 'chair', .01)
    for j in range(5):
        z0 = .06 + j * .22; R = (.36, .43, .42, .34, .22)[j]; n = 7
        for i in range(n):
            a = (i + .5 * (j % 2)) / n * 2 * math.pi + rnd.uniform(-.1, .1)
            if abs(((a + math.pi / 2 + math.pi) % (2 * math.pi)) - math.pi) < .42 and j in (1, 2, 3): continue   # fente vers -Y
            c, s = math.cos(a), math.sin(a); t = Vector((-s, c, 0)); o = Vector((c, s, 0)); w = R * .50; h = .30 + rnd.uniform(-.03, .06); q = R * (.62 if j == 4 else .9)
            P = [o * R + t * w + Vector((0, 0, z0)), o * R - t * w + Vector((0, 0, z0)), o * (R + .06) + Vector((0, 0, z0 - .03)), o * (R + .055) + Vector((0, 0, z0 + h * .45)), o * q + t * w * .45 + Vector((0, 0, z0 + h)), o * q - t * w * .45 + Vector((0, 0, z0 + h)), o * (R - .07) + Vector((0, 0, z0 + h * .3))]
            coque([tuple(v) for v in P], ('chitine', 'chitine', 'chitine', 'scaph', 'chitine', 'tole_r', 'chitine')[(i * 3 + j * 5) % 7], .008)
    tole([(-.17, -.22), (.10, -.25), (.20, .02), (.08, .20), (-.12, .15)], 'tole_i', .016, pose(.36, -.10, .62, 0, 80, -20)); tole([(-.12, -.14), (.13, -.10), (.09, .15), (-.10, .12)], 'tole_o', .014, pose(-.38, -.02, .88, 0, -72, 14))
    bloc(.0, -.235, .72, .035, .03, .34, 'oeil', .006); bloc(.05, -.225, .60, .02, .03, .16, 'oeil', .004)
    for i in range(7):                                        # racines, pointes
        a = i / 7 * 2 * math.pi + .3; r = .62 + rnd.uniform(-.08, .16); osselet((.28 * math.cos(a), .28 * math.sin(a), .10), (r * math.cos(a), r * math.sin(a), .015), .06, .008, 'chitine', t=.3)
    for i in range(4): a = i * 1.7 + .5; osselet((.16 * math.cos(a), .16 * math.sin(a), 1.12), (.26 * math.cos(a), .26 * math.sin(a), 1.46 + .06 * i), .034, .003, 'os', vers=(1, 0, 0), t=.2)
    return module('cocon', True)


def grappe():
    """petits oeufs à facettes, serrés contre la paroi (fond en y = 0)"""
    rnd = random.Random(3)
    for x, y, h in ((-.34, -.24, .42), (-.05, -.32, .58), (.27, -.22, .48), (.10, -.55, .30), (-.24, -.52, .26), (.46, -.46, .22)):
        r = h * .36; ks = [i * math.pi / 3 + rnd.random() for i in range(6)]
        coque([(x + r * k * math.cos(a), y + r * k * math.sin(a), h * z) for a in ks for z, k in ((.02, .65), (.35, 1.05), (.68, .85))] + [(x + rnd.uniform(-.03, .03), y, h)], rnd.choice(('chitine', 'chair', 'chitine')), .010)
        for a in ks[::2]: osselet((x + r * .7 * math.cos(a), y + r * .7 * math.sin(a), .04), (x + r * 1.1 * math.cos(a), y + r * 1.1 * math.sin(a), h * 1.02), .022, .003, 'os', vers=(0, 1, 0), t=.4)
    bloc(-.05, -.32 - .21, .30, .02, .02, .10, 'oeil', .003)
    return module('grappe', True)


def racines():
    """coulées de résine qui montent le long d'un mur ; suit le profil en creux des parois"""
    rnd = random.Random(11); prof = lambda z: -.27 + .05 * (z > .3) if z < 1.15 else (-.25 if z < 1.35 else (-.17 if z < 2.35 else -.17 - .45 * (z - 2.35)))
    for k in range(4):
        x = (-.6, -.15, .3, .62)[k]; p = Vector((x, -.42, 0)); r = .085
        for i in range(8):
            z = p.z + .30 + rnd.random() * .1; x += rnd.uniform(-.16, .16)
            if z > 2.85: break
            q = Vector((x, prof(z) - .03, z)); osselet(tuple(p), tuple(q), r, r * .86, 'chitine', haut=1.0, ventre=1.12, t=.5, vers=(0, 1, 0), pan=.006)
            if rnd.random() < .55: osselet(tuple(q), (x + rnd.choice((-1, 1)) * .26, prof(z + .12) - .02, z + .14), r * .6, .004, 'chitine', vers=(0, 1, 0), t=.3)
            if rnd.random() < .35: osselet(tuple(q), (x, q.y - .16, z + .05), .024, .003, 'os', t=.2)
            p = q; r *= .86
    return module('racines', True)


if __name__ == '__main__':
    vider(); matieres(); cuire('nid', [cocon(), grappe(), racines()], min(RES, 1024), SPP, SORTIE)
