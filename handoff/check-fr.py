#!/usr/bin/env python3
"""Check French deck structure and translation heuristics against English.

Run from anywhere: python3 handoff/check-fr.py BOOK [BOOK ...]
With no arguments, checks all French decks present locally (except index.json).
This cannot assess semantic accuracy or answer ordering; independent bilingual
review must verify those, including every quotation and quiz.
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIELDS = ('headline', 'insight', 'takeaway', 'sourceQuote',
          'sourceCitation', 'deepDive', 'bridgePrompt', 'question', 'options')
LENGTH_FIELDS = ('insight', 'takeaway', 'deepDive', 'sourceQuote')
ORIGINALS = {
    'democracy-in-america', 'economic-sophisms', 'what-is-property',
    'discourse-on-method', 'science-and-hypothesis', 'essays-montaigne',
    'harmonies-political-economy', 'candide', 'radio-active-substances',
    'the-crowd', 'laughter-bergson', 'reflections-moral-maxims',
    'life-fly', 'conquest-of-bread',
}


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def check(book, catalog):
    errors = []
    def err(where, message):
        errors.append(f'{where}: {message}')

    if book not in catalog:
        return [f'{book}: not in catalog.json']
    try:
        en = load(ROOT / 'decks' / f'{book}.json')
        fr = load(ROOT / 'decks' / 'fr' / f'{book}.json')
        en = en['cards'] if isinstance(en, dict) else en
        cards = fr['cards']
        if not isinstance(cards, dict):
            return [f'{book}: cards must be an object keyed by id']
    except (OSError, KeyError, ValueError, TypeError) as exc:
        return [f'{book}: {exc}']
    if fr.get('language') != 'fr' or fr.get('book') != book or fr.get('reviewed') is not False:
        err(book, 'expected language=fr, matching book, reviewed=false')
    def typography(where, value):
        if not isinstance(value, str) or not value.strip():
            err(where, 'missing or non-text value')
            return False
        if any(c in value for c in ("'", '"', '--')):
            err(where, 'straight apostrophe/quotation or double hyphen')
        # Quotation excerpts can begin or end inside an extended speech.
        if not where.endswith('.sourceQuote') and value.count('«') != value.count('»'):
            err(where, 'unbalanced guillemets')
        return True

    for key in ('title', 'author'):
        typography(f'{book}.{key}', fr.get(key))
    ids = [c['id'] for c in en]
    if list(cards) != ids:
        err(book, 'card ids/count/order do not match English')
    wanted = set(FIELDS) - ({'sourceQuote'} if book in ORIGINALS else set())
    longest = 0
    for c in en:
        cid = c['id']
        t = cards.get(cid)
        if not isinstance(t, dict):
            err(cid, 'missing card')
            continue
        if set(t) != wanted:
            err(cid, f'field set differs: missing {sorted(wanted-set(t))}, extra {sorted(set(t)-wanted)}')
        for field in sorted(wanted-{'options'}):
            value = t.get(field)
            where = f'{cid}.{field}'
            if not typography(where, value):
                continue
            src = c['quiz']['question'] if field == 'question' else c[field]
            if field in LENGTH_FIELDS:
                ratio = len(value) / max(1, len(src))
                if not 0.6 <= ratio <= 1.9:
                    err(where, f'length ratio {ratio:.2f} outside 0.6–1.9')
            if field == 'deepDive' and src.count('\n\n') != value.count('\n\n'):
                err(where, 'paragraph count differs')
            if field == 'sourceCitation':
                lost = Counter(re.findall(r'\d+', src)) - Counter(re.findall(r'\d+', value))
                if lost:
                    err(where, f'citation numbers missing: {list(lost.elements())}')
        options = t.get('options')
        if not isinstance(options, list) or len(options) != 3 or len(c['quiz']['options']) != 3:
            err(cid, 'expected three options in both languages')
            continue
        valid = [typography(f'{cid}.options[{i}]', x) for i, x in enumerate(options)]
        if not all(valid):
            continue
        if len(set(options)) != 3 or any(o.rstrip().endswith('.') for o in options):
            err(cid, 'duplicate options or final full stop')
        right_index = c['quiz']['answerIndex']
        if right_index not in (0, 1, 2):
            err(cid, 'English answerIndex invalid')
            continue
        right = len(options[right_index])
        wrong = max(len(o) for i, o in enumerate(options) if i != right_index)
        if not 0.6 <= right / wrong <= 1.3:
            err(cid, f'right/longest wrong ratio {right / wrong:.2f} outside 0.6–1.3')
        longest += right > wrong
    # Match the existing work.py one-question tolerance on small decks.
    if longest > 0.45 * len(en) + 1:
        err(book, f'right option longest in {longest}/{len(en)} questions')
    if not errors:
        print(f'OK {book}: {len(en)} cards; right longest {longest}/{len(en)}')
    return errors


def main():
    catalog = {b['id'] for b in load(ROOT / 'catalog.json')['books']}
    books = sys.argv[1:] or sorted(p.stem for p in (ROOT / 'decks' / 'fr').glob('*.json')
                                   if p.stem != 'index')
    if not books:
        sys.exit('No French deck files found.')
    errors = []
    for book in books:
        errors.extend(check(book, catalog))
    if errors:
        print('\n'.join(errors))
        sys.exit(1)


if __name__ == '__main__':
    main()
