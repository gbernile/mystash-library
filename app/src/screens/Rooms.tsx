import type { StaticScreenProps } from '@react-navigation/native';

import { sign } from '../i18n/signs.ts';
import { Gallery } from '../components/Gallery';
import { TwoDoors } from '../components/TwoDoors';
import { Go, Stage } from '../components/ui';
import { asBook } from '../content/contributions';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import { useKept } from '../content/useKept';
import { useNav, type Routes } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { COLLECTION_WALL, CONTRIBUTIONS_WALL, ROOM_NAMES, roomLook } from '../rooms';
import { curly } from '../content/typography';
import { plural, t } from '../i18n';
import { useOpenBook } from '../today/openBook';
import { useBrought } from './ContributorScreens';
import { ideasRead } from './Lists';

export function RoomScreen({ route }: StaticScreenProps<Routes['Room']>) {
  const nav = useNav();
  const { rooms } = useLibrary();
  const { readPerBook } = useProgress();
  const open = useOpenBook();
  const { room } = route.params;
  const books = rooms.get(room) ?? [];
  return (
    <Stage>
      <Gallery
        id={room}
        wall={roomLook(room).wall as number}
        heading={t(room)}
        works={books.map((book) => {
          const read = readPerBook.get(book.id);
          return { key: book.id, book, section: book.section && t(book.section), title: book.shortTitle, line: `${book.author}. ${ideasRead(read, book.cardCount)}` };
        })}
        onOpen={(work) => open(work.book.id)}
        footer={
          <>
            <Go quiet label={t('Floor plan')} onPress={() => nav.navigate('Plan', undefined, { pop: true })} />
            <Go quiet label={plural(books.length, 'All {n} books', 'All {n} books')} onPress={() => nav.navigate('Works', { room })} />
          </>
        }
      />
    </Stage>
  );
}

/** Behind the "Topic Rooms" door: one wall for each room, in that room's own colours. */
export function TopicsScreen() {
  const nav = useNav();
  const { rooms } = useLibrary();
  const { readPerBook } = useProgress();
  const works = ROOM_NAMES.flatMap((room) => {
    const books = rooms.get(room) ?? [];
    const seen = books.filter((b) => readPerBook.get(b.id)).length;
    // Each room is announced by the next book to open in it
    const book = books.find((b) => !readPerBook.get(b.id)) ?? books[0];
    return book ? [{ key: room, book, title: t(room), line: seen ? plural(books.length, '{seen} of {n} books seen', '{seen} of {n} books seen', { seen }) : plural(books.length, '{n} books', '{n} books'), wall: roomLook(room).wall as number }] : [];
  });
  return (
    <Stage>
      <Gallery
        id="topics"
        wall={COLLECTION_WALL}
        heading={t('Topic Rooms')}
        works={works}
        onOpen={(work) => nav.navigate('Room', { room: work.key })}
        footer={(facing) => (
          <>
            <Go quiet label={t('Floor plan')} onPress={() => nav.navigate('Plan', undefined, { pop: true })} />
            {facing && <Go label={t('Go into {room}', { room: facing.title })} onPress={() => nav.navigate('Room', { room: facing.key })} />}
          </>
        )}
      />
    </Stage>
  );
}

/** The way into the visitor's own two rooms. */
export function CollectionScreen() {
  const nav = useNav();
  const { features } = useLibrary();
  const { kept } = useProgress();
  const brought = useBrought().length;
  return (
    <TwoDoors
      picture={sign('private-collection')}
      description={t('Private collection: two doorways. Through one, a painting that has just arrived stands on an easel. Through the other, chosen paintings hang on a green wall')}
      doors={[
        features.contributors && {
          label: t('What you bring…'),
          line: brought ? plural(brought, '{n} contribution to the museum', '{n} contributions to the museum') : t('Your contributions to the museum. Nothing here yet.'),
          side: 'left',
          open: () => nav.navigate('Bring'),
        },
        {
          label: t('What you take…'),
          line: kept.length ? plural(kept.length, '{n} idea you’ve kept', '{n} ideas you’ve kept') : t('The ideas you keep. Nothing here yet.'),
          side: 'right',
          open: () => nav.navigate('Take'),
        },
      ]}
    />
  );
}

/** The ideas this visitor kept. */
export function TakeScreen() {
  const nav = useNav();
  const { byId } = useLibrary();
  const works = useKept().flatMap(({ id, headline }) => {
    const book = byId.get(bookIdOf(id));
    return book ? [{ key: id, book, title: curly(headline), line: `${book.author}, ${book.shortTitle}` }] : [];
  });
  return (
    <Stage>
      <Gallery
        id="take"
        wall={COLLECTION_WALL}
        heading={t('What you take…')}
        note={works.length ? plural(works.length, '{n} idea you’ve kept', '{n} ideas you’ve kept') : undefined}
        works={works}
        onOpen={(work) => nav.navigate('Idea', { id: work.key, walk: 'kept' })}
        empty={{ title: t('These walls are waiting'), line: t('Open an idea and tap the bookmark to hang it here.') }}
        footer={<Go quiet label={t('Floor plan')} onPress={() => nav.navigate('Plan', undefined, { pop: true })} />}
      />
    </Stage>
  );
}

/** What this visitor brought to the museum, whether or not the museum ever shows it. */
export function BringScreen() {
  const nav = useNav();
  const { byId, rooms, visitorIdeas } = useLibrary();
  const works = useBrought().flatMap(({ item, line }) => {
    const hung = visitorIdeas.find(({ ref }) => ref === item.ref);
    // Until it has a painting of its own, it borrows one: from the idea's book, or from its room
    const room = rooms.get(item.idea?.room ?? '') ?? [];
    const book = hung ? asBook(hung) : ((item.offer && byId.get(bookIdOf(item.offer.card))) ?? room.find(({ author }) => author === item.idea?.author) ?? room[0] ?? [...byId.values()][0]);
    return book ? [{ key: item.ref, book, title: item.headline, line }] : [];
  });
  return (
    <Stage>
      <Gallery
        id="bring"
        wall={CONTRIBUTIONS_WALL}
        heading={t('What you bring…')}
        note={works.length ? t('Yours, whether or not the museum shows it') : undefined}
        works={works}
        onOpen={(work) => nav.navigate('Brought', { ref: work.key })}
        empty={{ title: t('These walls are waiting'), line: t('What you contribute to the museum hangs here first, and only you see it.') }}
        footer={
          <>
            <Go quiet label={t('Floor plan')} onPress={() => nav.navigate('Plan', undefined, { pop: true })} />
            <Go label={t('Contribute')} onPress={() => nav.navigate('Contribute')} />
          </>
        }
      />
    </Stage>
  );
}
