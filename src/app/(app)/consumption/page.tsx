import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { getConsumptionDays, getProductsEx, getSuppliers, todayIso } from "@/lib/queries";
import { LOW_DAYS } from "@/lib/format";
import { EmptyState, PageHeader } from "@/components/ui";
import { ConsumptionTable, type ConsumptionRow } from "./consumption-table";

export const metadata: Metadata = { title: "Расход" };

const PERIODS = [7, 14, 28] as const;

function shiftIso(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export default async function ConsumptionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const period = PERIODS.find((p) => String(p) === sp.days) ?? 7;

  const [products, suppliers, cons] = await Promise.all([
    getProductsEx(),
    getSuppliers(),
    getConsumptionDays(period),
  ]);

  const days = Array.from({ length: period }, (_, i) => shiftIso(cons.from, i));
  const dayIndex = new Map(days.map((d, i) => [d, i]));
  const byProduct = new Map<number, number[]>();
  for (const r of cons.rows) {
    const i = dayIndex.get(r.day);
    if (i === undefined) continue;
    const arr = byProduct.get(r.product_id) ?? Array(period).fill(0);
    arr[i] += r.used;
    byProduct.set(r.product_id, arr);
  }

  const rows: ConsumptionRow[] = products.map((p) => {
    const series = byProduct.get(p.id) ?? null;
    return {
      id: p.id,
      supplier_id: p.supplier_id,
      name: p.name,
      unit: p.unit,
      image: p.image,
      stock: p.stock,
      rate: p.rate,
      days_left: p.days_left,
      series,
      total: series ? Math.round(series.reduce((a, b) => a + b, 0) * 1000) / 1000 : null,
    };
  });

  const withData = rows.filter((r) => r.series || r.rate !== null).length;
  const soon = rows.filter((r) => r.stock > 0 && r.days_left !== null && r.days_left < LOW_DAYS).length;

  return (
    <div>
      <PageHeader
        eyebrow="Обзор"
        title="Расход"
        subtitle="Сколько ушло на кухню. Считается по пересчётам: прошлый остаток + поставки − новый остаток."
        actions={
          <div className="flex rounded-[12px] border border-line bg-field p-1">
            {PERIODS.map((p) => (
              <Link
                key={p}
                href={`/consumption?days=${p}`}
                scroll={false}
                className={`flex h-9 items-center rounded-[9px] px-3 text-[13px] font-bold ${
                  p === period ? "bg-accent-soft text-accent-light ring-1 ring-accent-line" : "text-muted hover:text-ink"
                }`}
              >
                {p} дней
              </Link>
            ))}
          </div>
        }
      />

      <div className="mb-3 grid grid-cols-3 gap-3">
        <Stat label="Позиций с расходом" value={String(withData)} suffix={`из ${rows.length}`} />
        <Stat label={`Пересчётов за ${period} дн.`} value={String(cons.counts)} hint="поставщик × день" />
        <Stat
          label="Кончится за 2 дня"
          value={String(soon)}
          tone={soon ? "warn" : undefined}
          hint="по текущему расходу"
        />
      </div>

      {withData === 0 ? (
        <EmptyState
          art="analytics"
          title="Расход пока не посчитан"
          text="Нужно минимум два пересчёта. Первый задаёт точку отсчёта, со второго приложение начнёт считать, сколько ушло. Удобнее всего пересчитывать раз в день, например в конце смены."
          action={
            <Link href="/count" className="btn-primary">
              <Icon name="scan" size={16} /> Сделать пересчёт
            </Link>
          }
        />
      ) : (
        <ConsumptionTable rows={rows} suppliers={suppliers} days={days} today={todayIso()} />
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  suffix,
  hint,
  tone,
}: {
  label: string;
  value: string;
  suffix?: string;
  hint?: string;
  tone?: "warn";
}) {
  return (
    <div className="card p-3.5 md:p-5">
      <p className="text-[12px] text-muted md:text-[13px]">{label}</p>
      <p
        className={`mt-1.5 text-[26px] leading-none font-extrabold tracking-[-0.04em] tabular-nums md:text-[32px] ${
          tone === "warn" ? "text-warn" : ""
        }`}
      >
        {value}
        {suffix ? <span className="ml-1.5 text-[13px] font-normal text-faint">{suffix}</span> : null}
      </p>
      {hint ? <p className="mt-1.5 text-[12px] text-faint max-sm:hidden">{hint}</p> : null}
    </div>
  );
}
