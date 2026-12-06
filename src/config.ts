// Site-wide settings. Set LAUNCH_DATE here and VITE_SITE_URL in .env before going live.

// import.meta.env exists under Vite and Vitest, not when the build scripts run in plain Node.
const env: Partial<ImportMetaEnv> = import.meta.env ?? {};

/** IST calendar date of puzzle #1. Placeholder: set it to the real launch day. */
export const LAUNCH_DATE = '2026-12-15';

/** Public address, from VITE_SITE_URL in .env (placeholder until the domain is chosen). */
export const SITE_URL = env.VITE_SITE_URL || 'https://zilla.example.com';

export const MAX_GUESSES = 6;

/** Phase 2: base URL of the anonymous solve counter. Empty = off. See src/lib/community.ts. */
export const COMMUNITY_API = env.VITE_COMMUNITY_API ?? '';
