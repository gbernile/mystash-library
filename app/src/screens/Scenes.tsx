import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Body, Go, Stage, Title } from '../components/ui';
import { useNav } from '../navigation/routes';
import { useProgress } from '../progress/ProgressProvider';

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

export function EntranceScreen() {
  const nav = useNav();
  return (
    <Scene image={require('../../assets/museum/hall.jpg')} label="A vast imaginary gallery hung with paintings, by Giovanni Paolo Panini">
      <Title style={{ fontSize: 52, lineHeight: 53 }}>The Museum of Human Ideas</Title>
      <Body style={styles.line}>Today’s window on classic ideas.</Body>
      <Go label="Come in" onPress={() => nav.navigate('Reception')} />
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
      label="A visitor looks through a doorway in the first Metropolitan Museum, by Frank Waller"
      position="70%"
    >
      <Title>Closing time</Title>
      <Body style={styles.line}>
        {all ? 'You’ve seen today’s three ideas' : 'Thank you for coming'}{right ? `, and got ${right} of ${answers.length} right` : ''}. The doors open again in the morning.
      </Body>
      <View style={styles.two}>
        <Go label="Leave" onPress={() => nav.navigate('Entrance', undefined, { pop: true })} />
        <Go quiet label="Stay a little longer" onPress={() => nav.navigate('Reception', undefined, { pop: true })} />
      </View>
    </Scene>
  );
}

const styles = StyleSheet.create({
  picture: { position: 'absolute', top: 0, left: 0, right: 0, height: '78%' },
  words: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 28 },
  line: { color: '#E6DAC8', marginTop: 14, marginBottom: 10 },
  two: { flexDirection: 'row', justifyContent: 'space-between' },
});
