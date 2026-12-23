"""Checks that catalog.json, talks.json, contributions.json, decks/, art/ and books/reader/ fit together, before a change reaches readers.
The website, the phone apps and the plugin all read these files from `main`, so a mistake here is public at once.

Run: python3 tools/check_library.py          (exits with 1 when something is wrong)

Problems stop the check. Notes are printed and don't: they are things worth a look that readers can live with.
"""
import hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
RAW = 'https://raw.githubusercontent.com/gbernile/mystash-library/main/decks/'
TEXTS = ['headline', 'insight', 'takeaway', 'sourceQuote', 'sourceCitation', 'deepDive', 'bridgePrompt']
NEEDED = ['id', 'book', 'author', 'category', *TEXTS, 'keywords']
EDITIONS = ('Project Gutenberg', 'Standard Ebooks', 'Public domain')
# Left-overs of a web page or a badly decoded file
STRAY = re.compile(r'<[a-z/][^>]*>|&[a-z]+;|\\n|\*\*|\ufffd|â€')

problems, notes = [], []


def read(path):
    with open(ROOT + path, encoding='utf-8') as file:
        return json.load(file)


def check_card(card, i, book, seen):
    cid = card.get('id') if isinstance(card, dict) else None
    where = cid or f"{book['id']} card {i + 1}"
    wrong = lambda what: problems.append(f'{where}: {what}')
    if not isinstance(card, dict):
        return wrong('is not a card')
    for key in NEEDED:
        if card.get(key) in ('', None, []):
            wrong(f'has no {key}')
    for key in TEXTS:
        text = card.get(key)
        if text is None:
            continue
        if not isinstance(text, str):
            wrong(f'{key} is not text')
        elif text != text.strip() or STRAY.search(text):
            wrong(f'{key} has stray spaces or markup')
    if not isinstance(cid, str) or not re.fullmatch(re.escape(book['id']) + r'-\d{3}', cid):
        wrong(f"its ID should be {book['id']}-NNN")
    elif int(cid[-3:]) != i + 1:
        wrong(f'is card {i + 1} of its deck, so its number is out of order')
    if cid in seen:
        wrong('has the ID of another card')
    seen.add(cid)
    if card.get('book') != book['title'] or card.get('author') != book['author']:
        wrong('names another title or author than catalog.json does')
    if card.get('category') != book['category']:
        notes.append(f"{where}: category is {card.get('category')}, its book's is {book['category']} (the app uses the book's)")
    if not isinstance(card.get('echoEnabled'), bool):
        wrong('echoEnabled must be true or false')
    keywords = card.get('keywords')
    if not isinstance(keywords, list) or any(not isinstance(k, str) or k != k.lower() or len(k.split()) > 3 for k in keywords):
        wrong('keywords must be lowercase words or phrases of up to three words')
    if 'sourceUrl' in card and not str(card['sourceUrl']).startswith('https://'):
        wrong('sourceUrl must start with https://')
    quiz = card.get('quiz')
    if quiz is not None:
        options = quiz.get('options') if isinstance(quiz, dict) else None
        fine = (
            isinstance(options, list) and len(options) == 3 and all(isinstance(o, str) and o.strip() for o in options)
            and len(set(options)) == 3 and isinstance(quiz.get('question'), str) and quiz['question'].strip()
            and type(quiz.get('answerIndex')) is int and 0 <= quiz['answerIndex'] < 3
        )
        if not fine:
            wrong('quiz needs a question, three different options and an answerIndex of 0, 1 or 2')


def check_reader(book, deck_ids):
    """The whole book, for books the app can open: its text must fit its list of chapters."""
    path = f"books/reader/{book['id']}.json"
    wrong = lambda what: problems.append(f"{book['id']}: {what} (run tools/build_reader.py {book['id']})")
    if not os.path.exists(ROOT + path):
        return wrong('fullText is set but books/reader/ has no file for it')
    index = read(path)
    lines = 0
    for name in index['files']:
        if not os.path.exists(ROOT + 'books/' + name):
            return wrong(f'books/{name} is missing')
        with open(ROOT + 'books/' + name, encoding='utf-8', newline='') as file:
            # Counted as the app counts them
            lines += len(re.split(r'\r?\n', file.read().removeprefix('\ufeff')))
    if lines != index['lines']:
        wrong(f"its text has {lines} lines, its list of chapters expects {index['lines']}")
    if not index['chapters'] or any(a[0] >= b[0] for a, b in zip(index['chapters'], index['chapters'][1:])):
        wrong('its chapters are missing or out of order')
    if index.get('edition') not in EDITIONS or not str(index.get('sourceUrl', '')).startswith('https://'):
        wrong('its edition or sourceUrl is wrong')
    if any(not 0 <= line < index['lines'] for line in index['places'].values()):
        wrong('a passage lies outside the text')
    unknown = set(index['places']) - deck_ids
    if unknown:
        wrong(f'it places {len(unknown)} ideas that are not in the deck')
    missing = deck_ids - set(index['places'])
    if missing:
        notes.append(f"{book['id']}: {len(missing)} ideas have no passage in the book")


def check_talks(books):
    """The lecture hall: one talk for every book, and never the same talk twice."""
    talks = read('talks.json').get('talks', {})
    counts = {book.get('id'): book.get('cardCount') for book in books}
    seen = {}
    for bid in counts:
        if bid not in talks:
            problems.append(f'{bid}: has no talk in talks.json (one for each book)')
    for bid, talk in talks.items():
        wrong = lambda what: problems.append(f'talks.json, {bid}: {what}')
        if bid not in counts:
            wrong('no such book in catalog.json')
            continue
        ted, youtube = talk.get('ted'), talk.get('youtube')
        if bool(ted) == bool(youtube) or not re.fullmatch(r'[a-z0-9_]+' if ted else r'[\w-]{11}', ted or youtube or ''):
            wrong('needs either the name of a TED talk or the 11 characters of a YouTube video')
        where = seen.setdefault(ted or youtube, bid)
        if where != bid:
            wrong(f'is the same talk as for {where}')
        for key in ('title', 'channel', 'why'):
            text = talk.get(key)
            if not isinstance(text, str) or not text.strip() or text != text.strip() or STRAY.search(text) or '"' in text or "'" in text:
                wrong(f'{key} is missing, or has stray spaces, markup or straight quotation marks')
        if type(talk.get('idea')) is not int or not 1 <= talk['idea'] <= (counts[bid] or 0):
            wrong('idea should be the number of one of the book\'s ideas')
    return len(talks)


def check_debates(card_ids, rooms):
    """The recorded debates: one for each question, tied to ideas that are here, and one debate at most for each idea."""
    file = read('talks.json')
    debates = file.get('debates', {})
    films = {talk.get('youtube') or talk.get('ted'): f'the talk for {bid}' for bid, talk in file.get('talks', {}).items()}
    taken = {}
    for did, debate in debates.items():
        wrong = lambda what: problems.append(f'talks.json, debate {did}: {what}')
        if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', did):
            wrong('its name should be lowercase words joined by hyphens')
        youtube = debate.get('youtube') or ''
        if not re.fullmatch(r'[\w-]{11}', youtube):
            wrong('needs the 11 characters of a YouTube video')
        elif films.setdefault(youtube, did) != did:
            wrong(f'is the same film as {films[youtube]}')
        for key in ('question', 'title', 'channel', 'why') + (('speakers',) if 'speakers' in debate else ()):
            text = debate.get(key)
            if not isinstance(text, str) or not text.strip() or text != text.strip() or STRAY.search(text) or '"' in text or "'" in text:
                wrong(f'{key} is missing, or has stray spaces, markup or straight quotation marks')
        if debate.get('room') not in rooms:
            wrong('room should be one of the topics')
        if not debate.get('ideas'):
            wrong('argues about no idea')
        for idea in debate.get('ideas') or []:
            if idea not in card_ids:
                wrong(f'{idea} is not a registered idea')
            if taken.setdefault(idea, did) != did:
                wrong(f'{idea} already has the debate {taken[idea]}')
    return len(debates)


def check_contributions(book_ids, rooms, cards):
    """The visitors' wall: every idea is a whole card with a picture and a name for its plaque. And visitors' news stories, each for an idea in `cards`."""
    file = read('contributions.json')
    ideas = file.get('ideas', [])
    art = read('art/art.json').get('works', {})
    seen = set()
    for i, idea in enumerate(ideas):
        vid = idea.get('id') or f'number {i + 1}'
        wrong = lambda what: problems.append(f'contributions.json, {vid}: {what}')
        if not re.fullmatch(r'visitor-\d{3,}', vid) or vid in seen:
            wrong('its id should be visitor- and a number of its own')
        seen.add(vid)
        if not re.fullmatch(r'[a-z0-9]{16,40}', idea.get('ref') or ''):
            wrong('ref should be the code the idea came with')
        if 'key' in idea:
            wrong('key is the author\'s secret and must not be here')
        for key in ('headline', 'insight', 'takeaway', 'author', 'work', 'quote', 'citation', 'today', 'name'):
            text = idea.get(key)
            if not isinstance(text, str) or not text.strip() or text != text.strip() or STRAY.search(text) or '"' in text or "'" in text:
                wrong(f'{key} is missing, or has stray spaces, markup or straight quotation marks')
        if idea.get('room') not in rooms:
            wrong('room should be one of the topics')
        if 'book' in idea and idea['book'] not in book_ids:
            wrong(f'{idea["book"]} is not a registered book')
        if vid not in art or not all(os.path.exists(f'{ROOT}art/{vid}{size}.jpg') for size in ('', '-s')):
            wrong('has no picture in art/ (tools/build_art.py)')
        if not str(idea.get('link')).startswith('https://'):
            wrong('link should be the page where the quotation can be read')
        quiz = idea.get('quiz') or {}
        if len(quiz.get('options', [])) != 3 or quiz.get('answerIndex') not in (0, 1, 2) or not quiz.get('question'):
            wrong('quiz needs a question, three options and an answerIndex')
    for story in file.get('stories', []):
        wrong = lambda what: problems.append(f'contributions.json, story for {story.get("card")}: {what}')
        if 'key' in story or not re.fullmatch(r'[a-z0-9]{16,40}', story.get('ref') or ''):
            wrong('ref should be the code the story came with, and key must not be here')
        if story.get('card') not in cards:
            wrong('no such idea, or its window is closed to news (echoEnabled)')
        if not str(story.get('url')).startswith('https://') or not re.fullmatch(r'\d{4}-\d\d-\d\d', story.get('day') or ''):
            wrong('url should start with https:// and day be like 2026-12-23')
        if not all(story.get(key) for key in ('title', 'source', 'name')):
            wrong('title, source and name are needed')
    return len(ideas)


def house_style(decks):
    """How far the registered ideas are from the house style in ROADMAP.md. A count to watch, never a failure."""
    OWN = ('headline', 'insight', 'takeaway', 'deepDive', 'bridgePrompt')
    quizzes = longest = stops = cards = straight = one_paragraph = 0
    for deck in decks:
        for card in deck:
            if not isinstance(card, dict):
                continue
            cards += 1
            if any('\'' in card[key] or '"' in card[key] for key in OWN if isinstance(card.get(key), str)):
                straight += 1
            if isinstance(card.get('deepDive'), str) and '\n' not in card['deepDive'].strip():
                one_paragraph += 1
            quiz = card.get('quiz')
            if not isinstance(quiz, dict):
                continue
            options, answer = quiz.get('options'), quiz.get('answerIndex')
            if not isinstance(options, list) or not all(isinstance(o, str) for o in options) or answer not in range(len(options)):
                continue
            quizzes += 1
            if all(len(options[answer]) > len(o) for i, o in enumerate(options) if i != answer):
                longest += 1
            if any(o.rstrip().endswith('.') for o in options):
                stops += 1
    if not cards or not quizzes:
        return 'House style: nothing to measure'
    share = lambda n, of: f'{round(100 * n / of)}%'
    return ('House style (rules in ROADMAP.md): the right quiz answer is the longest option in '
            f'{share(longest, quizzes)} of questions (a third would be chance), {share(stops, quizzes)} of questions have options that end in a full stop, '
            f'{share(straight, cards)} of ideas use straight quotation marks in the museum\'s own words, '
            f'{share(one_paragraph, cards)} have "Go deeper" as one paragraph')


def main():
    catalog = read('catalog.json')
    books = catalog.get('books')
    if not isinstance(books, list) or not books:
        sys.exit('catalog.json has no books')
    art = read('art/art.json').get('works', {})
    sections = catalog.get('sections') or {}
    seen_books, seen_cards = set(), set()
    decks = []

    for book in books:
        bid = book.get('id')
        wrong = lambda what: problems.append(f'{bid}: {what}')
        for key in ('id', 'title', 'author', 'category', 'cardCount', 'deckUrl'):
            if not book.get(key):
                wrong(f'catalog.json gives it no {key}')
        if not bid or not book.get('title') or not book.get('author'):
            continue
        if bid in seen_books:
            wrong('is in catalog.json twice')
        seen_books.add(bid)
        if book.get('deckUrl') != f'{RAW}{bid}.json':
            wrong('deckUrl should be its file in decks/ on main')
        if not str(book.get('bookUrl', '')).startswith('https://'):
            wrong('bookUrl must start with https://')
        if book.get('category') in sections and book.get('section') not in sections[book['category']]:
            wrong(f"section {book.get('section')!r} is not a part of {book['category']}")
        if bid not in art or not all(os.path.exists(f'{ROOT}art/{bid}{size}.jpg') for size in ('', '-s')):
            wrong('has no picture in art/ (tools/build_art.py)')

        path = f'decks/{bid}.json'
        if not os.path.exists(ROOT + path):
            wrong('has no deck')
            continue
        with open(ROOT + path, 'rb') as file:
            raw = file.read()
        try:
            deck = json.loads(raw)
        except ValueError as error:
            wrong(f'its deck is not valid JSON ({error})')
            continue
        if not isinstance(deck, list):
            wrong('its deck is not a list of cards')
            continue
        if hashlib.sha256(raw).hexdigest()[:8] != book.get('deckVersion'):
            wrong('its deck changed since deckVersion was set, so phones would keep the old one (run npm run snapshot in app/)')
        if len(deck) != book.get('cardCount'):
            wrong(f"its deck has {len(deck)} cards, catalog.json says {book.get('cardCount')}")
        for i, card in enumerate(deck):
            check_card(card, i, book, seen_cards)
        decks.append(deck)
        if book.get('fullText'):
            check_reader(book, {card.get('id') for card in deck if isinstance(card, dict)})

    # Decks that wait to be registered are packed into the phone app too, so they must at least be readable
    waiting = 0
    for name in sorted(os.listdir(ROOT + 'decks')):
        if not name.endswith('.json') or name[:-5] in seen_books:
            continue
        waiting += 1
        try:
            if not isinstance(read('decks/' + name), list):
                problems.append(f'decks/{name}: is not a list of cards')
        except ValueError as error:
            problems.append(f'decks/{name}: is not valid JSON ({error})')

    talks = check_talks(books)
    debates = check_debates(seen_cards, {book.get('category') for book in books})
    visitors = check_contributions({book.get('id') for book in books}, {book.get('category') for book in books},
                                   {card.get('id') for deck in decks for card in deck if isinstance(card, dict) and card.get('echoEnabled') is True})
    for note in notes:
        print('Note:', note)
    print(house_style(decks))
    for problem in problems:
        print('PROBLEM:', problem)
    print(f'{len(seen_books)} books and {len(seen_cards)} ideas checked, {talks} talks, {debates} debates, {visitors} ideas by visitors, {waiting} decks waiting to be registered: {len(problems)} problems, {len(notes)} notes')
    sys.exit(1 if problems else 0)


if __name__ == '__main__':
    main()
