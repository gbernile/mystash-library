#!/usr/bin/env python3
"""Make the translations as plain as the English has become.

  python3 tools/i18n/plain.py sheets            write the sheets, one per helper (once only: a second run shuffles them)
  python3 tools/i18n/plain.py apply <number>    check the answers on a sheet and save them

  python3 tools/i18n/plain.py proof             write the sheets for the second reading (once only), /tmp/plain/proof-<n>.txt
  python3 tools/i18n/plain.py mend <file>...    put in small corrections: [lang, idea id, field, words now, better words, reason]
                                                (with --check first: only look whether they fit)

Takes the corrections in /tmp/english/<book>/fixes.json that only made the English easier (follow.py did the others).
"""
import json, os, re, sys, glob
from follow import ROOT, WORK, LANGS, QUIZ, PLAIN, load, deck, over, english, get, put

OUT = os.environ.get('PLAIN_WORK', '/tmp/plain')
LIMIT = 130_000


def parts(text):
    return text.split('\n\n')


def sheets():
    os.makedirs(OUT, exist_ok=True)
    if glob.glob(os.path.join(OUT, '*.txt')):
        sys.exit('the sheets are there already')
    books, count = [], 0
    for path in sorted(glob.glob(os.path.join(WORK, '*', 'fixes.json'))):
        book = os.path.basename(os.path.dirname(path))
        cards = {c['id']: c for c in load(deck(book))}
        todo = {}
        for id_, field, now, wanted, kind, why in load(path):
            if field in QUIZ or kind == 'meaning' and not PLAIN.fullmatch(why.strip()):
                continue
            if field in ('insight', 'deepDive') and len(now) < 90:
                continue  # a word or a comma: nothing to carry over
            if field in ('sourceCitation', 'bridgePrompt'):
                continue
            now_parts = parts(english(cards[id_], field))
            hit = {i for i, p in enumerate(now_parts) for w in parts(wanted) if w.strip() and (w in p or p in w)}
            todo.setdefault(id_, {}).setdefault(field, set()).update(hit or range(len(now_parts)))
        if not todo:
            continue
        tr = {l: load(over(l, book))['cards'] for l in LANGS}
        text = ''
        for id_, fields in todo.items():
            text += f'\n\n######## {id_}  {cards[id_]["headline"]}\n'
            for field, hit in fields.items():
                en = parts(english(cards[id_], field))
                other = {l: parts(get(tr[l][id_], field)) for l in LANGS}
                same = all(len(o) == len(en) for o in other.values())
                for i in sorted(hit) if same else [None]:
                    count += 1
                    text += f'\n== {field}' + (f' §{i + 1}' if same and len(en) > 1 else '') + '\n'
                    text += 'en: ' + ('\n\n'.join(en) if i is None else en[i]) + '\n'
                    for l in LANGS:
                        text += f'{l}: ' + ('\n\n'.join(other[l]) if i is None else other[l][i]) + '\n'
        chunks = ['']
        for idea in re.split(r'(?=\n\n######## )', text):
            if len(chunks[-1]) + len(idea) > LIMIT:
                chunks.append('')
            chunks[-1] += idea
        books += [(book, c) for c in chunks if c]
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
    print(count, 'passages,', len(piles), 'sheets', [sum(len(t) for _, t in p) // 1000 for p in piles])


def apply(n):
    bad, decks, done = [], {}, 0
    for i, a in enumerate(load(os.path.join(OUT, f'{n}.json'))):
        if len(a) != 4:
            bad.append(f'{i}: needs [lang, id, "field" or "field §n", new text]')
            continue
        lang, id_, place, new = a
        field, _, number = place.partition(' §')
        path = over(lang, id_.rsplit('-', 1)[0]) if lang in LANGS else ''
        if not os.path.exists(path):
            bad.append(f'{i}: no such language or book: {lang} {id_}')
            continue
        if path not in decks:
            decks[path] = load(path)
        card = decks[path]['cards'].get(id_)
        if not card or field not in ('headline', 'insight', 'takeaway', 'deepDive'):
            bad.append(f'{i}: no such idea or field: {id_} {field}')
            continue
        ps = parts(card[field])
        if number and not 1 <= int(number) <= len(ps):
            bad.append(f'{i}: {id_} {field} has {len(ps)} paragraphs')
            continue
        old = ps[int(number) - 1] if number else card[field]
        en = english({c['id']: c for c in load(deck(id_.rsplit('-', 1)[0]))}[id_], field)
        en = parts(en)[int(number) - 1] if number and len(parts(en)) == len(ps) else en
        if '"' in new or '  ' in new or new != new.strip() or lang == 'es' and re.search('[«»]', new):
            bad.append(f'{i}: {lang} {id_} {place}: wrong quotation marks or stray spaces')
        elif number and '\n' in new:
            bad.append(f'{i}: {lang} {id_} {place}: one paragraph only')
        elif not number and len(parts(new)) != len(ps):
            bad.append(f'{i}: {lang} {id_} {place}: keep {len(ps)} paragraphs')
        elif field == 'takeaway' and len(new.split()) > 25:
            bad.append(f'{i}: {lang} {id_} {place}: {len(new.split())} words, at most 25')
        elif field != 'headline' and not .7 <= len(new) / len(en) <= 1.7:
            bad.append(f'{i}: {lang} {id_} {place}: length is {len(new) / len(en):.2f} of the English')
        else:
            done += new != old
            if number:
                ps[int(number) - 1] = new
                card[field] = '\n\n'.join(ps)
            else:
                card[field] = new
    if bad:
        print('\n'.join(bad))
        sys.exit('nothing saved')
    for path, d in decks.items():
        with open(path, 'w', encoding='utf-8') as f:
            f.write(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    print('OK', done, 'changes')


def proof():
    """The rewritten passages once more, as they are now, for a reader who has not seen the old ones."""
    if glob.glob(os.path.join(OUT, 'proof-*.txt')):
        sys.exit('the sheets are there already')
    done = {}
    for path in glob.glob(os.path.join(OUT, '*.json')):
        if re.fullmatch(r'\d+\.json', os.path.basename(path)):
            for lang, id_, place, _ in load(path):
                done.setdefault(id_.rsplit('-', 1)[0], {}).setdefault((id_, place), set()).add(lang)
    ideas = []
    for book in sorted(done):
        cards, tr = {c['id']: c for c in load(deck(book))}, {l: load(over(l, book))['cards'] for l in LANGS}
        last = ''
        for (id_, place), langs in sorted(done[book].items()):
            field, _, number = place.partition(' §')
            text = f'\n######## {id_}\n' if id_ != last else ''
            last = id_
            text += f'== {field}' + (f' §{number}' if number else '') + '\n'
            for l in ('en', *LANGS):
                if l == 'en' or l in langs:
                    t = english(cards[id_], field) if l == 'en' else tr[l][id_][field]
                    text += f'{l}: {parts(t)[int(number) - 1] if number else t}\n'
            ideas.append(text)
    sheets_ = ['']
    for text in ideas:
        if len(sheets_[-1]) > 190_000 and text.startswith('\n'):
            sheets_.append('')
        sheets_[-1] += text
    for n, text in enumerate(sheets_, 1):
        with open(os.path.join(OUT, f'proof-{n}.txt'), 'w', encoding='utf-8') as f:
            f.write(text.lstrip())
    print(len(ideas), 'passages,', len(sheets_), 'sheets')


def mend(paths, save):
    bad, decks, done = [], {}, 0
    for path in paths:
        for i, a in enumerate(load(path)):
            lang, id_, place, now, better = a[:5]
            field, _, number = place.partition(' §')
            book = over(lang, id_.rsplit('-', 1)[0])
            if book not in decks:
                decks[book] = load(book)
            card = decks[book]['cards'][id_]
            ps = parts(card[field])
            where = [int(number) - 1] if number else [k for k, p in enumerate(ps) if now in p]
            if len(where) != 1 or ps[where[0]].count(now) != 1:
                bad.append(f'{path} {i}: {lang} {id_} {place}: these words must be there exactly once: {now}')
                continue
            new = ps[where[0]].replace(now, better)
            if '"' in new or '  ' in new or '\n' in new or new != new.strip() or lang == 'es' and re.search('[«»]', new):
                bad.append(f'{path} {i}: {lang} {id_} {place}: wrong quotation marks or stray spaces')
            elif field == 'takeaway' and len(new.split()) > 25:
                bad.append(f'{path} {i}: {lang} {id_} {place}: over 25 words')
            else:
                ps[where[0]] = new
                card[field] = '\n\n'.join(ps)
                done += 1
    print('\n'.join(bad))
    if save:
        for book, d in decks.items():
            with open(book, 'w', encoding='utf-8') as f:
                f.write(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    print('saved' if save else 'OK' if not bad else 'NOT OK', done, 'fit,', len(bad), 'do not')


if __name__ == '__main__':
    if sys.argv[1:] == ['sheets']:
        sheets()
    elif len(sys.argv) == 3 and sys.argv[1] == 'apply':
        apply(sys.argv[2])
    elif sys.argv[1:] == ['proof']:
        proof()
    elif len(sys.argv) > 2 and sys.argv[1] == 'mend':
        mend([a for a in sys.argv[2:] if a != '--check'], '--check' not in sys.argv)
    else:
        sys.exit(__doc__)
