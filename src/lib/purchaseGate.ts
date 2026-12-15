/** Store purchases work for both guests and saved accounts: guests already
 *  have a stable Supabase user id, and saving the account keeps that same id
 *  (App Store guideline 5.1.1: do not force registration before buying). */
export function canUseStore(user: { isAnonymous?: boolean } | null): boolean {
  return Boolean(user);
}
