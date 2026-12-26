"""Reads specification tables ({| ... |}) out of article source: one column per version, one row per figure."""
import re

from wikitext import clean


def cells(line):
    """Splits a table row into (text, columns, rows) without cutting inside links or templates."""
    out, depth, piece, i = [], 0, None, 0
    line = '\n' + line.strip('\n')
    while i < len(line):
        two = line[i:i + 2]
        if two in ('{{', '[['):
            depth += 1
        elif two in ('}}', ']]'):
            depth -= 1
        if two in ('{{', '[[', '}}', ']]'):
            piece = (piece or '') + two
            i += 2
            continue
        start = depth == 0 and (two in ('\n|', '\n!') or piece is not None and two in ('||', '!!'))
        if start:
            if piece is not None:
                out.append(piece)
            piece, i = '', i + 2
            continue
        piece = piece + line[i] if piece is not None else None
        i += 1
    if piece is not None:
        out.append(piece)
    made = []
    for text in out:
        wide = tall = 1
        found = re.match(r'((?:[^|\[\]{}]|\{\{[^{}]*\}\})*)\|(?!\|)(.*)', text, re.S)
        if found and re.search(r'=|nowrap', found.group(1)):
            head, text = found.groups()
            wide = int((re.search(r'colspan\s*=\s*"?(\d+)', head) or [0, 1])[1])
            tall = int((re.search(r'rowspan\s*=\s*"?(\d+)', head) or [0, 1])[1])
        made.append((text.strip(), wide, tall))
    return made


def tables(text):
    """Yields (start, grid): grid[row][column] with merged cells repeated."""
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    for found in re.finditer(r'^[:*\s]*\{\|', text, re.M):
        end = re.search(r'^\s*\|\}', text[found.end():], re.M)
        body = text[found.end():found.end() + end.start()] if end else ''
        grid, held = [], {}
        for part in re.split(r'\n\s*\|-[^\n]*', '\n' + body.split('\n', 1)[-1]):
            part = re.sub(r'\n\s*\|\+[^\n]*', '', part)
            row, column = [], 0
            for text_, wide, tall in cells(part):
                while held.get(column, (0,))[0]:
                    row.append(held[column][1])
                    held[column] = (held[column][0] - 1, held[column][1])
                    column += 1
                for _ in range(min(wide, 40)):
                    row.append(text_)
                    if tall > 1:
                        held[column] = (tall - 1, text_)
                    column += 1
            while row and held.get(column, (0,))[0]:
                row.append(held[column][1])
                held[column] = (held[column][0] - 1, held[column][1])
                column += 1
            if row:
                grid.append(row)
        yield found.start(), grid


def versions(text, wanted):
    """For the first table that has every wanted row: {version: {figure: cell}}. wanted: {figure: pattern for the row's name}."""
    best = {}
    for _, grid in tables(text):
        rows = {}
        for row in grid:
            name = clean(row[0]).strip().lower()
            for key, pattern in wanted.items():
                if key not in rows and re.search(pattern, name, re.I) and len(row) > 1:
                    rows[key] = row
        if len(rows) < len(wanted) - 1 or not grid:
            continue
        heads = next((r for r in grid[:3] if len(r) > 1 and len({clean(c) for c in r[1:]}) > (0 if len(r) == 2 else 1)), grid[0])
        for column in range(1, len(heads)):
            name = re.sub(r'\s+', ' ', clean(heads[column])).strip()
            if name and name not in best:
                best[name] = {k: r[column] for k, r in rows.items() if column < len(r)}
        if best:
            return best
    return best
