import { Text, View } from 'react-native';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';

import { language, localeOf, t } from '../i18n';
import { dayKey, daysAgo } from '../progress/days';
import { useProgress } from '../progress/ProgressProvider';
import { colors, fonts, sheet } from '../theme';

const TILT = [-9, 6, -4, 11, -12, 4, 8];
const TONES = {
  /** On a page of the visitors' book. */
  paper: { stamp: colors.stamp, text: colors.inkSoft, line: 'rgba(70,45,25,0.45)' },
  /** On the dark wood of the reception desk. */
  wood: { stamp: '#F0BE84', text: '#D9C8B2', line: 'rgba(241,231,216,0.4)' },
};

/** This week from Monday to Sunday, with a stamp on each day the reader came. */
export function Week({ tone }: { tone: keyof typeof TONES }) {
  const { days } = useProgress();
  const { stamp, text, line } = TONES[tone];
  const now = new Date();
  const week = [...t('MTWTFSS')].map((letter, i) => ({ letter, date: daysAgo(((now.getDay() + 6) % 7) - i, now) }));
  return (
    <View style={styles.week}>
      {week.map(({ letter, date }, i) => {
        const visited = days.includes(dayKey(date));
        return (
          <View key={i} accessible accessibilityLabel={`${language() === 'en' ? date.toDateString() : date.toLocaleDateString(localeOf(language()), { weekday: 'long', day: 'numeric', month: 'long' })}${visited ? `, ${t('visited')}` : ''}`} style={styles.column}>
            {visited ? (
              <View style={[styles.day, { borderColor: 'transparent', transform: [{ rotate: `${TILT[i]}deg` }] }]}>
                <Svg width="112%" height="112%" viewBox="0 0 60 60">
                  <Circle cx={30} cy={30} r={27} fill="none" stroke={stamp} strokeWidth={2.6} strokeDasharray="31 1.5 44 2 60 1" />
                  <Circle cx={30} cy={30} r={22} fill="none" stroke={stamp} strokeWidth={1} />
                  <SvgText x={30} y={37} textAnchor="middle" fill={stamp} fontSize={21} fontFamily={fonts.display}>
                    {date.getDate()}
                  </SvgText>
                </Svg>
              </View>
            ) : (
              <View style={[styles.day, { borderColor: line }]}>
                <Text style={[styles.number, { color: text }]}>{date.getDate()}</Text>
              </View>
            )}
            <Text style={[styles.letter, { color: text }]}>{letter}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = sheet(() => ({
  week: { flexDirection: 'row', gap: 6 },
  column: { flex: 1, alignItems: 'center', gap: 4 },
  day: { width: '100%', aspectRatio: 1, borderWidth: 1, borderStyle: 'dashed', borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  number: { fontFamily: fonts.display, fontSize: 17 },
  letter: { fontFamily: fonts.text, fontSize: 13.5 },
}));
