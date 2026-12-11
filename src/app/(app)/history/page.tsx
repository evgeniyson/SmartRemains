import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { requireUser } from "@/lib/auth";
import { getMovements, getSuppliers, getUsers, type MovementRow } from "@/lib/queries";
import { fmtQty } from "@/lib/format";
import { LocalTime } from "@/components/client";
import { EmptyState, PageHeader, ProductThumb } from "@/components/ui";

export const metadata: Metadata = { title: "Журнал" };

const PAGE = 50;

const KIND: Record<MovementRow["kind"], { label: string; cls: string }> = {
  delivery: { label: "Поставка", cls: "text-accent-light bg-accent/12" },
  delivery_edit: { label: "Правка поставки", cls: "text-accent-light bg-accent/12" },
  delivery_delete: { label: "Удаление поставки", cls: "text-bad bg-bad/12" },
  count: { label: "Пересчёт", cls: "text-muted bg-panel-3" },
  adjust: { label: "Правка остатка", cls: "text-muted bg-panel-3" },
};

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser();
  const sp = await searchParams;
  const [suppliers, users] = await Promise.all([getSuppliers(), getUsers()]);
  const supplier = suppliers.find((s) => s.slug === sp.supplier) ?? null;
  const kind = sp.kind === "delivery" || sp.kind === "count" ? sp.kind : null;
  const userId = Number(sp.user) || null;
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, total } = await getMovements({
    supplierId: supplier?.id,
    kind,
    userId,
    limit: PAGE,
    offset: (page - 1) * PAGE,
  });
  const pages = Math.max(1, Math.ceil(total / PAGE));

  const href = (o: { supplier?: string | null; kind?: string | null; user?: number | null; page?: number }) => {
    const p = new URLSearchParams();
    const s = o.supplier === undefined ? supplier?.slug : o.supplier;
    const k = o.kind === undefined ? kind : o.kind;
    const u = o.user === undefined ? userId : o.user;
    if (s) p.set("supplier", s);
    if (k) p.set("kind", k);
    if (u) p.set("user", String(u));
    if (o.page && o.page > 1) p.set("page", String(o.page));
    const q = p.toString();
    return q ? `/history?${q}` : "/history";
  };

  return (
    <div>
      <PageHeader eyebrow="Управление" title="Журнал" subtitle="Каждое изменение остатков: кто, когда и на сколько" />

      <div className="mb-5 flex flex-col gap-2.5">
        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          {[
            { k: null, l: "Все операции" },
            { k: "delivery", l: "Поставки" },
            { k: "count", l: "Пересчёты" },
          ].map((o) => (
            <Link key={o.l} href={href({ kind: o.k, page: 1 })} className={`chip ${kind === o.k ? "chip-active" : ""}`}>
              {o.l}
            </Link>
          ))}
          <span className="mx-1 w-px shrink-0 bg-line" />
          <Link href={href({ user: null, page: 1 })} className={`chip ${!userId ? "chip-active" : ""}`}>
            Все сотрудники
          </Link>
          {users.map((u) => (
            <Link key={u.id} href={href({ user: u.id, page: 1 })} className={`chip ${userId === u.id ? "chip-active" : ""}`}>
              {u.name}
            </Link>
          ))}
        </div>
        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          <Link href={href({ supplier: null, page: 1 })} className={`chip ${!supplier ? "chip-active" : ""}`}>
            Все поставщики
          </Link>
          {suppliers.map((s) => (
            <Link
              key={s.id}
              href={href({ supplier: s.slug, page: 1 })}
              className={`chip ${supplier?.id === s.id ? "chip-active" : ""}`}
            >
              {s.name}
            </Link>
          ))}
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState art="analytics" title="Записей пока нет" text="Здесь появятся поставки и пересчёты." />
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {rows.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-3 py-2.5 md:px-5">
                <ProductThumb src={m.image} alt={m.product_name} size={40} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <p className="truncate text-[14px]">{m.product_name}</p>
                    <span className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${KIND[m.kind].cls}`}>
                      {KIND[m.kind].label}
                    </span>
                  </div>
                  <p className="truncate text-[12px] text-faint">
                    {m.supplier_name} · {m.user_name ?? "—"} · <LocalTime iso={m.created_at} relative />
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`text-[14px] font-medium tabular-nums ${
                      m.delta > 0 ? "text-good" : m.delta < 0 ? "text-bad" : "text-muted"
                    }`}
                  >
                    {m.delta > 0 ? "+" : m.delta < 0 ? "−" : "±"}
                    {fmtQty(Math.abs(m.delta))} {m.unit}
                  </p>
                  <p className="text-[12px] text-faint tabular-nums">
                    стало {fmtQty(m.stock_after)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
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
