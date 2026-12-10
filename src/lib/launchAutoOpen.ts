/**
 * One-shot "reopen the last fridge" claim for the current app launch.
 *
 * The home screen claims it before navigating, and any board mount consumes
 * it too — so opening straight into a fridge (deep link, create/join) can
 * never leave a pending claim that turns a later "All fridges" tap into a
 * bounce back.
 */
let consumed = false;

export function claimLaunchAutoOpen(): boolean {
  if (consumed) return false;
  consumed = true;
  return true;
}

export function consumeLaunchAutoOpen(): void {
  consumed = true;
}
