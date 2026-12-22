import * as Haptics from 'expo-haptics';

// Phones without the motor, or with vibration switched off, simply stay still.
const quietly = (buzz: Promise<void>) => void buzz.catch(() => {});

/** Something moved into place: the next idea, the next wall. */
export const tick = () => quietly(Haptics.selectionAsync());
/** Something was put away or taken out. */
export const thud = () => quietly(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
export const verdict = (right: boolean) =>
  quietly(Haptics.notificationAsync(right ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error));
