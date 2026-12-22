import * as Clipboard from 'expo-clipboard';
import { Share } from 'react-native';

export const canShare = true;

/** Opens the phone's share menu, where the reader picks their own AI app. */
export const share = async (message: string) => void (await Share.share({ message }));

export const copy = (message: string) => Clipboard.setStringAsync(message);
