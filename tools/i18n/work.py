#!/usr/bin/env python3
"""Translating a book's ideas, in two steps.

  work.py prepare <lang> <book>   cuts decks/<book>.json into small files to translate, in /tmp/i18n/<lang>/<book>/
  work.py unpack  <lang> <book>   for a review: the same small files, with the existing translation beside them
  work.py finish  <lang> <book> [reviewed]   joins the translated files, checks them, and writes decks/<lang>/<book>.json

A translated file holds only the words a visitor reads, by idea id. Everything else (links, the right answer,
whether the idea may meet the news) is read from the English file, so the two can never disagree.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORK = Path('/tmp/i18n')
PER_FILE = 6
TEXT = ['headline', 'insight', 'takeaway', 'sourceQuote', 'sourceCitation', 'deepDive', 'bridgePrompt']
LONG = ['insight', 'deepDive', 'sourceQuote']

# Books first written in the language: their quotations wait for the author's own words, and are not translated back.
ORIGINALS = {
    'it': ['the-prince', 'discourses-on-livy', 'divine-comedy', 'decameron', 'book-of-courtier'],
    'es': ['don-quixote', 'brief-account-destruction-indies', 'emancipation-south-america', 'noli-me-tangere', 'life-teresa-avila'],
    'ru': ['a-confession', 'war-and-peace'],
    'fr': ['democracy-in-america', 'economic-sophisms', 'what-is-property', 'discourse-on-method', 'science-and-hypothesis',
           'essays-montaigne', 'harmonies-political-economy', 'candide', 'radio-active-substances', 'the-crowd',
           'laughter-bergson', 'reflections-moral-maxims', 'life-fly', 'conquest-of-bread'],
    'de': ['capital-volume-1', 'communist-manifesto', 'on-war', 'condition-working-class', 'dream-psychology', 'happiness-hilty',
           'critique-pure-reason', 'thus-spake-zarathustra', 'wisdom-of-life-schopenhauer', 'fundamental-principles-morals',
           'beyond-good-and-evil', 'faust-part-one', 'popular-lectures-scientific-subjec', 'roscher-political-economy',
           'socialism-utopian-scientific', 'art-of-controversy', 'counsels-and-maxims'],
}
ENGLISH = re.compile(r'\b(the|and|which|with|that|from|their|this)\b', re.I)


def deck(book):
    cards = json.loads((ROOT / 'decks' / f'{book}.json').read_text())
    return cards['cards'] if isinstance(cards, dict) else cards


def fields(lang, book):
    own = any(book.startswith(b) or b.startswith(book) for b in ORIGINALS.get(lang, []))
    return [f for f in TEXT if not (own and f == 'sourceQuote')]


def prepare(lang, book):
    cards, keep = deck(book), fields(lang, book)
    out = WORK / lang / book
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob('*.json'):
        old.unlink()
    entry = next(b for b in json.loads((ROOT / 'catalog.json').read_text())['books'] if b['id'] == book)
    (out / 'en-0.json').write_text(json.dumps({'title': entry['title'], 'author': entry['author']}, ensure_ascii=False, indent=1))
    n = 0
    for i in range(0, len(cards), PER_FILE):
        n += 1
        part = [{'id': c['id'], **{f: c[f] for f in keep}, 'question': c['quiz']['question'], 'options': c['quiz']['options']}
                for c in cards[i:i + PER_FILE]]
        (out / f'en-{n}.json').write_text(json.dumps(part, ensure_ascii=False, indent=1))
    print(f'{out}: en-0.json (title and author) and en-1.json to en-{n}.json, {len(cards)} ideas. Write {lang}-0.json to {lang}-{n}.json beside them.')


def unpack(lang, book):
    """For a reviewer: the English and the translation side by side again, from the file already in decks/<lang>/."""
    prepare(lang, book)
    done = json.loads((ROOT / 'decks' / lang / f'{book}.json').read_text())
    out, cards = WORK / lang / book, deck(book)
    (out / f'{lang}-0.json').write_text(json.dumps({'title': done['title'], 'author': done['author']}, ensure_ascii=False, indent=1))
    for n, i in enumerate(range(0, len(cards), PER_FILE), 1):
        part = [{'id': c['id'], **done['cards'][c['id']]} for c in cards[i:i + PER_FILE]]
        (out / f'{lang}-{n}.json').write_text(json.dumps(part, ensure_ascii=False, indent=1))
    print(f'The translation is unpacked beside the English, as {lang}-0.json to {lang}-{n}.json.')


def tidy(text):
    return text.replace("'", '’').replace('\u00a0', ' ').strip()


def finish(lang, book, reviewed=''):
    cards, keep = deck(book), fields(lang, book)
    folder, errors, done = WORK / lang / book, [], {}
    try:
        head = json.loads((folder / f'{lang}-0.json').read_text())
        title, author = tidy(head['title']), tidy(head['author'])
    except Exception as e:
        sys.exit(f'{lang}-0.json: {e}')
    for f in sorted(folder.glob(f'{lang}-[1-9]*.json')):
        try:
            for c in json.loads(f.read_text()):
                done[c['id']] = c
        except Exception as e:
            errors.append(f'{f.name}: not valid JSON ({e})')
    finished = ROOT / 'decks' / lang / f'{book}.json'
    kept = json.loads(finished.read_text())['cards'] if finished.exists() else {}  # the quotations added by hand to books first written in this language
    result, longest = {}, 0
    for c in cards:
        t, where = done.get(c['id']), c['id']
        if not t:
            errors.append(f'{where}: missing')
            continue
        new = {}
        for f in keep + ['question']:
            src = c[f] if f != 'question' else c['quiz']['question']
            v = t.get(f)
            if not isinstance(v, str) or not v.strip():
                errors.append(f'{where}.{f}: missing')
                continue
            v = tidy(v)
            if '"' in v:
                errors.append(f'{where}.{f}: straight quotation mark; use “ ” or « »')
            if '--' in v:
                errors.append(f'{where}.{f}: "--"; use —')
            if f in LONG or f == 'takeaway':
                ratio = len(v) / len(src)
                if not 0.6 <= ratio <= 1.9:
                    errors.append(f'{where}.{f}: length is {ratio:.2f} of the English; something was cut or added')
                if v == src:
                    errors.append(f'{where}.{f}: still English')
                if lang == 'ru':
                    if sum('\u0400' <= ch <= '\u04ff' for ch in v) < 0.6 * sum(ch.isalpha() for ch in v):
                        errors.append(f'{where}.{f}: mostly not Cyrillic')
                elif len(ENGLISH.findall(v)) > max(3, len(v.split()) // 25):
                    errors.append(f'{where}.{f}: English words left in')
            if f == 'deepDive' and v.count('\n\n') != src.count('\n\n'):
                errors.append(f'{where}.deepDive: {v.count(chr(10) * 2) + 1} paragraphs, English has {src.count(chr(10) * 2) + 1}')
            if f == 'sourceCitation':
                lost = [n for n in re.findall(r'\d+', src) if n not in re.findall(r'\d+', v)]
                if lost:
                    errors.append(f'{where}.sourceCitation: numbers lost: {", ".join(lost)}')
            new[f] = v
        options = t.get('options')
        if not isinstance(options, list) or len(options) != len(c['quiz']['options']) or not all(isinstance(o, str) and o.strip() for o in options):
            errors.append(f'{where}.options: need {len(c["quiz"]["options"])} options')
        else:
            options = [tidy(o) for o in options]
            if any(o.endswith('.') for o in options):
                errors.append(f'{where}.options: no full stop at the end of an option')
            if len(set(options)) != len(options):
                errors.append(f'{where}.options: two options are the same')
            right = len(options[c['quiz']['answerIndex']])
            others = max(len(o) for i, o in enumerate(options) if i != c['quiz']['answerIndex'])
            if right > others:
                longest += 1
            if right > 1.3 * others or right < 0.6 * others:
                errors.append(f'{where}.options: the right answer (option {c["quiz"]["answerIndex"] + 1}) stands out by its length; reword so all three are of similar length')
            new['options'] = options
        new.update({f: v for f, v in kept.get(c['id'], {}).items() if f not in new and f in ('sourceQuote', 'ownQuote', 'ownCitation')})
        result[c['id']] = new
    for extra in set(done) - {c['id'] for c in cards}:
        errors.append(f'{extra}: no such idea')
    if longest > 0.45 * len(cards) + 1:
        errors.append(f'the right answer is the longest option in {longest} of {len(cards)} questions; it should be about a third. Lengthen wrong options or shorten right ones.')
    if errors:
        print(f'{len(errors)} problems:')
        print('\n'.join(errors[:60]))
        sys.exit(1)
    out = ROOT / 'decks' / lang / f'{book}.json'
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps({'language': lang, 'book': book, 'title': title, 'author': author, 'reviewed': reviewed == 'reviewed', 'cards': result}, ensure_ascii=False, indent=1) + '\n')
    print(f'OK {lang}/{book}: {len(result)} ideas')


if __name__ == '__main__':
    {'prepare': prepare, 'finish': finish, 'unpack': unpack}[sys.argv[1]](*sys.argv[2:])
