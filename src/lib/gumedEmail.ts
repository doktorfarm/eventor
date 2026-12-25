/** Students, doctoral students and staff of GUMed all have an address in this one domain. */
const DOMAIN = '@gumed.edu.pl';

/** The app owner, the only person who may sign in from outside the university. */
export const BOOTSTRAP_ADMIN_EMAIL = 'krzysztofgolacki@gmail.com';

/** Same rule as `isVerified` in firestore.rules, which is what really keeps others out. */
export function isAllowedEmail(email: string | null | undefined): boolean {
  const address = (email ?? '').toLowerCase();
  return address === BOOTSTRAP_ADMIN_EMAIL || /^[^@\s]+@gumed\.edu\.pl$/.test(address);
}

/** People may type only their GUMed login; the rest of the address is always the same. */
export function completeEmail(typed: string): string {
  const text = typed.trim().toLowerCase();
  return text && !text.includes('@') ? text + DOMAIN : text;
}
