// src/components/desktop/SplashScreen.tsx
interface SplashScreenProps {
  title?: string;
  subtitle?: string;
  /** Optional 0-100 progress for installer/update views; omit for indeterminate startup bar */
  progress?: number;
}

export function SplashScreen({
  title = "Getting Hactiq ready",
  subtitle = "This might take up to a few seconds.",
  progress,
}: SplashScreenProps) {
  const isDeterminate = typeof progress === "number" && Number.isFinite(progress);
  const clamped = isDeterminate ? Math.max(0, Math.min(100, progress)) : 0;

  return (
    <div className="min-h-screen w-full bg-background flex items-center justify-center p-6 select-none">
      <div className="w-full max-w-[440px] flex flex-col items-center text-center">
        <img
          src="/logo-mark.png"
          alt="Hactiq"
          className="w-12 h-12 object-contain mb-6"
        />

        <h1 className="font-display-heading text-[32px] leading-[1.15] text-foreground tracking-[-0.02em] mb-2">
          {title}
        </h1>
        <p className="text-[14px] text-muted-foreground mb-7">
          {subtitle}
        </p>

        <div className="w-full max-w-[240px] h-[3px] rounded-full bg-border overflow-hidden relative">
          {isDeterminate ? (
            <div
              className="h-full bg-foreground rounded-full transition-all duration-300 ease-out"
              style={{ width: `${clamped}%` }}
            />
          ) : (
            <div className="h-full w-1/2 bg-foreground rounded-full animate-indeterminate" />
          )}
        </div>

        {isDeterminate && (
          <p className="mt-3 text-[12px] font-mono text-muted-foreground tabular-nums">
            {Math.round(clamped)}%
          </p>
        )}
      </div>
    </div>
  );
}
