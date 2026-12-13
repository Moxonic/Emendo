// Learning reminders: an hour of the day plus the weekdays to be reminded on.
// Days are 0 = Monday … 6 = Sunday. Reminders go out on the hour (the sender runs hourly).
export interface Reminder {
  enabled: boolean;
  time: string; // 'HH:00', in the timezone below
  days: number[];
  /** Cards in each mini review. */
  cards: 1 | 3 | 5;
  tz: string; // IANA timezone, so the server knows what "18:00" means for you
}

export const localTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export const DEFAULT_REMINDER: Reminder = {
  enabled: false,
  time: '18:00',
  days: [0, 1, 2, 3, 4, 5, 6],
  cards: 3,
  tz: localTz(),
};

export const CARD_OPTIONS: Reminder['cards'][] = [1, 3, 5];
