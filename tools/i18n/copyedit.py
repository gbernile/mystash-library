"""Copy-editing a finished translation with small corrections instead of rewriting whole files.

  python3 tools/i18n/copyedit.py show <lang> <book>    writes one text file: every idea, English beside translation
  python3 tools/i18n/copyedit.py apply <lang> <book>   makes the corrections, checks the book, and saves it in decks/<lang>/

Corrections go in fixes.json beside the text file: [[idea id, field, words now, words wanted], ...]. Options are option1, option2, option3.
`apply` always starts from the translation as it was at `show`, so fix fixes.json and run it again until it prints OK."""
import json, sys
from pathlib import Path
import work

ORDER = ['headline', 'insight', 'takeaway', 'bridgePrompt', 'sourceQuote', 'sourceCitation', 'deepDive', 'question']


def show(lang, book):
    work.unpack(lang, book)
    folder = work.WORK / lang / book
    source = (work.ROOT / 'decks' / lang / f'{book}.json').read_text()
    (folder / 'before.txt').write_text(source)
    done, lines = json.loads(source), []
    lines.append(f"TITLE {done['title']} — {done['author']}")
    for c in work.deck(book):
        t = done['cards'][c['id']]
        lines.append(f"\n===== {c['id']}")
        for f in ORDER:
            if f in t:
                lines += [f"[{f}]", f"EN {c['quiz']['question'] if f == 'question' else c[f]}", f"{lang.upper()} {t[f]}"]
        for i, (a, b) in enumerate(zip(c['quiz']['options'], t['options'])):
            mark = ' (right answer)' if i == c['quiz']['answerIndex'] else ''
            lines += [f"[option{i + 1}]{mark}", f"EN {a}", f"{lang.upper()} {b}"]
    (folder / 'book.txt').write_text('\n'.join(lines) + '\n')
    print(f"Read {folder}/book.txt ({len(lines)} lines) and write {folder}/fixes.json")


def apply(lang, book):
    folder = work.WORK / lang / book
    done, errors = json.loads((folder / 'before.txt').read_text()), []
    fixes = json.loads((folder / 'fixes.json').read_text())
    for card, field, old, new in fixes:
        t = done['cards'].get(card)
        spot = (t['options'], int(field[-1]) - 1) if t and field.startswith('option') else (t, field)
        text = spot[0][spot[1]] if t and (field.startswith('option') or field in t) else None
        if text is None:
            errors.append(f'{card}.{field}: no such idea or field')
        elif text.count(old) != 1:
            errors.append(f'{card}.{field}: the words "{old[:60]}" stand there {text.count(old)} times; they must stand there exactly once')
        else:
            spot[0][spot[1]] = text.replace(old, new)
    if errors:
        sys.exit('\n'.join(errors))
    ideas = list(done['cards'].items())
    for n, i in enumerate(range(0, len(ideas), work.PER_FILE), 1):
        part = [{'id': k, **v} for k, v in ideas[i:i + work.PER_FILE]]
        (folder / f'{lang}-{n}.json').write_text(json.dumps(part, ensure_ascii=False, indent=1))
    work.finish(lang, book, 'reviewed')
    print(f'{len(fixes)} corrections')


if __name__ == '__main__':
    {'show': show, 'apply': apply}[sys.argv[1]](*sys.argv[2:])
