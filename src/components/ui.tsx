import { Package } from "lucide-react";
import { fmtQty, STATUS_LABEL, stockStatus, type StockStatus } from "@/lib/format";
import { Icon } from "./icons";

/** Знак приложения: бирюзовый квадрат с коробкой, как в наборе Pulse UI. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center bg-accent text-accent-ink"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.32) }}
    >
      <Icon name="box" size={Math.round(size * 0.56)} strokeWidth={2} />
    </span>
  );
}

/** Иллюстрации набора: маскот, доставка, аналитика, сканер, пустая коробка, успех. */
export type ArtName = "parcel" | "delivery" | "analytics" | "scan" | "empty" | "success";

const ART_FILE: Record<ArtName, string> = {
  parcel: "parcel-pulse",
  delivery: "delivery",
  analytics: "analytics",
  scan: "scan",
  empty: "empty",
  success: "success",
};

export function Art({
  name,
  size = 64,
  className = "",
  alt = "",
}: {
  name: ArtName;
  size?: number;
  className?: string;
  alt?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/ui/illustrations/${ART_FILE[name]}.svg`}
      alt={alt}
      width={size}
      height={size}
      className={`shrink-0 select-none ${className}`}
      draggable={false}
    />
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
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-panel-2 ${className}`}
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
  out: "text-bad bg-bad-soft",
  low: "text-warn bg-warn-soft",
  ok: "text-good bg-good-soft",
};

/** Статус всегда с подписью: цвет только помогает, но не заменяет текст. */
export function StatusBadge({ status, compact = false }: { status: StockStatus; compact?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-extrabold whitespace-nowrap ${
        compact ? "px-2 py-[3px] text-[10.5px]" : "px-2.5 py-1 text-[11px]"
      } ${STATUS_STYLE[status]}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Qty({ stock, unit, min }: { stock: number; unit: string; min?: number }) {
  const status = min === undefined ? null : stockStatus(stock, min);
  return (
    <span className="tabular-nums">
      <span className={status === "out" ? "text-bad" : status === "low" ? "text-warn" : "text-ink"}>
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
  eyebrow,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-6">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2">{eyebrow}</p> : null}
        <h1 className="text-[30px] leading-[1.06] font-extrabold tracking-[-0.045em] md:text-[40px]">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-[70ch] text-[14px] text-muted">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  art = "empty",
  title,
  text,
  action,
}: {
  art?: ArtName;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <div className="flex w-full max-w-md flex-col items-center rounded-2xl border border-dashed border-line px-5 py-8">
        <Art name={art} size={76} className="mb-3" />
        <p className="text-[16px] font-bold">{title}</p>
        {text ? <p className="mt-1.5 max-w-sm text-[14px] text-muted">{text}</p> : null}
        {action ? <div className="mt-5">{action}</div> : null}
      </div>
    </div>
  );
}

export function Notice({ kind, children }: { kind: "ok" | "error" | "warn"; children: React.ReactNode }) {
  const style =
    kind === "error"
      ? "border-[#723443] bg-bad-soft text-[#ffbac6]"
      : kind === "warn"
        ? "border-transparent border-l-warn bg-[#2e281c] text-ink border-l-[3px]"
        : "border-[#37775e] bg-[#163a32] text-good";
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`motion-check flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[14px] ${style}`}
    >
      {kind === "ok" ? <Icon name="check" size={18} className="mt-px" /> : null}
      {kind === "error" ? <Icon name="warning" size={18} className="mt-px" /> : null}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
