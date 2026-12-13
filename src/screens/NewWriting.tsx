import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useI18n, tEn } from '../i18n';
import { createWriting, getWriting } from '../data/writings';
import { subscribePrefs, type Prefs } from '../data/prefs';
import { PROMPTS, getPrompt, localized, type Prompt } from '../content/prompts';

const OWN = '__own__';

export default function NewWriting() {
  const { user } = useAuth();
  const { lang, t } = useI18n();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const attemptOf = params.get('attemptOf') ?? undefined;

  // Writing language and mother tongue come from the choice made at login.
  const [targetLang, setTargetLang] = useState('nb');
  const [motherLang, setMotherLang] = useState(lang);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const motherPicked = useRef(false);
  const titleEdited = useRef(false);
  const [title, setTitle] = useState('');
  const [promptChoice, setPromptChoice] = useState<string>(OWN);
  const [ownPrompt, setOwnPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    return subscribePrefs(user.uid, setPrefs);
  }, [user]);

  // Adopt the mother tongue saved at login, unless this form already has one.
  useEffect(() => {
    if (attemptOf || motherPicked.current || !prefs?.motherLang) return;
    setMotherLang(prefs.motherLang);
    if (prefs.targetLang) setTargetLang(prefs.targetLang);
  }, [prefs, attemptOf]);

  const selectedPrompt: Prompt | undefined = useMemo(
    () => (promptChoice === OWN ? undefined : getPrompt(promptChoice)),
    [promptChoice],
  );

  // Prefill from the task being re-attempted (blank editor, same setup).
  useEffect(() => {
    if (!attemptOf || !user) return;
    let cancelled = false;
    getWriting(user.uid, attemptOf).then((w) => {
      if (!w || cancelled) return;
      motherPicked.current = true;
      setMotherLang(w.motherLang);
      setTargetLang(w.targetLang);
      titleEdited.current = true;
      setTitle(w.title);
      if (w.promptId && getPrompt(w.promptId)) {
        setPromptChoice(w.promptId);
      } else if (w.promptText) {
        setPromptChoice(OWN);
        setOwnPrompt(w.promptText);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [attemptOf, user]);

  // Task title + text are shown in the writing language, so the assignment is in
  // the language the answer will be written in.
  const promptText =
    promptChoice === OWN
      ? ownPrompt.trim()
      : selectedPrompt
        ? localized(selectedPrompt.text, targetLang)
        : '';
  // The title follows the topic until the writer types their own.
  const suggestedTitle =
    promptChoice === OWN
      ? ownPrompt.trim().split(/\s+/).slice(0, 6).join(' ').replace(/[.,:;!?]+$/, '')
      : selectedPrompt
        ? localized(selectedPrompt.title, targetLang)
        : '';
  useEffect(() => {
    if (!titleEdited.current) setTitle(suggestedTitle);
  }, [suggestedTitle]);

  // Your own task is free-form: the text is optional, so a title is enough to
  // start. A built-in task always has text, so it only needs the title too.
  const canStart = Boolean(title.trim()) && (promptChoice === OWN || Boolean(promptText));

  async function start() {
    if (!user || !canStart) return;
    setBusy(true);
    setError(null);
    try {
      const id = await createWriting(user.uid, {
        title,
        targetLang,
        motherLang,
        promptId: promptChoice === OWN ? undefined : promptChoice,
        promptText,
        attemptOf,
      });
      nav(`/write/${id}`);
    } catch (e) {
      console.error(e);
      setError(tEn('new.createError'));
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-5 p-5">
      <h2 className="text-lg font-semibold text-slate-700">
        {attemptOf ? t('new.titleRetry') : t('new.title')}
      </h2>

      <label className="flex flex-col gap-1 text-sm text-slate-600">
        {t('new.task')}
        <select
          value={promptChoice}
          onChange={(e) => setPromptChoice(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2"
        >
          <optgroup label={t('new.taskEmail')}>
            {PROMPTS.filter((p) => p.kind === 'epost').map((p) => (
              <option key={p.id} value={p.id}>
                {localized(p.title, targetLang)}
              </option>
            ))}
          </optgroup>
          <optgroup label={t('new.taskEssay')}>
            {PROMPTS.filter((p) => p.kind === 'drofting').map((p) => (
              <option key={p.id} value={p.id}>
                {localized(p.title, targetLang)}
              </option>
            ))}
          </optgroup>
          <option value={OWN}>{t('new.ownTask')}</option>
        </select>
      </label>

      {promptChoice === OWN ? (
        <textarea
          value={ownPrompt}
          onChange={(e) => setOwnPrompt(e.target.value)}
          placeholder={t('new.ownTaskPlaceholder')}
          rows={3}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        />
      ) : (
        <div className="rounded-lg bg-white p-3 text-sm text-slate-600 ring-1 ring-slate-200">
          <p>{selectedPrompt && localized(selectedPrompt.text, targetLang)}</p>
          {selectedPrompt && (
            <p className="mt-2 text-xs text-slate-400">
              {t('new.recommendedLength', {
                min: selectedPrompt.words[0],
                max: selectedPrompt.words[1],
              })}
            </p>
          )}
        </div>
      )}

      <label className="flex flex-col gap-1 text-sm text-slate-600">
        {t('new.textTitle')}
        <input
          value={title}
          onChange={(e) => {
            titleEdited.current = true;
            setTitle(e.target.value);
          }}
          placeholder={t('new.textTitlePlaceholder')}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2"
        />
      </label>

      {error && <p className="text-sm text-red-700">{error}</p>}

      <button
        onClick={start}
        disabled={!canStart || busy}
        className="rounded-none bg-slate-800 px-6 py-3 font-medium text-white shadow-lg transition active:scale-95 hover:bg-slate-700 disabled:opacity-50"
      >
        {busy ? t('new.creating') : t('new.start')}
      </button>
    </div>
  );
}
