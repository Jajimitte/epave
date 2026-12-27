"""Le quai du Chantier : une alvéole de l'astéroïde, blindée à la hâte. Sol à z = 0, vaisseau au centre
(sous-face vers z = 1,9), 1 unité = 1 mètre. quai : le plateau et ce qui sert dessus ; hall : le reste."""
from coques import *
import lieux
from lieux import zone, roche

TAU = math.tau
cer = lambda r, a, z=0.: (math.cos(a) * r, math.sin(a) * r, z)


def caisse(x, y, z, l, w, h, m, rz=0):
    def f():
        B(0, 0, 0, l, w, h, m, .07); [B(s * (l / 2 - .12), 0, -.02, .14, w + .08, h + .06, 'fonce', .03) for s in (-1, 1)]; B(0, 0, h - .02, l * .5, w * .55, .08, 'fonce', .02); [B(q * l * .25, s * (w / 2 + .01), h * .2, l * .16, .05, h * .55, 'clair', .02) for q in (-1, 1) for s in (-1, 1)]
    zone(x, y, z, f, rz=rz)


def quai():
    PAS_TOLE[0] = 3.; matieres(951, (.33, .115, .03), [('clair', 'noir', '01', -8.6, 4.6, 1.8), ('fonce', 'blanc', 'NE PAS STATIONNER', -3.2, -10.6, 5)])
    N = 16                                               # plateau : seize quartiers de tôle épaisse, posés sur un sol plus bas
    for i in range(N):
        a0, a1 = (i + .02) * TAU / N, (i + .98) * TAU / N; am = (a0 + a1) / 2
        for r0, r1, z, m in ((3.3, 6.4, .02, R.choice(('fonce', 'coque', 'coque'))), (6.5, 9.7, .06, R.choice(('coque', 'coque', 'clair', 'fonce'))), (9.85, 11.7, -.02, 'fonce')):
            H([cer(r, a, q) for r, d in ((r0, 0), (r1, 0)) for a in (a0, a1) for q in (-.4, z)] + [cer(r0 + .12, a0 + .02, z + .1), cer(r0 + .12, a1 - .02, z + .1), cer(r1 - .12, a0 + .02, z + .1), cer(r1 - .12, a1 - .02, z + .1)], m, .02)
        if i % 4 == 0:                                   # chevrons d'approche, usés
            for k in range(3): r = 7.1 + k * .75; H([cer(r + d, am + s * (.11), z) for s in (-1, 1) for d in (0, .3) for z in (.15, .19)], 'franche', .01)
        if i % 2: B(*cer(10.8, am, .06), .9, .5, .06, 'sombre', .01, rz=math.degrees(am)); B(*cer(10.8, am, .08), .62, .1, .05, 'fenetre', 0, rz=math.degrees(am))
        [T(cer(r, a, .1), cer(r, a, .17), .09, 'acier', 6) for r in (6.85, 9.35) for a in (a0 + .05, a1 - .05)]
        if i % 4 == 2:                                   # pinces d'amarrage repliées
            def f(): B(0, 0, 0, 1.5, 1.3, .55, 'fonce', .08); H([(x, y, z) for y in (-.32, .32) for x, z in ((-.5, .5), (.3, .5), (-1.5, 1.35), (-1.9, 1.15), (-.2, 1.0))], 'franche', .06); H([(x, y, z) for y in (-.24, .24) for x, z in ((-1.5, 1.25), (-1.9, 1.05), (-2.5, .95), (-2.6, 1.2), (-1.8, 1.4))], 'acier', .05); [T((-.2, s * .42, .5), (-1.2, s * .36, 1.15), .07, 'acier', 6) for s in (-1, 1)]; T((.0, -.4, .62), (.0, .4, .62), .2, 'acier', 10, .03)
            zone(*cer(9.2, am, .14), f, rz=math.degrees(am))
    T((0, 0, -.5), (0, 0, -.12), 3.35, 'sombre', 24)      # la fosse sous la quille
    for i in range(12): a = i * TAU / 12; H([cer(r, a + d, z) for r in (.9, 3.3) for d in (-.03, .03) for z in (-.15, .02)], 'acier', .01)
    for a in (.4, 2.5, 4.4): C([cer(3.2, a, .05), cer(2.4, a + .2, .0), cer(1.2, a + .1, .1), (-.5, 0, .5)], .09)
    B(-.6, 0, -.1, 2.6, 2.2, .55, 'fonce', .1); bl(rc(-1.4, -.7, .2, .7), .4, 1.35, 'coque', haut=.15, bas=.05); [T((-.6 + x, y, .3), (-.6 + x, y, 1.6), .17, 'acier', 9) for x in (-1.0, 1.0) for y in (-.75, .75)]
    for s in (-1, 1): H([(x, s * y, z) for x in (-2.4, 1.9) for y, z in ((.45, 1.45), (1.0, 1.6), (1.0, 1.85), (.45, 1.72))], 'franche', .05); [B(x, s * .75, 1.72, .5, .4, .12, 'sombre', .03) for x in (-2.0, -.6, 1.4)]
    # servitude : pupitre, chariot, touret, pied de lampe
    def pupitre(): B(0, 0, 0, .9, 1.6, .9, 'coque', .08); H([(x, y, z) for y in (-.8, .8) for x, z in ((-.5, .85), (.45, .85), (.45, 1.1), (-.3, 1.5), (-.5, 1.5))], 'fonce', .05); B(.18, 0, 1.12, .5, 1.2, .04, 'cuve', 0, ry=28); B(-.4, .55, 1.5, .1, .1, .8, 'acier', .02)
    zone(*cer(12.6, 1.05, -.1), pupitre, rz=240)
    def chariot(): B(0, 0, .3, 2.2, 1.2, .12, 'franche', .04); [T((x, s * .5, .02), (x, s * .62, .02), .2, 'sombre', 10) for x in (-.8, .8) for s in (-1, 1)]; [B(R.uniform(-.8, .8), R.uniform(-.35, .35), .42, R.uniform(.25, .7), R.uniform(.2, .4), R.uniform(.1, .4), R.choice(('acier', 'rouge', 'clair', 'fonce')), .03, rz=R.uniform(-30, 30)) for _ in range(8)]; T((1.05, -.45, .4), (1.5, -.45, 1.2), .04, 'acier', 5); T((1.05, .45, .4), (1.5, .45, 1.2), .04, 'acier', 5); T((1.5, -.45, 1.2), (1.5, .45, 1.2), .05, 'acier', 5)
    zone(*cer(12.4, 5.2, .0), chariot, rz=20)
    caisse(*cer(13.0, 2.75, -.1), 1.9, 1.3, 1.1, 'coque', 20); caisse(*cer(13.4, 2.95, 1.0), 1.4, 1.1, .8, 'franche', 34); caisse(*cer(14.2, 2.55, -.1), 1.7, 1.2, 1.3, 'fonce', -12)
    def touret(): [T((0, s * .5, .75), (0, s * .62, .75), .75, 'franche', 14, .03) for s in (-1, 1)]; T((0, -.5, .75), (0, .5, .75), .5, 'gomme', 14); [B(0, s * .56, 0, 1.1, .12, .3, 'fonce', .03) for s in (-1, 1)]
    zone(*cer(12.6, .15, -.1), touret, rz=100); C([cer(12.2, .1, .2), cer(11, .0, .2), cer(9, .3, .2), cer(6, .15, .2), cer(3.4, .3, .15)], .1)
    for a in (.6, 3.7, 4.55):                              # projecteurs sur pied, tournés vers le vaisseau
        def lampe(): [T((0, 0, .9), (math.cos(b) * .7, math.sin(b) * .7, 0), .05, 'acier', 5) for b in (0, 2.1, 4.2)]; T((0, 0, .8), (0, 0, 2.7), .06, 'acier', 6); B(0, 0, 2.7, .3, 1.3, .55, 'fonce', .05, ry=-12); [B(.2, y, 2.78, .04, .5, .36, 'feu', 0, ry=-12) for y in (-.32, .32)]
        zone(*cer(13.6, a, -.1), lampe, rz=math.degrees(a) + 180)
    return [('corps', partie('corps'))]


def hall():
    PAS_TOLE[0] = 5.; matieres(961, (.30, .10, .028), [('fonce', 'blanc', 'QUAI 1', -6, 13, 5)])
    matiere('roche', (.10, .075, .058), usure=.3, rug=.95, rouille=.1, crasse=1.3, fond=(.2, .16, .12), nu_metal=0, graine=8, relief=2.4, poussiere=.4)
    for x in range(-8, 9):                                 # sol : dalles de métal inégales
        for y in range(-8, 9):
            cx, cy = x * 4, y * 4; d = math.hypot(cx, cy)
            if 8.4 < d < 34: h = R.uniform(-.06, .05); H([(cx + sx * 1.96, cy + sy * 1.96, z) for sx in (-1, 1) for sy in (-1, 1) for z in (-.8, -.16 + h)], R.choice(('coque', 'coque', 'fonce', 'fonce', 'clair')), .03)
    T((0, 0, -.9), (0, 0, -.5), 34, 'sombre', 32); N = 14
    for i in range(N):
        a = i * TAU / N; am = a + math.pi / N; baie = i in (4, 5, 6)
        def nervure(): H([(x, y, z) for y in (-.7, .7) for x, z in ((0, -.5), (-1.8, -.5), (-1.1, 3), (-1.0, 11), (-5.5, 17.5), (0, 18.5))], 'fonce', .15); [H([(x, y, z) for y in (-.8, .8) for x, z in ((-1.9 + z0 * .05, z0), (-.9, z0), (-1.7 + z0 * .05, z0 + 1.6), (-.9, z0 + 1.6))], m, .06) for z0, m in ((.2, 'franche'), (4.5, 'coque'), (8, 'coque'))]; T((-1.35, -.95, 0), (-1.2, -.95, 14), .16, 'rouge', 7); B(-1.75, 0, 6.6, .25, .5, 1.3, 'sombre', .04); B(-1.88, 0, 6.75, .06, .26, 1.0, 'fenetre', 0)
        zone(*cer(31, a, 0), nervure, rz=math.degrees(a))
        if baie:                                           # la grande porte, ouverte : linteau et seuil seulement
            def bouche(): B(.6, 0, -.6, 3, 13, 1.0, 'fonce', .1); B(-.7, 0, .3, .5, 13, .2, 'franche', .04); B(.6, 0, 12.4, 2.2, 13.4, 5, 'coque', .2); B(-.5, 0, 12.7, .4, 11, .5, 'franche', .05); [B(-.75, y, 13.8, .2, 1.2, .4, 'fenetre', 0) for y in (-4, 0, 4)]
            zone(*cer(31, am, 0), bouche, rz=math.degrees(am)); continue
        def mur():
            z = 0.
            while z < 15:                                  # tôles rapportées sur la roche, il en manque
                h = R.uniform(2.2, 3.6); y = -6.6
                while y < 6.4:
                    w = R.uniform(2.2, 4.4)
                    if R.random() < .74 and z < 13: H([(x + z * -.02, yy, zz) for x in (0, .5) for yy in (y + .08, min(6.6, y + w) - .08) for zz in (z + .06, z + h - .06)], R.choice(('coque', 'coque', 'fonce', 'clair', 'fonce')), .07)
                    y += w
                z += h
            for k in range(3): yy = R.uniform(-5, 5); T((-.25, yy, 0), (-.4, yy, 15), R.uniform(.12, .3), R.choice(('acier', 'rouge', 'fonce')), 7)
            T((-.7, -6.6, 9.4), (-.7, 6.6, 9.4), .35, 'acier', 9); [T((-.7, q, 9.4), (-.7, q + .4, 9.4), .46, 'fonce', 9, .04) for q in (-4, 0, 4)]
        zone(*cer(31.6, am, 0), mur, rz=math.degrees(am)); [roche(*cer(35.5 + R.uniform(-.5, .8), am + d, z), 5.2, .9, graine=i * 3 + q, fin=3) for q, (d, z) in enumerate(((-.12, 3), (.12, 9.5), (-.05, 15)))]
    for i in range(3): a = i * math.pi / 3 + .2; zone(0, 0, 0, lambda: (B(0, 0, 16.6, 62, .8, 1.2, 'fonce', .1), [B(x, 0, 16.2, .5, 1.1, 2, 'coque', .05) for x in range(-27, 28, 9)]), rz=math.degrees(a))
    T((0, 0, 18), (0, 0, 18.4), 33, 'sombre', 24)
    B(-3, 0, 15.2, 1.6, 40, 1.2, 'franche', .1); B(-3, 5, 14.2, 2.4, 2.4, 1.1, 'fonce', .1); T((-3, 5, 14.2), (-3, 5, 9.6), .07, 'acier', 5); H([(-3 + x, 5 + y, z) for x, y, z in ((-.3, 0, 9.6), (.3, 0, 9.6), (0, .2, 9.6), (0, -.2, 9.6), (.35, 0, 9.0), (0, 0, 8.7))], 'acier', .04)   # le pont roulant
    # remises, le long des murs
    for a, r, k in ((.55, 26, 3), (.8, 27, 2), (3.5, 26, 3), (3.8, 27.5, 2), (5.1, 26.5, 3), (5.6, 27, 2)):
        for j in range(k): caisse(*cer(r + R.uniform(-.8, .8), a + j * .11, -.2), 3.2, 2.2, 2.2, R.choice(('coque', 'franche', 'fonce', 'clair')), math.degrees(a) + R.uniform(-14, 14))
        caisse(*cer(r, a + .06, 2.05), 2.9, 2.0, 1.8, R.choice(('coque', 'franche', 'clair')), math.degrees(a) + R.uniform(-20, 20))
    for a in (2.75, 2.95, 3.15): T(cer(26.5, a, -.1), cer(26.5, a, 5.2), 1.7, 'clair', 14, .25); [T(cer(26.5, a, z), cer(26.5, a, z + .3), 1.78, 'fonce', 14, .05) for z in (.4, 2.5, 4.4)]
    def echaf(): [T((x, y, 0), (x, y, 7.5), .1, 'acier', 6) for x in (-3.5, 0, 3.5) for y in (-1, 1)]; [B(0, 0, z, 7.4, 2.4, .14, 'franche' if z > 4 else 'coque', .03) for z in (2.4, 4.9, 7.3)]; [T((x, y, z), (x + 3.5, y, z + 2.4), .06, 'acier', 5) for x in (-3.5, 0) for y in (-1, 1) for z in (0, 2.4, 4.9)]
    zone(*cer(25, 5.9, -.15), echaf, rz=65); zone(*cer(25, 4.35, -.15), echaf, rz=-20)
    return [('corps', partie('corps'))]
