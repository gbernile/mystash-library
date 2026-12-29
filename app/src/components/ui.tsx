import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '../i18n';
import { useNav } from '../navigation/routes';
import { useReadingSize } from '../progress/ProgressProvider';
import { roomLook } from '../rooms';
import { colors, fonts, sheet, useStage } from '../theme';
import { Icon } from './Icon';
import { useScrollArrows } from './ScrollArrows';
import { MusicButton } from '../music/MusicButton';

/** The phone-wide column every screen is drawn in. */
export function Stage({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { width } = useStage();
  return (
    <View style={styles.night}>
      <Animated.View entering={FadeIn.duration(350)} style={[styles.stage, { width }, style]}>
        {children}
      </Animated.View>
    </View>
  );
}

export function Title({ style, ...props }: TextProps) {
  return <Text accessibilityRole="header" {...props} style={[styles.title, style]} />;
}

/** Reading text. Its size follows the reader's setting. */
export function Body({ style, delta = 0, ...props }: TextProps & { delta?: number }) {
  const size = useReadingSize() + delta;
  return <Text {...props} style={[styles.body, { fontSize: size, lineHeight: size * 1.6 }, style]} />;
}

export function Small({ style, ...props }: TextProps) {
  return <Text {...props} style={[styles.small, style]} />;
}

export function Go({
  label,
  onPress,
  quiet,
  style,
}: {
  label: string;
  onPress: () => void;
  quiet?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={styles.go}>
      <Text style={[styles.goText, quiet && { color: colors.ivory }, style]}>{label}</Text>
    </Pressable>
  );
}

export function BackButton({ dark, label = t('Back'), onPress }: { dark?: boolean; label?: string; onPress?: () => void }) {
  const nav = useNav();
  const back = () => (nav.canGoBack() ? nav.goBack() : nav.navigate('Reception'));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress ?? back} style={[styles.icon, dark && styles.disc]}>
      <Icon name="back" />
    </Pressable>
  );
}

export function PlanButton() {
  const nav = useNav();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('Floor plan')}
      onPress={() => nav.navigate('Plan', undefined, { pop: true })}
      style={[styles.icon, styles.disc]}
    >
      <Icon name="plan" />
    </Pressable>
  );
}

/** A heading that opens in place, by a tap or once `opened` is true. `line` says what is inside. */
export function Fold({ title, line, opened = false, children }: { title: string; line?: string; opened?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (opened) setOpen(true);
  }, [opened]);
  return (
    <View style={styles.fold}>
      <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} style={[styles.foldHead, !!line && { paddingVertical: 12 }]}>
        <View style={{ flex: 1 }}>
          <Body>{title}</Body>
          {line && <Small>{line}</Small>}
        </View>
        <View style={open && { transform: [{ rotate: '90deg' }] }}>
          <Icon name="next" size={22} />
        </View>
      </Pressable>
      {open && (
        <Animated.View entering={FadeIn.duration(250)} style={styles.foldBody}>
          {children}
        </Animated.View>
      )}
    </View>
  );
}

/** Buttons that float over the top of a screen. */
export function TopBar({ children }: { children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.bar, { paddingTop: top + 10 }]}>
      {children}
      <MusicButton top={top + 10} />
    </View>
  );
}

/** A page of words over a dim wallpaper. */
export function DimPage({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { watch, arrows } = useScrollArrows();
  return (
    <Stage>
      <Image source={roomLook('Philosophy').wallpaper} contentFit="cover" style={[StyleSheet.absoluteFill, { opacity: 0.16 }]} />
      <ScrollView {...watch} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingTop: insets.top + 66, paddingBottom: insets.bottom + 28, paddingHorizontal: 24 }}>
        <Title style={{ marginBottom: 24 }}>{title}</Title>
        {children}
      </ScrollView>
      {arrows}
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

export const styles = sheet(() => ({
  night: { flex: 1, backgroundColor: colors.night, alignItems: 'center' },
  stage: { flex: 1, backgroundColor: colors.night, overflow: 'hidden' },
  title: { fontFamily: fonts.display, fontSize: 46, lineHeight: 48, color: colors.ivory },
  body: { fontFamily: fonts.text, color: colors.ivory },
  small: { fontFamily: fonts.text, fontSize: 14.5, lineHeight: 21, color: colors.soft },
  go: { minHeight: 44, justifyContent: 'center' },
  goText: { fontFamily: fonts.text, fontSize: 18, lineHeight: 26, color: colors.amber },
  fold: { borderTopWidth: 1, borderTopColor: colors.line },
  foldHead: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  foldBody: { gap: 14, paddingTop: 4, paddingBottom: 22 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  disc: { borderRadius: 22, backgroundColor: 'rgba(8,5,4,0.8)' },
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 3,
    paddingHorizontal: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
}));
