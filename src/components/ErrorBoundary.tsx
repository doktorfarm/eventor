import React from 'react';
import { t } from '../lib/i18n';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || t('Wystąpił nieoczekiwany błąd aplikacji.'),
    };
  }

  componentDidCatch(error: Error) {
    console.error('AkademiaOS ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      let displayMsg = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; path?: string };
        if (parsed.error) {
          displayMsg = t('Operacja na danych ({0}) nie powiodła się: {1}', parsed.path || 'Firestore', parsed.error);
        }
      } catch {
        // standard message
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-6">
          <div className="max-w-lg w-full bg-white dark:bg-card rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {t('Wykryto problem z dostępem lub renderowaniem')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed break-words">
              {displayMsg}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 dark:bg-blue-600 rounded-full hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors"
            >
              {t('Odśwież aplikację')}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
