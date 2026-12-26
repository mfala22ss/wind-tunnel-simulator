"""Finds which cars a photo may show, from its title and its Commons categories. The measurements decide later (outline.py).

candidates(text, rows) gives (score, row number) for every catalogue row the words fit. A row fits when every word of its model is there;
a matching generation name or model year adds to the score, and the name of another generation of the same model rules the row out."""
import re
import unicodedata

ORDINALS = {'first': '1', 'second': '2', 'third': '3', 'fourth': '4', 'fifth': '5', 'sixth': '6', 'seventh': '7', 'eighth': '8', 'ninth': '9', 'tenth': '10', 'eleventh': '11', 'twelfth': '12', 'thirteenth': '13'}
ROMAN = {'i': '1', 'ii': '2', 'iii': '3', 'iv': '4', 'v': '5', 'vi': '6', 'vii': '7', 'viii': '8'}
SKIP = {'the', 'and', 'series', 'class', 'generation', 'car', 'automobile', 'model', 'type', 'of', 'a', 'in', 'north', 'america', 'europe', 'china', 'sedan', 'coupe', 'saloon'}
WRONG = re.compile(r'toy|scale model|miniature|1zu|1:18|concept|studie|prototype|interior|wreck|crash|detail|engine|drawing|dashboard|door open|burnt|damaged|limousine|hearse|police|racing|rally|race car|racecar|touring car|dtm|btcc|nascar|rallye|replica|flat ?bed|drop ?side|open doors|tuning|custom|hot rod|lowrider|taxi in|convertible top|soft top|stripped', re.I)

RACE = re.compile(r'police|racing|rally|race cars|touring car|dtm|nascar|motorsport|taxis|scale models', re.I)  # the same, looked for in a photo's categories


def usable(title, cats):
    return not WRONG.search(title) and not any(RACE.search(c) for c in cats)


def words(text):
    text = unicodedata.normalize('NFD', text).encode('ascii', 'ignore').decode().lower()
    text = re.sub(r"[']", '', text).replace('deville', 'de ville')
    text = re.sub(r'\b([a-z0-9]{1,3})[- ]?(class|klasse|series|serie|reihe)\b', lambda m: m[1] + ('class' if m[2][0] in 'ck' else 'series'), text)
    text = re.sub(r'\bmk\.?\s*(\d+)\b', r'mk\1', text)
    text = re.sub(r'\bmark (\d+|[iv]+)\b', lambda m: 'mk' + ROMAN.get(m[1], m[1]), text)
    text = re.sub(r'\bmk\.?\s*([iv]+)\b', lambda m: 'mk' + ROMAN.get(m[1], m[1]), text)
    return re.findall(r'[a-z0-9]+', text)


def generation(tokens, raw):
    """Names of a generation in a list of words: 'first' becomes gen1, codes such as e30 stay as they are."""
    out = set()
    for i, t in enumerate(tokens):
        if t in ORDINALS and i + 1 < len(tokens) and tokens[i + 1] in ('generation', 'gen'):
            out.add('gen' + ORDINALS[t])
        m = re.fullmatch(r'(\d)(st|nd|rd|th)', t)
        if m and i + 1 < len(tokens) and tokens[i + 1] in ('generation', 'gen'):
            out.add('gen' + m[1])
        if re.fullmatch(r'mk\d+', t):
            out.add('gen' + t[2:])
        if t in ROMAN and i and t not in ('i', 'v'):
            out.add('gen' + ROMAN[t])
    return out


class Finder:
    def __init__(self, rows):
        self.rows, self.keys = rows, []
        codes = {}
        for r in rows:
            name, maker, article = r[0], r[1], r[-1]
            inner = re.findall(r'\(([^)]*)\)', name)
            plain = re.sub(r'\([^)]*\)', ' ', article or name)
            base = [w for w in words(plain) if w not in SKIP]
            if not article:  # a lone name may hold its own generation, as in Volkswagen Golf Mk2
                base = [w for w in base if not re.fullmatch(r'mk\d+', w) and w not in ORDINALS]
            if not set(base) - set(words(maker)):  # Jaguar Mark 2, Audi Coupe: the word left out is the model
                base = words(plain)
            if all(len(w) < 3 and w.isdigit() for w in set(base) - set(words(maker))):  # Volkswagen Type 2 needs its Type
                base = words(plain)
            rest = [w for w in words(name) if w not in base]
            code = {w for w in rest + words(' '.join(inner)) if re.search(r'\d', w) and re.search(r'[a-z]', w) and not w.startswith('mk')} | {w for w in words(' '.join(inner)) if re.fullmatch(r'\d{3}', w)}
            gen = generation(words(name), name)
            more = {w for w in rest if w not in SKIP and w not in code and not w.isdigit() and w not in ORDINALS and w not in ROMAN and not w.startswith('mk')} - set(words(maker))
            self.keys.append((set(base), code, gen, tuple(sorted(set(base))), more))
            codes.setdefault(tuple(sorted(set(base))), []).append((code, gen))
        self.codes = codes
        self.makers = [set(words(r[1])) for r in rows]

    def candidates(self, title, cats, now=2026):
        have = words(title) + [w for c in cats for w in words(c)]
        bag, gens = set(have), generation(have, title)
        joined = {a + b for a, b in zip(have, have[1:])}
        years = [int(y) for y in re.findall(r'(?<!\d)(1[89]\d\d|20[012]\d)(?!\d)', re.sub(r'(?<!\d)(19|20)\d\d[-_.]?\d\d[-_.]?\d\d(?!\d)|\bat .*|\(\d{8,}\)', ' ', title))]
        for c in cats:
            years += [int(y) for y in re.findall(r'^(1[89]\d\d|20[012]\d) (?:automobiles|cars|[A-Z])', c)] if 'show' not in c.lower() and ' in ' not in c else []
        lead = re.match(r'\W*(1[89]\d\d|20[012]\d)(?![\d.-])', title)  # a title that opens with a year is about a car of that year
        years = [int(lead[1])] if lead else years
        out, makers = [], self.makers
        for i, (base, code, gen, key, more) in enumerate(self.keys):
            named = base and all(b in bag or b in joined for b in base)
            if not named and not (makers[i] and makers[i] <= bag and any(len(c) > 2 and c in bag for c in code)):  # a maker and a code such as Porsche 997 will do
                continue
            score = 2 * len(base) + 0.02 * sum(map(len, base))
            others = self.codes[key]
            score += 0.1 * len(more & bag) - 0.05 * bool(more and not more & bag)  # Alfetta GT against Alfetta Berlina
            if len(others) > 1:
                if code & (bag | joined):
                    score += 4
                elif any((c - code) & (bag | joined) for c, _ in others):
                    continue
                if gen & gens:
                    score += 3
                elif gen and gens and any(g & gens for _, g in others):
                    continue
            first, last = self.rows[i][2], self.rows[i][3]
            last = now if last == 'now' else last or first + 6
            if lead and not first - 1 <= years[0] <= last + 1:
                continue
            if years:
                if any(first - 1 <= y <= last + 1 for y in years):
                    score += 2
                elif len(others) > 1:
                    score -= 3
            out.append((round(score, 2), i))
        if not out:
            return []
        best = max(s for s, _ in out)
        return sorted([o for o in out if o[0] >= best - 0.04], reverse=True)[:12]
