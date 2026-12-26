"""Published drag coefficients stated in an article about a car, matched to the version they describe.

A figure counts only if its sentence is about this car (not a concept, a rival or the model before), it is the only version in the article or its section heading names the version,
and the sentences that remain agree to within 0.04. Anything else is left out: no figure is better than the wrong one."""
import re

VALUE = r'(0?[.,]\d{2,3})(?!\d)'
NAMED = r'(?:drag[ -]co-?efficient|co-?efficient of (?:aerodynamic )?drag|\{\{Cd\}\}|\{\{C\|d\}\}|C<sub>[dwx]</sub>|\bC[dwx]\b|drag (?:factor|figure|rating))'
FORMS = [re.compile(NAMED + r"[^.\d]{0,45}?" + VALUE, re.I), re.compile(VALUE + r"[\s'\[\]|]{0,6}(?:\([^)]{0,12}\)\s*)?" + NAMED, re.I)]
OTHERS = re.compile(r'concept|prototype|show car|predecessor|previous|outgoing|compared|versus|\bvs\b|rival|competitor|\bfrom 0?\.\d|reduced from|down from|old model|frontal area of|CdA|estimated|claims? to|study|racing|rally|kit\b', re.I)

SKIP = {'Peugeot 309', 'Mitsubishi Mirage First generation'}  # read by hand: a research car's figure, and a later facelift's


def sentences(text):
    """Pairs of (headings above it, sentence)."""
    heads = {}
    text = re.sub(r'<ref[^>/]*/>|<ref.*?</ref>|<!--.*?-->', '', text, flags=re.S)
    for line in text.split('\n'):
        head = re.fullmatch(r'(={2,5})\s*(.*?)\s*\1\s*', line.strip())
        if head:
            level = len(head.group(1))
            heads = {k: v for k, v in heads.items() if k < level}
            heads[level] = head.group(2)
            continue
        for part in re.split(r'(?<=[a-z\])])\.\s+(?=[A-Z\[])', line):
            yield ' '.join(heads.values()), part


def words(text):
    return set(re.findall(r'[a-z0-9]+', text.lower())) - {'generation', 'series', 'the', 'and', 'of', 'a'}


def add(rows, text, name=0, article=-1, drag=10):
    """Fills the drag column of the rows that come from one article."""
    found = []
    for heads, part in sentences(text):
        if OTHERS.search(part):
            continue
        for form in FORMS:
            found += [(heads, float(m.group(1).replace(',', '.'))) for m in form.finditer(part)]
    found = [(h, v) for h, v in found if 0.15 <= v <= 0.65]
    for r in rows:
        if r[name] in SKIP:
            continue
        own = words(r[name]) - words(r[article])
        values = [v for h, v in found if len(rows) == 1 or own and own <= words(h)]
        if values and max(values) - min(values) <= 0.04:
            r[drag] = r[drag] or sorted(values)[len(values) // 2]
