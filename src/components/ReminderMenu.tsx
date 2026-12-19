import { useEffect, useRef, useState } from 'react';
import { FiClock } from 'react-icons/fi';
import { useAuth } from '../auth/AuthContext';
import { useI18n, type MsgKey } from '../i18n';
import { subscribePrefs, savePrefs } from '../data/prefs';
import { DEFAULT_REMINDER, localTz, type Reminder } from '../lib/reminder';

// How often reminders go out; days are 0 = Monday … 6 = Sunday.
const FREQUENCIES: { key: MsgKey; days: number[] }[] = [
  { key: 'reminder.freq.daily', days: [0, 1, 2, 3, 4, 5, 6] },
  { key: 'reminder.freq.weekdays', days: [0, 1, 2, 3, 4] },
  { key: 'reminder.freq.mwf', days: [0, 2, 4] },
  { key: 'reminder.freq.weekly', days: [0] },
];

/** Clock button in the header with a popup for setting learning reminders. */
export default function ReminderMenu() {
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [rem, setRem] = useState<Reminder>(DEFAULT_REMINDER);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    return subscribePrefs(user.uid, (p) => setRem(p.reminder ?? DEFAULT_REMINDER));
  }, [user]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function update(patch: Partial<Reminder>) {
    // Always 3 cards per reminder; you choose the time and how often.
    const next = { ...rem, ...patch, cards: DEFAULT_REMINDER.cards, tz: localTz() };
    setRem(next);
    if (user) savePrefs(user.uid, { reminder: next }).catch((e) => console.error(e));
  }

  const toggle = () => update({ enabled: !rem.enabled });

  const hour = parseInt(rem.time, 10) || 0;
  const hourLabel = (h: number) =>
    new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' }).format(
      new Date(2024, 0, 1, h, 0),
    );

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        title={t('reminder.title')}
        aria-label={t('reminder.title')}
        className="relative rounded-none p-1.5 text-slate-500 hover:bg-slate-100"
      >
        <FiClock className="h-5 w-5" />
        {rem.enabled && (
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-emerald-600" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-72 rounded-none border border-slate-200 bg-white p-3 shadow-lg">
          <p className="mb-3 text-sm font-semibold text-slate-700">{t('reminder.title')}</p>

          <label className="mb-3 flex cursor-pointer items-center justify-between text-sm text-slate-600">
            {t('reminder.on')}
            <input type="checkbox" checked={rem.enabled} onChange={toggle} className="h-4 w-4" />
          </label>

          <div className={rem.enabled ? '' : 'pointer-events-none opacity-40'}>
            <p className="mb-1 text-sm text-slate-600">{t('reminder.days')}</p>
            <div className="mb-3 grid grid-cols-2 gap-1.5">
              {FREQUENCIES.map((f) => {
                const on = f.days.join() === rem.days.join();
                return (
                  <button
                    key={f.key}
                    onClick={() => update({ days: f.days })}
                    aria-pressed={on}
                    className={`rounded-full px-2 py-1.5 text-xs transition ${
                      on
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {t(f.key)}
                  </button>
                );
              })}
            </div>

            <label className="flex items-center justify-between text-sm text-slate-600">
              {t('reminder.time')}
              <select
                value={hour}
                onChange={(e) => update({ time: String(e.target.value).padStart(2, '0') + ':00' })}
                className="border border-slate-300 bg-white px-2 py-1"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </label>

          </div>

          <p className="mt-3 text-xs text-slate-400">{t('reminder.note')}</p>
          {user?.email && <p className="mt-1 text-xs text-slate-500">{user.email}</p>}
        </div>
      )}
    </div>
  );
}
