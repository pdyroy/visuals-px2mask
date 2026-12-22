"""Lernt die kleinen Netze des Buchs auf gerechneten Zellbildern (JAX, nur CPU).

python lernen/lerne.py <netz> <ordner mit a.bin b.bin v.bin> <dauer> [weiter]
dauer: 600 sind Sekunden, 1500x sind Schritte (für einen fairen Vergleich von skip und ohne).
weiter: fängt mit den Gewichten aus <ordner>/<netz>.json an.
netz: skip, ohne, klick, maske. Schreibt <ordner>/<netz>.json mit Gewichten als Bytes und einer Probe zum Vergleich mit src/netz.js
"""
import base64, json, sys, time
import numpy as np, jax, jax.numpy as jnp
from jax import lax

NAME, ORDNER, DAUER, ZAEHLT = sys.argv[1], sys.argv[2], float(sys.argv[3].rstrip('x')), sys.argv[3].endswith('x')
rng = np.random.default_rng(0)

def lies(*namen):
    d = np.concatenate([np.fromfile(f'{ORDNER}/{n}', np.uint8).reshape(-1, 2, 64, 64) for n in namen])
    return d[:, 0].astype(np.float32) / 255, d[:, 1].astype(np.int32)
X, Y = lies('a.bin', 'b.bin'); XV, YV = lies('v.bin')

def ziele(y):
    """Klassen (0 Grund, 1 Kern, 2 Grenze zwischen zwei Kernen) und Pfeile zur Mitte des eigenen Kerns"""
    n = len(y); g = np.pad(y, ((0, 0), (1, 1), (1, 1))); klein = np.full(y.shape, 99); gross = np.zeros(y.shape, int)
    for j in range(3):
        for i in range(3):
            q = g[:, j:j + 64, i:i + 64]; klein = np.minimum(klein, np.where(q > 0, q, 99)); gross = np.maximum(gross, q)
    klasse = np.where(y > 0, 1, 0); klasse[(y > 0) & (gross != klein)] = 2
    v, u = np.mgrid[0:64, 0:64]; fluss = np.zeros((n, 2, 64, 64), np.float32)
    for i in range(n):
        for k in range(1, y[i].max() + 1):
            m = y[i] == k
            if not m.any(): continue
            dx, dy = u[m].mean() - u[m], v[m].mean() - v[m]; l = np.maximum(np.hypot(dx, dy), 1.0); fluss[i, 0][m] = dx / l; fluss[i, 1][m] = dy / l
    return klasse.astype(np.int32), fluss

def dreh(k, *f):
    """Spiegeln und Drehen in Vierteln; Bilder und Nummern, keine Pfeile"""
    aus = []
    for q in f:
        q = np.rot90(q, k % 4, axes=(1, 2)); aus.append(q[:, :, ::-1] if k >= 4 else q)
    return aus

def anfang(ein, aus, kern): return rng.normal(0, np.sqrt(2 / (ein * kern * kern)), (aus, ein, kern, kern)).astype(np.float32)
def falte(x, w, b, d=1):
    r = (w.shape[2] - 1) // 2 * d
    return lax.conv_general_dilated(x, w, (1, 1), [(r, r), (r, r)], rhs_dilation=(d, d)) + b[None, :, None, None]
def zwei(p, n, x): return jax.nn.relu(falte(jax.nn.relu(falte(x, p[n + '1'], p[n + '1b'])), p[n + '2'], p[n + '2b']))
def pool(x): return lax.reduce_window(x, -jnp.inf, lax.max, (1, 1, 2, 2), (1, 1, 2, 2), 'VALID')
def hoch(x): return jnp.repeat(jnp.repeat(x, 2, 2), 2, 3)
def stufe(p, n, ein, aus):
    p[n + '1'], p[n + '1b'], p[n + '2'], p[n + '2b'] = anfang(ein, aus, 3), np.zeros(aus, np.float32), anfang(aus, aus, 3), np.zeros(aus, np.float32)
def unet_neu(skip, aus):
    p = {}; stufe(p, 'a', 1, 8); stufe(p, 'b', 8, 16); stufe(p, 'c', 16, 32); stufe(p, 'd', 32 + 16 * skip, 16); stufe(p, 'e', 16 + 8 * skip, 8)
    p['f'], p['fb'] = anfang(8, aus, 1), np.zeros(aus, np.float32); return p
def unet(p, x, skip):
    x = (x[:, None] - 0.3) * 4; a = zwei(p, 'a', x); b = zwei(p, 'b', pool(a)); c = zwei(p, 'c', pool(b)); hc = hoch(c)
    d = zwei(p, 'd', jnp.concatenate([hc, b], 1) if skip else hc); hd = hoch(d); e = zwei(p, 'e', jnp.concatenate([hd, a], 1) if skip else hd)
    return falte(e, p['f'], p['fb'])

# ---------- vier Aufgaben ----------
if NAME in ('skip', 'ohne'):
    SKIP = NAME == 'skip'; P = unet_neu(SKIP, 5); K, F = ziele(Y); KV, FV = ziele(YV); netz = lambda p, x: unet(p, x, SKIP)
    def verlust(p, s):
        x, k, f = s; o = netz(p, x); l = jax.nn.log_softmax(o[:, :3], 1); ce = -jnp.take_along_axis(l, k[:, None], 1)[:, 0]
        w = jnp.where(k == 2, 5.0, 1.0); innen = (k > 0)[:, None]
        return (ce * w).sum() / w.sum() + 0.5 * (((o[:, 3:] - f) ** 2) * innen).sum() / (2 * innen.sum())
    def stapel():
        i = rng.integers(0, len(X), 32); return X[i], K[i], F[i]
    probe = (XV[:1],); pruef = (XV[:100], KV[:100], FV[:100])
elif NAME == 'klick':
    # Bild einmal kodieren (U-Net, 16 Merkmale je Pixel), dann je Klick ein kleiner Dekodierer mit drei Masken: Kern, Gruppe, alle Kerne
    from scipy import ndimage
    P = unet_neu(True, 16); P |= {'g1': anfang(18, 16, 3), 'g1b': np.zeros(16, np.float32), 'g2': anfang(16, 16, 3), 'g2b': np.zeros(16, np.float32), 'g3': anfang(16, 16, 3), 'g3b': np.zeros(16, np.float32), 'g4': anfang(16, 3, 1), 'g4b': np.zeros(3, np.float32), 's': np.zeros((3, 16), np.float32), 'sb': np.zeros(3, np.float32)}
    V, U = np.mgrid[0:64, 0:64].astype(np.float32); acht = np.ones((3, 3))
    G = np.stack([ndimage.label(y > 0, acht)[0] for y in Y]); GV = np.stack([ndimage.label(y > 0, acht)[0] for y in YV])
    def netz(p, x, kx, ky):
        m = unet(p, x, True); n = jnp.arange(len(x)); q = m[n, :, ky, kx]; r2 = (U[None] - kx[:, None, None]) ** 2 + (V[None] - ky[:, None, None]) ** 2
        z = jnp.concatenate([m * q[:, :, None, None], jnp.exp(-r2 / 18)[:, None], jnp.exp(-r2 / 200)[:, None]], 1)
        z = jax.nn.relu(falte(z, p['g1'], p['g1b'])); z = jax.nn.relu(falte(z, p['g2'], p['g2b'], 2)); z = jax.nn.relu(falte(z, p['g3'], p['g3b'], 4)); o = falte(z, p['g4'], p['g4b'])
        a = jax.nn.sigmoid(o); mm = (z[:, None] * a[:, :, None]).sum((3, 4)) / (a.sum((2, 3))[:, :, None] + 1)
        return o, (mm * p['s'][None]).sum(2) + p['sb']
    def verlust(p, s):
        x, kx, ky, w = s; o, guete = netz(p, x, kx, ky); a = jax.nn.sigmoid(o); ce = jnp.maximum(o, 0) - o * w + jnp.log1p(jnp.exp(-jnp.abs(o)))
        dice = 1 - (2 * (a * w).sum((2, 3)) + 1) / (a.sum((2, 3)) + w.sum((2, 3)) + 1); h = (o > 0); iou = (h & (w > 0.5)).sum((2, 3)) / jnp.maximum((h | (w > 0.5)).sum((2, 3)), 1)
        return ce.mean() + dice.mean() + ((jax.nn.sigmoid(guete) - lax.stop_gradient(iou)) ** 2).mean()
    def klicks(x, y, g):
        n = len(x); kx = np.zeros(n, np.int32); ky = np.zeros(n, np.int32)
        for i in range(n): v, u = np.nonzero(y[i]); j = rng.integers(len(v)); kx[i], ky[i] = u[j], v[j]
        n = np.arange(n); return x, kx, ky, np.stack([y == y[n, ky, kx][:, None, None], g == g[n, ky, kx][:, None, None], y > 0], 1).astype(np.float32)
    def stapel():
        i = rng.integers(0, len(X), 24); return klicks(*dreh(rng.integers(8), X[i], Y[i], G[i]))
    pruef = klicks(XV[:100], YV[:100], GV[:100]); probe = (XV[:1], np.array([20]), np.array([30]))
else:
    # Maskierter Autoencoder: 64 Kacheln zu 8 x 8, ein Teil verdeckt, das Netz ergänzt. Drei Transformer-Blöcke, 48 Zahlen je Kachel, 4 Köpfe
    D = 48; n01 = lambda *g: rng.normal(0, 0.02, g).astype(np.float32); lin = lambda e, a: rng.normal(0, np.sqrt(1 / e), (e, a)).astype(np.float32); o0 = lambda n: np.zeros(n, np.float32)
    P = {'ein': lin(64, D), 'einb': o0(D), 'ort': n01(64, D), 'leer': n01(D), 'aus': lin(D, 64), 'ausb': o0(64), 'n': np.ones(D, np.float32), 'nb': o0(D)}
    for i in range(3): P |= {f'{i}n': np.ones(D, np.float32), f'{i}nb': o0(D), f'{i}q': lin(D, 3 * D), f'{i}qb': o0(3 * D), f'{i}o': lin(D, D), f'{i}ob': o0(D), f'{i}m': np.ones(D, np.float32), f'{i}mb': o0(D), f'{i}u': lin(D, 2 * D), f'{i}ub': o0(2 * D), f'{i}v': lin(2 * D, D), f'{i}vb': o0(D)}
    def norm(p, n, x): m = x.mean(-1, keepdims=True); s = jnp.sqrt(((x - m) ** 2).mean(-1, keepdims=True) + 1e-5); return (x - m) / s * p[n] + p[n + 'b']
    def kacheln(x): return ((x - 0.3) * 4).reshape(-1, 8, 8, 8, 8).transpose(0, 1, 3, 2, 4).reshape(-1, 64, 64)
    def netz(p, x, zu):
        t = kacheln(x) @ p['ein'] + p['einb']; t = jnp.where(zu[:, :, None], p['leer'], t) + p['ort']
        for i in range(3):
            q = (norm(p, f'{i}n', t) @ p[f'{i}q'] + p[f'{i}qb']).reshape(len(x), 64, 3, 4, D // 4).transpose(2, 0, 3, 1, 4)
            a = q[0] @ q[1].swapaxes(-1, -2) / np.sqrt(D // 4)
            a = jax.nn.softmax(jnp.where(zu[:, None, None, :], -1e9, a) if i < 2 else a, -1); t = t + (a @ q[2]).transpose(0, 2, 1, 3).reshape(len(x), 64, D) @ p[f'{i}o'] + p[f'{i}ob']
            t = t + jax.nn.relu(norm(p, f'{i}m', t) @ p[f'{i}u'] + p[f'{i}ub']) @ p[f'{i}v'] + p[f'{i}vb']
        return norm(p, 'n', t) @ p['aus'] + p['ausb']
    def verlust(p, s): x, zu = s; return ((((netz(p, x, zu) - kacheln(x)) ** 2).mean(-1)) * zu).sum() / zu.sum()
    def zudecken(n): a = rng.random((n, 64)).argsort(1).argsort(1); return a < rng.integers(16, 52, (n, 1))
    def stapel():
        i = rng.integers(0, len(X), 64); return dreh(rng.integers(8), X[i])[0], zudecken(64)
    pruef = (XV, rng.random((len(XV), 64)).argsort(1).argsort(1) < 32); probe = (XV[:1], pruef[1][:1])

# ---------- Lernen mit Adam ----------
P, SCHON, KURVE = {k: jnp.asarray(v) for k, v in P.items()}, 0, []
if sys.argv[4:] == ['weiter']:
    alt = json.load(open(f'{ORDNER}/{NAME}.json')); roh, i = np.frombuffer(base64.b64decode(alt['daten']), np.int8), 0; SCHON, KURVE = alt['schritte'], alt['kurve']
    for k, n, s in alt['felder']: P[k] = jnp.asarray(roh[i:i + n].astype(np.float32).reshape(P[k].shape) * s); i += n
@jax.jit
def schritt(p, m, v, i, rate, s):
    l, g = jax.value_and_grad(verlust)(p, s); n = jnp.sqrt(sum((x ** 2).sum() for x in g.values())); g = {k: x * jnp.minimum(1, 1 / n) for k, x in g.items()}
    m = {k: 0.9 * m[k] + 0.1 * g[k] for k in p}; v = {k: 0.999 * v[k] + 0.001 * g[k] ** 2 for k in p}
    return {k: p[k] - rate * (m[k] / (1 - 0.9 ** i)) / (jnp.sqrt(v[k] / (1 - 0.999 ** i)) + 1e-8) for k in p}, m, v, l
m = {k: jnp.zeros_like(x) for k, x in P.items()}; v = dict(m); i = 0; kurve = KURVE; schritt(P, m, v, 1, 0.0, stapel()); los = time.time(); lv = jax.jit(verlust)
while (t := (i if ZAEHLT else time.time() - los) / DAUER) < 1:
    i += 1; rate = 3e-3 * min(1, i / 100) * (0.5 + 0.5 * np.cos(np.pi * t)) + 1e-5; P, m, v, l = schritt(P, m, v, i, rate, stapel())
    if i % 100 == 0: kurve.append([SCHON + i, round(float(l), 4), round(float(lv(P, pruef)), 4)]); (i % 500 == 0) and print(NAME, kurve[-1], f'{t:.0%}', flush=True)

# ---------- als Bytes speichern ----------
felder, roh, Q = [], b'', {}
for k, x in P.items():
    x = np.asarray(x); s = float(np.abs(x).max()) / 127 or 1.0; b = np.clip(np.round(x / s), -127, 127).astype(np.int8); felder.append([k, int(b.size), float(f'{s:.6g}')]); roh += b.tobytes(); Q[k] = jnp.asarray(b.astype(np.float32) * float(f'{s:.6g}'))
o = netz(Q, *probe); o = o[0] if isinstance(o, tuple) else o
print(NAME, 'Schritte', SCHON + i, 'Parameter', len(roh), 'Prüfverlust', float(lv(P, pruef)), 'als Bytes', float(lv(Q, pruef)))
json.dump({'felder': felder, 'daten': base64.b64encode(roh).decode(), 'kurve': kurve, 'schritte': SCHON + i, 'pruefverlust': float(lv(Q, pruef)), 'probe': {'aus': [round(float(q), 4) for q in np.asarray(o).ravel()[::37]], 'zu': np.asarray(probe[-1]).astype(int).ravel().tolist() if NAME == 'maske' else None}}, open(f'{ORDNER}/{NAME}.json', 'w'))
