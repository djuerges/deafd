#!/usr/bin/env python3
"""Generate simple extension icons (blue disc with white slash) without dependencies."""
import struct, zlib, os, math

OUT = os.path.join(os.path.dirname(__file__), "..", "extension", "icons")
os.makedirs(OUT, exist_ok=True)


def png(size):
    ss = 4  # supersampling
    rows = []
    c = size / 2
    r = size * 0.47
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            cov_disc = cov_slash = 0
            for sy in range(ss):
                for sx in range(ss):
                    px = x + (sx + 0.5) / ss
                    py = y + (sy + 0.5) / ss
                    if math.hypot(px - c, py - c) <= r:
                        cov_disc += 1
                        # slash: distance to line from top-right to bottom-left
                        d = abs((px - c) + (py - c)) / math.sqrt(2)
                        along = abs((px - c) - (py - c)) / math.sqrt(2)
                        if d <= size * 0.07 and along <= r * 0.72:
                            cov_slash += 1
            n = ss * ss
            a = cov_disc / n
            s = cov_slash / cov_disc if cov_disc else 0
            rr = int(30 + (255 - 30) * s)
            gg = int(110 + (255 - 110) * s)
            bb = int(220 + (255 - 220) * s)
            row += bytes([rr, gg, bb, int(255 * a)])
        rows.append(bytes(row))
    raw = b"".join(rows)

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(raw, 9))
        + chunk(b"IEND", b"")
    )


for s in (16, 48, 128):
    with open(os.path.join(OUT, f"icon{s}.png"), "wb") as f:
        f.write(png(s))
print("icons written to", os.path.abspath(OUT))
