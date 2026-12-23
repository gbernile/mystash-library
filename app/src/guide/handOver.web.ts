import * as Clipboard from 'expo-clipboard';

/** A computer's share menu rarely lists an AI app, so only phones and tablets offer it. Copying works everywhere. */
export const canShare = typeof navigator !== 'undefined' && !!navigator.share && matchMedia('(pointer: coarse)').matches;

export async function share(message: string) {
  try {
    await navigator.share({ text: message });
  } catch (error) {
    // Closing the menu is not a problem
    if ((error as Error).name !== 'AbortError') throw error;
  }
}

export const copy = (message: string) => Clipboard.setStringAsync(message);
