import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Body, Go, Small, Stage, Title } from '../components/ui';
import { useLibrary } from '../content/LibraryProvider';
import { tick } from '../haptics';
import { NATIVE, t } from '../i18n';
import { useNav } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';
import { colors } from '../theme';

/** A full painting with a few words under it. Kept for arriving and leaving. */
function Scene({ image, label, position, children }: { image: number; label: string; position?: string; children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Stage>
      <Image
        source={image}
        accessibilityLabel={label}
        contentFit="cover"
        contentPosition={position ? { left: position, top: '50%' } : 'center'}
        style={styles.picture}
      />
      <LinearGradient
        colors={['rgba(8,5,4,0.2)', 'rgba(8,5,4,0)', 'rgba(8,5,4,0)', '#080504']}
        locations={[0, 0.14, 0.4, 0.74]}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.words, { paddingBottom: bottom + 28 }]}>{children}</View>
    </Stage>
  );
}

/** The front of the museum. The languages stand here by name, for a visitor who can't read the one it opened in. */
export function EntranceScreen() {
  const nav = useNav();
  const { language, languages, chooseLanguage } = useLibrary();
  return (
    <Scene image={require('../../assets/museum/hall.jpg')} label={t('A vast imaginary gallery hung with paintings, by Giovanni Paolo Panini')}>
      <Title style={{ fontSize: 52, lineHeight: 53 }}>{t('The Museum of Human Ideas')}</Title>
      <Body style={styles.line}>{t('Today’s window on classic ideas.')}</Body>
      <Go label={t('Come in')} onPress={() => nav.navigate('Reception')} />
      {languages.length > 1 && (
        <View accessibilityRole="radiogroup" accessibilityLabel={t('Language')} style={styles.languages}>
          {languages.map((one) => (
            <Pressable
              key={one}
              accessibilityRole="radio"
              aria-checked={one === language}
              accessibilityLanguage={one}
              onPress={() => {
                if (one === language) return;
                tick();
                chooseLanguage(one);
              }}
              style={styles.language}
            >
              <Small style={one === language && { color: colors.amber }}>{NATIVE[one]}</Small>
            </Pressable>
          ))}
        </View>
      )}
    </Scene>
  );
}

/** The farewell at the end of the day's visit. */
export function ClosingScreen() {
  const nav = useNav();
  const { tour, quizzes, readIds } = useProgress();
  const answers = (tour?.ids ?? []).flatMap((id) => quizzes[id] ?? []);
  const right = answers.filter(Boolean).length;
  const all = !!tour && tour.ids.every((id) => readIds.has(id));
  return (
    <Scene
      image={require('../../assets/museum/closing.jpg')}
      label={t('A visitor looks through a doorway in the first Metropolitan Museum, by Frank Waller')}
      position="70%"
    >
      <Title>{t('Closing time')}</Title>
      <Body style={styles.line}>
        {all
          ? right
            ? t('You’ve seen today’s three ideas, and got {right} of {count} right.', { right, count: answers.length })
            : t('You’ve seen today’s three ideas.')
          : right
            ? t('Thank you for coming, and got {right} of {count} right.', { right, count: answers.length })
            : t('Thank you for coming.')}{' '}
        {t('The doors open again in the morning.')}
      </Body>
      <View style={styles.two}>
        <Go label={t('Leave')} onPress={() => nav.navigate('Entrance', undefined, { pop: true })} />
        <Go quiet label={t('Stay a little longer')} onPress={() => nav.navigate('Reception', undefined, { pop: true })} />
      </View>
    </Scene>
  );
}

const styles = StyleSheet.create({
  picture: { position: 'absolute', top: 0, left: 0, right: 0, height: '78%' },
  words: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 28 },
  line: { color: '#E6DAC8', marginTop: 14, marginBottom: 10 },
  languages: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, marginTop: 6 },
  language: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  two: { flexDirection: 'row', justifyContent: 'space-between' },
});
