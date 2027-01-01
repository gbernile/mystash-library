"""Checking and correcting the English of one book with small corrections.

  python3 tools/i18n/english.py show <book>    writes one text file: every idea, and what translators noticed (notes/<book>.txt)
  python3 tools/i18n/english.py apply <book>   makes the corrections, checks the book, and saves decks/<book>.json

Corrections go in fixes.json beside the text file: [[idea id, field, words now, words wanted, kind, reason], ...]; kind is "meaning" when
the translations must follow, else "wording". Options are option1, option2, option3. `apply` starts from the deck as it was at `show`."""
import json, os, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = Path(os.environ.get('ENGLISH_WORK', '/tmp/english'))
OUT = Path(os.environ.get('ENGLISH_OUT', ROOT / 'decks'))
FIELDS = ['headline', 'insight', 'takeaway', 'bridgePrompt', 'sourceQuote', 'sourceCitation', 'deepDive']
MINE = [f for f in FIELDS if f != 'sourceQuote'] + ['question', 'option1', 'option2', 'option3']
BRITISH = re.compile(r'\b\w*(?:colour|favour|honour|labour|neighbour|behaviour|humour|rumour|harbour)\w*\b|\b(?:centre|theatre|grey|defence|offence|travell\w+|judgement|sceptic\w*|towards|afterwards)\b|\b\w+(?:isation|ising|ised)\b(?<!advertising)(?<!advertised)(?<!surprised)(?<!surprising)(?<!promised)(?<!raised)(?<!praised)(?<!raising)(?<!praising)(?<!revised)(?<!advised)(?<!exercised)(?<!rising)(?<!arising)(?<!comprised)(?<!devised)(?<!disguised)(?<!despised)(?<!supervised)(?<!improvised)(?<!poised)(?<!noised)(?<!promising)(?<!exercising)(?<!advising)(?<!comprising)(?<!devising)(?<!revising)(?<!bruised)(?<!cruised)(?<!compromised)(?<!compromising)(?<!uprising)')


def show(book):
    folder = WORK / book
    folder.mkdir(parents=True, exist_ok=True)
    source = (ROOT / 'decks' / f'{book}.json').read_text()
    (folder / 'before.txt').write_text(source)
    cards = json.loads(source)
    lines = [f"{cards[0]['book']} — {cards[0]['author']}", 'The whole book: ' + (', '.join(str(p) for p in sorted((ROOT / 'books').glob(f'{book}*.txt'))) or 'not here')]
    notes = WORK / 'notes' / f'{book}.txt'
    if notes.exists():
        lines += ['', 'NOTICED BY TRANSLATORS (not always right; decide each one)', notes.read_text().strip()]
    for c in cards:
        lines.append(f"\n===== {c['id']}")
        lines += [f'[{f}] {c[f]}' for f in FIELDS] + [f"[question] {c['quiz']['question']}"]
        lines += [f"[option{i + 1}]{' (marked right)' if i == c['quiz']['answerIndex'] else ''} {o}" for i, o in enumerate(c['quiz']['options'])]
    (folder / 'book.txt').write_text('\n'.join(lines) + '\n')
    print(f'Read {folder}/book.txt ({len(lines)} lines) and write {folder}/fixes.json')


def apply(book):
    folder = WORK / book
    cards, errors = json.loads((folder / 'before.txt').read_text()), []
    by, touched = {c['id']: c for c in cards}, {}
    fixes = json.loads((folder / 'fixes.json').read_text())
    for fix in fixes:
        if len(fix) != 6 or fix[4] not in ('meaning', 'wording'):
            errors.append(f'{fix[:2]}: needs six parts: id, field, now, wanted, "meaning" or "wording", reason')
            continue
        card, field, old, new, kind, why = fix
        if card not in by or field not in MINE:
            errors.append(f'{card}.{field}: no such idea, or not a field you may change (a wrong quotation goes in quotes.json)')
            continue
        c = by[card]
        spot = (c['quiz']['options'], int(field[-1]) - 1) if field.startswith('option') else (c['quiz'], field) if field == 'question' else (c, field)
        text = spot[0][spot[1]]
        if text.count(old) != 1:
            errors.append(f'{card}.{field}: the words "{old[:60]}" stand there {text.count(old)} times; they must stand there exactly once')
            continue
        spot[0][spot[1]] = text.replace(old, new)
        touched[card, field] = (spot, new)
        if re.search(r'["\']| -- |  ', new):
            errors.append(f'{card}.{field}: straight quotation mark, "--" or two spaces in your words')
        if BRITISH.search(new) and not BRITISH.search(old):
            errors.append(f'{card}.{field}: British spelling "{BRITISH.search(new)[0]}"')
    for (card, field), (spot, _) in touched.items():
        v, c = spot[0][spot[1]], by[card]
        if v != v.strip() or not v:
            errors.append(f'{card}.{field}: empty or stray space')
        if field == 'takeaway' and len(v.split()) > 27:
            errors.append(f'{card}.takeaway: {len(v.split())} words; 25 at most')
        if field == 'deepDive' and not 1 <= v.count('\n\n') <= 2:
            errors.append(f'{card}.deepDive: two or three paragraphs')
        if field.startswith('option'):
            o, a = c['quiz']['options'], c['quiz']['answerIndex']
            rest = [len(x) for i, x in enumerate(o) if i != a]
            if v.endswith('.'):
                errors.append(f'{card}.{field}: no full stop')
            if len(o[a]) > 1.25 * max(rest) or len(o[a]) < 0.75 * min(rest):
                errors.append(f'{card}: the right option stands out by its length')
            if len(set(o)) < 3:
                errors.append(f'{card}: two options are the same')
    quotes = folder / 'quotes.json'
    if quotes.exists():
        for q in json.loads(quotes.read_text()):
            if len(q) != 4 or q[0] not in by or by[q[0]]['sourceQuote'].count(q[1]) != 1:
                errors.append(f'quotes.json {q[:2]}: needs id, words now (exactly once in the quotation), words wanted, where the right words stand')
    if errors:
        sys.exit('\n'.join(errors))
    (OUT / f'{book}.json').write_text(json.dumps(cards, ensure_ascii=False, indent=2) + '\n')
    print(f"OK {book}: {len(fixes)} corrections, {sum(f[4] == 'meaning' for f in fixes)} of meaning")


if __name__ == '__main__':
    {'show': show, 'apply': apply}[sys.argv[1]](*sys.argv[2:])
