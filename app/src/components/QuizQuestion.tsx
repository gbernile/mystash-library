import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Card } from '../content/types';
import { verdict } from '../haptics';
import { t } from '../i18n';
import { useProgress } from '../progress/ProgressProvider';
import { colors } from '../theme';
import { Body } from './ui';

export function QuizQuestion({ card }: { card: Pick<Card, 'id' | 'quiz'> }) {
  const { answerQuiz, quizzes } = useProgress();
  const [picked, setPicked] = useState<number | null>(null);
  const { quiz } = card;
  if (!quiz) return null;
  // Only whether it was right is saved, not the option, which may have moved since
  const before = quizzes[card.id];
  const answered = picked !== null || before !== undefined;
  const correct = picked !== null ? picked === quiz.answerIndex : before;
  return (
    <View>
      <Body style={{ marginBottom: 10 }}>{quiz.question}</Body>
      {quiz.options.map((option, i) => {
        const right = i === quiz.answerIndex;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            aria-selected={picked === i || (!!before && right)}
            aria-disabled={answered}
            disabled={answered}
            onPress={() => {
              setPicked(i);
              answerQuiz(card.id, right);
              verdict(right);
            }}
            style={styles.option}
          >
            <Body delta={-1} style={answered && (right ? { color: '#F0BE84' } : { color: '#9A8D7D' })}>
              {option}
              {answered && right ? (correct ? ` ${t('(correct)')}` : ` ${t('(the answer was this one)')}`) : ''}
            </Body>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  option: { paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line },
});
