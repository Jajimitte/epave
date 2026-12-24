# maillage.py : le maillage de la tête (MakeHuman, domaine public CC0), déformé pour chaque
# personnage, lissé (Catmull-Clark) et découpé. Dossier de MakeHuman : EPAVE_MH (makehuman/data).
import os, numpy as np
MH = os.environ.get('EPAVE_MH', '/tmp/makehuman/data')

def lire_obj():
    v, vt, f, ft, g = [], [], [], [], []
    noms, cour = {}, 0
    for l in open(f'{MH}/3dobjs/base.obj'):
        m = l.split()
        if not m: continue
        if m[0] == 'v': v.append([float(x) for x in m[1:4]])
        elif m[0] == 'vt': vt.append([float(x) for x in m[1:3]])
        elif m[0] == 'g': cour = noms.setdefault(m[1], len(noms))
        elif m[0] == 'f':
            c = [p.split('/') for p in m[1:]]
            if len(c) == 3: c.append(c[2])
            f.append([int(p[0]) - 1 for p in c]); ft.append([int(p[1]) - 1 if len(p) > 1 and p[1] else 0 for p in c]); g.append(cour)
    return np.array(v), np.array(vt), np.array(f), np.array(ft), np.array(g), noms

_cache = {}
def cible(nom, n=19158):
    if nom not in _cache:
        d = np.zeros((n, 3))
        for l in open(f'{MH}/targets/{nom}.target'):
            if l[0] == '#' or not l.strip(): continue
            m = l.split(); d[int(m[0])] = [float(x) for x in m[1:4]]
        _cache[nom] = d
    return _cache[nom]

def forme(v, poids):
    r = v.copy()
    for nom, p in poids.items():
        noms = [nom.replace('§', c) for c in 'lr'] if '§' in nom else [nom]
        for q in noms: r += p * cible(q)
    return r

def subdiviser(f, ft, nv, nt):
    """Catmull-Clark : rend (faces, faces uv, matrice sommets, matrice uv) ; les matrices s'appliquent à toute donnée."""
    from scipy.sparse import coo_matrix, csr_matrix
    nf = len(f)
    F = coo_matrix((np.full(nf * 4, .25), (np.repeat(np.arange(nf), 4), f.ravel())), (nf, nv)).tocsr()
    e = np.stack([f, np.roll(f, -1, 1)], 2).reshape(-1, 2); es = np.sort(e, 1)
    u, inv, cpt = np.unique(es, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); ne = len(u)
    fe = np.repeat(np.arange(nf), 4)
    M = coo_matrix((np.full(ne * 2, .5), (np.repeat(np.arange(ne), 2), u.ravel())), (ne, nv)).tocsr()
    bord = cpt != 2
    EF = coo_matrix((np.full(len(inv), .5), (inv, fe)), (ne, nf)).tocsr() @ F
    d = csr_matrix((np.where(bord, 0, .5), (np.arange(ne), np.arange(ne))), (ne, ne)); d1 = csr_matrix((np.where(bord, 1, .5), (np.arange(ne), np.arange(ne))), (ne, ne))
    E = d1 @ M + d @ EF
    val = np.bincount(f.ravel(), minlength=nv).astype(float); val[val == 0] = 1
    VF = coo_matrix((np.ones(nf * 4), (f.ravel(), np.repeat(np.arange(nf), 4))), (nv, nf)).tocsr() @ F
    ev = np.bincount(u.ravel(), minlength=nv).astype(float); ev[ev == 0] = 1
    VE = coo_matrix((np.ones(ne * 2), (u.ravel(), np.repeat(np.arange(ne), 2))), (nv, ne)).tocsr() @ M
    D = lambda x: csr_matrix((x, (np.arange(nv), np.arange(nv))), (nv, nv))
    surbord = np.zeros(nv, bool); surbord[u[bord].ravel()] = True
    I = D(np.ones(nv))
    V = D(np.where(surbord, 0, 1 / val ** 2)) @ VF + D(np.where(surbord, 0, 2 / (ev * val))) @ VE + D(np.where(surbord, 0, (val - 3) / val)) @ I
    ub = u[bord]; VB = coo_matrix((np.full(len(ub) * 2, .125), (ub.ravel(), ub[:, ::-1].ravel())), (nv, nv)).tocsr()
    V = V + D(np.where(surbord, .75, 0)) @ I + VB
    from scipy.sparse import vstack
    A = vstack([V, E, F]).tocsr()
    ie = inv.reshape(nf, 4)
    nf_ = [np.stack([f[:, k], nv + ie[:, k], nv + ne + np.arange(nf), nv + ie[:, k - 1]], 1) for k in range(4)]
    # UV : linéaire (les coutures restent où elles sont).
    et = np.sort(np.stack([ft, np.roll(ft, -1, 1)], 2).reshape(-1, 2), 1); ut, it = np.unique(et, axis=0, return_inverse=True); it = it.ravel().reshape(nf, 4); nte = len(ut)
    MT = coo_matrix((np.full(nte * 2, .5), (np.repeat(np.arange(nte), 2), ut.ravel())), (nte, nt)).tocsr()
    FT = coo_matrix((np.full(nf * 4, .25), (np.repeat(np.arange(nf), 4), ft.ravel())), (nf, nt)).tocsr()
    B = vstack([csr_matrix((np.ones(nt), (np.arange(nt), np.arange(nt))), (nt, nt)), MT, FT]).tocsr()
    nft = [np.stack([ft[:, k], nt + it[:, k], nt + nte + np.arange(nf), nt + it[:, k - 1]], 1) for k in range(4)]
    return np.concatenate(nf_), np.concatenate(nft), A, B
