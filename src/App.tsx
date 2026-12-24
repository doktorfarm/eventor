import React, { lazy, Suspense, useEffect, useState } from 'react';
import {
  Award,
  Bell,
  BookMarked,
  BookOpen,
  Calendar,
  CalendarDays,
  FileText,
  FlaskConical,
  GraduationCap,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Moon,
  Presentation,
  Receipt,
  Search,
  ShieldCheck,
  ShieldEllipsis,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ErrorToast } from './components/ErrorToast';
import { LanguageSwitch } from './components/LanguageSwitch';
import { LoginView } from './components/LoginView';
import { RegistrationView } from './components/RegistrationView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAComponents';
import { AuthProvider, useAuth } from './context/AuthContext';
import { grantReminder, sendSmartNotification } from './lib/firestoreService';
import { slugFromPath } from './lib/circlePage';
import type { ModuleId, PublicationDraft } from './types';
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
const PodcastStudioModule = lazy(() => import('./modules/PodcastStudioModule').then((m) => ({ default: m.PodcastStudioModule })));
const PresentationsModule = lazy(() => import('./modules/PresentationsModule').then((m) => ({ default: m.PresentationsModule })));
const ProjectsBudgetsModule = lazy(() => import('./modules/ProjectsBudgetsModule').then((m) => ({ default: m.ProjectsBudgetsModule })));
const ResearcherDashboard = lazy(() => import('./modules/ResearcherDashboard').then((m) => ({ default: m.ResearcherDashboard })));
const ResearchPublicationsModule = lazy(() => import('./modules/ResearchPublicationsModule').then((m) => ({ default: m.ResearchPublicationsModule })));
const ReservationsModule = lazy(() => import('./modules/ReservationsModule').then((m) => ({ default: m.ReservationsModule })));
const RodoCenterModule = lazy(() => import('./modules/RodoCenterModule').then((m) => ({ default: m.RodoCenterModule })));
const WorkspaceModule = lazy(() => import('./modules/WorkspaceModule').then((m) => ({ default: m.WorkspaceModule })));
const TranscriptionTranslateModule = lazy(() => import('./modules/TranscriptionTranslateModule').then((m) => ({ default: m.TranscriptionTranslateModule })));

interface NavGroup {
  label: string;
  items: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Pulpity',
    items: [
      { id: 'researcher-dashboard', label: 'Pulpit Naukowca', icon: LayoutDashboard },
      { id: 'calendar', label: 'Kalendarz', icon: CalendarDays },
      { id: 'admin-dashboard', label: 'Panel Administratora', icon: ShieldEllipsis, adminOnly: true },
    ],
  },
  {
    label: 'Koła i Finanse',
    items: [
      { id: 'circles', label: 'Koła i Nabór', icon: Users },
      { id: 'projects-budgets', label: 'Projekty i Budżety', icon: Receipt },
      { id: 'reservations', label: 'Rezerwacje Zasobów', icon: Calendar },
      { id: 'deanery-reports', label: 'Raporty Dziekanatu', icon: FileText },
    ],
  },
  {
    label: 'Granty i Nauka',
    items: [
      { id: 'grants', label: 'Wyszukiwarka Grantów', icon: Search },
      { id: 'workspace', label: 'Publication Workspace', icon: FlaskConical },
      { id: 'research-publications', label: 'Badania i Publikacje', icon: BookOpen },
      { id: 'languages-kb', label: 'Języki i Baza Grantowa', icon: BookMarked },
    ],
  },
  {
    label: 'Media AI i Społeczność',
    items: [
      { id: 'podcasts', label: 'Studio Podcastów AI', icon: Mic },
      { id: 'presentations', label: 'Prezentacje i Trener', icon: Presentation },
      { id: 'transcription-translate', label: 'Transkrypcja i Tłumacz', icon: Languages },
      { id: 'analytics-gamification', label: 'Analityka i Grywalizacja', icon: Award },
      { id: 'rodo-center', label: 'Centrum RODO i SSO', icon: ShieldCheck },
    ],
  },
];

const MODULE_TITLES: Record<ModuleId, string> = {
  'researcher-dashboard': 'Pulpit Naukowca',
  'admin-dashboard': 'Panel Administratora',
  calendar: 'Kalendarz',
  circles: 'Koła Naukowe i Nabór',
  'projects-budgets': 'Projekty i Budżety Grantowe',
  reservations: 'Rezerwacje Sal i Sprzętu',
  'deanery-reports': 'Raporty dla Dziekanatu',
  grants: 'Wyszukiwarka Grantów (PL / UE)',
  'research-publications': 'Badania i Publikacje',
  workspace: 'Publication Workspace',
  'languages-kb': 'Języki Obce i Baza Grantowa',
  podcasts: 'Studio Podcastów AI',
  presentations: 'Prezentacje i Trener Wystąpień',
  'transcription-translate': 'Transkrypcja i Tłumaczenia',
  'analytics-gamification': 'Analityka i Grywalizacja',
  'rodo-center': 'Centrum RODO i SSO',
};

/** The open module lives in the address, so Back, refresh and links work. */
const moduleFromHash = (): ModuleId => {
  const id = window.location.hash.slice(2).split('/')[0];
  return Object.hasOwn(MODULE_TITLES, id) ? (id as ModuleId) : 'researcher-dashboard';
};

const WorkspaceShell: React.FC = () => {
  useLang();
  const {
    user,
    authReady,
    profile,
    isAdmin,
    isChiefAdmin,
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
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('akademia_theme') === 'dark';
  });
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
    if (!user) setWorkspaceOpened(false);
    else if (activeModule === 'workspace') setWorkspaceOpened(true);
  }, [user, activeModule]);

  const setActiveModule = (module: ModuleId) => {
    if (moduleFromHash() !== module) window.location.hash = `/${module}`;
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

  if (needsRegistration || (!user && page === '#/rejestracja')) {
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

      {/* Sidebar Navigation (260px desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-100 dark:bg-slate-950 flex flex-col transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-20 px-5 flex items-center justify-between shrink-0">
          <a href="#/start" title={t('Strona główna')} className="flex items-center gap-2.5 rounded-lg">
            <span className="grid place-items-center w-10 h-10 rounded-[12px] bg-blue-700 text-white shrink-0">
              <GraduationCap className="w-5 h-5" />
            </span>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              AkademiaOS
            </span>
          </a>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label={t('Zamknij menu')}
            className="p-1.5 text-slate-500 dark:text-slate-300 lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((i) => !i.adminOnly || isAdmin);
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.label} className="space-y-1">
                <p className="px-4 text-xs font-medium text-slate-500 dark:text-slate-300 mb-1.5">
                  {t(group.label)}
                </p>
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        openModule(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm rounded-full transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 dark:bg-blue-100 text-white dark:text-slate-900 font-semibold'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white font-medium'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{t(item.label)}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Sidebar Account Footer */}
        <div className="p-4 space-y-3 shrink-0">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
              {profile?.displayName || user.displayName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
              {isChiefAdmin ? t('Administrator Dziekanatu') : isAdmin ? t('Administrator STN') : profile?.role === 'student' ? 'Student' : t('Naukowiec')} · {profile?.xp || 0} XP
            </p>
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? t('Jasny') : t('Ciemny')}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 rounded-full"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('Wyloguj')}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Contextual Bar */}
        <header className="sticky top-0 z-30 h-20 bg-slate-100/95 dark:bg-slate-950/95 backdrop-blur px-4 sm:px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label={t('Otwórz nawigację')}
              className="p-2 -ml-2 text-slate-600 dark:text-slate-300 lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <a href="#/start" className="text-slate-500 dark:text-slate-300 hover:underline hidden sm:inline whitespace-nowrap">AkademiaOS</a>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-display font-semibold text-slate-900 dark:text-white truncate">
                {t(MODULE_TITLES[activeModule])}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
            <LanguageSwitch />
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              aria-label={t('Powiadomienia push')}
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-card hover:bg-blue-100 dark:hover:bg-slate-800 rounded-full whitespace-nowrap shrink-0"
            >
              <Bell className="w-4 h-4" />
              <span className="hidden sm:inline">{t('Powiadomienia')}</span>
              {unreadCount > 0 && (
                <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                  ({unreadCount})
                </span>
              )}
            </button>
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
        <main hidden={activeModule === 'workspace'} className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-2 pb-10">
          <Suspense fallback={<p className="text-sm text-slate-500 dark:text-slate-300">{t('Wczytywanie modułu...')}</p>}>
            {renderModule()}
          </Suspense>
        </main>
      </div>

      {/* Real-Time Push Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40">
          <div className="w-full max-w-md bg-white dark:bg-card h-full border-l border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {t('Powiadomienia Push w Czasie Rzeczywistym')}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-300">{t('Synchronizacja na żywo z Firestore')}</p>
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
