import { useState } from 'react';
import { Linking, View } from 'react-native';

import { HandOver, PluginChoice } from '../components/HandOver';
import { Body, DimPage, Fold, Go, Small } from '../components/ui';
import { PLUGIN_ADDRESS, PLUGIN_PAGE } from '../config';
import { useLibrary } from '../content/LibraryProvider';
import { copy } from '../guide/handOver';
import { deskMessageFor, deskNewsOpener, deskOpeners } from '../guide/question';
import { useProgress } from '../progress/ProgressProvider';
import { useTodaysIdeas } from '../today/useTodaysIdeas';
import { colors } from '../theme';

/** The AI guide, asked at the front desk: a question, this week's news, or the whole museum in the reader's own AI. */
export function GuideScreen() {
  const { webUrl } = useLibrary().catalog;
  const { settings, toggleSetting } = useProgress();
  const { plugin } = settings;
  const ideas = useTodaysIdeas();
  const [copied, setCopied] = useState<string | null>(null);
  // Grave ideas are kept away from the news, here as at the window
  const timely = ideas?.filter(({ card }) => card.echoEnabled === true);
  const missing = (what?: unknown[]) => (plugin || what?.length ? null : what ? 'Today’s ideas aren’t available for this. Try “The whole museum”, or come back online.' : 'Fetching today’s ideas…');

  return (
    <DimPage title="AI guide">
      <View style={{ gap: 12 }}>
        <Small>Your question goes to the AI app you already use. The museum never sees the conversation, and it costs nothing extra here.</Small>
        <PluginChoice handed="Today’s ideas" />
        <View style={{ marginTop: 8 }}>
          <Fold title="Ask the guide" line={plugin ? 'About anything in the museum' : 'About today’s three ideas'}>
            {missing(ideas) ? (
              <Small>{missing(ideas)}</Small>
            ) : (
              <>
                {!plugin && ideas?.map(({ card, book }) => <Small key={card.id}>{`${card.headline} (${book.title})`}</Small>)}
                <HandOver openers={deskOpeners(plugin)} messageFor={(question) => deskMessageFor(question, { ideas, webUrl, plugin })} />
              </>
            )}
          </Fold>
          <Fold title="This week’s news" line="Your AI finds real stories that fit an idea">
            {missing(timely) ? (
              <Small>{missing(timely)}</Small>
            ) : (
              <HandOver openers={[deskNewsOpener(plugin)]} filled messageFor={(question) => deskMessageFor(question, { ideas: timely, webUrl, plugin, news: true })} />
            )}
          </Fold>
          <Fold title="Give your AI the whole museum" line="A free plugin, added once">
            <Small>Then your AI can search every room, plan a visit and link you to each idea. In your AI’s settings for connectors or plugins, add this address:</Small>
            <Body selectable delta={-1.5} style={{ color: colors.amber }}>
              {PLUGIN_ADDRESS}
            </Body>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Go
                label="Copy the address"
                onPress={async () => setCopied((await copy(PLUGIN_ADDRESS).catch(() => false)) ? 'Copied.' : 'It couldn’t be copied here.')}
              />
              <Go quiet label="Step by step" onPress={() => Linking.openURL(PLUGIN_PAGE)} />
            </View>
            {copied && <Small style={{ color: colors.amber }}>{copied}</Small>}
            {plugin ? <Small>You chose “The whole museum” above, so your questions use the plugin.</Small> : <Go quiet label="I’ve added it" onPress={() => toggleSetting('plugin')} />}
          </Fold>
        </View>
        <Small>The answers come from that app, not from the museum. AI can be wrong.</Small>
      </View>
    </DimPage>
  );
}
