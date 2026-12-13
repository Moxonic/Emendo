import { useEffect, useRef, useState } from 'react';
import { FiClock } from 'react-icons/fi';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n';
import { subscribePrefs, savePrefs } from '../data/prefs';
import {
  disablePush,
  enablePush,
  isPushOn,
  needsHomeScreenInstall,
  pushSupported,
} from '../data/push';
import { CARD_OPTIONS, DEFAULT_REMINDER, localTz, type Reminder } from '../lib/reminder';

/** Clock button in the header with a popup for setting learning reminders. */
export default function ReminderMenu() {
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const [rem, setRem] = useState<Reminder>(DEFAULT_REMINDER);
  const [deviceOn, setDeviceOn] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    return subscribePrefs(user.uid, (p) => setRem(p.reminder ?? DEFAULT_REMINDER));
  }, [user]);

  useEffect(() => {
    if (open) isPushOn().then(setDeviceOn);
  }, [open]);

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
    const next = { ...rem, ...patch, tz: localTz() };
    setRem(next);
    if (user) savePrefs(user.uid, { reminder: next }).catch((e) => console.error(e));
  }

  /** Subscribe this device; report why if that isn't possible. */
  async function turnOnHere(): Promise<boolean> {
    if (!user) return false;
    setProblem(null);
    if (needsHomeScreenInstall()) {
      setProblem(t('reminder.installHint'));
      return false;
    }
    if (!pushSupported) {
      setProblem(t('reminder.unsupported'));
      return false;
    }
    try {
      if (await enablePush(user.uid)) {
        setDeviceOn(true);
        return true;
      }
      setProblem(t('reminder.denied'));
    } catch (e) {
      console.error('[emendo] enabling push failed', e);
      setProblem(t('reminder.unsupported'));
    }
    return false;
  }

  async function toggle() {
    if (rem.enabled) {
      update({ enabled: false });
      if (user) await disablePush(user.uid).catch((e) => console.error(e));
      setDeviceOn(false);
      return;
    }
    if (await turnOnHere()) update({ enabled: true });
  }

  const hour = parseInt(rem.time, 10) || 0;
  const hourLabel = (h: number) =>
    new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' }).format(
      new Date(2024, 0, 1, h, 0),
    );
  // 2024-01-01 was a Monday.
  const dayName = (d: number) =>
    new Intl.DateTimeFormat(lang, { weekday: 'short' }).format(new Date(2024, 0, 1 + d));

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        title={t('reminder.title')}
        aria-label={t('reminder.title')}
        className={`rounded-none p-1.5 hover:bg-slate-100 ${rem.enabled ? 'text-slate-800' : 'text-slate-500'}`}
      >
        <FiClock className="h-5 w-5" />
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-72 rounded-none border border-slate-200 bg-white p-3 shadow-lg">
          <p className="mb-3 text-sm font-semibold text-slate-700">{t('reminder.title')}</p>

          <label className="mb-3 flex cursor-pointer items-center justify-between text-sm text-slate-600">
            {t('reminder.on')}
            <input type="checkbox" checked={rem.enabled} onChange={toggle} className="h-4 w-4" />
          </label>

          <div className={rem.enabled ? '' : 'pointer-events-none opacity-40'}>
            <label className="mb-3 flex items-center justify-between text-sm text-slate-600">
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

            <p className="mb-1 text-sm text-slate-600">{t('reminder.days')}</p>
            <div className="mb-3 flex gap-1">
              {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                const on = rem.days.includes(d);
                return (
                  <button
                    key={d}
                    onClick={() =>
                      update({
                        days: on ? rem.days.filter((x) => x !== d) : [...rem.days, d].sort(),
                      })
                    }
                    aria-pressed={on}
                    className={`flex-1 py-1.5 text-xs ${on ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500'}`}
                  >
                    {dayName(d).slice(0, 2)}
                  </button>
                );
              })}
            </div>

            <p className="mb-1 text-sm text-slate-600">{t('reminder.cards')}</p>
            <div className="flex gap-1">
              {CARD_OPTIONS.map((n) => (
                <button
                  key={n}
                  onClick={() => update({ cards: n })}
                  aria-pressed={rem.cards === n}
                  className={`flex-1 py-1.5 text-sm ${rem.cards === n ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-500'}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {rem.enabled && !deviceOn && (
            <button
              onClick={turnOnHere}
              className="mt-3 w-full bg-slate-100 py-2 text-sm text-slate-700 hover:bg-slate-200"
            >
              {t('reminder.enableHere')}
            </button>
          )}
          {problem && <p className="mt-2 text-xs text-red-600">{problem}</p>}
          <details className="mt-3 text-xs text-slate-500">
            <summary className="cursor-pointer font-medium text-slate-600">
              {t('reminder.howTitle')}
            </summary>
            <ol className="mt-2 list-decimal space-y-1.5 pl-4">
              <li>{t('reminder.how1')}</li>
              <li>{t('reminder.how2')}</li>
              <li>{t('reminder.how3')}</li>
              <li>{t('reminder.how4')}</li>
            </ol>
          </details>
          <p className="mt-3 text-xs text-slate-400">{t('reminder.note')}</p>
        </div>
      )}
    </div>
  );
}
