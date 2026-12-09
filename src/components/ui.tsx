import { CircleAlert, CircleCheck, CircleX, Package } from "lucide-react";
import { fmtQty, STATUS_LABEL, stockStatus, type StockStatus } from "@/lib/format";

export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#3b82f6" />
      <g fill="#fff">
        <rect x="17" y="17" width="12" height="12" rx="3.5" />
        <rect x="35" y="17" width="12" height="12" rx="3.5" opacity=".55" />
        <rect x="17" y="35" width="12" height="12" rx="3.5" opacity=".55" />
        <rect x="35" y="35" width="12" height="12" rx="3.5" />
      </g>
    </svg>
  );
}

export function ProductThumb({
  src,
  alt,
  size = 48,
  className = "",
}: {
  src: string | null;
  alt: string;
  size?: number;
  className?: string;
}) {
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-panel-3/60 ${className}`}
      style={{ width: size, height: size }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" className="h-[88%] w-[88%] object-contain" />
      ) : (
        <Package className="text-faint" size={size * 0.45} strokeWidth={1.5} />
      )}
    </div>
  );
}

const STATUS_STYLE: Record<StockStatus, string> = {
  out: "text-[#ff7b7b] bg-bad/12 border-bad/30",
  low: "text-warn bg-warn/10 border-warn/30",
  ok: "text-[#4ade80] bg-good/10 border-good/30",
};

export function StatusBadge({ status, compact = false }: { status: StockStatus; compact?: boolean }) {
  const Icon = status === "out" ? CircleX : status === "low" ? CircleAlert : CircleCheck;
  return (
    <span
      title={STATUS_LABEL[status]}
      className={`inline-flex h-6 shrink-0 items-center gap-1 rounded-full border text-[12px] font-medium whitespace-nowrap ${
        compact && status === "ok" ? "w-6 justify-center" : "px-2"
      } ${STATUS_STYLE[status]}`}
    >
      <Icon size={13} strokeWidth={2.2} />
      {compact && status === "ok" ? <span className="sr-only">{STATUS_LABEL[status]}</span> : STATUS_LABEL[status]}
    </span>
  );
}

export function Qty({ stock, unit, min }: { stock: number; unit: string; min?: number }) {
  const status = min === undefined ? null : stockStatus(stock, min);
  return (
    <span className="tabular-nums">
      <span className={status === "out" ? "text-[#ff7b7b]" : status === "low" ? "text-warn" : "text-ink"}>
        {fmtQty(stock)}
      </span>
      <span className="ml-1 text-muted">{unit}</span>
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-7">
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold tracking-tight md:text-[30px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-[14px] text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-panel-3 text-muted">
        {icon}
      </div>
      <p className="text-[16px] font-medium">{title}</p>
      {text ? <p className="mt-1 max-w-sm text-[14px] text-muted">{text}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Notice({ kind, children }: { kind: "ok" | "error"; children: React.ReactNode }) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`rounded-xl border px-3.5 py-2.5 text-[14px] ${
        kind === "error"
          ? "border-bad/40 bg-bad/10 text-[#ff9a9a]"
          : "border-good/35 bg-good/10 text-[#6ee787]"
      }`}
    >
      {children}
    </div>
  );
}
