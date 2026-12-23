import { Linking, View } from 'react-native';

import { PLUGIN_PAGE } from '../config';
import { useLibrary } from '../content/LibraryProvider';
import type { Book, Card } from '../content/types';
import { messageFor, openersFor } from '../guide/question';
import { t } from '../i18n';
import { useProgress } from '../progress/ProgressProvider';
import type { Story } from '../sources/types';
import { HandOver, PluginChoice } from './HandOver';
import { Go, Small } from './ui';

/** Hands a question about an idea to the reader's own AI app. At the window, the question is about the news. */
export function AskGuide({ card, book, story, atWindow }: { card: Card; book: Book; story?: Story; atWindow?: boolean }) {
  const { webUrl } = useLibrary().catalog;
  const { plugin } = useProgress().settings;
  return (
    <View style={{ gap: 10 }}>
      <PluginChoice handed={t('This idea')} />
      <Small>
        {plugin
          ? t('Your AI can search every room, and link you to each idea and room it mentions. This needs the free museum plugin, added once to your AI.')
          : t('Your AI gets this idea, its original words and a link back to it. It can’t see the rest of the museum.')}
      </Small>
      {plugin && <Go quiet label={t('How to add the plugin')} onPress={() => Linking.openURL(PLUGIN_PAGE)} />}
      <HandOver
        openers={openersFor({ atWindow, story: !!story, plugin })}
        filled={atWindow}
        messageFor={(question) => messageFor(question, { card, book, story, webUrl, plugin })}
      />
      <Small>{t('The answer comes from that app, not from the museum. AI can be wrong.')}</Small>
    </View>
  );
}
