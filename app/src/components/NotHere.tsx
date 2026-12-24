import type { ReactNode } from 'react';
import { View } from 'react-native';

import { t } from '../i18n';
import { useNav } from '../navigation/routes';
import { BackButton, Body, Go, PlanButton, Stage, Title, TopBar } from './ui';

/** For a page that can't be shown: what happened, and a way on. */
export function NotHere({ title, line, children }: { title: string; line?: string; children?: ReactNode }) {
  return (
    <Stage style={{ justifyContent: 'center', padding: 28 }}>
      <Title>{title}</Title>
      {line && <Body style={{ marginTop: 14 }}>{line}</Body>}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>{children}</View>
      <TopBar>
        <BackButton dark />
        <PlanButton />
      </TopBar>
    </Stage>
  );
}

/** A link to an idea that isn't in the museum, or one whose book can't be fetched right now. */
export function MissingIdea({ offline }: { offline: boolean }) {
  const nav = useNav();
  return offline ? (
    <NotHere title={t('This book isn’t here yet')} line={t('A book needs a connection the first time you open it. Try again when you’re online.')} />
  ) : (
    <NotHere title={t('We couldn’t find this idea')} line={t('The link may be wrong, or the idea may have been taken down.')}>
      <Go label={t('See the topic rooms')} onPress={() => nav.navigate('Topics')} />
    </NotHere>
  );
}

export function MissingBook() {
  const nav = useNav();
  return (
    <NotHere title={t('We couldn’t find this book')} line={t('The link may be wrong, or the book may have been taken down.')}>
      <Go label={t('See the topic rooms')} onPress={() => nav.navigate('Topics')} />
    </NotHere>
  );
}
