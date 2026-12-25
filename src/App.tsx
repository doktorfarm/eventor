import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Bell, GraduationCap, LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ErrorToast } from './components/ErrorToast';
import { LanguageSwitch } from './components/LanguageSwitch';
import { LoginView } from './components/LoginView';
import { RegistrationView } from './components/RegistrationView';
import { Avatar } from './components/Avatar';
import { OfflineIndicator, PWAInstallButton } from './components/PWAComponents';
import { AuthProvider, useAuth } from './context/AuthContext';
import { isModuleId, moduleInfo, WINGS } from './data/modules';
import { getProfilePage, grantReminder, sendSmartNotification } from './lib/firestoreService';
import { slugFromPath } from './lib/circlePage';
import type { ModuleId, PublicationDraft } from './types';
import { stnRoleLabel } from './data/registration';
import { StnLink } from './components/StnLink';
import { t, useLang } from './lib/i18n';

// Each module loads when it is first opened.
const AdminDashboard = lazy(() => import('./modules/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const AnalyticsGamificationModule = lazy(() => import('./modules/AnalyticsGamificationModule').then((m) => ({ default: m.AnalyticsGamificationModule })));
const CalendarModule = lazy(() => import('./modules/CalendarModule').then((m) => ({ default: m.CalendarModule })));
const CirclesModule = lazy(() => import('./modules/CirclesModule').then((m) => ({ default: m.CirclesModule })));
const DeaneryReportsModule = lazy(() => import('./modules/DeaneryReportsModule').then((m) => ({ default: m.DeaneryReportsModule })));
const GrantsExplorerModule = lazy(() => import('./modules/GrantsExplorerModule').then((m) => ({ default: m.GrantsExplorerModule })));
const LanguagesAndGrantKBModule = lazy(() => import('./modules/LanguagesAndGrantKBModule').then((m) => ({ default: m.LanguagesAndGrantKBModule })));
const PublicCirclePage = lazy(() => import('./components/PublicCirclePage').then((m) => ({ default: m.PublicCirclePage })));
const ProfileModule = lazy(() => import('./modules/ProfileModule').then((m) => ({ default: m.ProfileModule })));
const PodcastStudioModule = lazy(() => import('./modules/PodcastStudioModule').then((m) => ({ default: m.PodcastStudioModule })));
const PresentationsModule = lazy(() => import('./modules/PresentationsModule').then((m) => ({ default: m.PresentationsModule })));
const ProjectsBudgetsModule = lazy(() => import('./modules/ProjectsBudgetsModule').then((m) => ({ default: m.ProjectsBudgetsModule })));
const ResearcherDashboard = lazy(() => import('./modules/ResearcherDashboard').then((m) => ({ default: m.ResearcherDashboard })));
const ResearchPublicationsModule = lazy(() => import('./modules/ResearchPublicationsModule').then((m) => ({ default: m.ResearchPublicationsModule })));
const ReservationsModule = lazy(() => import('./modules/ReservationsModule').then((m) => ({ default: m.ReservationsModule })));
const RodoCenterModule = lazy(() => import('./modules/RodoCenterModule').then((m) => ({ default: m.RodoCenterModule })));
const WorkspaceModule = lazy(() => import('./modules/WorkspaceModule').then((m) => ({ default: m.WorkspaceModule })));
const TranscriptionTranslateModule = lazy(() => import('./modules/TranscriptionTranslateModule').then((m) => ({ default: m.TranscriptionTranslateModule })));

/** What phones keep at the bottom of the screen; the rest is under „Menu”. */
const TABS: { id: ModuleId; label: string }[] = [
  { id: 'researcher-dashboard', label: 'Pulpit' },
  { id: 'calendar', label: 'Kalendarz' },
  { id: 'circles', label: 'Koła' },
  { id: 'projects-budgets', label: 'Projekty' },
];

/** The open module lives in the address, so Back, refresh and links work. */
const moduleFromHash = (): ModuleId => {
  const id = window.location.hash.slice(2).split('/')[0];
  return isModuleId(id) ? id : 'researcher-dashboard';
};

const WorkspaceShell: React.FC = () => {
  useLang();
  const {
    user,
    authReady,
    profile,
    isAdmin,
    isChiefAdmin, stnRole,
    notifications,
    unreadCount,
    login,
    needsRegistration,
    logout,
    markNotificationRead,
  } = useAuth();

  const [page, setPage] = useState(() => window.location.hash);
  const [requestedModule, setRequestedModule] = useState<ModuleId>(moduleFromHash);
  const activeModule = requestedModule === 'admin-dashboard' && !isAdmin ? 'researcher-dashboard' : requestedModule;
  // Once opened, the workspace stays loaded, so people return to the exact place they left.
  const [workspaceOpened, setWorkspaceOpened] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('akademia_theme') === 'dark';
  });
  const [photo, setPhoto] = useState('');
  const [bookingDate, setBookingDate] = useState<string | undefined>();
  const [publicationPrefill, setPublicationPrefill] = useState<PublicationDraft | undefined>();
  const [podcastPrefill, setPodcastPrefill] = useState<{ title: string; content: string } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('akademia_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('akademia_theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    const follow = () => {
      setPage(window.location.hash);
      setRequestedModule(moduleFromHash());
    };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
      if (e.key === 'Escape') {
        setSidebarOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!user) setWorkspaceOpened(false);
    else if (activeModule === 'workspace') setWorkspaceOpened(true);
  }, [user, activeModule]);

  const registeredUid = profile?.uid;
  useEffect(() => {
    setPhoto('');
    // The photo is only an ornament here, so the menu works without it.
    if (registeredUid) getProfilePage(registeredUid).then((own) => setPhoto(own?.photo ?? ''), () => undefined);
  }, [registeredUid]);

  const setActiveModule = (module: ModuleId) => {
    if (moduleFromHash() !== module) window.location.hash = `/${module}`;
    if (module !== activeModule) window.scrollTo({ top: 0, behavior: 'instant' });
    setRequestedModule(module);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950">
        <div className="text-sm text-slate-600 dark:text-slate-300">
          {t('Inicjalizacja sesji uczelnianej AkademiaOS...')}
        </div>
      </div>
    );
  }

  if (needsRegistration || (!user && page.startsWith('#/rejestracja'))) {
    return (
      <>
        <RegistrationView />
        <OfflineIndicator />
      </>
    );
  }

  if (!user || page === '#/start') {
    const signIn = async () => {
      await login();
      // The start page stays open for signed-in people, so leave it after signing in.
      if (window.location.hash === '#/start') window.location.hash = '/researcher-dashboard';
    };
    return (
      <>
        <LoginView onLogin={signIn} signedIn={Boolean(user)} />
        <OfflineIndicator />
      </>
    );
  }

  const handleSendToPodcast = (title: string, content: string) => {
    setPodcastPrefill({ title, content });
    setActiveModule('podcasts');
  };

  const openModule = (module: ModuleId) => {
    setBookingDate(undefined);
    setPublicationPrefill(undefined);
    setActiveModule(module);
  };

  const handleBookDay = (date: string) => {
    setBookingDate(date);
    setActiveModule('reservations');
  };

  const handleAddPublication = (draft: PublicationDraft) => {
    setPublicationPrefill(draft);
    setActiveModule('research-publications');
  };

  const handleTriggerSmartReminder = async () => {
    const reminder = grantReminder();
    await sendSmartNotification(
      user.uid,
      reminder.title,
      reminder.body,
      'grant',
      'high'
    );
  };

  const renderModule = () => {
    switch (activeModule) {
      case 'researcher-dashboard':
        return <ResearcherDashboard onNavigate={openModule} />;
      case 'admin-dashboard':
        return <AdminDashboard />;
      case 'calendar':
        return <CalendarModule onNavigate={openModule} onBook={handleBookDay} />;
      case 'profile':
        return <ProfileModule hash={page} onPhoto={setPhoto} />;
      case 'circles':
        return <CirclesModule />;
      case 'projects-budgets':
        return <ProjectsBudgetsModule />;
      case 'reservations':
        return <ReservationsModule initialDate={bookingDate} />;
      case 'deanery-reports':
        return <DeaneryReportsModule />;
      case 'grants':
        return <GrantsExplorerModule onNavigate={openModule} />;
      case 'research-publications':
        return (
          <ResearchPublicationsModule
            draft={publicationPrefill}
            onSendToPodcast={handleSendToPodcast}
            onNavigate={openModule}
          />
        );
      case 'workspace':
        return null; // Rendered next to the other modules, see below.
      case 'languages-kb':
        return <LanguagesAndGrantKBModule />;
      case 'podcasts':
        return <PodcastStudioModule prefillArticle={podcastPrefill} />;
      case 'presentations':
        return <PresentationsModule />;
      case 'transcription-translate':
        return <TranscriptionTranslateModule />;
      case 'analytics-gamification':
        return <AnalyticsGamificationModule />;
      case 'rodo-center':
        return <RodoCenterModule />;
      default:
        return <ResearcherDashboard onNavigate={openModule} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
        />
      )}

      {/* Menu: one ink panel, wings told apart by the colour of their icons */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[17rem] bg-slate-900 text-white flex flex-col transition-[translate,visibility] duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:visible ${
          sidebarOpen ? 'translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <div className="h-[var(--bar)] px-5 flex items-center justify-between shrink-0">
          <a href="#/start" title={t('Strona główna')} className="flex items-center gap-2.5 rounded-lg">
            <span className="grid place-items-center w-10 h-10 rounded-[12px] bg-blue-700 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </span>
            <span className="text-lg font-bold whitespace-nowrap" style={{ fontStretch: '112%' }}>AkademiaOS</span>
          </a>
          <button type="button" onClick={() => setSidebarOpen(false)} aria-label={t('Zamknij menu')} className="p-2.5 -mr-2 lg:hidden">
            <X className="w-5 h-5" />
          </button>
        </div>

        <StnLink className="mx-6 mb-2 shrink-0 text-slate-200" />

        <nav aria-label={t('Moduły')} className="flex-1 overflow-y-auto px-3 pb-4 space-y-3.5">
          {WINGS.map((wing) => (
            <div key={wing.label} className={wing.tone}>
              <p className="px-3 pb-1 text-xs text-slate-400">{t(wing.label)}</p>
              {wing.modules.filter((m) => !m.adminOnly || isAdmin).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-current={activeModule === id ? 'page' : undefined}
                  onClick={() => {
                    // From somebody's profile, the menu leads back to one's own.
                    if (id === 'profile') window.location.hash = '/profile';
                    openModule(id);
                    setSidebarOpen(false);
                  }}
                  className="menu-item w-full flex items-center gap-3 px-3 h-11 lg:h-9 text-sm font-medium rounded-md whitespace-nowrap"
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="truncate">{t(label)}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="m-3 mt-0 p-3 rounded-lg bg-slate-800 shrink-0 flex items-center gap-2">
          <button
            type="button"
            title={t('Mój profil')}
            onClick={() => {
              window.location.hash = '/profile';
              openModule('profile');
              setSidebarOpen(false);
            }}
            className="min-w-0 flex-1 flex items-center gap-2 text-left rounded-md hover:bg-slate-700"
          >
            <Avatar photo={photo} name={profile?.displayName || user.displayName || ''} className="w-8 h-8 text-xs" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold truncate">{profile?.displayName || user.displayName}</span>
              <span className="block text-xs text-slate-300 truncate">
                {isChiefAdmin ? t('Główny administrator') : stnRole ? stnRoleLabel(stnRole) : profile?.role === 'student' ? 'Student' : t('Naukowiec')}, {profile?.xp || 0} XP
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            aria-label={darkMode ? t('Włącz jasny wygląd') : t('Włącz ciemny wygląd')}
            title={darkMode ? t('Włącz jasny wygląd') : t('Włącz ciemny wygląd')}
            className="p-2 rounded-md hover:bg-slate-700"
          >
            {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>
          <button
            type="button"
            onClick={() => void logout()}
            aria-label={t('Wyloguj')}
            title={t('Wyloguj')}
            className="p-2 rounded-md hover:bg-slate-700"
          >
            <LogOut className="w-[18px] h-[18px]" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-[var(--tabs)]">
        <header className="sticky top-0 z-30 h-[var(--bar)] shrink-0 bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur">
          <div className="h-full max-w-6xl mx-auto px-4 sm:px-6 flex items-center gap-2 sm:gap-3">
            <a href="#/start" aria-label={t('AkademiaOS, strona główna')} className="grid place-items-center w-10 h-10 rounded-[12px] bg-blue-700 text-white shrink-0 lg:hidden">
              <GraduationCap className="w-5 h-5" />
            </a>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex-1 min-w-0 max-w-md h-11 px-4 flex items-center gap-2.5 text-sm text-slate-600 dark:text-slate-300 bg-white dark:bg-card rounded-full hover:ring-2 hover:ring-inset hover:ring-blue-400"
            >
              <Search className="w-[18px] h-[18px] shrink-0" />
              <span className="flex-1 text-left truncate">{t('Szukaj')}</span>
              <kbd className="hidden lg:block font-sans text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                {/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}
              </kbd>
            </button>
            <div className="ml-auto flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="hidden sm:inline-flex"><PWAInstallButton /></span>
              <LanguageSwitch />
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={unreadCount > 0 ? t('Powiadomienia, nieprzeczytane: {0}', unreadCount) : t('Powiadomienia')}
                className="relative grid place-items-center w-11 h-11 rounded-full bg-white dark:bg-card hover:bg-blue-100 dark:hover:bg-slate-800"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 grid place-items-center rounded-full bg-blue-700 text-white text-[11px] font-bold leading-none">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        {workspaceOpened && (
          <Suspense fallback={null}>
            <WorkspaceModule
              key={user.uid}
              active={activeModule === 'workspace'}
              onNavigate={openModule}
              onAddPublication={handleAddPublication}
            />
          </Suspense>
        )}
        <main hidden={activeModule === 'workspace'} className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 pb-12">
          <Suspense fallback={<p className="text-sm text-slate-500 dark:text-slate-300">{t('Wczytywanie modułu...')}</p>}>
            {renderModule()}
          </Suspense>
        </main>
      </div>

      {/* Phones: the four most used modules under the thumb */}
      <nav aria-label={t('Skróty')} className="fixed inset-x-0 bottom-0 z-30 h-[var(--tabs)] pb-[env(safe-area-inset-bottom)] grid grid-cols-5 bg-white dark:bg-card border-t border-slate-200 dark:border-slate-800 lg:hidden">
        {TABS.map(({ id, label }) => {
          const Icon = moduleInfo(id).icon;
          const current = activeModule === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={current ? 'page' : undefined}
              onClick={() => openModule(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[12px] ${current ? 'font-bold text-blue-700 dark:text-blue-300' : 'font-medium text-slate-600 dark:text-slate-300'}`}
            >
              <Icon className="w-[22px] h-[22px]" strokeWidth={current ? 2.4 : 1.9} />
              {t(label)}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[12px] font-medium text-slate-600 dark:text-slate-300"
        >
          <Menu className="w-[22px] h-[22px]" strokeWidth={1.9} />
          Menu
        </button>
      </nav>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} onPick={openModule} isAdmin={isAdmin} />

      {/* Real-Time Push Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40">
          <div className="w-full max-w-md bg-white dark:bg-card h-full border-l border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {t('Powiadomienia')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-300">{t('Nowe pojawiają się od razu')}</p>
              </div>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                aria-label={t('Zamknij panel powiadomień')}
                className="p-1.5 text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => void handleTriggerSmartReminder()}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                {t('+ Wyślij inteligentny alert grantowy')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setActiveModule('rodo-center');
                }}
                className="text-xs text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                {t('Ustawienia Push')}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {notifications.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-300">
                  {t('Brak nowych powiadomień. Aktywności w kołach, grantach i rezerwacjach pojawią się tutaj automatycznie.')}
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-5 space-y-1.5 ${
                      n.read ? 'opacity-70' : 'bg-blue-50/40 dark:bg-blue-950/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => void markNotificationRead(n.id)}
                          className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline shrink-0"
                        >
                          {t('Oznacz')}
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{n.body}</p>
                    <p className="text-xs text-slate-400 font-mono">
                      {t('Kategoria:')}{' '}{t(n.category)}{' '}{t('· Priorytet:')}{' '}{n.priority === 'high' ? t('Wysoki') : t('Standardowy')}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  // The public page of a circle opens without an account.
  const circleSlug = slugFromPath(window.location.pathname);
  if (circleSlug) {
    return (
      <ErrorBoundary>
        <Suspense fallback={null}>
          <PublicCirclePage slug={circleSlug} />
        </Suspense>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <AuthProvider>
        <WorkspaceShell />
        <ErrorToast />
      </AuthProvider>
    </ErrorBoundary>
  );
}
