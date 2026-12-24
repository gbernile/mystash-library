import { Linking, StyleSheet, View } from 'react-native';

import { t } from '../i18n';
import { colors } from '../theme';
import { Body, Go } from './ui';

/** Shown when a visitor's own words suggest that they may be in danger. */
export function Care() {
  return (
    <View style={styles.care}>
      <Body>{t('If any of this is about you, please talk to someone now. You don’t have to face it alone.')}</Body>
      <Go label={t('Find free help in your country')} onPress={() => Linking.openURL('https://findahelpline.com')} />
    </View>
  );
}

const styles = StyleSheet.create({
  care: { borderWidth: 1, borderColor: colors.amber, padding: 16, marginBottom: 18, gap: 6 },
});
