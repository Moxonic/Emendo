import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiTrash2, FiEdit2, FiLayers } from 'react-icons/fi';
import { useAuth } from '../auth/AuthContext';
import { useI18n, type MsgKey } from '../i18n';
import { subscribeWritings, deleteWriting } from '../data/writings';
import type { Writing } from '../types';
import Spinner from '../components/Spinner';
import { LevelCircle, FeedbackModal } from '../components/Feedback';

const DATE_LOCALE: Record<string, string> = { nb: 'nb-NO' };

function fmtDate(ms: number, lang: string): string {
  const locale = DATE_LOCALE[lang] ?? lang;
  try {
    return new Date(ms).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return new Date(ms).toLocaleDateString('en', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
}

const STATUS_KEY: Record<Writing['status'], MsgKey> = {
  graded: 'texts.status.graded',
  grading: 'texts.status.grading',
  error: 'texts.status.error',
  draft: 'texts.status.draft',
};

export default function TextsList() {
  const { user } = useAuth();
  const { lang, t, tp } = useI18n();
  const [writings, setWritings] = useState<Writing[] | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedbackId, setFeedbackId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeWritings(user.uid, setWritings);
  }, [user]);

  function statusLabel(w: Writing): string {
    if (w.status === 'graded') return w.grade?.cefr ?? t('texts.status.graded');
    return t(STATUS_KEY[w.status]);
  }

  async function onDelete(id: string) {
    if (!user) return;
    setDeletingId(id);
    try {
      await deleteWriting(user.uid, id);
      // The onSnapshot listener drops the row once it's gone.
    } catch (e) {
      console.error('[emendo] deleteWriting failed', e);
    } finally {
      setDeletingId(null);
      setConfirmId(null);
    }
  }

  if (writings === null) return <Spinner label={t('common.loading')} />;

  if (writings.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 p-10 text-center text-slate-500">
        <p>{t('texts.empty')}</p>
        <Link
          to="/new"
          className="rounded-none bg-slate-800 px-5 py-2.5 text-sm font-medium text-white"
        >
          {t('texts.writeFirst')}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 p-4">
      <h2 className="px-1 text-lg font-semibold text-slate-700">{t('texts.heading')}</h2>
      {writings.map((w) => (
        <div key={w.id} className="border border-slate-200 bg-white p-3">
          <div className="flex items-center gap-3">
            {w.status === 'graded' && w.grade?.cefr ? (
              <LevelCircle grade={w.grade} size="sm" onClick={() => setFeedbackId(w.id)} />
            ) : (
              <Link
                to={w.status === 'grading' ? `/results/${w.id}` : `/write/${w.id}`}
                title={statusLabel(w)}
                aria-label={statusLabel(w)}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-slate-300 text-lg text-slate-400"
              >
                ?
              </Link>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-800">{w.title}</p>
              <p className="truncate text-xs text-slate-400">
                {fmtDate(w.createdAt, lang)}
                {w.status !== 'graded' ? ` · ${statusLabel(w)}` : ''}
                {w.attemptOf ? ` · ${t('texts.newAttempt')}` : ''}
              </p>
            </div>

            {confirmId !== w.id && (
              <div className="flex shrink-0 items-center gap-1.5">
                {w.status === 'graded' && w.mistakeCount > 0 && (
                  <Link
                    to={`/review/${w.id}`}
                    title={`${t('texts.reviewMistakes')} · ${tp('texts.nMistakes', w.mistakeCount)}`}
                    aria-label={t('texts.reviewMistakes')}
                    className="relative flex h-9 w-9 items-center justify-center rounded-full bg-slate-800 text-white hover:bg-slate-700"
                  >
                    <FiLayers className="h-4 w-4" />
                    <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-semibold leading-none text-white">
                      {w.mistakeCount}
                    </span>
                  </Link>
                )}
                {w.status !== 'grading' && (
                  <Link
                    to={`/write/${w.id}`}
                    title={t('texts.keepWriting')}
                    aria-label={t('texts.keepWriting')}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    <FiEdit2 className="h-4 w-4" />
                  </Link>
                )}
                <button
                  onClick={() => setConfirmId(w.id)}
                  title={t('texts.delete')}
                  aria-label={t('texts.delete')}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  <FiTrash2 className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {confirmId === w.id && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
              <span className="text-slate-600">{t('texts.deleteConfirm')}</span>
              <button
                onClick={() => onDelete(w.id)}
                disabled={deletingId === w.id}
                className="rounded-none bg-red-600 px-3 py-1 text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deletingId === w.id ? t('common.sending') : t('texts.delete')}
              </button>
              <button
                onClick={() => setConfirmId(null)}
                className="rounded-none bg-slate-100 px-3 py-1 text-slate-600 hover:bg-slate-200"
              >
                {t('common.cancel')}
              </button>
            </div>
          )}
        </div>
      ))}

      {(() => {
        const fb = writings.find((w) => w.id === feedbackId);
        return fb?.grade ? (
          <FeedbackModal grade={fb.grade} onClose={() => setFeedbackId(null)} />
        ) : null;
      })()}
    </div>
  );
}
