import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Card } from '../content/types';
import { verdict } from '../haptics';
import { useProgress } from '../progress/ProgressProvider';
import { colors } from '../theme';
import { Body } from './ui';

export function QuizQuestion({ card }: { card: Card }) {
  const { answerQuiz } = useProgress();
  const [picked, setPicked] = useState<number | null>(null);
  const { quiz } = card;
  if (!quiz) return null;
  const answered = picked !== null;
  return (
    <View>
      <Body style={{ marginBottom: 10 }}>{quiz.question}</Body>
      {quiz.options.map((option, i) => {
        const right = i === quiz.answerIndex;
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityState={{ selected: picked === i, disabled: answered }}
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
              {answered && right ? (picked === i ? '  Right.' : '  This was the answer.') : ''}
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
