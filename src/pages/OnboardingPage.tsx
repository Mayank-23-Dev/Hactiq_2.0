// src/pages/OnboardingPage.tsx
import React, { useState } from "react";
import { useNavigate, Link, Navigate } from "react-router";
import {
  ArrowUpRight,
  Copy,
  Check,
  ChevronRight,
  Loader2,
  AlertCircle,
  Bell,
  Target,
  Kanban,
  Flame,
  BarChart3,
  Mail,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";

type OnboardingMode = "login" | "signup";

const STEPS = [
  { id: "signup", label: "SIGN UP" },
  { id: "permissions", label: "PERMISSIONS" },
  { id: "setup", label: "SET UP" },
  { id: "personalize", label: "PERSONALIZE" },
] as const;

interface OnboardingPageProps {
  initialMode?: OnboardingMode;
}

export default function OnboardingPage({ initialMode = "login" }: OnboardingPageProps) {
  const { login, signup, loginWithGoogle, user, loading, isLoading } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<OnboardingMode>(initialMode);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(0);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(false);
  const [focusArea, setFocusArea] = useState<string>("Daily Goals");

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-background flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // If already signed in on step 0, go straight to workspace (unless stepping through setup)
  if (user && activeStep === 0) {
    return <Navigate to="/" replace />;
  }

  const handleBrowserSignIn = async () => {
    setError(null);
    try {
      await loginWithGoogle();
      navigate("/");
    } catch (err: any) {
      setError(err?.message || "Browser sign-in failed. Please try again.");
    }
  };

  const handleCopyLink = async () => {
    const link = `${window.location.origin}/login`;
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      toast.success("Sign-in link copied to clipboard");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("Could not copy link");
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password.trim() || (mode === "signup" && !name.trim())) {
      setError("Please fill in all required fields.");
      return;
    }

    try {
      if (mode === "signup") {
        await signup(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      navigate("/");
    } catch (err: any) {
      setError(err?.message || "Authentication failed. Please check your details.");
    }
  };

  const finishOnboarding = () => {
    localStorage.setItem("hactiq_onboarding_done", "true");
    localStorage.setItem("hactiq_focus_area", focusArea);
    navigate("/");
  };

  return (
    <div className="min-h-screen w-full bg-background text-foreground flex flex-col">
      {/* Top Stepper Bar */}
      <header className="h-12 border-b border-border bg-card flex items-center justify-center px-6 shrink-0 app-drag-region">
        <nav className="flex items-center gap-2 sm:gap-4 app-no-drag" aria-label="Onboarding steps">
          {STEPS.map((step, idx) => {
            const isActive = idx === activeStep;
            const isDone = idx < activeStep;
            return (
              <React.Fragment key={step.id}>
                <button
                  type="button"
                  onClick={() => idx <= activeStep && setActiveStep(idx)}
                  className={`text-[11px] font-medium tracking-[0.06em] transition-colors cursor-default ${
                    isActive
                      ? "text-foreground"
                      : isDone
                      ? "text-[#16a34a] cursor-pointer hover:underline"
                      : "text-muted-foreground"
                  }`}
                >
                  {step.label}
                </button>
                {idx < STEPS.length - 1 && (
                  <ChevronRight className="w-3 h-3 text-[#d4d4d4] shrink-0" />
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </header>

      {/* Main Split Content */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 min-h-0">
        {/* Left Auth / Setup Panel */}
        <section className="flex flex-col items-center justify-center px-6 py-12 sm:px-12 bg-background">
          <div className="w-full max-w-[380px]">
            {/* Brand Wordmark */}
            <div className="flex items-center justify-center lg:justify-start gap-2.5 mb-6">
              <img src="/logo-mark.png" alt="Hactiq" className="w-7 h-7 object-contain" />
              <span className="text-[17px] font-semibold tracking-tight text-foreground">
                Hactiq
              </span>
            </div>

            {activeStep === 0 && (
              <>
                <h1 className="font-display-heading text-[36px] leading-[1.1] text-foreground text-center lg:text-left mb-2.5">
                  {mode === "signup" ? "Create your workspace" : "Let's get you started"}
                </h1>
                <p className="text-[15px] leading-[1.5] text-muted-foreground text-center lg:text-left mb-8">
                  Goals, habits, and Kanban boards — built for calm focus on your desktop.
                </p>

                {error && (
                  <div className="mb-4 p-3 rounded-[8px] bg-red-50 border border-red-200 text-red-700 text-[13px] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{error}</span>
                  </div>
                )}

                {!showEmailForm ? (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={handleBrowserSignIn}
                      disabled={isLoading}
                      className="w-full h-11 px-4 rounded-[8px] bg-[#0a0a0a] hover:bg-[#171717] disabled:opacity-60 text-white text-[14px] font-medium flex items-center justify-center gap-2 transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.05)] cursor-pointer"
                    >
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <span>Sign in via browser</span>
                          <ArrowUpRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="w-full h-10 px-4 rounded-[8px] bg-card hover:bg-muted border border-border text-[14px] font-medium text-foreground flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {copiedLink ? (
                        <>
                          <Check className="w-4 h-4 text-[#16a34a]" />
                          <span>Link copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-muted-foreground" />
                          <span>Copy sign-in link</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowEmailForm(true)}
                      className="w-full h-10 px-4 rounded-[8px] bg-transparent hover:bg-muted text-[13px] font-medium text-muted-foreground hover:text-foreground flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Continue with email &amp; password</span>
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleEmailSubmit} className="space-y-3.5">
                    {mode === "signup" && (
                      <div>
                        <label className="block text-[12px] font-medium text-foreground mb-1">
                          Full name
                        </label>
                        <input
                          type="text"
                          required
                          disabled={isLoading}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Mayank"
                          className="w-full h-10 px-3 rounded-[6px] bg-card border border-[#0a0a0a] dark:border-border text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb]"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[12px] font-medium text-foreground mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        required
                        disabled={isLoading}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full h-10 px-3 rounded-[6px] bg-card border border-[#0a0a0a] dark:border-border text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb]"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-foreground mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        disabled={isLoading}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-10 px-3 rounded-[6px] bg-card border border-[#0a0a0a] dark:border-border text-[14px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb]"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full h-11 px-4 rounded-[8px] bg-[#0a0a0a] hover:bg-[#171717] disabled:opacity-60 text-white text-[14px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{mode === "signup" ? "Create account" : "Sign in"}</span>
                    </button>

                    <div className="flex items-center justify-between pt-1 text-[13px]">
                      <button
                        type="button"
                        onClick={() => setShowEmailForm(false)}
                        className="text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        ← Back
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode(mode === "login" ? "signup" : "login");
                          setError(null);
                        }}
                        className="text-[#2563eb] hover:underline font-medium cursor-pointer"
                      >
                        {mode === "login" ? "Need an account?" : "Already have one?"}
                      </button>
                    </div>
                  </form>
                )}

                <p className="mt-7 text-[12px] text-muted-foreground text-center lg:text-left leading-relaxed">
                  By continuing, you agree to Hactiq&apos;s{" "}
                  <Link to="/" className="text-foreground underline underline-offset-2">
                    Terms
                  </Link>{" "}
                  and{" "}
                  <Link to="/" className="text-foreground underline underline-offset-2">
                    Privacy Policy
                  </Link>
                  .
                </p>
              </>
            )}

            {activeStep === 1 && (
              <div className="space-y-5">
                <h1 className="font-display-heading text-[32px] leading-[1.15] text-foreground">
                  Desktop permissions
                </h1>
                <p className="text-[14px] text-muted-foreground">
                  Allow native reminders so Hactiq can nudge you about streaks and due tasks without a browser tab open.
                </p>
                <div className="dub-card p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-[8px] bg-[#dbeaff] flex items-center justify-center">
                      <Bell className="w-4 h-4 text-[#2563eb]" />
                    </div>
                    <div>
                      <p className="text-[14px] font-medium text-foreground">Notifications</p>
                      <p className="text-[12px] text-muted-foreground">Native OS alerts</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNotifEnabled((v) => !v)}
                    className={`px-3 py-1.5 rounded-[8px] text-[13px] font-medium border transition-colors cursor-pointer ${
                      notifEnabled
                        ? "bg-[#dcfce7] border-[#16a34a]/30 text-[#16a34a]"
                        : "bg-card border-border text-foreground hover:bg-muted"
                    }`}
                  >
                    {notifEnabled ? "Enabled" : "Allow"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="w-full h-11 rounded-[8px] bg-[#0a0a0a] hover:bg-[#171717] text-white text-[14px] font-medium cursor-pointer"
                >
                  Continue
                </button>
              </div>
            )}

            {activeStep === 2 && (
              <div className="space-y-5">
                <h1 className="font-display-heading text-[32px] leading-[1.15] text-foreground">
                  Set up your focus
                </h1>
                <p className="text-[14px] text-muted-foreground">
                  Pick where Hactiq should open each time you launch the app.
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { name: "Daily Goals", desc: "Today's checklist, mood & energy" },
                    { name: "Kanban Board", desc: "Visual stages across projects" },
                    { name: "Habits & Streaks", desc: "Recurring consistency tracker" },
                  ].map((item) => {
                    const selected = focusArea === item.name;
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => setFocusArea(item.name)}
                        className={`text-left p-3.5 rounded-[12px] border transition-colors cursor-pointer ${
                          selected
                            ? "border-[#2563eb] bg-[#dbeaff]/40"
                            : "border-border bg-card hover:bg-muted"
                        }`}
                      >
                        <p className="text-[14px] font-medium text-foreground">{item.name}</p>
                        <p className="text-[12px] text-muted-foreground">{item.desc}</p>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => setActiveStep(3)}
                  className="w-full h-11 rounded-[8px] bg-[#0a0a0a] hover:bg-[#171717] text-white text-[14px] font-medium cursor-pointer"
                >
                  Continue
                </button>
              </div>
            )}

            {activeStep === 3 && (
              <div className="space-y-5">
                <div className="w-10 h-10 rounded-full bg-[#dcfce7] border border-[#16a34a]/25 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-[#16a34a]" />
                </div>
                <h1 className="font-display-heading text-[32px] leading-[1.15] text-foreground">
                  You&apos;re ready to ship
                </h1>
                <p className="text-[14px] text-muted-foreground">
                  Your workspace is configured for <span className="text-foreground font-medium">{focusArea}</span>. Everything syncs automatically.
                </p>
                <button
                  type="button"
                  onClick={finishOnboarding}
                  className="w-full h-11 rounded-[8px] bg-[#1e40af] hover:bg-[#1e3a8a] text-white text-[14px] font-medium cursor-pointer"
                >
                  Open Hactiq
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right Showcase Panel (Dub Dotted Canvas + Elevated UI Preview) */}
        <section className="hidden lg:flex relative overflow-hidden bg-[#f5f5f5] dark:bg-muted border-l border-border dub-dot-grid items-center justify-center p-12">
          <div className="w-full max-w-[460px] space-y-6">
            {/* Floating Dub Feature Pills */}
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-border text-[13px] font-medium text-foreground">
                <Target className="w-3.5 h-3.5 text-[#ea580c]" />
                Daily Goals
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-border text-[13px] font-medium text-foreground">
                <Kanban className="w-3.5 h-3.5 text-[#2563eb]" />
                Kanban Boards
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-border text-[13px] font-medium text-foreground">
                <Flame className="w-3.5 h-3.5 text-[#16a34a]" />
                Habit Streaks
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-card border border-border text-[13px] font-medium text-foreground">
                <BarChart3 className="w-3.5 h-3.5 text-[#7c3aed]" />
                Insights
              </span>
            </div>

            {/* Flat Elevated Product Preview Card */}
            <div className="dub-elevated-card p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-[0.06em] text-muted-foreground">
                    Today
                  </p>
                  <p className="text-[16px] font-semibold text-foreground">Focus checklist</p>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#dcfce7] text-[#16a34a] text-[12px] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
                  2 / 3 done
                </span>
              </div>

              <div className="space-y-2">
                {[
                  { title: "Review sprint roadmap", tag: "Work", done: true, color: "#2563eb" },
                  { title: "Deep work session — 45 min", tag: "Focus", done: true, color: "#7c3aed" },
                  { title: "Evening reflection log", tag: "Habit", done: false, color: "#16a34a" },
                ].map((row) => (
                  <div
                    key={row.title}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-[8px] border border-border bg-background"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 ${
                          row.done
                            ? "bg-[#0a0a0a] border-[#0a0a0a] text-white"
                            : "border-[#d4d4d4] bg-card"
                        }`}
                      >
                        {row.done && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span
                        className={`text-[13px] truncate ${
                          row.done ? "line-through text-muted-foreground" : "text-foreground font-medium"
                        }`}
                      >
                        {row.title}
                      </span>
                    </div>
                    <span
                      className="text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0"
                      style={{ color: row.color, backgroundColor: `${row.color}14` }}
                    >
                      {row.tag}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <p className="font-display-heading text-[26px] leading-[1.2] text-foreground">
              Clarity, not clutter.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
