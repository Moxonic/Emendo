import { FcGoogle } from 'react-icons/fc';
import { useAuth } from '../auth/AuthContext';
import { useT, tEn, type MsgKey } from '../i18n';
import { FiChevronLeft } from 'react-icons/fi';
import Wordmark from './Wordmark';

// The pitch follows the flag you pick: having just said which language you
// speak, being told what the app does in that language is the point. Error
// messages below stay English on purpose — see tEn().
const STEP_KEYS: [MsgKey, MsgKey][] = [
  ['login.step1.name', 'login.step1.body'],
  ['login.step2.name', 'login.step2.body'],
  ['login.step3.name', 'login.step3.body'],
];

export default function Login({ onBack }: { onBack: () => void }) {
  const { signInWithGoogle, configured, error } = useAuth();
  const t = useT();

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center gap-8 bg-slate-50 px-9 py-12 text-center">
      <button
        onClick={onBack}
        title={t('common.back')}
        aria-label={t('common.back')}
        className="absolute left-3 top-3 p-1.5 text-slate-500 hover:bg-slate-100"
      >
        <FiChevronLeft className="h-5 w-5" />
      </button>
      <div className="flex flex-col items-center gap-4">
        <Wordmark className="text-2xl font-medium uppercase tracking-[0.32em] text-slate-800" />

        <span className="h-px w-10 bg-slate-300" />
        <p className="max-w-xs text-sm leading-relaxed text-slate-500">{t('login.tagline')}</p>
      </div>

      <ol className="flex max-w-xs flex-col gap-4 text-left text-sm leading-relaxed text-slate-600">
        {STEP_KEYS.map(([nameKey, bodyKey], i) => (
          <li key={nameKey} className="flex gap-3">
            <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center border border-slate-300 text-[11px] font-medium text-slate-500">
              {i + 1}
            </span>
            <span>
              <span className="font-semibold text-slate-800">{t(nameKey)}</span> — {t(bodyKey)}
            </span>
          </li>
        ))}
      </ol>

      <button
        onClick={signInWithGoogle}
        disabled={!configured}
        title={t('login.googleTitle')}
        className="flex items-center gap-3 rounded-none border border-slate-300 bg-white px-6 py-3 font-medium text-slate-800 shadow-sm transition active:scale-[0.98] hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <FcGoogle className="h-5 w-5" />
        {t('login.google')}
      </button>

      {!configured && <p className="max-w-xs text-sm text-red-700">{tEn('login.notConfigured')}</p>}
      {error && (
        <p className="max-w-xs text-sm text-red-700">
          {tEn('login.failed', { message: error.message })}
        </p>
      )}
    </div>
  );
}
