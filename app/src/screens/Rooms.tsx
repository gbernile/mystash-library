import type { StaticScreenProps } from '@react-navigation/native';

import { Gallery } from '../components/Gallery';
import { Go, Stage } from '../components/ui';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import { useNav, type Routes } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { COLLECTION_WALL, ROOM_NAMES, roomLook } from '../rooms';
import { curly } from '../content/typography';
import { useOpenBook } from '../today/openBook';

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
        heading={room}
        works={books.map((book) => {
          const read = readPerBook.get(book.id);
          return { key: book.id, book, section: book.section, title: book.shortTitle, line: `${book.author}. ${read ? `${read} of ${book.cardCount} ideas read` : `${book.cardCount} ideas`}` };
        })}
        onOpen={(work) => open(work.book.id)}
        footer={
          <>
            <Go quiet label="Floor plan" onPress={() => nav.navigate('Plan', undefined, { pop: true })} />
            <Go quiet label={`All ${books.length} books`} onPress={() => nav.navigate('Works', { room })} />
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
    return book ? [{ key: room, book, title: room, line: seen ? `${seen} of ${books.length} books seen` : `${books.length} books`, wall: roomLook(room).wall as number }] : [];
  });
  return (
    <Stage>
      <Gallery
        id="topics"
        wall={COLLECTION_WALL}
        heading="Topic Rooms"
        works={works}
        onOpen={(work) => nav.navigate('Room', { room: work.key })}
        footer={(facing) => (
          <>
            <Go quiet label="Floor plan" onPress={() => nav.navigate('Plan', undefined, { pop: true })} />
            {facing && <Go label={`Go into ${facing.title}`} onPress={() => nav.navigate('Room', { room: facing.key })} />}
          </>
        )}
      />
    </Stage>
  );
}

export function CollectionScreen() {
  const nav = useNav();
  const { byId } = useLibrary();
  const { kept } = useProgress();
  const works = kept.flatMap(({ id, headline }) => {
    const book = byId.get(bookIdOf(id));
    return book ? [{ key: id, book, title: curly(headline), line: `${book.author}, ${book.shortTitle}` }] : [];
  });
  return (
    <Stage>
      <Gallery
        id="collection"
        wall={COLLECTION_WALL}
        heading="Your collection"
        note={works.length ? `${works.length} ${works.length > 1 ? 'ideas' : 'idea'} you’ve kept` : undefined}
        works={works}
        onOpen={(work) => nav.navigate('Idea', { id: work.key, walk: 'kept' })}
        empty={{ title: 'These walls are waiting', line: 'Open an idea and tap the bookmark to hang it here.' }}
        footer={<Go quiet label="Floor plan" onPress={() => nav.navigate('Plan', undefined, { pop: true })} />}
      />
    </Stage>
  );
}
