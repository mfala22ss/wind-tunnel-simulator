"""Turns the lists made by planes.py and roads.py into the page's two data files.

python3 finish.py <folder with planes.json, cars.json, trucks.json, racers.json> <index_files>"""
import json, re, sys
from pathlib import Path

CREDIT = 'Facts from Wikipedia articles (CC BY-SA 4.0), gathered by the scripts in catalogue/. The last entry is the article, left empty when it is the same as the name.'
SHAPES = {
    'planes': 'name, maker, first year, last year, kind, span, length, height (m), wing area (m2), greatest weight (kg), cruise, stall (km/h), layout, engines, sweep (degrees), article',
    'cars': 'name, maker, first year, last year, body, length, width, height, wheelbase (m), weight (kg), drag coefficient, e where a size is estimated, article',
}


def plain(text):
    return re.sub(r'[^a-z0-9]', '', text.lower())


def tidy(name):
    """'ATR 72 ATR-72-210' says its name twice."""
    words = name.split(' ')
    for cut in range(1, len(words)):
        head, rest = ' '.join(words[:cut]), ' '.join(words[cut:])
        if len(plain(head)) > 2 and plain(rest).startswith(plain(head)):
            return rest
        for start in range(1, cut):  # 'Lancair Evolution Evolution 2'
            tail = ' '.join(words[start:cut])
            if len(plain(tail)) > 3 and plain(rest).startswith(plain(tail)):
                return ' '.join(words[:start]) + ' ' + rest
    return name


def rows(path):
    out, seen = [], set()
    for row in json.loads(path.read_text()):
        short = tidy(row[0])
        row[0] = (short if short.lower() not in seen else row[0]).split('|')[0].strip()
        seen.add(row[0].lower())
        row[1] = re.split(r'\|', row[1])[0].strip() or 'Unknown'
        row[-1] = '' if row[-1] == row[0] else row[-1]
        out.append(row)
    return json.dumps(sorted(out, key=lambda r: r[0].lower()), ensure_ascii=False, separators=(',', ':')).replace('],[', '],\n[')


if __name__ == '__main__':
    source, target = Path(sys.argv[1]), Path(sys.argv[2])
    (target / 'models-planes.js').write_text(f'/* Real aeroplanes: {SHAPES["planes"]}. {CREDIT} */\nTunnel.MODELS = {{ planes: {rows(source / "planes.json")} }};\n')
    parts = ',\n'.join(f'{k}: {rows(source / (k + ".json"))}' for k in ('cars', 'trucks', 'racers'))
    (target / 'models-roads.js').write_text(f'/* Real cars, lorries, buses and race cars: {SHAPES["cars"]}. {CREDIT} */\nObject.assign(Tunnel.MODELS, {{ {parts} }});\n')
