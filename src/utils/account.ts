import crypto from 'crypto';

/**
 * Generate a random 10-digit account number (Nigerian NUBAN-style length).
 * Uniqueness is enforced at the persistence layer; callers retry on clash.
 */
export function generateAccountNumber(): string {
  // First digit 1-9 so it is always 10 digits long.
  const first = (crypto.randomInt(1, 10)).toString();
  let rest = '';
  for (let i = 0; i < 9; i += 1) {
    rest += crypto.randomInt(0, 10).toString();
  }
  return first + rest;
}
