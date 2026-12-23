import { Pressable, StyleSheet, View } from 'react-native';

import { Body, DimPage, Go, Small } from '../components/ui';
import { useLibrary } from '../content/LibraryProvider';
import { tick } from '../haptics';
import { NATIVE, t } from '../i18n';
import { useNav } from '../navigation/routes';
import { colors } from '../theme';

/** The museum's languages, each named in itself. Choosing one draws the museum again, on this same page. */
export function LanguageScreen() {
  const nav = useNav();
  const { language, languages, chooseLanguage } = useLibrary();
  return (
    <DimPage title={t('Language')}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('Language')}>
        {languages.map((one) => (
          <Pressable
            key={one}
            accessibilityRole="radio"
            aria-checked={one === language}
            accessibilityLabel={NATIVE[one]}
            accessibilityLanguage={one}
            onPress={() => {
              if (one === language) return;
              tick();
              chooseLanguage(one);
            }}
            style={styles.row}
          >
            <Body style={one === language && { color: colors.amber }}>{NATIVE[one]}</Body>
            {one === language && <Body style={{ color: colors.amber }}>✓</Body>}
          </Pressable>
        ))}
      </View>
      <Small style={{ marginTop: 18 }}>{t('What you’ve read and kept stays as it is.')}</Small>
      <View style={{ marginTop: 14 }}>
        <Go label={t('To the reception')} onPress={() => nav.navigate('Reception', undefined, { pop: true })} />
      </View>
    </DimPage>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.line },
});
