"""Turns the cut-outs of the cars into smooth curves with VectorCraft, the drawing program of the ArtCraft suite, and reads the curves back.

python3 curves.py <masks folder> <curves folder>   traces every mask that has no curve yet, four at a time
edge(svg, left, n) gives the top and the bottom of the car column by column, finer than a pixel. Needs numpy to read, VectorCraft to trace."""
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

CLI = '/Applications/VectorCraft.app/Contents/MacOS/vectorcraft-cli'
STEPS = 8  # straight pieces per curve


def trace(job):
    mask, svg = job
    run = subprocess.run([CLI, 'run', '--in', mask, '--cmd', 'select.all', '--cmd', 'imageTrace.makeAndExpand', '--params', '{"preset":"Silhouettes"}', '--export', svg], capture_output=True, text=True)
    return run.returncode == 0 and os.path.exists(svg)


def loops(svg):
    """Every closed line of the drawing as points."""
    out = []
    for d in re.findall(r'<path[^>]*\bd="([^"]+)"', open(svg).read()):
        now = (0.0, 0.0)
        for op, rest in re.findall(r'([A-Za-z])([^A-Za-z]*)', d):
            v = [float(x) for x in re.findall(r'-?\d*\.?\d+(?:e-?\d+)?', rest)]
            if op == 'M':
                out.append([])
            if op in 'ML':
                for i in range(0, len(v), 2):
                    now = (v[i], v[i + 1])
                    out[-1].append(now)
            elif op == 'C':
                for i in range(0, len(v), 6):
                    a, b, c, e = now, v[i:i + 2], v[i + 2:i + 4], v[i + 4:i + 6]
                    for k in range(1, STEPS + 1):
                        t = k / STEPS
                        out[-1].append(tuple((1 - t) ** 3 * a[q] + 3 * t * (1 - t) ** 2 * b[q] + 3 * t * t * (1 - t) * c[q] + t ** 3 * e[q] for q in (0, 1)))
                    now = tuple(e)
            elif op != 'Z':
                raise ValueError(f'{svg}: unknown step {op} in a path')
    return out


def edge(svg, left, n):
    import numpy as np
    x = left + np.arange(n) + 0.5
    best = None
    for p in loops(svg):
        p = np.array(p)
        wide = p[:, 0].max() - p[:, 0].min()
        if len(p) < 9 or abs(wide / n - 1) > 0.06 or abs(p[:, 0].min() - left) > 0.05 * n:  # the frame of the picture, or a speck
            continue
        top, bottom = np.full(n, np.inf), np.full(n, -np.inf)
        for (x0, y0), (x1, y1) in zip(p, np.roll(p, -1, 0)):
            if x0 == x1:
                continue
            i = slice(*np.searchsorted(x, sorted((x0, x1))))
            y = y0 + (y1 - y0) * (x[i] - x0) / (x1 - x0)
            top[i], bottom[i] = np.minimum(top[i], y), np.maximum(bottom[i], y)
        ok = np.isfinite(top)
        if ok.mean() > 0.97 and (best is None or wide > best[0]):
            at = np.arange(n)
            best = wide, np.interp(at, at[ok], top[ok]), np.interp(at, at[ok], bottom[ok])
    return best and best[1:]


if __name__ == '__main__':
    masks, curves = sys.argv[1:3]
    os.makedirs(curves, exist_ok=True)
    jobs = [(f'{masks}/{f}', f'{curves}/{f[:-4]}.svg') for f in sorted(os.listdir(masks)) if f.endswith('.png') and not os.path.exists(f'{curves}/{f[:-4]}.svg')]
    with ThreadPoolExecutor(4) as pool:
        done = list(pool.map(trace, jobs))
    print(sum(done), 'traced,', len(done) - sum(done), 'failed')
