import type { StaticScreenProps } from '@react-navigation/native';
import { Image } from 'expo-image';
import type { ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Artwork } from '../components/Artwork';
import { Icon } from '../components/Icon';
import { InEnglish } from '../components/InEnglish';
import { MissingBook } from '../components/NotHere';
import { useScrollArrows } from '../components/ScrollArrows';
import { BackButton, Body, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { useLibrary } from '../content/LibraryProvider';
import type { Book, Card } from '../content/types';
import { useDeck } from '../content/useDeck';
import { plural, t } from '../i18n';
import { useNav, type Routes } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { roomLook } from '../rooms';
import { colors, fonts, sheet } from '../theme';
import { useOpenBook } from '../today/openBook';

export function ListPage<T extends { id: string }>({
  category,
  title,
  note,
  data,
  renderItem,
  empty,
  action,
}: {
  category: string;
  title: string;
  note?: string;
  data: T[];
  renderItem: ListRenderItem<T>;
  empty?: ReactElement;
  /** A link under the title. */
  action?: ReactElement;
}) {
  const insets = useSafeAreaInsets();
  const { watch, arrows } = useScrollArrows();
  return (
    <Stage>
      <Image source={roomLook(category).wallpaper} contentFit="cover" style={[StyleSheet.absoluteFill, { opacity: 0.16 }]} />
      <FlatList
        {...watch}
        data={data}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={empty}
        ListHeaderComponent={
          <View style={{ marginBottom: 22 }}>
            <Title>{title}</Title>
            {note ? <Small style={{ marginTop: 8 }}>{note}</Small> : null}
            {action}
          </View>
        }
        contentContainerStyle={{ paddingTop: insets.top + 66, paddingBottom: insets.bottom + 28, paddingHorizontal: 24 }}
      />
      {arrows}
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

/** How far a visitor is with a book. */
export const ideasRead = (read: number | undefined, count: number) =>
  read ? plural(count, '{read} of {n} ideas read', '{read} of {n} ideas read', { read }) : plural(count, '{n} ideas', '{n} ideas');

/** Every book in a room, for finding one without walking past all the walls. */
export function WorksScreen({ route }: StaticScreenProps<Routes['Works']>) {
  const { rooms } = useLibrary();
  const { readPerBook } = useProgress();
  const open = useOpenBook();
  const { room } = route.params;
  const books = rooms.get(room) ?? [];
  const row: ListRenderItem<Book> = ({ item, index }) => (
    <>
      {item.section && item.section !== books[index - 1]?.section ? <Title style={styles.section}>{t(item.section)}</Title> : null}
      <Pressable accessibilityRole="button" onPress={() => open(item.id)} style={styles.work}>
        <Artwork book={item} size="small" style={styles.thumb} />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{item.shortTitle}</Text>
          <Small>{item.author}</Small>
          <Small style={{ color: colors.amber }}>
            {ideasRead(readPerBook.get(item.id), item.cardCount)}
          </Small>
        </View>
      </Pressable>
    </>
  );
  return <ListPage category={room} title={t(room)} note={plural(books.length, '{n} books in this room', '{n} books in this room')} data={books} renderItem={row} />;
}

/** Every idea in one book. */
export function IdeasScreen({ route }: StaticScreenProps<Routes['Ideas']>) {
  const nav = useNav();
  const { byId, features } = useLibrary();
  const { readIds, bookmarks } = useProgress();
  const book = byId.get(route.params.bookId);
  const { cards, loading } = useDeck(route.params.bookId);
  if (!book) return <MissingBook />;
  const row: ListRenderItem<Card> = ({ item, index }) => (
    <Pressable accessibilityRole="button" onPress={() => nav.navigate('Idea', { id: item.id, walk: 'book' }, { pop: true })} style={styles.idea}>
      <Text style={styles.number}>{index + 1}</Text>
      <Body delta={-0.5} style={[{ flex: 1 }, readIds.has(item.id) && { color: '#A79A89' }]}>
        {item.headline}
      </Body>
      {readIds.has(item.id) ? <Small>{t('Read')}</Small> : <Icon name="next" size={18} color={colors.soft} />}
    </Pressable>
  );
  return (
    <ListPage
      category={book.category}
      title={book.shortTitle}
      note={`${book.author}. ${ideasRead(undefined, book.cardCount)}`}
      data={cards}
      renderItem={row}
      action={
        <>
          <InEnglish book={book} cards={cards} />
          {book.fullText && features.fullText ? (
            <Go label={book.id in bookmarks ? t('Go on reading the book') : t('Read the whole book')} onPress={() => nav.navigate('Read', { bookId: book.id })} />
          ) : null}
        </>
      }
      empty={<Body>{loading ? t('Opening the book…') : t('This book needs a connection the first time you open it. Try again when you’re online.')}</Body>}
    />
  );
}

const styles = sheet(() => ({
  section: { fontSize: 31, lineHeight: 36, color: colors.amber, marginTop: 6, marginBottom: 16 },
  work: { flexDirection: 'row', gap: 18, alignItems: 'center', marginBottom: 20 },
  thumb: { width: 84, height: 104 },
  name: { fontFamily: fonts.display, fontSize: 25, lineHeight: 28, color: colors.ivory, marginBottom: 2 },
  idea: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 58, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  number: { fontFamily: fonts.display, fontSize: 21, color: colors.amber, width: 28 },
}));
