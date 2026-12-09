import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CircleAlert,
  CircleCheck,
  CircleX,
  PackagePlus,
  ScanLine,
  Send,
  Sparkles,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDashboard, getProductsEx, getSupplierCounts, getSuppliers } from "@/lib/queries";
import { fmtDay, fmtDayLong, fmtDaysLeft, fmtQty, plural, stockStatus } from "@/lib/format";
import { DeliveriesChart } from "@/components/deliveries-chart";
import { LocalTime } from "@/components/client";
import { ProductThumb, StatusBadge } from "@/components/ui";

export default async function DashboardPage() {
  const user = await requireUser();
  const [products, suppliers, dash, counts] = await Promise.all([
    getProductsEx(),
    getSuppliers(),
    getDashboard(),
    getSupplierCounts(),
  ]);

  const withStatus = products.map((p) => ({ ...p, status: stockStatus(p.stock, p.min_stock, p.days_left) }));
  const out = withStatus.filter((p) => p.status === "out");
  const low = withStatus.filter((p) => p.status === "low");
  const inStock = withStatus.length - out.length;
  const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));
  // Сначала «нет», потом то, что закончится раньше всего.
  const attention = [...out, ...low.sort((a, b) => (a.days_left ?? 1e9) - (b.days_left ?? 1e9))].slice(0, 7);
  const dueSuppliers = suppliers.filter((s) => {
    const c = counts.find((x) => x.supplier_id === s.id);
    return !c || c.days_ago === null || c.days_ago > 0;
  });
  const firstRun = !dash.lastCount && dash.recent.length === 0;
  const weekDelta = dash.week.cur - dash.week.prev;

  const bySupplier = suppliers.map((s) => {
    const items = withStatus.filter((p) => p.supplier_id === s.id);
    return {
      ...s,
      total: items.length,
      ok: items.filter((p) => p.status === "ok").length,
      low: items.filter((p) => p.status === "low").length,
      out: items.filter((p) => p.status === "out").length,
    };
  });

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-7">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight md:text-[30px]">
            Привет, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            <span>{fmtDayLong(dash.today)}</span>
            {dash.lastCount ? (
              <>
                {" · "}последний пересчёт <LocalTime iso={dash.lastCount.created_at} relative />
                {dash.lastCount.user_name ? `, ${dash.lastCount.user_name}` : ""}
              </>
            ) : null}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/count" className="btn-ghost">
            <ScanLine size={16} /> Пересчёт
          </Link>
          <Link href="/deliveries/new" className="btn-primary">
            <PackagePlus size={16} /> Новая поставка
          </Link>
        </div>
      </div>

      {firstRun ? (
        <div className="card mb-4 flex flex-col gap-4 border-accent/30 bg-gradient-to-br from-accent/12 to-transparent p-5 sm:flex-row sm:items-center">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/20 text-[#8cb4ff]">
            <Sparkles size={20} />
          </div>
          <div className="flex-1">
            <p className="font-medium">Каталог загружен: {products.length} позиций у {suppliers.length} поставщиков</p>
            <p className="mt-0.5 text-[14px] text-muted">
              Начните с пересчёта: внесите, сколько чего сейчас на складе. Дальше остатки будут
              пополняться поставками.
            </p>
          </div>
          <Link href="/count" className="btn-primary shrink-0">
            Начать пересчёт <ArrowRight size={16} />
          </Link>
        </div>
      ) : null}

      {!firstRun && dueSuppliers.length ? (
        <div className="card mb-4 flex flex-col gap-3 border-warn/25 bg-gradient-to-br from-warn/8 to-transparent p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warn/15 text-warn sm:h-11 sm:w-11 sm:rounded-2xl">
              <BellRing size={18} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-medium sm:text-[16px]">
                Сегодня не пересчитаны:{" "}
                {dueSuppliers.length === suppliers.length
                  ? "все поставщики"
                  : dueSuppliers.map((s) => s.name).join(", ")}
              </p>
              <p className="mt-0.5 text-[13px] text-muted sm:text-[14px]">
                Пересчёт раз в день — и приложение само посчитает расход и на сколько дней хватит остатка.
              </p>
            </div>
          </div>
          <Link
            href={`/count?supplier=${dueSuppliers[0].slug}`}
            className="btn-primary shrink-0"
          >
            <ScanLine size={16} /> Пересчитать
          </Link>
        </div>
      ) : null}

      {/* KPI */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi label="В наличии" value={`${inStock}`} suffix={`из ${products.length}`}>
          <MeterBar ok={withStatus.length - out.length - low.length} low={low.length} out={out.length} />
        </Kpi>
        <Kpi
          label="Нет на складе"
          value={String(out.length)}
          icon={<CircleX size={16} className="text-bad" />}
          hint={out.length ? "позиции с нулевым остатком" : "всё есть"}
        />
        <Kpi
          label="Мало"
          value={String(low.length)}
          icon={<CircleAlert size={16} className="text-warn" />}
          hint="ниже минимума или кончится за 2 дня"
        />
        <Kpi
          label="Поставок за 7 дней"
          value={String(dash.week.cur)}
          hint={
            <span>
              <span className={weekDelta > 0 ? "text-[#4ade80]" : weekDelta < 0 ? "text-[#ff8a8a]" : ""}>
                {weekDelta > 0 ? "+" : ""}
                {weekDelta}
              </span>{" "}
              к прошлой неделе · {dash.week.items} {plural(dash.week.items, "позиция", "позиции", "позиций")}
            </span>
          }
        />
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-[1.55fr_1fr]">
        {/* Поставки по дням */}
        <section className="card flex flex-col p-5">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-medium">Поставки за 14 дней</h2>
              <p className="mt-0.5 text-[13px] text-muted">Количество поставок по дням</p>
            </div>
            <Link href="/deliveries" className="chip">
              Все поставки <ArrowUpRight size={14} />
            </Link>
          </div>
          <div className="flex-1">
            <DeliveriesChart days={dash.days} today={dash.today} />
          </div>
        </section>

        {/* Требует внимания */}
        <section className="card flex flex-col p-5">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[16px] font-medium">Требует внимания</h2>
              <p className="mt-0.5 text-[13px] text-muted">
                {low.length + out.length
                  ? `${low.length + out.length} ${plural(low.length + out.length, "позиция", "позиции", "позиций")}`
                  : "Все позиции в норме"}
              </p>
            </div>
            <Link href="/order" className="chip">
              <Send size={14} /> Заявка
            </Link>
          </div>
          {attention.length ? (
            <ul className="-mx-2 flex flex-col">
              {attention.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-panel-2">
                  <ProductThumb src={p.image} alt={p.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px]">{p.name}</p>
                    <p className="truncate text-[12px] text-faint">{supplierName.get(p.supplier_id)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[14px] tabular-nums">
                      {fmtQty(p.stock)} <span className="text-muted">{p.unit}</span>
                    </p>
                    {p.days_left !== null && p.stock > 0 ? (
                      <p className="text-[12px] text-warn tabular-nums">хватит {fmtDaysLeft(p.days_left)}</p>
                    ) : p.min_stock > 0 ? (
                      <p className="text-[12px] text-faint tabular-nums">мин. {fmtQty(p.min_stock)}</p>
                    ) : null}
                  </div>
                  <StatusBadge status={p.status} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center py-8 text-center text-muted">
              <CircleCheck className="mb-2 text-good" />
              <p className="text-[14px]">Ничего не заканчивается</p>
            </div>
          )}
          {low.length + out.length > attention.length ? (
            <Link href="/stock?filter=attention" className="mt-2 text-[13px] text-[#8cb4ff] hover:underline">
              Показать все ({low.length + out.length})
            </Link>
          ) : null}
        </section>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-[1.55fr_1fr]">
        {/* Последние поставки */}
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-medium">Последние поставки</h2>
            <Link href="/deliveries/new" className="chip">
              <PackagePlus size={14} /> Добавить
            </Link>
          </div>
          {dash.recent.length ? (
            <ul className="divide-y divide-line">
              {dash.recent.map((d) => (
                <li key={d.id}>
                  <Link
                    href={`/deliveries/${d.id}`}
                    className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-panel-2"
                  >
                    <div className="flex -space-x-3">
                      {d.items.slice(0, 3).map((it, i) => (
                        <ProductThumb
                          key={i}
                          src={it.image}
                          alt={it.name}
                          size={36}
                          className="ring-2 ring-panel"
                        />
                      ))}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium">{d.supplier_name}</p>
                      <p className="truncate text-[12px] text-faint">
                        {d.items_count} {plural(d.items_count, "позиция", "позиции", "позиций")}
                        {d.created_by_name ? ` · ${d.created_by_name}` : ""}
                      </p>
                    </div>
                    <span className="text-[13px] text-muted tabular-nums">{fmtDay(d.delivered_on)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-[14px] text-muted">Поставок пока нет</p>
          )}
        </section>

        {/* По поставщикам */}
        <section className="card p-5">
          <h2 className="text-[16px] font-medium">По поставщикам</h2>
          <div className="mt-1 mb-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
            <LegendDot className="bg-good" label="В норме" />
            <LegendDot className="bg-warn" label="Мало" />
            <LegendDot className="bg-bad" label="Нет" />
          </div>
          <ul className="flex flex-col gap-4">
            {bySupplier.map((s) => (
              <li key={s.id}>
                <Link href={`/stock?supplier=${s.slug}`} className="group block">
                  <div className="mb-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-[14px] group-hover:text-[#8cb4ff]">{s.name}</span>
                    <span className="text-[12px] text-faint tabular-nums">
                      {s.out ? <span className="text-[#ff8a8a]">нет {s.out}</span> : null}
                      {s.out && s.low ? " · " : ""}
                      {s.low ? <span className="text-warn">мало {s.low}</span> : null}
                      {!s.out && !s.low ? `${s.total} в норме` : ""}
                    </span>
                  </div>
                  <MeterBar ok={s.ok} low={s.low} out={s.out} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Kpi({
  label,
  value,
  suffix,
  hint,
  icon,
  children,
}: {
  label: string;
  value: string;
  suffix?: string;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col p-4 md:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] text-muted">{label}</p>
        {icon}
      </div>
      <p className="mt-2 text-[30px] leading-none font-semibold tracking-tight tabular-nums md:text-[34px]">
        {value}
        {suffix ? <span className="ml-1.5 text-[14px] font-normal text-faint">{suffix}</span> : null}
      </p>
      {hint ? <p className="mt-2 text-[12px] text-faint">{hint}</p> : null}
      {children ? <div className="mt-auto pt-3">{children}</div> : null}
    </div>
  );
}

function MeterBar({ ok, low, out }: { ok: number; low: number; out: number }) {
  const total = ok + low + out || 1;
  const seg = (n: number) => `${(n / total) * 100}%`;
  return (
    <div
      className="flex h-2 w-full gap-[2px] overflow-hidden rounded-full bg-panel-3"
      role="img"
      aria-label={`В норме ${ok}, мало ${low}, нет ${out}`}
    >
      {ok ? <div className="h-full bg-good" style={{ width: seg(ok) }} /> : null}
      {low ? <div className="h-full bg-warn" style={{ width: seg(low) }} /> : null}
      {out ? <div className="h-full bg-bad" style={{ width: seg(out) }} /> : null}
    </div>
  );
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${className}`} />
      {label}
    </span>
  );
}
