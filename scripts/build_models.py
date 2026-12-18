"""MakeHuman CC0 인체·의류 -> public/models/{male,female}.glb + 텍스처.

사용: python3 scripts/build_models.py <makehuman repo> <asset packs dir>
  asset packs dir: makehuman_system_assets_cc0/ 압축을 푼 폴더
필요: numpy scipy pillow
"""
import json, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
import scipy.sparse as sp

MH = Path(sys.argv[1]) / 'makehuman/data'
PK = Path(sys.argv[2])
OUT = Path(__file__).resolve().parent.parent / 'public/models'
OUT.mkdir(parents=True, exist_ok=True)
SYS = PK / 'makehuman_system_assets_cc0/clothes'
ARM_FROM_VERTICAL = 13  # 마네킹 팔 각도(도)


def read_obj(path):
    V, T, F, G, g = [], [], [], [], ''
    for l in open(path):
        s = l.split()
        if not s: continue
        if s[0] == 'v': V.append([float(x) for x in s[1:4]])
        elif s[0] == 'vt': T.append([float(x) for x in s[1:3]])
        elif s[0] in 'go': g = s[1] if len(s) > 1 else ''
        elif s[0] == 'f':
            c = [(int(t.split('/')[0]) - 1, int(t.split('/')[1]) - 1 if '/' in t and t.split('/')[1] else 0) for t in s[1:]]
            for i in range(1, len(c) - 1): F.append((c[0], c[i], c[i + 1])); G.append(g)
    F = np.array(F)
    return np.array(V), np.array(T or [[0, 0]]), F[:, :, 0], F[:, :, 1], np.array(G)


def target(V, name, w=1.0):
    for l in open(MH / 'targets/macrodetails' / (name + '.target')):
        s = l.split()
        if len(s) == 4 and s[0] != '#': V[int(s[0])] += w * np.array([float(x) for x in s[1:]])


def read_mhclo(path):
    rows, scale, on = [], {}, False
    for l in open(path):
        s = l.split()
        if not s: continue
        if s[0].endswith('_scale'): scale['xyz'.index(s[0][0])] = (int(s[1]), int(s[2]), float(s[3])); continue
        if s[0] == 'verts': on = True; continue
        if on:
            if s[0] == 'delete_verts': break
            if not s[0].isdigit(): continue
            if len(s) == 1: rows.append([int(s[0])] * 3 + [1, 0, 0, 0, 0, 0])
            else: rows.append([float(x) for x in s[:9]])
    R = np.array(rows)
    return R[:, :3].astype(int), R[:, 3:6], R[:, 6:9], scale


def fit(clo, V, A):
    I, W, O, sc = clo
    k = np.array([abs(V[sc[a][0]][a] - V[sc[a][1]][a]) / sc[a][2] if a in sc else 1 for a in range(3)])
    return (V[I] * W[:, :, None]).sum(1) + O * k, (A[I] * W[:, :, None]).sum(1)


def component(n, F, pick):
    from scipy.sparse.csgraph import connected_components
    e = np.vstack([F[:, :2], F[:, 1:]])
    _, lab = connected_components(sp.coo_matrix((np.ones(len(e)), e.T), (n, n)))
    order = sorted(set(lab), key=lambda l: -(lab == l).sum())
    return np.isin(lab, [order[i] for i in pick])


def normals(V, F):
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros_like(V)
    for i in range(3): np.add.at(N, F[:, i], n)
    return N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)


def lap(n, F):
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.vstack([e, e[:, ::-1]])
    A = sp.csr_matrix((np.ones(len(e)), e.T), (n, n)); A.data[:] = 1
    return A, sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A


def smooth(V, F, w, it):
    _, L = lap(len(V), F); w = np.broadcast_to(w, len(V))[:, None]
    for _ in range(it):
        V = V + w * .5 * (L @ V - V); V = V - w * .52 * (L @ V - V)
    return V


def raycast(P, D, V, F, lo, hi):
    """P+t*D (lo<t<hi) 가 삼각형에 닿는지"""
    a, e1, e2 = V[F[:, 0]], V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]
    hit = np.zeros(len(P), bool); bb = V[np.unique(F)]
    idx = np.where(((P > bb.min(0) - hi) & (P < bb.max(0) + hi)).all(1))[0]
    for c in np.array_split(idx, max(1, len(idx) // 200)):
        d, s = D[c][:, None], P[c][:, None] - a[None]
        h = np.cross(d, e2[None]); det = (e1[None] * h).sum(2); det[np.abs(det) < 1e-12] = 1e-12
        u = (s * h).sum(2) / det; q = np.cross(s, e1[None]); v = (d * q).sum(2) / det; t = (e2[None] * q).sum(2) / det
        hit[c] = ((u >= -.01) & (v >= -.01) & (u + v <= 1.01) & (t > lo) & (t < hi)).any(1)
    return hit


def erode(m, F, it):
    A, _ = lap(len(m), F)
    for _ in range(it): m = m & ~((A @ (~m).astype(float)) > 0)
    return m


def push_out(V, F, inner, eps, where):
    """안쪽 표면(inner: [(V,F)])보다 최소 eps 바깥으로"""
    for _ in range(6):
        D = np.zeros_like(V); mag = np.zeros(len(V))
        for iv, jf in inner:
            N = normals(iv, jf); u = np.unique(jf); t = cKDTree(iv[u])
            dist, k = t.query(V, 4); k = u[k]
            w = 1 / (dist + 1e-3) ** 2; w /= w.sum(1, keepdims=True)
            n = (N[k] * w[:, :, None]).sum(1); n[:, 1] *= .2; n /= np.linalg.norm(n, axis=1, keepdims=True)
            p = (iv[k] * w[:, :, None]).sum(1)
            need = np.where(where & (dist[:, 0] < 1.2), eps - ((V - p) * n).sum(1), 0).clip(0, .9)
            m = need > mag; D[m] = n[m] * need[m, None]; mag = np.maximum(mag, need)
        if mag.max() < 1e-3: break
        _, L = lap(len(V), F); sm = D  # 주변까지 완만하게 번지도록
        for _ in range(8): sm = L @ sm; sm = np.where((np.linalg.norm(sm, axis=1) < mag)[:, None], D, sm)
        V = V + sm
    return V


class Glb:
    def __init__(s): s.b = bytearray(); s.v = []; s.a = []; s.m = []; s.n = []
    def acc(s, x, typ, ct, tgt):
        while len(s.b) % 4: s.b.append(0)
        s.v.append(dict(buffer=0, byteOffset=len(s.b), byteLength=x.nbytes, target=tgt)); s.b += x.tobytes()
        d = dict(bufferView=len(s.v) - 1, componentType=ct, count=len(x), type=typ)
        if typ == 'VEC3': d.update(min=x.min(0).tolist(), max=x.max(0).tolist())
        s.a.append(d); return len(s.a) - 1
    def mesh(s, name, V, F, T=None, FT=None, mask=None):
        N = normals(V, F)
        if T is None: T, FT = np.zeros((1, 2)), np.zeros_like(F)
        k, inv = np.unique(np.stack([F.ravel(), FT.ravel()], 1), axis=0, return_inverse=True)
        uv = T[k[:, 1]].copy(); uv[:, 1] = 1 - uv[:, 1]
        at = dict(POSITION=s.acc(V[k[:, 0]].astype('<f4'), 'VEC3', 5126, 34962), NORMAL=s.acc(N[k[:, 0]].astype('<f4'), 'VEC3', 5126, 34962))
        if len(T) > 1: at['TEXCOORD_0'] = s.acc(uv.astype('<f4'), 'VEC2', 5126, 34962)
        if mask is not None: at['_MASK'] = s.acc(mask[k[:, 0]].astype('<f4'), 'SCALAR', 5126, 34962)
        ix = s.acc(inv.ravel().astype('<u2' if len(k) < 65535 else '<u4'), 'SCALAR', 5123 if len(k) < 65535 else 5125, 34963)
        s.m.append(dict(name=name, primitives=[dict(attributes=at, indices=ix)])); s.n.append(dict(name=name, mesh=len(s.m) - 1))
    def save(s, p):
        while len(s.b) % 4: s.b.append(0)
        j = json.dumps(dict(asset=dict(version='2.0', copyright='MakeHuman CC0'), scene=0, scenes=[dict(nodes=list(range(len(s.n))))], nodes=s.n, meshes=s.m, accessors=s.a, bufferViews=s.v, buffers=[dict(byteLength=len(s.b))])).encode()
        j += b' ' * (-len(j) % 4)
        Path(p).write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(s.b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(s.b), 0x004E4942) + s.b)


def boxy(V, F, shoulder, _):
    """허리가 달라붙지 않는 레귤러 핏: 가슴 아래 몸통 너비를 가슴~밑단으로 이어 줌"""
    V = V.copy(); V = smooth(V, F, .5, 4)
    arm = shoulder[1] - 2.3; y0 = V[:, 1].min(); cz = np.median(V[:, 2])
    ys = np.linspace(y0, arm, 24); body = np.abs(V[:, 0]) < abs(shoulder[0]) + .25
    for ax, c in ((0, 0.), (2, cz)):
        w = np.array([np.percentile(np.abs(V[body & (np.abs(V[:, 1] - y) < .3), ax] - c), 96) for y in ys])
        goal = np.maximum(w, np.linspace(w[:3].max(), w[-3:].max(), 24) * 1.02); goal = np.convolve(np.pad(goal, 2, 'edge'), np.ones(5) / 5, 'valid')
        f = np.interp(V[:, 1], ys, goal / w); fade = np.clip((arm + .4 - V[:, 1]) / 1.0, 0, 1) * body
        V[:, ax] = c + (V[:, ax] - c) * (1 + (f - 1) * fade)
    return V


def build(g):
    V, T, F, FT, G = read_obj(MH / '3dobjs/base.obj')
    target(V, f'asian-{g}-young', .5); target(V, f'caucasian-{g}-young', .5)
    target(V, f'universal-{g}-young-averagemuscle-averageweight')
    target(V, f'proportions/{g}-young-averagemuscle-averageweight-idealproportions', .6)
    rig = json.load(open(MH / 'rigs/default.mhskel')); wj = json.load(open(MH / 'rigs/default_weights.mhw'))['weights']
    J = lambda n: V[rig['joints'][n]].mean(0)
    A = np.zeros((len(V), 6))  # 팔 L/R, 발목 L/R, 다리 L/R 회전 가중치
    def under(b, root):
        while b:
            if b == root: return True
            b = rig['bones'][b]['parent']
    for k, sd in enumerate('LR'):
        for b, w in wj.items():
            f = 1. if under(b, 'upperarm01.' + sd) else .35 if b == 'shoulder01.' + sd else 0
            if f:
                w = np.array(w); A[w[:, 0].astype(int), k] += f * w[:, 1]
            for root, o in (('foot.', 2), ('upperleg01.', 4)):
                if under(b, root + sd):
                    w_ = np.array(w); A[w_[:, 0].astype(int), k + o] += w_[:, 1]
    piv, ang = [], []
    for sd in 'LR':
        h, e = J(f'upperarm01.{sd}____head'), J(f'lowerarm01.{sd}____head'); d = e - h
        cur = np.arctan2(d[0], -d[1]); tgt = np.sign(d[0]) * np.radians(ARM_FROM_VERTICAL); piv.append(h); ang.append(tgt - cur)
    leg = []
    for sd in 'LR':  # 벌어진 다리를 모으고, 발바닥은 바닥과 평행하게
        h, e = J(f'upperleg01.{sd}____head'), J(f'foot.{sd}____head'); d = e - h
        leg.append((e, h, np.sign(d[0]) * np.radians(1.5) - np.arctan2(d[0], -d[1])))
    piv += [l[0] for l in leg] + [l[1] for l in leg]; ang += [-l[2] for l in leg] + [l[2] for l in leg]
    def pose(P, w):
        for k in range(6):
            th = w[:, k] * ang[k]; q = P - piv[k]; P = P.copy()
            P[:, 0] = piv[k][0] + q[:, 0] * np.cos(th) - q[:, 1] * np.sin(th); P[:, 1] = piv[k][1] + q[:, 0] * np.sin(th) + q[:, 1] * np.cos(th)
        return P
    def cloth(path, pick=None):
        o = next(path.glob('*.obj')); _, t, f, ft, _ = read_obj(o)
        P, w = fit(read_mhclo(next(path.glob('*.mhclo'))), V, A); P = pose(P, w)
        if pick is not None:
            m = component(len(P), f, pick)[f[:, 0]]; f, ft = f[m], ft[m]
            u, inv = np.unique(f, return_inverse=True); P, f = P[u], inv.reshape(f.shape)
        return [P, f, t, ft]
    C = dict(tee=cloth(SYS / 'male_casualsuit06', [0]), jeans=cloth(SYS / 'male_casualsuit06', [1]),
             brown=cloth(SYS / 'shoes01', [0, 1]))
    B = pose(V, A)
    keep = (G == 'body') | np.isin(G, ['helper-l-eye', 'helper-r-eye']); BF = F[keep]
    u, inv = np.unique(BF, return_inverse=True); B, BF = B[u], inv.reshape(BF.shape)
    y = B[:, 1]; top, bot = y.max(), y.min(); H = top - bot
    # 매장 마네킹처럼 이목구비·피부 굴곡을 단순화
    rel = (y - bot) / H
    B = smooth(B, BF, np.where(rel > .86, .9, np.where((rel > .68) & (rel < .8) & (np.abs(B[:, 0]) < 1.9), 1., .25)), 30)
    # 옷 -> 몸, 상의 -> 하의 순으로 바깥쪽에 맞춤
    for p, e in [('jeans', .07)]:
        P = C[p]; P[0] = push_out(P[0], P[1], [(B, BF)], e, np.ones(len(P[0]), bool))
    P = C['tee']; P[0] = boxy(P[0], P[1], J('upperarm01.L____head'), A)
    P[0] = push_out(P[0], P[1], [(B, BF)], .10, np.ones(len(P[0]), bool))
    P[0] = push_out(P[0], P[1], [(C[p][0], C[p][1]) for p in ('jeans',)], .09, P[0][:, 1] < C['jeans'][0][:, 1].max() + .4)
    bits = dict(tee=1, jeans=2, brown=4)
    def cover(P, PF, names, lo, hi, er):
        N = normals(P, PF); m = np.zeros(len(P))
        for n in names: m += bits[n] * erode(raycast(P, N, C[n][0], C[n][1], lo, hi), PF, er)
        return m
    bm = cover(B, BF, bits, -.25, 1.0, 2)
    # 신발 속 발은 통째로 숨김
    for n, h in (('brown', .55),):
        bm = np.where((B[:, 1] < bot + h) & ((bm.astype(int) & bits[n]) == 0), bm + bits[n], bm)
    k = 1.75 / H; g0 = np.array([0, bot, 0])
    out = Glb(); S = lambda P: (P - g0) * k
    out.mesh('body', S(B), BF, mask=bm)
    for n in bits:
        P, f, t, ft = C[n]
        out.mesh(n, S(P), f, t, ft, cover(P, f, ['tee'], -.15, .8, 2) if n == 'jeans' else None)
    out.save(OUT / f'{g}.glb'); print(g, 'H', H, len(out.b) // 1024, 'KB')


def textures():
    d6 = SYS / 'male_casualsuit06'; op = lambda p, m='RGB': Image.open(p).convert(m)
    sz = (1024, 1024)
    op(d6 / 'male_casualsuit06_normal.png').resize(sz, 1).save(OUT / 'fold-normal.webp', quality=88)
    op(d6 / 'male_casualsuit06_ao.png').resize(sz, 1).save(OUT / 'fold-ao.webp', quality=80)
    op(d6 / 'male_casualsuit06_diffuse.png').resize(sz, 1).save(OUT / 'denim.webp', quality=86)
    op(SYS / 'shoes01/shoes01_diffuse.png').save(OUT / 'brown.webp', quality=86)
    op(SYS / 'shoes01/shoes01_normal.png').save(OUT / 'brown-normal.webp', quality=86)


textures()
for g in ('male', 'female'): build(g)
