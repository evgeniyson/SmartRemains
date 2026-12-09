import { LogoMark } from "./ui";

export function AuthCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden p-5">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[680px] -translate-x-1/2 rounded-full bg-accent/15 blur-[120px]"
      />
      <div className="card relative w-full max-w-[400px] p-6 sm:p-8">
        <div className="mb-7 flex items-center gap-3">
          <LogoMark size={40} />
          <span className="text-[20px] font-semibold tracking-tight">SmartRemains</span>
        </div>
        <h1 className="text-[24px] font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 mb-6 text-[14px] text-muted">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}
