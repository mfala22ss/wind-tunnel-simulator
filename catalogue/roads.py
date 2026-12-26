"""Makes the lists of cars, lorries and buses, and racing cars from Wikipedia article source.
python3 roads.py cars|trucks|racers text.jsonl... [--drag drag.txt] > list.json
Every row is one information box: usually one generation of a model. Sizes are read from the box; a box without length, width and height is left out,
except that a missing width or height is taken from similar cars and marked e when the rest is there."""
import json, re, statistics, sys
import drag as stated
from wikitext import KILOGRAMS, METRES, clean, measures, templates, years

NAME, MAKER, FIRST, LAST, STYLE, LONG, WIDE, HIGH, BASE, WEIGHT, DRAG, FLAGS, ARTICLE = range(13)
STYLES = [('Pickup', r'pick-?up|\butes?\b|coup[eé] utility'), ('SUV', r'\bsuv\b|crossover|off-road|sport utility'), ('Van', r'\bvans?\b|\bmpv\b|minivan|minibus|kombi van|people carrier|multi-purpose'), ('Estate', r'estate|wagon|shooting.brake|touring|avant|kombi|break\b'),
          ('Hatchback', r'hatch|liftback|fastback saloon'), ('Sports', r'coup[eé]|roadster|convertible|cabriolet|spyder|spider|berlinetta|targa|barchetta|fastback|speedster|drophead'), ('Saloon', r'sedan|saloon|berlina|limousine|notchback|hardtop|tudor|fordor|phaeton|touring car|tourer|town car')]
LIMITS = {'cars': ((1.8, 7.2), (0.9, 2.5), (0.8, 2.6)), 'trucks': ((2.8, 26), (1.3, 3.3), (1.4, 4.7)), 'racers': ((2.4, 6.2), (1.1, 2.4), (0.55, 1.7))}


def plain(text):
    text = re.sub(r'\{\{\s*(?:nowrap|nobr|abbr|lang\|\w+)\s*\|([^{}|]*)[^{}]*\}\}', r'\1', clean(text))
    text = re.sub(r'\{\{\s*(?:(?:un)?bulleted ?list|plain ?list|ubl(?:ist)?|flatlist|hlist)[^|\n]*[|\n]?', '', text, flags=re.I)
    return re.sub(r'\s+', ' ', re.split(r'\n|\*|\{\{|\}\}|\(\(|;', text.strip('* \n'))[0]).strip(' ,|{}')


def first_measure(text, units, low, high):
    text = re.sub(r'<ref[^>/]*/>|<ref.*?</ref>', '', (text or '').replace('&nbsp;', ' ').replace('{{nbsp}}', ' '), flags=re.S)
    return next((v for v in measures(text, units) if low <= v <= high), None)


def style_of(text, group):
    text = clean(text).lower()
    if group == 'trucks':
        return 'Bus' if re.search(r'\bbus|coach|double-deck|trolley', text) and 'truck' not in text[:12] else 'Van' if re.search(r'\bvan', text) and not re.search('heavy', text) else 'Pickup' if re.search('pick-?up', text) and not re.search('truck|lorr|heavy|medium', text) else 'Lorry' if re.search('truck|lorr|heavy|medium|commercial|tractor', text) else None
    found = [(m.start(), name) for name, pattern in STYLES if (m := re.search(pattern, text))]
    return min(found)[1] if found else None


def named(title, box, count):
    """'BMW 3 Series' with a box called 'E90' becomes 'BMW 3 Series E90'; a box that already repeats the title is used as it is."""
    title = re.sub(r' \((?:car|automobile|truck|bus|vehicle|racing car)\)$', '', title)
    box = re.sub(r'^\W+|\W+$', '', re.sub(r'<br */?>.*', '', plain(box))) if count > 1 else ''
    box = re.sub(r'\(([^()]*)$', r'(\1)', box)
    if not box or box.lower() in title.lower():
        return title
    if box.split()[0].lower() == title.split()[0].lower():
        return box
    words = title.split()
    for i, w in enumerate(words[1:], 1):
        if len(w) > 2 and w.lower() in box.lower().split():
            return ' '.join(words[:i]) + ' ' + box
    return f'{title} {box}'


def maker_of(title, given, makers):
    for words in (3, 2, 1):
        head = ' '.join(title.split()[:words])
        if head in makers:
            return head
    given = re.split(r'[,/(•]| and ', plain(given))[0].strip()
    head = title.split()[0]
    return head if not given or given.lower().startswith(head.lower()) else given


def rows_of(article, group, makers):
    text = article['text']
    kinds = {'cars': r'infobox (?:automobile|car|electric vehicle)\b(?! engine| platform)', 'trucks': r'infobox (?:automobile|uk bus|bus|electric vehicle)\b(?! engine| platform)', 'racers': r'infobox (?:racing car|automobile)\b(?! engine)'}[group]
    boxes = [f for _, f in templates(text, kinds)]
    out, cats = [], '; '.join(re.findall(r'\[\[Category:([^\]|]+)', text))
    for f in boxes:
        limits = LIMITS[group]
        long_, wide, high = (first_measure(f.get(k), METRES, *lim) for k, lim in zip(('length', 'width', 'height'), limits))
        base = first_measure(f.get('wheelbase'), METRES, 1.2, 9)
        if group == 'racers' and not long_ and base and base > 1.9:
            long_ = 0
        if long_ is None or group == 'trucks' and not (wide and high) or group == 'cars' and not (wide and high or base):
            continue
        if base and long_ and not 0.35 * long_ < base < 0.88 * long_:
            base = None
        weight = first_measure(f.get('weight') or f.get('curb weight') or f.get('kerb weight'), KILOGRAMS, 250, 40000)
        when = years(f.get('production') or f.get('model years') or f.get('debut') or f.get('production date') or '') or years(f.get('model years') or '')
        if not when:
            continue
        ending = f.get('production') or f.get('model years') or ''
        last = 'now' if re.search('present', ending) else min(max(when), 2026) if group != 'racers' else None
        name = named(article['title'], f.get('name', ''), len(boxes))
        if len(name) > 64 or re.search(r'concept|prototype', name + f.get('class', ''), re.I) and group == 'cars':
            continue
        style = 'Race car' if group == 'racers' else style_of((f.get('body style', '') if group == 'cars' else '') + ' ' + f.get('class', '') + ' ' + f.get('floor type', '') + (' ' + article['title'] if group == 'trucks' else ''), group)
        if group == 'trucks' and re.search('floor type|doors', ' '.join(k for k in f if f[k])) and 'uk bus' in text.lower():
            style = 'Bus'
        if group == 'racers':
            kind = plain(f.get('category', ''))
            style = 'Formula' if re.search(r'formula|indy|champ ?car|grand prix|\bf1\b|cart\b', kind + ' ' + ' '.join(re.findall(r'\[\[Category:([^\]|]+)', text)), re.I) and not re.search(r'sports.?car|prototype|\bgt|le mans|group [a-c5-7]|can-am|touring', kind, re.I) else 'Sports racer'
        style = style or style_of(cats, group) or ('Saloon' if group == 'cars' else 'Lorry')
        when = [y for y in when if y > 1885] or when
        out.append([name, maker_of(article['title'], f.get('manufacturer') or f.get('constructor') or '', makers), min(when), last, style, *(round(v, 2) if v is not None else None for v in (long_, wide, high, base)), round(weight) if weight else None, None, '', article['title']])
    return out


def drag_table(path):
    """(coefficient, words of the model, first year, last year) from the article 'Automobile drag coefficient'."""
    out = []
    for part in re.split(r'\n\|-[^\n]*', re.sub(r'<ref[^>/]*/>|<ref.*?</ref>', '', open(path).read(), flags=re.S)):
        cells = [clean(c).strip() for c in re.split(r'\n\|(?!\|)|\|\|', part) if c.strip()]
        value = next((float(c) for c in cells if re.fullmatch(r'0?\.\d{2,3}', c)), None)
        when = next((years(c) for c in cells if years(c) and len(c) < 24), None)
        model = max((c for c in cells if not re.fullmatch(r'[\d.\s–-]*', c)), key=len, default='')
        if value and model and when:
            out.append((value, re.findall(r'[a-z0-9]+', model.lower()), min(when), max(when), model))
    return out


TALL, LONG_CAR = 1.58, 5.0


def tidy(rows, group):
    """Infoboxes call many tall one-box cars saloons or hatchbacks; the height says otherwise."""
    for r in rows:
        if group == 'cars' and r[FIRST] >= 1955 and r[HIGH] and r[HIGH] >= TALL and r[LONG] < LONG_CAR:
            r[STYLE] = {'Saloon': 'Van', 'Hatchback': 'Van', 'Sports': 'SUV'}.get(r[STYLE], r[STYLE])
        if group == 'trucks' and r[STYLE] == 'Lorry' and r[LONG] < 5.8 and r[HIGH] < 2.1:
            r[STYLE] = 'Pickup'
        if r[STYLE] == 'Van':
            r[STYLE] = 'Van or people carrier'


def add_drag(rows, table):
    """A published coefficient is used only where every word of the shorter name is in the longer one and the year fits, with the model code deciding between generations."""
    for value, words, first, last, model in table:
        fits = []
        for r in rows:
            mine = re.findall(r'[a-z0-9]+', r[NAME].lower())
            title = re.findall(r'[a-z0-9]+', r[ARTICLE].lower())
            ends = 2100 if r[LAST] == 'now' else r[LAST] or r[FIRST]
            if set(title) <= set(words) and r[FIRST] - 1 <= first <= ends + 1:
                fits.append((len(set(mine) & set(words)) - (len(words) > len(title) and not set(words) - set(title) & set(mine)) , -abs(r[FIRST] - first), r))
        if fits:
            best = max(fits, key=lambda x: x[:2])[2]
            best[DRAG] = best[DRAG] or value


RALLY = re.compile(r'WRC|Rally|DTM|Kit Car|RS 3|Quattro|Lancer|WRX|S2000|6R4|Xsara', re.I)


def fill_racers(rows):
    for r in rows:
        if RALLY.search(r[NAME]) or r[STYLE] != 'Formula' and (r[HIGH] or 0) > 1.24:
            r[STYLE] = 'Rally or road-based'
        elif r[STYLE] == 'Formula' and r[FIRST] >= 1960 and (r[HIGH] or 0) > 1.2:  # no single-seater is that tall: a slip in the infobox
            r[HIGH] = None
    whole = [r for r in rows if r[WIDE] and r[HIGH] and r[LONG]]
    ratios = [r for r in rows if r[LONG] and r[BASE]]
    for r in rows:
        if not r[LONG]:
            near = sorted((o for o in ratios if o[STYLE] == r[STYLE]), key=lambda o: abs(o[FIRST] - r[FIRST]))[:7]
            r[LONG], r[FLAGS] = round(r[BASE] * statistics.median(o[LONG] / o[BASE] for o in near), 2), 'e'
    for r in rows:
        for spot in (WIDE, HIGH):
            if not r[spot]:
                near = sorted((o for o in whole if o[STYLE] == r[STYLE]), key=lambda o: abs(o[FIRST] - r[FIRST]))[:7]
                r[spot], r[FLAGS] = round(statistics.median(o[spot] for o in near), 2), 'e'


def fill_cars(rows):
    """A missing width or height is the usual one for cars of the same body, about the same years and length; such rows are marked e."""
    whole = [r for r in rows if r[WIDE] and r[HIGH]]
    for r in rows:
        if r[WIDE] and r[HIGH]:
            continue
        near = sorted((o for o in whole if o[STYLE] == r[STYLE]), key=lambda o: abs(o[FIRST] - r[FIRST]) / 6 + abs(o[LONG] - r[LONG]) * 4 - (o[MAKER] == r[MAKER]))[:9]
        for spot in (WIDE, HIGH):
            if not r[spot]:
                r[spot], r[FLAGS] = round(statistics.median(o[spot] for o in near), 2), 'e'


if __name__ == '__main__':
    group, paths, table = sys.argv[1], [], None
    rest = sys.argv[2:]
    if '--drag' in rest:
        table = rest[rest.index('--drag') + 1]
        rest = rest[:rest.index('--drag')]
    articles = [json.loads(line) for path in rest for line in open(path)]
    heads = {}
    for a in articles:
        maker = re.split(r'[,/(•]| and ', plain(next((f.get('manufacturer', '') for _, f in templates(a['text'], r'infobox automobile')), '')))[0].strip()
        if maker and a['title'].startswith(maker + ' '):
            heads[maker] = heads.get(maker, 0) + 1
    makers = {m for m, n in heads.items() if n > 1}
    rows = {}
    for a in articles:
        mine = rows_of(a, group, makers)
        if group == 'cars':
            stated.add(mine, a['text'])
        for r in mine:
            key = (r[NAME].lower())
            if key in rows and rows[key][FIRST] != r[FIRST]:
                r[NAME] += f' ({r[FIRST]})'
                key = r[NAME].lower()
            rows.setdefault(key, r)
    rows = sorted(rows.values(), key=lambda r: (r[NAME].lower(), r[FIRST]))
    if group == 'racers':
        fill_racers(rows)
    if group == 'cars':
        fill_cars(rows)
    if table:
        add_drag(rows, drag_table(table))
    tidy(rows, group)
    print(json.dumps(rows, ensure_ascii=False, separators=(',', ':')).replace('],[', '],\n['))
