import { auth } from './firebase';

/** Calls one of the server's AI routes as the signed-in user. */
export async function postAi<T = any>(route: string, body: unknown): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(`/api/ai/${route}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  // A proxy or a crashed server can answer with HTML instead of JSON.
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) {
    throw new Error(data?.error || `Usługa AI jest chwilowo niedostępna (kod ${res.status}).`);
  }
  return data;
}
