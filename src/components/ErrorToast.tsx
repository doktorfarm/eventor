import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { t } from '../lib/i18n';

/** Turns a failed database call that no screen handled into a short message. */
function describe(reason: unknown): string | null {
  const message = reason instanceof Error ? reason.message : String(reason);
  try {
    const { error = '', operationType } = JSON.parse(message) as { error?: string; operationType?: string };
    if (/permission/i.test(error)) return t('Nie masz uprawnień do tej operacji.');
    if (/offline|unavailable/i.test(error)) return t('Brak połączenia z bazą danych. Sprawdź internet i spróbuj ponownie.');
    return operationType === 'list' || operationType === 'get'
      ? t('Nie udało się wczytać danych. Odśwież stronę.')
      : t('Nie udało się zapisać zmian. Spróbuj ponownie.');
  } catch {
    return null;
  }
}

export const ErrorToast: React.FC = () => {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const onRejection = (e: PromiseRejectionEvent) => {
      const text = describe(e.reason);
      if (text) setMessage(text);
    };
    window.addEventListener('unhandledrejection', onRejection);
    return () => window.removeEventListener('unhandledrejection', onRejection);
  }, []);

  if (!message) return null;
  return (
    <div role="alert" className="fixed bottom-[calc(1rem+var(--tabs))] right-4 left-4 sm:left-auto z-50 flex items-center gap-3 rounded-lg bg-red-700 px-4 py-3 text-sm font-medium text-white shadow-lg">
      <span className="flex-1">{message}</span>
      <button type="button" onClick={() => setMessage(null)} aria-label={t('Zamknij komunikat')} className="p-1">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
