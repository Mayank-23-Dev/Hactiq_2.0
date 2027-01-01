// src/pages/AuthCallbackPage.tsx
import { useEffect, useState } from "react";
import { Check, ExternalLink, Loader2, AlertCircle } from "lucide-react";
import { useNavigate } from "react-router";
import { supabase } from "../lib/supabase";

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isTauri =
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);

  const deepLinkUrl = (() => {
    const search = typeof window !== "undefined" ? window.location.search : "";
    const hash = typeof window !== "undefined" ? window.location.hash : "";
    return `hactiq://auth/callback${search}${hash}`;
  })();

  useEffect(() => {
    let active = true;

    const handleCallback = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const errorParam = params.get("error_description") || params.get("error");
        if (errorParam) {
          throw new Error(errorParam);
        }

        const code = params.get("code");
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            // If session was already exchanged automatically by detectSessionInUrl, confirm session exists
            const { data: sessionData } = await supabase.auth.getSession();
            if (!sessionData.session) {
              throw error;
            }
          }
        } else {
          await supabase.auth.getSession();
        }

        if (!active) return;
        setStatus("success");

        // Inside the app (or normal web dev preview), redirect cleanly to Home after a brief confirmation
        if (isTauri || window.location.hostname === "localhost") {
          setTimeout(() => navigate("/", { replace: true }), 900);
        }
      } catch (err: any) {
        if (!active) return;
        setErrorMsg(err?.message || "Authentication could not be completed.");
        setStatus("error");
      }
    };

    handleCallback();
    return () => {
      active = false;
    };
  }, [isTauri, navigate]);

  return (
    <div className="min-h-screen w-full bg-[#f5f5f5] dark:bg-background flex flex-col items-center justify-center p-6 text-foreground">
      {/* Top minimal wordmark */}
      <div className="fixed top-7 left-0 right-0 flex items-center justify-center gap-2.5 select-none">
        <img src="/logo-mark.png" alt="Hactiq" className="w-7 h-7 object-contain" />
        <span className="text-[16px] font-semibold tracking-tight text-foreground">
          Hactiq
        </span>
      </div>

      <div className="w-full max-w-md flex flex-col items-center text-center">
        {status === "loading" && (
          <>
            <Loader2 className="w-7 h-7 animate-spin text-muted-foreground mb-4" />
            <h1 className="font-display-heading text-[26px] leading-[1.2] text-foreground mb-2">
              Finishing sign-in...
            </h1>
            <p className="text-[14px] text-muted-foreground">
              Connecting your Hactiq workspace.
            </p>
          </>
        )}

        {status === "error" && (
          <>
            <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mb-5">
              <AlertCircle className="w-6 h-6 text-red-600" />
            </div>
            <h1 className="font-display-heading text-[26px] leading-[1.2] text-foreground mb-2">
              Sign-in failed
            </h1>
            <p className="text-[14px] text-muted-foreground mb-6">{errorMsg}</p>
            <button
              type="button"
              onClick={() => navigate("/login")}
              className="px-5 py-2.5 rounded-[8px] bg-[#0a0a0a] hover:bg-[#171717] text-[14px] font-medium text-white cursor-pointer"
            >
              Back to Sign In
            </button>
          </>
        )}

        {status === "success" && (
          <>
            <div className="w-12 h-12 rounded-full bg-[#dcfce7] border border-[#16a34a]/25 flex items-center justify-center mb-5">
              <Check className="w-6 h-6 text-[#16a34a]" strokeWidth={2.2} />
            </div>

            <h1 className="font-display-heading text-[28px] leading-[1.2] text-foreground mb-2">
              You&apos;re now logged in!
            </h1>
            <p className="text-[14px] text-muted-foreground mb-6">
              You can close this window now and continue in Hactiq.
            </p>

            {!isTauri ? (
              <a
                href={deepLinkUrl}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] bg-white border border-[#d4d4d4] hover:border-[#0a0a0a] text-[14px] font-medium text-[#171717] transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
              >
                <span>Open Hactiq</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#525252]" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => navigate("/")}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#0a0a0a] hover:bg-[#171717] text-[14px] font-medium text-white transition-colors cursor-pointer"
              >
                <span>Open Workspace</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
