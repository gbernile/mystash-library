# Source texts

The full text behind each deck, so quotes can be checked without internet access.

- `<slug>.txt`: the source text in UTF-8. `<slug>` is the deck's file name in `decks/`. Works in several volumes use `<slug>-1.txt`, `<slug>-2.txt`.
- `<slug>.source.json`: `title`, `author`, `translator`, `deck`, `edition`, `sourceUrl`, `license`, `machineReadScan`, `retrievedAt` and the `sha256` of the text file.
- `reader/<slug>.json`: chapters and the place of each idea's passage, for reading the book in the app. Made by `python3 tools/build_reader.py [slug ...]`, never by hand. Run it when a deck is registered, or when a text or deck changes. It also sets `fullText` in `catalog.json`.

Texts from Standard Ebooks need the lines of each stanza kept together, with a blank line only between stanzas. If a text was made with a blank line after every line of verse, `python3 tools/join_verse.py <slug>` repairs it without touching a word. Run it before `build_reader.py`.

## Rules

- Commit a new deck and its source text together, using the edition the cards cite.
- Prefer Standard Ebooks. Its own contributions are CC0; keep the Uncopyright section.
- For Project Gutenberg, commit the plain-text file exactly as downloaded. Never remove its header or license. The files below are the exceptions: they hold only the approved part, with all Gutenberg wording removed.
  - `what-social-classes-owe-to-each-other.txt`: without a 1951 foreword.
  - `sayings-of-mencius.txt` and `shah-nameh-atkinson.txt`: only this work, from a larger anthology.
  - `native-life-south-africa.txt`: without a 1998 foreword and a modern introduction.
  - `anarchism-and-other-essays.txt`: without the biographical sketch by Hippolyte Havel (died 1950).
  - `indian-fairy-tales.txt` (from Standard Ebooks): without five tales by W. H. D. Rouse (died 1950) and Maive Stokes (died 1961).
  - `anatomy-of-melancholy.txt`: without the modern introduction to the Gutenberg edition.
  - `travels-marco-polo-1.txt` and `-2.txt`: without the 1920 volume of addenda, which quotes notes by A. C. Moule (died 1957).
  - `sweated-industry.txt`: without the introduction by A. G. Gardiner (died 1946).
  - `conquest-fear.txt`: without the introduction by Henry C. Link (died 1952).
  - `principia-newton.txt`: made from the web page, without the American introduction and the life of Newton.
- These misprints in the downloaded texts are corrected here and in the quotations, because other copies of the same translations have the right wording:
  - `meditations.txt`: "that which perishes is", "do that which is according" (no comma) and "the skill of art. Now".
  - `the-prince.txt`: "Thus it happens in affairs of state".
  - `aesops-fables.txt`: "his neck—a small bag in front", in The Two Bags.
  - `confessions-augustine.txt`: "a froward will", in Book VIII.
  - `theory-leisure-class.txt`: "leisure-class proprieties" and "the code of proprieties. These latter", in Chapter III, and "Whether it is the one", in Chapter VIII.
  - `as-a-man-thinketh.txt`: "vary so vastly" and "all heavenly environment", both without a stray comma.
  - `on-war.txt`: "has not seen War. Suppose", in Friction in War, and "Here, therefore, voids must occur", in Criticism.
- In January 2027 all the ideas were read again and one or more misprints were mended in the quotations and in the texts of these books. Most are confirmed by scans at the Internet Archive, and the rest are plain slips of scanning (a letter, a lost full stop or a stray comma): `anatomy-of-melancholy`, `art-of-money-getting`, `brief-account-destruction-indies`, `chemical-history-candle`, `counsels-and-maxims`, `decline-and-fall-roman-empire`, `discourse-on-method`, `dream-psychology`, `economic-sophisms`, `essays-montaigne`, `expression-of-emotions`, `fairy-land-of-science`, `faust-part-one`, `forms-of-water`, `fundamental-principles-morals`, `gospel-of-buddha`, `how-to-live-24-hours`, `human-machine-bennett`, `illusions`, `india-for-indians`, `india-through-ages`, `laws-of-thought`, `letters-to-his-son`, `leviathan`, `lombard-street`, `malay-archipelago-2`, `narrative-nancy-prince`, `natural-history-selborne`, `nicomachean-ethics`, `on-war`, `poetics`, `principle-of-population`, `principles-political-economy-taxation`, `principles-scientific-management`, `psychology-industrial-efficiency`, `quran-rodwell`, `shah-nameh-atkinson`, `short-fiction-o-henry`, `six-lectures-light`, `soul-of-the-indian`, `the-crowd`, `the-kural`, `the-kybalion`, `theory-leisure-class`, `unto-this-last`, `up-from-slavery`, `vindication-rights-of-woman`, `what-social-classes-owe-to-each-other`, `zhuangzi`. The exact words are in the history of each file.
- When a book's formulas are lost in the text, set `formulasGarbled` to `true` in its `.source.json`. The app then links to the original instead of showing the text (`laws-of-thought`, `history-of-mathematics-ball`, `principia-newton`, `alphabet-economic-science`).
- For scanned books, use the Internet Archive's text of the same edition and set `machineReadScan` to `true`. These files contain scanning errors, so don't show them to readers or copy quotes from them without checking the page image.
- Don't store modern reprints, introductions or notes that may still be in copyright.
