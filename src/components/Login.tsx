import { FcGoogle } from 'react-icons/fc';
import { useAuth } from '../auth/AuthContext';
import { useT, tEn } from '../i18n';
import { FiChevronLeft } from 'react-icons/fi';
import Wordmark from './Wordmark';

// The tagline follows the flag you picked. Error messages below stay English
// on purpose — see tEn().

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

      <button
        onClick={signInWithGoogle}
        disabled={!configured}
        title={t('login.googleTitle')}
        className="flex w-64 items-center justify-center gap-3 rounded-none bg-slate-800 px-6 py-3 font-medium tracking-wide text-white transition active:scale-[0.99] hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="flex h-6 w-6 items-center justify-center bg-white">
          <FcGoogle className="h-4 w-4" />
        </span>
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
