import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

/** Early versions kept the reader's own AI key on the phone. This one has no use for it, so it goes. */
export async function forgetOldKeys() {
  await Promise.all(['gemini', 'openai', 'anthropic'].map((id) => SecureStore.deleteItemAsync(`mystash.key.${id}`)));
  await AsyncStorage.removeItem('mystash.guide.v1');
}
