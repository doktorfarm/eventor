import React, { useState } from 'react';
import { ArrowRight, BookOpen, ShieldCheck, University } from 'lucide-react';
import { PWAInstallButton } from './PWAComponents';

interface LoginViewProps {
  onLogin: () => Promise<void>;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await onLogin();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nie udało się uwierzytelnić przez konto uczelniane / Google SSO.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Clean 3-zone Top Bar */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            AkademiaOS
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#funkcje" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Koła i Granty
            </a>
            <a href="#ai" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Studio AI
            </a>
            <a href="#rodo" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Zgodność RODO
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={handleSignIn}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? 'Logowanie...' : 'Zaloguj przez SSO'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 lg:py-16 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8 py-2">
            <div className="space-y-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                System Uczelniany · USOS / CAS SSO · Zgodność z RODO · Tryb Offline PWA
              </p>
              <h1 className="font-display text-4xl lg:text-[2.75rem] font-bold tracking-tight leading-[1.12] text-slate-950 dark:text-white max-w-xl">
                Zarządzanie kołami naukowymi, grantami i badaniami w jednym miejscu
              </h1>
              <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Kompleksowa platforma dla studentów, badaczy i dziekanatów polskich uczelni.
                Organizuj projekty i budżety grantowe, rezerwuj laboratoria, generuj sprawozdania
                dla dziekanatu oraz twórz dwugłosowe podcasty i prezentacje naukowe wspierane przez AI.
              </p>
            </div>

            <div className="space-y-4">
              {error && (
                <div className="p-3.5 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-lg">
                  {error}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleSignIn}
                  disabled={loading}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <University className="w-4 h-4" />
                  {loading ? 'Uwierzytelnianie...' : 'Zaloguj kontem uczelnianym / Google'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Po zalogowaniu powiążesz swój numer indeksu USOS, wybierzesz uprawnienia RODO i uzyskasz dostęp do spersonalizowanego pulpitu naukowca.
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[340px]">
            {!imgFailed ? (
              <img
                src="/src/assets/images/campus_science_hub_1798108375772.jpg"
                alt="Nowoczesne atrium centrum badań i kół naukowych na uczelni wyższej"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-800 to-slate-950 text-slate-200">
                <BookOpen className="w-10 h-10 mb-3 text-blue-400" />
                <span className="font-display text-lg font-semibold">AkademiaOS Campus Hub</span>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-6">
              <p className="text-sm font-medium text-white">
                Zintegrowane środowisko badawcze dla polskich szkół wyższych
              </p>
              <p className="text-xs text-slate-200 mt-1">
                NCN · NCBR · MNiSW · NAWA · FNP · Horyzont Europa · Erasmus+ · COST
              </p>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Capabilities Strip */}
        <section
          id="funkcje"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-slate-200 dark:border-slate-800"
        >
          <div className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              01. Koła, Projekty i Budżety
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Nabór członków, rozliczanie faktur grantowych, rezerwacje sal oraz automatyczne raporty roczne dla dziekanatu.
            </p>
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              02. Baza Grantów Polska i UE
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Wyszukiwarka funduszy krajowych i unijnych, doradca wniosków AI, baza wiedzy grantowej i moduł języków obcych.
            </p>
          </div>
          <div id="ai" className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              03. Podcasty AI i Prezentacje
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Automatyczne nagrania dwugłosowe z artykułów naukowych, planowanie gości, trener prezentacji oraz transkrypcja i tłumaczenia na żywo.
            </p>
          </div>
          <div id="rodo" className="space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              04. RODO, Analityka i Offline
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Izolacja danych osobowych zgodnie z RODO, powiadomienia push w czasie rzeczywistym, grywalizacja i działanie offline PWA.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};
