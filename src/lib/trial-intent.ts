/**
 * Trial intent — remember that an anonymous visitor asked to start the 3-day
 * Pro trial, so the trial can actually start once they finish signing in.
 *
 * Why this exists: POST /api/billing/start-trial returns 401 for a visitor who
 * is not signed in yet. Before this flag, that 401 was a dead end — the
 * visitor was sent to /signup, and nothing ever started the trial they asked
 * for (GA4 showed the pair as trial_start_attempt + trial_start_blocked
 * "not_authenticated" with no trial_start_success behind it).
 *
 * The cookie carries no identity, only the intent, and lives for 30 minutes.
 */

export const TRIAL_INTENT_COOKIE = "trial_intent";

/** How long a signed-out trial click stays valid: 30 minutes. */
export const TRIAL_INTENT_MAX_AGE_SECONDS = 60 * 30;

/**
 * True when a raw `document.cookie` string (or Cookie header) carries the
 * trial intent flag. Tolerates extra cookies, spacing and empty values.
 */
export function hasTrialIntent(cookieHeader: string | null | undefined): boolean {
  if (!cookieHeader) return false;
  return cookieHeader.split(";").some((part) => {
    const separator = part.indexOf("=");
    if (separator === -1) return false;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    return name === TRIAL_INTENT_COOKIE && value === "1";
  });
}
