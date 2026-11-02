// Web preview: there are no home-screen widgets or scheduled notifications, so these do nothing.
// The Android versions live in phone-sync.android.ts.

/** Keeps widgets and reminder notifications in step with the saved data. Returns a stop function. */
export const startPhoneSync = () => () => {};
/** Asks for notification permission at a moment that explains itself. Resolves to whether reminders can show. */
export const askForReminders = async () => false;
/** Opens the subscription a tapped reminder was about. */
export function useReminderTaps() {}
