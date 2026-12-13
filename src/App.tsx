import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { I18nProvider } from './i18n';
import { translate } from './i18n/messages';
import { subscribePrefs, saveUiLang, saveLanguages, type Prefs } from './data/prefs';
import Shell from './components/Shell';
import Login from './components/Login';
import PickLang from './components/PickLang';
import LangGate from './components/LangGate';
import Spinner from './components/Spinner';
import NewWriting from './screens/NewWriting';
import Editor from './screens/Editor';
import Results from './screens/Results';
import TextsList from './screens/TextsList';
import Review from './screens/Review';

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full w-full justify-center bg-slate-200">
      <div className="relative h-full w-full max-w-[480px] overflow-hidden bg-slate-50 ring-1 ring-slate-200">
        {children}
      </div>
    </div>
  );
}

export default function App() {
  const { user, loading } = useAuth();
  // Before sign-in there is no account to read a preference from, so the welcome
  // choices live here: the language to improve, then your native language (which
  // also seeds the menu language). Both are saved to the account after sign-in.
  const [targetLang, setTargetLang] = useState<string | null>(null);
  const [nativeLang, setNativeLang] = useState<string | null>(null);
  // English until you've said which language you speak.
  const preLang = nativeLang ?? 'en';
  const [prefs, setPrefs] = useState<Prefs | undefined>(undefined);
  const [savingLang, setSavingLang] = useState(false);
  const savedWelcome = useRef(false);

  useEffect(() => {
    if (!user) {
      setPrefs(undefined);
      savedWelcome.current = false;
      return;
    }
    return subscribePrefs(user.uid, setPrefs);
  }, [user]);

  // Finished the welcome screens before signing in? Persist both choices once.
  // The menu language is only seeded if the account has none yet.
  useEffect(() => {
    if (!user || !prefs || !targetLang || !nativeLang || savedWelcome.current) return;
    savedWelcome.current = true;
    saveLanguages(user.uid, targetLang, nativeLang, prefs.uiLang ? undefined : nativeLang).catch(
      (e) => console.error('[emendo] saving your languages failed', e),
    );
  }, [user, prefs, targetLang, nativeLang]);

  const loadingView = (
    <I18nProvider lang={preLang}>
      <Frame>
        <div className="flex h-full items-center justify-center">
          <Spinner label={translate(preLang, 'common.loading')} />
        </div>
      </Frame>
    </I18nProvider>
  );

  if (loading) return loadingView;

  if (!user) {
    return (
      <I18nProvider lang={preLang}>
        <Frame>
          {!targetLang ? (
            <PickLang key="target" question="welcome.target" preselect="nb" onPick={setTargetLang} />
          ) : !nativeLang ? (
            <PickLang
              key="native"
              question="welcome.native"
              preselect="en"
              exclude={targetLang}
              onPick={setNativeLang}
              onBack={() => setTargetLang(null)}
            />
          ) : (
            <Login onBack={() => setNativeLang(null)} />
          )}
        </Frame>
      </I18nProvider>
    );
  }

  if (prefs === undefined) return loadingView;

  // First sign-in and no language chosen on the way in: ask.
  if (!prefs.uiLang) {
    if (targetLang && nativeLang) return loadingView; // the effect above is persisting it
    return (
      <I18nProvider lang={preLang}>
        <Frame>
          <LangGate
            guessed={preLang}
            busy={savingLang}
            onPick={async (code) => {
              setSavingLang(true);
              try {
                await saveUiLang(user.uid, code);
              } finally {
                setSavingLang(false);
              }
            }}
          />
        </Frame>
      </I18nProvider>
    );
  }

  return (
    <I18nProvider lang={prefs.uiLang}>
      <BrowserRouter>
        <Routes>
          <Route element={<Shell />}>
            <Route path="/" element={<Navigate to="/new" replace />} />
            <Route path="/new" element={<NewWriting />} />
            <Route path="/write/:id" element={<Editor />} />
            <Route path="/results/:id" element={<Results />} />
            <Route path="/texts" element={<TextsList />} />
            <Route path="/review" element={<Review />} />
            <Route path="/review/:writingId" element={<Review />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </I18nProvider>
  );
}
