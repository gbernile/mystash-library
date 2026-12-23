import type { StaticScreenProps } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AskGuide } from '../components/AskGuide';
import { MissingIdea } from '../components/NotHere';
import { SmallPlaque } from '../components/Plaque';
import { useScrollArrows } from '../components/ScrollArrows';
import { BackButton, Body, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { bookIdOf } from '../content/library';
import { useLibrary } from '../content/LibraryProvider';
import { useDeck } from '../content/useDeck';
import { language, t } from '../i18n';
import { useNav, type Routes } from '../navigation/routes';
import { useStories } from '../sources/StoriesProvider';
import { colors, useStage } from '../theme';

/** Live World Echo: up to three stories from the news that fit the idea. When none does, the reader's own AI can look further. */
export function WindowScreen({ route }: StaticScreenProps<Routes['Window']>) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { height } = useStage();
  const { watch, arrows } = useScrollArrows();
  const { byId, features } = useLibrary();
  const { ready, windowFor } = useStories();
  const { cards, loading } = useDeck(bookIdOf(route.params.id));
  const card = cards.find((c) => c.id === route.params.id);
  const view = card && windowFor(card);
  const [story, ...more] = view?.state === 'open' ? view.stories : [];
  const book = byId.get(bookIdOf(route.params.id));
  // The news sources are English for now
  const inEnglish = language() === 'en' ? '' : ` · ${t('in English')}`;
  const back = () => nav.navigate('Idea', { id: route.params.id, walk: 'book' }, { pop: true });
  if (!card && !loading) return <MissingIdea offline={!!book && !cards.length} />;
  return (
    <Stage>
      <Image
        source={require('../../assets/museum/window.jpg')}
        accessibilityLabel={t('A window with vine leaves outside, by Anton Dieffenbach')}
        contentFit="cover"
        contentPosition={{ left: '52%', top: '40%' }}
        style={styles.view}
      />
      <LinearGradient colors={['rgba(8,5,4,0)', 'rgba(8,5,4,0)', colors.night]} locations={[0, 0.4, 0.68]} style={StyleSheet.absoluteFill} />
      <ScrollView {...watch} contentContainerStyle={{ minHeight: height, justifyContent: 'flex-end' }}>
        <LinearGradient colors={['rgba(8,5,4,0)', 'rgba(8,5,4,0.86)', colors.night]} locations={[0, 0.2, 0.7]} style={[styles.words, { paddingBottom: insets.bottom + 24 }]}>
          {story && card && (
            <>
              <Small>
                {t('From {source}', { source: story.source })} · {story.by ? t('found by a visitor') : t('matched automatically')}
                {inEnglish}
              </Small>
              <Title style={styles.title}>{story.title}</Title>
              <View style={styles.why}>
                <Body delta={-0.5}>{card.bridgePrompt}</Body>
                <Body delta={-0.5} style={{ color: colors.amber }}>
                  {card.headline}
                </Body>
              </View>
              <Go label={t('Read the story')} onPress={() => Linking.openURL(story.url)} />
              {story.by && (
                <View style={styles.plaque}>
                  <SmallPlaque name={story.by} width={216} />
                </View>
              )}
              {features.guide && book && (
                <View style={styles.why}>
                  <Body delta={-0.5}>{t('Ask the guide')}</Body>
                  <AskGuide key={story.id} card={card} book={book} story={story} atWindow />
                </View>
              )}
              {more.length > 0 && (
                <View style={styles.why}>
                  <Small>{t('Also in view')}</Small>
                  {more.map((other) => (
                    <Pressable key={other.id} accessibilityRole="link" onPress={() => Linking.openURL(other.url)}>
                      <Body delta={-0.5}>{other.title}</Body>
                      <Small>
                        {other.source}
                        {other.by ? ` · ${t('brought by {name}, museum contributor', { name: other.by })}` : ''}
                        {inEnglish}
                      </Small>
                    </Pressable>
                  ))}
                </View>
              )}
            </>
          )}
          {ready && view?.state === 'dark' && card && book && (
            <>
              <Title style={styles.title}>{t('Nothing here today')}</Title>
              <Body delta={-0.5}>{t('No story we follow truly fits this idea.')}
                {features.guide ? ` ${t('If your AI app can search the web, it can look further.')}` : ''}</Body>
              <View style={styles.why}>
                <Body delta={-0.5} style={{ color: colors.amber }}>
                  {card.headline}
                </Body>
                {features.guide && <AskGuide card={card} book={book} atWindow />}
              </View>
              {features.contributors && (
                <View style={styles.why}>
                  <Body delta={-0.5}>{t('Know a story that fits?')}</Body>
                  <Go label={t('Offer it to the museum')} onPress={() => nav.navigate('OfferStory', { id: card.id })} />
                </View>
              )}
            </>
          )}
          <Go label={t('Back to the idea')} onPress={() => (nav.canGoBack() ? nav.goBack() : back())} />
        </LinearGradient>
      </ScrollView>
      {arrows}
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

const styles = StyleSheet.create({
  view: { position: 'absolute', top: 0, left: 0, right: 0, height: '72%' },
  words: { paddingTop: 84, paddingHorizontal: 28, gap: 10 },
  title: { fontSize: 37, lineHeight: 39 },
  plaque: { marginTop: 6, marginBottom: 14, boxShadow: '0 6px 18px rgba(0,0,0,0.7)', alignSelf: 'flex-start' },
  why: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, marginTop: 4, gap: 8 },
});
