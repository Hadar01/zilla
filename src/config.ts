// Site-wide settings. The site address is VITE_SITE_URL in .env.

// import.meta.env exists under Vite and Vitest, not when the build scripts run in plain Node.
const env: Partial<ImportMetaEnv> = import.meta.env ?? {};

/** IST calendar date of puzzle #1. Changing it after launch renumbers every puzzle. */
export const LAUNCH_DATE = '2026-12-07';

/** Public address, from VITE_SITE_URL in .env. */
export const SITE_URL = env.VITE_SITE_URL || 'https://ryuk.live';

export const MAX_GUESSES = 6;

/** Phase 2: base URL of the anonymous solve counter. Empty = off. See src/lib/community.ts. */
export const COMMUNITY_API = env.VITE_COMMUNITY_API ?? '';
