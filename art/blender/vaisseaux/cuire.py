"""python cuire.py planche id… | cuire id… : les coques de coques.py vers assets/modeles/vaisseaux/.

planche : aperçu de trois quarts et de dessus (dossier PLANCHES). cuire : <id>.nef (géométrie, voir plus bas),
<id>-c.webp (couleur), <id>-r.webp (ombre, rugosité, métal), <id>-n.webp (relief). La lumière est celle du jeu.

.nef (petit-boutiste) : u32 taille de l'en-tête ; en-tête JSON (complété d'espaces, multiple de 4) = { pieces: [{ nom, lueur
(null : la coque ; sinon couleur linéaire [r, v, b]), nv, ni, min, taille, o }] } ; puis à o (depuis la fin de l'en-tête) :
u16 x 4 position / 65535 (le quatrième : souplesse, 0 à 1), i8 x 4 normale, u16 x 2 uv ; indices u16. Repère du jeu (x avant, y haut, z droite).
"""
import json, zlib, struct, coques, kit
from coques import *
import creatures, lieux, boss, armes, hangar
import fonderie as F
SORTIE = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'assets', 'modeles', 'vaisseaux'))
RES = int(os.environ.get('RES', 2048)); SPP = int(os.environ.get('SPP', 2))
LUEURS = {'cuve': (.5, 1.9, .6), 'fenetre': (2.2, 1.0, .34), 'froid': (1.5, 2.3, 2.8), 'feu': (3.0, 1.7, .7), 'braise': (2.4, .5, .08), 'temoin': (2.4, .3, .1)}


def faire(nom): vider(); R.seed(zlib.crc32(nom.encode()) % 9999); kit.K = .2; coques.PAS_TOLE[0] = 2.9 if nom in lieux.LIEUX else 2 if nom[:5] == 'boss_' else 1.2; return (coques.VAISSEAUX | creatures.CREATURES | lieux.LIEUX | {'armes': armes.armes, 'ferraille': armes.ferraille, 'quai': hangar.quai, 'hall': hangar.hall} | {'boss_' + k: f for k, f in boss.BOSS.items()})[nom]()


def ecrire(pieces, chemin, nom0=''):
    tetes = []; corps = b''
    for nom, o in pieces:
        me = o.data; me.calc_loop_triangles(); uv = me.uv_layers.active.data; no = me.corner_normals; groupes = {}
        for t in me.loop_triangles:
            m = me.materials[t.material_index].name; cle = m if m in LUEURS else None; lots = groupes.setdefault(cle, [({}, [], [])]); lots.append(({}, [], [])) if len(lots[-1][1]) > 65000 else None; g = lots[-1]   # indices sur 16 bits : au-delà, un second lot du même nom
            for l, v in zip(t.loops, t.vertices):
                n = no[l].vector; nn = (round(n.x * 127), round(n.z * 127), round(-n.y * 127)); k = (v, nn, round(uv[l].uv[0] * 65535), round(uv[l].uv[1] * 65535)); i = g[0].get(k)
                if i is None: i = g[0][k] = len(g[1]); c = me.vertices[v].co / kit.K; g[1].append((c.x, c.z, -c.y, *nn, k[2], k[3]))
                g[2].append(i)
        for m, (_, V, I) in ((m, g) for m, lots in groupes.items() for g in lots):
            V = np.array(V, np.float64); p = V[:, :3]; mn, tl = p.min(0), np.maximum(p.max(0) - p.min(0), 1e-6); b = np.zeros(len(V), np.dtype([('p', '<u2', 4), ('n', 'i1', 4), ('u', '<u2', 2)]))
            if nom0 in creatures.CREATURES: b['p'][:, 3] = [round(65535 * creatures.souple(nom0, q[0], -q[2], q[1])) for q in p]
            if nom0[:5] == 'boss_' and nom == 'corps': q0 = nom0[5:].replace('mere', 'nidmere'); b['p'][:, 3] = [round(65535 * boss.souple(q0, q[0], -q[2], q[1])) for q in p]
            assert len(V) < 65536, (nom, len(V)); b['p'][:, :3] = np.round((p - mn) / tl * 65535); b['n'][:, :3] = V[:, 3:6]; b['u'] = np.clip(V[:, 6:], 0, 65535); idx = np.array(I, '<u2').tobytes(); idx += b'\0' * (-len(idx) % 4)
            tetes.append(dict(nom=nom, lueur=LUEURS.get(m), nv=len(V), ni=len(I), min=[round(float(q), 5) for q in mn], taille=[round(float(q), 5) for q in tl], o=len(corps))); corps += b.tobytes() + idx
    h = json.dumps(dict(pieces=tetes), separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    open(chemin, 'wb').write(struct.pack('<I', len(h)) + h + corps); return sum(t['nv'] for t in tetes), sum(t['ni'] for t in tetes) // 3


def cuire_un(nom):
    import time; t0 = time.time(); P = faire(nom); objs = [o for _, o in P]; sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.render.bake.margin = 6; sc.render.bake.use_clear = False; w = bpy.data.worlds.new('w'); sc.world = w
    for i, o in enumerate(objs): o.location = (i * 14, 0, 0)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
    [o.data.uv_layers.new(name='uv') for o in objs if not o.data.uv_layers]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.001, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.001, rotate=True); bpy.ops.object.mode_set(mode='OBJECT'); print(f'{nom} deplie {time.time() - t0:.0f} s', flush=True)
    poub = bpy.data.images.new('p', 8, 8); cible = {m.name: m.node_tree.nodes.new('ShaderNodeTexImage') for m in MATS.values()}; os.makedirs(SORTIE, exist_ok=True); poids = 0
    for k, suf in (('couleur', 'c'), ('orm', 'r'), ('relief', 'n')):
        n = RES if suf == 'c' else RES // 2; im = bpy.data.images.new(k, n, n, alpha=False); im.colorspace_settings.name = 'sRGB' if k == 'couleur' else 'Non-Color'; im.generated_color = (.5, .5, 1, 1) if k == 'relief' else (.1, .1, .1, 1)
        sc.cycles.samples = SPP if suf == 'c' else SPP * 2
        for m in MATS.values():
            nd = cible[m.name]; nd.image = im if m.get('cuire') else poub; m.node_tree.nodes.active = nd
            if m.get('cuire'):
                s = F.m_sorties[m.name]; L = m.node_tree.links.new
                if k == 'relief': L(s['bs'], s['out'].inputs[0])
                else: L(s[k], s['em'].inputs[0]); L(s['em'].outputs[0], s['out'].inputs[0])
        for o in objs: bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='NORMAL' if k == 'relief' else 'EMIT')
        a = np.empty(n * n * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(n, n, 4)[::-1, :, :3]; f = os.path.join(SORTIE, f'{nom}-{suf}.webp'); q = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')); q.save(f, quality=86 if suf == 'c' else 80, method=5); poids += os.path.getsize(f); print(f'{nom} {k} {time.time() - t0:.0f} s', flush=True)
    for o in objs: o.location = (0, 0, 0)
    f = os.path.join(SORTIE, nom + '.nef'); nv, nt = ecrire(P, f, nom); print(f'{nom} ok : {nv} sommets, {nt} triangles, {(poids + os.path.getsize(f)) / 1e6:.2f} Mo, {time.time() - t0:.0f} s', flush=True)


def planche(nom):
    P = faire(nom); D = dict(P); sc = bpy.context.scene; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background'].inputs; b[0].default_value = (.10, .10, .11, 1); b[1].default_value = .7
    if nom in coques.VAISSEAUX:
        armes, t = dict(canonniere=([(.4, 3.5, -.4), (.4, -3.5, -.4)], (-2.3, 0, 1.4)), cargo=([(2.8, .42, -1.35), (2.8, -.42, -1.35)], (3.5, 0, 2.15)), intercepteur=([(-1.2, 2.35, -.3), (-1.2, -2.35, -.3)], (-1.0, 0, 1.0)), minier=([(1.4, 3.2, -.95), (1.4, -3.2, -.95)], (1.4, 0, 1.15)), epave=([(2.2, 1.3, -.75), (2.2, -1.3, -.75)], (.4, 0, 1.25)))[nom]
        for p in armes: q = bpy.data.objects.new('c', D['canon'].data); bpy.context.collection.objects.link(q); q.location = tuple(v * K for v in p)
        D['tourelle'].location = tuple(v * K for v in t); D['tourelle'].scale = ({'intercepteur': .65, 'cargo': .8}.get(nom, 1),) * 3; D['canon'].location = (0, 0, -99)
        if 'foret' in D: D['foret'].location = (7.75 * K, 0, 0)
    if nom[:5] == 'boss_': boss.monter(nom[5:], D)
    for n, f in (('fenetre', 3), ('froid', 3), ('feu', 6)): MATS[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = f
    for rot, c, e in (((52, 0, -58), (1, .86, .7), 5), ((-64, 0, 30), (.5, .72, .9), 2.5)): l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c; l.angle = .05; o = bpy.data.objects.new('s', l); sc.collection.objects.link(o); o.rotation_euler = [math.radians(q) for q in rot]
    if nom == 'hall':
        for a in range(3): l = bpy.data.lights.new('p', 'POINT'); l.energy = 260; l.color = (1, .85, .65); l.shadow_soft_size = .3; o = bpy.data.objects.new('p', l); sc.collection.objects.link(o); o.location = (math.cos(a * 2.1) * 2.4, math.sin(a * 2.1) * 2.4, 2.3)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 10; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 3; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .5
    r = sc.render; r.resolution_x, r.resolution_y = 900, 560
    for k, (pos, ech) in enumerate((((34, -40, 26), 19), ((-3, -30, 48), 19))):
        c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; c.clip_end = 1000; pos = [q * 3 for q in pos]; ech = ech if nom in coques.VAISSEAUX else dict(ferraille=8, epave0=84, epave1=80, epave2=80, porte=66, gardien=48, nidmere=56, signal=22, nid=34).get(nom, 38) * kit.K / K if nom in lieux.LIEUX else dict(mere=31, ruche=25, croiseur=40, echo=20, source=46)[nom[5:]] * kit.K / K if nom[:5] == 'boss_' else dict(quai=32, hall=76)[nom] if nom in ('quai', 'hall') else 5.2 / K if 'essaim' in nom else 6.4 / K; co.location = [q * K for q in pos]; co.rotation_euler = (Vector((.4 * K, 0, 0)) - co.location).to_track_quat('-Z', 'Y').to_euler(); c.type = 'ORTHO'; c.ortho_scale = ech * K;
        if nom == 'hall': c.type = 'PERSP'; c.lens = 32; a = (.9, 3.6)[k]; co.location = [q * K for q in (math.cos(a) * 21, -math.sin(a) * 21, 9)]; co.rotation_euler = (Vector((0, 0, 3 * K)) - co.location).to_track_quat('-Z', 'Y').to_euler()
        r.filepath = os.path.join(os.environ['PLANCHES'], f'nef-{nom}-{k}.png'); bpy.ops.render.render(write_still=True)
    print('ok', nom, flush=True)


if __name__ == '__main__':
    for q in sys.argv[2:]: (planche if sys.argv[1] == 'planche' else cuire_un)(q)
