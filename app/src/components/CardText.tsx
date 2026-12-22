import { StyleSheet, Text, type LayoutRectangle } from 'react-native';

import { linesOf, type Line } from '../audio/script';
import type { Card } from '../content/types';
import { colors, fonts } from '../theme';
import { Body, Small } from './ui';

/** The part of a card that the audio guide reads. The sentence it is at is marked. */
export function Spoken({ card, at, onLayout }: { card: Card; at?: number; onLayout?: (part: 'insight' | 'takeaway', box: LayoutRectangle) => void }) {
  const { insight, takeaway } = linesOf(card);
  const marked = (lines: Line[]) =>
    lines.map((line, i) => (
      <Text key={line.at}>
        {i > 0 && ' '}
        <Text style={line.at === at && styles.marked}>{line.text}</Text>
      </Text>
    ));
  return (
    <>
      <Body onLayout={(e) => onLayout?.('insight', e.nativeEvent.layout)}>{marked(insight)}</Body>
      <Body onLayout={(e) => onLayout?.('takeaway', e.nativeEvent.layout)} style={styles.takeaway}>
        {marked(takeaway)}
      </Body>
    </>
  );
}

/** The author's own words, and the longer explanation. */
export function Deeper({ card }: { card: Card }) {
  return (
    <>
      <Body style={{ fontFamily: fonts.italic }}>“{card.sourceQuote}”</Body>
      <Small>{card.sourceCitation}</Small>
      {card.deepDive.split(/\n+/).map((text, i) => (
        <Body key={i} delta={-0.5}>
          {text}
        </Body>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  takeaway: { fontFamily: fonts.italic, color: colors.amber },
  marked: { backgroundColor: 'rgba(224,160,106,0.24)' },
});
