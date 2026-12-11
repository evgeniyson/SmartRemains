import { Art, LogoMark } from "./ui";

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
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-bg p-5">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[url(/ui/backgrounds/aurora.svg)] bg-cover bg-center opacity-90"
      />
      <div className="motion-enter relative w-full max-w-[420px]">
        <div className="mb-5 flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <LogoMark size={40} />
            <span className="text-[20px] font-extrabold tracking-[-0.03em]">SmartRemains</span>
          </div>
          <Art name="parcel" size={84} className="motion-float -my-4 drop-shadow-[0_12px_30px_rgba(0,180,240,0.25)]" />
        </div>
        <div className="card border-[#21516a] bg-panel/90 p-6 backdrop-blur-md sm:p-8">
          <p className="eyebrow mb-2">Склад ресторана</p>
          <h1 className="text-[28px] leading-[1.08] font-extrabold tracking-[-0.045em]">{title}</h1>
          <p className="mt-2 mb-6 text-[14px] text-muted">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
