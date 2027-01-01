import { useState, type ReactNode } from 'react';
import { Text, View, type LayoutRectangle } from 'react-native';

import { partsOf } from '../audio/script';
import type { Card } from '../content/types';
import { t } from '../i18n';
import { colors, fonts, sheet } from '../theme';
import { Body, Go, Small } from './ui';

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
      <Paragraph key={name} name={name} onLayout={onLayout} after={name === 'quote' && <Source card={card} />}>
        {lines.map((line, i) => (
          <Text key={line.at}>
            {i > 0 && ' '}
            <Text style={line.at === at && styles.marked}>{line.text}</Text>
          </Text>
        ))}
      </Paragraph>
    ));
}

function Paragraph({ name, onLayout, after, children }: Pick<Props, 'onLayout'> & { name: string; after: ReactNode; children: ReactNode }) {
  return (
    <>
      <Body delta={name.startsWith('deeper') ? -0.5 : 0} style={name === 'takeaway' ? styles.takeaway : name === 'quote' ? styles.quote : undefined} onLayout={(e) => onLayout?.(name, e.nativeEvent.layout)}>
        {children}
      </Body>
      {after}
    </>
  );
}

/** Where the quotation stands. Under a translated one, that the museum translated it, with the checked words one tap away. */
function Source({ card }: { card: Card }) {
  const [shown, setShown] = useState(false);
  const { language, original, ownWords, sourceCitation } = card;
  return (
    <View>
      <Small>{sourceCitation}</Small>
      {language && !original && <Small style={{ color: colors.amber }}>{ownWords ? t('In the original words') : t('In the words of the English edition')}</Small>}
      {original && (
        <>
          <View style={styles.translated}>
            <Small style={{ color: colors.amber }}>{t('Translated by the museum')}</Small>
            <Go quiet label={shown ? t('Hide the original words') : t('Original words')} onPress={() => setShown(!shown)} style={styles.original} />
          </View>
          {shown && (
            <Body delta={-0.5} accessibilityLanguage="en" style={styles.quote}>
              “{original}”
            </Body>
          )}
        </>
      )}
    </View>
  );
}

const styles = sheet(() => ({
  takeaway: { fontFamily: fonts.italic, color: colors.amber },
  quote: { fontFamily: fonts.italic },
  translated: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 16 },
  original: { fontSize: 14.5, lineHeight: 21, textDecorationLine: 'underline' },
  marked: { backgroundColor: 'rgba(224,160,106,0.24)' },
}));
