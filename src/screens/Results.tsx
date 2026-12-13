import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiX } from 'react-icons/fi';
import { useAuth } from '../auth/AuthContext';
import { useI18n, tEn, type MsgKey } from '../i18n';
import { subscribeWriting, retryGrading, markWritingError } from '../data/writings';
import type { Writing } from '../types';
import Spinner from '../components/Spinner';
import NikolhausLoader from '../components/NikolhausLoader';
import DiffText from '../components/DiffText';

const CAT_KEYS: Record<string, MsgKey> = {
  content: 'results.cat.content',
  grammar: 'results.cat.grammar',
  vocabulary: 'results.cat.vocabulary',
  spelling: 'results.cat.spelling',
};

export default function Results() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const { t, tp } = useI18n();
  const nav = useNavigate();
  const [writing, setWriting] = useState<Writing | null | undefined>(undefined);
  const [view, setView] = useState<'corrected' | 'yours'>('corrected');
  const [slow, setSlow] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [levelOpen, setLevelOpen] = useState(false);
  const graceStart = useRef<number | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeWriting(user.uid, id, setWriting);
  }, [user, id]);

  // Watchdog: if grading hasn't finished after 2 min, stop waiting so the user
  // isn't stuck on a spinner forever (e.g. the function never ran).
  useEffect(() => {
    if (writing?.status !== 'grading') {
      graceStart.current = null;
      setSlow(false);
      return;
    }
    if (graceStart.current == null) graceStart.current = Date.now();
    const softId = window.setTimeout(() => setSlow(true), 25_000);
    const hardId = window.setTimeout(() => {
      if (user) markWritingError(user.uid, id, tEn('results.watchdogError'));
    }, 120_000);
    return () => {
      window.clearTimeout(softId);
      window.clearTimeout(hardId);
    };
  }, [writing?.status, user, id, t]);

  useEffect(() => {
    if (!levelOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setLevelOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [levelOpen]);

  async function doRetry() {
    if (!user) return;
    setRetrying(true);
    try {
      await retryGrading(user.uid, id, await user.getIdToken());
    } finally {
      setRetrying(false);
    }
  }

  if (writing === undefined) return <Spinner label={t('common.loading')} />;
  if (writing === null)
    return <p className="p-6 text-center text-slate-500">{tEn('common.notFound')}</p>;

  if (writing.status === 'grading') {
    return (
      <div className="flex flex-col items-center p-6 text-center">
        <h2 className="mb-1 text-lg font-semibold text-slate-700">{writing.title}</h2>
        <div className="flex flex-col items-center gap-3 py-10 text-slate-500">
          <NikolhausLoader className="text-slate-700" size={180} />
          <span className="text-sm">{t('results.gradingTitle')}</span>
        </div>
        {slow && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <p className="text-sm text-slate-500">{t('results.tooLong')}</p>
            <div className="flex gap-2">
              <button
                onClick={doRetry}
                disabled={retrying}
                className="rounded-none bg-slate-800 px-4 py-2 text-sm text-white disabled:opacity-50"
              >
                {retrying ? t('common.sending') : t('common.retry')}
              </button>
              <button
                onClick={() =>
                  user &&
                  markWritingError(user.uid, id, tEn('results.cancelled')).then(() =>
                    nav(`/write/${id}`),
                  )
                }
                className="rounded-none bg-white px-4 py-2 text-sm text-slate-600 ring-1 ring-slate-200"
              >
                {t('common.cancel')}
              </button>
            </div>
            <p className="mt-1 max-w-xs text-xs text-slate-400">{tEn('results.devHint')}</p>
          </div>
        )}
      </div>
    );
  }

  if (writing.status === 'error') {
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center">
        <p className="text-slate-700">{writing.errorMessage || tEn('results.genericError')}</p>
        <div className="flex gap-2">
          <button
            onClick={doRetry}
            disabled={retrying}
            className="rounded-none bg-slate-800 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {retrying ? t('common.sending') : t('common.retry')}
          </button>
          <Link
            to={`/write/${id}`}
            className="rounded-none bg-white px-5 py-2.5 text-sm font-medium text-slate-600 ring-1 ring-slate-200"
          >
            {t('results.backToText')}
          </Link>
        </div>
      </div>
    );
  }

  if (writing.status === 'draft' || !writing.grade) {
    return (
      <div className="flex flex-col items-center gap-3 p-8 text-center text-slate-500">
        <p>{t('results.notSubmitted')}</p>
        <Link
          to={`/write/${id}`}
          className="rounded-none bg-slate-800 px-5 py-2.5 text-sm font-medium text-white"
        >
          {t('results.openInEditor')}
        </Link>
      </div>
    );
  }

  const g = writing.grade;
  // "B2" fits a circle; "Rett under B2" doesn't, so the circle gets the level code
  // and any extra wording goes in a caption under it.
  const level = g.cefr.match(/[ABC][12]/)?.[0];
  const levelNote = level && g.cefr.trim() !== level ? g.cefr : null;

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 p-5">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-slate-800">{writing.title}</h2>
          <p className="text-xs text-slate-400">{t('results.subtitle')}</p>
        </div>
        <button
          onClick={() => setLevelOpen(true)}
          title={t('results.estimatedLevel')}
          aria-label={t('results.estimatedLevel')}
          aria-haspopup="dialog"
          className="flex shrink-0 flex-col items-center gap-1"
        >
          <div className="relative">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-emerald-600 bg-emerald-500 transition hover:bg-emerald-600">
              <span
                className={`font-semibold text-white ${level ? 'text-xl' : 'px-1 text-center text-xs leading-tight'}`}
              >
                {level ?? g.cefr}
              </span>
            </div>
            <span
              aria-hidden="true"
              className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 bg-white font-serif text-xs italic font-semibold leading-none text-slate-600"
            >
              i
            </span>
          </div>
          {levelNote && (
            <span className="max-w-[5rem] text-center text-[10px] leading-tight text-slate-400">
              {levelNote}
            </span>
          )}
        </button>
      </header>

      <section className="border border-slate-200 bg-white p-4">
        <div className="mb-3 flex gap-2 text-xs">
          <button
            onClick={() => setView('corrected')}
            className={`rounded-none px-3 py-1 ${
              view === 'corrected' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {t('results.viewCorrected')}
          </button>
          <button
            onClick={() => setView('yours')}
            className={`rounded-none px-3 py-1 ${
              view === 'yours' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            {t('results.viewYours')}
          </button>
        </div>
        <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800">
          {view === 'corrected' ? (
            <DiffText from={writing.text} to={g.correctedText} />
          ) : (
            writing.text
          )}
        </p>
      </section>

      {writing.mistakeCount > 0 ? (
        <Link
          to={`/review/${id}`}
          className="rounded-none bg-slate-800 px-5 py-3 text-center font-medium text-white transition active:scale-[0.99] hover:bg-slate-700"
        >
          {tp('results.reviewN', writing.mistakeCount)}
        </Link>
      ) : (
        <p className="text-center text-sm text-slate-500">{t('results.noMistakes')}</p>
      )}

      <div className="flex flex-col gap-2">
        <Link
          to={`/write/${id}`}
          className="rounded-none border border-slate-200 bg-white px-5 py-3 text-center font-medium text-slate-700 hover:bg-slate-50"
        >
          {t('texts.keepWriting')}
        </Link>
        <button
          onClick={() => nav(`/new?attemptOf=${id}`)}
          className="rounded-none border border-slate-200 bg-white px-5 py-3 text-center font-medium text-slate-700 hover:bg-slate-50"
        >
          {t('results.tryAgain')}
        </button>
      </div>

      {levelOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-5"
          onClick={() => setLevelOpen(false)}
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
                <p className="text-lg font-semibold text-slate-800">{g.cefr}</p>
              </div>
              <button
                onClick={() => setLevelOpen(false)}
                aria-label={t('common.done')}
                title={t('common.done')}
                className="p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <FiX className="h-5 w-5" />
              </button>
            </div>
            <div>
              {(Object.keys(CAT_KEYS) as (keyof typeof g.categories)[]).map((k) => (
                <div
                  key={k}
                  className="border-b border-slate-100 px-4 py-3 text-sm last:border-b-0"
                >
                  <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-400">
                    {t(CAT_KEYS[k])}
                  </p>
                  <p className="mt-0.5 text-slate-700">{g.categories[k]}</p>
                </div>
              ))}
            </div>
            <div className="m-4 border-l-2 border-emerald-400 px-4 py-3">
              <p className="mb-1 text-sm font-semibold text-slate-800">{t('results.didWell')}</p>
              <ul className="list-disc pl-5 text-sm text-slate-600">
                {g.positives.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>

            <div className="m-4 border-l-2 border-amber-400 px-4 py-3">
              <p className="mb-1 text-sm font-semibold text-slate-800">{t('results.checkThis')}</p>
              <ul className="list-disc pl-5 text-sm text-slate-600">
                {g.improve.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
