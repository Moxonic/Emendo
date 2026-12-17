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

      <div className="flex flex-col items-center gap-10">
        <h1 className="max-w-xs text-xl font-medium text-slate-700">{t(question)}</h1>

        {/* The chosen flag grows, the rest shrink; sizes animate between picks. */}
        <div className="flex h-[75px] items-center justify-center gap-3">
          {options.map((l) => {
            const active = l.code === sel;
            return (
              <button
                key={l.code}
                onClick={() => setSel(l.code)}
                aria-pressed={active}
                aria-label={l.english}
                title={l.english}
                className={`shrink-0 overflow-hidden rounded-[10px] shadow-md outline-none transition-all duration-300 ease-out focus-visible:ring-2 focus-visible:ring-slate-800 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 motion-reduce:transition-none ${
                  active
                    ? 'h-[75px] w-[112px] opacity-100'
                    : 'h-8 w-12 opacity-50 hover:opacity-100'
                }`}
              >
                <Flag code={l.code} className="h-full w-full" />
              </button>
            );
          })}
        </div>

        <p key={sel} className="h-8 animate-fade-up text-2xl font-medium leading-8 text-slate-800">
          {options.find((l) => l.code === sel)?.native.replace(/ \(.*\)/, '')}
        </p>

        <button
          onClick={() => onPick(sel)}
          className="w-64 rounded-full bg-emerald-600 px-6 py-3.5 font-medium tracking-wide text-white shadow-md transition active:scale-[0.97] hover:bg-emerald-700"
        >
          {t('langGate.save')}
        </button>
      </div>
    </div>
  );
}
