"""Builds books/reader/<slug>.json: where each chapter of a book's text starts, and where each idea's
original passage is. The app downloads the text in books/ as it is and uses these line numbers to show it.
Also marks the books that have such a file with `fullText` in catalog.json. The app shows no others.

Run it again whenever a text in books/ or a deck changes:  python3 tools/build_reader.py [slug ...]
"""
import bisect, glob, json, os, re, sys, unicodedata
from multiprocessing import Pool

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
OUT = ROOT + 'books/reader/'

NUMBER = r'(?:[IVXLC]+|\d+|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|ELEVEN|TWELVE|(?:THE )?(?:FIRST|SECOND|THIRD|FOURTH|FIFTH|SIXTH|SEVENTH|EIGHTH|NINTH|TENTH|LAST))'
NAMED = re.compile(rf'^(?:THE )?(?:CHAPTER|CHAP\.?|BOOK|PART|SECTION|SECT\.?|ESSAY|LETTER|LECTURE|CANTO|ACT|SCENE|VOLUME|DISCOURSE|STORY|DIALOGUE|TREATISE|SERMON|ADVENTURE|SURA\d?|NO\.)\s+{NUMBER}(?!\w)|^LIFE OF\b|^(?:(?:THE )?(?:FIRST|SECOND|THIRD|FOURTH|FIFTH|SIXTH|SEVENTH|EIGHTH|NINTH|TENTH)\s+(?:BOOK|PART|ESSAY|LECTURE|DISCOURSE|TREATISE|DIALOGUE))\b|^(?:PREFACE|INTRODUCTION|INTRODUCTORY|PROLOGUE|EPILOGUE|CONCLUSION|APPENDIX|FOREWORD|DEDICATION|FOOTNOTES|NOTES|ENDNOTES|INDEX|GLOSSARY|AFTERWORD|POSTSCRIPT)\b', re.I)
NUMERAL = re.compile(r'^(?:[IVXLC]+|\d{1,3})\.?(?:\s+\S.*)?$')
ROMAN = re.compile(r'(?=.)(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})|C{1,3}(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})')
# Printed around the book, not part of it: the publisher's lists of other books, and who set the type
PUBLISHER = re.compile(r'^(?:Works Published by|The Citizen.s Library|The Macmillan Company|Advertisements$|The Library of Liberal Arts|Selected Bibliography$)', re.I)
PRINTER = re.compile(r'\bPrinted by\b|Electrotyping|University Press \d{4}$', re.I)
BACK = re.compile(r'^(?:Endnotes|Colophon|Uncopyright)$')


def words(text):
    text = unicodedata.normalize('NFKD', text.lower().replace('æ', 'ae').replace('œ', 'oe'))
    return re.findall(r'[a-z0-9]+', re.sub(r"[’'‘_\u0300-\u036f]", '', text))


def blocks_of(lines, start, end):
    """(first line, last line + 1, text, blank lines before) for each group of lines."""
    found, i, blank = [], start, 9
    while i < end:
        if not lines[i].strip():
            i += 1; blank += 1; continue
        j = i
        while j < end and lines[j].strip():
            j += 1
        found.append((i, j, ' '.join(x.strip() for x in lines[i:j]), blank))
        i, blank = j, 0
    return found


def tidy(title):
    title = re.sub(r'\[(?:Illustration|Footnote)[^\]]*\]?|\[\d+\]|\[[A-Z]\]|[_*=|#]', '', title)
    title = re.sub(r'\b([IVXLC]{2,}|SURA)\d?(\.?-|\d|\b)', lambda m: m[1] + (', ' if '-' in m[2] else ''), title)
    title = re.sub(r'\s+', ' ', re.sub(r'\s*(?:\.\s*){3,}\d*\s*$', '', title)).strip(' .:—-')
    if title.islower():
        title = title.upper()
    if title.isupper() or sum(c.isupper() for c in title) > 0.6 * max(1, sum(c.isalpha() for c in title)):
        small = {'of', 'the', 'and', 'a', 'an', 'in', 'on', 'to', 'for', 'by', 'or', 'at', 'as', 'from', 'with', 'is', 'its', 'that', 'which', 'de', 'et', 'be', 'not', 'their', 'his', 'her'}
        out = []
        for i, w in enumerate(title.split(' ')):
            bare = re.sub(r'\W', '', w)
            if ROMAN.fullmatch(bare) and bare != 'I' or bare == 'I' and i and out[-1].lower() in ('chapter', 'book', 'part', 'section', 'letter', 'essay', 'lecture', 'volume', 'act', 'scene'):
                out.append(w)
            elif i and bare.lower() in small and not out[-1].endswith((':', '.', '—')):
                out.append(w.lower())
            else:
                out.append(re.sub(r"[^\W\d_]+(?:[’'][^\W\d_]+)?", lambda m: m[0][0].upper() + m[0][1:].lower(), w))
        title = ' '.join(out)
    return title if len(title) < 110 else title[:100].rsplit(' ', 1)[0].rstrip(' ,;:') + '…'


def standard_ebooks(lines):
    """Standard Ebooks texts list every heading first, then repeat them in order."""
    at = lines.index('Table of Contents')
    imprint = [i for i, l in enumerate(lines) if l.strip() == 'Imprint']
    contents = [l.strip() for l in lines[at + 1:imprint[1]] if l.strip() and l.strip() not in ('Titlepage', 'Imprint')]
    start = next(i for i in range(imprint[1], len(lines)) if lines[i].startswith('Standard Ebooks is a volunteer')) + 1
    end = max((i for i, l in enumerate(lines) if l.strip() == 'Colophon' and i > start), default=len(lines))
    firsts = {}
    for i in range(start, end):
        got = words(lines[i])
        if got and len(got) < 60:
            firsts.setdefault(got[0], []).append((i, got))
    if lines[4] == 'The Prophet':
        return the_prophet(lines, start, end)
    # Each title can stand in several places; the longest run in the right order is the real one
    options = []
    for n, title in enumerate(contents):
        key = words(title)
        if BACK.match(title) and title != 'Endnotes' or not key:
            continue
        for i, got in firsts.get(key[0], []):
            j = i + 1
            # A heading can be spread over a few lines, such as its number and its name
            while j < end and j < i + 9 and got == key[:len(got)] and got != key:
                got = got + words(lines[j]); j += 1
            if got == key:
                options.append((n, i, j))
    options.sort(key=lambda o: (o[0], -o[1]))
    ends, last, back = [], [], []
    for n, (_, i, _) in enumerate(options):
        at = bisect.bisect_left(ends, i)
        back.append(last[at - 1] if at else None)
        ends[at:at + 1], last[at:at + 1] = [i], [n]
    chapters, n = [], last[-1] if last else None
    while n is not None:
        title, i, j = options[n]
        chapters.insert(0, [i, j, contents[title]]); n = back[n]
    found = {c[2] for c in chapters}
    return start, end, chapters, [t for t in contents if t not in found and t != 'Epigraph']


def the_prophet(lines, start, end):
    """This text has no headings in it, but every part opens with a question that names it."""
    chapters = [[lines.index('The Prophet', start), lines.index('The Prophet', start) + 1, 'The Coming of the Ship']]
    for title in [l[3:] for l in lines[:start] if l.startswith('On ')]:
        i = next(i for i in range(chapters[-1][1], end) if len(lines[i]) < 160 and re.search(rf'\bof (?:our )?{title}\b', lines[i]))
        chapters.append([i, i, 'On ' + title])
    i = next(i for i in range(chapters[-1][1], end) if lines[i].startswith('And now it was evening'))
    return start, end, chapters + [[i, i, 'The Farewell']], []


def gutenberg(lines):
    start = next((i + 1 for i, l in enumerate(lines) if l.startswith('*** START OF')), 0)
    end = next((i for i, l in enumerate(lines) if l.lstrip().startswith('*** END OF')), len(lines))
    blocks = blocks_of(lines, start, end)
    early = start + (end - start) // 12
    listed = {}
    for i in range(start, early):
        text = re.sub(r'(?:\s*\.){2,}\s*\w*$|\s{2,}[\divxlc]+$', '', lines[i].strip())
        key = ' '.join(words(text))
        if 2 < len(key) < 120:
            listed.setdefault(key, i)
    # In an index at the back, C, I, L, V and X are letters
    alphabet = next((i for i, j, text, _ in blocks if i > (start + end) // 2 and re.fullmatch(r'[_*=]*A[_*=.]*', text)), end)
    heads = []
    for i, j, text, blank in blocks:
        plain = re.sub(r'[_*=]|\[\w{1,3}\]', '', text).strip()
        if j - i > 5 or len(plain) > 220 or not re.search(r'[A-Za-z]', plain) or plain[0] == '[' or plain[-1] == ']' and not re.search(r'\[[IVXLC]+\.?\]$', plain) or '[Illustration' in text:
            continue
        first = re.sub(r'[_*=]', '', lines[i]).strip()
        letters = [c for c in plain if c.isalpha()]
        capitals = len(letters) > 2 and sum(c.isupper() for c in letters) > 0.9 * len(letters)
        # A short number standing alone, such as IV, is as good a heading as a longer one, such as III
        capitals = capitals or i < alphabet and bool(ROMAN.fullmatch(plain.rstrip('.')))
        key = ' '.join(words(plain))
        in_contents = key in listed and listed[key] < i or ' '.join(words(first)) in listed and listed[' '.join(words(first))] < i and j - i <= 3
        score = 2 * bool(NAMED.match(first)) + (blank >= 3) + (blank >= 2) + capitals + 2 * in_contents + bool(NUMERAL.match(first))
        if re.search(r'[,;]$', plain) or (re.search(r'[a-z]{3}[.!?”"]$', plain) and not in_contents and not NAMED.match(first)):
            score -= 2
        if score >= 2:
            heads.append([i, j, plain, score, capitals])
    # Texts made from printed pages repeat the chapter's name on top of every page
    seen = {}
    for h in heads:
        seen.setdefault(' '.join(words(h[2])), []).append(h)
    running = {k for k, v in seen.items() if len(v) >= 5 and not NUMERAL.match(v[0][2]) and (v[-1][0] - v[0][0]) / (len(v) - 1) < 130}
    skip = [[h[0], h[1]] for h in heads if ' '.join(words(h[2])) in running]
    first = {k: v[0][0] for k, v in seen.items()}
    heads = [h for h in heads if ' '.join(words(h[2])) not in running or h[0] == first[' '.join(words(h[2]))]]
    # A list of contents names headings that come again further on
    later = [' '.join(words(h[2])) + ' ' for h in heads]
    size = lambda a, b: sum(len(l.strip()) for l in lines[a:b])
    heads = [h for n, h in enumerate(heads) if h[0] > early or n + 1 == len(heads) or size(h[1], heads[n + 1][0]) > 3000 or not any(k.startswith(later[n]) for k in later[n + 1:])]
    # Plainer headings count only where a chapter would otherwise go on for very long
    strong = [h for h in heads if h[3] >= 3]
    edges = [start] + [h[0] for h in strong] + [end]
    long = [(a, b) for a, b in zip(edges, edges[1:]) if size(a, b) > 110_000]
    heads = [h for h in heads if h[3] >= 3 or h[4] and any(a < h[0] < b for a, b in long)]
    # Headings with next to nothing between them are a list of contents, or one heading in several lines
    chapters = []
    for n, (i, j, text, *_) in enumerate(heads):
        after = heads[n + 1][0] if n + 1 < len(heads) else end
        if chapters and chapters[-1][1] is not None and size(chapters[-1][1], i) < 12:
            chapters[-1][1] = j
            chapters[-1][3].append(text)
        else:
            chapters.append([i, j, None, [text]])
    kept = []
    for n, c in enumerate(chapters):
        after = chapters[n + 1][0] if n + 1 < len(chapters) else end
        if size(c[1], after) < (40 if c[0] > early and NUMERAL.match(c[3][-1]) else 250):
            continue
        # After a list of contents, only the last heading belongs to the text that follows
        names = c[3] if len(c[3]) <= 4 else c[3][-2:]
        if len(c[3]) > 4:
            c[0] = next(h[0] for h in heads if h[1] <= c[1] and h[2] == names[0] and h[0] >= c[0])
        # A chapter's name can stand by itself under its number
        if len(names) == 1 and re.fullmatch(rf'(?:[A-Z]+\.?\s+)?{NUMBER}\W*', names[0], re.I):
            at = bisect.bisect_left(blocks, (c[1],))
            if at < len(blocks):
                i, j, text, _ = blocks[at]
                plain = re.sub(r'[_*=]', '', text)
                if j - i <= 3 and len(plain) < 140 and plain[0].isupper() and (plain.isupper() or not re.search(r'[a-z,;][.,;:!?”"’]?$', plain) or words(plain) and ' '.join(words(plain)) in listed) and (plain.isupper() or not NUMERAL.match(names[0]) or len(words(plain)) <= 8 or not re.search(r'[.!?]["”’)]*$', plain)):
                    names = names + [text]; c[1] = j
        names = list(dict.fromkeys(tidy(x) for x in names if tidy(x)))
        # Above the heading, the last line of a list of contents (it ends in a page number) or the printer's name
        names = [x for k, x in enumerate(names) if k == len(names) - 1 or not PRINTER.search(x) and not re.search(r'[a-z] \d{2,3}$', x)]
        title = ': '.join(names)
        if not kept and PRINTER.search(title):
            title = 'Opening pages'
        if not title or re.match(r'(?:Table of )?Contents\b|List of|Illustrations', title, re.I):
            continue
        # The same name again, straight after: a title page, or the top of a printed page
        if kept and (f" {' '.join(words(title))} " in f" {' '.join(words(kept[-1][2]))} " and size(kept[-1][1], c[0]) < 4500 or kept[-1][2] == title and not NUMERAL.match(title)):
            continue
        if re.match(r'Etext Editor', title):
            continue
        if PUBLISHER.match(title):
            skip.append([c[0], after])
            continue
        kept.append([c[0], c[1], title])
    return start, end, kept, sorted(skip)


def trim(chapters, lines, end):
    """Leaves out sections that only have a number when the named ones make a good list by themselves."""
    named = [c for c in chapters if not re.fullmatch(r'[IVXLC]+|\d+', c[2])]
    if len(chapters) > 100 and len(named) >= 8 and len(named) < 0.6 * len(chapters):
        # Not when that leaves whole parts of a novel as one endless chapter
        ends = [c[0] for c in named[1:]] + [end]
        if max(sum(len(l) for l in lines[c[1]:e]) for c, e in zip(named, ends) if c[2] != 'Endnotes') < 150_000:
            return named
    return chapters


def place(quote, stream, index):
    """The line where a quote starts. Quotes can join passages, so its first words found decide."""
    q = words(quote)
    for size in (12, 8, 6, 5, 4):
        for skip in range(0, max(1, min(len(q) - size + 1, 40)), 1):
            hits = [n for n in index.get(tuple(q[skip:skip + 4]), []) if [w for w, _ in stream[n:n + size]] == q[skip:skip + size]]
            if hits and (len(hits) == 1 or size >= 8):
                return stream[hits[0]][1]
    return None


def build(slug, book):
    names = sorted(glob.glob(f'{ROOT}books/{slug}.txt') + glob.glob(f'{ROOT}books/{slug}-[1-9].txt'))
    about = [json.load(open(n[:-4] + '.source.json')) for n in names]
    # Scans have reading errors, and in some mathematical books the formulas are lost: not for readers
    if not names or any(a['machineReadScan'] or a.get('formulasGarbled') for a in about):
        return None
    lines, parts, chapters, missing, skip = [], [], [], [], []
    for n, name in enumerate(names):
        own = re.split(r'\r?\n', open(name, encoding='utf-8-sig', newline='').read())
        standard = own[0].strip() == 'Standard Ebooks'
        start, end, found, extra = (standard_ebooks if standard else gutenberg)(own)
        found = trim(found, own, end)
        base = len(lines)
        parts.append([base + start, base + end])
        if not found or sum(len(l) for l in own[start:found[0][0]]) > 1500:
            found.insert(0, [start, start, 'Opening pages'])
        chapters += [[base + a, base + b, t] for a, b, t in found]
        if standard:
            missing += extra
        else:
            skip += [[base + a, base + b] for a, b in extra]
        lines += own
    # A text without chapters goes by the book's own title, not by whatever its title page says
    if len(chapters) == 1:
        chapters[0][2] = book['title']
    stream = [(w, i) for a, b in parts for i in range(a, b) for w in words(lines[i])]
    index = {}
    for n in range(len(stream) - 3):
        index.setdefault((stream[n][0], stream[n + 1][0], stream[n + 2][0], stream[n + 3][0]), []).append(n)
    cards = json.load(open(f'{ROOT}decks/{slug}.json'))
    places, lost = {}, []
    for card in cards:
        line = place(card['sourceQuote'], stream, index)
        if line is None or line < chapters[0][0]:
            lost.append(card['id'])
        else:
            places[card['id']] = line
    # One file has had Project Gutenberg's pages taken out (see books/README.md), so it can't carry the name
    marked = any(l.startswith('*** START OF') for l in lines)
    credit = 'Standard Ebooks' if lines[0].strip() == 'Standard Ebooks' else 'Project Gutenberg' if marked else 'Public domain'
    result = {
        'files': [os.path.basename(n) for n in names],
        'lines': len(lines),
        'parts': parts,
        'edition': credit,
        'translator': about[0].get('translator'),
        'sourceUrl': about[0]['sourceUrl'],
        'chapters': chapters,
        'places': places,
    }
    if skip:
        result['skip'] = skip
    return result, lines, missing, lost


def report(book):
    slug = book['id']
    built = build(slug, book)
    if not built:
        return f'{slug}: no clean text'
    result, lines, missing, lost = built
    with open(f'{OUT}{slug}.json', 'w') as f:
        json.dump(result, f, ensure_ascii=False, separators=(',', ':'))
    ends = [c[0] for c in result['chapters'][1:]] + [result['parts'][-1][1]]
    longest = max(sum(len(l) for l in lines[c[1]:e]) for c, e in zip(result['chapters'], ends))
    notes = [f"no heading for {', '.join(missing[:4])}"] * bool(missing) + [f"no passage for {', '.join(lost)}"] * bool(lost)
    return f"{slug}: {len(result['chapters'])} chapters, longest {longest // 1000}k, passages {len(result['places'])}/{book['cardCount']}  {'; '.join(notes)}"


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    catalog = json.load(open(ROOT + 'catalog.json'))
    books = [b for b in catalog['books'] if not sys.argv[1:] or b['id'] in sys.argv[1:]]
    with Pool() as pool:
        for line in pool.imap(report, books):
            print(line, flush=True)
    for book in catalog['books']:
        if os.path.exists(f"{OUT}{book['id']}.json"):
            book['fullText'] = True
        else:
            book.pop('fullText', None)
    with open(ROOT + 'catalog.json', 'w') as f:
        f.write(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n')
