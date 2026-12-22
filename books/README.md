# Source texts

The full text behind each deck, so quotes can be checked without internet access.

- `<slug>.txt`: the source text in UTF-8. `<slug>` is the deck's file name in `decks/`. Works in several volumes use `<slug>-1.txt`, `<slug>-2.txt`.
- `<slug>.source.json`: `title`, `author`, `translator`, `deck`, `edition`, `sourceUrl`, `license`, `machineReadScan`, `retrievedAt` and the `sha256` of the text file.
- `reader/<slug>.json`: chapters and the place of each idea's passage, for reading the book in the app. Made by `python3 tools/build_reader.py [slug ...]`, never by hand. Run it when a deck is registered, or when a text or deck changes. It also sets `fullText` in `catalog.json`.

## Rules

- Commit a new deck and its source text together, using the edition the cards cite.
- Prefer Standard Ebooks. Its own contributions are CC0; keep the Uncopyright section.
- For Project Gutenberg, commit the plain-text file exactly as downloaded. Never remove its header or license. One exception: `what-social-classes-owe-to-each-other.txt` holds only Sumner's own 1883 text, because the Gutenberg file also contains a 1951 foreword. All Gutenberg wording was removed from it.
- For scanned books, use the Internet Archive's text of the same edition and set `machineReadScan` to `true`. These files contain scanning errors, so don't show them to readers or copy quotes from them without checking the page image.
- Don't store modern reprints, introductions or notes that may still be in copyright.
