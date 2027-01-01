// src/pages/AuthActionPage.tsx
import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router";
import { supabase } from "../lib/supabase";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";

export default function AuthActionPage() {
  const navigate = useNavigate();

  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setHasSession(Boolean(data.session));
      setChecking(false);
    });
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateErr) throw updateErr;
      setDone(true);
      toast.success("Password updated.");
      setTimeout(() => navigate("/"), 1200);
    } catch (err: any) {
      setError(err?.message || "Failed to update password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#f5f5f5] dark:bg-background flex items-center justify-center p-6 text-foreground">
      <div className="w-full max-w-[400px] dub-card p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <img src="/logo-mark.png" alt="Hactiq" className="w-7 h-7 object-contain" />
          <span className="text-[15px] font-semibold">Hactiq</span>
        </div>

        {checking ? (
          <div className="py-8 flex flex-col items-center gap-2 text-muted-foreground text-[13px]">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span>Verifying link...</span>
          </div>
        ) : done ? (
          <div className="py-4 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-[#16a34a] mx-auto" />
            <h1 className="text-[20px] font-semibold">Password updated</h1>
            <p className="text-[13px] text-muted-foreground">Redirecting to your workspace...</p>
          </div>
        ) : !hasSession ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2 p-3 rounded-[8px] bg-red-50 border border-red-200 text-red-700 text-[13px]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>This link is invalid or has expired. Please request a new one.</span>
            </div>
            <Link
              to="/login"
              className="w-full h-10 rounded-[8px] bg-[#0a0a0a] text-white text-[14px] font-medium flex items-center justify-center"
            >
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <h1 className="text-[20px] font-semibold text-foreground">Set new password</h1>
              <p className="text-[13px] text-muted-foreground mt-1">
                Choose a new password for your Hactiq account.
              </p>
            </div>

            {error && (
              <div className="p-3 rounded-[8px] bg-red-50 border border-red-200 text-red-700 text-[13px]">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[12px] font-medium">New password</label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 px-3 rounded-[6px] bg-card border border-[#0a0a0a] dark:border-border text-[14px]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[12px] font-medium">Confirm password</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 px-3 rounded-[6px] bg-card border border-[#0a0a0a] dark:border-border text-[14px]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-[8px] bg-[#0a0a0a] hover:bg-[#171717] text-white text-[14px] font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Update password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
