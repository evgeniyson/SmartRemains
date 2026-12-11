import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { getDeliveries, getSuppliers } from "@/lib/queries";
import { fmtDayLong, fmtQty, plural } from "@/lib/format";
import { DeleteDeliveryButton } from "@/components/delete-delivery";
import { LocalTime } from "@/components/client";
import { EmptyState, Notice, PageHeader, ProductThumb } from "@/components/ui";

export const metadata: Metadata = { title: "Поставки" };

const PAGE = 20;

export default async function DeliveriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const suppliers = await getSuppliers();
  const supplierSlug = typeof sp.supplier === "string" ? sp.supplier : null;
  const supplier = suppliers.find((s) => s.slug === supplierSlug) ?? null;
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total } = await getDeliveries({
    supplierId: supplier?.id,
    limit: PAGE,
    offset: (page - 1) * PAGE,
  });
  const pages = Math.max(1, Math.ceil(total / PAGE));

  const href = (o: { supplier?: string | null; page?: number }) => {
    const p = new URLSearchParams();
    const s = o.supplier === undefined ? supplierSlug : o.supplier;
    if (s) p.set("supplier", s);
    if (o.page && o.page > 1) p.set("page", String(o.page));
    const q = p.toString();
    return q ? `/deliveries?${q}` : "/deliveries";
  };

  // группировка по дате
  const byDay = new Map<string, typeof rows>();
  for (const r of rows) byDay.set(r.delivered_on, [...(byDay.get(r.delivered_on) ?? []), r]);

  return (
    <div>
      <PageHeader
        eyebrow="Операции"
        title="Поставки"
        subtitle={`${total} ${plural(total, "поставка", "поставки", "поставок")}${supplier ? ` · ${supplier.name}` : ""}`}
        actions={
          <Link href={supplier ? `/deliveries/new?supplier=${supplier.slug}` : "/deliveries/new"} className="btn-primary">
            <Icon name="plus" size={16} /> Новая поставка
          </Link>
        }
      />

      {sp.saved ? (
        <div className="mb-4">
          <Notice kind="ok">Поставка сохранена, остатки обновлены.</Notice>
        </div>
      ) : null}
      {sp.deleted ? (
        <div className="mb-4">
          <Notice kind="ok">Поставка удалена, остатки пересчитаны.</Notice>
        </div>
      ) : null}

      <div className="scrollbar-none -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        <Link href={href({ supplier: null })} className={`chip ${!supplier ? "chip-active" : ""}`}>
          Все
        </Link>
        {suppliers.map((s) => (
          <Link
            key={s.id}
            href={href({ supplier: s.slug })}
            className={`chip ${supplier?.id === s.id ? "chip-active" : ""}`}
          >
            {s.name}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <EmptyState
          art="delivery"
          title="Поставок пока нет"
          text="Когда приедет товар, внесите поставку: остатки увеличатся автоматически."
          action={
            <Link href="/deliveries/new" className="btn-primary">
              Внести поставку
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          {[...byDay.entries()].map(([day, list]) => (
            <section key={day}>
              <h2 className="eyebrow mb-2.5 !text-muted">{fmtDayLong(day)}</h2>
              <ul className="flex flex-col gap-2.5">
                {list.map((d) => (
                  <li key={d.id} className="card p-4">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <p className="text-[15px] font-bold">{d.supplier_name}</p>
                          <span className="rounded-md bg-panel-3 px-1.5 py-0.5 text-[12px] text-muted tabular-nums">
                            {d.items_count} {plural(d.items_count, "позиция", "позиции", "позиций")}
                          </span>
                        </div>
                        <p className="mt-1 text-[12px] text-faint">
                          Внёс {d.created_by_name ?? "—"} · <LocalTime iso={d.created_at} relative />
                          {d.updated_at ? (
                            <>
                              {" · "}изменил {d.updated_by_name ?? "—"} <LocalTime iso={d.updated_at} relative />
                            </>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <Link
                          href={`/deliveries/${d.id}`}
                          className="btn h-9 px-3 text-muted hover:bg-panel-2 hover:text-ink"
                          title="Изменить"
                        >
                          <Icon name="edit" size={15} /> <span className="max-sm:hidden">Изменить</span>
                        </Link>
                        <DeleteDeliveryButton id={d.id} label={`${d.supplier_name}, ${fmtDayLong(d.delivered_on)}`} compact />
                      </div>
                    </div>
                    <ul className="mt-3 flex flex-wrap gap-1.5">
                      {d.items.map((it, i) => (
                        <li
                          key={i}
                          className="flex items-center gap-1.5 rounded-lg border border-line bg-panel-2 py-1 pr-2.5 pl-1 text-[13px]"
                        >
                          <ProductThumb src={it.image} alt="" size={24} className="rounded-md bg-transparent" />
                          <span>{it.name}</span>
                          <span className="text-muted tabular-nums">
                            {fmtQty(it.qty)} {it.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {d.note ? <p className="mt-2.5 text-[13px] text-muted">💬 {d.note}</p> : null}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {pages > 1 ? (
        <div className="mt-6 flex items-center justify-center gap-2">
          {page > 1 ? (
            <Link href={href({ page: page - 1 })} className="btn-ghost h-10">
              <Icon name="chevron-right" size={16} className="rotate-180" /> Назад
            </Link>
          ) : null}
          <span className="px-2 text-[13px] text-muted tabular-nums">
            {page} из {pages}
          </span>
          {page < pages ? (
            <Link href={href({ page: page + 1 })} className="btn-ghost h-10">
              Дальше <Icon name="chevron-right" size={16} />
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
