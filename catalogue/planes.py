"""Makes the list of civil aeroplanes from Wikipedia article source: python3 planes.py text_planes.jsonl [more.jsonl] > ../index_files/models-planes.js
Every figure is read from the article's own specification table. An aeroplane is left out when a needed figure is missing, when its figures contradict each other,
or when its layout is one the page cannot draw (flying boats, canards, twin booms, V-tails, pushers)."""
import json, math, re, statistics, sys
from tables import versions
from wikitext import KILOGRAMS, METRES, clean, measures, number, templates, years

CIVIL = re.compile(r'airliner|business|corporate|executive|private|touring|tourer|utility|light|trainer|general aviation|regional|commuter|cargo|freighter|sport|aerobatic|homebuilt|kit|ultralight|civil|transport|agricultural|monoplane|cabin|supersonic transport', re.I)
WARLIKE = re.compile(r'fighter|bomber|attack|reconnaissance|patrol|maritime|warning|tanker|strike|military|electronic|gunship|surveillance|refuel|interceptor|counter-insurgency|drone|unmanned|experimental|prototype aircraft|stealth|research|glider|sailplane|liaison', re.I)
CANNOT = re.compile(r'helicopter|flying boat|amphibi|canard|twin-boom|v-tail|pusher|push-pull|tailless|variable-sweep|gyroplane|autogyro|tiltrotor|gliders?(?! tug)|blended|airship|sesquiplane|rotary-engined|ground-effect|joined-wing|triplane|channel wing|h-tail glider|cruise missile|unmanned', re.I)
AREAS = {'m2': 1, 'sqm': 1, 'm 2': 1, 'sqft': 0.09290304, 'ft2': 0.09290304, 'sq ft': 0.09290304, 'ft 2': 0.09290304, 'square feet': 0.09290304, 'square metres': 1}
PACES = {'km/h': 1, 'kmh': 1, 'kn': 1.852, 'knots': 1.852, 'kt': 1.852, 'ktas': 1.852, 'mph': 1.609344}
ROWS = dict(span=r'^(wing ?)?span|wingspan', length=r'^(overall |aircraft |fuselage )?length', area=r'wing area|^wings?$|^wing data|^area', mass=r'mtow|max.*take-?off|takeoff weight|^max.*weight')
MORE = dict(ROWS, height=r'^(overall |tail )?height', cruise=r'cruis')


def length(f, key):
    metres = number(f.get(key + ' m'))
    if metres:
        return metres
    feet = number(f.get(key + ' ft'))
    return feet * 0.3048 + (number(f.get(key + ' in')) or 0) * 0.0254 if feet else None


def pick(f, key, units):
    for unit, k in units:
        value = number(f.get(f'{key} {unit}'))
        if value:
            return value * k
    return None


GIVEN = {'Airbus A380': 845}  # wing areas the article states outside the table of versions
MASS = [('kg', 1), ('lb', 0.45359237)]
SPEED = [('kmh', 1), ('kts', 1.852), ('kn', 1.852), ('mph', 1.609344), ('mach', 1062)]


# Articles whose categories do not say where the wing or the engines are: (wing, jets, wide body), each a plain fact of the type.
KNOWN = {'Hawker Siddeley Trident': ('low', 3, False), 'Airbus A320 family': ('low', 2, False), 'Airbus A321neo': ('low', 2, False), 'Airbus A320neo family': ('low', 2, False), 'Boeing 777': ('low', 2, True), 'Boeing 777X': ('low', 2, True), 'Boeing 747-400': ('low', 4, True), 'Boeing 747-8': ('low', 4, True), 'Boeing 737 Classic': ('low', 2, False), 'Bombardier CRJ': ('low', 2, False)}


def layout(cats, info, spec):
    has = lambda pattern: bool(re.search(pattern, cats, re.I))
    text = clean(info.get('type', '') + ' ' + info.get('aircraft type', '')).lower()
    jets = 4 if has('Quadjet|Four-engined jet') else 3 if has('Trijet') else 2 if has('Twinjet|Twin-engined jet') else 1 if has('Single-engined jet') else 0
    props = 0 if jets else 4 if has('Four-engined') else 3 if has('Trimotor|Three-engined') else 2 if has('Twin (piston|turboprop)|Twin-engined|Twin-turboprop|Twin piston') else 1 if has('Single-engined') else 0
    if not jets + props:
        props = int(number(spec.get('eng1 number')) or 0) if spec.get('prop blade number') or re.search('hp|kw', ' '.join(spec)) else 0
        if not 1 <= props <= 4:
            return None
    business = 'business' in text or 'corporate' in text or 'executive' in text or has('business (jet|aircraft)')
    wing = 'high' if has('High-wing|Parasol|Shoulder-wing') else 'mid' if has('Mid-wing') else 'low' if has('Low-wing') else 'two' if has('Biplane') else None
    if not wing:
        return None
    tail = 'T' if has('T-tail') else 'cross' if has('Cruciform') else 'plain'
    rear = bool(jets) and wing != 'high' and (tail != 'plain' or business) or jets == 1
    fixed = has('fixed (conventional|tricycle|quad)')
    nose = has('tricycle')
    return dict(wing=wing, tail=tail, jets=jets, props=props, rear=rear, fixed=fixed, nose=nose, business=business, wide=has('Wide-body'), delta=has('Delta-wing'))


def tidy(cell):
    cell = re.sub(r'\{\{#expr:\s*([\d.]+)\+([\d.]+)\}\}', lambda m: str(float(m.group(1)) + float(m.group(2))), cell)
    cell = re.sub(r'<sup>2</sup>|²|\{\{sup\|2\}\}', '2', cell.replace('{{nbsp}}', ' ').replace('&nbsp;', ' '))
    return re.sub(r'<ref[^>/]*/>|<ref.*?</ref>|\{\{efn.*?\}\}', '', cell, flags=re.S | re.I)


def split_feet(cell):
    """17 ft 2 in written in plain words counts once."""
    return re.sub(r'(\d[\d,.]*)\s*(?:ft|feet|\')\s*(\d[\d.]*)\s*(?:in|")', lambda m: f"{float(m.group(1).replace(',', '')) * 0.3048 + float(m.group(2)) * 0.0254:.3f} m", cell)


def from_table(article, text):
    """Every version in the article's own comparison table."""
    out = []
    for name, cell in versions(text, ROWS).items():
        cell = {k: split_feet(tidy(v)) for k, v in cell.items()}
        area_cell = cell.get('area', '')
        spans = measures(cell.get('span', ''), METRES) or measures(' '.join(re.findall(r'[^,;]*\bspan\b|\bspan\b[^,;]*', area_cell)), METRES)
        found = dict(span=spans, length=measures(cell.get('length', ''), METRES), area=measures(area_cell, AREAS), mass=measures(cell.get('mass', ''), KILOGRAMS))
        if re.search('subtype|variant|model|version|aircraft|type$', name, re.I) and not re.search(r'\d', name) or not (found['span'] and found['length'] and found['mass']):
            continue
        sweep = re.search(r'(\d\d?(?:\.\d+)?)\s*(?:°|\{\{deg\}\}|degrees)', area_cell + cell.get('span', ''))
        out.append(dict({k: v[0] if v else None for k, v in found.items()}, mass=max(found['mass']), variant=re.sub(r'\{\{[^{}]*\}\}|\[\w\]', '', name).strip(), sweep=float(sweep.group(1)) if sweep else None, height=None, cruise=None, stall=None))
    return out


def row(article):
    text, title = article['text'], article['title']
    cats = '; '.join(re.findall(r'\[\[Category:([^\]|]+)', text))
    info = next((f for _, f in templates(text, r'infobox aircraft[^|\n]*')), {})
    for good, other in (('type', 'aircraft role'), ('manufacturer', 'manufacturers')):
        info[good] = info.get(good) or info.get(other, '')
    if 'infobox aircraft' not in text.lower() or CANNOT.search(cats):
        return None, 'layout'
    role = clean(info.get('type', '') or info.get('aircraft type', ''))
    if not CIVIL.search(role + cats) and not re.search('passenger|mail plane|jetliner|body aircraft|double-decker|racing', role, re.I) or WARLIKE.search(role) and not re.search('airliner|passenger|narrow-body|business|civil|touring|light aircraft|utility aircraft', role, re.I):
        return None, 'not civil: ' + role[:40]
    if re.search('military|training|trainer|fighter', cats, re.I) and not re.search('civil|airliner|business|sport|light aircraft|homebuilt|aerobatic', cats, re.I):
        return None, 'not civil: ' + cats[:40]
    found = []
    for start, f in templates(text, 'aircraft specs'):
        span, long_, tall = (length(f, k) for k in ('span', 'length', 'height'))
        area = pick(f, 'wing area', [('sqm', 1), ('sqft', 0.09290304)])
        ratio = number(f.get('aspect ratio'))
        if not area and span and ratio and 3 < ratio < 20:
            area = span * span / ratio
        mass = pick(f, 'max takeoff weight', MASS) or pick(f, 'gross weight', MASS)
        if span and long_ and mass:
            heading = re.findall(r'\n=+\s*([^=\n]+?)\s*=+[^\n]*\n', text[:start])
            named = re.search(r'\(([^()]*(?:\([^()]*\))?[^()]*)\)', clean(heading[-1])) if heading else None
            found.append(dict(span=span, length=long_, height=tall, area=area, mass=mass, cruise=pick(f, 'cruise speed', SPEED), top=pick(f, 'max speed', SPEED), stall=pick(f, 'stall speed', SPEED), variant=named.group(1).strip() if named else '', sweep=None))
            spec = f
            break
    listed = from_table(article, text)
    found = listed if len(listed) > 1 or not found else found
    if not found:
        return None, 'figures missing'
    known = KNOWN.get(title)
    shape = dict(wing=known[0], tail='T' if 'CRJ' in title or 'Trident' in title else 'plain', jets=known[1], props=0, rear='CRJ' in title or 'Trident' in title, fixed=False, nose=True, business=False, wide=known[2], delta=False) if known else layout(cats, info, next((f for _, f in templates(text, 'aircraft specs')), {}))
    if not shape:
        return None, 'layout unknown'
    first = years(info.get('first flight', '')) or years(info.get('introduction', '')) or years(info.get('introduced', ''))
    if not first:
        return None, 'no year'
    made = clean(info.get('produced', '') or '')
    last = 'now' if re.search('present', made) else max(years(made) or [0]) or None
    if re.search('in production', info.get('status', ''), re.I) and last is None:
        last = 'now'
    rows, why = [], None
    for best in found:
        made_row, bad = finish(article, info, role, shape, best, first[0], last, len(found) > 1)
        rows += [made_row] if made_row else []
        why = bad or why
    return rows or None, why


def label(title, variant):
    """A short version name that does not repeat the article's title."""
    variant = re.sub(r'\{\{\w+\|([^|{}]*)[^{}]*\}\}|\{\{[^{}]*\}\}', r'\1', variant)
    variant = '' if re.search(r'^(one|two|three|cockpit|crew|first gen|second gen|\d.\d flight|flight ?deck)', variant.strip(), re.I) else variant
    variant = re.sub(r'\s+', ' ', re.split(r'\s+(?:with|specifications)\b|,', variant)[0]).strip(' {}')
    return '' if variant.lower() == title.lower() else variant


def finish(article, info, role, shape, best, first, last, many):
    title = article['title']
    best['area'] = best['area'] or GIVEN.get(title)
    guessed = not best['area']
    if guessed:
        best['area'] = best['span'] ** 2 / 8
    ratio, loading = best['span'] ** 2 / best['area'] * (2 if shape['wing'] == 'two' else 1), best['mass'] / best['area']
    if not (0.4 < best['length'] / best['span'] < 2.6 and 1.5 < ratio < 20 and 18 < loading < 1000 and 3 < best['span'] < 90):
        return None, f'figures disagree: {best}'
    jets, props = shape['jets'], shape['props']
    small = best['mass'] < 5700
    kind = 'Business' if shape['business'] and best['mass'] < 50000 else 'Airliner' if re.search('airliner|airline|supersonic', role, re.I) or best['mass'] > 20000 else 'Light' if small else 'Utility'
    flags = shape['wing'][0] + shape['tail'][0].lower() + ('r' if shape['rear'] else '') + ('f' if shape['fixed'] else '') + ('n' if shape['nose'] else '') + ('w' if shape['wide'] else '') + ('d' if shape['delta'] else '') + ('e' if guessed else '')
    maker = re.sub(r'\{\{\s*(?:(?:un)?bulleted list|plain ?list|ubl(?:ist)?|flatlist)[^|\n]*[|\n]?|class=nowrap\s*\||\{\{nowrap\|', '', clean(info.get('manufacturer', '')), flags=re.I)
    maker = re.split(r'\s{2,}|\n|\*|,|/|\(|\{|\||\}', maker.strip('* {|\n'))[0].strip()
    maker = re.sub(r' (Commercial Airplanes|Aviation|Aircraft( Corporation| Company)?|Aerospace|Corporation|Company|Inc\.?|SA|Ltd\.?|Limited)$', '', maker) if len(maker.split()) > 1 else maker
    return [title, maker, label(title, best['variant']), first, last, kind, round(best['span'], 2), round(best['length'], 2), round(best['height'], 2) if best['height'] else None, round(best['area'], 1), round(best['mass']), round(best['cruise']) if best['cruise'] and best['cruise'] < 2300 else None, round(best['stall']) if best['stall'] else None, flags, f'{jets}j' if jets else f'{props}p', best['sweep']], None


NAME, FIRST, KIND, SPAN, AREA, WEIGHT, FLAGS, ENGINES = 0, 3, 5, 6, 9, 10, 13, 14


def fill_areas(rows):
    """A wing area the article does not give (flag e) is worked out from the span, with the middle slimness (span squared over area) of the most similar aeroplanes in the list."""
    whole = [r for r in rows if 'e' not in r[FLAGS] and r[FLAGS][0] != 't']
    for r in rows:
        if 'e' not in r[FLAGS]:
            continue
        unlike = lambda o: abs(math.log(o[WEIGHT] / r[WEIGHT])) + abs(o[FIRST] - r[FIRST]) / 15 + (2 if o[ENGINES][1] != r[ENGINES][1] else 0) + (1 if o[KIND] != r[KIND] else 0)
        near = {o[NAME]: o for o in sorted(whole, key=unlike, reverse=True)}
        alike = sorted(near.values(), key=unlike)[:7]
        r[AREA] = round(r[SPAN] ** 2 / statistics.median(o[SPAN] ** 2 / o[AREA] for o in alike), 1)


def short_name(r):
    """The full name shown in the list: 'Airbus A321' with version 'A321neo' becomes 'Airbus A321neo'."""
    title = re.sub(r' (family|series|Family)$', '', r[0])
    version = re.sub(r'^\d{4} (model )?|^(Model|Type) (?=\w*[A-Z]\w*\d)|\b(landplane|specification|\d{4} model)\b|\(agricultural version\)', '', r[2]).strip(' -')
    words = title.split()
    if not version or version.lower() in title.lower():
        return title
    if version.split()[0].lower() == words[0].lower():
        return version
    parts = set(re.split(r'[\s-]+', version.lower()))
    for i, word in enumerate(words[1:], 1):  # the version repeats a word of the title: 'Comet' + 'Comet 4', 'A320' + 'A318', 'CRJ' + 'CRJ900'
        stem = re.match(r'[A-Za-z]+\.?\d?', word)
        repeats = len(word) > 2 and any(p.startswith(word.lower()) for p in parts)
        coded = re.search(r'\d', word) and stem and re.match(re.escape(stem.group()), version, re.I)
        if repeats or coded:
            return ' '.join(words[:i]) + ' ' + version
    return title + (r[2] if r[2][0] == '-' else ' ' + version)


if __name__ == '__main__':
    rows, why = {}, {}
    for path in sys.argv[1:]:
        for line in open(path):
            article = json.loads(line)
            made, reason = row(article)
            if made:
                rows.update({(m[0], m[2]): m for m in made})
            else:
                why[article['title']] = reason
    for t, r in why.items():
        print(t, '|', r, file=sys.stderr)
    listed = list(rows.values())
    fill_areas(listed)
    best = {}
    for r in listed:  # the same version told in two articles: keep the one with more figures
        key = short_name(r)
        if key not in best or (r[FLAGS].count('e'), r.count(None)) < (best[key][FLAGS].count('e'), best[key].count(None)):
            best[key] = r
    out = [[name, r[1], *r[3:], r[0]] for name, r in best.items()]
    print(json.dumps(sorted(out, key=lambda r: r[0].lower()), ensure_ascii=False, separators=(',', ':')).replace('],[', '],\n['))
