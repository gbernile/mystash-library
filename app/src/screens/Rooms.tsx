import type { StaticScreenProps } from '@react-navigation/native';

import { Gallery, type Hung } from '../components/Gallery';
import { Go, Stage } from '../components/ui';
import { asBook } from '../content/contributions';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import { useNav, type Routes } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { COLLECTION_WALL, ROOM_NAMES, roomLook } from '../rooms';
import { curly } from '../content/typography';
import { useOpenBook } from '../today/openBook';
import { useBrought } from './ContributorScreens';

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

const BROUGHT = 'What you contributed';

export function CollectionScreen() {
  const nav = useNav();
  const { byId, features, rooms, visitorIdeas } = useLibrary();
  const { kept } = useProgress();
  const sent = useBrought();
  const ideas: Hung[] = kept.flatMap(({ id, headline }) => {
    const book = byId.get(bookIdOf(id));
    return book ? [{ key: id, book, section: 'Ideas you kept', title: curly(headline), line: `${book.author}, ${book.shortTitle}` }] : [];
  });
  // What this visitor brought hangs here too, whether or not the museum ever shows it
  const brought: Hung[] = (features.contributors ? sent : []).flatMap(({ item, line }) => {
    const hung = visitorIdeas.find(({ ref }) => ref === item.ref);
    // Until it has a painting of its own, it borrows one: from the idea's book, or from its room
    const room = rooms.get(item.idea?.room ?? '') ?? [];
    const book = hung ? asBook(hung) : ((item.offer && byId.get(bookIdOf(item.offer.card))) ?? room.find(({ author }) => author === item.idea?.author) ?? room[0] ?? [...byId.values()][0]);
    return book ? [{ key: item.ref, book, section: BROUGHT, title: item.headline, line }] : [];
  });
  const works = [...ideas, ...brought];
  return (
    <Stage>
      <Gallery
        id="collection"
        wall={COLLECTION_WALL}
        heading="Your collection"
        note={ideas.length && !brought.length ? `${ideas.length} ${ideas.length > 1 ? 'ideas' : 'idea'} you’ve kept` : undefined}
        works={works}
        onOpen={(work) => (work.section === BROUGHT ? nav.navigate('Brought', { ref: work.key }) : nav.navigate('Idea', { id: work.key, walk: 'kept' }))}
        empty={{ title: 'These walls are waiting', line: 'Open an idea and tap the bookmark to hang it here.' }}
        footer={<Go quiet label="Floor plan" onPress={() => nav.navigate('Plan', undefined, { pop: true })} />}
      />
    </Stage>
  );
}
