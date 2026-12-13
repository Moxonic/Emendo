import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useT, tEn } from '../i18n';
import { subscribeWriting, saveDraft, submitForGrading } from '../data/writings';
import { getPrompt } from '../content/prompts';
import type { Writing } from '../types';
import Spinner from '../components/Spinner';

const AUTOSAVE_MS = 1200;

function countWords(s: string): number {
  const m = s.trim().match(/\S+/g);
  return m ? m.length : 0;
}

export default function Editor() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const t = useT();
  const nav = useNavigate();

  const [writing, setWriting] = useState<Writing | null | undefined>(undefined);
  const [text, setText] = useState('');
  const [showPrompt, setShowPrompt] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [saved, setSaved] = useState<'saved' | 'saving' | null>(null);
  const seeded = useRef(false);
  const timer = useRef<number>();
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!user) return;
    return subscribeWriting(user.uid, id, (w) => {
      setWriting(w);
      if (w && !seeded.current) {
        setText(w.draft || w.text || '');
        seeded.current = true;
      }
    });
  }, [user, id]);

  // A correction in flight owns the text; anything else can be carried on,
  // including a graded one — that's how you get corrections as you go.
  useEffect(() => {
    if (writing && writing.status === 'grading') {
      nav(`/results/${id}`, { replace: true });
    }
  }, [writing, id, nav]);

  function onChange(v: string) {
    setText(v);
    setSaved('saving');
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      if (!user) return;
      try {
        await saveDraft(user.uid, id, v);
        setSaved('saved');
      } catch (e) {
        console.error('[emendo] autosave failed', e);
        setSaved(null);
      }
    }, AUTOSAVE_MS);
  }

  // Leaving within the autosave delay must not lose the last words.
  const latest = useRef({ text: '', dirty: false });
  latest.current = { text, dirty: saved === 'saving' };
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (user && latest.current.dirty) {
        saveDraft(user.uid, id, latest.current.text).catch((e) =>
          console.error('[emendo] final save failed', e),
        );
      }
    },
    [user, id],
  );

  async function submit() {
    if (!user || !writing || countWords(text) < 20) return;
    setSubmitting(true);
    window.clearTimeout(timer.current);
    try {
      const token = await user.getIdToken();
      await submitForGrading(user.uid, id, text, token);
      nav(`/results/${id}`);
    } catch (e) {
      console.error(e);
      setSubmitting(false);
    }
  }

  if (writing === undefined) return <Spinner label={t('common.loading')} />;
  if (writing === null)
    return <p className="p-6 text-center text-slate-500">{tEn('common.notFound')}</p>;

  const prompt = getPrompt(writing.promptId);
  const hasPrompt = Boolean(writing.promptText?.trim());
  const words = countWords(text);
  const range = prompt?.words;
  const enough = words >= 20;
  // The first line is the heading (and the title); the rest is the body.
  const nl = text.indexOf('\n');
  const hasBody = nl >= 0;
  const heading = hasBody ? text.slice(0, nl) : text;
  const body = hasBody ? text.slice(nl + 1) : '';

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center justify-between">
          <h2 className="truncate text-base font-semibold text-slate-700">{writing.topic || writing.title}</h2>
          {hasPrompt && (
            <button
              onClick={() => setShowPrompt((v) => !v)}
              className="shrink-0 text-xs text-slate-500 underline"
            >
              {showPrompt ? t('editor.hideTask') : t('editor.showTask')}
            </button>
          )}
        </div>
        {hasPrompt && showPrompt && (
          <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">{writing.promptText}</p>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col bg-white">
        <input
          value={heading}
          onChange={(e) =>
            onChange(e.target.value.replace(/\n/g, ' ') + (hasBody ? '\n' + body : ''))
          }
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if (!hasBody) onChange(heading + '\n');
            bodyRef.current?.focus();
          }}
          placeholder={t('editor.headingPlaceholder')}
          className="border-b border-slate-100 px-4 pb-2 pt-4 text-xl font-semibold text-slate-800 outline-none placeholder:font-normal"
          autoFocus={!text}
        />
        <textarea
          ref={bodyRef}
          value={body}
          onChange={(e) => onChange(heading + '\n' + e.target.value)}
          placeholder={t('editor.placeholder')}
          className="min-h-0 flex-1 resize-none p-4 text-[15px] leading-relaxed text-slate-800 outline-none"
          autoFocus={Boolean(text)}
        />
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3">
        <span className="text-xs text-slate-400">
          {t('editor.words', { n: words })}
          {range ? t('editor.goal', { min: range[0], max: range[1] }) : ''}
          {saved === 'saved' ? t('editor.saved') : saved === 'saving' ? t('editor.saving') : ''}
        </span>
        <button
          onClick={submit}
          disabled={!enough || submitting}
          title={enough ? t('editor.submitTitleOk') : t('editor.submitTitleNo')}
          className="rounded-none bg-slate-800 px-5 py-2.5 text-sm font-medium text-white shadow transition active:scale-95 hover:bg-slate-700 disabled:opacity-50"
        >
          {submitting ? t('common.sending') : t('editor.submit')}
        </button>
      </div>
    </div>
  );
}
