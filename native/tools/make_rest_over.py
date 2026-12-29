#!/usr/bin/env python3
"""Makes rest_over.wav, the sound that says a rest is over: three rising bell notes. Original work, no samples."""
import math, struct, sys, wave

RATE = 44100
NOTES = [(0.00, 1046.5, 0.8), (0.14, 1318.5, 0.9), (0.28, 2093.0, 1.0)]  # start s, Hz, level: C6 E6 C7
PARTIALS = [(1, 1.0, 5), (2, 0.45, 8), (3, 0.22, 12), (4.2, 0.10, 20)]   # ratio, level, decay

def at(t):
    v = 0
    for start, hz, level in NOTES:
        s = t - start
        if s >= 0:
            v += level * min(1, s / 0.004) * sum(a * math.exp(-d * s) * math.sin(2 * math.pi * hz * r * s) for r, a, d in PARTIALS)
    return v

LENGTH = 1.1
raw = [math.tanh(1.3 * at(i / RATE)) * min(1, (LENGTH - i / RATE) / 0.08) for i in range(int(LENGTH * RATE))]
peak = max(map(abs, raw))
out = [x / peak * 0.97 for x in raw]
with wave.open(sys.argv[1], "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
    w.writeframes(b"".join(struct.pack("<h", int(x * 32767)) for x in out))
print("rms", math.sqrt(sum(x * x for x in out) / len(out)), "seconds", LENGTH)
