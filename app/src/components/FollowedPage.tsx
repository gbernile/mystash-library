import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View, type LayoutRectangle } from 'react-native';

import { placeOf } from '../audio/script';
import type { Card } from '../content/types';
import { t } from '../i18n';
import { colors, fonts, sheet } from '../theme';
import { Deeper, Idea } from './CardText';
import { useScrollArrows } from './ScrollArrows';
import { Body } from './ui';

/** How long a scroll of our own may take. Any other movement is the reader's. */
const GLIDE = 1000;

/** A card that scrolls along with the voice, until the reader scrolls. Then it waits to be asked back. */
export function FollowedPage({ card, at, on, top }: { card: Card; at?: number; on: boolean; top: ReactNode }) {
  const [following, setFollowing] = useState(true);
  const height = useRef(0);
  const text = useRef(0);
  const boxes = useRef<Record<string, LayoutRectangle>>({});
  const gliding = useRef(0);
  const letGo = () => setFollowing(false);
  const { page, watch, arrows } = useScrollArrows(letGo);

  const glide = useCallback(() => {
    if (at === undefined) return;
    const place = placeOf(card, at);
    const box = place && boxes.current[place.part];
    // The title is at the top of the page
    const y = place ? (box ? text.current + box.y + box.height * place.share - height.current * 0.4 : null) : 0;
    if (y === null) return;
    gliding.current = Date.now() + GLIDE;
    page.current?.scrollTo?.({ y: Math.max(0, y), animated: true });
  }, [card, at, page]);

  useEffect(() => {
    if (on && following) glide();
  }, [on, following, glide]);
  // Pressing play is asking for the voice
  useEffect(() => {
    if (on) setFollowing(true);
  }, [on]);

  const remember = (part: string, box: LayoutRectangle) => (boxes.current[part] = box);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        {...watch}
        onLayout={(e) => {
          watch.onLayout(e);
          height.current = e.nativeEvent.layout.height;
        }}
        onScrollBeginDrag={letGo}
        onScroll={(e) => {
          watch.onScroll(e);
          if (Date.now() > gliding.current) letGo();
        }}
      >
        {top}
        <View style={styles.text} onLayout={(e) => (text.current = e.nativeEvent.layout.y)}>
          <Idea card={card} at={at} onLayout={remember} />
          <View style={styles.line} />
          <Body>{t('Go deeper')}</Body>
          <Deeper card={card} at={at} onLayout={remember} />
        </View>
      </ScrollView>
      {arrows}
      {on && !following && (
        <Pressable accessibilityRole="button" onPress={() => setFollowing(true)} style={styles.back}>
          <Text style={styles.backText}>{t('Back to the voice')}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = sheet(() => ({
  text: { paddingHorizontal: 28, paddingTop: 18, paddingBottom: 40, gap: 18 },
  line: { height: 1, marginTop: 10, backgroundColor: colors.line },
  back: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 22,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.amber,
    backgroundColor: colors.night,
  },
  backText: { fontFamily: fonts.text, fontSize: 16.5, color: colors.amber },
}));
