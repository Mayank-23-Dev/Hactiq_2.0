import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("Supabase credentials missing from environment configuration.");
}

// Synchronous snapshot of the active authenticated user for store callbacks.
// Actual API authorization is enforced strictly by Supabase Auth JWTs on the server.
let cachedUid: string | null = null;
let cachedEmail: string | null = null;

try {
  if (typeof window !== "undefined" && window.localStorage) {
    cachedUid = localStorage.getItem("hactiq_auth_uid") || null;
    cachedEmail = localStorage.getItem("hactiq_auth_email") || null;
  }
} catch {
  // Ignore localStorage access errors
}

export const supabase = createClient(supabaseUrl || "", supabaseAnonKey || "", {
  auth: {
    flowType: "pkce",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const setSupabaseUserHeader = (uid: string | null, email?: string | null) => {
  cachedUid = uid;
  cachedEmail = email ? email.toLowerCase().trim() : null;

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      if (uid) {
        localStorage.setItem("hactiq_auth_uid", uid);
        if (cachedEmail) {
          localStorage.setItem("hactiq_auth_email", cachedEmail);
        } else {
          localStorage.removeItem("hactiq_auth_email");
        }
      } else {
        localStorage.removeItem("hactiq_auth_uid");
        localStorage.removeItem("hactiq_auth_email");
      }
    }
  } catch {
    // Ignore storage errors
  }
};

/**
 * Synchronous accessor mirroring the old `auth.currentUser` shape
 * so store callbacks don't require async refactors.
 */
export const getAuthUser = (): { uid: string; email: string | null } | null => {
  if (!cachedUid) return null;
  return { uid: cachedUid, email: cachedEmail };
};
