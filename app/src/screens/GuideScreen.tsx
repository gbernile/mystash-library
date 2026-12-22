import { useState } from 'react';
import { Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Body, DimPage, Go, Small } from '../components/ui';
import { canConnect } from '../guide/ask';
import { useGuide } from '../guide/GuideProvider';
import { PROVIDER_IDS, PROVIDERS, type ProviderId } from '../guide/providers';
import { verdict } from '../haptics';
import { colors, fonts } from '../theme';

/** Setting up the optional guide with the reader's own AI key. */
export function GuideScreen() {
  const { connected, connect, disconnect } = useGuide();
  const [choice, setChoice] = useState<ProviderId>(connected ?? 'gemini');
  const [key, setKey] = useState('');
  const [state, setState] = useState<{ busy?: boolean; note?: string }>({});
  const provider = PROVIDERS[choice];

  const test = async () => {
    if (!key.trim() || state.busy) return;
    setState({ busy: true });
    try {
      await connect(choice, key);
      setKey('');
      setState({ note: 'It works. The guide is ready, under “Ask the guide” on any idea.' });
      verdict(true);
    } catch (error) {
      setState({ note: (error as Error).message });
      verdict(false);
    }
  };
  const remove = () =>
    disconnect().then(
      () => setState({ note: 'Your key has been removed from this phone.' }),
      () => setState({ note: 'Your key couldn’t be removed. Try again.' }),
    );

  return (
    <DimPage title="The guide">
      <Body>Ask questions about any idea, or how it connects to a story in the window. The guide is an AI, and it uses your own account with the service you choose.</Body>
      {connected && (
        <View style={styles.part}>
          <Body style={{ color: colors.amber }}>Connected to {PROVIDERS[connected].name}</Body>
          <Go quiet label="Disconnect and remove my key" onPress={remove} />
        </View>
      )}
      <View style={styles.part}>
        {PROVIDER_IDS.map((id) => (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ checked: id === choice }}
            onPress={() => {
              setChoice(id);
              setState({});
            }}
            style={styles.choice}
          >
            <View style={[styles.dot, id === choice && styles.chosen]} />
            <Body style={id === choice && { color: colors.amber }}>{PROVIDERS[id].name}</Body>
          </Pressable>
        ))}
        <Small>{provider.cost}</Small>
      </View>
      <View style={styles.part}>
        {provider.steps.map((step, i) => (
          <Body key={step} delta={-0.5}>
            {i + 1}. {step}
          </Body>
        ))}
        <Go label={choice === 'gemini' ? 'Get a free key' : 'Get a key'} onPress={() => Linking.openURL(provider.keyPage)} />
      </View>
      {canConnect ? (
        <View style={styles.part}>
          <TextInput
            accessibilityLabel={`Your ${provider.name} key`}
            placeholder="Paste your key"
            placeholderTextColor="#9A8D7D"
            value={key}
            onChangeText={setKey}
            onSubmitEditing={test}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            secureTextEntry
            style={styles.input}
          />
          <Go label={state.busy ? 'Testing…' : 'Test connection'} onPress={test} />
        </View>
      ) : (
        <View style={styles.part}>
          <Body delta={-0.5}>Keys can only be pasted in the phone app, which can lock them away safely. Here, the guide gives a sample answer.</Body>
        </View>
      )}
      {state.note && <Body style={{ marginTop: 14, color: colors.amber }}>{state.note}</Body>}
      <Small style={styles.part}>
        Your key stays locked in this phone. When you ask something, your question and the idea go straight to {provider.name}, under its own privacy policy. The museum
        never sees them.
      </Small>
    </DimPage>
  );
}

const styles = StyleSheet.create({
  part: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 14, marginTop: 18, gap: 8 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 44 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: colors.soft },
  chosen: { backgroundColor: colors.amber, borderColor: colors.amber },
  input: { minHeight: 48, fontFamily: fonts.text, fontSize: 16.5, color: colors.ivory, borderBottomWidth: 1, borderBottomColor: colors.soft },
});
