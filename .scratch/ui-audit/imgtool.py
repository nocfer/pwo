#!/usr/bin/env python3
"""Tiny PNG reader/writer (no external deps) for pixel-level UI measurements.

usage:
  imgtool.py crop  in.png dy dx h w out.png [scale]
  imgtool.py probe in.png y x0 x1      # print runs of colours along row y
  imgtool.py bbox  in.png r g b        # bounding box of an exact-ish colour
"""
import struct
import sys
import zlib


def read_png(path):
    data = open(path, "rb").read()
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    pos = 8
    idat = b""
    w = h = bit = ctype = None
    while pos < len(data):
        (ln,) = struct.unpack(">I", data[pos : pos + 4])
        typ = data[pos + 4 : pos + 8]
        chunk = data[pos + 8 : pos + 8 + ln]
        if typ == b"IHDR":
            w, h, bit, ctype, comp, filt, inter = struct.unpack(">IIBBBBB", chunk)
            assert bit == 8 and inter == 0, (bit, inter)
        elif typ == b"IDAT":
            idat += chunk
        elif typ == b"IEND":
            break
        pos += 12 + ln
    raw = zlib.decompress(idat)
    nch = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[ctype]
    stride = w * nch
    out = bytearray(h * stride)
    prev = bytearray(stride)
    p = 0
    for y in range(h):
        f = raw[p]
        p += 1
        line = bytearray(raw[p : p + stride])
        p += stride
        if f == 1:
            for i in range(nch, stride):
                line[i] = (line[i] + line[i - nch]) & 0xFF
        elif f == 2:
            for i in range(stride):
                line[i] = (line[i] + prev[i]) & 0xFF
        elif f == 3:
            for i in range(stride):
                a = line[i - nch] if i >= nch else 0
                line[i] = (line[i] + ((a + prev[i]) >> 1)) & 0xFF
        elif f == 4:
            for i in range(stride):
                a = line[i - nch] if i >= nch else 0
                b = prev[i]
                c = prev[i - nch] if i >= nch else 0
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                line[i] = (line[i] + pr) & 0xFF
        out[y * stride : (y + 1) * stride] = line
        prev = line
    return w, h, nch, out


def px(img, x, y):
    w, h, nch, buf = img
    i = (y * w + x) * nch
    return tuple(buf[i : i + 3])


def write_png(path, w, h, getpx):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            r, g, b = getpx(x, y)
            raw += bytes((r, g, b))
    def chunk(typ, body):
        return (
            struct.pack(">I", len(body))
            + typ
            + body
            + struct.pack(">I", zlib.crc32(typ + body) & 0xFFFFFFFF)
        )

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(raw), 6))
    png += chunk(b"IEND", b"")
    open(path, "wb").write(png)


def near(c, t, tol=14):
    return all(abs(c[i] - t[i]) <= tol for i in range(3))


def main():
    cmd = sys.argv[1]
    img = read_png(sys.argv[2])
    w, h, _, _ = img
    if cmd == "crop":
        y, x, hh, ww = map(int, sys.argv[3:7])
        out = sys.argv[7]
        scale = int(sys.argv[8]) if len(sys.argv) > 8 else 2
        y2, x2 = min(y + hh, h), min(x + ww, w)
        write_png(out, (x2 - x) * scale, (y2 - y) * scale,
                  lambda xx, yy: px(img, x + xx // scale, y + yy // scale))
        print(out, (x2 - x), "x", (y2 - y), "scaled", scale)
    elif cmd == "probe":
        y = int(sys.argv[3]); x0 = int(sys.argv[4]); x1 = int(sys.argv[5])
        prev = None; start = x0
        for x in range(x0, min(x1, w)):
            c = px(img, x, y)
            key = tuple(v // 24 for v in c)
            if key != prev:
                if prev is not None:
                    print(f"x {start:4d}-{x-1:4d}  {px(img, start, y)}")
                prev = key; start = x
        print(f"x {start:4d}-{x1-1:4d}  {px(img, start, y)}")
    elif cmd == "bbox":
        t = tuple(map(int, sys.argv[3:6]))
        xs = []; ys = []
        for y in range(h):
            for x in range(w):
                if near(px(img, x, y), t):
                    xs.append(x); ys.append(y)
        if xs:
            print("bbox", min(xs), min(ys), max(xs), max(ys))
        else:
            print("none")


main()
