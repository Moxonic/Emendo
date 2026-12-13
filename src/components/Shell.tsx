import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { FiLogOut, FiChevronLeft, FiEdit3, FiFolder, FiDownload } from 'react-icons/fi';
import { useAuth } from '../auth/AuthContext';
import { useI18n } from '../i18n';
import { UI_LANGS } from '../i18n/config';
import { saveUiLang } from '../data/prefs';
import { exportUserData } from '../data/exportData';
import ReminderMenu from './ReminderMenu';
import Wordmark from './Wordmark';
import Flag from './Flag';

export default function Shell() {
  const { user, signOutUser } = useAuth();
  const { lang, t } = useI18n();
  const nav = useNavigate();
  const loc = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // The writing screen and My texts are top-level; no back arrow there.
  const atHome =
    loc.pathname === '/' || loc.pathname === '/texts' || (loc.pathname === '/new' && !loc.search);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  return (
    <div className="flex h-full w-full justify-center bg-slate-200">
      <div className="relative flex h-full w-full max-w-[480px] flex-col overflow-hidden bg-slate-50 ring-1 ring-slate-200">
        <nav className="relative flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-3">
          <div className="flex min-w-0 items-center gap-1">
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((v) => !v)}
                title={t('common.account')}
                className="flex items-center gap-1.5 rounded-none pr-1 hover:bg-slate-100"
              >
                <Flag code={lang} className="h-[13px] w-[19px] ring-1 ring-slate-300 shrink-0" />
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    className="h-8 w-8 rounded-full"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-300 text-sm text-slate-700">
                    {(user?.displayName || user?.email || '?').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="text-xs text-slate-500">▾</span>
              </button>

              {menuOpen && (
                <div className="absolute left-0 z-30 mt-2 w-60 overflow-hidden rounded-none border border-slate-200 bg-white shadow-lg">
                  <div className="truncate border-b border-slate-100 px-3 py-2 text-xs text-slate-500">
                    {user?.displayName || user?.email}
                  </div>

                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="mb-1 text-xs text-slate-500">{t('shell.language')}</p>
                    {UI_LANGS.map((l) => {
                      const active = l.code === lang;
                      return (
                        <button
                          key={l.code}
                          onClick={() => {
                            if (user)
                              saveUiLang(user.uid, l.code).catch((e) =>
                                console.error('[emendo] changing the language failed:', e),
                              );
                            setMenuOpen(false);
                          }}
                          aria-pressed={active}
                          className={`flex w-full items-center gap-2.5 px-1 py-1.5 text-left text-sm transition ${
                            active
                              ? 'font-medium text-slate-800'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          <Flag
                            code={l.code}
                            className={`h-[13px] w-[19px] ring-1 ring-slate-300 ${active ? '' : 'opacity-50'}`}
                          />
                          {l.native}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() => {
                      if (user)
                        exportUserData(user.uid).catch((e) =>
                          console.error('[emendo] export failed:', e),
                        );
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    <FiDownload className="h-4 w-4" />
                    {t('shell.export')}
                  </button>

                  <button
                    onClick={signOutUser}
                    className="flex w-full items-center gap-2 px-3 py-2 text-sm text-red-600 hover:bg-slate-50"
                  >
                    <FiLogOut className="h-4 w-4" />
                    {t('shell.signOut')}
                  </button>
                </div>
              )}
            </div>
            {!atHome && (
              <button
                onClick={() => nav(-1)}
                title={t('common.back')}
                className="rounded-none p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <FiChevronLeft className="h-5 w-5" />
              </button>
            )}
          </div>

          <Link
            to="/"
            title={t('shell.home')}
            aria-label={t('shell.home')}
            className="absolute left-1/2 -translate-x-1/2"
          >
            <Wordmark className="text-sm font-medium uppercase tracking-[0.28em] text-slate-700 transition hover:text-slate-900" />
          </Link>

          <div className="flex items-center gap-1">
            <Link
              to="/new"
              title={t('home.write.title')}
              aria-label={t('home.write.title')}
              className="rounded-none p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <FiEdit3 className="h-5 w-5" />
            </Link>
            <Link
              to="/texts"
              title={t('shell.myTexts')}
              aria-label={t('shell.myTexts')}
              className="rounded-none p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <FiFolder className="h-5 w-5" />
            </Link>
            <ReminderMenu />
          </div>
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
