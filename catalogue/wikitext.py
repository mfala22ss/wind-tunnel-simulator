"""Reads figures out of Wikipedia article source: finds templates, splits their fields and turns lengths, weights and speeds into metric numbers."""
import re

METRES = {'m': 1, 'mm': 0.001, 'cm': 0.01, 'in': 0.0254, 'ft': 0.3048}
KILOGRAMS = {'kg': 1, 'lb': 0.45359237, 'lbs': 0.45359237, 't': 1000, 'tonne': 1000, 'tonnes': 1000}


def clean(text):
    """Removes notes, references, comments and markup, leaving plain words."""
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    text = re.sub(r'<ref[^>/]*/>|<ref.*?</ref>', '', text, flags=re.S)
    text = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', text)
    return re.sub(r"'{2,}|<[^>]+>|&nbsp;", ' ', text)


def templates(text, names):
    """Yields (start, fields) for every template whose name matches the pattern."""
    for found in re.finditer(r'\{\{\s*(?:' + names + r')\s*(?=[|\n}<])', text, re.I):
        start, depth, i = found.start(), 0, found.start()
        while i < len(text):
            two = text[i:i + 2]
            if two in ('{{', '[['):
                depth, i = depth + 1, i + 2
            elif two in ('}}', ']]'):
                depth, i = depth - 1, i + 2
                if depth == 0:
                    break
            else:
                i += 1
        yield start, fields(text[found.end():i - 2])


def fields(body):
    out, depth, piece, i = {}, 0, '', 0
    body = re.sub(r'<!--.*?-->', '', body, flags=re.S) + '|'
    while i < len(body):
        two = body[i:i + 2]
        if two in ('{{', '[[', '}}', ']]'):
            depth += 1 if two in ('{{', '[[') else -1
            piece, i = piece + two, i + 2
            continue
        if body[i] == '|' and depth == 0:
            if '=' in piece:
                key, value = piece.split('=', 1)
                out.setdefault(re.sub(r'\s+', ' ', key.strip().lower().replace('_', ' ')), value.strip())
            piece = ''
        else:
            piece += body[i]
        i += 1
    return out


def number(text):
    found = re.search(r'\d[\d,]*\.?\d*', clean(text or ''))
    return float(found.group().replace(',', '')) if found else None


def measures(text, units):
    """Every amount in the text with a known unit, in base units, in the order written. Knows {{cvt|4,300|mm|in}} and plain '4300 mm'."""
    out = []
    names = '|'.join(sorted(units, key=len, reverse=True))
    for m in re.finditer(r'\{\{\s*(?:convert|cvt)\s*\|([^{}]*)\}\}|(\d[\d,.]*)\s*(' + names + r')\b', text or '', re.I):
        if m.group(1) is None:
            out.append(float(m.group(2).replace(',', '').rstrip('.') or 0) * units[m.group(3).lower()])
            continue
        parts = [p.strip() for p in m.group(1).split('|')]
        ends = re.match(r'([\d.]+)\s*[-–]\s*([\d.]+)$', parts[0].replace(',', ''))
        try:
            first = float(ends.group(2) if ends else parts[0].replace(',', ''))
        except ValueError:
            continue
        unit = parts[1].lower() if len(parts) > 1 else ''
        if unit in ('-', 'to', 'and', 'or', '–') and len(parts) > 3:
            unit = parts[3].lower()
        if unit == 'ft' and 'ft' in units and len(parts) > 3 and parts[3].lower() == 'in':
            try:
                out.append(first * 0.3048 + float(parts[2]) * 0.0254)
                continue
            except ValueError:
                pass
        if unit in units:
            out.append(first * units[unit])
            if parts[1].lower() in ('-', 'to', '–'):
                try:
                    out.append(float(parts[2].replace(',', '')) * units[unit])
                except ValueError:
                    pass
    return out


def years(text):
    return [int(y) for y in re.findall(r'\b(1[89]\d\d|20[0-3]\d)\b', clean(text or ''))]
