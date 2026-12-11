import Link from "next/link";
import { Icon, type IconName } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { getDashboard, getProductsEx, getSupplierCounts, getSuppliers } from "@/lib/queries";
import { fmtDay, fmtDayLong, fmtDaysLeft, fmtQty, plural, stockStatus } from "@/lib/format";
import { DeliveriesChart } from "@/components/deliveries-chart";
import { LocalTime } from "@/components/client";
import { Mascot3D } from "@/components/mascot-3d";
import { Art, PageHeader, ProductThumb, StatusBadge, type ArtName } from "@/components/ui";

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

  const attentionTotal = low.length + out.length;
  const hero: HeroProps = firstRun
    ? {
        art: "parcel",
        eyebrow: "Первый запуск · каталог загружен",
        title: "Начните с пересчёта",
        text: `${products.length} позиций у ${suppliers.length} поставщиков уже в каталоге. Внесите, сколько чего сейчас на складе, — это станет точкой отсчёта.`,
        action: { href: "/count", label: "Начать пересчёт", icon: "scan" },
      }
    : dueSuppliers.length
      ? {
          art: "scan",
          eyebrow: "Сегодня · пересчёт",
          title: "Пора пересчитать склад",
          text: `Не пересчитаны: ${
            dueSuppliers.length === suppliers.length ? "все поставщики" : dueSuppliers.map((s) => s.name).join(", ")
          }. Раз в день — и приложение само посчитает расход и на сколько дней хватит остатка.`,
          action: { href: `/count?supplier=${dueSuppliers[0].slug}`, label: "Пересчитать", icon: "scan" },
        }
      : attentionTotal
        ? {
            art: "parcel",
            eyebrow: "Сегодня · остатки",
            title: "Проверьте, что заканчивается",
            text: `${attentionTotal} ${plural(attentionTotal, "позиции", "позициям", "позициям")} нужна поставка. Соберите заявку — количество подберётся по расходу.`,
            action: { href: "/order", label: "Составить заявку", icon: "list" },
            secondary: { href: "/stock?filter=attention", label: "Показать" },
          }
        : {
            art: "success",
            eyebrow: "Сегодня · всё в порядке",
            title: "Всё в норме",
            text: "Склад пересчитан, ничего не заканчивается.",
            action: { href: "/stock", label: "Остатки", icon: "box" },
          };

  return (
    <div>
      <PageHeader
        eyebrow={fmtDayLong(dash.today)}
        title={`Привет, ${user.name.split(" ")[0]}`}
        subtitle={
          dash.lastCount ? (
            <>
              Последний пересчёт <LocalTime iso={dash.lastCount.created_at} relative />
              {dash.lastCount.user_name ? `, ${dash.lastCount.user_name}` : ""}
            </>
          ) : (
            "Остатки и поставки в одном месте."
          )
        }
        actions={
          <>
            <Link href="/count" className="btn-ghost">
              <Icon name="scan" size={18} /> Пересчёт
            </Link>
            <Link href="/deliveries/new" className="btn-primary">
              <Icon name="plus" size={18} /> Новая поставка
            </Link>
          </>
        }
      />

      <Hero {...hero} />

      {/* KPI */}
      <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi label="В наличии" value={`${inStock}`} suffix={`из ${products.length}`} art="success">
          <MeterBar ok={withStatus.length - out.length - low.length} low={low.length} out={out.length} />
        </Kpi>
        <Kpi
          label="Нет на складе"
          value={String(out.length)}
          art="empty"
          hint={out.length ? "позиции с нулевым остатком" : "всё есть"}
        />
        <Kpi label="Мало" value={String(low.length)} art="analytics" hint="ниже минимума или кончится за 2 дня" />
        <Kpi
          label="Поставок за 7 дней"
          value={String(dash.week.cur)}
          art="delivery"
          hint={
            <span>
              <span className={weekDelta > 0 ? "text-good" : weekDelta < 0 ? "text-bad" : ""}>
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
              <h2 className="text-[18px] font-bold tracking-[-0.025em]">Поставки за 14 дней</h2>
              <p className="mt-0.5 text-[13px] text-muted">Количество поставок по дням</p>
            </div>
            <Link href="/deliveries" className="chip">
              Все поставки <Icon name="arrow-up-right" size={14} />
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
              <h2 className="text-[18px] font-bold tracking-[-0.025em]">Требует внимания</h2>
              <p className="mt-0.5 text-[13px] text-muted">
                {low.length + out.length
                  ? `${low.length + out.length} ${plural(low.length + out.length, "позиция", "позиции", "позиций")}`
                  : "Все позиции в норме"}
              </p>
            </div>
            <Link href="/order" className="chip">
              <Icon name="list" size={14} /> Заявка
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
              <Icon name="check" className="mb-2 text-good" />
              <p className="text-[14px]">Ничего не заканчивается</p>
            </div>
          )}
          {low.length + out.length > attention.length ? (
            <Link href="/stock?filter=attention" className="mt-2 text-[13px] text-accent-light hover:underline">
              Показать все ({low.length + out.length})
            </Link>
          ) : null}
        </section>
      </div>

      <div className="mt-3 grid gap-3 xl:grid-cols-[1.55fr_1fr]">
        {/* Последние поставки */}
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[18px] font-bold tracking-[-0.025em]">Последние поставки</h2>
            <Link href="/deliveries/new" className="chip">
              <Icon name="plus" size={14} /> Добавить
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
          <h2 className="text-[18px] font-bold tracking-[-0.025em]">По поставщикам</h2>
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
                    <span className="text-[14px] group-hover:text-accent-light">{s.name}</span>
                    <span className="text-[12px] text-faint tabular-nums">
                      {s.out ? <span className="text-bad">нет {s.out}</span> : null}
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

type HeroProps = {
  art: ArtName;
  eyebrow: string;
  title: string;
  text: string;
  action: { href: string; label: string; icon: IconName };
  secondary?: { href: string; label: string };
};

/** Главная карточка: одна, самая важная задача на сегодня. */
function Hero({ art, eyebrow, title, text, action, secondary }: HeroProps) {
  return (
    <section className="hero flex items-center gap-4 p-5 sm:min-h-[184px] sm:gap-6 sm:p-7">
      <div className="min-w-0 flex-1">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-2 text-[24px] leading-[1.09] font-extrabold tracking-[-0.045em] sm:text-[34px]">{title}</h2>
        <p className="mt-2 max-w-[56ch] text-[14px] text-muted">{text}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={action.href} className="btn-primary">
            <Icon name={action.icon} size={18} /> {action.label}
          </Link>
          {secondary ? (
            <Link href={secondary.href} className="btn-ghost">
              {secondary.label} <Icon name="chevron-right" size={18} />
            </Link>
          ) : null}
        </div>
      </div>
      <div className="relative self-start sm:self-center">
        <Mascot3D className="h-[84px] w-[84px] sm:h-[136px] sm:w-[136px] md:h-[176px] md:w-[176px]" />
        {art !== "parcel" ? (
          <Art
            name={art}
            size={44}
            className="pointer-events-none absolute -bottom-1 -left-1 h-7 w-7 drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] sm:bottom-1 sm:left-0 sm:h-10 sm:w-10 md:h-11 md:w-11"
          />
        ) : null}
      </div>
    </section>
  );
}

function Kpi({
  label,
  value,
  suffix,
  hint,
  art,
  children,
}: {
  label: string;
  value: string;
  suffix?: string;
  hint?: React.ReactNode;
  art: ArtName;
  children?: React.ReactNode;
}) {
  return (
    <div className="card flex flex-col p-3.5 md:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] text-muted">{label}</p>
        <Art name={art} size={44} className="-mt-0.5 -mr-0.5 h-8 w-8 md:h-11 md:w-11" />
      </div>
      <p className="mt-1 text-[28px] leading-none font-extrabold tracking-[-0.05em] tabular-nums md:text-[34px]">
        {value}
        {suffix ? <span className="ml-1.5 text-[14px] font-medium tracking-normal text-faint">{suffix}</span> : null}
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
