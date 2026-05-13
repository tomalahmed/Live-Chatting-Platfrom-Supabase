import { createBrowserClient } from "@supabase/ssr";

/** Single browser Supabase client so every component shares one connection (better for Realtime + fewer re-renders). */

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let browserClient;

/** One browser client per tab so hooks do not re-subscribe every render. */
export const createClient = () => {
  if (!browserClient && supabaseUrl && supabaseKey) {
    browserClient = createBrowserClient(supabaseUrl, supabaseKey);
  }
  return browserClient;
};
