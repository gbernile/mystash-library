#!/usr/bin/env python3
"""status.py <lang>: which books still need a translation, and which a review. Prints two lines of book ids."""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
lang = sys.argv[1]
todo, review = [], []
for b in json.loads((ROOT / 'catalog.json').read_text())['books']:
    f = ROOT / 'decks' / lang / f"{b['id']}.json"
    if not f.exists():
        todo.append(b['id'])
    elif not json.loads(f.read_text()).get('reviewed'):
        review.append(b['id'])
print('TRANSLATE', len(todo), ' '.join(todo))
print('REVIEW', len(review), ' '.join(review))
