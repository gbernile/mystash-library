"""Puts the lines of each stanza back together in the Standard Ebooks texts in books/.

Those texts were made with a blank line after every line of verse, so a poem read as a list of paragraphs.
The publisher's page still says which lines belong together. Only blank lines and indents change, never a word.

Usage: python3 tools/join_verse.py [slug ...]   then run tools/build_reader.py for the slugs it names.
"""
import hashlib, html, json, re, sys, urllib.request
from pathlib import Path

BOOKS = Path(__file__).resolve().parent.parent / 'books'


def bare(text):
    # Without note numbers: some texts keep them and some don't
    return re.sub(r'[\W\d_]+', '', text).lower()


def stanzas(page):
    """Each stanza as [(line without punctuation, indent), ...]."""
    for block in re.findall(r'<p\b[^>]*>(.*?)</p>', page.split('id="uncopyright"')[0], re.S):
        if not re.search(r'<br\s*/?>\s*<span', block):
            continue
        lines = []
        for part in re.split(r'<br\s*/?>', block):
            indent = re.match(r'\s*<span class="[^"]*\bi(\d)\b', part)
            lines.append((bare(html.unescape(re.sub(r'<[^>]+>', '', part))), int(indent[1]) if indent else 0))
        yield [line for line in lines if line[0]]


def join(text, page):
    lines = text.split('\n')
    full = [i for i, line in enumerate(lines) if line.strip()]
    keys = [bare(lines[i]) for i in full]
    where = {}
    for n, key in enumerate(keys):
        where.setdefault(key, []).append(n)
    drop, missed, last = set(), 0, -1
    for stanza in stanzas(page):
        fits = [n for n in where.get(stanza[0][0], []) if n > last and keys[n:n + len(stanza)] == [k for k, _ in stanza]]
        if not fits:
            missed += 1
            continue
        start, last = fits[0], fits[0] + len(stanza) - 1
        for n, (_, indent) in enumerate(stanza, start):
            lines[full[n]] = '    ' + '  ' * indent + lines[full[n]].strip()
            if n < last:
                drop.update(range(full[n] + 1, full[n + 1]))
    return '\n'.join(line for i, line in enumerate(lines) if i not in drop), len(drop), missed


if __name__ == '__main__':
    changed = []
    for source in sorted(BOOKS.glob('*.source.json')):
        slug = source.name.removesuffix('.source.json')
        about = json.loads(source.read_text())
        path = BOOKS / f'{slug}.txt'
        if 'standardebooks.org' not in about['sourceUrl'] or not path.exists() or (sys.argv[1:] and slug not in sys.argv[1:]):
            continue
        with urllib.request.urlopen(urllib.request.Request(about['sourceUrl'], headers={'User-Agent': 'Mozilla/5.0'})) as r:
            page = r.read().decode()
        before = path.read_bytes().decode()
        after, joined, missed = join(before, page)
        assert before.split() == after.split(), slug
        if after == before:
            continue
        path.write_bytes(after.encode())
        source.write_text(source.read_text().replace(about['sha256'], hashlib.sha256(after.encode()).hexdigest()))
        changed.append(slug)
        print(slug, 'blank lines removed:', joined, 'stanzas not found:', missed)
    print(*changed)
