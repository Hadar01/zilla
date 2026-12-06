// Site-wide settings. Set LAUNCH_DATE here and VITE_SITE_URL in .env before going live.

/** IST calendar date of puzzle #1. Placeholder: set it to the real launch day. */
export const LAUNCH_DATE = '2026-12-15';

/** Public address, from VITE_SITE_URL in .env (placeholder until the domain is chosen). */
export const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://zilla.example.com';

export const MAX_GUESSES = 6;
