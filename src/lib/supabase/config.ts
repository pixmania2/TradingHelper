// Both values are public by design: row-level security in the database
// keeps each user's rows private. Env vars override them if set.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://tptxwqccwdndvvgftowt.supabase.co";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_2WPGdCyOBHScoMBbRNPIrw_j4Rb6yhg";
/** A username like "asha" signs in as asha@tradedesk.local */
export const LOGIN_DOMAIN = "tradedesk.local";
export const toEmail = (user: string) =>
  user.includes("@") ? user.trim() : `${user.trim().toLowerCase()}@${LOGIN_DOMAIN}`;
