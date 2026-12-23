import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, sheet, useStage } from '../theme';
import { Icon } from './Icon';
import { useScrollArrows } from './ScrollArrows';
import { BackButton, PlanButton, Small, Stage, TopBar } from './ui';

/** Height of the picture divided by its width. */
const PICTURE = 1.18;

export type Door = { label: string; line: string; side: 'left' | 'right'; open: () => void };

/** A wall with two openings, each leading somewhere, and both named again below it. */
export function TwoDoors({ picture, description, doors }: { picture: number; description: string; doors: (Door | false | undefined)[] }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useStage();
  const { watch, arrows } = useScrollArrows();
  const open = doors.filter((door) => !!door);
  return (
    <Stage>
      <ScrollView {...watch} bounces={false} contentContainerStyle={{ minHeight: height, paddingBottom: insets.bottom + 26 }}>
        <View style={{ width, height: width * PICTURE }}>
          <Image source={picture} accessibilityLabel={description} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(8,5,4,0)', colors.night]} locations={[0.86, 1]} style={StyleSheet.absoluteFill} />
          {open.map(({ label, side, open: go }) => (
            <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={go} style={{ position: 'absolute', [side]: 0, top: width * 0.3, width: width / 2, bottom: 0 }} />
          ))}
        </View>
        <View style={styles.doors}>
          {open.map(({ label, line, open: go }) => (
            <Pressable key={label} accessibilityRole="button" onPress={go} style={styles.door}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{label}</Text>
                <Small>{line}</Small>
              </View>
              <Icon name="next" size={22} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
      {arrows}
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

const styles = sheet(() => ({
  doors: { paddingHorizontal: 24, marginTop: 4 },
  door: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16, borderTopWidth: 1, borderTopColor: colors.line },
  name: { fontFamily: fonts.display, fontSize: 25, lineHeight: 28, color: colors.ivory, marginBottom: 2 },
}));
