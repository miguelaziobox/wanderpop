"""Generate WanderPop's THIRD shared map: wp_relief_512.png (RGBA8, linear data, seamlessly tileable).

Height/bump data for the runtime shader (0.5 = flat). Gives real surface variation per material family
without any per-house texture and without unique normal maps:

  R  stucco / render relief : trowelled patches (stepped layers), mid grain, pits, hairline cracks
  G  ashlar stone           : rows of random-width blocks, mortar joints, bevels, rough faces
  B  painted wood boards    : vertical planks, grooves, long grain
  A  gloss / roughness variation : weathered vs. fresh patches (drives reflection breakup)

Roof tile relief is not stored here: it reuses wp_wear_mask_512.png channel A (barrel tiles).
Maps in the whole system: packed_RGBA_shared_masks.png + wp_wear_mask_512.png + wp_relief_512.png.

Usage: hython wp_make_relief_map.py <out.png>
"""
import sys

import numpy as np

from wp_make_wear_mask import N, fft_noise, png_rgba  # noqa: E402


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def stucco(rng):
    layers = fft_noise(rng, 1.5, 6, 0.8)
    terrace = np.floor(layers * 1.6) / 1.6                       # stepped repaint / render patches
    terrace = terrace * 0.5 + smoothstep(-0.2, 0.2, layers) * 0.5  # soften steps slightly
    mid = fft_noise(rng, 14, 80, 0.55)
    fine = fft_noise(rng, 90, 220, 0.2)
    pits = np.clip((fft_noise(rng, 60, 200, 0.1) - 1.9) * 1.5, 0.0, 1.0)
    ridge = np.abs(fft_noise(rng, 3, 22, 0.7))                   # zero crossings -> thin winding lines
    sparse = smoothstep(-0.2, 0.6, fft_noise(rng, 1.5, 5, 0.8))   # cracks only in some regions
    cracks = (1.0 - smoothstep(0.0, 0.09, ridge)) * sparse
    h = 0.5 + 0.11 * terrace + 0.045 * mid + 0.018 * fine - 0.20 * pits - 0.42 * cracks
    return np.clip(h, 0.0, 1.0)


def ashlar(rng, rows=8):
    rh = N // rows
    h = np.zeros((N, N), np.float32)
    face = fft_noise(rng, 8, 60, 0.6) * 0.04 + fft_noise(rng, 60, 180, 0.2) * 0.02
    xs = np.arange(N, dtype=np.float32)
    for r in range(rows):
        w = []
        while sum(w) < N:
            w.append(rng.uniform(70, 150))
        w = np.array(w) * (N / sum(w))
        edges = np.concatenate([[0.0], np.cumsum(w)]) + rng.uniform(0, N)
        edges = edges % N
        order = np.sort(edges[:-1])
        bounds = np.concatenate([order, [order[0] + N]])
        for y in range(r * rh, (r + 1) * rh):
            dy = min(y - r * rh, (r + 1) * rh - 1 - y)
            xr = np.where(xs < order[0], xs + N, xs)
            idx = np.searchsorted(bounds, xr, side="right") - 1
            idx = np.clip(idx, 0, len(order) - 1)
            left, right = bounds[idx], bounds[idx + 1]
            dx = np.minimum(xr - left, right - xr)
            d = np.minimum(dx, dy)
            level = rng.uniform(-0.05, 0.05, len(order))[idx]
            bevel = smoothstep(2.5, 8.0, d)
            h[y] = 0.5 + (bevel - 1.0) * 0.30 + level * bevel
    return np.clip(h + face, 0.0, 1.0)


def boards(rng, planks=8):
    pw = N // planks
    x = np.tile(np.arange(N), (N, 1))
    p = (x % pw)
    groove = 1.0 - smoothstep(0.0, 3.0, np.minimum(p, pw - 1 - p))
    # long grain: noise strong along x, nearly constant along y
    spec = np.fft.fft2(rng.standard_normal((N, N)))
    fx = np.fft.fftfreq(N) * N
    FX, FY = np.meshgrid(fx, fx)
    filt = np.where((np.abs(FX) >= 18) & (np.abs(FX) <= 140) & (np.abs(FY) <= 5), 1.0, 0.0)
    g = np.real(np.fft.ifft2(spec * filt))
    g = (g - g.mean()) / (g.std() + 1e-9)
    plank_level = rng.uniform(-0.04, 0.04, planks)[(x // pw) % planks]
    h = 0.5 + 0.07 * g + plank_level - 0.30 * groove
    return np.clip(h, 0.0, 1.0)


def gloss(rng):
    f = fft_noise(rng, 2, 14, 0.9) * 0.7 + fft_noise(rng, 14, 70, 0.7) * 0.3
    return np.clip(0.5 + f * 0.24, 0.0, 1.0)


def make(path, seed=20261212):
    rng = np.random.default_rng(seed)
    chans = [stucco(rng), ashlar(rng), boards(rng), gloss(rng)]
    arr = np.clip(np.stack(chans, -1) * 255.0 + 0.5, 0, 255).astype(np.uint8)
    png_rgba(path, arr)
    out = {}
    for n, c in zip("RGBA", chans):
        seam = float(np.abs(c[:, 0] - c[:, -1]).mean() + np.abs(c[0, :] - c[-1, :]).mean())
        inner = float(np.abs(c[:, 255] - c[:, 256]).mean() + np.abs(c[255, :] - c[256, :]).mean())
        out[n] = dict(mean=round(float(c.mean()), 3), seam=round(seam, 4), interior=round(inner, 4))
    return out


if __name__ == "__main__":
    print(make(sys.argv[1] if len(sys.argv) > 1 else "wp_relief_512.png"))
