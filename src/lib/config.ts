// Values the organisers chose. Change them here only.
export const SITE_NAME = "Freshers CP Leaderboard";
export const SITE_TAGLINE = "Codeforces standings for this year's freshers";

/** Accepted submissions before this moment are ignored (15 Dec 2026, 12:00 am IST). */
export const COUNT_FROM_SECONDS = Date.parse("2026-12-15T00:00:00+05:30") / 1000;

/** Each counted contest adds this much to the multiplier. */
export const CONTEST_BONUS = 0.2;

/** A solved problem Codeforces has not rated yet counts as this much until its rating appears. */
export const UNRATED_POINTS = 800;

/** The refresh button on a row re-checks Codeforces at most this often per fresher. */
export const REFRESH_COOLDOWN_SECONDS = 30;

/** An entry older than this is fetched again from Codeforces. */
export const STALE_AFTER_MINUTES = 10;

export const MAX_PARTICIPANTS = 500;
