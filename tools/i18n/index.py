#!/usr/bin/env python3
"""Writes decks/<lang>/index.json: the translated title and author of every book that has a translation, for lists and shelves."""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for lang in sys.argv[1:]:
    folder, books = ROOT / 'decks' / lang, {}
    for f in sorted(folder.glob('*.json')):
        if f.name != 'index.json':
            d = json.loads(f.read_text())
            books[d['book']] = {'title': d['title'], 'author': d['author']}
    (folder / 'index.json').write_text(json.dumps({'language': lang, 'books': books}, ensure_ascii=False, indent=1) + '\n')
    print(lang, len(books), 'books')
