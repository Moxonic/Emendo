import { useEffect } from 'react';
import { FiX } from 'react-icons/fi';
import { useT, type MsgKey } from '../i18n';
import type { Grade } from '../types';

const CAT_KEYS: Record<keyof Grade['categories'], MsgKey> = {
  content: 'results.cat.content',
  grammar: 'results.cat.grammar',
  vocabulary: 'results.cat.vocabulary',
  spelling: 'results.cat.spelling',
};

/** "B2" fits a circle; "Rett under B2" doesn't, so split off the level code. */
function splitLevel(cefr: string) {
  const code = cefr.match(/[ABC][12]/)?.[0];
  return { code, note: code && cefr.trim() !== code ? cefr : null };
}

/**
 * The estimated level as a green circle with a small "i": tapping it opens the
 * feedback. `size` lg is the results header, sm is a row in My texts.
 */
export function LevelCircle({
  grade,
  size = 'lg',
  onClick,
}: {
  grade: Grade;
  size?: 'lg' | 'sm';
  onClick: () => void;
}) {
  const t = useT();
  const { code, note } = splitLevel(grade.cefr);
  const big = size === 'lg';
  return (
    <button
      onClick={onClick}
      title={t('results.estimatedLevel')}
      aria-label={t('results.estimatedLevel')}
      aria-haspopup="dialog"
      className="flex shrink-0 flex-col items-center gap-1"
    >
      <div className="relative">
        <div
          className={`flex items-center justify-center rounded-full border-2 border-emerald-600 bg-emerald-500 transition hover:bg-emerald-600 ${
            big ? 'h-16 w-16' : 'h-12 w-12'
          }`}
        >
          <span
            className={`font-semibold text-white ${
              code ? (big ? 'text-xl' : 'text-base') : 'px-1 text-center text-[10px] leading-tight'
            }`}
          >
            {code ?? grade.cefr}
          </span>
        </div>
        <span
          aria-hidden="true"
          className={`absolute -right-1 -top-1 flex items-center justify-center rounded-full border border-slate-300 bg-white font-serif font-semibold italic leading-none text-slate-600 ${
            big ? 'h-5 w-5 text-xs' : 'h-4 w-4 text-[10px]'
          }`}
        >
          i
        </span>
      </div>
      {big && note && (
        <span className="max-w-[5rem] text-center text-[10px] leading-tight text-slate-400">
          {note}
        </span>
      )}
    </button>
  );
}

/** Popup with the full assessment: categories, what went well, what to check. */
export function FeedbackModal({ grade, onClose }: { grade: Grade; onClose: () => void }) {
  const t = useT();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('results.estimatedLevel')}
        onClick={(e) => e.stopPropagation()}
        className="max-h-full w-full max-w-sm overflow-y-auto border border-slate-200 bg-white"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400">
              {t('results.estimatedLevel')}
            </p>
            <p className="text-lg font-semibold text-slate-800">{grade.cefr}</p>
          </div>
          <button
            onClick={onClose}
            aria-label={t('common.done')}
            title={t('common.done')}
            className="p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <FiX className="h-5 w-5" />
          </button>
        </div>
        <div>
          {(Object.keys(CAT_KEYS) as (keyof Grade['categories'])[]).map((k) => (
            <div key={k} className="border-b border-slate-100 px-4 py-3 text-sm last:border-b-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400">
                {t(CAT_KEYS[k])}
              </p>
              <p className="mt-0.5 text-slate-700">{grade.categories[k]}</p>
            </div>
          ))}
        </div>
        <div className="m-4 border-l-2 border-emerald-400 px-4 py-3">
          <p className="mb-1 text-sm font-semibold text-slate-800">{t('results.didWell')}</p>
          <ul className="list-disc pl-5 text-sm text-slate-600">
            {grade.positives.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
        <div className="m-4 border-l-2 border-amber-400 px-4 py-3">
          <p className="mb-1 text-sm font-semibold text-slate-800">{t('results.checkThis')}</p>
          <ul className="list-disc pl-5 text-sm text-slate-600">
            {grade.improve.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
