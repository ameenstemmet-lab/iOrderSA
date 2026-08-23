// Temporary local-preview mode: active whenever Supabase isn't configured.
// Delete this whole src/lib/mock/ directory (and the `if (MOCK_MODE) ...`
// early-returns that reference it) once a real Supabase project is wired up.
export const MOCK_MODE = !process.env.NEXT_PUBLIC_SUPABASE_URL
