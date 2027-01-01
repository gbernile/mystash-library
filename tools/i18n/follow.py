#!/usr/bin/env python3
"""Carry corrections of the English into the four translations.

  python3 tools/i18n/follow.py sheets            write the sheets, one per helper
  python3 tools/i18n/follow.py apply <number>    check the answers on a sheet and save them

Reads what english.py left in /tmp/english/<book>/fixes.json.
"""
import json, os, re, sys, glob

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WORK = os.environ.get('ENGLISH_WORK', '/tmp/english')
OUT = os.environ.get('FOLLOW_WORK', '/tmp/follow')
LANGS = ('it', 'es', 'fr', 'de')
QUIZ = ('question', 'option1', 'option2', 'option3')
# reasons that only say the English was heavy: the sense is the same, so the translations still hold
PLAIN = re.compile(r'(hard to (read|follow)|hard reading|stiff|abstract)[^;:]*([;:] *(said plainly|same points said plainly|strings of abstract nouns|abstract nouns?|abstract nouns, now said plainly|abstract wording))?', re.I)
LIMIT = 150_000  # characters on one sheet


def load(path):
    return json.load(open(path, encoding='utf-8'))


def deck(book):
    return os.path.join(ROOT, 'decks', book + '.json')


def over(lang, book):
    return os.path.join(ROOT, 'decks', lang, book + '.json')


def english(card, field):
    if field == 'question':
        return card['quiz']['question']
    if field.startswith('option'):
        return card['quiz']['options'][int(field[6:]) - 1]
    return card[field]


def get(card, field):
    return card['options'][int(field[6:]) - 1] if field.startswith('option') else card.get(field, '')


def put(card, field, text):
    if field.startswith('option'):
        card['options'][int(field[6:]) - 1] = text
    else:
        card[field] = text


def sheets():
    os.makedirs(OUT, exist_ok=True)
    books = []
    for path in sorted(glob.glob(os.path.join(WORK, '*', 'fixes.json'))):
        book = os.path.basename(os.path.dirname(path))
        todo = {}
        for id_, field, now, wanted, kind, why in load(path):
            if field in QUIZ or kind == 'meaning' and not PLAIN.fullmatch(why.strip()):
                todo.setdefault(id_, {}).setdefault(field, []).append((now, wanted, why))
        if not todo:
            continue
        cards = {c['id']: c for c in load(deck(book))}
        tr = {l: load(over(l, book))['cards'] for l in LANGS}
        text = ''
        for id_, fields in todo.items():
            c = cards[id_]
            text += f'\n\n######## {id_}  {c["headline"]}\n'
            if any(f in QUIZ for f in fields):
                text += f'(quiz: {c["quiz"]["question"]} / ' + ' / '.join(c['quiz']['options']) + f' / right: {c["quiz"]["answerIndex"] + 1})\n' if 'answerIndex' in c['quiz'] else f'(quiz: {json.dumps(c["quiz"], ensure_ascii=False)})\n'
                text += f'(quotation: {c["sourceQuote"]})\n(insight: {c["insight"]})\n'
            for field, changes in fields.items():
                text += f'\n== {field}\n'
                for now, wanted, why in changes:
                    text += f'WAS: {now}\nNOW: {wanted}\nWHY: {why}\n'
                text += f'en (whole, as it is now): {english(c, field)}\n'
                for l in LANGS:
                    text += f'{l}: {get(tr[l][id_], field)}\n'
        books.append((book, text))
    books.sort(key=lambda b: -len(b[1]))
    piles = []
    for book, text in books:
        for pile in piles:
            if sum(len(t) for _, t in pile) + len(text) <= LIMIT:
                pile.append((book, text))
                break
        else:
            piles.append([(book, text)])
    for n, pile in enumerate(piles, 1):
        with open(os.path.join(OUT, f'{n}.txt'), 'w', encoding='utf-8') as f:
            f.write(''.join(t for _, t in pile).lstrip() + '\n')
    print(len(piles), 'sheets', [sum(len(t) for _, t in p) // 1000 for p in piles])


def apply(n):
    answers = load(os.path.join(OUT, f'{n}.json'))
    bad, decks = [], {}
    for i, a in enumerate(answers):
        if len(a) != 5:
            bad.append(f'{i}: needs [lang, id, field, now, wanted]')
            continue
        lang, id_, field, now, wanted = a
        book = id_.rsplit('-', 1)[0]
        if lang not in LANGS or not os.path.exists(over(lang, book)):
            bad.append(f'{i}: no such language or book: {lang} {id_}')
            continue
        path = over(lang, book)
        d = decks.setdefault(path, load(path) if path not in decks else decks[path])
        card = d['cards'].get(id_)
        text = get(card, field) if card else ''
        if now in wanted and wanted in text:
            continue  # an addition made on an earlier run: a second time would double it
        if text.count(now) != 1:
            # already done on an earlier run
            if wanted and wanted in text:
                continue
            bad.append(f'{i}: {lang} {id_} {field}: "now" found {text.count(now)} times')
            continue
        new = text.replace(now, wanted)
        if '"' in wanted or '  ' in new:
            bad.append(f'{i}: {lang} {id_} {field}: straight quotation mark or double space')
            continue
        put(card, field, new)
    if bad:
        print('\n'.join(bad))
        sys.exit('nothing saved')
    for path, d in decks.items():
        with open(path, 'w', encoding='utf-8') as f:
            f.write(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    print('OK', len(answers), 'changes')


if __name__ == '__main__':
    if sys.argv[1:] == ['sheets']:
        sheets()
    elif len(sys.argv) == 3 and sys.argv[1] == 'apply':
        apply(sys.argv[2])
    else:
        sys.exit(__doc__)
