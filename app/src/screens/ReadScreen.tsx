import type { StaticScreenProps } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Linking, Platform, Pressable, ScrollView, Text, View, type ListRenderItem } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { MissingBook, NotHere } from '../components/NotHere';
import { useScrollArrows } from '../components/ScrollArrows';
import { BackButton, Body, DimPage, Go, Small, Stage, Title, TopBar, styles as ui } from '../components/ui';
import { useLibrary } from '../content/LibraryProvider';
import type { Book, Card } from '../content/types';
import { useDeck } from '../content/useDeck';
import { tick } from '../haptics';
import { plural, t } from '../i18n';
import { useNav, type Routes } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { fullText } from '../reader/fetchText';
import { blocksOf, licenceOf, noticeOf, pageOf, runsOf, type Block, type FullText } from '../reader/text';
import { colors, fonts, sheet } from '../theme';
import { ListPage } from './Lists';

function useFullText(bookId: string, inMuseum: boolean) {
  const [state, setState] = useState<{ bookId: string; text: FullText | null }>();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!inMuseum) return;
    let current = true;
    fullText(bookId).then(
      (text) => current && setState({ bookId, text }),
      () => current && setState({ bookId, text: null }),
    );
    return () => {
      current = false;
    };
  }, [bookId, inMuseum, tries]);
  const mine = state?.bookId === bookId ? state : undefined;
  return {
    text: mine?.text ?? undefined,
    failed: mine?.text === null,
    retry: () => {
      setState(undefined);
      setTries((n) => n + 1);
    },
  };
}

/** The book itself, a page at a time. */
export function ReadScreen({ route }: StaticScreenProps<Routes['Read']>) {
  const { bookId, card, line } = route.params;
  const { byId } = useLibrary();
  const { bookmarks, setBookmark } = useProgress();
  const { cards } = useDeck(bookId);
  const nav = useNav();
  const book = byId.get(bookId);
  const { text, failed, retry } = useFullText(bookId, !!book?.fullText);

  const passage = card ? text?.index.places[card] : undefined;
  const at = text ? pageOf(text.pages, passage ?? line ?? bookmarks[bookId] ?? 0) : 0;
  const page = text?.pages[at];

  // Looking up one passage doesn't lose the place you were reading at
  useEffect(() => {
    if (page && passage === undefined) setBookmark(bookId, page.from);
  }, [page, passage, bookId, setBookmark]);

  if (!book || !text || !page) {
    return <Waiting book={book} failed={failed} retry={retry} />;
  }
  const turn = (step: number) => {
    tick();
    nav.setParams({ card: undefined, line: text.pages[at + step]!.from });
  };
  return <PageView key={`${at}-${card}`} book={book} text={text} at={at} passage={passage} cards={cards} turn={turn} />;
}

function Waiting({ book, failed, retry }: { book?: Book; failed: boolean; retry: () => void }) {
  if (!book) return <MissingBook />;
  const online = book.bookUrl && <Go quiet={failed && !!book.fullText} label={t('Read it online')} onPress={() => Linking.openURL(book.bookUrl!)} />;
  // Scans and garbled formulas read badly, so these books have no pages here
  if (!book.fullText) {
    return (
      <NotHere title={book.shortTitle} line={t('The museum has the ideas from this book, but not its pages.')}>
        {online}
      </NotHere>
    );
  }
  return (
    <NotHere title={book.shortTitle} line={failed ? t('We couldn’t fetch this book. It needs a connection the first time you open it.') : t('Fetching the book from the library…')}>
      {failed && (
        <>
          <Go label={t('Try again')} onPress={retry} />
          {online}
        </>
      )}
    </NotHere>
  );
}

function PageView({ book, text, at, passage, cards, turn }: { book: Book; text: FullText; at: number; passage?: number; cards: Card[]; turn: (step: number) => void }) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { settings, toggleSetting } = useProgress();
  const { page: scroll, watch, arrows } = useScrollArrows();
  const { index, pages } = text;
  const page = pages[at]!;
  const chapter = index.chapters[page.chapter]![2];
  const notice = at === 0 ? noticeOf(text) : undefined;
  const top = insets.top + 66;

  return (
    <Stage>
      <ScrollView {...watch} contentContainerStyle={{ paddingTop: top, paddingBottom: insets.bottom + 26, paddingHorizontal: 26, gap: 17 }}>
        {at === 0 && (
          <View style={styles.titlePage}>
            <Title>{book.shortTitle}</Title>
            <Small>
              {book.author}
              {index.translator ? `. ${t('Translated by {name}', { name: index.translator })}` : ''}
            </Small>
            {notice && <Small style={styles.notice}>{notice}</Small>}
          </View>
        )}
        {page.opens ? <Title style={styles.chapter}>{chapter}</Title> : <Small numberOfLines={2}>{chapter}</Small>}
        {blocksOf(text, page, passage).map((block) => {
          const here = passage !== undefined && block.from <= passage && block.to > passage;
          const ideas = cards.filter((c) => {
            const line = index.places[c.id];
            return line !== undefined && line >= block.from && line < block.to;
          });
          return (
            <View
              key={block.from}
              style={here && styles.passage}
              onLayout={here ? (event) => scroll.current?.scrollTo?.({ y: Math.max(0, event.nativeEvent.layout.y - top - 8), animated: false }) : undefined}
            >
              {here && <Small style={{ color: colors.amber, marginBottom: 6 }}>{t('Words behind the idea')}</Small>}
              <BlockView block={block} />
              {!here &&
                ideas.map((idea) => (
                  <Pressable key={idea.id} accessibilityRole="button" onPress={() => nav.navigate('Idea', { id: idea.id, walk: 'book' })} style={styles.idea}>
                    <Text style={styles.ideaText}>{idea.headline}</Text>
                    <Icon name="next" size={18} color={colors.amber} />
                  </Pressable>
                ))}
            </View>
          );
        })}
        <View style={styles.foot}>
          <Small style={{ textAlign: 'center' }}>
            {t('Page {n} of {count}', { n: at + 1, count: pages.length })}
          </Small>
          <View style={styles.ends}>
            {at > 0 ? <Go quiet label={t('Previous')} onPress={() => turn(-1)} /> : <View />}
            {at < pages.length - 1 ? <Go label={t('Next page')} onPress={() => turn(1)} /> : <Go label={t('Back to the ideas')} onPress={() => nav.navigate('Ideas', { bookId: book.id }, { pop: true })} />}
          </View>
          <Pressable accessibilityRole="button" onPress={() => nav.navigate('Edition', { bookId: book.id })} style={styles.about}>
            <Small>{index.edition === 'Public domain' ? t('About this text') : t('Text from {edition}. About it', { edition: index.edition })}</Small>
          </Pressable>
        </View>
      </ScrollView>
      {arrows}
      <LinearGradient pointerEvents="none" colors={[colors.night, colors.night, 'rgba(8,5,4,0)']} locations={[0, 0.8, 1]} style={[styles.veil, { height: top }]} />
      <TopBar>
        <BackButton dark />
        <View style={styles.tools}>
          <Pressable accessibilityRole="button" accessibilityLabel={settings.largeText ? t('Smaller text') : t('Larger text')} onPress={() => toggleSetting('largeText')} style={[ui.icon, ui.disc]}>
            <Text style={[styles.size, settings.largeText && { color: colors.amber }]}>Aa</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Contents')} onPress={() => nav.navigate('Contents', { bookId: book.id })} style={[ui.icon, ui.disc]}>
            <Icon name="contents" />
          </Pressable>
        </View>
      </TopBar>
    </Stage>
  );
}

function BlockView({ block, delta = 0 }: { block: Block; delta?: number }) {
  if (block.kind === 'break') return <Body style={{ textAlign: 'center', color: colors.soft }}>* * *</Body>;
  if (block.kind === 'table') {
    return (
      <ScrollView horizontal>
        <Text style={styles.table}>{block.text.replace(/_/g, '')}</Text>
      </ScrollView>
    );
  }
  return (
    <Body selectable delta={delta} style={block.kind === 'verse' && styles.verse}>
      {runsOf(block.text).map((run, i) =>
        run.italic ? (
          <Text key={i} style={{ fontFamily: fonts.italic }}>
            {run.text}
          </Text>
        ) : (
          run.text
        ),
      )}
    </Body>
  );
}

type Row = { id: string; title: string; volume?: string; page: number; line: number };

export function ContentsScreen({ route }: StaticScreenProps<Routes['Contents']>) {
  const { bookId } = route.params;
  const nav = useNav();
  const { byId } = useLibrary();
  const { bookmarks } = useProgress();
  const book = byId.get(bookId);
  const { text, failed, retry } = useFullText(bookId, !!book?.fullText);
  if (!book || !text) return <Waiting book={book} failed={failed} retry={retry} />;

  const { chapters, parts } = text.index;
  const partOf = (line: number) => parts.findIndex(([, end]) => line < end);
  const reading = bookId in bookmarks ? text.pages[pageOf(text.pages, bookmarks[bookId]!)]!.chapter : -1;
  const rows = chapters.map(([line, , title], i): Row => {
    const part = partOf(line);
    const starts = parts.length > 1 && (i === 0 || part !== partOf(chapters[i - 1]![0]));
    return { id: String(i), title, line, volume: starts ? t('Volume {n}', { n: part + 1 }) : undefined, page: pageOf(text.pages, line) + 1 };
  });
  const row: ListRenderItem<Row> = ({ item, index }) => (
    <>
      {item.volume && <Title style={styles.volume}>{item.volume}</Title>}
      <Pressable accessibilityRole="button" onPress={() => nav.navigate('Read', { bookId, line: item.line }, { pop: true })} style={styles.row}>
        <Body delta={-0.5} numberOfLines={2} style={[{ flex: 1 }, index === reading && { color: colors.amber }]}>
          {item.title}
        </Body>
        <Small>{item.page}</Small>
      </Pressable>
    </>
  );
  return <ListPage category={book.category} title={book.shortTitle} note={`${book.author}. ${plural(text.pages.length, '{n} pages', '{n} pages')}`} data={rows} renderItem={row} />;
}

/** Where the text comes from, with its publisher's own words and licence. */
export function EditionScreen({ route }: StaticScreenProps<Routes['Edition']>) {
  const { bookId } = route.params;
  const { byId } = useLibrary();
  const book = byId.get(bookId);
  const { text, failed, retry } = useFullText(bookId, !!book?.fullText);
  if (!book || !text) return <Waiting book={book} failed={failed} retry={retry} />;
  const { edition, translator, sourceUrl } = text.index;
  return (
    <DimPage title={t('About this text')}>
      <Body>
        {t('{book}, by {author}.', { book: book.title, author: book.author })}
        {translator ? ` ${t('Translated by {name}', { name: translator })}.` : ''}
      </Body>
      <Body style={{ marginTop: 12 }}>
        {edition === 'Public domain'
          ? t('This text is in the public domain.')
          : t('The words are those of the {edition} edition. The museum adds the pages, the list of contents and the links to its ideas, and leaves out printed page numbers and captions of pictures.', { edition })}
      </Body>
      <Go label={edition === 'Public domain' ? t('See the original') : t('See it at {edition}', { edition })} onPress={() => Linking.openURL(sourceUrl)} />
      <Licence>
        {licenceOf(text).map((block) => (
          <BlockView key={block.from} block={block} delta={-2.5} />
        ))}
      </Licence>
    </DimPage>
  );
}

const Licence = ({ children }: { children: ReactNode }) => <View style={styles.licence}>{children}</View>;

const styles = sheet(() => ({
  titlePage: { gap: 12, marginBottom: 22 },
  notice: { fontSize: 12.5, lineHeight: 18 },
  chapter: { fontSize: 33, lineHeight: 37, marginBottom: 6 },
  passage: { borderLeftWidth: 2, borderLeftColor: colors.amber, paddingLeft: 16, marginLeft: -18 },
  verse: { paddingLeft: 14 },
  table: { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 11.5, lineHeight: 17, color: colors.ivory },
  idea: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 6 },
  ideaText: { flex: 1, fontFamily: fonts.display, fontSize: 20, lineHeight: 24, color: colors.amber },
  foot: { borderTopWidth: 1, borderTopColor: colors.line, marginTop: 14, paddingTop: 16 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  about: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  veil: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 },
  tools: { flexDirection: 'row', gap: 10 },
  size: { fontFamily: fonts.text, fontSize: 17, color: colors.ivory },
  volume: { fontSize: 31, lineHeight: 36, color: colors.amber, marginTop: 14, marginBottom: 12 },
  row: { flexDirection: 'row', gap: 14, alignItems: 'center', minHeight: 50, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.line },
  licence: { marginTop: 18, paddingTop: 18, borderTopWidth: 1, borderTopColor: colors.line, gap: 12 },
}));
