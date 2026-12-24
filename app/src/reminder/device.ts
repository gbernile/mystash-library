import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';

import { t } from '../i18n';
import type { Reminder } from './plan';

const CHANNEL = 'daily';

export const canRemind = true;

/** Asks the phone for permission to send notifications. Returns whether the reader said yes. */
export async function askToRemind() {
  // Android only shows its question once the app has a channel
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: t('Daily reminder'), importance: Notifications.AndroidImportance.DEFAULT });
  }
  const current = await Notifications.getPermissionsAsync();
  return current.granted || (await Notifications.requestPermissionsAsync()).granted;
}

let queue = Promise.resolve();

/** Replaces every waiting reminder with these. Calls run one after another, so two can't mix. */
export function setReminders(plan: Reminder[]) {
  queue = queue
    .then(async () => {
      await Notifications.cancelAllScheduledNotificationsAsync();
      for (const { at, title, body } of plan) {
        await Notifications.scheduleNotificationAsync({
          content: { title, body, data: { open: 'today' } },
          trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
        });
      }
    })
    .catch(() => {});
}

/** Runs `open` when the reader arrives by tapping a reminder, also when that starts the app. */
export function useReminderTap(open: () => void) {
  const response = Notifications.useLastNotificationResponse();
  const latest = useRef(open);
  useEffect(() => {
    latest.current = open;
  });
  useEffect(() => {
    if (response?.notification.request.content.data?.open !== 'today') return;
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
    latest.current();
  }, [response]);
}

/** Runs `then` each time the reader comes back to the app. */
export function useReturn(then: () => void) {
  const latest = useRef(then);
  useEffect(() => {
    latest.current = then;
  });
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => state === 'active' && latest.current());
    return () => listener.remove();
  }, []);
}
