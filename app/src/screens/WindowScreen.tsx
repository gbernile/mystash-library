import type { StaticScreenProps } from '@react-navigation/native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackButton, Body, Go, PlanButton, Small, Stage, Title, TopBar } from '../components/ui';
import { bookIdOf } from '../content/library';
import { useDeck } from '../content/useDeck';
import { useNav, type Routes } from '../navigation/routes';
import { useStories } from '../sources/StoriesProvider';
import { colors, useStage } from '../theme';

/** Live World Echo: one story from today's news that fits the idea. */
export function WindowScreen({ route }: StaticScreenProps<Routes['Window']>) {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  const { height } = useStage();
  const { windowFor } = useStories();
  const card = useDeck(bookIdOf(route.params.id)).cards.find((c) => c.id === route.params.id);
  const view = card && windowFor(card);
  const story = view?.state === 'open' ? view.story : null;
  const back = () => nav.navigate('Idea', { id: route.params.id, walk: 'book' }, { pop: true });
  return (
    <Stage>
      <Image
        source={require('../../assets/museum/window.jpg')}
        accessibilityLabel="A window with vine leaves outside, by Anton Dieffenbach"
        contentFit="cover"
        contentPosition={{ left: '52%', top: '40%' }}
        style={styles.view}
      />
      <LinearGradient colors={['rgba(8,5,4,0)', 'rgba(8,5,4,0)', colors.night]} locations={[0, 0.4, 0.68]} style={StyleSheet.absoluteFill} />
      <ScrollView contentContainerStyle={[styles.words, { minHeight: height, paddingBottom: insets.bottom + 24 }]}>
        {story && card && (
          <>
            <Small>{story.sample ? 'In the news today (a sample story)' : `${story.source}. Matched automatically`}</Small>
            <Title style={styles.title}>{story.title}</Title>
            <View style={styles.why}>
              <Body delta={-0.5}>{card.bridgePrompt}</Body>
              <Body delta={-0.5} style={{ color: colors.amber }}>
                {card.headline}
              </Body>
            </View>
            {story.url && <Go label="Read the story" onPress={() => Linking.openURL(story.url!)} />}
          </>
        )}
        <Go label="Back to the painting" onPress={() => (nav.canGoBack() ? nav.goBack() : back())} />
      </ScrollView>
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

const styles = StyleSheet.create({
  view: { position: 'absolute', top: 0, left: 0, right: 0, height: '72%' },
  words: { justifyContent: 'flex-end', paddingHorizontal: 28, gap: 10 },
  title: { fontSize: 37, lineHeight: 39 },
  why: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12, marginTop: 4, gap: 8 },
});
