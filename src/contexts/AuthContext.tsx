import React, { createContext, useContext, useState, useEffect } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { supabase, setSupabaseUserHeader } from "../lib/supabase";
import { isTauriDesktop, openExternalUrl, startDesktopOAuthLoopback } from "../lib/desktop";
import { toast } from "sonner";

export interface UserProfile {
  name: string;
  email: string;
  avatar: string;
  bio?: string;
  avatarUrl?: string;
}

export interface AuthContextType {
  user: UserProfile | null;
  userProfile: UserProfile;
  isAuthenticated: boolean;
  isLoading: boolean;
  loading: boolean;
  uid: string | null;
  emailVerified: boolean;
  creationTime: string | null;
  resendVerification: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const DEFAULT_PROFILE: UserProfile = {
  name: "Hactiq User",
  email: "",
  avatar: "HU",
  bio: "",
  avatarUrl: "",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  return parts
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function getMetadataName(supaUser: SupabaseUser): string {
  const meta = supaUser.user_metadata || {};
  return (
    meta.full_name ||
    meta.name ||
    supaUser.email?.split("@")[0] ||
    "User"
  );
}

function getMetadataAvatarUrl(supaUser: SupabaseUser): string {
  const meta = supaUser.user_metadata || {};
  return meta.avatar_url || meta.picture || "";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const stored =
        localStorage.getItem("hactiq_current_user") ||
        localStorage.getItem("gt_user_profile");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [uid, setUid] = useState<string | null>(() => {
    try {
      return localStorage.getItem("hactiq_auth_uid") || null;
    } catch {
      return null;
    }
  });
  const [emailVerified, setEmailVerified] = useState(false);
  const [creationTime, setCreationTime] = useState<string | null>(null);

  // Safety timeout so app never hangs on a loading screen
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => {
      console.warn("Auth loading safety timeout triggered.");
      setLoading(false);
    }, 6000);
    return () => clearTimeout(timer);
  }, [loading]);

  const syncUserProfile = async (supaUser: SupabaseUser): Promise<UserProfile> => {
    const name = getMetadataName(supaUser);
    const email = supaUser.email || "";
    const providerAvatar = getMetadataAvatarUrl(supaUser);
    const fallbackAvatar = getInitials(name);

    try {
      // 1. Existing profile by Supabase Auth UID
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", supaUser.id)
        .maybeSingle();

      if (existingProfile) {
        const isCustomUploaded =
          existingProfile.avatar_url &&
          existingProfile.avatar_url.startsWith("data:image");
        const needsAvatarUpdate =
          Boolean(providerAvatar) &&
          (!existingProfile.avatar_url ||
            (!isCustomUploaded && existingProfile.avatar_url !== providerAvatar));
        const needsNameUpdate =
          Boolean(name) &&
          name !== "User" &&
          (!existingProfile.name || existingProfile.name === "User");

        if (needsAvatarUpdate || needsNameUpdate) {
          const updates: Record<string, string> = {
            updated_at: new Date().toISOString(),
          };
          if (needsAvatarUpdate) updates.avatar_url = providerAvatar;
          if (needsNameUpdate) updates.name = name;
          await supabase.from("profiles").update(updates).eq("id", supaUser.id);
        }

        return {
          name: existingProfile.name || name,
          email: existingProfile.email || email,
          avatar: existingProfile.avatar || fallbackAvatar,
          bio: existingProfile.bio || "",
          avatarUrl: existingProfile.avatar_url || providerAvatar || "",
        };
      }

      // 2. Create new profile row linked to auth.uid()
      const { data: inserted, error: upsertError } = await supabase
        .from("profiles")
        .upsert(
          {
            id: supaUser.id,
            name,
            email,
            avatar: fallbackAvatar,
            avatar_url: providerAvatar,
            bio: "",
          },
          { onConflict: "id" }
        )
        .select()
        .maybeSingle();

      if (upsertError) {
        console.warn("Profile upsert warning:", upsertError.message);
      }

      // 3. Seed starter templates for brand new users
      try {
        const { data: existingTemplates } = await supabase
          .from("goal_templates")
          .select("id")
          .eq("user_id", supaUser.id)
          .limit(1);

        if (!existingTemplates || existingTemplates.length === 0) {
          const t1Id = `seed-essentials-${supaUser.id}`;
          const t2Id = `seed-quickwins-${supaUser.id}`;

          const { error: tErr } = await supabase.from("goal_templates").insert([
            {
              id: t1Id,
              user_id: supaUser.id,
              name: "Daily Essentials",
              description: "Core habits to anchor your day",
            },
            {
              id: t2Id,
              user_id: supaUser.id,
              name: "Quick Wins",
              description: "Small tasks that build momentum",
            },
          ]);

          if (!tErr) {
            await supabase.from("goal_template_items").insert([
              {
                id: `seed-ess1-${supaUser.id}`,
                template_id: t1Id,
                title: "Plan top 3 priorities for today",
                category: "Work",
                priority: "high",
                notes: "",
              },
              {
                id: `seed-ess2-${supaUser.id}`,
                template_id: t1Id,
                title: "Drink 8 glasses of water",
                category: "Health",
                priority: "medium",
                notes: "",
              },
              {
                id: `seed-qw1-${supaUser.id}`,
                template_id: t2Id,
                title: "Clear inbox to zero",
                category: "Work",
                priority: "medium",
                notes: "",
              },
            ]);
          }
        }
      } catch (seedErr) {
        console.warn("Starter template seed skipped:", seedErr);
      }

      // 4. Ensure user_preferences row exists
      try {
        const { data: existingPrefs } = await supabase
          .from("user_preferences")
          .select("id")
          .eq("id", supaUser.id)
          .maybeSingle();

        if (!existingPrefs) {
          await supabase.from("user_preferences").upsert({
            id: supaUser.id,
            theme: "light",
            email_digest: true,
            push_notifications: false,
            task_updates: true,
            custom_config: {
              boardStages: [
                { id: "todo", name: "To Do", order: 1 },
                { id: "in-progress", name: "In Progress", order: 2 },
                { id: "done", name: "Done", order: 3 },
              ],
            },
            ai_features: {},
            groq_api_key: "",
          });
        }
      } catch (prefErr) {
        console.warn("Preferences init skipped:", prefErr);
      }

      return {
        name: inserted?.name || name,
        email: inserted?.email || email,
        avatar: inserted?.avatar || fallbackAvatar,
        bio: inserted?.bio || "",
        avatarUrl: inserted?.avatar_url || providerAvatar || "",
      };
    } catch (err) {
      console.error("Failed syncing profile:", err);
      return {
        name,
        email,
        avatar: fallbackAvatar,
        bio: "",
        avatarUrl: providerAvatar,
      };
    }
  };

  const applySessionUser = async (supaUser: SupabaseUser | null) => {
    if (!supaUser) {
      setSupabaseUserHeader(null);
      setUid(null);
      setUser(null);
      setEmailVerified(false);
      setCreationTime(null);
      localStorage.removeItem("hactiq_current_user");
      localStorage.removeItem("gt_user_profile");
      localStorage.removeItem("gt_viewing_friend_dashboard");
      return;
    }

    setSupabaseUserHeader(supaUser.id, supaUser.email || null);
    setUid(supaUser.id);
    setEmailVerified(Boolean(supaUser.email_confirmed_at));
    setCreationTime(supaUser.created_at || null);

    const profileData = await syncUserProfile(supaUser);
    localStorage.setItem("hactiq_current_user", JSON.stringify(profileData));
    localStorage.setItem("gt_user_profile", JSON.stringify(profileData));
    setUser(profileData);
  };

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        await applySessionUser(data.session?.user ?? null);
      })
      .catch((err) => {
        console.error("Supabase getSession error:", err);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (!mounted) return;
        await applySessionUser(session?.user ?? null);
        setLoading(false);
        setIsLoading(false);
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const signup = async (name: string, email: string, password: string) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: name },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
      if (data.user && !data.session) {
        toast.info("Verification email sent. Please confirm your email to sign in.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithGoogle = async () => {
    setIsLoading(true);
    try {
      if (isTauriDesktop()) {
        // Domain-free desktop OAuth: temporary http://127.0.0.1:<port>/callback loopback
        const { callbackUrl, waitForQuery } = await startDesktopOAuthLoopback();
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: callbackUrl,
            skipBrowserRedirect: true,
          },
        });
        if (error) throw error;
        if (!data?.url) throw new Error("Could not generate sign-in URL.");

        await openExternalUrl(data.url);

        const query = await waitForQuery;
        const params = new URLSearchParams(query);
        const errDesc = params.get("error_description") || params.get("error");
        if (errDesc) throw new Error(errDesc);

        const code = params.get("code");
        if (!code) throw new Error("Missing authorization code from browser sign-in.");

        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) throw exchangeError;
        return;
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
    } catch (err) {
      setIsLoading(false);
      throw err;
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await supabase.auth.signOut();
      await applySessionUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const updateUserProfile = async (updates: Partial<UserProfile>) => {
    const { data: userData } = await supabase.auth.getUser();
    const current = userData?.user;
    if (!current) return;

    const nextName = updates.name ?? user?.name ?? "User";
    const avatar = getInitials(nextName);

    if (updates.name) {
      await supabase.auth.updateUser({ data: { full_name: updates.name } });
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        name: updates.name,
        email: updates.email,
        bio: updates.bio,
        avatar_url: updates.avatarUrl,
        avatar,
        updated_at: new Date().toISOString(),
      })
      .eq("id", current.id);

    if (error) throw error;

    setUser((prev) => {
      const merged = prev
        ? { ...prev, ...updates, avatar }
        : {
            name: nextName,
            email: updates.email || current.email || "",
            avatar,
            bio: updates.bio || "",
            avatarUrl: updates.avatarUrl || "",
          };
      localStorage.setItem("hactiq_current_user", JSON.stringify(merged));
      localStorage.setItem("gt_user_profile", JSON.stringify(merged));
      return merged;
    });
  };

  const resendVerification = async () => {
    const { data: userData } = await supabase.auth.getUser();
    const email = userData?.user?.email;
    if (!email) return;

    const lastSent = localStorage.getItem("hactiq_last_verification_sent");
    const now = Date.now();
    if (lastSent && now - parseInt(lastSent, 10) < 60 * 1000) {
      toast.warning("Please wait 1 minute before resending.");
      return;
    }

    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
    });
    if (error) {
      toast.error(error.message || "Failed to send verification email.");
    } else {
      localStorage.setItem("hactiq_last_verification_sent", String(now));
      toast.success("Verification email sent!");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile: user || DEFAULT_PROFILE,
        isAuthenticated: !!user,
        isLoading,
        loading,
        uid,
        emailVerified,
        creationTime,
        resendVerification,
        login,
        signup,
        loginWithGoogle,
        logout,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
