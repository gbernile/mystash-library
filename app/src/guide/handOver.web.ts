import * as Clipboard from 'expo-clipboard';

/** Most computers have no share menu in the browser. Copying works everywhere. */
export const canShare = typeof navigator !== 'undefined' && !!navigator.share;

export async function share(message: string) {
  try {
    await navigator.share({ text: message });
  } catch (error) {
    // Closing the menu is not a problem
    if ((error as Error).name !== 'AbortError') throw error;
  }
}

export const copy = (message: string) => Clipboard.setStringAsync(message);
