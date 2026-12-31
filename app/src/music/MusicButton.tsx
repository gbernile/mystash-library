import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '../components/Icon';
import { useLibrary } from '../content/LibraryProvider';
import { tick } from '../haptics';
import { t } from '../i18n';
import { colors } from '../theme';
import { setMusic, useMusic } from './state';

/** Room a title beside the top buttons must leave on its left: the back button, and the music button when there is one. */
export function useTopLeft() {
  return useLibrary().features.music ? 118 : 60;
}

/** Beside the back button on every screen: one tap switches the music off, or on again. The museum remembers. */
export function MusicButton({ top }: { top: number }) {
  const { features } = useLibrary();
  const { on } = useMusic();
  if (!features.music) return null;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={t('Music')}
      onPress={() => {
        tick();
        setMusic(!on);
      }}
      style={[styles.button, { top }]}
    >
      <Icon name={on ? 'music' : 'musicOff'} size={21} color={on ? colors.ivory : colors.soft} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { position: 'absolute', left: 64, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(8,5,4,0.8)' },
});
