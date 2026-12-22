import type { ReactNode } from 'react';
import { StyleSheet, Text, type LayoutRectangle, type TextStyle } from 'react-native';

import { partsOf } from '../audio/script';
import type { Card } from '../content/types';
import { colors, fonts } from '../theme';
import { Body, Small } from './ui';

type Props = { card: Card; at?: number; onLayout?: (part: string, box: LayoutRectangle) => void };

/** The idea itself. The line the audio guide is at is marked. */
export function Idea(props: Props) {
  return <Paragraphs {...props} deeper={false} />;
}

/** The author's own words, and the longer explanation. */
export function Deeper(props: Props) {
  return <Paragraphs {...props} deeper />;
}

function Paragraphs({ card, at, onLayout, deeper }: Props & { deeper: boolean }) {
  return partsOf(card)
    .filter((part) => part.deeper === deeper)
    .map(({ name, lines }) => (
      <Paragraph key={name} name={name} onLayout={onLayout} citation={card.sourceCitation}>
        {lines.map((line, i) => (
          <Text key={line.at}>
            {i > 0 && ' '}
            <Text style={line.at === at && styles.marked}>{line.text}</Text>
          </Text>
        ))}
      </Paragraph>
    ));
}

function Paragraph({ name, onLayout, citation, children }: Pick<Props, 'onLayout'> & { name: string; citation: string; children: ReactNode }) {
  return (
    <>
      <Body delta={name.startsWith('deeper') ? -0.5 : 0} style={LOOKS[name]} onLayout={(e) => onLayout?.(name, e.nativeEvent.layout)}>
        {children}
      </Body>
      {name === 'quote' && <Small>{citation}</Small>}
    </>
  );
}

const styles = StyleSheet.create({
  takeaway: { fontFamily: fonts.italic, color: colors.amber },
  quote: { fontFamily: fonts.italic },
  marked: { backgroundColor: 'rgba(224,160,106,0.24)' },
});
const LOOKS: Record<string, TextStyle> = { takeaway: styles.takeaway, quote: styles.quote };
