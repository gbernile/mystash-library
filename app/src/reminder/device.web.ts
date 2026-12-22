import type { Reminder } from './plan';

/** Browsers can't hold a notification for tomorrow, so reminders belong to the phone app. */
export const canRemind = false;
export const askToRemind = async () => false;
export const setReminders = (_plan: Reminder[]) => {};
export const useReminderTap = (_open: () => void) => {};
export const useReturn = (_then: () => void) => {};
