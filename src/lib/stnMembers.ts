import type { StnRole } from '../types';

/** Same shape as `isValidMemberEmail` in firestore.rules. */
const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

/** Reads addresses from pasted text: one per line, a comma list or `Name <a@b.pl>`. */
export function parseMemberEmails(text: string): { emails: string[]; invalid: string[] } {
  const emails = new Set<string>();
  const invalid = new Set<string>();
  for (const word of text.split(/[\s,;<>"()]+/)) {
    if (!word.includes('@')) continue;
    const email = word.toLowerCase();
    if (EMAIL.test(email) && email.length <= 128) emails.add(email);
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
