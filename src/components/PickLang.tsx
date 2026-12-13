import { useState } from 'react';
import { FiChevronLeft } from 'react-icons/fi';
import { UI_LANGS } from '../i18n/config';
import { useT, type MsgKey } from '../i18n';
import Wordmark from './Wordmark';
import Flag from './Flag';

// First two screens before sign-in: pick the language you want to improve, then
// your native language. Same screen, different question.
export default function PickLang({
  question,
  exclude,
  preselect,
  onPick,
  onBack,
}: {
  question: MsgKey;
  exclude?: string;
  preselect: string;
  onPick: (code: string) => void;
  onBack?: () => void;
}) {
  const t = useT();
  const options = UI_LANGS.filter((l) => l.code !== exclude);
  const [sel, setSel] = useState(
    options.some((l) => l.code === preselect) ? preselect : options[0].code,
  );

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center gap-8 bg-slate-50 px-9 py-12 text-center">
      {onBack && (
        <button
          onClick={onBack}
          title={t('common.back')}
          aria-label={t('common.back')}
          className="absolute left-3 top-3 p-1.5 text-slate-500 hover:bg-slate-100"
        >
          <FiChevronLeft className="h-5 w-5" />
        </button>
      )}

      <Wordmark className="text-2xl font-medium uppercase tracking-[0.32em] text-slate-800" />

      <div className="flex flex-col items-center gap-8">
        <h1 className="max-w-xs text-xl font-medium text-slate-700">{t(question)}</h1>
        <div className="flex flex-col items-stretch gap-3">
          {options.map((l) => {
            const active = l.code === sel;
            return (
              <button
                key={l.code}
                onClick={() => setSel(l.code)}
                aria-pressed={active}
                title={l.english}
                className={`flex w-64 items-center gap-5 border px-5 py-3 text-left transition active:scale-[0.99] ${
                  active
                    ? 'border-slate-800 bg-white'
                    : 'border-slate-200 bg-transparent opacity-60 hover:opacity-100'
                }`}
              >
                <Flag code={l.code} className="h-[54px] w-[80px] shrink-0 ring-1 ring-slate-300" />
                <span className="text-xl text-slate-700">{l.native.replace(/ \(.*\)/, '')}</span>
              </button>
            );
          })}
        </div>
        <button
          onClick={() => onPick(sel)}
          className="w-64 rounded-none bg-slate-800 px-6 py-3 font-medium tracking-wide text-white transition active:scale-[0.99] hover:bg-slate-700"
        >
          {t('langGate.save')}
        </button>
      </div>
    </div>
  );
}
