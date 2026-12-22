import { Platform } from 'react-native';

/** A phone app has no web address of its own, so it writes to the museum's. */
export const notesUrl = (webUrl?: string) => (webUrl ? `${webUrl}/api/notes` : undefined);

export const deviceName = () => `${Platform.OS === 'ios' ? 'iPhone' : 'Android'} app`;
