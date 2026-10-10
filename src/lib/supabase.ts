import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("Supabase credentials missing from environment configuration.");
}

// Active user session state - initialized synchronously from localStorage for instant reload persistence
let currentUserId: string | null = null;
let currentUserEmail: string | null = null;

try {
  if (typeof window !== "undefined" && window.localStorage) {
    currentUserId = localStorage.getItem("hactiq_auth_uid") || null;
    currentUserEmail = localStorage.getItem("hactiq_auth_email") || null;

    if (!currentUserEmail) {
      const cachedProfile = localStorage.getItem("hactiq_current_user") || localStorage.getItem("gt_user_profile");
      if (cachedProfile) {
        try {
          const parsed = JSON.parse(cachedProfile);
          if (parsed?.email) {
            currentUserEmail = parsed.email;
          }
        } catch {
          // Ignore JSON parse errors
        }
      }
    }
  }
} catch {
  // Ignore localStorage access errors
}

// Custom fetch interceptor to guarantee x-user-id and x-user-email on every Supabase network call
const customFetch: typeof fetch = async (input, init) => {
  let headers: Headers;
  if (typeof Request !== "undefined" && input instanceof Request) {
    headers = new Headers(input.headers);
    if (init && init.headers) {
      new Headers(init.headers).forEach((value, key) => {
        headers.set(key, value);
      });
    }
  } else {
    headers = new Headers((init && init.headers) || {});
  }

  if (currentUserId) {
    headers.set("x-user-id", currentUserId);
  } else {
    headers.delete("x-user-id");
  }

  if (currentUserEmail) {
    headers.set("x-user-email", currentUserEmail.toLowerCase().trim());
  } else {
    headers.delete("x-user-email");
  }

  return fetch(input, {
    ...init,
    headers
  });
};

export const supabase = createClient(supabaseUrl || "", supabaseAnonKey || "", {
  global: {
    fetch: customFetch
  }
});

export const setSupabaseUserHeader = (uid: string | null, email?: string | null) => {
  currentUserId = uid;
  currentUserEmail = email ? email.toLowerCase().trim() : null;

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      if (uid) {
        localStorage.setItem("hactiq_auth_uid", uid);
        if (email) {
          localStorage.setItem("hactiq_auth_email", email.toLowerCase().trim());
        } else {
          localStorage.removeItem("hactiq_auth_email");
        }
      } else {
        localStorage.removeItem("hactiq_auth_uid");
        localStorage.removeItem("hactiq_auth_email");
      }
    }
  } catch (e) {
    console.warn("Unable to sync auth headers to localStorage:", e);
  }

  // Also update rest.headers on Postgrest client for deep compatibility
  try {
    const restHeaders = (supabase as any)?.rest?.headers;
    if (restHeaders) {
      if (typeof restHeaders.set === "function") {
        if (uid) {
          restHeaders.set("x-user-id", uid);
          if (email) {
            restHeaders.set("x-user-email", email.toLowerCase().trim());
          } else {
            restHeaders.delete("x-user-email");
          }
        } else {
          restHeaders.delete("x-user-id");
          restHeaders.delete("x-user-email");
        }
      } else {
        if (uid) {
          restHeaders["x-user-id"] = uid;
          if (email) restHeaders["x-user-email"] = email.toLowerCase().trim();
        } else {
          delete restHeaders["x-user-id"];
          delete restHeaders["x-user-email"];
        }
      }
    }
  } catch (e) {
    console.warn("Could not set supabase rest header:", e);
  }
};

// Immediately apply cached headers to rest client
if (currentUserId) {
  setSupabaseUserHeader(currentUserId, currentUserEmail);
}

