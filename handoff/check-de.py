#!/usr/bin/env python3
"""Check German decks against the English ones: structure, lengths, typography and titles.

  python3 handoff/check-de.py BOOK [BOOK ...]   checks these books
  python3 handoff/check-de.py                   checks every book in decks/de
  python3 handoff/check-de.py --left            prints how many books are left and the next five

It cannot judge meaning or the order of the quiz options: the second reading has to.
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / 'tools' / 'i18n'))
from work import ENGLISH, deck, fields  # noqa: E402  (the same rules as the other languages)

LONG = ('insight', 'takeaway', 'deepDive', 'sourceQuote')
OLD_SPELLING = re.compile(r'\b(daß|muß|mußte|mußten|müßte|läßt|laßt|bewußt|gewiß|Einfluß|Prozeß)\b')


def glossary():
    text = (ROOT / 'handoff' / 'i18n-glossary-de.md').read_text(encoding='utf-8')
    rows = re.findall(r'^\| ([a-z0-9-]+) \| (.+?) \| (.+?) \| (?:settled|check) \|$', text, re.M)
    return {book: (title, author) for book, title, author in rows}


def typography(value, quotation=False):
    """The slips in one German text. An excerpt may begin or end inside a longer speech, so its marks need not pair up."""
    if not isinstance(value, str) or not value.strip():
        return ['missing, or not text']
    slips = []
    if re.search(r'["\'«»”]|--', value):
        slips.append('use „ “ and ‚ ‘ for quotations, ’ for the apostrophe, and no straight marks, « », ” or --')
    if '—' in value:
        slips.append('use the German dash: – with a space on each side')
    if '\u00a0' in value or '\u202f' in value:
        slips.append('non-breaking space; use an ordinary one')
    if not quotation and value.count('„') != value.count('“'):
        slips.append('„ and “ do not pair up')
    if OLD_SPELLING.search(value):
        slips.append(f'old spelling: {OLD_SPELLING.search(value).group()}')
    return slips


def check(book, titles):
    errors = []
    try:
        english = deck(book)
        german = json.loads((ROOT / 'decks' / 'de' / f'{book}.json').read_text(encoding='utf-8'))
        cards = german['cards']
    except (OSError, KeyError, ValueError) as exc:
        return [f'{book}: {exc}']
    if set(german) != {'language', 'book', 'title', 'author', 'reviewed', 'cards'}:
        errors.append(f'{book}: the file needs exactly language, book, title, author, reviewed, cards')
    if (german.get('language'), german.get('book'), german.get('reviewed')) != ('de', book, False):
        errors.append(f'{book}: expected language "de", book "{book}", reviewed false')
    if titles.get(book) != (german.get('title'), german.get('author')):
        errors.append(f'{book}: title and author differ from the glossary row {titles.get(book)}')
    if list(cards) != [c['id'] for c in english]:
        return errors + [f'{book}: idea ids, their number or their order differ from the English']

    wanted = set(fields('de', book)) | {'question', 'options'}
    longest = 0
    for c in english:
        cid, t, quiz = c['id'], cards[c['id']], c['quiz']
        if set(t) != wanted:
            errors.append(f'{cid}: missing {sorted(wanted - set(t))}, extra {sorted(set(t) - wanted)}')
            continue
        for field in sorted(wanted - {'options'}):
            value, source = t[field], quiz['question'] if field == 'question' else c[field]
            slips = typography(value, field == 'sourceQuote')
            errors += [f'{cid}.{field}: {slip}' for slip in slips]
            if not isinstance(value, str):
                continue
            if field in LONG:
                ratio = len(value) / len(source)
                if not 0.6 <= ratio <= 1.9:
                    errors.append(f'{cid}.{field}: {ratio:.2f} times the English length; something was cut or added')
                if len(ENGLISH.findall(value)) > max(3, len(value.split()) // 25):
                    errors.append(f'{cid}.{field}: English words left in')
            if field == 'deepDive' and value.count('\n\n') != source.count('\n\n'):
                errors.append(f'{cid}.deepDive: the number of paragraphs differs')
            if field == 'sourceCitation':
                lost = Counter(re.findall(r'\d+', source)) - Counter(re.findall(r'\d+', value))
                if lost:
                    errors.append(f'{cid}.sourceCitation: numbers lost: {", ".join(lost.elements())}')
        options = t['options']
        if not isinstance(options, list) or len(options) != len(quiz['options']):
            errors.append(f'{cid}.options: need {len(quiz["options"])} options')
            continue
        slips = [slip for option in options for slip in typography(option)]
        errors += [f'{cid}.options: {slip}' for slip in slips]
        if not all(isinstance(option, str) and option.strip() for option in options):
            continue
        if len(set(options)) != len(options) or any(option.endswith('.') for option in options):
            errors.append(f'{cid}.options: two options are the same, or one ends with a full stop')
        right = len(options[quiz['answerIndex']])
        wrong = max(len(option) for i, option in enumerate(options) if i != quiz['answerIndex'])
        if not 0.6 <= right / wrong <= 1.3:
            errors.append(f'{cid}.options: the right answer stands out by its length ({right / wrong:.2f} of the longest wrong one)')
        longest += right > wrong
    if longest > 0.45 * len(english) + 1:
        errors.append(f'{book}: the right answer is the longest in {longest} of {len(english)} questions; it should be about a third')
    return errors


def main():
    catalog = [b['id'] for b in json.loads((ROOT / 'catalog.json').read_text(encoding='utf-8'))['books']]
    done = {p.stem for p in (ROOT / 'decks' / 'de').glob('*.json')}
    if sys.argv[1:] == ['--left']:
        left = [book for book in catalog if book not in done]
        print(f'{len(catalog) - len(left)} of {len(catalog)} done. Next: {", ".join(left[:5]) or "nothing, all are done"}')
        return
    titles, failed = glossary(), False
    for book in sys.argv[1:] or sorted(done):
        errors = check(book, titles) if book in catalog else [f'{book}: not in catalog.json']
        print('\n'.join(errors[:40]) if errors else f'OK {book}')
        failed = failed or bool(errors)
    sys.exit(failed)


if __name__ == '__main__':
    main()
