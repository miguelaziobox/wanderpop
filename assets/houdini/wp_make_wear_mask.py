"""Generate WanderPop's second shared mask: wp_wear_mask_512.png (RGBA8, linear data, seamlessly tileable).

  R  dirt / damp / sun-fade wash      (low-mid frequency FBM; multiply or darken base colour)
  G  scratches, chips, peeled paint   (sparse marks; lighten/cut base colour, roughen)
  B  plaster / stucco grain           (fine band-passed noise; micro breakup)
  A  roof tile cadence                (rows of barrel tiles with row-offset shadow lines; roofs only)

Together with the existing packed_RGBA_shared_masks.png (R paper fibers, G hand-paint wash,
B roughness breakup, A cardboard-edge cadence) this is the whole material system: TWO 512x512
textures (~2.7 MiB GPU with mips) for every house, instead of per-house maps.

Procedural + deterministic (seeded). Pure numpy, no external images.
Usage:  hython wp_make_wear_mask.py <out.png>
"""
import struct
import sys
import zlib

import numpy as np

N = 512


def fft_noise(rng, lo, hi, beta=1.0):
    """Tileable band-limited noise: white noise filtered in frequency space (cycles per tile)."""
    spec = np.fft.fft2(rng.standard_normal((N, N)))
    fx = np.fft.fftfreq(N) * N
    f = np.hypot(*np.meshgrid(fx, fx))
    filt = np.where((f >= lo) & (f <= hi), 1.0 / np.maximum(f, 1.0) ** beta, 0.0)
    out = np.real(np.fft.ifft2(spec * filt))
    out -= out.mean()
    return out / (out.std() + 1e-9)


def squash(x, centre=0.5, spread=0.22):
    return np.clip(centre + x * spread, 0.0, 1.0)


def dirt(rng):
    f = fft_noise(rng, 2, 10, 1.0) * 0.6 + fft_noise(rng, 10, 40, 1.0) * 0.4
    return squash(f, 0.52, 0.22)


def grain(rng):
    f = fft_noise(rng, 70, 200, 0.2)
    return squash(f, 0.5, 0.17)


def scratches(rng):
    g = np.zeros((N, N), np.float32)

    def stamp(x, y, v):
        g[int(y) % N, int(x) % N] = max(g[int(y) % N, int(x) % N], v)

    for _ in range(170):  # thin hairline scratches with wrap-around
        x, y = rng.uniform(0, N, 2)
        ang = rng.choice([rng.uniform(-0.25, 0.25), rng.uniform(1.3, 1.85)]) + rng.uniform(-0.3, 0.3)
        ln, v = rng.uniform(10, 70), rng.uniform(0.35, 0.95)
        for s in np.linspace(0, ln, int(ln * 1.5)):
            stamp(x + np.cos(ang) * s, y + np.sin(ang) * s, v * (1 - s / ln * 0.5))
    # chips / peeled paint: thresholded blobby noise with ragged edges
    blob = fft_noise(rng, 6, 48, 0.6)
    ragged = fft_noise(rng, 40, 140, 0.3) * 0.35
    chips = np.clip((blob + ragged - 2.05) * 1.6, 0.0, 1.0)
    g = np.maximum(g, chips.astype(np.float32) * 0.9)
    # soften by one px so mips stay clean
    g = (g + np.roll(g, 1, 0) * 0.5 + np.roll(g, 1, 1) * 0.5) / 2.0
    return np.clip(g, 0.0, 1.0)


def tiles(rng):
    """Barrel-tile roof relief: 16 columns x 8 rows per tile (integer counts keep it tileable)."""
    cols, rows = 16, 8
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    ry = (y * rows) % 1.0
    row_i = np.floor(y * rows)
    cx = (x * cols + 0.5 * (row_i % 2) * 0.0) % 1.0  # barrel tiles stay in column alignment
    barrel = 0.5 + 0.5 * np.cos((cx - 0.5) * 2 * np.pi)           # round cross-section
    overlap = np.clip(1.0 - ry * 1.15, 0.0, 1.0) ** 1.3           # shadow below each tile's lip
    shade = 0.55 * barrel + 0.45 * (1.0 - overlap * 0.85)
    per_tile = fft_noise(rng, 8, 30, 0.3) * 0.05                  # per-tile tone variation
    return np.clip(shade + per_tile, 0.0, 1.0)


def png_rgba(path, arr):
    h, w, _ = arr.shape
    raw = b"".join(b"\x00" + arr[r].tobytes() for r in range(h))

    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n")
        f.write(chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)))
        f.write(chunk(b"IDAT", zlib.compress(raw, 9)))
        f.write(chunk(b"IEND", b""))


def seam_error(ch):
    """Mean |difference| across the wrap seam vs. between neighbouring interior columns."""
    seam = np.abs(ch[:, 0] - ch[:, -1]).mean() + np.abs(ch[0, :] - ch[-1, :]).mean()
    inner = np.abs(ch[:, 255] - ch[:, 256]).mean() + np.abs(ch[255, :] - ch[256, :]).mean()
    return float(seam), float(inner)


def make(path, seed=20261211):
    rng = np.random.default_rng(seed)
    r, g, b, a = dirt(rng), scratches(rng), grain(rng), tiles(rng)
    rgba = np.stack([r, g, b, a], -1)
    rgba8 = np.clip(rgba * 255.0 + 0.5, 0, 255).astype(np.uint8)
    png_rgba(path, rgba8)
    return {name: dict(mean=round(float(ch.mean()), 3), seam_vs_interior=[round(v, 4) for v in seam_error(ch)])
            for name, ch in zip("RGBA", [r, g, b, a])}


if __name__ == "__main__":
    print(make(sys.argv[1] if len(sys.argv) > 1 else "wp_wear_mask_512.png"))
