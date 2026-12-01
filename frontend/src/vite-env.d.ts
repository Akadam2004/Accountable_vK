/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The Supabase project's address, put in the bundle by `vite build` (spec N13). */
  readonly SUPABASE_URL: string;
  /** Supabase's publishable key, the only key the browser holds (spec C19). */
  readonly SUPABASE_PUBLISHABLE_KEY: string;
}
