import type { StnRole } from '../types';
import { isAllowedEmail } from './gumedEmail.ts';

/** Same shape as `isValidMemberEmail` in firestore.rules. */
const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

/** Reads addresses from pasted text: one per line, a comma list or `Name <a@b.pl>`. */
export function parseMemberEmails(text: string): { emails: string[]; invalid: string[] } {
  const emails = new Set<string>();
  const invalid = new Set<string>();
  for (const word of text.split(/[\s,;<>"()]+/)) {
    if (!word.includes('@')) continue;
    const email = word.toLowerCase();
    // Nobody could sign in with an address from outside GUMed.
    if (EMAIL.test(email) && isAllowedEmail(email) && email.length <= 128) emails.add(email);
    else invalid.add(word);
  }
  return { emails: [...emails], invalid: [...invalid] };
}

/** Same rule as `canAssignStnRole` in firestore.rules. */
export function mayAssignStnRole(mine: StnRole | null, isChiefAdmin: boolean, role: StnRole): boolean {
  if (isChiefAdmin || mine === 'chair') return true;
  if (mine === 'deputy') return role !== 'chair' && role !== 'deputy';
  return mine === 'secretary' && role === 'member';
}
