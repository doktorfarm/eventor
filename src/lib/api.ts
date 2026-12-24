import { auth } from './firebase';
import { getLang, t } from './i18n';

/** The server answers in Polish; its texts are in the English list too. */
function translateError(error?: string): string | undefined {
  const parts = /^Błąd usługi AI \((.+)\): (.+)\.$/.exec(error ?? '');
  if (parts) return t('Błąd usługi AI ({0}): {1}.', t(parts[1]), t(parts[2]));
  return error && t(error);
}

/** Calls one of the server's AI routes as the signed-in user. */
export async function postAi<T = any>(route: string, body: Record<string, unknown>): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(`/api/ai/${route}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ ...body, uiLanguage: getLang() }),
  });
  // A proxy or a crashed server can answer with HTML instead of JSON.
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) {
    throw new Error(translateError(data?.error) || t('Usługa AI jest chwilowo niedostępna (kod {0}).', res.status));
  }
  return data;
}
